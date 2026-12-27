import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const server = await createServer({ root, server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] } });
test.after(() => server.close());
const load = (path) => server.ssrLoadModule(path);
const { computeMetas, makeContext, cityGen, toWorld } = await load('/src/three/architecture/gen.js');
const { openGround, gapTo, ARENA, GAP } = await load('/src/three/architecture/plazaLayout.js');
const { PIECES } = await load('/src/three/architecture/plaza-pieces.js');
const { readPieces, gather, levelled } = await load('/src/three/architecture/plazaKit.js');
const { CollisionWorld } = await load('/src/core/collision.js');

const collision = new CollisionWorld();
const towns = computeMetas().map((m) => {
  const S = makeContext(m, false, { ctx: {}, scene: null, collision, lightBudget: 46 });
  S.b.dry = S.d.dry = S.inst.dry = true;
  for (const _ of cityGen(S)) {}
  return { m, S, shrineZ: S.style.shrineZ ?? 31 };
});

test('every sanctuary has its landmark, relics and a furnished square, each a different composition', () => {
  const seen = new Set();
  for (const { m } of towns) {
    const count = (name) => m.plaza.filter((p) => p.name === name).length;
    assert.equal(count('hero'), 1, `${m.id}: no landmark`);
    assert.ok(count('relic') >= 1, `${m.id}: no relic`);
    for (const [name, least] of [['lamp', 6], ['seat', 4], ['urn', 2], ['rack', 1], ['post', 4]]) assert.ok(count(name) >= least, `${m.id}: ${count(name)} ${name}`);
    seen.add(JSON.stringify(m.plaza.map((p) => [p.name, Math.round(p.x), Math.round(p.z)])));
  }
  assert.equal(seen.size, 15);
});

test('the fight, the roads, the approach and everyone on the square keep their room', () => {
  for (const { m, S, shrineZ } of towns) for (const p of m.plaza) {
    const at = `${m.id} ${p.name} ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
    assert.ok(Math.hypot(p.x, p.z) - p.r >= ARENA - 1e-6, `${at}: inside the fighting circle`);
    for (const [x, z, r] of openGround(shrineZ)) assert.ok(Math.hypot(p.x - x, p.z - z) >= p.r + r, `${at}: crowds ${x},${z}`);
    for (const a of S.roads) { const dx = Math.sin(a), dz = Math.cos(a); assert.ok(p.x * dx + p.z * dz <= 0 || Math.abs(p.x * dz - p.z * dx) >= 5 + p.r - 1e-6, `${at}: in the road`); }
    for (const npc of S.npcs) { const [x, z] = toWorld(m, p.x, p.z); assert.ok(Math.hypot(npc.x - x, npc.z - z) > p.r + 1.5, `${at}: on the ${npc.role}`); }
    const body = S.solids.find((b) => Math.hypot(b.x - p.x, b.z - p.z) < .01);
    assert.ok(Math.abs(body.y1 - .16 - PIECES[m.id][p.name][2]) < 1e-6, `${at}: body is ${body.y1} m tall`);
    // Nobody can be wedged: every other body on the square, wall or prop, is at least a shoulder's width away.
    const own = (b) => Math.hypot(b.x - p.x, b.z - p.z) < .01;
    for (const b of S.solids) if (!own(b) && b.y0 < 2 && b.y1 > .5) assert.ok(gapTo(b, p.x, p.z) >= p.r + Math.min(GAP, 1.3) - 1e-6, `${at}: against a wall`);
  }
});

test('a player walks from the spawn to the shrine, the trainer and out along every road', () => {
  for (const { m, S, shrineZ } of towns) {
    const goals = [['shrine', 0, shrineZ - 5], ['trainer', -25, 4], ...S.roads.map((a, i) => [`road ${i + 1}`, Math.sin(a) * 40, Math.cos(a) * 40])];
    for (const [name, gx, gz] of goals) {
      const [sx, sz] = toWorld(m, 0, -12), pos = { x: sx, y: m.Y + .16, z: sz }, [ox, oz] = toWorld(m, 0, 0), [wx, wz] = toWorld(m, gx, gz);
      // By the middle of the square, as people do; roads leave from there.
      for (const [tx, tz] of name.startsWith('road') ? [[ox, oz], [wx, wz]] : [[wx, wz]]) for (let i = 0; i < 400 && Math.hypot(tx - pos.x, tz - pos.z) > .6; i++) {
        const d = Math.hypot(tx - pos.x, tz - pos.z); pos.x += .2 * (tx - pos.x) / d; pos.z += .2 * (tz - pos.z) / d;
        pos.y = collision.groundAt(pos.x, pos.z, pos.y); collision.resolve(pos);
      }
      assert.ok(Math.hypot(wx - pos.x, wz - pos.z) < 1.2, `${m.id}: cannot reach ${name}`);
    }
  }
});

test('the packed models match their bodies and stay within the budget', () => {
  let total = 0;
  for (const { m } of towns) {
    const file = readFileSync(`${root}public/assets/sanctuary/${m.id}.bin`); total += file.length;
    assert.ok(file.length < 520 * 1024, `${m.id}: ${file.length} bytes`);
    const raw = gunzipSync(file), pieces = readPieces(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    let triangles = 0;
    for (const p of m.plaza) for (const g of Object.values(pieces[p.name])) triangles += g.index.length / 3;
    assert.ok(triangles < 100_000, `${m.id}: ${triangles} triangles`);
    for (const [name, solid] of Object.entries(PIECES[m.id])) {
      let high = 0, reach = 0, low = 9;
      for (const g of Object.values(pieces[name])) for (let i = 0; i < g.position.length; i += 4) {
        const [x, y, z] = [0, 1, 2].map((k) => g.position[i + k] * g.span); high = Math.max(high, y); low = Math.min(low, y);
        // What a walking body would pass through: anything between shin and head that sticks out of the collider.
        if (y > .3 && y < 1.7) reach = Math.max(reach, solid[0] === 'round' ? Math.hypot(x, z) - solid[1] : Math.max(Math.abs(x) - solid[1] / 2, Math.abs(z) - solid[3] / 2));
      }
      assert.ok(reach < .5, `${m.id} ${name}: ${reach.toFixed(2)} m sticks out of its body`);
      assert.ok(high > solid[2] * .7 && low > -.6, `${m.id} ${name}: ${high.toFixed(1)} m tall, body ${solid[2]}`);
    }
    // Each piece is drawn once, at one level or the other, whatever is near.
    for (const surface of ['stone', 'glow']) {
      const near = gather(pieces, m.plaza, surface, false), far = gather(pieces, m.plaza, surface, true), both = levelled(pieces, m.plaza, surface);
      both.userData.choose(new Set(m.plaza.keys())); assert.equal(both.drawRange.count, near.index.count);
      both.userData.choose(new Set()); assert.equal(both.drawRange.count, far.index.count);
      const p = both.attributes.position, q = far.attributes.position;
      for (const k of [0, 1, far.index.count - 1]) assert.deepEqual([0, 1, 2].map((i) => p.array[both.index.array[k] * 3 + i]), [0, 1, 2].map((i) => q.array[far.index.array[k] * 3 + i]));
    }
    for (const far of [false, true]) for (const surface of ['stone', 'metal', 'wood', 'cloth', 'glow']) {
      const geometry = gather(pieces, m.plaza, surface, far); if (!geometry) continue;
      const { position, normal } = geometry.attributes, index = geometry.index.array; let backward = 0;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i], index[i + 1], index[i + 2]], P = (v, k) => position.array[v * 3 + k], e = [0, 1, 2].map((k) => P(b, k) - P(a, k)), f = [0, 1, 2].map((k) => P(c, k) - P(a, k));
        const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], area = Math.hypot(...n);
        assert.ok(Number.isFinite(area)); if (area < 1e-5) continue;
        const dot = [0, 1, 2].reduce((sum, k) => sum + n[k] * (normal.array[a * 4 + k] + normal.array[b * 4 + k] + normal.array[c * 4 + k]), 0) / area / 381;
        if (dot < -.2) backward++;
      }
      assert.ok(backward / (index.length / 3) < .01, `${m.id} ${surface}: ${backward} faces inside out`);
    }
  }
  assert.ok(total < 4.4 * 1024 * 1024, `${total} bytes of plaza models`);
});

test('contact shade follows each base without darkening the clear approach or changing lamp spill', async () => {
  const { contactMap } = await load('/src/three/architecture/floors.js');
  for (const { m } of towns) {
    const map = contactMap({ id: m.id, splats: m.splats, lanes: [] });
    const { width: n, data } = map.image;
    const sample = (x, z, ch) => 4 * (Math.floor((z / 88 + .5) * n) * n + Math.floor((x / 88 + .5) * n)) + ch;
    for (const p of m.plaza) {
      assert.ok(data[sample(p.x, p.z, 3)] > 90, m.id + ' ' + p.name);
      if (p.name === 'lamp') assert.ok(data[sample(p.x, p.z, 2)] > 100);
      if (p.name === 'rack') {
        const c = Math.cos(p.ry), s = Math.sin(p.ry);
        assert.ok(data[sample(p.x+c, p.z-s, 3)] > data[sample(p.x+s, p.z+c, 3)], m.id);
      }
    }
    assert.equal(data[sample(0, 0, 3)], 0);
    map.dispose();
  }
});
