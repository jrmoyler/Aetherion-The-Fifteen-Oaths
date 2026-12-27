import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { shadowBatch } from './shadowBatch.js';

test('rigid shadows retain transformed instances and leave moving parts independent', () => {
  const parent = new Group(), geo = new BoxGeometry(), mat = new MeshBasicMaterial();
  const pair = new InstancedMesh(geo, mat, 2), wheel = new InstancedMesh(geo, mat, 1);
  pair.setMatrixAt(0, new Matrix4().makeTranslation(-6, 0, 0));
  pair.setMatrixAt(1, new Matrix4().makeTranslation(4, 0, 0));
  pair.position.x = 1;
  wheel.instanceMatrix.setUsage(DynamicDrawUsage);
  const cloth = new Mesh(geo, mat);
  cloth.name = 'cloth.banner';
  const items = [new Mesh(geo, mat), new Mesh(geo, mat), pair, wheel, cloth];
  parent.add(...items);
  items.forEach(m => m.castShadow = true);
  const { batch, dispose } = shadowBatch(parent, items);
  assert.deepEqual(items.map(m => m.castShadow), [false, false, false, true, true]);
  const g = batch.geometry;
  g.computeBoundingBox();
  assert.deepEqual([g.boundingBox.min.x, g.boundingBox.max.x], [-5.5, 5.5]);
  assert.equal(g.drawRange.count, 0);
  for (let i = 0; i < 2; i++) {
    batch.onBeforeShadow();
    assert.equal(g.drawRange.count, 4 * geo.index.count);
    batch.onAfterShadow();
    assert.equal(g.drawRange.count, 0);
  }
  dispose();
  assert.deepEqual(parent.children, items);
  assert.ok(items.every(m => m.castShadow));
});
