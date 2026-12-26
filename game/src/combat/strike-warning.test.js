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
