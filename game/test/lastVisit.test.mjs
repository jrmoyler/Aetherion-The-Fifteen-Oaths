import test from 'node:test';
import assert from 'node:assert/strict';
import { cutVisits, forgiveVisits, noteVisit } from '../src/core/lastVisit.js';
import { spare, TIERS } from '../src/core/quality.js';

const shelf = () => { const kept = new Map(); return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) }; };
const page = () => { const window = new EventTarget(), document = new EventTarget(); document.hidden = false; return { window, document }; };

test('only a visit that was cut off while on screen is counted', () => {
  const storage = shelf(); assert.equal(cutVisits(storage), 0);
  let at = page(); noteVisit({ ...at, storage }); at.window.dispatchEvent(new Event('pagehide')); assert.equal(cutVisits(storage), 0, 'left by itself');
  at = page(); noteVisit({ ...at, storage }); at.document.hidden = true; at.document.dispatchEvent(new Event('visibilitychange')); assert.equal(cutVisits(storage), 0, 'closed in the background');
  at = page(); noteVisit({ ...at, storage })(); assert.equal(cutVisits(storage), 0, 'ended');
  noteVisit({ ...page(), storage }); assert.equal(cutVisits(storage), 1); assert.equal(cutVisits(storage), 1, 'counted once');
  noteVisit({ ...page(), storage }); assert.equal(cutVisits(storage), 2);
  forgiveVisits(storage); assert.equal(cutVisits(storage), 0);
});
test('storage that refuses does not stop the game', () => {
  const no = () => { throw new Error('refused'); }, storage = { getItem: no, setItem: no, removeItem: no };
  assert.equal(cutVisits(storage), 0); forgiveVisits(storage); noteVisit({ ...page(), storage })();
});
test('a phone is spared after one cut, a computer after two, whatever tier was chosen', () => {
  const chosen = { ...TIERS.high };
  assert.equal(spare(chosen, 0, true), chosen); assert.equal(spare(chosen, 1, false), chosen);
  for (const tier of [spare(chosen, 1, true), spare(chosen, 2, false)]) { assert.equal(tier.name, 'low'); assert.equal(tier.spared, true); assert.equal(tier.handheld, true); assert.ok(tier.renderScale < TIERS.low.renderScale); }
});
