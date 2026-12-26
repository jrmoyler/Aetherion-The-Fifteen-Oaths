import test from 'node:test';
import assert from 'node:assert/strict';
import { opening, recapOf, suggestion } from './recapLogic.js';

const quest = { id: 's', chapter: 'The Broken Ward', objective: 'Speak with Ila', text: 'One. Two! Three.', waypoint: { x: 30, z: 40 } };
test('the recap names the place, the next step with its distance, and two sentences of story', () => {
  const r = recapOf({ quests: new Map([['s', quest]]), realm: { name: 'Oath of Daybreak' }, level: 3, pos: { x: 0, z: 0 }, you: {} });
  assert.equal(r.where, 'Oath of Daybreak · Level 3'); assert.equal(r.next, 'Speak with Ila, 50 m away'); assert.equal(r.story, 'One. Two!');
});
test('a hero with no open step still gets a sentence and something to do', () => {
  const r = recapOf({ quests: new Map(), level: 1, you: {} });
  assert.match(r.next, /no open step/); assert.ok(r.ten.text && r.ten.window);
});
test('the ten-minute activity is the most useful one at hand', () => {
  const full = [{ key: 'potion', qty: 5 }];
  assert.equal(suggestion({ you: { mastery: { shards: 50, perks: {} } } }).window, 'mastery');
  assert.match(suggestion({ you: { inventory: full }, rifts: [{ x: 100, z: 0, active: false }] }).text, /100 m/);
  assert.match(suggestion({ you: { inventory: full }, level: 4, xp: 90, next: 100 }).text, /10% short of level 5/);
  assert.equal(suggestion({ you: { inventory: [] }, xp: 0, next: 100 }).window, 'wilds');
  assert.match(suggestion({ you: { inventory: full }, realms: [{ id: 'a', name: 'Oath of the Kiln', center: [9, 9] }] }).text, /Kiln/);
  assert.equal(suggestion({ you: { inventory: full } }).window, 'records');
});
test('an opening keeps text that has no sentence end', () => assert.equal(opening('no end'), 'no end'));
