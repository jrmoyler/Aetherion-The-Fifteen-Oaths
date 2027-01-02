// The road between two pages of the story. Most steps of the long story are walks to a person or a place, and the walk
// used to be empty. Two things happen on it now, both with creatures and moves the realms already have:
//   - after a quiet stretch on foot, somebody is waiting: a pack, a toll of one veteran and its hands, or a lone hunter;
//   - a place a hero is sent to look at may be held. It is looked at once its keepers are down, or gone.
// Both belong to the one hero (or party) they came for, are forgotten when that hero falls or outruns them, and never
// touch a hero who is under level ROAD.minLvl after the opening, mounted, in a sanctuary, a rift or another fight.
// A hero who falls on the road also wakes near where the road was last quiet, not a shrine away.
import { CREATURES } from '../creatures.js';
import { createMob, engage } from './mobs.js';
import { campaignFinished } from './campaign.js';
import { landOk } from './world.js';
import { lavaAt } from '../terrain.js';
import { makeRng } from './util.js';
import { OATH_BY_ID } from '../oaths.js';
import { FOREWARNED } from '../saga/services.js';

export const id = 'roads';
export const ROAD = Object.freeze({
  minLvl: 8, quiet: [34000, 52000], // ms without a fight, on foot in the wilds, before somebody is waiting
  walked: 190,                      // m walked in that time: standing still at a stall draws nobody
  ahead: [24, 32], leave: 95, lost: 25000, mercy: 150000, // mercy: ms after a fall in which nobody new steps out
  keepers: 48,                      // m from a held place at which its keepers are seen
  wakeFrom: 90, wakeMin: 38,        // m: a shrine nearer than this will do; how far from the foe a hero wakes
});
/** What may be waiting. hp is for one pair of hands. */
export const WAITING = Object.freeze({
  pack: { line: 'The verge moves. An ambush.', mobs: [['common', 0.8], ['common', 0.8], ['common', 0.8], ['common', 0.8]] },
  toll: { line: 'Somebody has decided that this is their road.', mobs: [['veteran', 0.9], ['common', 0.8], ['common', 0.8]] },
  hunter: { line: 'You have been followed. It has stopped hiding, and it is not alone.', mobs: [['elite', 0.6], ['common', 0.8], ['common', 0.8]] },
  pair: { line: 'Two of them, one on each side of the road.', mobs: [['veteran', 0.85], ['veteran', 0.85]] },
});
/** The opening's own legs: two easy pairs of eyes on a walk that used to be bare. Nothing here is a mark a beginner has not met. */
export const OPENING = Object.freeze({
  quiet: [15000, 22000], walked: 150, most: 6,
  waylay: { line: 'Two shapes step out of the verge.', mobs: [['common', 0.9], ['common', 0.9]] },
  straggler: { line: 'Something the breach let through is on the road.', mobs: [['veteran', 0.6]] },
});
const near2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const company = (p) => p.party ?? p.id;

export function init(S, opts = {}) {
  S.roads = { on: opts.roads !== false, rng: makeRng((S.seed ^ 0x70ad) >>> 0), scenes: new Map() };
}
const fresh = (S) => ({ since: S.t, walked: 0, x: null, z: null, need: 0, last: null, calm: null, held: new Set() });
export function join(S, p) { p.road = fresh(S); }
export function leave(S, p) { dismiss(S, company(p)); }

function dismiss(S, key) {
  const sc = S.roads?.scenes.get(key);
  if (!sc) return;
  S.roads.scenes.delete(key);
  for (const m of sc.mobs) if (m.alive && S.ents.has(m.id)) S.despawnMob(m);
}

function stage(S, p, at, kind, extra) {
  const R = S.roads, realm = S.regionOf(at.x, at.z), sc = { mobs: [], kind, at, lone: S.t, ...extra };
  const lvl = Math.max(1, p.lvl - (kind === 'hunter' ? 0 : 1));
  const { mobs: spec, line } = WAITING[kind] ?? OPENING[kind];
  spec.forEach(([role, hp], i) => {
    const a = (i / spec.length) * Math.PI * 2 + R.rng() * 0.6, r = spec.length > 1 ? 5 : 0;
    let x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
    if (landOk(x, z) == null) { x = at.x; z = at.z; }
    const m = createMob(S, CREATURES.find((c) => c.oath === realm && c.role === role).id, x, z, lvl, {
      hpMul: hp, fields: { temp: true, respawnMs: 0, road: true, leash: 60, scope: { company: company(p) } },
    });
    m.home = { x: at.x, z: at.z };
    sc.mobs.push(m);
    if (!extra?.site) engage(S, m, p);
  });
  R.scenes.set(company(p), sc);
  S.sysTo(p, extra?.site ? 'The place is held. Its keepers have not seen you yet.' : line);
}

function pickKind(S, p, holding) {
  const kinds = (holding ? ['toll', 'pair', 'hunter'] : Object.keys(WAITING)).filter((k) => k !== p.road.last && ((k !== 'hunter' && k !== 'pair') || p.lvl >= 10));
  return (p.road.last = kinds[Math.floor(S.roads.rng() * kinds.length)]);
}
const crowded = (S, at) => S.lairs.some((l) => near2(l, at) < 90 * 90) || S.camps.some((c) => near2(c, at) < 34 * 34)
  || S.storyEncounters.some((s) => !s.resolved && near2(s, at) < 60 * 60) || S.rifts.list.some((r) => near2(r, at) < 60 * 60);
const busy = (S, p) => p.match || p.warWatch || p.combatUntil > S.t || S.inSafe(p.x, p.z) || p.duel || p.trade || p.mount || p.storyFightUntil > S.t;
/** On a walking leg of the opening: after the breach, while the story sends the hero to a person or a shrine. */
const opening = (S, p) => S.roads.on && p.campaignStep >= 4 && !campaignFinished(p) && (p.road.met ?? 0) < OPENING.most
  && [...p.quests.values()].some((q) => q.chapter && !q.done && ['talk', 'discover', 'interact'].includes(q.kind));
const ready = (S, p) => S.roads.on && p.lvl >= ROAD.minLvl && (p.campaignStep == null || campaignFinished(p)) && p.saga != null;

/** True while keepers stand between a hero and the place the story sent them to look at. Called by saga.js. */
export function held(S, p, site, key) {
  if (!S.roads || !p.road || !ready(S, p)) return false;
  const sc = S.roads.scenes.get(company(p));
  if (sc?.site === key) return true;
  const d2 = near2(site, p);
  // Seen on the way in, never sprung on somebody already standing there; and a place is only ever held once.
  if (sc || d2 > ROAD.keepers ** 2 || d2 < 20 * 20 || S.t < (p.road.spared ?? 0) || p.road.held.has(key) || busy(S, p) || crowded(S, site)) return false;
  p.road.held.add(key);
  stage(S, p, site, pickKind(S, p, true), { site: key });
  return true;
}

export function tick(S) {
  if (!S.roads?.on || S.tickN % 10) return;
  for (const p of S.players.values()) {
    if (p.bot || !p.road) continue;
    const w = p.road, key = company(p), sc = S.roads.scenes.get(key);
    if (!p.alive) { dismiss(S, key); w.since = S.t; w.walked = 0; w.spared = S.t + ROAD.mercy; continue; }
    const dx = w.x == null ? 0 : p.x - w.x, dz = w.x == null ? 0 : p.z - w.z, step = Math.hypot(dx, dz);
    w.x = p.x; w.z = p.z;
    // A sanctuary is a pause in the walk, not the end of it; a fight or a saddle starts the count again.
    if (S.inSafe(p.x, p.z) && p.combatUntil <= S.t) { w.since += S.t - (w.at ?? S.t); w.at = S.t; continue; }
    w.at = S.t;
    if (busy(S, p)) { w.since = S.t; w.walked = 0; w.need = 0; } else if (step < 30) {
      w.walked += step;
      if (S.t - w.since > 3000 && landOk(p.x, p.z) != null && lavaAt(p.x, p.z) < 0.1) w.calm = { x: p.x, z: p.z };
    }
    const early = !sc && opening(S, p), { quiet, walked } = early ? OPENING : ROAD;
    if (sc || S.t < (w.spared ?? 0) || !(early || ready(S, p))) continue;
    w.need ||= (quiet[0] + S.roads.rng() * (quiet[1] - quiet[0])) * (!early && p.company?.warned > S.t ? FOREWARNED.quiet : 1); // they have read the record of this road
    if (S.t - w.since < w.need || w.walked < walked || step < 1.5) continue;
    if (!early && S.warWork?.('watch', p.x, p.z)) continue; // this road is watched (wars.js)
    const d = ROAD.ahead[0] + S.roads.rng() * (ROAD.ahead[1] - ROAD.ahead[0]);
    const at = { x: p.x + dx / step * d, z: p.z + dz / step * d };
    if (landOk(at.x, at.z) == null || lavaAt(at.x, at.z) > 0.1 || S.inSafe(at.x, at.z) || crowded(S, at)) continue; // try again a few paces on
    stage(S, p, at, early ? ((w.met = (w.met ?? 0) + 1) % 2 ? 'waylay' : 'straggler') : pickKind(S, p, false));
    w.since = S.t; w.walked = 0; w.need = 0;
  }
  for (const [key, sc] of S.roads.scenes) {
    sc.mobs = sc.mobs.filter((m) => m.alive && S.ents.has(m.id));
    if (!sc.mobs.length) { S.roads.scenes.delete(key); continue; }
    let seen = false;
    for (const p of S.players.values()) if (p.alive && company(p) === key && near2(p, sc.at) < ROAD.leave ** 2) seen = true;
    if (seen) sc.lone = S.t; else if (S.t - sc.lone > ROAD.lost) dismiss(S, key);
  }
}

/** From the far end of the opening's one long road, the shrine carries a hero straight back: the same walk is not asked for twice. */
export function wayHome(p, n) {
  if (p.campaignStep == null || campaignFinished(p) || p.chainStep !== 1 || ![...p.quests.keys()].some((k) => k === `chain-${p.oath}-1`)) return null;
  if (n.oath === p.oath || !p.discovered.has(p.oath) || !p.discovered.has(n.oath)) return null;
  return { id: 'road:home', label: `Take the shrine back to ${OATH_BY_ID[p.oath].name}` };
}
export function options(S, p, n) { const o = wayHome(p, n); return o ? [o] : []; }
export function choose(S, p, n, option) {
  if (option !== 'road:home' || !wayHome(p, n)) return null;
  S.onTravel(p, { shrine: p.oath });
  return true;
}

/** The fallen wake where the road was last quiet, when that is nearer than a shrine and clear of what felled them. */
export function respawnAt(S, p, shrineDistance) {
  const c = p.road?.calm;
  if (!c || !S.roads.on || p.saga == null || p.duel || p.fellTo !== 'road' || shrineDistance < ROAD.wakeFrom) return null;
  const foes = S.mobs.filter((m) => m.alive && !m.own && !m.wild && (!m.scope || m.scope.company === company(p)));
  // From the last quiet ground, back out in rings until nothing is within reach of waking.
  for (let r = 0; r <= 90; r += 15) for (let k = 0; k < (r ? 8 : 1); k++) {
    const x = c.x + Math.sin(k * Math.PI / 4) * r, z = c.z + Math.cos(k * Math.PI / 4) * r;
    if (landOk(x, z) == null || lavaAt(x, z) > 0.1 || (x - p.x) ** 2 + (z - p.z) ** 2 > 220 * 220) continue;
    if (foes.every((m) => (m.x - x) ** 2 + (m.z - z) ** 2 > ROAD.wakeMin ** 2)) return { x, z };
  }
  return null;
}
