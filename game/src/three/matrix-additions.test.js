import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { ABILITY_BY_ID } from '../../../shared/abilities.js';
import { createMatrixAdditions } from './matrix-additions.js';

test('all Matrix additions emit a finite terrain seal or volley and clean up', () => {
  const scene = new Scene();
  const caster = { position:new Vector3(4, 1, 2) };
  const target = new Vector3(6, 1.5, 2);
  const shots = [];
  const layer = createMatrixAdditions({ scene, world:{ heightAt:x => x/4 } }, {
    projectile(key, opts) { shots.push(opts); },
    impact() {},
  });
  let count = 0;
  for (const ab of Object.values(ABILITY_BY_ID)) {
    const handle = layer.cast(ab, { caster, target, targetActor:{ position:target }, castTime:.25 });
    if (!ab.family) { assert.equal(handle, null); continue; }
    count++;
    assert.equal(handle.sourceId, ab.id);
    assert.equal(scene.children.length, 0);
    shots.length = 0;
    let seen = false;
    for (let tick = 0; tick < 100; tick++) {
      layer.update(.1);
      if (scene.children.length && !seen) {
        const mesh = scene.children[0];
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
        assert.ok(mesh.geometry.attributes.facet.array.every(Number.isFinite));
        seen = true;
      }
    }
    if (['line','projectile'].includes(ab.shape)) {
      assert.equal(shots.length, ab.repeat);
      assert.ok(shots[0].speed > 0);
      if (ab.shape === 'line') {
        assert.equal(shots[0].targetActor, null);
        assert.equal(shots[0].target.x, 4 + ab.range);
      }
    } else assert.ok(seen, ab.id);
    assert.ok(handle.done);
    assert.equal(scene.children.length, 0);
    assert.equal(layer.activeCount, 0);
  }
  assert.equal(count, 184);
  layer.dispose();
});

test('a bolt leaves its mark where it came down, a line along its way, the clock in its well', () => {
  for (const [id, name] of [['foundry/orchard-kiln', 4], ['foundry/cinder-tack', 0], ['foundry/sunken-clock', 4]]) {
    const scene = new Scene(), ab = ABILITY_BY_ID[id];
    const layer = createMatrixAdditions({ scene, world:{ heightAt:() => 0 } }, { projectile:() => ({ landed:new Vector3(4, 0, 0) }), impact() {} });
    layer.cast(ab, { caster:{ position:new Vector3() }, target:new Vector3(4, 0, 0) });
    layer.update(.1); layer.update(.1);
    assert.equal(scene.children[0]?.name, 'Matrix:' + id); assert.equal(scene.children[0].position.x, name);
    layer.stopAll(); assert.equal(scene.children.length, 0);
  }
});

test('a moving Foundry cast pins the volley and ground mark to the release location', () => {
  const scene = new Scene(), caster = { position: new Vector3(12, 3, 4) };
  const ab = { ...ABILITY_BY_ID['foundry/cinder-tack'], repeat: 2, interval: .2 };
  const shots = [];
  const layer = createMatrixAdditions({ scene }, {
    projectile(_, opts) { shots.push(opts); return { landed:opts.target }; },
  });
  layer.cast(ab, { caster, dir:{x:0, z:1}, castTime:.25 });
  caster.position.x += 2;
  layer.update(.25);
  caster.position.x += 3;
  layer.update(.22);
  assert.equal(shots.length, 2);
  assert.equal(shots[0].target.x, 14);
  assert.equal(shots[1].pos.x, 14);
  assert.equal(shots[1].caster, null);
  assert.equal(scene.getObjectByName('Matrix:' + ab.id).position.x, 14);
  layer.dispose();
});
