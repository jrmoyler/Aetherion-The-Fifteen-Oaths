import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier.startsWith('@shared/')) return nextResolve(new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href, context); return nextResolve(specifier, context); } });
const THREE = await import('three');
const { OATHS } = await import('@shared/oaths.js');
const { CLIMATE, breathe, horizon, initWeathering, weatherUniforms, weathered } = await import('./weathering.js');
const { translucent } = await import('./flora/leafLight.js');
const { soilBody, soilStep } = await import('./bodySoil.js');
const standard = () => { const { uniforms, vertexShader, fragmentShader } = THREE.ShaderLib.standard; return { uniforms: THREE.UniformsUtils.clone(uniforms), vertexShader, fragmentShader }; };
const balanced = (code) => assert.equal(code.split('{').length, code.split('}').length, 'braces match');

test('every realm has its own air: rust in the marsh, frost on the ice, soot by the works, salt at the sea', () => {
  for (const { biome } of OATHS) assert.ok(CLIMATE[biome], biome);
  const most = (key) => Object.entries(CLIMATE).sort((a, b) => b[1][key] - a[1][key])[0][0];
  assert.deepEqual(['damp', 'frost', 'soot', 'salt'].map(most), ['marsh', 'glacial', 'industrial', 'coast']);
});

test('the air turns gradually into that of the realm walked into, and at once after a jump', () => {
  breathe('marsh', 1); assert.equal(weatherUniforms.uWeatherAir.value.x, CLIMATE.marsh.damp); breathe('glacial', .5);
  const { x, y } = weatherUniforms.uWeatherAir.value; assert.ok(x < .95 && x > .22 && y > 0 && y < .85); assert.ok(horizon.ridge > CLIMATE.marsh.ridge);
  const at = (b) => OATHS.find((o) => o.biome === b).center, w = initWeathering({ name: 'high' }); w.update(.016, ...at('coast')); w.update(.016, ...at('industrial')); assert.equal(weatherUniforms.uWeatherAir.value.z, CLIMATE.industrial.soot);
});

test('weathering goes on top of what a material already does, once, and each kind is its own program', () => {
  for (const tier of ['low', 'medium', 'high']) {
    initWeathering({ name: tier }); const m = new THREE.MeshStandardMaterial({ metalness: .8 }); let earlier = 0; m.onBeforeCompile = () => { earlier++; }; weathered(m); weathered(m);
    const shader = standard(); m.onBeforeCompile(shader); assert.equal(earlier, 1); assert.equal(shader.fragmentShader.split('float splash').length, 2); balanced(shader.vertexShader); balanced(shader.fragmentShader);
    assert.match(shader.fragmentShader, /vec3 rust/); assert.match(shader.vertexShader, /vWeather = vec4/);
    const stone = weathered(new THREE.MeshStandardMaterial()), s = standard(); stone.onBeforeCompile(s); assert.doesNotMatch(s.fragmentShader, /vec3 rust/); assert.notEqual(stone.customProgramCacheKey(), m.customProgramCacheKey());
  }
});

test('a leaf lights from behind within what the bloom leaves alone', () => {
  const m = translucent(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })), s = standard(); m.onBeforeCompile(s); balanced(s.fragmentShader); assert.match(s.fragmentShader, /keyShadow/); assert.match(s.fragmentShader, /\.95/);
});

test('mud comes with walking on soft wet ground, and goes in water', () => {
  const walk = (here, metres, state = { mud: 0, snow: 0 }) => { for (let i = 0; i < metres; i++) soilStep(state, .25, 1, { soft: 0, wet: 0, snow: 0, depth: 0, ...here }); return state; };
  const bog = walk({ soft: 1, wet: 1 }, 60), field = walk({ soft: .5 }, 60), road = walk({ soft: .03 }, 60);
  assert.ok(bog.mud > .75 && field.mud < .3 && field.mud > .05 && road.mud < .05); assert.equal(soilStep({ mud: .5, snow: 0 }, 1, 0, { soft: 1, wet: 0, snow: 0, depth: 0 }).mud, .5, 'nobody gets dirty standing still');
  for (let i = 0; i < 16; i++) soilStep(bog, .25, .5, { soft: .4, wet: 1, snow: 0, depth: .5 }); assert.ok(bog.mud < .05, `${bog.mud}`);
  const drift = walk({ soft: .3, snow: 1 }, 30); assert.ok(drift.snow > .9); for (let i = 0; i < 240; i++) soilStep(drift, .25, 0, { soft: .1, wet: 0, snow: 0, depth: 0 }); assert.ok(drift.snow < .05);
});

test('soil reaches boots and hems, never a face; spirits and the low tier carry none', () => {
  const geometry = new THREE.BoxGeometry(1, 2, 1), body = () => ({ meshes: [Object.assign(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()), { isSkinnedMesh: true })] });
  assert.equal(soilBody(body(), { quality: { name: 'low' } }), null); assert.equal(soilBody(body(), { quality: { name: 'high' } }, { floats: true }), null);
  const b = body(), soil = soilBody(b, { quality: { name: 'high' }, surface: { sample: () => ({ wetness: 1, snow: 0 }) } }), s = standard(); b.meshes[0].material.onBeforeCompile(s); balanced(s.fragmentShader); assert.match(s.fragmentShader, /vSoil\.w < \.4/);
  for (let i = 0; i < 400; i++) soil.step(.1, { x: 300 + i * .3, y: -50, z: 300 }); assert.ok(soil.uniform.value.w >= 0 && soil.uniform.value.w <= 1);
});
