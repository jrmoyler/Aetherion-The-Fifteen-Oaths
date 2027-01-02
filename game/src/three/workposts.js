// The posts of the town you are in (shared/institutions.js), drawn and staffed. The crew walks from one to the next as the
// hours change, a deputy minds each of the others, and two of the watch go round all three on a protected civic circuit.
// Cosmetic and local, like every townsperson: the hour is the world's, so everybody sees the same shift. Owned by caravans.js.
import * as THREE from 'three';
import { SANCTUARY } from '../../../shared/oaths.js';
import { INSTITUTION, hoursOf, shift, staffed, working } from '../../../shared/institutions.js';
import { workModel } from './openworld/regional.js';

/** Where a post may stand, as angle and distance from the arrival stone, first that fits. The way to the shrine stays clear. */
const ANGLES = [-.62, .62, -.3, .3, -.95, .95, -1.35, 1.35, -1.8, 1.8, 2.3, -2.3], RINGS = [19, 23, 27, 15, 31];
export function choosePosts(city, free) {
  const { spawn } = city, out = [], ok = (x, z) => free(x, z) && out.every((p) => Math.hypot(p.x - x, p.z - z) > 11) && Math.hypot(city.shrine.x - x, city.shrine.z - z) > 8 && city.npcs.every((n) => Math.hypot(n.x - x, n.z - z) > 6);
  for (const r of RINGS) for (const a of ANGLES) {
    if (out.length === 3) return out;
    const yaw = spawn.ry + Math.PI + a, x = spawn.x + Math.sin(yaw) * r, z = spawn.z + Math.cos(yaw) * r;
    if (ok(x, z)) out.push({ x, z, ry: Math.atan2(spawn.x - x, spawn.z - z) });
  }
  return out;
}
/** Where a watchman is on the round of these points at time t (seconds): a walk, and a halt at each. */
export function round(points, t, out = {}) {
  const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q.x - p.x, q.z - p.z) / 1.15 + 9; }), all = legs.reduce((a, b) => a + b, 0); let k = ((t % all) + all) % all, i = 0;
  while (k >= legs[i]) k -= legs[i++];
  const p = points[i], q = points[(i + 1) % points.length], f = Math.max(0, (k - 9) / (legs[i] - 9)); out.x = p.x + (q.x - p.x) * f; out.z = p.z + (q.z - p.z) * f; out.halt = f === 0; return out;
}

export function initWorkposts(ctx) {
  const low = ctx.quality?.name === 'low', placed = [], solid = []; let town = null, points = [], look = 0;
  const hour = () => ctx.render?.timeOfDay ?? 12, pool = () => ctx.openworld?.pool;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), probe = { x: 0, y: 0, z: 0 };
  function free(x, z) { // level, dry, and nothing built within reach of the crew
    const y = ctx.collision?.groundAt?.(x, z, ctx.world.heightAt(x, z) + 1, .6) ?? ctx.world.heightAt(x, z);
    if (!Number.isFinite(y) || y < ctx.world.waterLevelAt(x, z) + .3) return false;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; for (const r of [1.1, 2.1]) { probe.x = x + Math.sin(a) * r; probe.z = z + Math.cos(a) * r; probe.y = y; if (Math.abs((ctx.collision?.groundAt?.(probe.x, probe.z, y + 1, .6) ?? y) - y) > .28) return false; const px = probe.x, pz = probe.z; if (ctx.world.resolveTrunks?.(probe, .5)) return false; ctx.collision?.resolve?.(probe, .5, 2, .3); if (probe.x !== px || probe.z !== pz) return false; } }
    return true;
  }
  function clear() { for (const id of placed.splice(0)) pool()?.remove(id); for (const s of solid.splice(0)) ctx.collision?.remove?.(s); town = null; points = []; }
  function settle(city) {
    clear(); town = city; const oath = city.oathId, all = INSTITUTION[oath].posts, detail = ctx.openworld.detail;
    points = choosePosts(city, free).map((p, i) => ({ ...p, post: all[i], id: `post-${oath}-${i}`, y: ctx.collision?.groundAt?.(p.x, p.z, ctx.world.heightAt(p.x, p.z) + 1, .6) ?? ctx.world.heightAt(p.x, p.z) }));
    for (const p of points) {
      const stand = (id, name, build, x, z, ry) => { pool().place(id, name, build, M.compose(new THREE.Vector3(x, p.y, z), Q.setFromAxisAngle(UP, ry), one).clone()); placed.push(id); };
      stand(p.id, `work:${p.post.at}:${oath}:done`, () => workModel(p.post.at, oath, 'done', detail), p.x, p.z, p.ry);
      const s = Math.sin(p.ry), c = Math.cos(p.ry); // the hours, on a board beside it
      if (p.post.at !== 'board') stand(`${p.id}:hours`, `work:board:${oath}:done`, () => workModel('board', oath, 'done', detail), p.x + c * 1.7, p.z - s * 1.7, p.ry);
      const r = ctx.collision?.addCircle?.(p.x, p.z, .55, p.y - .5, p.y + 1); if (r) solid.push(r);
    }
  }
  const off = ctx.addUpdate((dt) => {
    if ((look -= dt) > 0) return; look = 1; const at = ctx.actors?.player?.position; if (!at || !pool()) return;
    const city = (ctx.net?.welcome?.world?.sanctuaries ?? []).find((c) => c.spawn && Math.hypot(at.x - c.center[0], at.z - c.center[1]) < SANCTUARY.cityRadius + 25);
    if (city !== town) { if (city) settle(city); else clear(); }
  }, 47);
  const offs = [off, ctx.bus.on('net:welcome', clear)], spots = Array.from({ length: 8 }, () => ({ x: 0, z: 0, yaw: null, mover: null, busy: false }));
  /** One townsperson after another, for citizens-yards.js: send(key, oath, job, x, z, follow). */
  function staff(send) {
    if (!town || points.length < 3) return; const oath = town.oathId, h = hour(), on = shift(oath, h), t = (ctx.net?.serverTime?.() ?? 0) / 1000; let k = 0;
    const put = (name, job, p, a, r, busy, say) => { const s = spots[k++]; s.x = p.x + Math.sin(a) * r; s.z = p.z + Math.cos(a) * r; s.yaw = busy === 'show' ? p.ry : Math.atan2(p.x - s.x, p.z - s.z); s.busy = busy === true; s.say = say; send(`${oath}:${name}`, oath, job, s.x, s.z, s); };
    const crew = low ? 2 : 3;
    // At rest the crew sits down together by the last post of the day.
    for (let i = 0; i < crew; i++) { const p = points[on < 0 ? 2 : on], show = on >= 0 && p.post.show; put(`crew${i}`, show ? 'minstrel' : ['porter', 'scribe', 'sweeper'][i], p, p.ry + (show ? (i - 1) * .7 : on < 0 ? i * 1.2 - 1.2 : i * 1.9 - 1.9), show ? 1.9 : on < 0 ? 2.3 : 1.45, show ? 'show' : on >= 0, on < 0 ? null : p.post.say); }
    points.forEach((p, i) => { if (i !== on && k < 6) put(`deputy${i}`, 'scribe', p, p.ry + .9, 1.9, false, null); });
    if (!low) for (let i = 0; i < 2; i++) { const s = spots[6 + i]; round(points, t + i * 1.6, s); s.yaw = null; s.busy = false; s.say = null; send(`${oath}:watch${i}`, oath, 'guard', s.x, s.z, s); }
  }
  return {
    staff, get points() { return points; },
    /** What the interact key does beside a post: read its hours. */
    action(p) { let best = null, bd = 3.4; for (const q of points) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } } return best && { id: best.id, d: bd, label: `Read the hours: ${best.post.name}`, run: () => ctx.ui?.toast?.(hoursOf(best.post, hour()), 'info') }; },
    /** The road book's line for this realm's town. */
    line: (oath) => working(oath, hour()), staffed: (i) => !!points[i] && staffed(points[i].post, hour()),
    dispose() { clear(); for (const f of offs) if (typeof f === 'function') f(); },
  };
}
