import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { initOathlight } from './oathlight.js';

function fixture() {
  const scene = new Scene(), bus = new Bus();
  let tick;
  const actors = { player: { position: new Vector3(), alive: true }, orbit: {} };
  const state = {};
  const dispose = initOathlight({ scene, actors, bus, ui: { state }, character: { oath: 'oath-01' },
    addUpdate(fn) { tick = fn; return () => { tick = null; }; } });
  bus.emit('game:start');
  return { scene, bus, actors, state, dispose, tick, facets: scene.children[0] };
}

test('one bounded batch, still while paused, released on teardown', () => {
  const { tick, facets, dispose, scene, bus } = fixture();
  tick(.7);
  assert.equal(facets.count, 15);
  const matrix = facets.instanceMatrix.array.slice();
  assert.ok(matrix.every(Number.isFinite));
  tick(0);
  assert.deepEqual(facets.instanceMatrix.array, matrix);
  dispose();
  assert.equal(scene.children.length, 0);
  for (const subscribers of bus.map.values()) assert.equal(subscribers.size, 0);
});

test('combat suppresses drift, only nearby kills return, reduced motion cancels the arc', () => {
  const { tick, facets, bus, actors, state, dispose } = fixture();
  state.inCombat = true;
  tick(3.1);
  for (const x of [NaN, 40, 3]) {
    bus.emit('juice:kill', { x, y: 0, z: 0 });
    tick(.1);
    assert.equal(facets.visible, x === 3);
  }
  actors.orbit.reducedMotion = true;
  tick(.1);
  assert.equal(facets.visible, false);
  actors.orbit.reducedMotion = false;
  tick(.1);
  assert.equal(facets.visible, false);
  dispose();
});

test('no wind under a roof, and nothing drifts up against the lens', () => {
  const { tick, facets, actors, bus, dispose } = fixture(); tick(3.1); tick(.1); assert.equal(facets.visible, true);
  actors.player.position.set(3200, 300, 0); tick(.1); assert.equal(facets.visible, false); bus.emit('juice:kill', { x: 3202, y: 300, z: 0 }); tick(.1); assert.equal(facets.visible, true, 'a thread still comes home indoors'); dispose();
  const scene = new Scene(), b = new Bus(), eye = new Vector3(0, 1.4, 4); let run; initOathlight({ scene, actors: { player: { position: new Vector3(), alive: true }, orbit: {} }, bus: b, camera: { position: eye }, ui: { state: {} }, character: { oath: 'oath-01' }, addUpdate(fn) { run = fn; return () => {}; } }); b.emit('game:start');
  const at = new Vector3(), size = new Vector3(), m = new Matrix4(); run(3.1); for (let i = 0; i < 400; i++) { run(.05); for (let k = 0; k < 15; k++) { scene.children[0].getMatrixAt(k, m); at.setFromMatrixPosition(m); size.setFromMatrixScale(m); if (at.distanceTo(eye) < .9) assert.ok(size.y < 1e-6); } }
});
