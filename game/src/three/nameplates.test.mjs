import test from 'node:test';
import assert from 'node:assert/strict';
import { clearOf, declutter } from './nameplates.js';
const box = (id, x, y, d, target = false) => ({ id, x, y, w: 80, h: 18, d, target });
const ids = (list) => [...declutter(list)].map((b) => b.id).sort();
test('names apart are all kept', () => assert.deepEqual(ids([box('a', 100, 100, 5), box('b', 200, 100, 9), box('c', 100, 130, 9)]), ['a', 'b', 'c']));
test('the nearer of two names on one spot is kept', () => assert.deepEqual(ids([box('far', 110, 104, 20), box('near', 100, 100, 5)]), ['near']));
test('the target is never hidden by a nearer name', () => assert.deepEqual(ids([box('near', 100, 100, 5), box('t', 110, 104, 20, true)]), ['t']));
test('a name slips under a panel it touches and leaves when it would have to go far', () => {
  const panel = { left: 0, right: 200, top: 0, bottom: 90 };
  assert.equal(clearOf({ x: 100, y: 95, w: 80, h: 18 }, [panel]), 108);
  assert.equal(clearOf({ x: 100, y: 40, w: 80, h: 18 }, [panel]), null);
  assert.equal(clearOf({ x: 400, y: 40, w: 80, h: 18 }, [panel]), 40);
});
