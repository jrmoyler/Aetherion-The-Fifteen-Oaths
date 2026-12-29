import test from 'node:test';
import assert from 'node:assert/strict';
import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import { LIGHT_CAP, PROTECT, SLOTS, clarity, createFightClarity, guardEffects, guardFragment, guardMaterial, placeBody, tailOf } from './fight-clarity.js';

test('every way an effect puts light on the screen has its own way of giving less', () => {
  assert.equal(tailOf(new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true })), 'add');
  assert.equal(tailOf(new MeshBasicMaterial({ blending: AdditiveBlending, premultipliedAlpha: true })), 'glow');
  assert.equal(tailOf(new MeshBasicMaterial({ transparent: true })), 'veil');
  assert.equal(tailOf(new MeshStandardMaterial()), 'solid');
  assert.equal(tailOf(new MeshBasicMaterial({ colorWrite: false })), null);
});

test('the rule wraps a shader once and leaves what it cannot read alone', () => {
  const once = guardFragment('void main() { gl_FragColor = vec4(9.); }', 'add');
  assert.match(once, /void fightMain\(\) \{ gl_FragColor/); assert.match(once, /void main\(\) \{ fightMain\(\); vec3 g = fightGuard\(\)/);
  assert.equal(guardFragment(once, 'add'), null); assert.equal(guardFragment('void other() {}', 'add'), null);
});

test('a guarded material keeps its own hook and its own program key', () => {
  const a = new ShaderMaterial({ fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' }), b = a.clone(); let called = 0;
  a.onBeforeCompile = () => { called++; };
  assert.equal(guardMaterial(a), true); assert.equal(guardMaterial(a), false); assert.equal(guardMaterial(b), true);
  const shader = { fragmentShader: a.fragmentShader, uniforms: {} }; a.onBeforeCompile(shader);
  assert.equal(called, 1); assert.equal(shader.uniforms.uFightBody, clarity.uFightBody); assert.notEqual(a.customProgramCacheKey(), b.customProgramCacheKey());
});

test('what a pool adds later is guarded too', () => {
  const root = guardEffects(new Group()), pool = new Group(), late = new Mesh(undefined, new MeshBasicMaterial({ transparent: true }));
  root.add(pool); pool.add(late); assert.equal(guardMaterial(late.material), false);
});

for (const [name, aspect] of [['desktop', 16 / 9], ['portrait phone', 390 / 844]]) test(`${name}: the hero is always protected, the target next, and no body outside the slots`, () => {
  const camera = new PerspectiveCamera(53, aspect, .1, 500); camera.position.set(0, 2.4, -5.6); camera.lookAt(0, 1.3, 0); camera.updateMatrixWorld();
  const body = (id, x, z, more = {}) => ({ id, kind: 'mob', alive: true, position: new Vector3(x, 0, z), body: { height: 1.8, radius: .5 }, ...more });
  const hero = { kind: 'player', position: new Vector3(), body: { height: 1.8 } }, foes = [body('far', 0, 9, { strikeUntil: 1e9 }), body('mine', 1, 4), ...Array.from({ length: 9 }, (_, i) => body(`x${i}`, i - 4, 3))];
  const rule = createFightClarity({ camera, combat: { target: 'mine' }, postprocessing: { enabled: true, field: { x: 100, y: 100 } }, actors: { player: hero, forEach: (f) => foes.forEach(f) } });
  rule.update(1);
  assert.equal(clarity.uFightCount.value, SLOTS); assert.equal(clarity.uFightShape.value[0].w, PROTECT.hero.cap); assert.equal(clarity.uFightShape.value[1].z, PROTECT.target.thin); assert.equal(clarity.uFightShape.value[2].z, PROTECT.danger.thin);
  const at = clarity.uFightBody.value[0]; assert.ok(Math.abs(at.x) < .05 && Math.abs(at.y) < .4);
  assert.ok(1 / clarity.uFightShape.value[0].x > (aspect < 1 ? .2 : .08), 'the shield is as wide as the body is on this screen');
  assert.ok(clarity.uFightLens.value.y > 3 && clarity.uFightLens.value.y < 5.6, 'effects are gone before they reach the lens, and whole at the hero');
  rule.dispose(); assert.equal(clarity.uFightCount.value, 0);
});

test('a body behind the lens takes no slot, and the ceiling leaves room for a blaze', () => {
  const camera = new PerspectiveCamera(53, 1, .1, 500); camera.updateMatrixWorld();
  assert.equal(placeBody(0, camera, 0, 0, 10, 2, .5, PROTECT.hero), false); assert.ok(LIGHT_CAP > 1.9, 'the edges of a spectacle still bloom');
});

test('layers are thinner on an upright screen, solids are cut on the spot where the hero stands, and a foe is never behind less than three quarters', () => {
  const source = guardFragment('void main() { gl_FragColor = vec4(1.); }', 'veil');
  assert.match(source, /uFightField\.x < uFightField\.y\) thin \*= \.62/); assert.match(source, /step\(z, b\.z \+ \.15\)/);
  assert.ok(PROTECT.target.thin >= .7 && PROTECT.danger.thin >= .7 && PROTECT.hero.thin > PROTECT.danger.thin);
});

test('a giant near the hero keeps its outline although nobody has targeted it, a distant small beast does not take a slot', () => {
  const camera = new PerspectiveCamera(50, 1.8, .1, 500); camera.position.set(0, 3, 8); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const player = { kind: 'player', position: new Vector3(), body: { height: 1.8 } }, giant = { id: 'g', kind: 'mob', position: new Vector3(3, 0, -9), body: { height: 4 } }, dog = { id: 'd', kind: 'mob', position: new Vector3(-3, 0, -9), body: { height: 1 } };
  const rule = createFightClarity({ camera, actors: { player, forEach: (f) => [player, giant, dog].forEach(f) }, renderer: { getDrawingBufferSize: (v) => v.set(800, 450) }, scene: { children: [] } });
  rule.update(1); assert.equal(clarity.uFightCount.value, 2); assert.equal(clarity.uFightShape.value[1].z, PROTECT.danger.thin); rule.dispose();
});

test('solids may cross in front of a colossus, whose outline fills the view, targeted or not', () => {
  const camera = new PerspectiveCamera(50, 1.8, .1, 500); camera.position.set(0, 3, 8); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const player = { position: new Vector3() }, herald = { id: 'h', kind: 'mob', position: new Vector3(0, 0, -9), body: { height: 6.5 } }, rule = createFightClarity({ camera, combat: { target: 'h' }, actors: { player, forEach: (f) => f(herald) } });
  rule.update(1); assert.equal(clarity.uFightShape.value[1].z, PROTECT.titan.thin); assert.ok(PROTECT.titan.thin < .61, 'under what the shader asks before it cuts a solid'); rule.dispose();
});

test('a broadside hound receives a full clearing before it is in melee range', () => {
  const camera = new PerspectiveCamera(50, 1.8, .1, 500);
  camera.position.set(0, 3, 8); camera.lookAt(0, 1, 0);
  const player = { position: new Vector3() };
  const hound = { id: 'dog', kind: 'mob', creature: { archetype: 'hound' }, body: { height: 1 }, position: new Vector3(0, 0, -9) };
  const rule = createFightClarity({ camera, actors: { player, forEach: f => f(hound) } });
  rule.update(1);
  assert.equal(clarity.uFightCount.value, 2);
  assert.ok(clarity.uFightBody.value[1].w >= 1);
  assert.equal(clarity.uFightShape.value[1].z, PROTECT.hound.thin);
  hound.alive = false;
  rule.update(.02);
  assert.equal(clarity.uFightCount.value, 1);
  rule.dispose();
});
