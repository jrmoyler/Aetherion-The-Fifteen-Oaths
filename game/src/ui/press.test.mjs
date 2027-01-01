import test from 'node:test';
import assert from 'node:assert/strict';
import { createClickGate, inside, soundOf } from './press.js';

test('one press is one click, whatever its handler plays', () => {
  const played = [], gate = createClickGate((n) => played.push(n));
  gate.press(); gate.mute(true); gate.sfx('click'); gate.sfx('open'); gate.mute(false);
  assert.deepEqual(played, ['click', 'open']);
  gate.sfx('click'); // a slider or a potion drunk by its key: nobody pressed a button
  assert.deepEqual(played, ['click', 'open', 'click']);
});
test('held combat keys keep quiet, a finger on a scrolling window sounds when it means it', () => {
  assert.equal(soundOf({ held: true, touch: true }), 'none');
  assert.equal(soundOf({ touch: true, inWindow: true }), 'click');
  assert.equal(soundOf({ touch: true }), 'down');
  assert.equal(soundOf({ inWindow: true }), 'down');
});
test('a release on the rim the button drew back from still counts', () => {
  const r = { left: 0, right: 100, top: 0, bottom: 44 };
  assert.ok(inside(r, 1, 1)); assert.ok(!inside(r, 101, 20));
});
