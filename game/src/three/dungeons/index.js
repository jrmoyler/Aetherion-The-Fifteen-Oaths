// The fifteen named dungeons in the client. Outside: the ways in, built while one is near. Inside: the hall of the company
// (ctx.net you.dungeons.hall), its doors, puzzle and hazards, and the light under a roof. Loaded after the title.
import * as THREE from 'three';
import { HALL_X, HALL_Y, originOf, hallAt, roomAt } from '@shared/dungeons.js';
import { TOWN_SPOTS } from '@shared/town-spots.js';
import { realmOf, kindOf } from '@shared/town.js';
import { buildHall, buildPorch } from './hall.js';
import { createHazards } from './hazards.js';
import { indoors, KEY_OFFSET } from './mood.js';

// What follows the camera out of doors and has no business under a roof.
const OUTDOOR = /sky|cloud|star|moon|sun|aurora|horizon|conten|distant|precip|dust|mote|petal|mist|large|facet|wildlife|flock|bird|sea of|river|ray|rain|snow|lightning|flash/i;
const breath = () => new Promise((done) => setTimeout(done));

export function initDungeons(ctx) {
  const low = ctx.quality?.name === 'low', offs = [], doors = ctx.net?.welcome?.world?.dungeons ?? [], porches = new Map(), reach = low ? 110 : 190;
  let hall = null, making = null, inside = null, solids = [], hazards = null, hidden = null, saved = null, stopped = false, clock = 0, veil = null;
  const env = { scene: ctx.scene, sun: ctx.render.sun, hemi: ctx.render.hemi, renderer: ctx.renderer };
  const mine = new Set(), you = () => ctx.net?.you?.dungeons?.hall ?? null;
  const box = (x, z, hw, hd, y0, y1, rot = 0) => ctx.collision?.addBox(x, z, hw, hd, rot, y0, y1, { tag: 'hall' });

  /** Have hall n standing ready, built a room at a time. */
  function prepare(n) {
    if (hall?.n === n) return Promise.resolve(hall);
    if (making?.n === n) return making.done;
    const job = { n }; making = job;
    job.done = buildHall(n, { low, rest: breath }).then(async (made) => {
      if (stopped || making !== job) { made.dispose(); return null; }
      hall?.dispose(); hazards?.dispose(); hall = made; hazards = createHazards(ctx, hall); making = null; mine.add(hall.group); hall.show(-1);
      hall.group.position.set(HALL_X, HALL_Y - 400, 0); hall.group.updateMatrixWorld(true); ctx.scene.add(hall.group);
      try { await ctx.render?.warm?.(hall.group, 4000, 60); } catch { /* it is linked when first drawn */ }
      if (!inside) hall.group.visible = false;
      return hall;
    }).catch((error) => { if (making === job) making = null; console.warn('[dungeons] hall', n, error); return null; });
    return job.done;
  }
  /** A dark pause while the place is made ready: never longer than it takes, and nothing can be walked into meanwhile. */
  function dim(on) {
    if (on && !veil) { veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;background:#08070a;z-index:30;pointer-events:none;transition:opacity .45s'; document.body.append(veil); }
    else if (!on && veil) { const v = veil; veil = null; v.style.opacity = '0'; setTimeout(() => v.remove(), 500); }
  }
  async function goIn(h) {
    const o = originOf(h.n, h.slot); inside = { n: h.n, slot: h.slot, o, open: -1, room: -2 };
    if (hall?.n !== h.n) dim(true);
    const ready = await prepare(h.n); if (stopped || inside?.n !== h.n || inside.slot !== h.slot) return;
    if (!ready) { dim(false); return; }
    hall.group.visible = true; hall.group.position.set(o.x, HALL_Y, o.z); hall.group.updateMatrixWorld(true);
    for (const [x, z, hw, hd, y0, y1] of hall.solids) solids.push(box(o.x + x, o.z + z, hw, hd, HALL_Y + y0, HALL_Y + y1));
    hall.drums.forEach(([x, z, r, h1, post]) => { const c = ctx.collision?.addCircle(o.x + x, o.z + z, r, HALL_Y - 1, HALL_Y + h1, { tag: 'hall', walkable: !!post?.walk }); if (!c) return; solids.push(c); if (post) (inside.steps ??= []).push({ ...post, c, top: HALL_Y + h1 }); });
    for (const g of hall.gates) { g.y = 0; g.want = 0; g.solid = null; }
    inside.ready = true; follow(you() ?? h, true); cover(); dim(false); ctx.bus?.emit('hall:in', { n: h.n });
  }
  function goOut() {
    for (const c of solids) ctx.collision?.remove(c); solids = []; hazards?.clear();
    if (hall) { hall.group.visible = false; for (const g of hall.gates) if (g.solid) { ctx.collision?.remove(g.solid); g.solid = null; } }
    inside = null; dim(false); uncover(); ctx.bus?.emit('hall:out', {});
  }
  /** What the simulation says of the hall: which doors are open, how the puzzle stands, which brazier is out. */
  function follow(h, now = false) {
    if (!inside?.ready || !hall) return; const o = inside.o;
    hall.gates.forEach((g, i) => {
      const open = i < h.open; g.want = open ? 3.62 : 0; if (now) g.y = g.want;
      if (!open && !g.solid) g.solid = box(o.x + g.x, o.z + g.z, g.hw, g.hd, HALL_Y - 1, HALL_Y + 4); else if (open && g.solid) { ctx.collision?.remove(g.solid); g.solid = null; }
    });
    hall.puzzle(h.z); inside.out = h.out; const on = h.wave > 0 || (h.left > 0 && !h.yielded); for (const room of hall.posted.keys()) hall.out(room, h.out, on);
    for (const s of inside.steps ?? []) s.c.yMax = on && s.i === h.out ? HALL_Y + .04 : s.top;
  }
  function cover() {
    if (hidden) return; hidden = [];
    for (const o of ctx.scene.children) if (!mine.has(o) && !o.isLight && OUTDOOR.test(`${o.name} ${o.type === 'Points' ? 'dust' : ''}`)) { hidden.push([o, o.visible, o.layers.mask]); o.layers.mask = 0; } // off the camera's layers too, since some turn themselves on again each frame; what is out of season now may start while the hero is below
    saved = { background: ctx.scene.background, env: ctx.scene.environmentIntensity }; ctx.scene.background = new THREE.Color('#000');
    if (ctx.render) ctx.render.keyOffset = KEY_OFFSET;
  }
  function uncover() { if (!hidden) return; for (const [o, was, mask] of hidden) { o.visible = was; o.layers.mask = mask; } hidden = null; ctx.scene.background = saved.background; if (ctx.render) ctx.render.keyOffset = null; }

  const check = () => { const h = you(); if (!h) { if (inside) goOut(); return; } if (!inside || inside.n !== h.n || inside.slot !== h.slot) { if (inside) goOut(); goIn(h); } else follow(h); };
  offs.push(ctx.bus.on('net:you', check), ctx.bus.on('net:welcome', check), ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'hall' && inside?.ready && e.n === inside.n) hazards?.on(e); }));
  const where = (id) => { const a = id === ctx.net?.selfId ? ctx.actors?.player : ctx.actors?.get?.(id), p = a?.root?.position ?? a?.position; if (!p || !inside) return null; spotAt.x = p.x - inside.o.x; spotAt.z = p.z - inside.o.z; return spotAt; }, spotAt = { x: 0, z: 0 };

  /** Where the street door of room n stands. */
  const roomDoor = (n) => { const d = TOWN_SPOTS[realmOf(n)].doors, k = kindOf(n) * 4; return { n, x: d[k], y: d[k + 1], z: d[k + 2], ry: d[k + 3] }; };
  const rooms = Array.from({ length: 45 }, (_, i) => roomDoor(i + 16));
  function surroundings(p) {
    let near = null, nd = 46, rd = 24;
    for (const d of rooms) { const q = Math.hypot(d.x - p.x, d.z - p.z); if (q < rd) { rd = q; near = d; } }
    for (const d of doors) {
      const q = Math.hypot(d.x - p.x, d.z - p.z); if (q < nd) { nd = q; near = d; }
      if (q < reach && !porches.has(d.n)) { const made = buildPorch(d.n, d.name, { low }); made.group.position.set(d.x, d.y, d.z); made.group.rotation.y = d.ry; mine.add(made.group); ctx.scene.add(made.group); const c = Math.cos(d.ry), s = Math.sin(d.ry), put = (x, z, hw, hd) => box(d.x + x * c + z * s, d.z - x * s + z * c, hw, hd, d.y - 2, d.y + 5, d.ry); made.solids = [put(-2.5, -2, .55, 2.3), put(2.5, -2, .55, 2.3), put(0, -4, 2.6, .6), put(0, -1.1, 2.3, .5)]; porches.set(d.n, made); break; }
      if (q > reach + 60 && porches.has(d.n)) { const made = porches.get(d.n); for (const x of made.solids) ctx.collision?.remove(x); mine.delete(made.group); made.dispose(); porches.delete(d.n); }
    }
    if (near) prepare(near.n); else if (hall && !inside && !making && nd >= 46 && [...doors, ...rooms].every((d) => Math.hypot(d.x - p.x, d.z - p.z) > 300)) { hall.dispose(); hazards?.dispose(); mine.delete(hall.group); hall = null; hazards = null; }
  }
  offs.push(ctx.addUpdate((dt) => {
    const p = ctx.actors?.player?.position; if (!p) return;
    if (!inside) { clock += dt; if (clock > .5 || !porches.size && clock > .1) { clock = 0; surroundings(p); } return; }
    if (!inside.ready || !hall) return;
    if (hidden) for (let i = 0; i < hidden.length; i++) hidden[i][0].visible = false;
    indoors(hall.dress, env);
    const at = hallAt(p.x, p.z), r = at ? roomAt(hall.n, at.x, at.z) : -1; if (r >= 0 && r !== inside.room) { inside.room = r; hall.show(r); }
    for (const g of hall.gates) if (g.y !== g.want) { g.y += Math.sign(g.want - g.y) * Math.min(Math.abs(g.want - g.y), dt * 1.9); g.node.position.y = g.y; } else g.node.position.y = g.y;
    hazards.update(dt, where);
  }, 91));
  check();
  return {
    doors, prepare, roomDoor, get hall() { return hall; }, get inside() { return inside; },
    dispose() { stopped = true; for (const off of offs) off?.(); if (inside) goOut(); veil?.remove(); hazards?.dispose(); hall?.dispose(); for (const made of porches.values()) { for (const x of made.solids) ctx.collision?.remove(x); made.dispose(); } porches.clear(); },
  };
}
