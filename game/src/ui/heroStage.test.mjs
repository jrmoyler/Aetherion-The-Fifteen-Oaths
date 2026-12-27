import test from 'node:test';
import assert from 'node:assert/strict';
import { playedAgo, stageOf, wantsLore } from './heroStage.js';
import * as lore from '../../../shared/saga/index.js';

test('the title says where a saved hero is, not where every story starts', () => {
  const s = stageOf({ quests: [{ id: 'bounty', title: 'x' }, { chapter: 'No Single Witness', title: 'T', storyStep: 3, storyTotal: 4, text: 'One. Two. Three.' }] });
  assert.deepEqual(s, { head: 'No Single Witness · Step 3 of 4', text: 'One. Two.' });
});
test('a hero past the campaign is described by the tale they follow, once its title is known', () => {
  const id = lore.MAIN[0].id, save = { quests: [], chainStep: 9, saga: { tracked: id, active: { [id]: {} } } };
  assert.equal(wantsLore(save), true); assert.equal(stageOf(save).head, 'Oathbound'); assert.ok(stageOf(save, lore).head.includes(lore.MAIN[0].title));
  assert.equal(wantsLore({ quests: [{ chapter: 'A' }] }), false);
});
test('old and odd saves still get a line', () => { for (const s of [null, {}, { quests: 3 }, { quests: [null] }]) { assert.ok(stageOf(s).head); wantsLore({ ...s, quests: [] }); } });
test('when it was last played', () => {
  const now = 1e12, m = 60_000;
  assert.equal(playedAgo(now, now), 'Played just now'); assert.equal(playedAgo(now - 5 * m, now), 'Played 5 minutes ago');
  assert.equal(playedAgo(now - 60 * m, now), 'Played 1 hour ago'); assert.equal(playedAgo(now - 3 * 1440 * m, now), 'Played 3 days ago');
  assert.equal(playedAgo(0, now), ''); assert.match(playedAgo(now - 60 * 1440 * m, now), /^Played \d+ \w+ \d{4}$/);
});
