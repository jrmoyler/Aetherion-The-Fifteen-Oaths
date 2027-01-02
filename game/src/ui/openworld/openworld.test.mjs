import test from 'node:test';
import assert from 'node:assert/strict';
import { HINTS, nextHint, readTold } from './hints.js';
import { trackedObjective } from '../questNavigation.js';
import { sagaObjective, sagaView } from '../openworldView.js';
import * as sagaSystem from '../../../../shared/sim/saga.js';
import { createSim } from '../../../../shared/sim/index.js';
import * as lore from '../../../../shared/saga/index.js';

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

/** A real traveller, far enough on that people have begun to ask. */
function traveller(lvl = 16) {
  const sim = createSim({ seed: 15015, campsPerRegion: 0, firstEventMs: 1e9, allowSpawnParam: true, persistence: { load: () => null, save() {} } });
  sim.addPlayer('t', { t: 'hello', name: 'Rowan', oath: 'oath-07', cls: 'ninja' });
  const S = sim._S, p = S.players.get('t'), sent = [];
  p.lvl = lvl; p.chainStep = 99; for (let i = 0; i < 80; i++) sent.push(...(sim.tick(.05) ?? []));
  return { sim, S, p, saga: () => sagaSystem.view(p, S) };
}
test('the real saga reads as books with a level, and a decision names who and where', () => {
  const { sim, S, p, saga } = traveller(), v = sagaView(saga(), { level: 16 });
  assert.ok(v.available.length > 0, 'somebody is asking');
  assert.equal(v.books.reduce((n, b) => n + b.quests.length, 0), v.available.length, 'every offer stands in exactly one book');
  for (const b of v.books) assert.ok(b.name && b.name !== b.id, JSON.stringify(b.id));
  for (const q of v.available) { assert.match(q.lvlText, /^Level \d+/); assert.ok(q.giver && q.realm && q.title); }
  const q = lore.QUEST_BY_ID['graft-3']; p.saga.active.set(q.id, { step: 2, n: 0, got: {}, camp: null, ease: 0, rifts: 0, campAt: 0 }); p.x += 60;
  const a = sagaView(saga()).active.find((k) => k.id === q.id);
  assert.equal(a.choice, null); assert.match(a.meet, /face to face with .+ in /);
  const n = S.ents.get(`n-${q.steps[2].realm ?? q.realm}-${q.steps[2].npc}`); p.x = n.x + 2; p.z = n.z;
  const b = sagaView(saga()).active.find((k) => k.id === q.id);
  assert.ok(b.choice.options.length >= 2); assert.equal(b.meet, '');
  for (const o of b.choice.options) assert.ok(o.label && o.id);
  sim.handle?.('t', { t: 'saga', op: 'choose', id: q.id, option: b.choice.options[0].id });
  assert.equal(p.saga.choices[q.steps[2].key], b.choice.options[0].id);
  p.saga.done.add(q.id);
  assert.equal(sagaView(saga(), { lore }).done[0].choice, q.steps[2].opts[b.choice.options[0].id].label);
});
test('every quest has a book of its own kind; roads are not filed as reviews', () => {
  const { S, p, saga } = traveller(); p.saga.offers = lore.QUESTS.map((q) => q.id);
  const v = sagaView(saga(), { level: 16 }), of = Object.groupBy(v.books, (b) => b.kind);
  assert.equal(of.arc.length, 15); assert.equal(of.road.length, 15 + lore.BETWEEN.length); assert.equal(lore.BETWEEN.length, 8); assert.equal(of.company.length, 4); assert.equal(of.review.length, 1); assert.equal(of.clan.length, 1);
  assert.equal(of.road.flatMap((b) => b.quests).length, 75 + 8); assert.ok(of.main.length >= 3); assert.ok(S);
  assert.doesNotMatch(JSON.stringify(v), /\u2014/);
});
