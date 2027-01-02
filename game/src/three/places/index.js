// The lived-in places near the hero, built one at a time as they are approached and let go again behind. Loaded after the title.
import { buildPlace } from './hamlet.js';
import { hallMaterials } from '../dungeons/stage.js';
import { DRESS } from '../dungeons/dress.js';

export function initPlaces(ctx) {
  const low = ctx.quality?.name === 'low', reach = low ? 150 : 270, all = (ctx.net?.welcome?.world?.places ?? []).map(([key, x, y, z, ry]) => ({ key, x, y, z, ry, n: parseInt(key, 10) })), up = new Map(), kits = new Map();
  let clock = 9;
  function raise(t) {
    const c = Math.cos(t.ry), s = Math.sin(t.ry), out = (x, z) => [t.x + x * c + z * s, t.z - x * s + z * c], M = kits.get(t.n) ?? hallMaterials(DRESS[t.n - 1], low); kits.set(t.n, M);
    const made = buildPlace(t.key, { low, materials: M, ground: (x, z) => { const [a, b] = out(x, z); return ctx.world.heightAt(a, b) - t.y; } }); made.group.position.set(t.x, t.y, t.z); made.group.rotation.y = t.ry; made.group.updateMatrixWorld(true);
    made.shapes = []; for (const [x, z, hw, hd, y0, y1, ry] of made.solids) { const [a, b] = out(x, z); made.shapes.push(ctx.collision?.addBox(a, b, hw, hd, t.ry + ry, t.y + y0, t.y + y1, { tag: 'place' })); }
    for (const [x, z, r, y0, y1] of made.drums) { const [a, b] = out(x, z); made.shapes.push(ctx.collision?.addCircle(a, b, r, t.y + y0, t.y + y1, { tag: 'place' })); }
    made.group.traverse((o) => { o.matrixAutoUpdate = false; }); ctx.scene.add(made.group); up.set(t.key, made); made.group.visible = false;
    const show = () => { made.group.visible = true; }, warm = ctx.render?.warm?.(made.group, 2500, 40); if (warm?.then) warm.then(show, show); else show();
  }
  function fell(key) { const made = up.get(key); up.delete(key); for (const c of made.shapes) ctx.collision?.remove(c); made.dispose(); const n = parseInt(key, 10); if (![...up.keys()].some((q) => parseInt(q, 10) === n)) { kits.get(n)?.dispose(); kits.delete(n); } }
  const off = ctx.addUpdate((dt) => {
    clock += dt; if (clock < .6) return; clock = 0; const p = ctx.actors?.player?.position; if (!p || p.x > 3000) return;
    let next = null, nd = reach; for (const t of all) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (up.has(t.key)) { if (d > reach + 70) fell(t.key); } else if (d < nd) { nd = d; next = t; } }
    if (next) raise(next);
  }, 46);
  return { all, up, dispose() { off?.(); for (const key of [...up.keys()]) fell(key); } };
}
