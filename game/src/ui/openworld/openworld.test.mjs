import test from 'node:test';
import assert from 'node:assert/strict';
import { HINTS, nextHint, readTold } from './hints.js';
import { trackedObjective } from '../questNavigation.js';
import { sagaObjective } from '../openworldView.js';

const calm = { device: 'kbm', near: null, materials: {}, kits: 0, camps: 0, night: false, abroad: true, trainer: false, suspicion: 0, foreign: 0 };

test('each first word comes once, at its moment, the most useful first', () => {
  const told = new Set();
  assert.equal(nextHint(calm, told), null);
  assert.equal(nextHint({ ...calm, near: 'node' }, told).id, 'node');
  told.add('node');
  assert.equal(nextHint({ ...calm, near: 'node' }, told), null);
  assert.equal(nextHint({ ...calm, materials: { timber: 4, fibre: 4 } }, told).id, 'craft');
  assert.equal(nextHint({ ...calm, kits: 1, materials: { timber: 4, fibre: 4 } }, told).id, 'kit');
  assert.equal(nextHint({ ...calm, night: true }, told).id, 'night');
  assert.equal(nextHint({ ...calm, night: true, camps: 1 }, told), null, 'someone with a camp needs no such advice');
  assert.equal(nextHint({ ...calm, night: true, trainer: true }, told).id, 'trainer');
});
test('every hint reads well on every device and without long dashes', () => {
  for (const k of HINTS) for (const d of ['kbm', 'gamepad', 'touch']) { const s = k.text(d); assert.ok(s.length > 30 && s.length < 190, `${k.id} ${d}`); assert.doesNotMatch(`${k.title} ${s}`, /\u2014|undefined/); }
});
test('a damaged hint record is read as nothing said', () => {
  for (const raw of [null, '', '{', '{"a":1}', '["nonsense"]']) assert.equal(readTold(raw).size, 0);
  assert.deepEqual([...readTold('["node","nonsense"]')], ['node']);
});

const quests = (...list) => new Map(list.map((q) => [q.id, q]));
const campaign = { id: 'story-oath-07-3', chapter: 'III', title: 'Campaign', waypoint: { x: 5, z: 5 } }, bounty = { id: 'bounty-oath-07', title: 'Bounty', waypoint: { x: 9, z: 9 } };
const saga = { act: 2, active: [{ id: 'a', title: 'The First', realm: 'oath-08', arc: 'main', step: 0, kind: 'go', objective: 'Go there', waypoint: { x: 1, z: 2 }, progress: 0, need: 1 }], available: [], done: [], choices: {}, ending: null, tracked: 'a' };

test('the campaign leads until the player chooses to follow a tale', () => {
  const tale = sagaObjective(saga);
  assert.equal(trackedObjective(quests(tale, campaign, bounty)), campaign);
  const led = { ...tale, follow: true };
  assert.equal(trackedObjective(quests(campaign, led)), led);
  assert.equal(trackedObjective(quests(bounty, tale)), tale, 'with no campaign step the tale leads over a bounty');
  assert.equal(trackedObjective(quests({ ...campaign, done: true }, tale)), tale);
});
