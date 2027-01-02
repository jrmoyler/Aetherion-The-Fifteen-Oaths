// The yard of a regional event as the game lays it out: the real simulation decides where everything stands, the shipped
// open-world renderer draws it on the shipped ground. Driven by qa/yard-stage.mjs.
import * as THREE from 'three';
import { open as ground, shot as frame } from './ground-stage.js';
import { initOpenWorld } from '../src/three/openworld.js';
import { createSim } from '@shared/sim/index.js';
import { startEvent } from '@shared/sim/events.js';
import { finish, siteOf } from '@shared/sim/regional.js';
import { OATH_BY_ID } from '@shared/oaths.js';

let S, sim; const updates = [];
export async function open(o) {
  await ground(o); const ctx = window.ctx; ctx.addUpdate = (fn) => { updates.push(fn); return () => {}; };
  ctx.actors.forEach = () => {}; ctx.actors.get = () => null; ctx.world.waterLevelAt ??= () => 0; ctx.openworld = initOpenWorld(ctx);
  sim = createSim({ seed: 15015, bots: 0, campaign: 'solo', firstEventMs: 1e9 }); S = sim._S;
}
/** state: 'failing' (the work under way), 'half' (some of it done), 'mended', 'scarred'. eye and look in the yard's own metres. */
export async function shot({ oath, state = 'failing', eye = [11, 6, 15], look = [0, 1.2, 0], hour = 10.5, weather, fov = 50 }) {
  const ctx = window.ctx, c = OATH_BY_ID[oath].center, s = siteOf(S, oath), turn = (p) => { const k = Math.cos(s.ry), n = Math.sin(s.ry); return [p[0] * k + p[2] * n, p[1], -p[0] * n + p[2] * k]; };
  const ev = startEvent(S, 'surge', oath), tick = () => sim.tick(.05); for (let i = 0; i < 2; i++) { ev.until = S.t; tick(); tick(); }
  if (state !== 'failing') ev.jobs.filter((j) => !j.opt || j.opt[2]).forEach((j, i) => { if (state !== 'scarred' && (state === 'mended' || i % 2)) finish(S, ev, j, null); });
  if (state === 'scarred') ev.until = S.t; if (state === 'mended' || state === 'scarred') { tick(); tick(); }
  const ents = [...S.ents.values()].filter((e) => e.k === 'o' && e.pub?.obj === 'work' && Math.hypot(e.x - s.x, e.z - s.z) < 90).map((e) => ({ id: e.id, k: 'o', name: e.name, oath: e.oath, x: e.x, y: e.y, z: e.z, ry: e.ry, ...e.pub }));
  ctx.bus.emit('net:snap', { ents }); ctx.actors.player.position.set(s.x, 0, s.z);
  for (let i = 0; i < 40; i++) { for (const f of updates) f(.05); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 30)); }
  const r = await frame({ oath, at: [s.x - c[0], s.z - c[1]], eye: turn(eye), look: turn(look), hour, weather, fov });
  S.world.active.length = 0; S.regional.after.clear(); return { ...r, samplers: 0, stats: ctx.openworld.stats, ents: ents.length };
}
