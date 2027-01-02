import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { PerspectiveCamera, Vector3, Group } from 'three';
import { OrbitCamera, CAM, REST, DEAD_ZONE, LONGEST_SHAKE, PUSH_TIME, paceOf } from './camera.js';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, context);
} });
const { CollisionWorld } = await import('../core/collision.js');

function setup() {
  const ctx = { camera: new PerspectiveCamera(), quality: { drawDistance: 1500 }, scene: {}, input: { gameplayEnabled: true, state: { moveX: 0, moveY: 0 } }, params: new URLSearchParams(), world: { heightAt: () => -100 } };
  const camera = new OrbitCamera(ctx), root = new Group(); root.scaling = root.scale;
  const actor = { root, body: { height: 1.8 }, controller: { groundSpeed: 0 } };
  camera.follow(actor); camera.startIntro();
  return { ctx, camera, actor };
}

test('first movement cancels intro and returns control to player framing', () => {
  const { ctx, camera } = setup(); assert.ok(camera.intro);
  ctx.input.state.moveY = 1; camera.update(1 / 60);
  assert.equal(camera.intro, null); assert.ok(camera.cam.position.distanceTo(camera.pivot) < 7);
});

test('captured mouse look and zoom cannot change orbit', () => {
  const { ctx, camera } = setup(); camera.intro = null;
  ctx.input.gameplayEnabled = false; ctx.input.state.lookDX = 100; ctx.input.state.zoom = 1;
  camera.update(1 / 60); assert.equal(camera.yaw, 0); assert.equal(camera.dist, CAM.defaultDist);
});

test('obstruction pulls camera in immediately and recovery is smooth', () => {
  const { ctx, camera } = setup(); camera.intro = null;
  const probes = [];
  ctx.collision = {
    segmentHit(...args) { probes.push(args); return probes.length === 2 ? 0.18 : 1; } // shoulder, boom, then hero to lens
  };
  camera.update(1 / 60);
  const near = camera.curDist;
  assert.ok(Math.abs(near - camera.dist * 0.18) < 1e-6);
  assert.equal(probes.length, 3);
  const [x0, y0, z0, x1, y1, z1, padding] = probes[1];
  assert.ok(y1 > y0 && z1 < z0 && padding >= camera.cam.near);
  assert.equal(x0, x1);
  ctx.collision.segmentHit = () => 1; camera.update(1 / 60);
  assert.ok(camera.curDist > near); assert.ok(camera.curDist < camera.dist);
  assert.ok(camera.cam.position instanceof Vector3);
});

test('a slim post between hero and lens pulls the camera in front of it', () => {
  const { ctx, camera, actor } = setup(); camera.intro = null;
  camera.update(1 / 60);
  const p = actor.root.position, eye = ctx.camera.position.clone(), k = .2;
  ctx.collision = new CollisionWorld();
  ctx.collision.addCircle(p.x + (eye.x - p.x) * k, p.z + (eye.z - p.z) * k, .02, -2, 8);
  assert.ok(ctx.collision.segmentHit(p.x, p.y + 1.584, p.z, eye.x, eye.y, eye.z, .025) < 1);
  camera.update(1 / 60);
  assert.equal(ctx.collision.segmentHit(p.x, p.y + 1.584, p.z, ctx.camera.position.x, ctx.camera.position.y, ctx.camera.position.z, .025), 1);
});

test('a wall beside the shoulder leaves a parallel camera boom clear', () => {
  const { ctx, camera } = setup();
  camera.intro = null;
  ctx.collision = new CollisionWorld();
  ctx.collision.addBox(-0.7, 0, 0.1, 12, 0, -2, 8);

  camera.update(1 / 60);
  assert.ok(camera.cam.position.x > -0.25 && camera.cam.position.x < -0.24);
  assert.equal(camera.curDist, camera.dist);
  assert.equal(camera.bodyFade, 1);

  ctx.collision.addBox(0, -3, 2, 0.1, 0, -2, 8);
  camera.update(1 / 60);
  assert.ok(camera.curDist > 2 && camera.curDist < 3);
  camera.dispose();
});

import { prefs, DEFAULTS } from '../ui/prefs.js';
test('live motion preferences suppress lead, shake and sprint lens changes', () => {
 const { camera, actor } = setup();camera.intro=null;
 try {
  prefs.set('cameraFov',65);prefs.set('reduceMotion',true);
  camera.shake=1;actor.sprinting=true;
  for(let i=0;i<120;i++){actor.root.position.x+=.1;camera.update(1/60);}
  assert.equal(camera.lead.length(),0);assert.ok(Math.abs(camera.cam.fov-65)<.01);
  prefs.set('reduceMotion',false);prefs.set('cameraLead',true);
  for(let i=0;i<120;i++){actor.root.position.x+=.2;camera.update(1/60);}
  assert.ok(camera.lead.length()>.5&&camera.lead.length()<=1.15);
  actor.root.position.x+=500;camera.update(1/60);
  assert.ok(camera.lead.length()<.8);
 } finally {camera.dispose();for(const k of ['cameraFov','reduceMotion','cameraLead'])prefs.set(k,DEFAULTS[k]);}
});
test('camera waterline clamp uses the local marsh surface', () => {
 const {ctx,camera}=setup();camera.intro=null;
 camera.update(1/60);const height=camera.cam.position.y;
 ctx.world.waterLevel=-100;ctx.world.waterLevelAt=()=>height;
 camera.update(1/60);assert.ok(camera.cam.position.y>=height+.25);
 camera.dispose();
});

test('look-right turns toward screen-right at any starting heading', () => {
  const { ctx, camera } = setup();
  camera.intro = null;
  for (const heading of [0, 1.2, -2.7]) {
    camera.yaw = heading;
    ctx.input.state.lookDX = 0;
    camera.update(1 / 60);
    const screenRight = new Vector3(1, 0, 0).applyQuaternion(camera.cam.quaternion);
    ctx.input.state.lookDX = 45;
    camera.update(1 / 60);
    assert.ok(camera.cam.getWorldDirection(new Vector3()).dot(screenRight) > 0.05);
  }
  camera.dispose();
});

test('hit kick pulls the camera in briefly, narrows the lens, then recovers; reduced motion ignores it', () => {
  const { ctx, camera } = setup(); camera.intro = null;
  try {
    for (let i = 0; i < 400; i++) camera.update(1 / 60);
    const rest = camera.cam.position.distanceTo(camera.pivot), fov = camera.cam.fov;
    ctx.bus = null;
    camera.punch(0.3, 3, { x: 1, z: 0 });
    camera.update(1 / 60);
    assert.ok(camera.cam.position.distanceTo(camera.pivot) < rest - 0.05);
    assert.ok(camera.cam.fov < fov - 1);
    for (let i = 0; i < 60; i++) camera.update(1 / 60);
    assert.ok(Math.abs(camera.cam.position.distanceTo(camera.pivot) - rest) < 0.01);
    assert.ok(Math.abs(camera.cam.fov - fov) < 0.05);
    prefs.set('reduceMotion', true);
    camera.punch(0.5, 4); assert.equal(camera.kick, 0); assert.equal(camera.fovPunch, 0);
    prefs.set('reduceMotion', false); prefs.set('cameraShake', 0);
    camera.punch(0.5, 4); assert.equal(camera.kick, 0);
  } finally { camera.dispose(); for (const k of ['reduceMotion', 'cameraShake']) prefs.set(k, DEFAULTS[k]); }
});

test('marker focus turns by the shortest arc and yields to player look', () => {
  const { camera } = setup();
  camera.yaw = Math.PI - .1;
  camera.faceHeading(-Math.PI + .1);
  assert.equal(camera.intro, null);
  camera.update(.18);
  assert.ok(Math.abs(camera.yaw - Math.PI) < .001);
  camera.addLook(30, 0, .01);
  camera.update(.3);
  assert.ok(Math.abs(camera.yaw - (Math.PI - .3)) < .001);
  camera.dispose();
});

test('reduced motion cuts directly to the marker and respects input capture', () => {
  const { camera, ctx } = setup();
  camera.reducedMotion = true;
  camera.faceHeading(-1);
  assert.equal(camera.yaw, -1);
  ctx.input.gameplayEnabled = false;
  camera.faceHeading(1);
  assert.equal(camera.yaw, -1);
  camera.dispose();
});

test('sprint lens response is independent of frame subdivision', () => {
  function sample(hz) {
    const { camera, actor } = setup();
    camera.intro = null;
    actor.sprinting = true;
    for (let i = 0; i < hz / 2; i++) camera.update(1 / hz);
    const fov = camera.cam.fov;
    camera.dispose();
    return fov;
  }
  assert.ok(Math.abs(sample(30) - sample(120)) < 1e-6);
});

test('swimming keeps the camera and boom pivot above the raised marsh, even when looking up', () => {
  const { ctx, camera, actor } = setup();
  camera.intro = null;
  actor.controller.swimming = true;
  ctx.world.waterLevelAt = () => 3.4;
  actor.root.position.y = 2.32;
  camera.pitch = -.44;
  camera.update(1/60);
  assert.ok(camera.pivot.y >= 3.8 && camera.cam.position.y >= 3.64);
  camera.dispose();
});

test('a standing player leaves room for the hotbar and ground telegraphs', () => {
  const { camera, actor } = setup();
  camera.intro = null;
  camera.update(1/60);
  camera.cam.updateMatrixWorld();
  const feet = actor.root.position.clone().project(camera.cam);
  assert.ok(feet.y > -.42 && feet.y < -.18, feet.y);
  camera.dispose();
});

test('a restored position resets a collapsed boom without sweeping through the old world', () => {
  const { ctx, actor, camera } = setup();
  camera.intro = null;
  ctx.collision = new CollisionWorld();
  ctx.collision.addBox(0, -.55, 2, .1, 0, -2, 8);
  camera.update(1 / 60);
  assert.equal(camera.bodyFade, 0);
  actor.root.position.set(800, 45, -450);
  camera.update(1 / 60);
  assert.equal(camera.pivot.x, 800);
  assert.equal(camera.pivot.z, -450);
  assert.equal(camera.bodyFade, 1);
  assert.equal(camera.lead.length(), 0);
  camera.dispose();
});

test('a trunk at the shoulder cannot swallow the camera when the boom is short', async () => {
  const { ctx, camera } = setup();
  camera.intro = null;
  const { createTrunkGrid } = await import('./trunk-grid.js');
  const grid = createTrunkGrid();
  grid.add([[-.8, 0, .47], [0, -1.1, .44]]);
  ctx.world.trunkHit = grid.hit;
  ctx.collision = new CollisionWorld();
  ctx.collision.addBox(0, -1.6, 2, .1, 0, -2, 8);
  camera.update(1 / 60);
  assert.ok(camera.cam.position.x > -.1);
  assert.ok(camera.curDist < .5);
  assert.ok(camera.cam.getWorldDirection(new Vector3()).z > .9);
  camera.dispose();
});

test('looking up from dry shore cannot put a zoomed-out camera below the sea', () => {
  const { ctx, camera, actor } = setup();
  camera.intro = null;
  actor.root.position.y = .15;
  ctx.world.waterLevelAt = () => 0;
  camera.pitch = -.45;
  camera.dist = camera.curDist = 18;
  camera.update(1 / 60);
  assert.ok(camera.cam.position.y >= .25);
  camera.dispose();
});

test('a fighting boss makes the camera step back, and its death lets it return', () => {
  const { ctx, camera } = setup(); camera.intro = null;
  const boss = { creature: { role: 'boss' }, alive: true, hp: 90, mhp: 100, position: { x: 0, y: 0, z: 8 } };
  ctx.actors = { forEach: (fn) => fn(boss) };
  camera.update(1 / 60); const near = camera.curDist;
  for (let i = 0; i < 240; i++) camera.update(1 / 60);
  assert.ok(camera.curDist > near * 1.4 && camera.dist === CAM.defaultDist, 'the chosen zoom itself is not changed');
  boss.alive = false; for (let i = 0; i < 400; i++) camera.update(1 / 60);
  assert.ok(camera.curDist < near * 1.1);
});

test('your own ultimate is framed whole while it runs; another hero\'s does not move your camera', () => {
  const { ctx, actor } = setup(); const heard = {}; ctx.bus = { on: (n, f) => { (heard[n] ??= []).push(f); return () => {}; }, emit() {} }; ctx.net = { selfId: 'me' };
  const camera = new OrbitCamera(ctx); camera.follow(actor); camera.intro = null;
  const ult = (e) => heard['net:ev'].forEach((f) => f({ e: { type: 'ult', ...e } })), run = (s) => { for (let i = 0; i < s * 60; i++) camera.update(1 / 60); };
  run(1); const near = camera.curDist;
  ult({ op: 'start', src: 'other' }); run(2); assert.ok(Math.abs(camera.curDist - near) < .05);
  ult({ op: 'start', src: 'me' }); run(2); assert.ok(camera.curDist > near * 1.3);
  ult({ op: 'end', src: 'me' }); run(6); assert.ok(camera.curDist < near * 1.1);
});

const project = (camera, x, y, z) => { camera.cam.updateMatrixWorld(); return new Vector3(x, y, z).project(camera.cam); };
const run = (camera, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { each?.(i); camera.update(1 / 60); } };

test('the resting view shows the hero in the lower middle and a quarter of sky, at every window shape', () => {
  for (const aspect of [16 / 9, 21 / 9, 844 / 390, 4 / 3, 390 / 844]) {
    const { camera } = setup();
    camera.cam.aspect = aspect; camera.settle(0);
    const horizon = project(camera, 0, camera.cam.position.y, 5000).y, head = project(camera, 0, 1.8, 0), feet = project(camera, 0, 0, 0);
    assert.ok(horizon > .25 && horizon < .68, `${aspect}: horizon at ${horizon}`);
    assert.ok(head.y < horizon, `${aspect}: the head stays under the skyline`);
    assert.ok(feet.y > -.47 && feet.y < -.35, `${aspect}: feet at ${feet.y}, above the hotbar`);
    assert.ok(head.x < 0 && head.x > -.45, `${aspect}: hero left of the reticle, on screen (${head.x})`);
    camera.dispose();
  }
});

test('a view left steep drifts back while travelling, never while standing, looking or with reduced motion', () => {
  const travel = (seconds, { look = false, move = true, reduced = false } = {}) => {
    const { camera, actor, ctx } = setup(); camera.intro = null; camera.pitch = .9; camera.reducedMotion = reduced;
    run(camera, seconds, () => { if (move) actor.root.position.z += .1; ctx.input.state.lookDX = look ? .001 : 0; });
    camera.dispose(); return camera.pitch;
  };
  assert.equal(travel(1), .9, 'a hand that has just left the look is not overruled');
  assert.ok(travel(9) < REST.high + .03 && travel(9) >= REST.high, 'it stops at the edge of the band, not at one fixed angle');
  assert.equal(travel(9, { look: true }), .9); assert.equal(travel(9, { move: false }), .9); assert.equal(travel(9, { reduced: true }), .9);
});

test('blows open the view, sprinting closes it, reduced motion does neither', () => {
  const { camera, actor, ctx } = setup(); camera.intro = null; ctx.net = { selfId: 'me' };
  run(camera, 1); const rest = camera.curDist, high = camera.cam.position.y;
  camera.noteCombat({ type: 'hit', src: 'other', dst: 'third' }); run(camera, 2); assert.ok(Math.abs(camera.curDist - rest) < .01);
  camera.noteCombat({ type: 'hit', src: 'me', dst: 'mob' }); run(camera, 2);
  assert.ok(camera.curDist > rest * 1.1 && camera.cam.position.y > high + .4);
  run(camera, 12); assert.ok(camera.curDist < rest * 1.02, 'the fight is over');
  actor.sprinting = true; run(camera, 1); assert.ok(camera.curDist < rest * .93 && camera.cam.fov > 54);
  camera.reducedMotion = true; run(camera, 4); assert.ok(Math.abs(camera.curDist - rest) < .02);
  camera.dispose();
});

test('the camera looks along a hillside', () => {
  const at = (grade) => { const { camera, ctx } = setup(); camera.intro = null; ctx.world.heightAt = (x, z) => z * grade; run(camera, 4); camera.dispose(); return camera.slopeK; };
  assert.ok(at(.3) < -.08); assert.ok(at(-.3) > .08); assert.equal(at(0), 0);
});

test('a boss is framed from its entrance: whole hero below, its head under the name bar', () => {
  const boss = { creature: { role: 'boss' }, alive: true, hp: 10, mhp: 10, position: new Vector3(0, 0, 9), body: { height: 7 }, root: { scale: { y: 1 } } };
  for (const aspect of [16 / 9, 390 / 844]) {
    const { orbit, step } = bossRig(aspect, boss); for (let i = 0; i < 240; i++) step();
    assert.ok(orbit.bossK > .9, 'counted although unhurt'); orbit.cam.updateMatrixWorld();
    const head = new Vector3(0, 7, 9).project(orbit.cam), feet = new Vector3(0, 0, 0).project(orbit.cam);
    // The hero and the ground at the feet come first now (a fight was lost behind the hotbar): the head may touch the bar.
    assert.ok(head.y < .7, `head at ${head.y}`); assert.ok(feet.y > -.82 && feet.y < head.y, `feet at ${feet.y}`);
  }
  boss.position.set(0, 0, 60); assert.equal(bossRig(1, boss).orbit.bossPresence(new Vector3()), 0);
});
const { CREATURE_BY_ID } = await import('../../../shared/creatures.js');
test('every lair boss, near and far, on every window: the hero and the ground at the feet stay in the clear', () => {
  const bosses = Object.values(CREATURE_BY_ID).filter((c) => c.role === 'boss' && /^oath-\d\d$/.test(c.oath)); assert.ok(new Set(bosses.map((c) => c.oath)).size === 15);
  // Pixels the hotbar with the technique's name over it (or the potions, or the thumbs' buttons) takes at the bottom, and the boss's bar with its cast at the top.
  for (const [w, h, bottom, top] of [[960, 540, 128, 184], [1366, 768, 128, 184], [1920, 1080, 128, 184], [844, 390, 52, 125], [390, 844, 200, 165]]) for (const c of bosses) for (const [x, z] of [[0, 3], [0, 8], [2, 16], [0, 24], [0, -5], [6, 1]]) {
    // Crowns, wings and arms reach up to 2.2 times the body's own height (bossTall): take the worst.
    const scale = c.scale ?? 1, boss = { creature: c, alive: true, hp: 10, mhp: 10, position: new Vector3(x, 0, z), body: { height: 2.6 * 2.2 }, root: { scale: { y: scale } } };
    const { orbit, step } = bossRig(w / h, boss); orbit.ctx.canvas = { clientHeight: h };
    const px = (X, Y, Z) => { const v = new Vector3(X, Y, Z).project(orbit.cam); return [(v.x * .5 + .5) * w, (.5 - v.y * .5) * h]; };
    for (let i = 0; i < 240; i++) {
      step(); if (!i || i % 12 && i !== 239) continue; orbit.cam.updateMatrixWorld();
      const at = `${c.id} at ${x},${z} on ${w}x${h}, frame ${i}`;
      for (const [X, Z] of [[0, 0], [0, -.9], [.7, 0], [-.7, 0]]) { const [u, v] = px(X, 0, Z); const clear = h - (i < 75 ? Math.min(104, bottom) : bottom); assert.ok(v < clear, `ground ${v | 0} under ${clear}: ${at}`); assert.ok(u > 0 && u < w, at); }
      const [, head] = px(0, 1.8, 0); assert.ok(i < 75 || head > top,   // the boom needs its two seconds to run out
        `head ${head | 0} over ${top}: ${at}`);
    }
  }
});

test('a targeted boss winding up behind a hero who stands still brings the view round; the player outranks it', () => {
  const play = (change = () => {}, seconds = 3) => {
    const boss = { id: 'm1', creature: { role: 'boss' }, alive: true, hp: 9, mhp: 10, strikeUntil: 99, position: new Vector3(1, 0, -9), body: { height: 5 }, root: { scale: { y: 1 } } }, { orbit, step } = bossRig(16 / 9, boss);
    const state = { moveX: 0, moveY: 0 }; Object.assign(orbit.ctx, { combat: { target: 'm1' }, gameplayNow: () => 5000, input: { gameplayEnabled: true, state } }); let fastest = 0;
    for (let i = 0; i < seconds * 30; i++) { change({ orbit, boss, state, i }); const was = orbit.yaw; step(); state.lookDX = 0; fastest = Math.max(fastest, Math.abs(orbit.yaw - was) * 30); }
    const to = Math.atan2(1, -9) - orbit.yaw; return { off: Math.abs(Math.atan2(Math.sin(to), Math.cos(to))), yaw: orbit.yaw, fastest };
  };
  const seen = play(); assert.ok(seen.off < .55, `${seen.off} from the boss`); assert.ok(seen.fastest < 2, 'unhurried');
  assert.equal(play(({ orbit }) => { orbit.reducedMotion = true; }).yaw, 0); assert.equal(play(({ orbit }) => { orbit.leadEnabled = false; }).yaw, 0);
  assert.equal(play(({ state }) => { state.moveY = 1; }).yaw, 0); assert.equal(play(({ boss }) => { boss.strikeUntil = 0; }).yaw, 0); assert.equal(play(({ orbit }) => { orbit.ctx.combat.target = 'm2'; }).yaw, 0);
  let mine; play(({ orbit, state, i }) => { if (i === 50) { state.lookDX = 40; mine = orbit.yaw - 40 * CAM.touchSens; } if (i === 60) assert.ok(Math.abs(orbit.yaw - mine) < 1e-9, 'a touch of the look stops it dead'); });
});
function bossRig(aspect, boss) {
  const orbit = new OrbitCamera({ camera: new PerspectiveCamera(), quality: { drawDistance: 1500 }, scene: {}, params: new URLSearchParams(), actors: { forEach: (f) => f(boss) } }); orbit.cam.aspect = aspect;
  const root = { position: new Vector3(), rotation: { y: 0 }, scaling: { y: 1 } }; orbit.follow({ root, body: { height: 1.8 } });
  return { orbit, step: () => orbit.update(1 / 30) };
}

test('small steps hardly stir the camera; walking off is followed, and no speed outruns the picture', () => {
  const { camera, actor } = setup(); camera.intro = null; run(camera, 1);
  const from = camera.pivot.x; actor.root.position.x += DEAD_ZONE * .5; run(camera, .15);
  assert.ok(Math.abs(camera.pivot.x - from) < DEAD_ZONE * .12, `moved ${camera.pivot.x - from}`);
  run(camera, 6); assert.ok(Math.abs(camera.pivot.x - actor.root.position.x) < .02, 'and it drifts home in the end');
  let worst = 0; run(camera, 2, () => { actor.root.position.x += 9 / 60; }); worst = actor.root.position.x - camera.pivot.x;
  assert.ok(worst > .3 && worst < .9, `a sprint leads by ${worst}`); camera.dispose();
  for (const aspect of [16 / 9, 390 / 844]) for (const way of [1, -1]) {
    const { camera: c, actor: a } = setup(); c.intro = null; c.cam.aspect = aspect; run(c, 1);
    run(c, 1.5, () => { a.root.position.x += way * 24 / 60; const at = project(c, a.root.position.x, 1, 0); assert.ok(Math.abs(at.x) < .97, `${aspect}: ${at.x}`); }); c.dispose();
  }
});
test('the view leads a little to the side a standing hero faces', () => {
  const { camera, actor } = setup(); camera.intro = null; actor.root.rotation.y = -Math.PI / 2; run(camera, 3);
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.cam.quaternion), side = camera.lead.dot(right), faces = new Vector3(-1, 0, 0).dot(right);
  assert.ok(faces > .9 && side > .2 && side < .35, `${side}`); actor.root.rotation.y = 0; run(camera, 4); assert.ok(camera.lead.length() < .02); camera.dispose();
});
test('a blow shoves the view its own way, is home in a fifth of a second, and heeds the slider, reduced motion and walls', () => {
  const heard = {}, shove = (slider, { reduced = false, wall = false } = {}) => {
    const { ctx, actor } = setup(); ctx.bus = { on: (n, f) => { heard[n] = f; return () => {}; } };
    const camera = new OrbitCamera(ctx); camera.follow(actor); camera.shakeScale = slider; camera.reducedMotion = reduced; run(camera, 1);
    const rest = camera.cam.position.clone(); if (wall) ctx.collision = { segmentHit: (ax, ay, az, bx, by, bz, pad) => bx - ax > .001 && Math.abs(az - bz) < 1e-6 && Math.abs(ay - by) < 1e-6 && pad > .3 && ax < -.2 ? 0 : 1 };
    heard['camera:kick']({ strength: 0, dx: 1, dz: 0, push: .2 }); let far = 0, t = 0, over = 0; while (t < .6) { camera.update(1 / 60); t += 1 / 60; const off = camera.cam.position.x - rest.x; far = Math.max(far, off); if (off > .002) over = t; } camera.dispose(); return { far, over };
  };
  const full = shove(1); assert.ok(full.far > .1 && full.far <= .2, `${full.far}`); assert.ok(full.over <= PUSH_TIME + .02, `${full.over}`);
  assert.ok(shove(.5).far < full.far * .6); assert.equal(shove(0).far, 0); assert.equal(shove(1, { reduced: true }).far, 0);
});
test('every shake is gone within half a second', () => {
  const heard = {}, { ctx, actor } = setup(); ctx.bus = { on: (n, f) => { heard[n] = f; return () => {}; } }; const camera = new OrbitCamera(ctx); camera.follow(actor); run(camera, 1);
  const rest = camera.cam.position.clone();
  for (const e of [{ strength: 1.5, duration: 1.1 }, { intensity: .6 }, { strength: .3, duration: .7 }]) {
    heard['camera:shake'](e); camera.update(1 / 60); assert.ok(camera.shake > 0 && camera.cam.position.distanceTo(rest) > 1e-4);
    run(camera, LONGEST_SHAKE); assert.equal(camera.shake, 0); assert.ok(camera.cam.position.distanceTo(rest) < .002);
  }
  camera.dispose();
});
test('pace: none at a run, some in a sprint, plain at a gallop, full in a dive; the lens opens with it and closes again', () => {
  assert.equal(paceOf(6.5), 0); assert.ok(paceOf(9) > .15 && paceOf(9) < .35); assert.ok(paceOf(14.5) > .5 && paceOf(14.5) < .75); assert.equal(paceOf(27), 1);
  const { camera, actor } = setup(); camera.intro = null; run(camera, 1); const fov = camera.cam.fov;
  run(camera, .6, () => { actor.root.position.z += 20 / 60; }); assert.ok(camera.cam.fov > fov + 3); assert.ok(camera.cam.userData.pace > .7);
  run(camera, 2); assert.ok(Math.abs(camera.cam.fov - fov) < .1); camera.reducedMotion = true;
  run(camera, .6, () => { actor.root.position.z += 20 / 60; }); assert.ok(camera.cam.userData.pace < .01 && Math.abs(camera.cam.fov - fov) < .1); camera.dispose();
});

test('in a home the camera stays between its walls and under its ceiling, and leaves by the door with the hero', () => {
  const { ctx, camera, actor } = setup(); camera.intro = null; const room = { id: 'h', top: 3.2, sides: [{ x: 0, z: 0, nx: 0, nz: -1 }, { x: 0, z: -9, nx: 0, nz: 1 }, { x: -5, z: 0, nx: 1, nz: 0 }, { x: 5, z: 0, nx: -1, nz: 0 }] }; let home = null;
  ctx.openworld = { homes: { roomAt: () => home } }; for (let i = 0; i < 60; i++) camera.update(1 / 60); const wide = camera.curDist; assert.ok(wide > 4);
  home = room; actor.root.position.set(0, 0, -1); let was = camera.cam.position.clone(), leap = 0;
  for (let i = 0; i < 90; i++) { camera.update(1 / 60); leap = Math.max(leap, i > 2 ? camera.cam.position.distanceTo(was) : 0); was = camera.cam.position.clone(); }
  for (let turn = 0; turn < 12; turn++) { camera.yaw = turn * Math.PI / 6; for (let i = 0; i < 40; i++) camera.update(1 / 60); const p = camera.cam.position; assert.ok(p.z < -.05 && p.z > -8.95 && Math.abs(p.x) < 4.95 && p.y < 3.2, `turn ${turn}: ${p.toArray()}`); assert.ok(Number.isFinite(p.x + p.y + p.z)); }
  assert.ok(leap < 1.2, `eased, not thrown: ${leap}`); home = null; actor.root.position.set(0, 0, 4); for (let i = 0; i < 240; i++) camera.update(1 / 60); assert.ok(camera.curDist > wide - .6);
});
