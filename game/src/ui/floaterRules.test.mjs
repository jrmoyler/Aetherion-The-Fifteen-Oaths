import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeInto, sumOf, growth, floaterText, evict, MERGE_WINDOW, MAX_FLOATERS, MAX_FLOATERS_SMALL } from './floaterRules.js';
const hit = (o = {}) => ({ id: 'm1', x: 0, y: 1, z: 0, kind: 'damage', amount: 10, own: true, ...o }), at = (t, o) => ({ t, f: hit(o) });

test('blows on one body within 0.2 s are one number', () => {
  const live = [at(.1)];
  assert.equal(mergeInto(live, hit()), live[0]);
  assert.equal(mergeInto(live, hit({ dot: true })), live[0], 'a tick joins the blow it lands with');
  assert.equal(mergeInto([at(MERGE_WINDOW + .01)], hit()), null, 'later blows get their own');
  assert.equal(mergeInto([{ ...at(.1), age: 1.7 }], hit()), null, 'an endless beam is told in parts');
  assert.equal(mergeInto(live, hit({ id: 'm2' })), null, 'another body, even on the same spot');
  assert.equal(mergeInto(live, hit({ own: false })), null, 'not with somebody else\'s blow');
  assert.equal(mergeInto([at(.1, { taken: true, own: false })], hit()), null, 'dealt and taken never add up');
});
test('without an id a body is a place', () => {
  const live = [at(0, { id: undefined })];
  assert.equal(mergeInto(live, hit({ id: undefined, x: .4 })), live[0]);
  assert.equal(mergeInto(live, hit({ id: undefined, x: 2 })), null);
  assert.equal(mergeInto(live, { ...hit(), kind: 'status', amount: undefined, text: 'Blocked' }), null);
});
test('the sum grows, keeps the critical and the count', () => {
  const s = sumOf(sumOf(hit(), hit({ kind: 'crit', amount: 30 })), hit({ amount: 5 }));
  assert.deepEqual([s.amount, s.hits, s.kind], [45, 3, 'crit']);
  assert.ok(growth(3) > growth(2) && growth(2) > growth(1) && growth(1) === 1 && growth(99) <= 1.4);
});
test('loss, gain and damage dealt are told apart without colour', () => {
  assert.equal(floaterText(hit({ taken: true })), '\u221210');
  assert.equal(floaterText(hit({ kind: 'heal', text: '+10' })), '+10');
  assert.equal(floaterText(hit()), '10');
  assert.equal(floaterText({ kind: 'miss', text: 'Miss' }), 'Miss');
});
test('the screen holds few numbers, and strangers make room first', () => {
  assert.ok(MAX_FLOATERS <= 16 && MAX_FLOATERS_SMALL < MAX_FLOATERS);
  assert.equal(evict([at(.5, { taken: true }), at(.4), at(.1, { own: false }), at(.5, { kind: 'crit' })]), 2);
  assert.equal(evict([at(.2), at(.4), at(.3, { taken: true })]), 1);
});
