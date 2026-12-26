import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../shared/' + id.slice(8), import.meta.url).href : id, context);
} });
const { CollisionWorld } = await import('../game/src/core/collision.js');
const { PlayerController, TUNING } = await import('../game/src/actors/controller.js');
const near = (actual, expected) => assert.ok(Math.abs(actual-expected) < 1e-6, `${actual} vs ${expected}`);

test('capsule contacts cross a spatial cell edge and clear the exact center of a cylinder', () => {
  const world = new CollisionWorld();
  world.addCircle(16.5, 8, 0.45, 0, 3);
  near(world.resolve({ x: 15.9, z: 8, y: 0 }, 0.4).x, 15.65);
  const center = world.resolve({ x: 16.5, z: 8, y: 0 }, 0.4);
  near(Math.hypot(center.x - 16.5, center.z - 8), 0.85);
});

test('box corners resolve radially and embedded centers escape', () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 1, 1, 0, 0, 3);
  const corner = world.resolve({ x: 1.2, z: 1.2, y: 0 }, 0.4);
  near(corner.x, 1 + 0.4 / Math.sqrt(2)); near(corner.x, corner.z);
  const center = world.resolve({ x: 0, z: 0, y: 0 }, 0.4);
  near(Math.max(Math.abs(center.x), Math.abs(center.z)), 1.4);
});

test('camera sweep clips by height, padding, sloped ramp tops, and thin rotated walls', () => {
  const world = new CollisionWorld();
  world.addBox(0, 0, 0.02, 2, Math.PI/4, 0, 2);
  assert.equal(world.blocked(-0.3, 0, 0.3, 0, 1), true);
  assert.equal(world.segmentHit(-1, 3, 0, 1, 3, 0), 1);
  const circle = world.addCircle(0, 5, 1, 2, 4);
  near(world.segmentHit(-4, 3, circle.cz, 4, 3, circle.cz, 0.2), 0.35);
  near(world.segmentHit(0, 8, circle.cz, 0, 0, circle.cz), 0.5);
  world.addRamp(10, 0, 2, 2, 0, 0, 4);
  near(world.segmentHit(10, 2, -3, 10, 2, 3), 0.5);
  assert.equal(world.segmentHit(10, 3, -3, 10, 3, 0), 1);
});

function player(collision, yaw = 0) {
  const position = { x: 0, y: 0, z: 0, set(x,y,z) { Object.assign(this, {x,y,z}); } };
  const events = [];
  const state = { moveX: 0, moveY: 0, jump: false };
  const actions = new Set();
  if (collision) collision.groundAt = () => 0;
  const controller = new PlayerController({
    collision, input: { state, consume: key => actions.delete(key) },
    world: { heightAt: () => 0, normalAt: () => ({x:0,y:1,z:0}) },
    bus: { emit: type => events.push(type) }
  }, { cls: 'ninja', root: { isObject3D: true, position, rotation: { y: 0 } } }, () => yaw);
  return { controller, position, state, actions, events };
}

test('a low-frame-rate dodge stops against a thin wall', () => {
  const world = new CollisionWorld();
  world.addBox(0, 0.72, 3, 0.01, 0, 0, 3);
  const { controller, position, actions } = player(world);
  actions.add('dodge');
  controller.update(0.1);
  near(position.z, 0.72 - 0.01 - TUNING.radius);
});

test('jump height agrees across frame rates and a ceiling arrests a rising jump', () => {
  const heights = [30,60,120].map(rate => {
    const { controller, position, actions } = player();
    actions.add('jump');
    for (let i=0;i<rate/6;i++) controller.update(1/rate);
    return position.y;
  });
  near(heights[0], heights[1]); near(heights[1], heights[2]);
  const world = new CollisionWorld();
  world.addBox(0, 0, 4, 4, 0, 2, 2.4, {walkable:true});
  const { controller, position, actions } = player(world);
  actions.add('jump');
  let highest = 0;
  for (let i=0;i<60;i++) { controller.update(1/60); highest = Math.max(highest,position.y); }
  near(highest, 2 - 1.8*0.95); near(position.y,0); near(position.x,0); near(position.z,0);
});

test('teleport cancels buffered jumps, swimming, and coyote time on an airborne arrival', () => {
  const { controller, actions, events } = player();
  controller.swimming = true; controller.jumpReq = 0; controller.airT = 1;
  controller.teleport(3, 5, 3, 0);
  actions.add('jump'); controller.update(1/60);
  assert.equal(controller.grounded, false); assert.equal(controller.swimming, false);
  assert.equal(events.includes('player:jump'), false);
});

test('right input projects to screen right at cardinal and oblique camera angles', () => {
  for (const yaw of [0, Math.PI/2, -Math.PI/3, Math.PI]) {
    const { controller, position, state } = player(null, yaw);
    state.moveX = 1;
    controller.update(1/30);
    const forward = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const screenX = -forward.z * position.x + forward.x * position.z;
    const screenDepth = forward.x * position.x + forward.z * position.z;
    assert.ok(screenX > 0);
    near(screenDepth, 0);
  }
});

// ---------------------------------------------------------------- travel modes (shared/sim/motion.js)
const { GLIDE, MOUNT } = await import('../shared/sim/motion.js');
/** A flat world with one walkable block (half-size 3) at the origin. player() pins groundAt to 0, so it is set after. */
function onTower(height = 30, half = 3) {
  const made = player({ resolve: (p) => p, segmentHit: () => 1, ceilingAt: () => Infinity });
  made.controller.ctx.collision.groundAt = (x, z, y = Infinity, step = 0.6) => (Math.abs(x) <= half && Math.abs(z) <= half && height <= y + step ? height : 0);
  return made;
}
function stepFor(controller, seconds, rate, each) { for (let i = 0; i < Math.round(seconds * rate); i++) { each?.(i); controller.update(1 / rate); } }

test('the glider opens on a second jump in the air, not from the ground, and flies the same at 30, 60 and 120 Hz', () => {
  const ends = [30, 60, 120].map(rate => {
    const { controller, position, actions, state, events } = onTower();
    controller.teleport(0, 30, 2.5, 0); controller.update(1 / rate);
    assert.equal(controller.grounded, true);
    state.moveY = 1;
    actions.add('jump'); stepFor(controller, 0.4, rate);
    assert.equal(controller.gliding, false, 'one jump is a jump');
    state.moveY = 0;
    actions.add('jump'); controller.update(1 / rate);
    assert.equal(controller.gliding, true, 'the second press opens the wing');
    assert.ok(events.includes('player:glide'));
    stepFor(controller, 3, rate);
    assert.equal(controller.gliding, true);
    return { z: position.z, y: position.y, loft: controller.loft };
  });
  for (const e of [ends[0], ends[2]]) {
    assert.ok(Math.abs(e.z - ends[1].z) < 0.6, `distance ${e.z} vs ${ends[1].z}`);
    assert.ok(Math.abs(e.y - ends[1].y) < 0.5, `height ${e.y} vs ${ends[1].y}`);
  }
  assert.ok(ends[1].z > 25 && ends[1].y > 20 && ends[1].y < 30.9, 'it flew forward and sank slowly');
  assert.ok(ends[1].loft < GLIDE.loft - 10);
  // from the ground a second press is only a buffered jump
  const { controller, actions } = player();
  actions.add('jump'); controller.update(1 / 60); actions.add('jump'); controller.update(1 / 60);
  assert.equal(controller.gliding, false, 'too low to open');
});

test('a glide never ends above where it started, folds near the ground, and the loft refills on it', () => {
  const { controller, position, actions, state } = onTower();
  controller.teleport(0, 30, 2.5, 0); controller.update(1 / 60);
  state.moveY = 1; actions.add('jump'); stepFor(controller, 0.4, 60);
  actions.add('jump'); controller.update(1 / 60);
  let top = position.y; const start = position.y;
  // dive, then haul back: the pull-up may not beat the launch
  stepFor(controller, 14, 60, i => { state.moveY = i < 150 ? 1 : -1; top = Math.max(top, position.y); if (i > 150) assert.ok(position.y <= start + 1e-6, `rose to ${position.y}`); });
  assert.ok(top <= start + 1.1, 'the apex of the jump is the ceiling');
  state.moveY = 0;
  stepFor(controller, 30, 60);
  assert.equal(controller.gliding, false); assert.equal(controller.grounded, true);
  near(position.y, 0);
  assert.equal(controller.loft, GLIDE.loft);
});

test('coyote time and the jump buffer are untouched by the glider', () => {
  const { controller, actions, state, events } = onTower(3, 1);
  controller.teleport(0, 3, 0.9, 0); controller.update(1 / 60);
  state.moveY = 1;
  while (controller.grounded) controller.update(1 / 60);
  stepFor(controller, 0.08, 60); // inside coyote time, already off the ledge
  actions.add('jump'); controller.update(1 / 60);
  assert.ok(events.includes('player:jump'), 'a late jump still jumps');
  assert.equal(controller.gliding, false);
  assert.ok(controller.vel.y > 6);
  // buffer: pressed just before landing, fires on landing
  const b = player();
  b.controller.teleport(0, 0.5, 0, 0); stepFor(b.controller, 0.14, 60);
  b.actions.add('jump'); stepFor(b.controller, 0.12, 60);
  assert.ok(b.events.includes('player:jump'), 'buffered jump fired');
  assert.equal(b.controller.gliding, false);
});

test('a hard landing staggers, a held direction rolls it out, a plain jump does neither', () => {
  const drop = (height, steer) => { const { controller, state, events } = player(); controller.teleport(0, height, 0, 0); if (steer) { state.moveY = 1; controller.vel.z = 6; } stepFor(controller, 3, 60, () => { if (!controller.grounded && steer) controller.vel.z = 6; }); return { controller, events }; };
  const { controller: c0 } = drop(1.0, false);
  assert.equal(c0.staggerT, 0);
  const far = player(); far.controller.teleport(0, 9, 0, 0);
  while (!far.controller.grounded) far.controller.update(1 / 60);
  assert.ok(far.controller.staggerT > 0.3, 'a 9 m drop staggers');
  const before = far.position.z; far.state.moveY = 1; far.controller.update(1 / 60);
  assert.ok(Math.abs(far.position.z - before) < 0.01); // held in place while staggered
  const roll = player(); roll.controller.teleport(0, 7, 0, 0); roll.state.moveY = 1;
  while (!roll.controller.grounded) roll.controller.update(1 / 60);
  assert.equal(roll.controller.staggerT, 0); assert.ok(roll.controller.rollT >= 0, 'rolled');
  assert.equal(roll.controller.iframes, false, 'a landing roll is not a dodge');
});

test('the mount: faster than a sprint, a wide turn at a gallop, same speed at any frame rate, no dodge', () => {
  const runs = [30, 60, 120].map(rate => {
    const { controller, position, state, actions } = player();
    controller.setMounted(true); state.moveY = 1; state.sprint = true;
    stepFor(controller, 4, rate);
    actions.add('dodge'); controller.update(1 / rate);
    assert.equal(controller.dodgeT < 0, true, 'no dodge from the saddle');
    return { z: position.z, speed: controller.groundSpeed, controller, state, position };
  });
  assert.ok(Math.abs(runs[0].z - runs[1].z) < 0.6 && Math.abs(runs[2].z - runs[1].z) < 0.6, `${runs.map(r => r.z)} ${runs.map(r => r.speed)}`);
  near(runs[1].speed, MOUNT.gallop);
  assert.ok(MOUNT.gallop > 6.4 * 1.45 * 1.4, "a gallop is well past a ninja sprint (6.4 x 1.45)");
  // hard right at a gallop: after half a second the animal has turned through less than a right angle
  const { controller, state } = runs[1]; const yaw0 = controller.yaw;
  state.moveY = 0; state.moveX = 1; stepFor(controller, 0.5, 60);
  const turned = Math.abs(controller.yaw - yaw0);
  assert.ok(turned > 0.4 && turned < 1.3, `turned ${turned}`);
  controller.setMounted(false); assert.equal(controller.mounted, false);
});

test('slows, roots, stuns and knock-back reach the local body', () => {
  const walk = (ids) => { const { controller, position, state } = player(); controller.setStatuses(ids); state.moveY = 1; stepFor(controller, 2, 60); return position.z; };
  const free = walk([]), slow = walk(['chill']);
  assert.ok(slow < free * 0.75 && slow > free * 0.5, `${slow} vs ${free}`);
  near(walk(['root']), 0); near(walk(['stun']), 0);
  const { controller, position, state, actions } = player();
  state.moveY = 1; controller.knock(-8, 0, 5);
  controller.update(1 / 60);
  assert.equal(controller.grounded, false, 'launched');
  actions.add('jump'); stepFor(controller, 0.3, 60);
  assert.ok(position.x < -1.2, `thrown ${position.x}`);
  assert.ok(Math.abs(position.z) < 0.3, 'input does not steer a knock-back');
  stepFor(controller, 2, 60);
  assert.ok(position.z > 2, 'control returns');
});

test('an ability move travels to the point without a snap and ends standing there', () => {
  const { controller, position } = player();
  controller.abilityMove({ x: 0, y: 0, z: 8, kind: 'dash', ms: 200 });
  controller.update(1 / 60);
  assert.ok(position.z > 0.2 && position.z < 4, `one frame in: ${position.z}`);
  stepFor(controller, 0.3, 60);
  near(position.z, 8); assert.equal(controller.grounded, true); assert.equal(controller.script, null);
  const blink = player();
  blink.controller.abilityMove({ x: 6, y: 0, z: 0, kind: 'blink', ms: 160 });
  stepFor(blink.controller, 0.06, 60); assert.equal(blink.controller.hidden, true);
  stepFor(blink.controller, 0.2, 60); assert.equal(!!blink.controller.hidden, false); near(blink.position.x, 6);
});

test('a body coming down on a roof stands on it; nobody steps up onto one; trunks have a top', async () => {
  const world = new CollisionWorld();
  const base = world.groundAt(0, 0, -1e9);
  world.addBox(0, 0, 3, 3, 0, base, base + 5); // a building: not walkable
  near(world.groundAt(0, 0, base + 9, 0.6), base); // as before for everyone else
  near(world.groundAt(0, 0, base + 9, 0.6, true), base + 5);
  near(world.groundAt(0, 0, base + 4.5, 0.6, true), base);
  near(world.groundAt(0, 0, Infinity, 0.6, true), base);
  const { createTrunkGrid } = await import('../game/src/three/trunk-grid.js');
  const grid = createTrunkGrid(); grid.add([[0, 0, 0.5, 12], [10, 0, 0.5]]);
  assert.equal(grid.resolve({ x: 0.2, z: 0 }, 0.4, 3), true, 'a trunk stops a body beside it');
  assert.equal(grid.resolve({ x: 0.2, z: 0 }, 0.4, 13), false, 'and not one above its crown');
  assert.equal(grid.resolve({ x: 10.2, z: 0 }, 0.4, 500), true, 'a trunk with no height is as before');
  assert.ok(grid.hit(-3, 0, 3, 0, 0.25, 2) < 1); assert.equal(grid.hit(-3, 0, 3, 0, 0.25, 20), 1);
});
