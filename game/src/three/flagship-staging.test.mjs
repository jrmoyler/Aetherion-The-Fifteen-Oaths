import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AdditiveBlending, BufferGeometry, CustomBlending, Group, Mesh, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { FLAGSHIP, PACE, aegisLattice, glowCovers, keepCasterClear, krakenCups, survivePaleGround, pyreSpire, sinkMaelstrom, sinkWell, stageFlagship, tempestDust, tuneFlagships } from './flagship-staging.js';

const pack = new URL('../../../runtime/ability-matrix/packs/', import.meta.url);
const read = (path) => readFile(new URL(path, pack), 'utf8');

test('every tuned slider still exists in its imported pack', async () => {
  for (const table of [FLAGSHIP, PACE]) for (const [name, spells] of Object.entries(table)) {
    const { settings } = await import(new URL(`${name}/src/config/settings.js`, pack));
    for (const [id, values] of Object.entries(spells)) for (const key of Object.keys(values)) assert.ok(key in settings[id], `${name}/${id}.${key}`);
  }
});

test('the slow rites strike within a second and a quarter of the release, near the numbers', async () => {
  const modules = {}; for (const name of ['casting', 'linear-extended', 'linear-ext', 'collective']) modules[name] = { settings: structuredClone((await import(new URL(`${name}/src/config/settings.js`, pack))).settings) };
  tuneFlagships(modules); const { gyro, tome, amethyst, dragon } = modules.casting.settings;
  for (const [name, at] of Object.entries({ gyro: gyro.summonTime + gyro.chargeTime, tome: tome.conjureTime + tome.growTime + tome.openTime, dragon: dragon.portalOpen * .7 + dragon.arriveTime,
    amethyst: amethyst.drawTime + amethyst.riseTime + amethyst.hoverTime + amethyst.aimTime + amethyst.riseStagger * 12, reliquary: modules.casting.settings.reliquary.igniteAt, rend: modules['linear-extended'].settings.rend.chargeTime })) assert.ok(at <= 1.25, `${name} ${at}`);
});

test('tuning touches known sliders only', () => {
  const modules = { a: { settings: { x: { one: 1, two: 2 } } } };
  tuneFlagships(modules, { a: { x: { one: 5, three: 3 }, gone: { one: 1 } }, b: { x: { one: 9 } } });
  assert.deepEqual(modules.a.settings, { x: { one: 5, two: 2 } });
});

test('the shader patches still find their anchors, and apply once', async () => {
  const source = await read('linear-ext/src/materials/PyreMaterial.js');
  assert.match(pyreSpire(source), /float seam/);
  assert.match(krakenCups(await read('linear-ext/src/materials/KrakenMaterial.js')), /clamp\(cup - rim/);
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

test('daylight: an additive glow covers pale ground by as much as it is bright, once', () => {
  const m = new ShaderMaterial({ blending: AdditiveBlending, fragmentShader: 'void main() { gl_FragColor = vec4(1.0, .6, .1, .5); }' });
  assert.equal(glowCovers(m), true);
  assert.match(m.fragmentShader, /void packMain\(\)/); assert.equal(m.fragmentShader.match(/void main\(\)/g).length, 1);
  assert.equal(m.blending, CustomBlending); assert.equal(m.blendDst, OneMinusSrcAlphaFactor);
  assert.equal(glowCovers(m), false, 'not wrapped twice'); assert.equal(glowCovers(new ShaderMaterial()), false, 'solid layers are left alone');
  const root = new Group(); survivePaleGround(root);
  const late = new Mesh(new BufferGeometry(), new ShaderMaterial({ blending: AdditiveBlending, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }));
  root.add(late); assert.equal(late.material.userData.covers, true, 'layers a pool adds later are covered too');
});

test('a muzzle burst at the hand never swallows the caster; one at the target keeps its size', () => {
  const seen = [], bursts = { spawn(mode, position, options) { seen.push(options.endRadius); } };
  keepCasterClear(bursts, () => ({ x: 0, z: 0 }));
  bursts.spawn(0, { x: .4, z: .3 }, { endRadius: 3 }); bursts.spawn(0, { x: 0, z: 9 }, { endRadius: 3 }); bursts.spawn(0, { x: .2, z: 0 }, { endRadius: .3 });
  assert.deepEqual(seen, [.62, 3, .3]);
});
