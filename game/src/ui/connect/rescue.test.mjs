import test from 'node:test';
import assert from 'node:assert/strict';
import { nextNote, purse } from './rescue.js';

const offer = { key: 'rift', title: 't', text: 'x', cost: 'c' }, hint = { kind: 'hint', text: 'h' };
test('a hint is said before the offer, and nothing is said while something stands in the way', () => {
  assert.equal(nextNote({ queue: [hint], offer, answered: new Set(), blocked: true }), null);
  assert.equal(nextNote({ queue: [hint], offer, answered: new Set(), blocked: false }), hint);
  assert.equal(nextNote({ queue: [], offer, answered: new Set(), blocked: false }).kind, 'offer');
});
test('an offer once answered is not shown again while the realm catches up', () => {
  assert.equal(nextNote({ queue: [], offer, answered: new Set(['rift']), blocked: false }), null);
  assert.equal(nextNote({ queue: [], offer: null, answered: new Set(), blocked: false }), null);
});
test('the purse names only what was paid', () => {
  assert.equal(purse({ gold: 50, shards: 2 }), '+50 gold · +2 Weave Shards');
  assert.equal(purse({ gold: 0, shards: 0 }), ''); assert.equal(purse({}), '');
});
