// What the board and its tag say in every state of a day. node --test src/ui/daily.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u, c, n) { return u.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : n(u, c); }`));
const { runText, tagText, underWeek } = await import('./daily.js');
const day = (o = {}) => ({ taken: false, streak: 3, best: 3, owed: 0, back: false, rested: false, tasks: [{ n: 0, of: 1 }, { n: 0, of: 3 }, { n: 0, of: 4 }], ...o });

test('the tag asks once, counts quietly, and goes when the work is done', () => {
  assert.equal(tagText(day()), 'Board');
  assert.equal(tagText(day({ taken: true, tasks: [{ n: 1, of: 1 }, { n: 2, of: 3 }, { n: 0, of: 4 }] })), '1 of 3');
  assert.equal(tagText(day({ taken: true, tasks: [{ n: 1, of: 1 }, { n: 3, of: 3 }, { n: 4, of: 4 }] })), null);
});
test('a broken run is met with a welcome and the best that still stands', () => {
  assert.match(underWeek(day({ back: true, streak: 0, best: 12 })), /^Welcome back.*12 days.*still stands/);
  assert.match(underWeek(day({ rested: true })), /rest day/); assert.match(underWeek(day({ owed: 2 })), /caught up/);
  for (const d of [day(), day({ back: true }), day({ rested: true }), day({ owed: 1 }), day({ best: 9 })]) assert.doesNotMatch(underWeek(d), /hurry|lose|last chance|only|expire|!/i);
  assert.equal(runText(12), '12 days running'); assert.equal(runText(0), 'A new run');
});
