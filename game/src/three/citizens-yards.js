// Townsfolk with somewhere to be: the families and crews of a regional event's yard (openworld.js, obj 'work') and the
// carters who walk beside their carts (caravans.js). Each has `follow`, a place that may move; citizens.js walks them to it.
import { hashId } from './openworld/kit.js';

const CAST = ['baker', 'courier', 'scribe', 'porter'], spots = new Map();
const spot = (key) => { let s = spots.get(key); if (!s) { if (spots.size > 120) spots.clear(); spots.set(key, s = { x: 0, z: 0, yaw: null, mover: null, job: null }); } return s; };
export function visitYards(ctx, emit) {
  const send = (key, oath, job, x, z, follow) => { const p = emit(400000 + hashId(key) % 500000, oath, job, x, z, follow.yaw ?? 0, 0, null); if (p) p.follow = follow; };
  for (const c of ctx.caravans?.carts?.values() ?? []) send(c.id, c.f.from, 'porter', c.lead.x, c.lead.z, c.lead);
  ctx.caravans?.posts?.staff(send); // the town's own work, by the hour (workposts.js)
  const post = [], jobs = [];
  ctx.openworld?.forEach?.((e) => {
    if (e.obj !== 'work') return; if (e.sub === 'post') post.push(e); else if (e.act === 'fix' && e.stage === 'open') jobs.push(e);
    if (e.sub !== 'folk') return;
    for (let i = 0; i < 2; i++) { // they wait where they are, follow whoever leads them, and sit down by the post when they are there
      const s = spot(`${e.id}:${i}`), a = i * 2.2 + hashId(e.id) % 6; s.mover = e.stage === 'held' ? ctx.actors?.get?.(e.by)?.position ?? null : null;
      s.dx = Math.sin(a) * (s.mover ? 1.7 : 1.15); s.dz = Math.cos(a) * (s.mover ? 1.7 : 1.15); s.x = (s.mover?.x ?? e.x) + s.dx; s.z = (s.mover?.z ?? e.z) + s.dz; s.yaw = s.mover ? null : a + Math.PI;
      send(`${e.id}:${i}`, e.oath, CAST[(hashId(e.id) + i) % 4], e.x + s.dx, e.z + s.dz, s);
    }
  });
  for (const e of post) for (let i = 0; i < 3; i++) { // the crew: each at a job still to do, else by the post
    const s = spot(`${e.id}:crew${i}`), j = jobs.filter((x) => Math.hypot(x.x - e.x, x.z - e.z) < 40)[i], at = j ?? e, a = (j ? at.ry ?? 0 : i * 2) + (j ? Math.PI + .5 : 0), r = j ? 1.35 : 2.6;
    s.mover = null; s.x = at.x + Math.sin(a) * r; s.z = at.z + Math.cos(a) * r; s.yaw = Math.atan2(at.x - s.x, at.z - s.z); s.busy = !!j; send(`${e.id}:crew${i}`, e.oath, 'porter', e.x + Math.sin(i * 2) * 2.6, e.z + Math.cos(i * 2) * 2.6, s);
  }
}
/** Where somebody on an errand should be now; a moving leader is read every time. */
export function errand(s) { if (s.mover) { s.x = s.mover.x + s.dx; s.z = s.mover.z + s.dz; } return s; }
