import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, RECIPES, STRUCTURES } from '../../../shared/crafting.js';
import { UNLOCKS, UNLOCK_BY_ID } from '../../../shared/unlocks.js';
import { familiarView, ladderRows, ladderStrip, levelLine, unlockCard } from './ladderView.js';
import { afterStep, useOf } from './nextStep.js';
import { fresh, isEmpty, readTally, sentence, tally } from './sitting.js';

const you = (materials = {}, camps = []) => ({ wilds: { materials, xp: {} }, camp: { camps } });
const camp = (...parts) => ({ id: 'c', mine: true, oath: 'oath-04', parts });

test('the ladder reads done, next and how far, and a hidden thing stays hidden in every form', () => {
  const rows = ladderRows(4);
  assert.deepEqual(rows.filter((r) => r.state === 'next').map((r) => [r.name, r.tag]), [['Camp: Lantern Posts', '1 level to go']]);
  assert.ok(rows.filter((r) => r.state === 'open').every((r) => r.how && r.tag === 'Yours')); assert.ok(rows.filter((r) => r.state !== 'open').every((r) => !r.how && !r.go));
  for (const lvl of [1, 15, 29]) assert.doesNotMatch(JSON.stringify([ladderRows(lvl), ladderStrip(lvl), unlockCard(0, lvl)]), /The old camp/);
  for (let l = 0; l <= 30; l++) { const s = ladderStrip(l); assert.ok(s.length >= 2 && s.length <= 3, `strip at ${l}`); }
});
test('an unlock is one card: in full for one thing, by name for several, nothing for none', () => {
  assert.equal(unlockCard(5, 5), null); assert.equal(unlockCard(10, 11), null);
  const one = unlockCard(1, 2); assert.equal(one.title, 'A familiar'); assert.equal(one.go.window, 'ladder'); assert.match(one.then, /level 3/);
  assert.match(unlockCard(2, 3).title, / and /);
  const due = unlockCard(0, 30); assert.equal(due.title, `${UNLOCKS.length} things`); assert.equal(due.go.window, 'ladder');
  assert.equal(levelLine(30, 0, 0), 'The highest level there is.'); assert.match(levelLine(3, 20, 100), /^80 /);
});
test('the familiar can be spoken to from its level, and given shapes from its later one', () => {
  const y = { ladder: { familiar: { home: false, oath: null } } };
  assert.equal(familiarView(y, 1, 'oath-04'), null); assert.equal(familiarView({}, 9, 'oath-04'), null);
  assert.equal(familiarView(y, 2, 'oath-04').option, 'home'); assert.equal(familiarView(y, 23, 'oath-04', new Set(['oath-02'])).shapes.length, 0);
  assert.deepEqual(familiarView(y, 24, 'oath-04', new Set(['oath-02', 'oath-04'])).shapes.map((s) => [s.oath, s.chosen]), [['oath-04', true], ['oath-02', false]]);
});
test('every material in the realm has a use that can be named, whatever the traveller holds', () => {
  const ends = new Set(Object.values(RECIPES).flatMap((r) => Object.keys(r.out.mat ?? {})));
  for (const id of Object.keys(MATERIALS)) { const line = useOf(id, you({ [id]: 1 }), 30); if (!line) assert.ok(ends.has(id), `${id} is gathered and used nowhere`); }
  assert.equal(useOf('not-a-thing', you()), ''); assert.equal(useOf('constructor', you()), ''); assert.ok(useOf('timber', null));
});
test('the use named is the nearest one: the kit, the next piece of the camp, then the craft', () => {
  assert.equal(useOf('timber', you({ timber: 3 })), '3 of 4 for a Camp Kit'); assert.equal(useOf('timber', you({ timber: 4 })), 'Enough for a Camp Kit');
  assert.match(useOf('timber', you({ timber: 1 }, [camp()])), /1 of 3 for the Campfire|1 of 3 for the/); assert.match(useOf('hide', you({ hide: 1 }, [camp('fire')])), /1 of 2 for the /);
  assert.doesNotMatch(useOf('fibre', you({ fibre: 1 }, [camp('fire', 'shelter', 'rack', 'bench', 'foundry')]), 3), /Banner/); assert.match(useOf('fibre', you({ fibre: 1 }, [camp('fire', 'shelter', 'rack', 'bench', 'foundry')]), 4), /Oath Banner/);
});
test('a finished step names the one after it, once', () => {
  const before = you({}, [camp()]), after = you({ timber: 2 }, [camp('fire')]);
  assert.match(afterStep(before, after, 1), /^Next for this camp: .+ Still to bring: /); assert.equal(afterStep(after, after, 1), '');
  assert.match(afterStep(you(), you({ 'camp-kit': 1 })), /pitch/); assert.equal(afterStep(null, after), '');
  const all = Object.keys(STRUCTURES).filter((k) => k !== 'camp'); assert.match(afterStep(you({}, [camp(...all.slice(0, -1))]), you({}, [camp(...all)]), 30), /whole/);
});
test('a sitting is counted, kept as plain numbers and read back as one sentence', () => {
  const me = (id) => id === 'p1', t = fresh(); assert.ok(isEmpty(t)); assert.equal(sentence(t), '');
  for (const e of [{ type: 'loot', id: 'p1', items: [{ id: 'timber', qty: 2 }, { id: 'sword-x' }] }, { type: 'loot', id: 'p2', items: [{ id: 'timber', qty: 9 }] }, { type: 'death', id: 'm1', killer: 'p1' }, { type: 'prop', op: 'mend', src: 'p1' }, { type: 'system', text: 'Made: Camp Kit.' }]) tally(t, e, me);
  Object.assign(t, { from: 3, level: 5, raised: ['camp', 'fire'], minutes: 11 });
  assert.equal(sentence(readTally(JSON.parse(JSON.stringify(t)))), `11 minutes: level 3 to 5, ${STRUCTURES.camp.name}, ${STRUCTURES.fire.name} raised, 1 broken thing set right, 1 thing made, 2 materials brought in.`);
  for (const bad of [null, 4, 'x', { gathered: 'a', raised: [7, '__proto__'] }]) assert.equal(sentence(readTally(bad)), '');
});
test('the unlocks the screens name are the ones the table holds', () => { for (const id of ['watch', 'grown', 'shapes', 'familiar']) assert.ok(UNLOCK_BY_ID[id]); });
