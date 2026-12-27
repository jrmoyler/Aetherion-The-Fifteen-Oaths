// The first hour, played by a bot and written down.
//
//   node tools/qa/first-hour.mjs                                  every Oath and class, three skill levels, 60 minutes
//   node tools/qa/first-hour.mjs --oaths 1,9 --cls ninja --skill average --minutes 40 --seed 7
//   node tools/qa/first-hour.mjs --difficulty veteran ...          the same on Story or Veteran
//   node tools/qa/first-hour.mjs --json out.json                  the raw rows as well (feed one back with --read out.json)
//
// It plays the offline world with the client's own messages (all through the server's validator) and the client's own
// objective marker. Nothing edits player state. It reads dialogue at a human pace, misses telegraphs at the rate its
// skill allows, spends what it earns, and takes rifts it passes. What it cannot see: walls, camera, and whether a blow
// feels good. Numbers are for finding outliers and dead stretches, not for proving that anything is fun.
import { readFileSync, writeFileSync } from 'node:fs';
import { CLASSES, OATHS } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { campaignFinished } from '../../shared/sim/campaign.js';
import { teleOf, teleHits, teleEscape } from '../../shared/sim/moves.js';
import { MOUNT } from '../../shared/sim/motion.js';
import { lavaAt } from '../../shared/terrain.js';
import { MOLTEN_THRESHOLD } from '../../shared/environment.js';
import { QUEST_BY_ID } from '../../shared/saga/index.js';
import { routedWaypoint, trackedObjective } from '../../game/src/ui/questNavigation.js';
import { bindOffer } from '../../shared/sim/armory.js';
import { validate } from '../../server/lib/validate.js';

/** wpm: reading pace. see/delay: share of telegraphs noticed and how late. gap: hesitation between presses, ms. */
export const SKILL = {
  casual:  { wpm: 200, see: 0.45, delay: 650, gap: 700, dodge: 0, finish: 0.3, run: 1.2, potion: 0.3, kite: false, ult: 0.02 },
  average: { wpm: 260, see: 0.75, delay: 400, gap: 220, dodge: 0.25, finish: 0.7, run: 1.45, potion: 0.45, kite: true, ult: 0.1 },
  skilled: { wpm: 420, see: 0.95, delay: 220, gap: 40, dodge: 0.65, finish: 0.95, run: 1.45, potion: 0.5, kite: true, ult: 0.5 },
};
const RARITY = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
class Over extends Error {}

export function playHour({ oath, cls, skill = 'average', minutes = 60, seed = 15015, trace = false, difficulty = null }) {
  const K = SKILL[skill], id = 'c1', END = minutes * 60000;
  // The options the page itself uses (game/src/net/simHost.js), without its wandering bots.
  const sim = createSim({ seed, bots: 0, campaign: true, allowSpawnParam: true, firstEventMs: 75000, now: () => 1.7e12 });
  const S = sim._S;
  sim.addPlayer(id, { name: 'Traveler', oath, cls });
  const p = S.players.get(id);
  let rs = seed * 7919 + oath.charCodeAt(6) * 31 + (cls === 'ninja' ? 7 : 13);
  const rnd = () => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---------------------------------------------------------------- the notebook
  const R = {
    oath, cls, skill, first: {}, news: [], ttk: {}, deaths: [], levels: {}, marks: {}, walked: 0, legs: [], kills: {}, taken: 0, dealt: 0,
    from: {}, fightMs: 0, starvedMs: 0, idleMs: 0, busyMs: 0, rifts: 0, riftFails: 0, quests: 0, feats: [], best: 'common', styles: {}, spent: 0, potions: 0, stop: null,
  };
  const secs = () => Math.round(S.t / 100) / 10;
  const first = (k) => { if (R.first[k] == null) { R.first[k] = secs(); news(k); } };
  const news = (what) => { R.news.push([secs(), what]); if (trace) console.log(String(Math.round(S.t / 1000)).padStart(5), `L${p.lvl}`, what); };
  let actAt = 0, quiet = [0, 0, '']; // longest stretch with no blow, word, find or arrival
  const act = () => { if (S.t - actAt > quiet[0]) quiet = [S.t - actAt, actAt]; actAt = S.t; };
  const use = {}; // technique -> {n casts, hit: casts that touched anything, dmg}
  const opened = new Map(); // creature -> first blow

  const send = (m) => { const clean = validate(m); if (!clean) throw new Error('refused by the validator: ' + JSON.stringify(m)); sim.handle(id, clean); };
  const dangers = [], blows = [];
  let events = [], pressAt = 0, broken = null, moved = 0, last = { x: p.x, z: p.z }, wasUlt = false, spells = 0;
  const seenKinds = new Set();

  function tick() {
    events = [];
    const mo = p.mount;
    for (const o of sim.tick(1 / TICK_HZ)) {
      const e = o.to === id || o.to === '*' ? o.msg?.e : null;
      if (!e) continue;
      events.push(e);
      note(e);
    }
    void mo;
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    const d = dist(p, last); if (d < 12) { R.walked += d; moved += d; } last = { x: p.x, z: p.z };
    if (p.lvl && R.levels[p.lvl] == null) { R.levels[p.lvl] = secs(); if (p.lvl > 1) { first('level'); news('level ' + p.lvl); } }
    const u = p.ult && (p.lvl >= 5 || p.riftClears >= 1);
    if (u && !wasUlt) { wasUlt = true; first('ultimate'); }
    for (const m of [10, 15, 20, 30, 40, 60]) if (S.t >= m * 60000 && !R.marks[m]) R.marks[m] = { lvl: p.lvl, gold: p.gold, shards: p.mastery.shards, rifts: R.rifts, deaths: R.deaths.length, hp: p.mhp, step: p.campaignStep + '/' + p.chainStep, bag: p.inventory.length };
    if (S.t >= END) throw new Over();
    if (!p.alive) { died(); return false; }
    return true;
  }
  function died() {
    dangers.length = 0; blows.length = 0; broken = null;
    for (let i = 0; i < 20 * 30 && !p.alive; i++) { if (i > 50 && i % 20 === 0) send({ t: 'respawn' }); sim.tick(1 / TICK_HZ); }
    if (!p.alive) throw new Error('the shrine would not give them back');
    last = { x: p.x, z: p.z }; actAt = S.t;
  }
  function note(e) {
    const mob = (x) => { const m = x != null && S.ents.get(x); return m?.k === 'm' && !m.own ? m : null; };
    switch (e.type) {
      case 'hit': {
        const src = mob(e.src), dst = mob(e.dst);
        if (e.dst === id && src) { R.taken += e.amount; act(); }
        if (dst && (e.src === id || S.ents.get(e.src)?.own === id)) {
          R.dealt += e.amount; act();
          const k = e.dot ? 'over time' : e.ability ?? 'other'; R.from[k] = (R.from[k] ?? 0) + e.amount;
          const u = use[e.ability]; if (u && u.open) { u.hit++; u.open = false; } if (u) u.dmg += e.amount;
          if (!dst.wild) first('fight');
          if (!opened.has(dst.id)) { opened.set(dst.id, { t: S.t, m: dst }); const k = dst.role + ':' + dst.name; if (!seenKinds.has(k)) { seenKinds.add(k); news('meets ' + dst.name); } }
          if (dst.role === 'boss' && !dst.wild) first('boss met');
          if (dst.riftWave && dst.script) first('warden met');
          if (e.rx) first('reaction');
        }
        break;
      }
      case 'death': {
        if (e.id === id) { const k = S.ents.get(e.killer); R.deaths.push({ t: secs(), lvl: p.lvl, by: k ? `${k.name} (${k.role} ${k.lvl}${k.rift ? ', rift' : k.saga ? ', saga' : ''})` : e.by || 'ground' }); news('falls to ' + (k?.name ?? 'the ground')); break; }
        const m = opened.get(e.id)?.m; // kept from the first blow: a warden is gone from the world by the time its death is read
        if (m && opened.has(e.id)) {
          const role = m.riftWave && m.script ? 'warden' : m.role === 'boss' ? 'boss' : m.wild ? 'game' : m.role;
          (R.ttk[role] ??= []).push((S.t - opened.get(e.id).t) / 1000); R.kills[role] = (R.kills[role] ?? 0) + 1;
          if (m.camp?.storyEncounter || m.role === 'boss') (R.story ??= []).push([m.camp?.storyEncounter ?? (m.saga ? 'saga' : m.lair ? 'lair' : 'other'), m.role, m.lvl, p.lvl, Math.round((S.t - opened.get(e.id).t) / 100) / 10]);
          opened.delete(e.id);
          first(role === 'boss' ? 'boss' : role === 'warden' ? 'warden' : 'kill');
        }
        break;
      }
      case 'loot': act(); for (const i of e.items ?? []) { if (!RARITY.includes(i.rarity)) continue; first('loot'); if (RARITY.indexOf(i.rarity) > RARITY.indexOf(R.best)) { R.best = i.rarity; news('first ' + i.rarity); } } break;
      case 'quest': if (e.quest?.done) { R.quests++; act(); news('done: ' + (e.quest.title ?? e.quest.id)); } break;
      case 'system': if (/^Finished: /.test(e.text)) { R.quests++; act(); news(e.text); } break;
      case 'riftOpen': first('rift seen'); break;
      case 'riftStart': first('rift'); act(); break;
      case 'riftClear': R.rifts++; act(); news('rift sealed, tier ' + e.tier); first('rift sealed'); break;
      case 'riftFail': R.riftFails++; news('rift lost: ' + e.reason); break;
      case 'record': if (e.kind === 'achievement') { R.feats.push(e.key); news('feat: ' + e.name); } else if (e.kind === 'boss') news(`boss record ${e.name} ${Math.round(e.ms / 1000)} s ${e.rank ?? ''}`); break;
      case 'world': if (e.state === 'start') first('world event'); break;
      case 'discover': act(); news('shrine'); break;
      case 'npc': act(); break;
      case 'mount': if (e.id === id && e.on) first('ride'); break;
      case 'poise': if (e.op === 'broken') { R.breaks = (R.breaks ?? 0) + 1; first('stance broken'); } if (e.op === 'broken') broken = rnd() < K.finish ? { id: e.id, until: S.t + e.sec * 1000 } : null; else if (e.op === 'closed') broken = null; break;
      case 'finisher': if (e.op === 'start' && e.src === id) first('finisher'); break;
      case 'style': if (e.rank !== 'D' && R.styles[e.rank] == null) { R.styles[e.rank] = secs(); if (e.rank !== 'C') news('style ' + e.rank); } break;
      case 'interrupt': for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].src === e.id) dangers.splice(i, 1); break;
      case 'cast': {
        if (e.src === id && e.slot > 0) { const u = use[e.ability] ??= { n: 0, hit: 0, dmg: 0 }; u.n++; u.open = true; }
        if (!mob(e.src) && e.src !== null) break;
        if (rnd() > K.see) break;
        const from = S.t + K.delay * (0.7 + rnd() * 0.6), until = S.t + (e.wind ?? e.castTime ?? 0) * 1000 + (e.linger ?? 0) * 1000 + 100;
        if (e.strike && e.target === id) { if (rnd() < K.dodge) blows.push(S.t + (e.wind ?? e.castTime ?? 0) * 1000 - 110); break; }
        const tele = teleOf(e);
        if (tele && !(e.follow === id && !e.locked) && !(e.breakable && e.shape === 'zone' && tele.r > 20)) dangers.push({ tele, src: e.src, from, until });
        break;
      }
      default:
    }
    if (e.type === 'fail' && e.reason === 'mana') R.oom = (R.oom ?? 0) + 1;
  }

  // ---------------------------------------------------------------- hands and feet
  const ranged = CLASSES[cls].basicRange > 10;
  const stride = () => (p.mount ? MOUNT.gallop * 0.95 : CLASSES[cls].moveSpeed * K.run) / TICK_HZ;
  function step(goal, face = goal) {
    const d = dist(p, goal), f = d > 0 ? Math.min(1, stride() / d) : 0, x = p.x + (goal.x - p.x) * f, z = p.z + (goal.z - p.z) * f;
    send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(face.x - p.x, face.z - p.z), anim: 'run' });
  }
  function evade() {
    for (let i = blows.length - 1; i >= 0; i--) if (S.t >= blows[i]) { blows.splice(i, 1); send({ t: 'dodge' }); }
    const z = dangers.find((d) => d.from <= S.t && teleHits(d.tele, p.x, p.z, 1.2));
    if (!z) return false;
    const out = teleEscape(z.tele, p.x, p.z);
    step({ x: p.x + out.x * 5, z: p.z + out.z * 5 });
    return true;
  }
  const hunters = (r = 45) => S.grid.query(p.x, p.z, r, [], (m) => m.k === 'm' && m.alive && !m.own && m.threat.has(id) && m.state !== 'return');
  const potion = () => { const i = p.potionCd <= S.t && p.inventory.find((x) => x.key === 'potion'); if (i) { send({ t: 'use', item: i.id }); R.potions++; } return !!i; };
  const worth = (i) => { const s = i?.stats; return s ? (s.power ?? 0) * 2 + (s.hp ?? 0) * 0.35 + (s.armor ?? 0) + (s.crit ?? 0) * 100 : 0; };
  function dress() {
    for (const i of [...p.inventory]) if (i.kind === 'gear' && i.lvl <= p.lvl + 2 && worth(i) > worth(p.equipment[i.slot]) * 1.02) { const n = p.equipment[i.slot]; send({ t: 'equip', item: i.id }); if (n !== p.equipment[i.slot]) R.upgrades = (R.upgrades ?? 0) + 1; }
    if (p.mastery.shards >= 2) for (const perk of ['edge', 'vigor', 'hunger', 'focus', 'bulwark', 'sight', 'riftborn']) { const s = p.mastery.shards; send({ t: 'mastery', op: 'buy', perk }); if (p.mastery.shards < s) { R.spent += s - p.mastery.shards; first('mastery'); news('mastery ' + perk); } }
  }

  /** One tick of a fight. False when there is nobody to fight. */
  function fight(want) {
    const foes = S.grid.query(p.x, p.z, want ? 80 : 45, [], (m) => m.k === 'm' && m.alive && !m.own && !m.invuln && m.state !== 'return' && ((m.threat.has(id) && dist(m, p) < 45) || want?.(m)));
    if (!foes.length) return false;
    if (p.mount) send({ t: 'mount', on: false });
    const foe = foes.sort((a, b) => dist(a, p) - dist(b, p) - (a.obj ? 30 : 0) + (b.obj ? 30 : 0))[0], d = dist(foe, p);
    const dt = 1000 / TICK_HZ, live = foe.threat.has(id);
    if (live) R.fightMs += dt;
    if (p.hp < K.potion * p.mhp) potion();
    else if (K.ult >= 0.1 && p.mp < 0.2 * p.mmp && p.potionCd <= S.t) { const i = p.inventory.find((x) => x.key === 'ether'); if (i) send({ t: 'use', item: i.id }); }
    if (!evade()) {
      const t = broken && broken.until > S.t ? S.ents.get(broken.id) : null;
      if (t?.alive && dist(t, p) < 14 && !p.casting) {
        if (dist(t, p) <= 3.3 + (t.radius ?? .5)) { send({ t: 'finisher', target: t.id }); broken = null; } else step(t);
      } else if (d > CLASSES[cls].basicRange - 0.9) step(foe);
      else if (!p.casting) {
        const ready = [1, 2, 3, 4, 5].filter((k) => p.hotbar[k] && p.cds[k] <= S.t && !(p.hotbar[k].shape === 'self' && p.hotbar[k].healing && p.hp > .7 * p.mhp));
        const paid = ready.filter((k) => p.mp >= (p.hotbar[k].mana ?? 0)), basic = p.cds[0] <= S.t;
        if (ready.length && !paid.length) R.starvedMs += dt;
        if (!paid.length && !basic) R.idleMs += dt;
        if (p.ult?.charge >= 100 && wasUlt && rnd() < K.ult) { send({ t: 'ult', target: foe.id, aim: { x: foe.x, y: foe.y, z: foe.z }, dir: { x: (foe.x - p.x) || 0.01, z: foe.z - p.z } }); if (p.ult.active || p.ult.charge < 100) first('ultimate used'); }
        if (S.t >= pressAt && (paid.length || basic)) {
          const slot = paid.length && p.gcd <= S.t ? paid[Math.floor(rnd() * paid.length)] : basic ? 0 : null;
          if (slot != null) {
            send({ t: 'target', id: foe.id });
            send({ t: 'cast', slot, target: foe.id, aim: { x: foe.x, y: foe.y, z: foe.z }, dir: { x: (foe.x - p.x) || 0.01, z: foe.z - p.z } });
            pressAt = S.t + K.gap * (0.6 + rnd() * 0.8);
          }
        } else if (ranged && K.kite && !foe.ranged && d < 8) {
          const a = Math.atan2(p.x - foe.x, p.z - foe.z) + (dist(p, foe.home ?? foe) > 18 ? 1.6 : 0.5);
          step({ x: p.x + Math.sin(a) * 5, z: p.z + Math.cos(a) * 5 }, foe);
        }
      }
    }
    tick();
    return true;
  }
  /** Stand still for this long unless something bites. */
  function wait(ms) { const t = S.t + ms; while (S.t < t) { if (hunters(20).length) { if (!fight()) tick(); } else tick(); } }
  function breathe(share = 0.75) { while (p.alive && p.hp < share * p.mhp && !hunters().length) { const h = p.hp; wait(1000); if (p.hp <= h) { if (!potion()) break; } } }

  /** A rift that is running is finished; one standing open within sight is taken. */
  function rift() {
    const r = S.rifts.list.find((x) => dist(x, p) < (x.state === 'active' ? 60 : 75) && (x.state === 'open' || x.participants.has(id)));
    if (!r || (r.state === 'open' && (r.tier > Math.floor((p.lvl + 5) / 3) || r.shunned))) return false;
    if (r.state === 'open') { dress(); if (p.hp < 0.8 * p.mhp && !hunters().length) breathe(0.85); if (!hunters(25).length) step(r); if (!fight()) tick(); if ((r.tries = (r.tries ?? 0) + 1) > 1200) r.shunned = true; return true; }
    if (!fight((m) => m.rift === r.id)) { if (dist(r, p) > 6) step(r); tick(); }
    return true;
  }
  const dry = (a, b) => { const n = Math.ceil(dist(a, b) / 3); for (let i = 1; i <= n; i++) if (lavaAt(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) >= MOLTEN_THRESHOLD) return false; return true; };
  function around(goal) {
    if (dry(p, goal)) return goal;
    const dx = goal.x - p.x, dz = goal.z - p.z, l = dist(p, goal);
    for (let w = 20; w <= 400; w += 20) for (const t of [.5, .25, .75]) for (const s of [1, -1]) { const b = { x: p.x + t * dx - s * w * dz / l, z: p.z + t * dz + s * w * dx / l }; if (dry(p, b) && dry(b, goal)) return b; }
    return goal;
  }
  function go(point, radius, { still = () => true } = {}) {
    const from = moved, t0 = S.t; let bend = null, bendFor = null, rode = 0, best = Infinity, bestAt = S.t;
    while (dist(p, point) > radius) {
      if (!still()) return false;
      const left = dist(p, point);
      if (left < best - 3) { best = left; bestAt = S.t; } else if (S.t - bestAt > 240000) throw new Error(`stuck on the way to ${JSON.stringify(point)} at ${Math.round(p.x)},${Math.round(p.z)}`);
      const known = S.sanctuaries.find((s) => dist(s.shrine, point) < 420 && p.discovered.has(s.oathId));
      if (left > 650 && known && dist(known.shrine, p) > 500 && !hunters().length && p.combatUntil <= S.t && S.t >= p.travelAt) { send({ t: 'travel', shrine: known.oathId }); tick(); wait(1500); continue; }
      if (rift()) { bend = null; continue; }
      if (hunters(p.mount ? 9 : 16).length) { if (!fight()) tick(); continue; }
      if (p.hp < 0.45 * p.mhp && p.lava < MOLTEN_THRESHOLD) breathe();
      if (!p.mount && left > 90 && skill !== 'casual' && S.t > rode && p.combatUntil <= S.t && !S.inSafe(p.x, p.z) && p.campaignStep >= 3) { rode = S.t + 8000; send({ t: 'mount', on: true }); }
      const way = routedWaypoint(p, point);
      if (bendFor !== way.x + way.z || !bend) { bend = around(way); bendFor = way.x + way.z; }
      if (dist(p, bend) < 2) bend = way;
      if (!evade()) step(bend);
      tick();
    }
    if (p.mount) send({ t: 'mount', on: false });
    if (moved - from > 30) R.legs.push([Math.round(moved - from), Math.round((S.t - t0) / 1000)]);
    return true;
  }
  const read = (text) => { const ms = String(text ?? '').split(/\s+/).length / K.wpm * 60000; R.busyMs += ms; act(); wait(Math.max(900, ms)); act(); };
  function speak(npc, option) { send(option ? { t: 'dialog', npc: npc.id, option } : { t: 'interact', id: npc.id }); tick(); const e = events.find((x) => x.type === 'npc'); if (e) read(e.text); return e; }

  // ---------------------------------------------------------------- what to do next
  function shop() {
    const n = S.npcs.find((x) => x.role === 'quartermaster' && dist(x, p) < 70), have = () => p.inventory.find((i) => i.key === 'potion')?.qty ?? 0;
    if (!n || have() >= 4 || p.gold < 60 || p.campaignStep < 6) return;
    go(n, 5);
    for (let i = 0; i < 6 && have() < 6 && p.gold > 40; i++) { send({ t: 'dialog', npc: n.id, option: 'buy-potion' }); tick(); }
    if (p.inventory.length > 12) { send({ t: 'dialog', npc: n.id, option: 'sell' }); tick(); }
  }
  /** The artisan: shards into the blade when it reaches the next rarity, then coin into its temper while it still takes any. */
  function artisan() {
    const w = p.equipment.weapon, n = S.npcs.find((x) => x.role === 'artisan' && dist(x, p) < 90);
    if (!n || !w || p.campaignStep < 6) return;
    const up = bindOffer(w), bind = up && p.mastery.shards >= up.shards, cost = () => S.price(p, n, S.temperCost(w)), room = () => w.lvl < p.lvl + 2 && p.gold > cost() + 150;
    if (!bind && !room()) return;
    go(n, 5); speak(n);
    if (bind) { send({ t: 'dialog', npc: n.id, option: 'bind' }); tick(); R.bound = (R.bound ?? 0) + 1; R.spent += up.shards; first('bound'); news(`${w.name} bound ${up.rarity}`); }
    for (let i = 0; i < 4 && room(); i++) { const g = p.gold; send({ t: 'dialog', npc: n.id, option: 'temper' }); tick(); if (p.gold === g) break; R.tempered = (R.tempered ?? 0) + 1; }
  }
  function campaign(q) {
    dress();
    const w = q.waypoint, same = () => p.quests.has(q.id);
    if (q.kind === 'talk') {
      go(w, 6); const n = S.npcs.find((x) => dist(x, w) < 0.1), e = n && speak(n), c = e?.options?.find((o) => o.id === 'story-evidence');
      if (c) { if (R.first.choice == null) first('choice'); speak(n, c.id); }
      const lead = e?.options?.find((o) => o.id.startsWith('sg:home:')); if (lead) speak(n, lead.id);
    } else if (q.kind === 'kill') {
      if (!go(w, 20)) return;
      if (p.hp < 0.8 * p.mhp) breathe(0.9);
      const site = S.storyEncounters.find((s) => !s.resolved && dist(s, w) < 0.1), t = S.t;
      while (same() && S.t - t < 150000) { const deaths = R.deaths.length; if (!fight((m) => site?.mobs.includes(m) || (m.encounterOwner && site?.mobs[0]?.id === m.encounterOwner))) tick(); if (R.deaths.length > deaths) return; }
    } else { go(w, 6); const s = S.sanctuaries.find((x) => dist(x.shrine, w) < 0.1); if (s) { send({ t: 'interact', id: 'shrine:' + s.oathId }); tick(); wait(1200); } }
  }
  function saga(a) {
    const q = QUEST_BY_ID[a.id], w = a.waypoint;
    if (!w) { tick(); return; }
    if (['talk', 'choose'].includes(a.kind) || (a.kind === 'bring' && a.progress >= a.need)) {
      const n = S.npcs.find((x) => dist(x, w) < 0.1); go(n, 5); const e = speak(n), o = e?.options?.find((x) => x.id.startsWith(`sg:${a.id}:`)); if (o) speak(n, o.id);
      return;
    }
    const r = { scout: 8, camp: 6, hold: 8, cast: 10, hunt: 20, rift: 4 }[a.kind] ?? 25;
    const mine = (m) => (['hunt', 'hold'].includes(a.kind) ? m.saga?.startsWith(q.id) : a.kind === 'rift' ? !!m.rift : !m.worldBoss && m.role !== 'boss' && !m.wild && m.lvl <= p.lvl + 3);
    if (dist(p, w) > r && !(dist(p, w) < 60 && !['scout', 'camp', 'cast'].includes(a.kind) && fight(mine))) { go(w, r); return; }
    if (p.hp < 0.7 * p.mhp && !hunters().length) breathe();
    if (a.kind === 'cast' && !p.casting) { const k = [1, 2, 3, 4, 5].find((s) => p.cds[s] <= S.t && p.mp >= (p.hotbar[s].mana ?? 0)); if (k) send({ t: 'cast', slot: k, aim: { x: p.x + 5, y: p.y, z: p.z } }); act(); }
    if (!fight(mine)) tick();
  }
  function roam() {
    // Nothing on the marker: what a person would do is take the nearest tale at their level, then a bounty, then a camp.
    const v = S.youState(p).saga, offer = v.available.filter((x) => x.lvl <= p.lvl + 1 && !(refused.get(x.id) > S.t)).sort((x, y) => (y.arc === 'main') - (x.arc === 'main') || !!y.home - !!x.home || x.lvl - y.lvl)[0];
    if (offer) {
      const q = QUEST_BY_ID[offer.id], n = S.npcs.find((x) => x.oath === offer.realm && x.role === q.giver);
      const known = p.discovered.has(offer.realm) || dist(n, p) < 900;
      if (n && known) { go(n, 5); speak(n); send({ t: 'saga', op: 'accept', id: offer.id }); tick(); if (p.saga.active.has(offer.id)) { news('takes: ' + offer.title); send({ t: 'saga', op: 'track', id: offer.id }); return; } }
      refused.set(offer.id, S.t + 600000);
      return;
    }
    R.aimlessMs = (R.aimlessMs ?? 0);
    const t = S.t, camp = S.camps.filter((c) => c.level <= p.lvl + 1 && c.mobs.some((m) => m.alive)).sort((x, y) => dist(x, p) - dist(y, p) - (x.level - y.level) * 60)[0];
    if (camp) { go(camp, 22); const t1 = S.t; while (camp.mobs.some((m) => m.alive) && S.t - t1 < 90000) { if (!fight((m) => camp.mobs.includes(m))) tick(); } } else wait(5000);
    R.aimlessMs += S.t - t;
  }
  const refused = new Map();
  const pinned = { id: null, at: 0 };
  if (difficulty) send({ t: 'records', op: 'difficulty', value: difficulty });
  try {
    read(p.quests.values().next().value?.text); // the opening card
    for (;;) {
      dress(); shop(); artisan();
      const you = S.youState(p);
      if (!campaignFinished(p)) { const q = trackedObjective(you.quests); if (q) { campaign(q); continue; } }
      if (R.first['campaign done'] == null && campaignFinished(p)) { first('campaign done'); R.stop ??= secs(); }
      const a = you.saga.active.find((x) => x.id === you.saga.tracked) ?? you.saga.active[0];
      if (a) {
        const k = a.id + a.step; if (pinned.id !== k) { pinned.id = k; pinned.at = S.t; news(`saga: ${a.objective.slice(0, 70)}`); }
        if (S.t - pinned.at > 900000) { R.stalled = (R.stalled ?? []).concat(k); }
        saga(a); continue;
      }
      roam();
    }
  } catch (e) { if (!(e instanceof Over)) { R.error = e.message; } }
  act();
  R.quiet = [Math.round(quiet[0] / 1000), Math.round(quiet[1] / 1000)];
  R.news.sort((a, b) => a[0] - b[0]);
  let gap = [0, 0], at = 0; for (const [t] of [...R.news, [Math.min(END, S.t) / 1000]]) { if (t - at > gap[0]) gap = [Math.round(t - at), Math.round(at)]; at = t; }
  R.use = Object.fromEntries(Object.entries(use).map(([k, u]) => [k, [u.n, u.hit, Math.round(u.dmg)]]));
  R.weapon = `${p.equipment.weapon?.name} (${p.equipment.weapon?.rarity} ${p.equipment.weapon?.lvl}, ${p.equipment.weapon?.arsenal})`; R.power = p.stats.power;
  R.stale = gap; R.lvl = p.lvl; R.gold = p.gold; R.shards = p.mastery.shards; R.violations = p.violations; R.secs = secs();
  return R;
}

// ---------------------------------------------------------------- reading it
const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const clock = (s) => (s == null ? '-' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
export function report(rows) {
  const out = [], table = (head, body) => { out.push('| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...body.map((r) => '| ' + r.join(' | ') + ' |'), ''); };
  const skills = Object.keys(SKILL).filter((s) => rows.some((r) => r.skill === s));
  const of = (s) => rows.filter((r) => r.skill === s);
  out.push(`### Pacing, median of ${rows.length} runs (worst in brackets)`, '');
  const keys = ['fight', 'kill', 'loot', 'level', 'rift', 'rift sealed', 'warden', 'mastery', 'bound', 'ride', 'ultimate used', 'stance broken', 'finisher', 'boss', 'campaign done'];
  table(['first', ...skills], keys.map((k) => [k, ...skills.map((s) => { const v = of(s).map((r) => r.first[k]), n = v.filter((x) => x != null); return `${clock(med(v))} (${n.length < v.length ? `${v.length - n.length} never` : clock(Math.max(...n))})`; })]));
  const stat = (name, f, w = Math.max) => [name, ...skills.map((s) => { const v = of(s).map(f); return `${med(v)} (${w(...v)})`; })];
  const at = (m, k) => (r) => r.marks[m]?.[k] ?? 0;
  table(['over the session', ...skills], [
    stat('level at 15 min', at(15, 'lvl'), Math.min), stat('level at 40 min', at(40, 'lvl'), Math.min), stat('level at 60 min', (r) => r.lvl, Math.min),
    stat('falls in the hour', (r) => r.deaths.length), stat('longest quiet, s', (r) => r.quiet[0]), stat('longest with nothing new, s', (r) => r.stale[0]),
    stat('gold at 40 min', at(40, 'gold'), Math.min), stat('gold at 60 min', (r) => r.gold), stat('shards unspent', (r) => r.shards), stat('rifts sealed', (r) => r.rifts, Math.min), stat('rifts lost', (r) => r.riftFails),
    stat('longest walk, m', (r) => Math.max(0, ...r.legs.map((l) => l[0]))), stat('median walk, m', (r) => med(r.legs.map((l) => l[0]))),
    stat('fight share, %', (r) => Math.round(r.fightMs / r.secs / 10), Math.min), stat('out of mana, % of fight', (r) => Math.round(100 * r.starvedMs / r.fightMs)), stat('nothing to press, % of fight', (r) => Math.round(100 * r.idleMs / r.fightMs)),
    stat('stances broken', (r) => r.breaks ?? 0, Math.min), stat('feats', (r) => r.feats.length, Math.min),
  ]);
  const roles = ['common', 'veteran', 'elite', 'warden', 'boss'];
  table(['time to kill, s', ...skills], roles.map((k) => [k, ...skills.map((s) => { const v = of(s).flatMap((r) => r.ttk[k] ?? []); return v.length ? `${med(v).toFixed(1)} (n ${v.length})` : '-'; })]));
  const marks = ['ambush', 'breach', 'return-2', 'return-4', 'return-6', 'return-7', 'saga'];
  table(['story fights: seconds each foe stood (hero level / foe level)', ...skills], marks.map((k) => [k, ...skills.map((s) => { const v = of(s).flatMap((r) => (r.story ?? []).filter((x) => x[0] === k)); return v.length ? `${med(v.map((x) => x[4])).toFixed(1)} s (L${med(v.map((x) => x[3]))} / L${med(v.map((x) => x[2]))})` : '-'; })]));
  for (const s of skills) {
    const kits = of(s), dps = kits.map((r) => r.dealt / (r.fightMs / 1000)), m = med(dps);
    out.push(`### Kits, ${s}`, '');
    table(['Oath', 'class', 'dmg/s in fight', 'vs median', 'taken/min', 'falls', 'common s', 'elite s', 'warden s', 'boss s', 'no mana %', 'L40', 'first boss', 'stale s (at)', 'end'],
      kits.map((r, i) => [r.oath, r.cls, dps[i].toFixed(0), (dps[i] / m).toFixed(2), Math.round(r.taken / (r.fightMs / 60000)), r.deaths.length, ...['common', 'elite', 'warden', 'boss'].map((k) => med(r.ttk[k] ?? [])?.toFixed(1) ?? '-'), Math.round(100 * r.starvedMs / r.fightMs), r.marks[40]?.lvl ?? '-', clock(r.first.boss), `${r.stale[0]} (${clock(r.stale[1])})`, r.error ? r.error.slice(0, 60) : 'L' + r.lvl]));
  }
  return out.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] ?? true : d; };
  const list = (k, all) => { const v = arg(k, null); return v ? String(v).split(',') : all; };
  let rows = [];
  if (arg('read')) for (const f of arg('read').split(',')) rows.push(...JSON.parse(readFileSync(f)));
  else {
    const oaths = list('oaths', OATHS.map((o) => String(o.index))).map((n) => OATHS[Number(n) - 1].id);
    for (const skill of list('skill', Object.keys(SKILL))) for (const oath of oaths) for (const cls of list('cls', ['ninja', 'sorcerer'])) {
      const t = Date.now(), r = playHour({ oath, cls, skill, minutes: Number(arg('minutes', 60)), seed: Number(arg('seed', 15015)), trace: process.argv.includes('--trace'), difficulty: arg('difficulty', null) });
      rows.push(r);
      console.error(`${oath} ${cls} ${skill}: L${r.lvl}, ${r.deaths.length} falls, ${r.rifts} rifts, ${r.quests} quests, ${((Date.now() - t) / 1000).toFixed(0)} s${r.error ? ' ERROR ' + r.error : ''}`);
      if (arg('json')) writeFileSync(arg('json'), JSON.stringify(rows));
    }
  }
  console.log(report(rows));
}
