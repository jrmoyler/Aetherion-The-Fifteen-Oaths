import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Scene, PerspectiveCamera, Vector3 } from 'three';
import { OrbitCamera } from './camera.js';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, context);
} });
const { buildSanctuaries } = await import('./worldArchitecture.js');
const { CollisionWorld } = await import('../core/collision.js');
const { PlayerController } = await import('../actors/controller.js');
const { Actor } = await import('./actor.js');
const terrain = await import('@shared/terrain.js');

function session(world = { heightAt: () => 0 }, collision) {
  return {
    world, collision, scene: new Scene(), camera: new PerspectiveCamera(60, 2),
    quality: { name: 'low' }, input: { gameplayEnabled: true, state: {}, consume: () => false },
  };
}

function runner(ctx, { x = 0, y = 0, z = 0, ry = 0 } = {}, oath = 'oath-01') {
  const actor = new Actor(ctx.scene, { id: 'S', k: 'p', oath, cls: 'ninja' }, { isSelf: true });
  const orbit = new OrbitCamera(ctx);
  const controller = actor.controller = new PlayerController(ctx, actor, () => orbit.yaw);
  controller.teleport(x, y, z, ry);
  orbit.follow(actor);
  return {
    orbit, actor, controller,
    step(dt) { controller.update(dt); orbit.update(dt); },
    close() { orbit.dispose(); ctx.scene.remove(actor.root); },
  };
}

test('holding diagonal sprint follows a straight line at different frame rates', () => {
  for (const hz of [20, 60, 120]) {
    const ctx = session();
    const { orbit, actor, step, close } = runner(ctx);
    ctx.input.state = { moveX: Math.SQRT1_2, moveY: Math.SQRT1_2, sprint: true };
    for (let frame = 0; frame < hz * 10; frame++) step(1 / hz);
    assert.ok(actor.position.z > 60 && Math.abs(actor.position.x + actor.position.z) < .01);
    assert.equal(orbit.yaw, 0);
    close();
  }
});

test('pressing against a wall releases the sprint lens and a teleport resets travel', () => {
  const collision = new CollisionWorld();
  collision.groundAt = () => 0;
  collision.addBox(0, 10, 2, .1, 0, -2, 8);
  const ctx = session(undefined, collision);
  const { actor, controller, step, close } = runner(ctx);
  ctx.input.state = { moveY: 1, sprint: true };
  for (let i = 0; i < 40; i++) step(1 / 60);
  assert.ok(actor.sprinting);
  for (let i = 0; i < 60; i++) step(1 / 60);
  assert.equal(actor.sprinting, false);
  ctx.input.state.moveY = -1;
  for (let i = 0; i < 40; i++) step(1 / 60);
  assert.ok(actor.sprinting);
  controller.teleport(30, 0, 30);
  assert.equal(controller.groundSpeed, 0);
  assert.equal(actor.sprinting, false);
  close();
});

test('a sprint and reversal through every sanctuary keep the camera clear and facing ahead', () => {
  const collision = new CollisionWorld();
  const ctx = session(terrain, collision);
  const { sanctuaries } = buildSanctuaries(ctx, { stream: true });
  assert.equal(sanctuaries.length, 15);
  const direction = new Vector3();
  let retreats = 0;
  // Simulate 10 approaches per city, with live controller, terrain, collision
  // and camera. This checks geometry and orientation, not rendered pixels.
  for (const city of sanctuaries) for (let i = 0; i < 10; i++) {
    const spawn = { ...city.spawn, ry: city.spawn.ry + i * Math.PI / 5 };
    const { actor, orbit, step, close } = runner(ctx, spawn, city.oathId);
    const forward = new Vector3(Math.sin(spawn.ry), 0, Math.cos(spawn.ry));
    ctx.input.state = { sprint: true, moveY: 1, moveX: 0 };
    for (let frame = 0; frame < 240; frame++) {
      if (frame === 130) ctx.input.state.moveX = ctx.input.state.moveY = Math.SQRT1_2;
      if (frame === 190) { ctx.input.state.moveX = 0; ctx.input.state.moveY = -1; }
      step(1 / 30);
      const p = actor.position, eye = ctx.camera.position;
      const sight = collision.segmentHit(p.x, p.y + 1.584, p.z, eye.x, eye.y, eye.z, .025);
      assert.equal(sight, 1, city.oathId + ' blocked sightline');
      assert.ok(ctx.camera.getWorldDirection(direction).dot(forward) > 0, city.oathId + ' reversed camera');
      if (orbit.bodyFade < 1) retreats++;
      // A resumed local actor never plays the arrival cutscene. Only
      // the temporary camera fade can lower its base visibility.
      assert.equal(actor.fade, 1);
    }
    close();
  }
  assert.ok(retreats > 0, 'routes must exercise close obstruction recovery');
});
