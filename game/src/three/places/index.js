// The lived-in places near the hero, built one at a time as they are approached and let go again behind. Loaded after the title.
import { buildPlace } from './hamlet.js';
import { hallMaterials } from '../dungeons/stage.js';
import { DRESS } from '../dungeons/dress.js';
import { LOOK } from '../dungeons/look.js';
import { PLACE_BY_KEY, GROUND_BY_KEY, quarterAt, roadName } from '@shared/places.js';
import { hallAt, hallOf, roomAt } from '@shared/dungeons.js';
import { roadInfo } from '@shared/terrain.js';
import { OATHS, regionAt } from '@shared/oaths.js';

export function initPlaces(ctx) {
  const low = ctx.quality?.name === 'low', reach = low ? 150 : 270, all = (ctx.net?.welcome?.world?.places ?? []).map(([key, x, y, z, ry, wx, wz]) => ({ key, x, y, z, ry, wx, wz, n: parseInt(key, 10) })), up = new Map(), kits = new Map();
  let clock = 9;
  function raise(t) {
    const c = Math.cos(t.ry), s = Math.sin(t.ry), out = (x, z) => [t.x + x * c + z * s, t.z - x * s + z * c], M = kits.get(t.n) ?? hallMaterials({ ...DRESS[t.n - 1], ...LOOK[t.n - 1] }, low); kits.set(t.n, M);
    const made = buildPlace(t.key, { low, way: Number.isFinite(t.wx) ? [(t.wx - t.x) * c - (t.wz - t.z) * s, (t.wx - t.x) * s + (t.wz - t.z) * c] : null, materials: M, ground: (x, z) => { const [a, b] = out(x, z); return ctx.world.heightAt(a, b) - t.y; } }); made.group.position.set(t.x, t.y, t.z); made.group.rotation.y = t.ry; made.group.updateMatrixWorld(true);
    made.shapes = []; for (const [x, z, hw, hd, y0, y1, ry] of made.solids) { const [a, b] = out(x, z); made.shapes.push(ctx.collision?.addBox(a, b, hw, hd, t.ry + ry, t.y + y0, t.y + y1, { tag: 'place' })); }
    for (const [x, z, r, y0, y1] of made.drums) { const [a, b] = out(x, z); made.shapes.push(ctx.collision?.addCircle(a, b, r, t.y + y0, t.y + y1, { tag: 'place' })); }
    made.group.traverse((o) => { o.matrixAutoUpdate = false; }); ctx.scene.add(made.group); up.set(t.key, made); made.group.visible = false;
    const show = () => { made.group.visible = true; }, warm = ctx.render?.warm?.(made.group, 2500, 40); if (warm?.then) warm.then(show, show); else show();
  }
  function fell(key) { const made = up.get(key); up.delete(key); for (const c of made.shapes) ctx.collision?.remove(c); made.dispose(); const n = parseInt(key, 10); if (![...up.keys()].some((q) => parseInt(q, 10) === n)) { kits.get(n)?.dispose(); kits.delete(n); } }
  // What this spot is called: the room, the town, the open ground, the quarter of the city, or the road.
  const grounds = ctx.net?.welcome?.world?.grounds ?? []; let said = '';
  const gates = OATHS.map((o) => { let best = 0, bd = Infinity; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, d = roadInfo(o.center[0] + Math.sin(a) * 130, o.center[1] + Math.cos(a) * 130).d; if (d < bd) { bd = d; best = a; } } return best; });
  function nameOf(p) {
    const h = ctx.net?.you?.dungeons?.hall, at = h && hallAt(p.x, p.z); if (at) { const r = roomAt(h.n, at.x, at.z); return r < 0 ? '' : hallOf(h.n).rooms[r].name.replace(/^./, (c) => c.toUpperCase()); } if (p.x > 3000) return '';
    for (const t of all) if (Math.hypot(t.x - p.x, t.z - p.z) < 28) return PLACE_BY_KEY[t.key].name;
    const o = regionAt(p.x, p.z), n = OATHS.indexOf(o) + 1, q = quarterAt(n, p.x - o.center[0], p.z - o.center[1], gates[n - 1]); if (q) return q;
    for (const [key, x, z] of grounds) if (Math.hypot(x - p.x, z - p.z) < 32) return GROUND_BY_KEY[key].name;
    const r = roadInfo(p.x, p.z); return r.d < 8 && Math.hypot(p.x - o.center[0], p.z - o.center[1]) > 150 ? roadName(r.route) : '';
  }
  const off = ctx.addUpdate((dt) => {
    clock += dt; if (clock < .6) return; clock = 0; const p = ctx.actors?.player?.position; if (!p) return;
    const name = nameOf(p); if (name !== said) { said = name; ctx.bus?.emit('world:where', { text: name }); } if (p.x > 3000) return;
    let next = null, nd = reach; for (const t of all) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (up.has(t.key)) { if (d > reach + 70) fell(t.key); } else if (d < nd) { nd = d; next = t; } }
    if (next) raise(next);
  }, 46);
  return { all, up, dispose() { off?.(); for (const key of [...up.keys()]) fell(key); } };
}
