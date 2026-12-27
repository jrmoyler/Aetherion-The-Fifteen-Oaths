// One ultimate cast in the real simulation in front of three dummies: its event stream and where everybody stood, relative to
// the caster. Used by ultimates-sheet.mjs (bare ground) and fight-stage.mjs (a real realm).
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import { applyStatus, dealDamage } from '../../shared/sim/combat.js';
import { PEAK_STAGES } from '../src/audio/ultimates.js';

const DT = 0.05;
const PLAY = {
  rimestance: (sim, p, f, t) => { if (t > 0.5 && p.cds[0] <= sim._S.t) sim.handle(p.id, { t: 'cast', slot: 0, target: f.id, dir: { x: 0, z: 1 } }); },
  cadence: (sim, p, f, t) => { for (let b = 1; b <= 4; b++) if (Math.abs(t - (0.3 + b * 0.55)) < 0.026) sim.handle(p.id, { t: 'ult' }); },
  rail: (sim, p, f, t) => { if (Math.abs(t - 2.6) < 0.026) sim.handle(p.id, { t: 'ult' }); },
  ledger: (sim, p, f, t) => { if (t > 0.5 && t < 6 && Math.round(t / DT) % 10 === 0) dealDamage(sim._S, p, f, 60, null, 'basic', { noCrit: true }); },
  understudies: (sim, p, f, t) => { if (t > 0.5 && t < 8 && Math.round(t / DT) % 10 === 0) dealDamage(sim._S, p, f, 60, null, 'basic', { noCrit: true }); },
  mirror: (sim, p, f, t) => { if (t > 0.6 && t < 4 && Math.round(t / DT) % 10 === 0) { p.invuln = false; dealDamage(sim._S, f, p, 9, null, 'mob/strike', { noCrit: true }); p.invuln = true; } },
  assay: (sim, p, f, t) => { if (t < 0.06) applyStatus(sim._S, f, 'burn', 6, 0.1, p, 30); },
  veins: (sim, p, f, t) => { if (t > 0.7 && t < 10 && Math.round(t / DT) % 10 === 0) dealDamage(sim._S, p, f, 40, null, 'basic', { noCrit: true }); },
};
export function record(def) {
  const sim = createSim({ seed: 11, bots: 0, campsPerRegion: 4, firstEventMs: 1e9 }); sim.addPlayer('c1', { t: 'hello', name: 'Tester', oath: def.oath, cls: def.cls });
  const S = sim._S, p = S.players.get('c1'), s = S.sanctuaries.find((x) => x.oathId === p.oath);
  for (let a = 0; a < 6.3; a += 0.1) { const x = s.center[0] + Math.cos(a) * 178, z = s.center[1] + Math.sin(a) * 178; if (S.groundY(x, z) < 1 || S.mobs.some((m) => Math.hypot(m.x - x, m.z - z) < 60)) continue; p.x = x; p.z = z; p.y = S.groundY(x, z); p.ry = 0; S.grid.move(p); S.pgrid.move(p); break; }
  p.invuln = true; p.invulnUntil = Infinity; const ox = p.x, oz = p.z;
  const mobs = [[5, 0], [7, 2.2], [8, -2.4]].map(([d, sd]) => { const m = createMob(S, 'reef-serpent', p.x + sd, p.z + d, p.lvl, { fields: { respawnMs: 0, temp: true } }); Object.assign(m, { mhp: 1e6, hp: 1e6, dmg: 0, speed: 0, armor: 0, element: null }); return m; });
  const names = new Map([[p.id, 'c1'], ...mobs.map((m, i) => [m.id, `m${i + 1}`])]);
  p.ult.forced = true; p.ult.charge = 100; if (def.mech === 'execute') for (const m of mobs) m.hp = m.mhp * 0.15; // so the removal is seen
  const rel = (v) => { if (Array.isArray(v)) return v.length === 4 && v.every((n) => typeof n === 'number') ? [v[0] - ox, v[1] - oz, v[2] - ox, v[3] - oz] : v.map(rel); if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = k === 'x' ? x - ox : k === 'z' ? x - oz : ['src', 'dst', 'from', 'pet', 'target'].includes(k) && typeof x === 'string' ? (names.get(x) ?? x) : k === 'ids' ? x.map((i) => names.get(i) ?? i) : k === 'id' && names.has(x) ? names.get(x) : rel(x); return o; } return v; };
  const events = [], snaps = []; sim.handle('c1', { t: 'ult', dir: { x: 0, z: 1 }, aim: { x: mobs[0].x, y: 0, z: mobs[0].z }, target: mobs[0].id });
  for (let i = 0; i < Math.round((def.duration + 3) / DT); i++) {
    const t = i * DT; PLAY[def.mech]?.(sim, p, mobs[0], t); if (def.input === 'steer') sim.handle('c1', { t: 'ult', op: 'steer', aim: { x: mobs[0].x, y: 0, z: mobs[0].z } });
    for (const o of sim.tick(DT)) if (o.msg.t === 'ev' && o.msg.e.type === 'ult' && o.msg.e.op !== 'ready') events.push({ t, e: rel({ ...o.msg.e, id: undefined, ult: o.msg.e.id }) });
    snaps.push({ t, p: [['c1', p.x - ox, p.z - oz], ...mobs.filter((m) => m.alive).map((m, k) => [`m${mobs.indexOf(m) + 1}`, m.x - ox, m.z - oz])] });
  }
  for (const ev of events) { ev.e.id = ev.e.ult; delete ev.e.ult; }
  const peaks = events.filter((x) => x.e.op === 'stage' && PEAK_STAGES.has(x.e.stage)), last = peaks.at(-1) ?? events.filter((x) => x.e.op === 'stage').at(-1) ?? events[0];
  const endAt = events.find((x) => x.e.op === 'end')?.t ?? def.duration;
  return { id: def.id, at: [ox, oz], peak: last.t, end: endAt, events, snaps, big: Math.max(def.radius || 0, def.shape === 'line' ? def.range / 2 : 0) >= 7, times: process.env.AT ? process.env.AT.split(',').map((d) => last.t + +d) : [0.3, last.t + 0.2, Math.max(last.t + 1.2, endAt + 1.0)].sort((a, b) => a - b), stages: [...new Set(events.map((x) => x.e.stage).filter(Boolean))] };
}
