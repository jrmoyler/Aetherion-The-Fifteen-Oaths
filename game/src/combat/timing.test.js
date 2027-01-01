import test from 'node:test';
import assert from 'node:assert/strict';
import { ActionBuffer } from './timing.js';

test('buffer preserves early input, then releases exactly once', () => {
  const b = new ActionBuffer(); b.push(0, 100);
  assert.equal(b.take(140, () => false), null);
  assert.equal(b.take(180, () => true), 0);
  assert.equal(b.take(181, () => true), null);
});
test('new input replaces old input; expired and cancelled taps cannot fire', () => {
  const b = new ActionBuffer(); b.push(1, 0); b.push(4, 40);
  assert.equal(b.take(100, () => true), 4);
  b.push(2, 100); assert.equal(b.take(281, () => true), null);
  b.push(5, 300); b.clear(); assert.equal(b.take(301, () => true), null);
});

test('authoritative cooldown reductions and resets reach the hotbar', async () => {
  const { reconcileCooldown } = await import('./timing.js');
  assert.equal(reconcileCooldown(12000, 10000, 500, 9000), 2500);
  assert.equal(reconcileCooldown(0, 10000, 500, 9000), 0);
  assert.equal(reconcileCooldown(9000, 10000, 500, 9000), 0);
  assert.equal(reconcileCooldown(0, 10000, 500, 9000, true), 9000);
  assert.equal(reconcileCooldown(NaN, 10000, 500, 9000), 9000);
});

test('the press window is short, and a slow frame or a hit stop at the end of it does not eat the press', async () => {
  const { PRESS_BUFFER_MS } = await import('./timing.js'); assert.ok(PRESS_BUFFER_MS >= 100 && PRESS_BUFFER_MS <= 150);
  const b = new ActionBuffer(PRESS_BUFFER_MS), ready = 148; b.push(0, 0, ready);
  assert.equal(b.take(133, () => false), null);
  assert.equal(b.take(205, () => true), 0, 'the first frame after it is ready, 57 ms late');
  assert.equal(b.take(206, () => true), null, 'once');
  b.push(0, 0, ready); assert.equal(b.take(ready + 101, () => true), null, 'a press never outlives its moment');
});
