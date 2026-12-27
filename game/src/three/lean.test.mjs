import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLean } from './lean.js';
import { ready, reduce } from './leanMesh.js';

await ready;
const settle = () => new Promise((done) => setTimeout(done, 5));
const ball = () => new THREE.SphereGeometry(4, 96, 64);
const drawn = (mesh) => { let n = 0; mesh.traverseVisible((o) => { if (o.isMesh && o.layers.mask) n += Math.min(o.geometry.drawRange.count, o.geometry.index.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return n; };

test('levels only drop triangles, reuse the vertices and stay close to the surface', () => {
  const g = ball(), [part] = reduce({ position: g.attributes.position.array.slice(), normal: g.attributes.normal.array.slice(), index: Uint32Array.from(g.index.array), errors: [.02, .1, .4] });
  assert.ok(part.levels.length >= 3); assert.equal(part.errors.length, part.levels.length);
  for (let i = 1; i < part.levels.length; i++) assert.ok(part.levels[i].length < part.levels[i - 1].length);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), at = g.attributes.position, up = g.attributes.normal;
  part.levels.forEach((level, l) => { for (let i = 0; i < level.length; i += 3) {
    p.fromBufferAttribute(at, level[i]); a.fromBufferAttribute(at, level[i + 1]).sub(p); b.fromBufferAttribute(at, level[i + 2]).sub(p); a.cross(b); if (a.lengthSq() < 1e-9) continue;
    n.fromBufferAttribute(up, level[i]); assert.ok(a.normalize().dot(n) > .3, `level ${l} turns a facet away from its normal`);
  } });
});

test('a row of parts is drawn richly at hand, sparsely afar, and in full again on return', async () => {
  const lean = createLean({ name: 'medium' }, { reduce }), g = ball(), mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(), 40), m = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) mesh.setMatrixAt(i, m.makeTranslation(i * 25, 0, 0));
  const all = g.index.count / 3 * 40, release = lean.add([mesh]); await settle(); lean.update({ x: 0, y: 2, z: 10 });
  const seen = () => { let n = 0; mesh.traverseVisible((o) => { if (o.isInstancedMesh) n += o.count; }); return n; };
  const near = drawn(mesh); assert.ok(near < all * .6 && near > g.index.count / 3 * .9, `${near} of ${all}`); assert.equal(seen(), 40);
  assert.ok(new THREE.Vector3().setFromMatrixPosition((mesh.getMatrixAt(0, m), m)).x < 1, 'the nearest stands first');
  lean.update({ x: 0, y: 2, z: 900 }); assert.ok(drawn(mesh) < near * .5, `${drawn(mesh)} of ${near} at 900 m, ranges ${mesh.children.length} pools`);
  lean.update({ x: 0, y: 2, z: 90000 }); assert.equal(seen(), 0, 'specks are left out');
  lean.update({ x: 0, y: 2, z: 10 }); assert.equal(drawn(mesh), near); assert.equal(mesh.visible, true); release(); lean.dispose();
});

test('shadow maps get a coarser level and the draw afterwards is untouched', async () => {
  const lean = createLean({ name: 'medium' }, { reduce }), mesh = new THREE.InstancedMesh(ball(), new THREE.MeshStandardMaterial(), 30), m = new THREE.Matrix4();
  for (let i = 0; i < 30; i++) mesh.setMatrixAt(i, m.makeTranslation(i * 30, 0, 0)); mesh.castShadow = true;
  lean.add([mesh]); await settle(); lean.update({ x: 0, y: 2, z: 10 });
  const count = mesh.count, range = mesh.geometry.drawRange.count; mesh.onBeforeShadow(null, null, null, { right: 23 });
  assert.ok(mesh.count <= count && mesh.geometry.drawRange.count <= range && mesh.count >= 1); mesh.onAfterShadow(); assert.equal(mesh.count, count); assert.equal(mesh.geometry.drawRange.count, range); lean.dispose();
});

test('cloth and transparent parts keep every vertex, and a merged cliff is parted without losing a facet', async () => {
  const lean = createLean({ name: 'medium' }, { reduce }), cloth = new THREE.Mesh(ball(), new THREE.MeshStandardMaterial()); cloth.name = 'banner cloth';
  const a = ball(), b = ball().translate(600, 0, 0), position = new Float32Array([...a.attributes.position.array, ...b.attributes.position.array]), normal = new Float32Array([...a.attributes.normal.array, ...b.attributes.normal.array]), n = a.attributes.position.count;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + n)]);
  const cliff = new THREE.Mesh(g, new THREE.MeshStandardMaterial()); cliff.name = 'cliff';
  lean.add([cloth, cliff]); await settle(); lean.update({ x: 0, y: 0, z: 5 });
  assert.equal(cloth.geometry.drawRange.count, Infinity); assert.equal(cliff.children.length, 2);
  const [near, far] = [...cliff.children].sort((p, q) => p.geometry.boundingSphere.center.x - q.geometry.boundingSphere.center.x);
  assert.equal(near.geometry.drawRange.count, a.index.count); assert.ok(far.geometry.drawRange.count < a.index.count); lean.dispose();
});

test('an owner who disposes its meshes after the release frees every geometry, the one it brought and the levels made of it', async () => {
  const lean = createLean({ name: 'medium' }, { reduce }), solid = new THREE.Mesh(ball(), new THREE.MeshStandardMaterial()), row = new THREE.InstancedMesh(ball(), new THREE.MeshStandardMaterial(), 40), held = new Set(), m = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) row.setMatrixAt(i, m.makeTranslation(i * 25, 0, 0));
  const hold = (g) => { if (held.has(g)) return; held.add(g); g.addEventListener('dispose', () => held.delete(g)); }, watch = () => { for (const mesh of [solid, row]) mesh.traverse((o) => { if (o.geometry) hold(o.geometry); }); };
  watch(); const release = lean.add([solid, row]); await settle(); lean.update({ x: 0, y: 2, z: 10 }); watch(); assert.ok(held.size > 2, 'levels are in use');
  release(); for (const mesh of [solid, row]) mesh.geometry.dispose(); assert.equal(held.size, 0); lean.dispose();
});
