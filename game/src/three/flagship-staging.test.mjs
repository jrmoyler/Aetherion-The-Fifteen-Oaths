import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FLAGSHIP, aegisLattice, pyreSpire, sinkMaelstrom, sinkWell, stageFlagship, tempestDust, tuneFlagships } from './flagship-staging.js';

const pack = new URL('../../../runtime/ability-matrix/packs/', import.meta.url);
const read = (path) => readFile(new URL(path, pack), 'utf8');

test('every tuned slider still exists in its imported pack', async () => {
  for (const [name, spells] of Object.entries(FLAGSHIP)) {
    const { settings } = await import(new URL(`${name}/src/config/settings.js`, pack));
    for (const [id, values] of Object.entries(spells)) for (const key of Object.keys(values)) assert.ok(key in settings[id], `${name}/${id}.${key}`);
  }
});

test('tuning touches known sliders only', () => {
  const modules = { a: { settings: { x: { one: 1, two: 2 } } } };
  tuneFlagships(modules, { a: { x: { one: 5, three: 3 }, gone: { one: 1 } }, b: { x: { one: 9 } } });
  assert.deepEqual(modules.a.settings, { x: { one: 5, two: 2 } });
});

test('the shader patches still find their anchors, and apply once', async () => {
  const source = await read('linear-ext/src/materials/PyreMaterial.js');
  assert.match(pyreSpire(source), /float seam/);
  assert.match(tempestDust(await read('collective/src/materials/collective/TempestSpiralMaterial.js')), /mix\(0\.3, 1\.1, bands\)/);
  assert.match(aegisLattice(await read('collective/src/materials/collective/AegisBulwarkMaterial.js')), /seam \*=[^;]+vViewDir/);
  const pool = await read('sandbox/src/materials/codex/MaelstromVortexMaterials.js'), [vertex, fragment] = sinkMaelstrom(pool, pool);
  assert.match(vertex, /vMouth = modelMatrix/); assert.match(fragment, /length\(mouth\)/);
  const well = await read('collective/src/materials/collective/GravitonCollapseMaterials.js'), [throat, floor] = sinkWell(well, well);
  assert.match(throat, /vSunk = world/); assert.match(floor, /length\(mouth\) \/ uReach/);
  const lash = { fragmentShader: await read('sandbox/src/materials/codex/SolarLashMaterials.js'), userData: {} };
  stageFlagship('solarlash', { lashMaterial: lash });
  const once = lash.fragmentShader; assert.match(once, /uSnapFlash \* 0\.2/);
  stageFlagship('solarlash', { lashMaterial: lash });
  assert.equal(lash.fragmentShader, once);
});

test('the geode cools with its hollow instead of going dark in one frame', async () => {
  const states = [];
  const shellMaterial = { userData: { sync: state => states.push(state.crack) } };
  const glowMaterial = { fragmentShader: await read('sandbox/src/materials/matrix-new/GeodeEruptionMaterials.js') };
  const geode = { shellMaterial, glowMaterial };
  stageFlagship('geode', geode); stageFlagship('geode', geode);
  assert.match(glowMaterial.fragmentShader, /smoothstep\(-0\.46/);
  shellMaterial.userData.sync({ crack: 1, open: 1 }); shellMaterial.userData.sync({ crack: 0, open: .93 });
  assert.deepEqual(states, [1, .93]);
});

test('a pyre burns with real flame, patches its shared material once and lets the flame go with the cast', () => {
  const anchor = 'float heat = flame * shape * uFlameGain * flicker;', nodes = [];
  const material = { uniforms: { uFlameStretch: {} }, userData: {}, fragmentShader: anchor };
  let synced = 0, freed = 0;
  const pyre = { group: { traverse(f) { f({ material }); f({ material }); }, add: node => nodes.push(node) }, radius: 4.2, phase: 'travel', fadeTime: 0, fadeDuration: 2, _openTime: 0,
    _state: { centre: { x: 1, y: 0, z: 2 } }, _sync() { synced++; }, dispose() { freed++; } };
  stageFlagship('pyre', pyre, { detail: .3 }); stageFlagship('pyre', pyre, { detail: .3 });
  assert.equal(nodes.length, 1); assert.equal(nodes[0].geometry.instanceCount, 30);
  pyre._sync(1); assert.equal(nodes[0].visible, false);
  pyre.phase = 'impact'; pyre._openTime = .5; pyre._sync(1);
  assert.ok(nodes[0].visible); assert.equal(nodes[0].position.z, 2); assert.equal(synced, 2);
  pyre.phase = 'fade'; pyre.fadeTime = 2; pyre._sync(1); assert.equal(nodes[0].visible, false);
  pyre.dispose(); assert.equal(freed, 1);
});
