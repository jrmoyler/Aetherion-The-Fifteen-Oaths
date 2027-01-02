import test from 'node:test';
import assert from 'node:assert/strict';
import { MATTER, KINDS, recordOf } from '../../../../shared/meetings.js';
import { CRY, DOES, PAIRS, title, wordsOf } from './meetingWords.js';

test('every pair of the canon has its own words, both ways, in plain short lines', () => {
  const want = new Set(); for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) want.add(recordOf(i, j).slice(12));
  assert.deepEqual([...PAIRS].sort(), [...want].sort()); const seen = new Set();
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) {
    const w = wordsOf(i, j); assert.ok(w.line && w.ends && w.use, `${i} on ${j}`); assert.ok(!seen.has(w.line), w.line); seen.add(w.line);
    assert.ok(w.line.length < 130 && /[.]$/.test(w.line) && /[.]$/.test(w.ends) && !/[.]$/.test(w.use), w.line); assert.ok(!/\b(authored|bounded|parcel|anchor point|volume)\b|—/.test(w.line), w.line);
  }
  assert.equal(seen.size, 225); for (const k of Object.keys(KINDS)) assert.ok(DOES[k] && CRY[k].length < 18); assert.equal(title(0), 'Fire'); assert.equal(MATTER.length, 15);
});
