// A scripted hero for the fights of the named dungeons. It plays by messages and sees only what a client is sent; it reacts late
// and misses one telegraph in four, as an average player does. Returns { won, falls, seconds, lowest } for one fight of hall n.
import { createSim } from '../../shared/sim/index.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { CLASSES } from '../../shared/oaths.js';
import { computeStats } from '../../shared/sim/items.js';
import { teleOf, teleHits, teleEscape } from '../../shared/sim/moves.js';
import { spot, standable } from '../../shared/dungeons.js';
import { tasksOf, command } from '../../shared/sim/dungeons.js';
import { validate } from '../lib/validate.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ID = 'h1';
export function fightHall(n, job, { lvl = 16, cls = 'sorcerer', miss = .25, react = 350, limit = 300, falls: most = 3, seed = 15015 } = {}) {
  const sim = createSim({ seed, bots: 0, firstEventMs: 1e9, riftFirstMs: 1e9 }), S = sim._S, t = tasksOf(n).findIndex((q) => q.job === job);
  sim.addPlayer(ID, { name: 'Hero', oath: `oath-${String(n).padStart(2, '0')}`, cls }); const p = S.players.get(ID); p.lvl = lvl; computeStats(p); p.hp = p.mhp; p.mp = p.mmp;
  command(S, p, 'hall', `${n} ${t}`);
  const h = p.hall, room = tasksOf(n)[t].room, mid = spot(n, room, 0, 0), dangers = [], t0 = S.t, stride = CLASSES[cls].moveSpeed * 1.15 / TICK_HZ, range = CLASSES[cls].basicRange - .9;
  let falls = 0, lowest = 1;
  const send = (m) => { const v = validate(m); if (v) sim.handle(ID, v); }, ok = (x, z) => standable(n, x - h.o.x, z - h.o.z, room);
  const put = () => { p.x = h.o.x + mid.x; p.z = h.o.z + mid.z; p.y = S.groundY(p.x, p.z); p.hx = NaN; S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 2000; };
  const step = (dx, dz) => { const l = Math.hypot(dx, dz) || 1; for (const a of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const c = Math.cos(a), s = Math.sin(a), ux = (dx * c - dz * s) / l, uz = (dz * c + dx * s) / l, x = p.x + ux * stride, z = p.z + uz * stride; if (ok(x, z)) return send({ t: 'move', x, z, y: S.groundY(x, z), ry: Math.atan2(ux, uz), anim: 'run' }); } };
  put();
  while (S.t - t0 < limit * 1000 && h.at === t) {
    for (const o of sim.tick(1 / TICK_HZ)) {
      const e = o.to === ID || o.to === '*' ? o.msg?.e : null; if (!e) continue;
      if (e.type === 'interrupt') { for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].src === e.id) dangers.splice(i, 1); continue; }
      if (e.type !== 'cast' || e.src === ID || S.rng() < miss) continue;
      const tele = e.strike && e.target === ID ? { shape: 'cone', x: e.strike.x, z: e.strike.z, dx: e.dir.x, dz: e.dir.z, r: e.strike.reach, angle: e.strike.halfAngle } : e.strike ? null : teleOf(e);
      if (tele && !(e.follow === ID && !e.locked)) dangers.push({ tele, src: e.src, from: S.t + react, until: S.t + ((e.wind ?? 1) + (e.linger ?? 0)) * 1000 + 100 });
    }
    for (let i = dangers.length - 1; i >= 0; i--) if (dangers[i].until < S.t) dangers.splice(i, 1);
    if (!p.alive) { dangers.length = 0; if (++falls >= most) break; for (let i = 0; i < TICK_HZ * 6 && !p.alive; i++) { sim.tick(1 / TICK_HZ); send({ t: 'respawn' }); } put(); continue; }
    lowest = Math.min(lowest, p.hp / p.mhp);
    const potion = p.inventory.find((i) => i.key === 'potion'); if (p.hp < .5 * p.mhp && p.potionCd <= S.t && potion) send({ t: 'use', item: potion.id });
    const live = dangers.filter((d) => d.from <= S.t), inAny = (x, z) => live.some((d) => teleHits(d.tele, x, z, 1.1)), zone = live.find((d) => teleHits(d.tele, p.x, p.z, 1.1));
    if (zone) {
      let best = teleEscape(zone.tele, p.x, p.z), bd = Infinity;
      for (let k = 0; k < 16; k++) { const dx = Math.sin(k * Math.PI / 8), dz = Math.cos(k * Math.PI / 8); for (let q = 1; q <= 26; q++) { const x = p.x + dx * q, z = p.z + dz * q; if (!ok(x, z)) break; if (!inAny(x, z)) { if (q < bd) { bd = q; best = { x: dx, z: dz }; } break; } } }
      step(best.x, best.z); continue;
    }
    const foe = h.mobs.filter((m) => m.alive && !m.inert).sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (!foe) { const gx = h.o.x + mid.x - p.x, gz = h.o.z + mid.z - p.z; if (Math.hypot(gx, gz) > 2) step(gx, gz); continue; }
    if (dist(p, foe) > range) { step(foe.x - p.x, foe.z - p.z); continue; }
    if (!p.casting) for (let slot = p.hotbar.length - 1; slot >= 0; slot--) {
      const a = p.hotbar[slot]; if (p.cds[slot] > S.t || !a || (a.mana ?? 0) > p.mp || a.shape === 'summon' || a.shape === 'self') continue;
      send({ t: 'target', id: foe.id }); send({ t: 'cast', slot, target: foe.id, aim: { x: foe.x, y: foe.y, z: foe.z } }); break;
    }
  }
  return { won: h.at !== t, falls, lowest, seconds: (S.t - t0) / 1000 };
}
