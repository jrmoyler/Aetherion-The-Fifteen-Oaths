import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createSim } from '../../../shared/sim/index.js';
import { initStoryScenery } from './storyScenery.js';

function setup() {
  const sim = createSim({ campaign: true, seed: 15015, campsPerRegion: 0 });
  const welcome = sim.addPlayer('witness', { oath: 'oath-09', cls: 'ninja', name: 'Page' });
  let connect, tick;
  const scene = new Scene();
  const ctx = {
    scene, actors: { player: { position: welcome.you }, orbit: { reducedMotion: false } },
    world: { heightAt: () => 0, groundAt: (x, z, y) => y },
    ui: { state: { quests: new Map(welcome.you.quests.map(q => [q.id, q])) } },
    bus: { on: (_, fn) => { connect = fn; return () => {}; } },
    addUpdate: fn => { tick = fn; return () => {}; },
  };
  const scenery = initStoryScenery(ctx);
  connect(welcome);
  return { ctx, scene, scenery, tick, welcome };
}

test('the archive streams at all fifteen campaign contacts with bounded and disposable geometry', () => {
  const { ctx, scene, scenery, tick, welcome } = setup();
  assert.ok(scene.getObjectByName('Portable archive · oath-09'), 'staged before cinematic');
  let disposed = 0;
  for (const court of welcome.world.sanctuaries) {
    const witness = court.npcs.find(n => n.role === 'chronicler');
    ctx.actors.player.position = witness;
    tick(.1);
    const archive = scene.getObjectByName('Portable archive · ' + court.oathId);
    assert.equal(archive.children.length, 2);
    for (const wing of archive.children) {
      assert.equal(wing.position.y, witness.y);
      const g = wing.geometry;
      g.computeBoundingBox();
      assert.ok(g.boundingSphere.radius < 5, court.oathId);
      assert.ok(g.boundingBox.max.y > 4.5 && g.boundingBox.max.y < 6);
      assert.ok(g.attributes.position.count < 32000);   // one archive stands within sight at a time
      assert.equal(g.groups.length, g.userData.stuffs.length);
      assert.ok(g.attributes.color.array.every(Number.isFinite));
      g.addEventListener('dispose', () => disposed++);
    }
  }
  scenery.dispose();
  assert.equal(disposed, 30);
  assert.equal(scene.children.length, 0);
});

test('the home fracture collapses after the guardian, with a reduced motion cut', () => {
  for (const reducedMotion of [false, true]) {
    const { ctx, scene, scenery, tick, welcome } = setup();
    const [cx, cz] = welcome.world.sanctuaries.find(s => s.oathId === 'oath-09').center;
    ctx.actors.player.position = welcome.world.storySites.find(s => s.kind === 'breach' && Math.hypot(s.x-cx, s.z-cz) < 300);
    ctx.actors.orbit.reducedMotion = reducedMotion;
    const quest = welcome.you.quests[0];
    quest.storyStep = 3;
    tick(.1);
    const seam = scene.getObjectByName('Fracture Breach vault').children[2];
    assert.ok(seam.visible);
    quest.storyStep = 4;
    tick(.1);
    assert.equal(seam.visible, !reducedMotion);
    if (!reducedMotion) assert.ok(seam.scale.x > 0 && seam.scale.x < 1);
    for (let i = 0; i < 15; i++) tick(.1);
    assert.equal(seam.visible, false);
    scenery.dispose();
  }
});
