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
