import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { initStoryScenery } from './storyScenery.js';

test('story scenery streams terrain-seated landmarks with shared meshes and releases them on reconnect', () => {
  let welcome, tick;
  const ctx = {
    scene: new Scene(), actors: { player: { position: { x: 0, z: 0 } } },
    world: { heightAt: (x, z) => x * .02 - z * .1 },
    bus: { on: (_, fn) => { welcome = fn; return () => { welcome = null; }; } },
    addUpdate: fn => { tick = fn; return () => { tick = null; }; },
  };
  const scenery = initStoryScenery(ctx);
  welcome({ world: { storySites: [
    { kind: 'ambush', x: 1, z: 2 }, { kind: 'breach', x: 40, z: 3 },
    { kind: 'breach', x: 900, z: 800 }, { kind: 'breach', x: NaN, z: 0 },
  ] } });
  tick(.016);
  assert.equal(ctx.scene.children.length, 2);
  for (const group of ctx.scene.children) {
    assert.ok(group.children.length <= 3);
    for (const mesh of group.children) {
      const vertex = mesh.geometry.attributes.position;
      assert.ok(vertex.count > 20 && Array.from(vertex.array).every(Number.isFinite));
      assert.equal(mesh.position.y, ctx.world.heightAt(group.position.x + mesh.position.x, group.position.z + mesh.position.z));
    }
  }
  const vault = ctx.scene.children[1];
  assert.equal(vault.children[0].geometry, vault.children[1].geometry);
  ctx.actors.player.position = { x: 900, z: 800 };
  tick(.016);
  assert.equal(vault.visible, false);
  assert.equal(ctx.scene.children[2].children[0].geometry, vault.children[0].geometry);
  let disposals = 0;
  vault.children[0].geometry.addEventListener('dispose', () => disposals++);
  welcome({ world: {} });
  assert.equal(ctx.scene.children.length, 0);
  scenery.dispose();
  assert.equal(disposals, 1);
  assert.equal(welcome, null);
  assert.equal(tick, null);
});
