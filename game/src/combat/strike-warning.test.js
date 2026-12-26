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
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getX(i)) <= 1.5001 && p.getZ(i) >= 1.999 && p.getZ(i) <= 12.001);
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
