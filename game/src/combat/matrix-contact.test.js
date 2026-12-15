import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { MATRIX_ROWS } from '../../../shared/matrix.generated.js';
import { createContacts } from './matrix-contact.js';

test('69 reactions and 46 mutations draw independently, including both Absolution effects', () => {
  const scene = new Scene(), orbit = {};
  const layer = createContacts({scene, actors:{orbit}, quality:{name:'low'}});
  const ids = MATRIX_ROWS.flatMap(([school,,,,c,m])=>[...c,...m].map(([key])=>school+'/'+key));
  assert.equal(new Set(ids).size,115);
  for (const id of ids) {
    layer.emit({catalyst:id},1,2,3);
    layer.update(.04);
    const [mesh] = scene.children;
    assert.equal(mesh.count,12,id);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    layer.update(1);
    assert.equal(mesh.visible,false);
  }
  const dual = {catalyst:'holy/poison',mutation:'holy/reactive'};
  layer.emit(dual,0,0,0); layer.update(.1);
  assert.equal(scene.children[0].count,20);
  orbit.reducedMotion = true;
  for (let i=0;i<100;i++) layer.emit(dual,1,1,1);
  layer.update(.1);
  assert.equal(scene.children[0].count,48);
  layer.dispose();
  assert.equal(scene.children.length,0);
});
