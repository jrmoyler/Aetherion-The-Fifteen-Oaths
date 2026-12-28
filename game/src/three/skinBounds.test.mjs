import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, CylinderGeometry, Float32BufferAttribute, Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3 } from 'three';
import { boundSkin } from './skinBounds.js';
test('the quick bounds of a skinned figure hold every vertex of it, also in another pose, and are worked out once', () => {
  const g = new CylinderGeometry(.3, .3, 1.8, 24, 60), n = g.attributes.position.count, index = [], weight = [];
  for (let i = 0; i < n; i++) { index.push(g.attributes.position.getY(i) > 0 ? 1 : 0, 0, 0, 0); weight.push(1, 0, 0, 0); }
  g.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
  const make = (bend) => { const root = new Bone(), top = new Bone(); root.add(top); const m = new SkinnedMesh(g); m.add(root); m.updateMatrixWorld(true); m.bind(new Skeleton([root, top])); top.rotation.z = bend; m.updateMatrixWorld(true); m.skeleton.update(); return m; };
  const a = make(0), sphere = boundSkin(a), at = new Vector3(); let reads = 0;
  const b = make(.7), own = b.getVertexPosition; b.getVertexPosition = function (...x) { reads++; return own.apply(this, x); };
  assert.ok(boundSkin(b).equals(sphere) && reads === 0); assert.ok(sphere instanceof Sphere && sphere.radius < 1.5);
  for (const m of [a, b]) for (let i = 0; i < n; i++) assert.ok(sphere.containsPoint(own.call(m, i, at)));
});
