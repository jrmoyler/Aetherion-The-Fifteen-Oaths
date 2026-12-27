import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three';
import { bake } from './landmarkBake.js';

test('blocks of one stone become one draw in the same place, and what moves stays loose', () => {
  const root = new Group(), stone = new MeshStandardMaterial({ vertexColors: true }), flag = new MeshStandardMaterial(), own = [];
  root.position.set(400, 7, -90); root.rotation.y = .7; flag.onBeforeCompile = () => {};
  for (let i = 0; i < 9; i++) { const m = new Mesh(new BoxGeometry(2, 3 + i, 2), stone); m.position.set(i * 4, i, 0); m.rotation.y = i; m.castShadow = i === 3; root.add(m); }
  for (let i = 0; i < 4; i++) { const m = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0x6b4a30, roughness: .9 })); m.position.set(0, 20 + i * 2, 0); root.add(m); }
  for (let i = 0; i < 2; i++) root.add(new Mesh(new PlaneGeometry(3, 2), flag));
  const before = new Box3().setFromObject(root, true), triangles = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh) n += m.geometry.index.count / 3; }); return n; }, had = triangles(root);
  assert.equal(bake(root, own), 8 + 3);
  assert.equal(root.children.length, 4); assert.equal(own.length, 2); assert.equal(triangles(root), had);
  const after = new Box3().setFromObject(root, true); assert.ok(before.min.distanceTo(after.min) < 1e-3 && before.max.distanceTo(after.max) < 1e-3);
  assert.ok(root.children.some((m) => m.castShadow && m.material === stone));
  assert.equal(bake(root, own), 0, 'nothing left to merge'); assert.ok(new Vector3().copy(root.position).x === 400);
});
