import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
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
