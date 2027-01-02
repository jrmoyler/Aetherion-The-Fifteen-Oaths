// The fifteen homes, their stations and furnishing, drawn without a screen: whole shapes, a budget, and a clear way in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => next(s.startsWith('@shared/') ? new URL(`../../../../shared/${s.slice(8)}`, import.meta.url).href : s, c) });
const { FOOT, HOMES, HOME_PLOTS, PIECES, frontOf, outOf } = await import('../../../../shared/homes.js');
const { computeMetas } = await import('../architecture/gen.js');
const { Builder, Frame } = await import('../architecture/builder.js');
const { CollisionWorld } = await import('../../core/collision.js');
const { drawHome, drawYard, siteContext } = await import('./index.js');
const { DRAWN, raisePiece, raiseStation } = await import('./stations.js');
const metas = new Map(computeMetas().map((m) => [m.id, m])), plot = (oath, n = 0) => { const [x, z, ry, y, run] = HOME_PLOTS[oath].plots[n]; return { id: 'e1', obj: 'home', oath, x, z, ry, y, run }; };
/** Every mesh of a builder: triangles, bounds, and no broken number. */
async function weigh(b) { const THREE = await import('three'), g = new THREE.Group(); let mats = 0, tris = 0; b.build(g, 'x', () => new THREE.MeshBasicMaterial()); const box = new THREE.Box3(); g.traverse((o) => { if (!o.isMesh) return; mats++; const p = o.geometry.attributes.position; for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i])) throw new Error('broken corner'); tris += (o.geometry.index?.count ?? p.count) / 3; }); box.setFromObject(g); return { tris, mats, box }; }

test('fifteen homes: whole, within budget, each with its moving answer, and open from the road to the hearth', async () => {
  const sizes = [];
  for (const [oath, h] of Object.entries(HOMES)) {
    const e = plot(oath), col = new CollisionWorld(), S = siteContext(metas.get(oath), e, col), made = drawHome(S, e), w = await weigh(S.b); sizes.push(`${oath.slice(5)} ${Math.round(w.tris / 1000)}k/${w.mats}`);
    assert.ok(w.tris > 3000 && w.tris < 60000, `${oath} ${w.tris}`); assert.ok(w.mats <= 22, `${oath} ${w.mats} materials`);
    assert.ok(w.box.min.x > -13 && w.box.max.x < 13 && w.box.max.y > h.h + .4 && w.box.max.y < 16, `${oath} ${JSON.stringify(w.box)}`);
    assert.ok(made.parts.length >= 2, `${oath} answers with something that moves`); assert.ok(made.flue.every(Number.isFinite)); for (const l of made.lights) assert.ok(l.length === 3 && l.every(Number.isFinite), oath);
    for (const p of made.parts) { const b = new Builder(new Frame()); p.build(b); const q = await weigh(b); assert.ok(q.tris > 4, oath); assert.ok(p.off && p.on); }
    // Walk in: from the foot of the ramp to the middle of the room, in steps, with a body's width to spare.
    for (let z = FOOT.hd + e.run - .3; z > frontOf(h) - 1.4; z -= .25) { const [x, wz] = outOf([e.x, e.z, e.ry], h.door, z);
      for (const s of S.solidsOf) assert.ok(!blocks(s, x, wz, e.y + .7, .38), `${oath} blocked at ${z.toFixed(1)} by ${JSON.stringify(s)}`); }
    assert.ok(S.solidsOf.length > 8); const n = S.solidsOf.length; for (const s of S.solidsOf) col.remove(s); assert.ok(n);
  }
  console.log(sizes.join('  '));
});
/** Does this solid stand in the way of a body of radius r at knee height? */
function blocks(s, x, z, y, r) {
  if (s.walkable || y < s.yMin || y > s.yMax) return false; const dx = x - s.cx, dz = z - s.cz;
  return s.type === 'circle' ? Math.hypot(dx, dz) < s.r + r : Math.abs(dx * s.c + dz * s.s) < s.hw + r && Math.abs(dz * s.c - dx * s.s) < s.hd + r;
}
test('every station and every piece is drawn, near the size it claims', async () => {
  assert.equal(DRAWN.stations, 15); assert.deepEqual([...DRAWN.pieces].sort(), Object.keys(PIECES).sort());
  for (const [oath, h] of Object.entries(HOMES)) {
    const S = siteContext(metas.get(oath), plot(oath), null); raiseStation(S, h.realm); const w = await weigh(S.b); assert.ok(w.tris > 300 && w.tris < 24000, `${oath} station ${w.tris}`); assert.ok(w.box.max.x < 1.7 && w.box.min.x > -1.7 && w.box.min.y > -.1, `${oath} station ${JSON.stringify(w.box)}`);
    const Y = siteContext(metas.get(oath), { ...plot(oath), run: 4.5 }, null); drawYard(Y, { ...plot(oath), run: 4.5 }); assert.ok((await weigh(Y.b)).tris < 40000);
  }
  for (const [kind, d] of Object.entries(PIECES)) { const oath = d.oath ?? 'oath-04', S = siteContext(metas.get(oath), plot(oath), null); raisePiece(S, [kind, 0, 0, 0]); const w = await weigh(S.b); assert.ok(w.tris > 10 && w.tris < 9000, `${kind} ${w.tris}`); assert.ok(w.box.max.x - w.box.min.x < d.w + .3 && w.box.max.z - w.box.min.z < d.d + .45, `${kind} ${JSON.stringify(w.box)}`); assert.ok(w.box.min.y > -.05, kind); }
});
test('each room has a light and two wall pieces of its own, out of reach of the head and clear of the hearth', async () => {
  const { raiseFittings, hangsAt, DRAWN_FITTINGS } = await import('./fittings.js'), { FITTINGS, inRoom } = await import('../../../../shared/homes.js');
  assert.deepEqual(DRAWN_FITTINGS, [15, 30]); assert.equal(new Set(Object.values(FITTINGS).flat()).size, 45);
  for (const [oath, h] of Object.entries(HOMES)) {
    const S = siteContext(metas.get(oath), plot(oath), null); drawHome(S, plot(oath)); assert.ok(S.hang && inRoom(h, ...S.hang), `${oath} hangs its light`);
    const R = siteContext(metas.get(oath), plot(oath), null); raiseFittings(R, h, S.hang); const w = await weigh(R.b); assert.ok(w.tris > 200 && w.tris < 24000 && w.mats <= 20, `${oath} ${w.tris} ${w.mats}`); assert.ok(w.box.max.y <= h.h && w.box.min.y > -.05, `${oath} ${JSON.stringify(w.box)}`);
    for (const [x] of hangsAt(oath)) assert.ok(Math.abs(x - h.hearth[0]) > 1.5 || Math.abs(h.hearth[1] - hangsAt(oath)[0][1]) > 1.2, `${oath} keeps clear of the fire`);
  }
});

test('an angler\'s stand is drawn at every water, with a line that reaches it; a mirrored piece folds back onto itself', async () => {
  const { raiseBank } = await import('./stations.js'), { WATERS } = await import('../../../../shared/household.js'), { mirrored, settle } = await import('../../../../shared/homes.js');
  for (const [oath, [x, z, ry, run]] of Object.entries(WATERS)) { const e = { id: 'b', obj: 'bank', oath, x, z, ry, y: 0, run }, S = siteContext(metas.get(oath), e, null); raiseBank(S, e); const w = await weigh(S.b); assert.ok(w.tris > 300 && w.tris < 8000 && w.mats <= 12, `${oath} ${w.tris} ${w.mats}`); assert.ok(w.box.min.y <= -run + .1 && w.box.max.y < 3, oath); }
  for (const oath of Object.keys(HOMES)) for (const q of [settle('chair', 2, -3, 5), settle('bed', -4.25, -5, 0)]) { const m = mirrored(oath, q); assert.deepEqual(mirrored(oath, m), q, oath); assert.equal(m[2], q[2]); }
});

test('backed against any wall of a real house, the hero stays in view: the camera goes round rather than into their head', async () => {
  const { OrbitCamera, BODY_FADE_DIST } = await import('../camera.js'), { PerspectiveCamera, Group } = await import('three'), { cornersOf } = await import('./shell.js'), { inRoom, outOf } = await import('../../../../shared/homes.js');
  for (const oath of ['oath-04', 'oath-06', 'oath-09']) {
    const h = HOMES[oath], e = plot(oath), P = [e.x, e.z, e.ry], col = new CollisionWorld(); drawHome(siteContext(metas.get(oath), e, col), e); const mid = outOf(P, 0, -3);
    const sides = cornersOf(h).map((c, i, all) => { const a = outOf(P, ...c), b = outOf(P, ...all[(i + 1) % all.length]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / L, nz = (a[0] - b[0]) / L; if ((mid[0] - a[0]) * nx + (mid[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; } return { x: a[0], z: a[1], nx, nz }; }), room = { id: 'e', top: e.y + h.h, sides };
    const root = new Group(); root.scaling = root.scale; const camera = new OrbitCamera({ camera: new PerspectiveCamera(52, 1.78, .1, 800), quality: { drawDistance: 1500 }, scene: {}, input: { gameplayEnabled: true, state: { moveX: 0, moveY: 0 } }, params: new URLSearchParams(), collision: col, world: { heightAt: () => e.y - 1 }, openworld: { homes: { roomAt: () => room } } });
    let seen = 0, all = 0; for (let lx = -6; lx <= 6; lx += 1.5) for (let lz = -5.5; lz <= 1; lz += 1.5) {
      const [x, z] = outOf(P, lx, lz); if (!inRoom(h, lx, lz) || sides.some((w) => (x - w.x) * w.nx + (z - w.z) * w.nz < .55) || [.8, 1.4].some((up) => col.segmentHit(x, e.y + up, z, x + .01, e.y + up, z, .35, false) < 1)) continue;
      for (let k = 0; k < 8; k++) { root.position.set(x, e.y + .03, z); camera.follow({ root, body: { height: 1.8 }, controller: { groundSpeed: 0 } }); camera.intro = null; camera.yaw = k * Math.PI / 4; for (let i = 0; i < 60; i++) camera.update(1 / 20); all++; if (camera.curDist > BODY_FADE_DIST) seen++; }
    }
    assert.ok(all > 60 && seen / all > .95, `${oath}: ${seen} of ${all}`);
  }
});
