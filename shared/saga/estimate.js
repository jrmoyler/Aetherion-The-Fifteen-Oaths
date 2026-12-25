// How long the long story takes, counted rather than hoped for. Pure: reads the data, walks one full set of choices.
// Rates are those of the live world: running speed of the classes, fights timed by the scripted player in server/test.
import { OATHS, ROUTES, OATH_BY_ID, xpForLevel, wildXp } from '../oaths.js';
import { QUESTS, ARCS, siteOf, tally } from './index.js';
import { test, pick, reward, XP_SHARE } from './rules.js';

export const RATES = {
  run: 9 * 1.45,       // m/s, sprinting
  detour: 1.3,         // roads, water and slopes against the straight line
  drift: 1.35,         // stopping, looking at the map, looting, wrong turnings
  wpm: 200,            // reading, dialogue only
  decide: 20,          // s in front of a real choice
  talk: 6,             // s to find the person and open the conversation
  shrine: 12,          // s to open the map, travel and arrive
  fight: { common: 12, veteran: 22, elite: 50, boss: 150 },
  rift: 130, cast: 5,
  ambush: 370,         // m of travel for each creature met on the way (the scripted player met 1,426 against 758 the quests ask for)
  fall: 0.12,          // share of fights lost and walked back to
};
const HOME = 'oath-09';
const words = (s) => (s ? s.split(/\s+/).length : 0);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const roadLength = (() => { // sum of a walk that visits every shrine for the first time
  let sum = 0;
  const seen = new Set([HOME]);
  while (seen.size < OATHS.length) {
    let best = null;
    for (const r of ROUTES) for (const [a, b] of [r, [...r].reverse()]) if (seen.has(a) && !seen.has(b)) { const d = dist(OATH_BY_ID[a].center, OATH_BY_ID[b].center); if (!best || d < best.d) best = { b, d }; }
    if (!best) break;
    sum += best.d; seen.add(best.b);
  }
  return sum;
})();

/** choose(step, ctx) picks an option id; the default takes the first that is open. `roads: false` leaves the cross-realm roads out. */
export function estimate({ from = 8, share = XP_SHARE, choose, roads = true } = {}) {
  const R = RATES, t = { travel: 0, fight: 0, read: 0, wait: 0, gather: 0 }, done = new Set(), choices = {};
  let lvl = from, xp = 0, last = 0, read = 0, kills = 0, at = [...OATH_BY_ID[HOME].center], realm = HOME;
  const gain = (n) => { xp += n; while (lvl < 30 && xp >= xpForLevel(lvl)) { xp -= xpForLevel(lvl); lvl++; } };
  const ctx = () => ({ lvl: Math.max(lvl, 30), oath: HOME, done: (q) => done.has(q), choices, standing: () => 0, rank: 3, suspicion: 0, foreign: 0, accords: 0, ward: null, finished: true, ...tally(choices) });
  const text = (s) => { const n = words(s); read += n; t.read += n / R.wpm * 60; };
  const walk = (to, oath) => {
    let d = dist(at, to);
    if (oath !== realm) { t.travel += R.shrine; d = dist(OATH_BY_ID[oath].center, to); }
    else d = Math.min(d, dist(at, OATH_BY_ID[oath].center) + dist(OATH_BY_ID[oath].center, to));
    t.travel += d * R.detour * R.drift / R.run; at = to; realm = oath;
    kill('common', d / R.ambush);
  };
  const kill = (role, n) => { t.fight += R.fight[role] * n * (1 + R.fall); kills += n; gain(n * wildXp(lvl) * (18 + 9 * lvl) * { common: 1, veteran: 1.8, elite: 4, boss: 30 }[role]); };
  const npcAt = (oath) => OATH_BY_ID[oath].center.map((c, i) => c + (i ? 25 : -20));
  const campAt = (oath, k) => { const a = k * 2.4, c = OATH_BY_ID[oath].center; return [c[0] + Math.sin(a) * 420, c[1] + Math.cos(a) * 420]; };
  const placeAt = (q, key) => { const s = siteOf(q, key, HOME), c = OATH_BY_ID[s.oath].center, a = s.a * Math.PI / 180; return [[c[0] + Math.sin(a) * s.d, c[1] + Math.cos(a) * s.d], s.oath]; };
  t.travel += roadLength * R.detour * R.drift / R.run;
  for (let n = 0; ; n++) {
    const c = ctx(), own = (r) => (r === 'own' ? HOME : r);
    const open = QUESTS.filter((q) => !done.has(q.id) && !q.review && (roads || !q.road) && [].concat(q.after ?? []).every(c.done) && test(q.when, c)
      && q.steps.every((s) => s.do !== 'attest' || c.settled >= s.n));
    if (!open.length) break;
    const q = open.sort((a, b) => a.lvl - b.lvl || (own(b.realm) === realm) - (own(a.realm) === realm))[0];
    const base = own(q.realm);
    walk(npcAt(base), base); t.wait += R.talk; text(pick(q.offer, c));
    for (const s of q.steps) {
      const cx = ctx(), oath = own(s.realm ?? q.realm);
      if (!test(s.if, cx)) continue;
      if (s.site) walk(...placeAt(q, s.site));
      if (s.do === 'talk' || s.do === 'choose' || s.do === 'bring') {
        if (s.do === 'bring') { // half found or made, half taken back from the camps
          const units = Object.values(s.need).reduce((a, b) => a + b, 0);
          walk(campAt(oath, n), oath); kill('common', Math.ceil(units / 2)); t.gather += Math.floor(units / 2) * 9;
        }
        walk(npcAt(oath), oath); t.wait += R.talk;
      }
      if (s.do === 'kill') { walk(campAt(oath, n), oath); kill(s.what === 'veteran' ? 'veteran' : 'common', s.n); }
      if (s.do === 'help') { walk(campAt(oath, n), oath); kill('veteran', s.n); }
      if (s.do === 'hunt') kill(s.what, s.n);
      if (s.do === 'hold') { t.fight += s.secs; kills += Math.floor(s.secs / 14); gain(Math.floor(s.secs / 14) * wildXp(lvl) * (18 + 9 * lvl)); }
      if (s.do === 'camp') t.wait += s.secs;
      if (s.do === 'cast') t.wait += s.n * R.cast;
      if (s.do === 'rift') { t.fight += R.rift; gain(xpForLevel(lvl) * wildXp(lvl) * 0.28); }
      if (s.do === 'choose') {
        text(pick(s.ask, cx)); t.wait += R.decide;
        const k = choose?.(s, cx) ?? Object.keys(s.opts).find((o) => test(s.opts[o].when, cx) && !s.opts[o].back);
        for (const o of Object.values(s.opts)) { text(o.label); text(o.hint); }
        text(pick(s.opts[k].say, cx)); choices[s.key] = k;
      } else text(pick(s.say, cx));
    }
    done.add(q.id);
    gain(reward(q, lvl, xp, share));
    if (lvl >= 30 && !last) last = done.size;
  }
  const hours = Object.values(t).reduce((a, b) => a + b, 0) / 3600, h = (s) => (s / 3600).toFixed(1);
  return { hours, level: lvl, last, // quests done when the last level came
    quests: done.size, kills, read, arcs: ARCS.length, parts: t,
    report: `${done.size} quests in one telling, ${hours.toFixed(1)} h: travel ${h(t.travel)}, fighting ${h(t.fight)}, reading ${h(t.read)} (${read} words), gathering ${h(t.gather)}, talk and waiting ${h(t.wait)}; ${Math.round(kills)} creatures; level ${from} to ${lvl}` };
}
