// The capitals' street doors, quarter things and yards, and the posts round a guardian's ground, near the hero: built as they come
// near, let go again behind. Loaded after the title, with the dungeons and towns.
import { buildStreets, buildYard, buildPost } from './build.js';
import { hallMaterials } from '../dungeons/stage.js';
import { DRESS } from '../dungeons/dress.js';
import { LOOK } from '../dungeons/look.js';
import { TOWN_SPOTS } from '@shared/town-spots.js';
import { OATHS } from '@shared/oaths.js';

export function initTown(ctx) {
  const low = ctx.quality?.name === 'low', world = ctx.net?.welcome?.world ?? {}, up = new Map(), kits = new Map(), sites = []; let clock = 9, stage = null;
  OATHS.forEach((o, i) => sites.push({ key: `s${i + 1}`, n: i + 1, x: o.center[0], z: o.center[1], reach: 165 }));
  for (const [n, x, y, z, ry] of world.yards ?? []) sites.push({ key: `y${n}`, n, x, y, z, ry, reach: low ? 110 : 170 });
  (world.diverts ?? []).forEach((list, i) => { for (let k = 0; k < 3; k++) sites.push({ key: `d${i + 1}.${k}`, n: i + 1, k, x: list[k * 3], y: list[k * 3 + 1], z: list[k * 3 + 2], reach: low ? 90 : 130 }); });
  const kit = (n) => { let m = kits.get(n); if (!m) kits.set(n, m = hallMaterials({ ...DRESS[n - 1], ...LOOK[n - 1] }, low)); return m; };
  function raise(t) {
    const M = kit(t.n), o = { low, materials: M }; let made; const shapes = [], drum = (x, z, r, a, b) => shapes.push(ctx.collision?.addCircle(x, z, r, a, b, { tag: 'place' }));
    if (t.key[0] === 's') { const S = TOWN_SPOTS[t.n], at = [t.x, S.doors[1], t.z]; made = buildStreets(t.n, S, at, o); made.group.position.set(...at); for (const [x, z, hw, hd, ry, a, b] of made.solids) shapes.push(ctx.collision?.addBox(x, z, hw, hd, ry, a, b, { tag: 'place' })); for (const d of made.drums) drum(...d); }
    else if (t.key[0] === 'y') { const c = Math.cos(t.ry), s = Math.sin(t.ry), out = (x, z) => [t.x + x * c + z * s, t.z - x * s + z * c]; made = buildYard(t.n, { ...o, ground: (x, z) => ctx.world.heightAt(...out(x, z)) - t.y }); made.group.position.set(t.x, t.y, t.z); made.group.rotation.y = t.ry; for (const [x, z, r, a, b] of made.drums) drum(...out(x, z), r, t.y + a, t.y + b); }
    else { made = buildPost(t.n, t.k, o); made.group.position.set(t.x, t.y, t.z); made.group.rotation.y = Math.atan2(OATHS[t.n - 1].center[0] - t.x, OATHS[t.n - 1].center[1] - t.z); drum(t.x, t.z, 1.1, t.y - 1, t.y + 2.4); }
    made.shapes = shapes; made.n = t.n; made.group.updateMatrixWorld(true); made.group.traverse((q) => { q.matrixAutoUpdate = false; }); made.group.visible = false; ctx.scene.add(made.group); up.set(t.key, made); light();
    const show = () => { made.group.visible = true; }, warm = ctx.render?.warm?.(made.group, 2500, 40); if (warm?.then) warm.then(show, show); else show();
  }
  function fell(key) { const made = up.get(key); up.delete(key); for (const c of made.shapes) if (c) ctx.collision?.remove(c); made.dispose(); if (![...up.values()].some((m) => m.n === made.n)) { kits.get(made.n)?.dispose(); kits.delete(made.n); } }
  /** Which posts burn: the ones already made ready in the work under way. */
  function light() { for (const [key, m] of up) if (m.alight) m.alight.visible = !!stage && key.startsWith(`d${stage.n}.`) && +key.split('.')[1] < stage.i; }
  const offs = [ctx.bus?.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type !== 'town' || e.op !== 'divert') return; stage = e.state === 'broken' ? null : { n: e.n, i: e.i }; light(); if (e.state === 'gone') setTimeout(() => { stage = null; light(); }, 20000); }),
    ctx.addUpdate((dt) => {
      clock += dt; if (clock < .7) return; clock = 0; const p = ctx.actors?.player?.position; if (!p || p.x > 3000) return;
      let next = null, nd = Infinity; for (const t of sites) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (up.has(t.key)) { if (d > t.reach + 60) fell(t.key); } else if (d < t.reach && d < nd) { nd = d; next = t; } } if (next) raise(next);
    }, 47)];
  return { up, dispose() { for (const off of offs) off?.(); for (const key of [...up.keys()]) fell(key); } };
}
