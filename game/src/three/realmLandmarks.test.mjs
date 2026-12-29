import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier.startsWith('@shared/')) return nextResolve(new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href, context); return nextResolve(specifier, context); } });
const THREE = await import('three');
const { heightAt, sampleTerrain } = await import('@shared/terrain.js');
const { OATHS, SANCTUARY } = await import('@shared/oaths.js');
const { planAll, planRealm, createRealmLandmarks, cityDistance, roadDistance, waterLevelAt } = await import('./realmLandmarks.js');
const BT = await import('./biome-landmarks.generated.js');

test('the generated module is stamped with its source commit and imports without a canvas', () => {
  assert.match(BT.BIOME_LANDMARKS_COMMIT, /^[0-9a-f]{40}$/);
  assert.equal(typeof document, 'undefined');
  assert.equal(typeof BT.RECIPES.havenArchipelago, 'function');
});

test('every realm but the industrial one has landmarks, and planning is repeatable', async () => {
  const plans = planAll();
  for (const plan of plans) if (plan.biome !== 'industrial') assert.ok(plan.items.length >= (plan.biome === 'crimson' ? 1 : 2), `${plan.biome} has ${plan.items.length} landmarks`);
  // A fresh module instance (no cache) must plan exactly the same things.
  const fresh = await import('./realmLandmarks.js?again');
  assert.notEqual(fresh.planRealm, planRealm);
  const strip = (list) => JSON.stringify(list.map((plan) => ({ items: plan.items, solids: plan.solids })));
  assert.equal(strip(fresh.planAll()), strip(plans));
});

test('nothing stands in a city ring, on a road, or under water unless it floats or stands in water', () => {
  for (const plan of planAll()) for (const item of plan.items) {
    const where = `${plan.biome} ${item.kind} at ${item.x.toFixed(0)},${item.z.toFixed(0)}`;
    if (item.sky) { for (const [x, z, r] of item.spots) assert.ok(cityDistance(x, z) - r > SANCTUARY.cityRadius, `${where}: an island hangs over a city`); continue; }
    assert.ok(cityDistance(item.x, item.z) > SANCTUARY.cityRadius + 10, `${where} is inside a city ring`);
    assert.ok(roadDistance(item.x, item.z) > 14, `${where} is on a road (${roadDistance(item.x, item.z).toFixed(1)} m)`);
    const sample = sampleTerrain(item.x, item.z, {});
    assert.ok(sample.road > 14 && sample.plaza < .35, `${where}: road ${sample.road}, plaza ${sample.plaza}`);
    if (!item.floats) assert.ok(heightAt(item.x, item.z) > waterLevelAt(item.x, item.z), `${where} is under water`);
    else if (!['stilthut', 'punt', 'marshsnag', 'knee'].includes(item.kind)) assert.ok(heightAt(item.x, item.z) < waterLevelAt(item.x, item.z), `${where} floats on dry land`);
  }
});

test('solid footprints keep clear of city rings and roads too', () => {
  for (const plan of planAll()) for (const solid of plan.solids) {
    const reach = solid.type === 'circle' ? solid.r : Math.hypot(solid.hw, solid.hd);
    assert.ok(cityDistance(solid.x, solid.z) - reach > SANCTUARY.cityRadius, `${plan.biome} solid reaches into a city`);
    assert.ok(roadDistance(solid.x, solid.z) - reach > 9, `${plan.biome} ${solid.type} solid reaches a road (${(roadDistance(solid.x, solid.z) - reach).toFixed(1)} m)`);
    assert.ok(solid.y1 > solid.y0 || solid.type === 'ramp');
  }
});

test('near a realm its footprints become solid, and without a canvas nothing is drawn', () => {
  const added = []; const collision = { addCircle: (...a) => added.push(['circle', ...a]), addBox: (...a) => added.push(['box', ...a]), addRamp: (...a) => added.push(['ramp', ...a]) };
  const scene = new THREE.Scene(), landmarks = createRealmLandmarks({ scene, collision, quality: { name: 'low' } });
  const egypt = OATHS.find((oath) => oath.biome === 'badlands');
  landmarks.update(.016, egypt.center[0] + 200, egypt.center[1]);
  assert.ok(added.length >= planRealm(egypt.id).solids.length && added.length > 20);
  assert.equal(scene.children.length, 0);
  assert.equal(landmarks.stats().built, 0);
  landmarks.dispose();
});

for (const reached of [true, false]) test(`with a canvas every realm builds its meshes, ${reached ? 'carved pieces and all' : 'with the plain shapes when the carved ones cannot be had'}`, async (t) => {
  const { readFileSync } = await import('node:fs'), file = (name) => readFileSync(new URL('../../public/assets/sanctuary/' + name, import.meta.url)); t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (url) => { const [, name] = url.match(/assets\/sanctuary\/((?:wilds|shapes)\.bin)$/); if (!reached) throw new Error('offline'); return new Response(file(name)); });
  const context2d = new Proxy({}, { get: (_, key) => /ImageData$/.test(String(key)) ? (...args) => ({ data: new Uint8ClampedArray(Math.max(4, (args.at(-2) | 0) * (args.at(-1) | 0) * 4)) }) : () => context2d, set: () => true });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context2d, style: {} }) };
  const errors = [], original = console.error; console.error = (...args) => errors.push(args.join(' '));
  try {
    for (const oath of OATHS) {
      const scene = new THREE.Scene(), landmarks = createRealmLandmarks({ scene, collision: null, quality: { name: 'high' } }, { planRange: 300, buildRange: 300 });
      landmarks.update(.016, ...oath.center);
      for (let i = 0; i < 400 && landmarks.stats().pending; i++) { landmarks.update(.016, ...oath.center); await new Promise((done) => setTimeout(done, i > 90 ? 5 : 0)); }
      assert.equal(landmarks.stats().pending, 0, `${oath.biome} is finished`);
      const plan = planRealm(oath.id);
      if (!plan.items.length) continue;
      let meshes = 0, vertices = 0; scene.traverse((node) => { if (node.isMesh) { meshes++; vertices += node.geometry.attributes.position.count; assert.ok(Number.isFinite(node.geometry.attributes.position.array[0])); if (node.name === 'sphinx') assert.equal(node.material.name === 'sandstone', reached); } });
      assert.ok(meshes >= 1 && vertices > 500, `${oath.biome}: ${meshes} meshes, ${vertices} vertices`);
      landmarks.dispose();
    }
  } finally { console.error = original; delete globalThis.document; }
  assert.deepEqual(errors, []);
});

test('solid landmarks stop a walker, and the rope bridge deck can be walked', async () => {
  const { CollisionWorld } = await import('../core/collision.js');
  const collision = new CollisionWorld(), landmarks = createRealmLandmarks({ scene: null, collision, quality: { name: 'low' } });
  for (const oath of OATHS) landmarks.update(.016, ...oath.center);
  // The sphinx: a body pushed into its flank comes back out.
  const sphinx = planRealm(OATHS.find((oath) => oath.biome === 'badlands').id).items.find((item) => item.kind === 'sphinx');
  const body = { x: sphinx.x + .5, y: heightAt(sphinx.x, sphinx.z), z: sphinx.z + .5 };
  collision.resolve(body, .45, 1.8, .6);
  assert.ok(Math.hypot(body.x - sphinx.x, body.z - sphinx.z) > 4, 'pushed out of the sphinx');
  assert.equal(collision.blocked(sphinx.x - 60, sphinx.z - 60, sphinx.x + 60, sphinx.z + 60, heightAt(sphinx.x, sphinx.z) + 2), true, 'the camera ray is blocked too');
  // The rope bridge: mid-span the walkable surface is the deck, well above the ravine floor.
  const bridge = planRealm(OATHS.find((oath) => oath.biome === 'alpine').id).items.find((item) => item.kind === 'ropebridge');
  assert.ok(bridge, 'the alpine realm has its rope bridge');
  const [mx, mz] = bridge.mid, deck = (bridge.ya + bridge.yb) / 2 - bridge.sag;
  assert.ok(deck - heightAt(mx, mz) > 4, 'there is a drop under the span');
  assert.ok(Math.abs(collision.groundAt(mx, mz, deck + .2, .6) - deck) < .5, `deck height at mid-span (${collision.groundAt(mx, mz, deck + .2, .6)} vs ${deck})`);
  assert.ok(Math.abs(collision.groundAt(mx, mz, heightAt(mx, mz), .6) - heightAt(mx, mz)) < 1e-6, 'under the bridge the ground is the ravine floor');
});

test('nothing wild stands in a settlement or in a city\'s outlying rock, and the rock\'s plan is up to date', async () => {
  const { footprints } = await import('../../../tools/world/city-footprints.mjs'), { CITY_FOOTPRINTS } = await import('./cityFootprints.generated.js'), { wardDistance, outworkDistance } = await import('./realmLandmarks.js');
  assert.deepEqual(JSON.parse(JSON.stringify(CITY_FOOTPRINTS)), JSON.parse(JSON.stringify(await footprints())), 'run node tools/world/city-footprints.mjs');
  for (const { id } of OATHS) for (const item of planRealm(id).items) { if (item.sky) continue; const where = `${id} ${item.kind} at ${item.x.toFixed()}, ${item.z.toFixed()}`; assert.ok(wardDistance(item.x, item.z) > 0, `${where} is in a settlement`); assert.ok(outworkDistance(item.x, item.z) > 0, `${where} is in the rock`); }
});

test('the baked rock, ice and wood are what the code shapes, whole and closed on themselves', async () => {
  const { readFileSync } = await import('node:fs'), { gunzipSync } = await import('node:zlib'), { SHAPES, packShapes } = await import('./wildShapes.js'), { readShapes } = await import('./wildKit.js');
  const kept = gunzipSync(readFileSync(new URL('../../public/assets/sanctuary/shapes.bin', import.meta.url))), fresh = packShapes(Object.fromEntries(Object.entries(SHAPES).map(([name, make]) => [name, make()])));
  const shapes = readShapes(new Uint8Array(kept).buffer), again = readShapes(fresh.buffer); assert.deepEqual(Object.keys(shapes), Object.keys(SHAPES));
  for (const name of Object.keys(SHAPES)) again[name].forEach((g, k) => { const a = g.attributes.position.array, b = shapes[name][k]?.attributes.position.array; assert.ok(a.length === b?.length && a.every((v, i) => Math.abs(v - b[i]) < .002), `${name}: run node tools/world/wild-shapes.mjs`); });
  for (const [name, list] of Object.entries(shapes)) for (const g of list) { const { count } = g.attributes.position; assert.ok(g.index.array.every((i) => i < count) && g.boundingSphere.radius > .3 && g.boundingSphere.radius < 20, name); const n = new THREE.Vector3(); let short = 0; for (let i = 0; i < count; i++) if (Math.abs(n.fromBufferAttribute(g.attributes.normal, i).length() - 1) > .05) short++; assert.ok(short < count * .01, `${name}: ${short} of ${count} normals`); }
});
