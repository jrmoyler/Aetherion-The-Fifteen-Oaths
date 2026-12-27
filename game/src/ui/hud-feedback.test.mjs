import test from 'node:test';
import assert from 'node:assert/strict';
import { rarityTier, levelGains, questTransition, barDelta, conTier, xpLabel, tipAt, LOADING_TIPS, riftMarkers } from './hud-feedback.js';

test('rarity collapses onto four presentation tiers', () => {
  assert.equal(rarityTier('common'), 'common');
  assert.equal(rarityTier('Uncommon'), 'common');
  assert.equal(rarityTier('rare'), 'rare');
  assert.equal(rarityTier('epic'), 'epic');
  assert.equal(rarityTier('relic'), 'legendary');
  assert.equal(rarityTier(undefined), 'common');
  assert.equal(rarityTier('mystery'), 'common');
});

test('level gains parse the class growth line', () => {
  assert.deepEqual(levelGains('+18 health · +8 mana'), [{ value: '+18', label: 'Health' }, { value: '+8', label: 'Mana' }]);
  assert.deepEqual(levelGains('Your covenant deepens.'), []);
  assert.deepEqual(levelGains(undefined), []);
});

test('quest transitions distinguish new, progress, step and completion', () => {
  assert.equal(questTransition(null, { id: 'a' }), 'new');
  assert.equal(questTransition({ progress: 1 }, { progress: 2 }), 'progress');
  assert.equal(questTransition({ progress: 2 }, { progress: 2 }), null);
  assert.equal(questTransition({ done: false }, { done: true }), 'done');
  assert.equal(questTransition({ done: true }, { done: true }), null);
  assert.equal(questTransition({ chapter: 'C', storyStep: 1 }, { chapter: 'C', storyStep: 2 }), 'step');
  assert.equal(questTransition({ chapter: 'C', storyStep: 5, storyTotal: 5 }, { chapter: 'C', storyStep: 5, storyTotal: 5, done: true }), 'chapterDone');
  assert.equal(questTransition({}, null), null);
});

test('bar deltas ignore regen trickle but catch hits and heals', () => {
  assert.equal(barDelta(0.5, 0.52), null);
  assert.equal(barDelta(0.5, 0.6), 'gain');
  assert.equal(barDelta(0.5, 0.45), 'loss');
  assert.equal(barDelta(NaN, 0.4), null);
});

test('con tiers follow the level gap', () => {
  assert.equal(conTier(5, 9), 'deadly');
  assert.equal(conTier(5, 6), 'tough');
  assert.equal(conTier(5, 5), 'even');
  assert.equal(conTier(5, 1), 'trivial');
  assert.equal(conTier(5, '?'), 'even');
});

test('xp labels and tips are stable', () => {
  assert.equal(xpLabel(1234.4), '+1,234 XP');
  assert.equal(xpLabel(-3), '+0 XP');
  assert.equal(tipAt('kbm', 0), LOADING_TIPS.kbm[0]);
  assert.equal(tipAt('touch', LOADING_TIPS.touch.length + 1), LOADING_TIPS.touch[1]);
  assert.equal(tipAt('gamepad', -1), LOADING_TIPS.gamepad.at(-1));
});

test('rift markers tolerate missing or malformed input', () => {
  assert.deepEqual(riftMarkers(undefined), []);
  assert.deepEqual(riftMarkers([{ id: 1, x: 2, z: 3, tier: 9 }, { id: 2, x: NaN, z: 0 }, null]), [{ id: 1, x: 2, z: 3, tier: 5, active: true }]);
  assert.equal(riftMarkers([{ id: 1, x: 0, z: 0, active: false }])[0].active, false);
});
