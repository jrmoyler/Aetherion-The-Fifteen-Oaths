import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createStrikeWarnings } from './strike-warning.js';

test('a warning follows the locked sector and terrain until impact', () => {
  const scene = new Scene();
  const height = (x, z) => x * 0.1 + z * 0.05;
  const warnings = createStrikeWarnings({ scene }, height);
  const event = { src: 'hound', dir: { x: 1, z: 0 }, castTime: 0.8,
    strike: { x: 20, z: 13, reach: 3, halfAngle: Math.PI / 3 } };
  warnings.show(event);
  const mesh = scene.getObjectByName('claw-windup');
  assert.ok(mesh);
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    assert.ok(Math.abs(p.getY(i) - height(x, z) - 0.1) < 0.0001);
    const distance = Math.hypot(x - 20, z - 13);
    assert.ok(distance <= 3.00001 && x - 20 >= 0.5 * distance - 0.00001);
  }
  warnings.update(0.4);
  assert.ok(mesh.material.opacity > 0.55);
  warnings.show(event);
  assert.equal(scene.children.length, 1);
  assert.equal(mesh.parent, null);
  warnings.update(0.8);
  assert.equal(scene.children.length, 0);
});

// creature-client
test('a move picks its own ground shape and is timed by wind', async () => {
  const { inDanger } = await import('./strike-warning.js');
  const scene = new Scene(), handlers = {};
  const hound = { kind: 'mob', creature: { archetype: 'boar' }, position: { x: 0, y: 0, z: 0 }, root: { rotation: { y: 0 } } };
  const ctx = { scene, bus: { on: (name, fn) => { handlers[name] = fn; return () => {}; } }, actors: { get: () => hound, player: { id: 'me', alive: true, position: { x: 0, z: 3 } } }, palette: { telegraph: 0xffe433 } };
  const warnings = createStrikeWarnings(ctx, () => 0);
  await new Promise((r) => setTimeout(r, 30)); // the move table loads lazily
  handlers['net:ev']({ e: { type: 'cast', src: 'boar', move: 'charge', wind: 1, dir: { x: 0, z: 1 }, len: 8, width: 2 } });
  const line = scene.getObjectByName('line-windup'); assert.ok(line, 'a charge draws a lane');
  const p = line.geometry.attributes.position; for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getX(i)) <= 1.0001 && p.getZ(i) >= -1e-6 && p.getZ(i) <= 8.0001);
  const c = line.geometry.attributes.color; assert.ok(c.getX(2) > .99 && c.getY(2) > .8 && c.getZ(2) < .3, 'painted in the palette colour');
  assert.ok(warnings.update(.5), 'the player in the lane is warned'); warnings.update(.6); assert.equal(scene.children.length, 0, 'gone at wind');
  for (const [move, name] of [['breath', 'claw-windup'], ['nova', 'area-windup'], ['dive', 'dive-windup'], ['bolt', 'line-windup']]) {
    handlers['net:ev']({ type: 'cast', src: move, move, wind: .9, dir: { x: 0, z: 1 }, aim: { x: 0, y: 0, z: 4 }, radius: 5 });
    assert.ok(scene.getObjectByName(name), `${move} draws ${name}`); warnings.clear(move);
  }
  handlers['net:ev']({ type: 'cast', src: 'x', move: 'roar', wind: 1 }); assert.equal(scene.children.length, 0, 'a roar draws nothing');
  handlers['net:ev']({ type: 'cast', src: 'far', target: 'someone-else', castTime: .8, dir: { x: 1, z: 0 }, strike: { x: 2, z: 2, reach: 3, halfAngle: 1 } });
  assert.ok(scene.getObjectByName('claw-windup'), "another player's peril is drawn");
  assert.ok(inDanger({ line: true, x: 0, z: 0, heading: 0, reach: 8, width: 2 }, { x: .5, z: 4 }) && !inDanger({ line: true, x: 0, z: 0, heading: 0, reach: 8, width: 2 }, { x: 3, z: 4 }));
  warnings.dispose();
});

test("a scripted boss's marks are painted from the simulation's own geometry", () => {
  const scene = new Scene(), handlers = {}, player = { id: 'me', alive: true, position: { x: 0, y: 0, z: 0 } };
  const ctx = { scene, bus: { on: (name, fn) => { handlers[name] = fn; return () => {}; } }, actors: { get: () => null, player } };
  const warnings = createStrikeWarnings(ctx, () => 0), send = (e) => handlers['net:ev']({ type: 'cast', src: 'boss', telegraph: true, dir: { x: 0, z: 1 }, wind: 1, ...e });
  const radii = (mesh) => { const p = mesh.geometry.attributes.position, out = []; for (let i = 0; i < p.count; i++) out.push(Math.hypot(p.getX(i), p.getZ(i))); return out; };

  // A ring keeps its eye clear, in paint and in the danger meter.
  send({ move: 'collapse', as: 'nova', shape: 'ring', aim: { x: 0, y: 0, z: 0 }, radius: 12, inner: 5 });
  const ring = scene.getObjectByName('area-windup');
  assert.ok(Math.min(...radii(ring)) >= 4.99 && Math.min(...radii(ring.children[0])) >= 4.99);
  assert.equal(warnings.update(.1), null, 'the eye is safe');
  player.position.x = 8; assert.ok(warnings.update(.1), 'the band is not'); player.position.x = 0;

  // Several instances of one move stand together; the simulation clearing the creature clears them all.
  for (let i = 0; i < 3; i++) send({ move: 'canon', as: 'slam', shape: 'ring', aim: { x: i * 20, y: 0, z: 30 }, radius: 4, i, n: 3 });
  assert.equal(scene.children.length, 4); warnings.clear('boss'); assert.equal(scene.children.length, 0);

  // A lane starts at its aim and is as long and wide as it says; a cone's angle is its half angle.
  send({ move: 'x', as: 'charge', shape: 'line', aim: { x: 0, y: 0, z: 2 }, length: 10, radius: 10, width: 3 });
  let p = scene.getObjectByName('line-windup').geometry.attributes.position;
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getX(i)) <= 1.5001 && p.getZ(i) >= .499 && p.getZ(i) <= 13.501, 'the simulated lane has round ends');
  send({ move: 'y', as: 'breath', shape: 'cone', aim: { x: 0, y: 0, z: 0 }, radius: 9, angle: .5 });
  p = scene.getObjectByName('claw-windup').geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)); if (d > .01) assert.ok(p.getZ(i) / d >= Math.cos(.5) - 1e-4); }
  warnings.clear('boss');

  // A following mark walks with its target and keeps its clock.
  warnings.show({ type: 'cast', src: 'boss', telegraph: true, shape: 'zone', move: 'z', aim: { x: 0, y: 0, z: 0 }, dir: { x: 0, z: 1 }, radius: 3, wind: 2, castTime: 2, follow: 'me' });
  player.position.x = 6; warnings.update(.5);
  p = scene.getObjectByName('area-windup').geometry.attributes.position;
  assert.ok(Math.abs(p.getX(0) - 6) < .01, 'it followed'); warnings.update(1.4); assert.equal(scene.children.length, 1); warnings.update(.2); assert.equal(scene.children.length, 0, 'and lands on time');
  warnings.dispose();
});

test('nothing the simulation hits is left unpainted, and the paint is never far wider than the blow', async () => {
  const { simShape, inDanger } = await import('./strike-warning.js');
  await import('../../../shared/sim/index.js');   // the simulation's modules load from its entry
  const { teleOf, teleHits } = await import('../../../shared/sim/moves.js');
  const at = { aim: { x: 40, y: 0, z: -25 }, dir: { x: .6, z: .8 }, telegraph: true, wind: 1 };
  const casts = [{ shape: 'zone', radius: 4 }, { shape: 'ring', radius: 9, inner: 4 }, { shape: 'cone', radius: 8, angle: .6 }, { shape: 'cone', radius: 6, angle: 1.9 }, { shape: 'line', radius: 14, length: 14, width: 3 }];
  for (const cast of casts) {
    const e = { ...at, ...cast }, w = simShape(e), t = teleOf(e); let hits = 0;
    for (let x = 20; x <= 60; x += .37) for (let z = -45; z <= -5; z += .37) {
      const hit = teleHits(t, x, z, .25);
      if (hit) { hits++; assert.ok(inDanger(w, { x, z }), `${cast.shape}: hit but unmarked at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
      else if (inDanger(w, { x, z })) assert.ok(teleHits(t, x, z, 1.6) || cast.inner && Math.hypot(x - 40, z + 25) > cast.inner - .5, `${cast.shape}: marked far outside at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    assert.ok(hits > 50, cast.shape);
  }
});

test('every scripted boss move has a performance, and every boss object has a build', async () => {
  const [{ BOSS_SCRIPTS }, { MOVES }, { PROP_IDS, buildProp }, { CREATURES }] = await Promise.all([import('../../../shared/sim/index.js').then(() => import('../../../shared/sim/bosses.js')), import('../three/creature/strike.js'), import('../three/creature/props.js'), import('../../../shared/creatures.js')]);
  const bosses = CREATURES.filter((c) => c.role === 'boss');
  assert.ok(bosses.length === 15 && bosses.every((c) => BOSS_SCRIPTS[c.id]), 'all fifteen are scripted');
  const props = new Set();
  JSON.stringify(BOSS_SCRIPTS, (key, value) => { if (value && typeof value === 'object') { if (value.as) assert.ok(MOVES[value.as], `${value.id}: ${value.as}`); if (value.prop) props.add(value.prop); } return typeof value === 'function' ? undefined : value; });
  assert.ok(props.size >= 5); for (const kind of props) assert.ok(PROP_IDS.includes(kind), kind);
  for (const kind of PROP_IDS) { const p = buildProp(kind, '#ffffff'); p.solid.geometry.computeBoundingBox(); const b = p.solid.geometry.boundingBox; assert.ok(b.min.y > -.6 && b.max.y > .5 && b.max.y < 3.2 && Number.isFinite(b.max.x), kind); p.dispose(); }
});

test('strike-warning ShaderMaterials preserve opacity/color/reducedMotion contracts and clamp <= 2.0', () => {
  const scene = new Scene(), orbit = { reducedMotion: false }, handlers = {};
  const ctx = {
    scene,
    palette: { telegraph: 0x33ccff },
    actors: { orbit },
    bus: { on: (name, fn) => { handlers[name] = fn; return () => {}; } },
  };
  const warnings = createStrikeWarnings(ctx, () => 0);
  warnings.show({
    type: 'cast', src: 'boss', telegraph: true, shape: 'ring', move: 'nova',
    aim: { x: 0, y: 0, z: 0 }, dir: { x: 0, z: 1 }, radius: 10, inner: 4, wind: 1, castTime: 1,
  });
  const mesh = scene.getObjectByName('area-windup');
  const fill = mesh.children[0];
  assert.ok(mesh.material.isShaderMaterial && fill.material.isShaderMaterial, 'uses custom ShaderMaterials');
  assert.equal(mesh.material.uniforms.uInner.value, 1, 'ring move enables inner-eye safe-zone rim');
  assert.equal(fill.material.uniforms.uInner.value, 1);
  // Opacity proxy stays synced with uOpacity uniform
  mesh.material.opacity = 0.77;
  assert.equal(mesh.material.opacity, 0.77);
  assert.equal(mesh.material.uniforms.uOpacity.value, 0.77);
  // Palette colour applied to both vertex color attribute and shader uColor uniform
  assert.ok(mesh.material.uniforms.uColor.value.b > 0.99 && mesh.material.uniforms.uColor.value.r < 0.3);
  ctx.palette.telegraph = 0xffe433;
  handlers['palette:changed']?.();
  assert.ok(mesh.material.uniforms.uColor.value.r > 0.99 && mesh.material.uniforms.uColor.value.g > 0.8 && mesh.material.uniforms.uColor.value.b < 0.3);
  // Final-18% urgent pulse & reducedMotion uMotion contract
  warnings.update(0.9);
  assert.ok(mesh.material.uniforms.uUrgent.value > 0 && fill.material.uniforms.uUrgent.value > 0);
  assert.equal(mesh.material.uniforms.uMotion.value, 1);
  orbit.reducedMotion = true;
  warnings.update(0.02);
  assert.equal(mesh.material.uniforms.uMotion.value, 0);
  assert.equal(fill.material.uniforms.uMotion.value, 0);
  // Both fragment shaders clamp <= 2.0 and keep smoothstep(a < b)
  for (const [label, mat] of [['perim', mesh.material], ['fill', fill.material]]) {
    assert.match(mat.fragmentShader, /vec3\(2\.0\)/, `${label} clamps <= 2.0`);
    const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g;
    let m, count = 0;
    while ((m = re.exec(mat.fragmentShader))) {
      count++;
      assert.ok(parseFloat(m[1]) < parseFloat(m[2]), `${label}: smoothstep(${m[1]}, ${m[2]}) must have a < b`);
    }
    assert.ok(count > 0, `${label}: expected smoothstep calls`);
  }
  warnings.dispose();
});

