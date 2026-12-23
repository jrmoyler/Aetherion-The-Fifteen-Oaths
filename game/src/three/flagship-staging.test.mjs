import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FLAGSHIP, pyreFlame, stageFlagship, tuneFlagships } from './flagship-staging.js';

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
  assert.match(pyreFlame(source), /float torn/);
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
