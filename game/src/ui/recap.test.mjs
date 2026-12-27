import test from 'node:test';
import assert from 'node:assert/strict';
import { opening, recapOf, suggestion } from './recapLogic.js';

const quest = { id: 's', chapter: 'The Broken Ward', objective: 'Speak with Ila', text: 'One. Two! Three.', waypoint: { x: 30, z: 40 } };
test('the recap names the place, the next step with its distance, and two sentences of story', () => {
  const r = recapOf({ quests: new Map([['s', quest]]), realm: { name: 'Oath of Daybreak' }, level: 3, pos: { x: 0, z: 0 }, you: {} });
  assert.equal(r.where, 'Oath of Daybreak · Level 3'); assert.equal(r.next, 'Speak with Ila, 50 m away'); assert.equal(r.happened, 'One. Two!');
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

test('every Oath has something to remember at every step, and what was chosen is named', async () => {
  const { soFar } = await import('./storySoFar.js'), { OATHS } = await import('../../../shared/oaths.js');
  for (const o of OATHS) for (const cls of ['ninja', 'sorcerer']) for (const wardDecision of ['relief', 'evidence']) {
    const seen = new Set();
    for (let at = 1; at <= 16; at++) {
      const you = { campaignStep: Math.min(8, at), wardDecision: at > 4 ? wardDecision : null, campaignComplete: at === 16 };
      const r = soFar({ you, quests: at > 7 && at < 16 ? [{ id: `chain-${o.id}-${at - 7}`, step: at - 7 }] : [], oath: o.id, cls });
      for (const line of [r.happened, r.chose]) { assert.ok(line.length > 20 && line.length < 200, `${o.id} ${at}: ${line}`); assert.doesNotMatch(line, /undefined|null|NaN|\.\.|  /); }
      if (at > 4) assert.match(r.chose, wardDecision === 'relief' ? /people on the road/ : /evidence/);
      seen.add(r.happened);
    }
    assert.equal(seen.size, 16, 'each step says something new');
  }
});
test('after the campaign the last tale and the last decision in one are named', async () => {
  const lore = await import('../../../shared/saga/index.js'), { soFar } = await import('./storySoFar.js');
  const q = lore.QUESTS.find((k) => k.steps.some((s) => s.do === 'choose')), step = q.steps.find((s) => s.do === 'choose'), opt = Object.keys(step.opts)[0];
  const r = soFar({ you: { campaignComplete: true, wardDecision: 'relief', saga: { done: [q.id], choices: { [step.key]: opt } } }, oath: 'oath-09', lore });
  assert.ok(r.happened.includes(q.title)); assert.ok(r.chose.includes(step.opts[opt].label.replace(/[.!?]$/, '')));
});
