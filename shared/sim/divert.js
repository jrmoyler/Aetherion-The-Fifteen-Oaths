// Leading a great guardian away instead of fighting it. Three posts stand round its ground, outside the distance at which it takes
// notice. Whoever works them in turn has to step off a falling mark and come back to it; the work done stays done. When the third is
// ready the guardian goes, whole, and comes back to its ground when it would have come back from a fight. Those who did the work are
// paid and credited as if they had beaten it. Strike it, and it will not be led: it is a fight then, like any other.
//   {t:'town', op:'divert', n}   start or go on with the work at the post one stands by
//   event {type:'town', op:'divert', n, state:'work'|'step'|'gone'|'broken', i, done}
// S.diverts: Map(n -> {n, step, done: seconds of work, who: Map(player -> last worked), markAt, mark})
import { DIVERT, DIVERTING as K } from '../town.js';
import { OATHS, wildXp } from '../oaths.js';
import { ROLE_STATS } from '../creatures.js';
import { dealDamage } from './combat.js';
import { rollLoot } from './items.js';
import { onKill } from './quests.js';
import { landOk } from './world.js';
import { lavaAt } from '../terrain.js';
import { homeGround } from '../home-ground.js';
import { markAt, taken } from './town.js';
import { q2 } from './util.js';

export const id = 'divert';
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
export function init(S) {
  S.diverts = new Map(); const held = [...taken(S), ...S.yards.map((y) => ({ x: y.x, z: y.z, r: 24 })), ...S.dungeonDoors.map((t) => ({ x: t.x, z: t.z, r: 14 }))], free = (x, z) => !homeGround(x, z, 3) && !held.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (Math.min(t.r, 90) - 10) ** 2);
  S.divertPosts = S.lairs.map((l, i) => [0, 1, 2].map((k) => {
    const base = Math.atan2(OATHS[i].center[0] - l.x, OATHS[i].center[1] - l.z) + k * Math.PI * 2 / 3;
    for (let j = 0; j < 70; j++) { const a = base + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .09, r = K.ring + (j % 5) * 1.5, x = l.x + Math.sin(a) * r, z = l.z + Math.cos(a) * r, y = landOk(x, z); if (y != null && free(x, z) && lavaAt(x, z) < .1 && [[3, 0], [-3, 0], [0, 3], [0, -3]].every(([u, v]) => { const h = landOk(x + u, z + v); return h != null && Math.abs(h - y) < 2.2; })) return { x: q2(x), y: q2(y), z: q2(z) }; }
    const x = l.x + Math.sin(base) * K.ring, z = l.z + Math.cos(base) * K.ring; return { x: q2(x), y: q2(S.groundY(x, z)), z: q2(z) };
  }));
  S.divertWork = (p, n) => work(S, p, n);
}
export const world = (S) => ({ diverts: S.divertPosts.map((list) => list.flatMap((o) => [o.x, o.y, o.z])) });
const tell = (S, d, e) => { for (const pid of d.who.keys()) { const p = S.players.get(pid); if (p) S.evTo(p, { type: 'town', op: 'divert', n: d.n, i: d.step, done: Math.round(d.done / K.need * 100) / 100, ...e }); } };
const roused = (m) => !m.alive || m.tgt != null || m.combatUntil > 0 && m.hp < m.mhp * .999 || m.threat.size > 0;

function work(S, p, n) {
  if (!Number.isInteger(n) || n < 1 || n > 15 || !p.alive || p.hall) return; const m = S.lairs[n - 1].mob, d = S.diverts.get(n), step = d?.step ?? 0;
  if (!m?.alive) return S.sysTo(p, 'The guardian is not here. There is nothing to lead away.');
  if (roused(m)) return S.sysTo(p, 'It is fighting. It will not be led anywhere now.');
  const i = S.divertPosts[n - 1].findIndex((o) => near(o, p, K.work)); if (i < 0) return;
  if (i !== step) return S.sysTo(p, i < step ? 'This is ready.' : `First: ${DIVERT[n - 1].steps[step].toLowerCase()}.`);
  const run = d ?? { n, step: 0, done: 0, who: new Map(), nextAt: S.t + 1600, mark: null }; S.diverts.set(n, run); m.led = true; run.who.set(p.id, S.t); tell(S, run, { state: 'work' });
}
export function tick(S, dt) {
  for (const d of [...S.diverts.values()]) {
    const m = S.lairs[d.n - 1].mob, post = S.divertPosts[d.n - 1][d.step], oath = OATHS[d.n - 1];
    if (roused(m)) { tell(S, d, { state: 'broken' }); S.diverts.delete(d.n); m.led = false; continue; }
    const hands = [...d.who.keys()].map((k) => S.players.get(k)).filter((p) => p?.alive && !p.hall && near(post, p, K.work));
    for (const p of hands) d.who.set(p.id, S.t);
    if (d.mark && S.t >= d.mark.at) { for (const p of hands) if (near(d.mark, p, K.r + .2)) dealDamage(S, null, p, p.mhp * K.hurt, oath.element, 'What falls from it', { fixed: true, noStatus: true, noCrit: true }); d.mark = null; }
    if (!hands.length) { if ([...d.who.values()].every((t) => S.t - t > K.idle * 1000)) { tell(S, d, { state: 'broken' }); S.diverts.delete(d.n); m.led = false; } continue; }
    if (S.t >= d.nextAt) { const p = hands[Math.floor(S.t / 1000) % hands.length]; d.nextAt = S.t + K.every * 1000; d.mark = { x: p.x, z: p.z, at: S.t + K.wind * 1000 }; markAt(S, p.x, p.z, K.r, K.wind, 'What falls from it', oath.id, m.id); }
    const was = Math.floor(d.done); d.done += dt; if (Math.floor(d.done) !== was && d.done < K.need) tell(S, d, { state: 'work' });
    if (d.done < K.need) continue;
    d.step++; d.done = 0; d.mark = null; d.nextAt = S.t + 2500; if (d.step < 3) { tell(S, d, { state: 'step' }); continue; }
    go(S, d, m);
  }
}
/** It goes, unhurt. The pay is what the fight would have paid. */
function go(S, d, m) {
  const ps = [...d.who.keys()].map((k) => S.players.get(k)).filter((p) => p?.alive && near(p, m, 110)), lair = S.lairs[d.n - 1];
  for (const p of ps) {
    const diff = m.lvl - p.lvl, f = diff < -7 ? .05 : Math.max(.2, Math.min(1.5, 1 + .1 * diff)), xp = (18 + 9 * m.lvl) * ROLE_STATS.boss.xpMul * wildXp(p.lvl) * f * (1 + .2 * (ps.length - 1)) / ps.length; S.giveXp(p, xp);
    const loot = rollLoot(S.rng, m, p), got = loot.items.filter((it) => S.giveItem(p, it)); p.gold += loot.gold;
    S.evTo(p, { type: 'loot', id: p.id, src: m.id, gold: loot.gold, items: got.map((i) => ({ id: i.id, name: i.name, rarity: i.rarity, qty: i.qty })) });
    onKill(S, p, m); S.deed(p, { kind: 'story', oath: lair.oath, detail: { delta: 6, text: `You led ${m.name.replace(/^The /, 'the ')} away without a blow` } }); p.youDirty = true; p.saveDirty = true; S.persist(p);
  }
  tell(S, d, { state: 'gone' }); S.diverts.delete(d.n); m.led = false;
  m.alive = false; m.state = 'dead'; m.tgt = null; m.threat.clear(); m.credit.clear(); m.respawnAt = S.t + m.respawnMs; S.grid.remove(m); S.ents.delete(m.id); S.statused.delete(m);
}
/** Offline, with a chosen starting place only: /divert 3 1 stands at the second post round the third guardian. */
export function command(S, p, cmd, rest) { if (cmd !== 'divert') return false; const [n, i] = rest.split(/\s+/).map(Number), o = S.divertPosts[n - 1]?.[i || 0]; if (!o) return false; const l = S.lairs[n - 1]; p.ry = Math.atan2(l.x - o.x, l.z - o.z); S.place(p, o.x - Math.sin(p.ry) * 2.4, o.z - Math.cos(p.ry) * 2.4, 'hall'); return true; }
