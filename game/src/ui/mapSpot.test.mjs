import assert from 'node:assert/strict';
import test from 'node:test';
import { clearSpot } from './mapSpot.js';

test('the player marker stays on the player over open ground', () => {
  assert.deepEqual(clearSpot(200, 200, 14, [{ x: 300, y: 200, r: 20 }], [], 800, 400), { x: 200, y: 200 });
});

test('the player marker steps clear of a sanctuary, its shrine and its label, and stays on the map', () => {
  const icons = [{ x: 200, y: 200, r: 22 }, { x: 200, y: 160, r: 15 }], label = [120, 226, 280, 270];
  for (const [vw, vh] of [[800, 400], [260, 300]]) {
    const spot = clearSpot(204, 190, 14, icons, [label], vw, vh);
    for (const icon of icons) assert.ok(Math.hypot(spot.x - icon.x, spot.y - icon.y) >= icon.r + 14);
    assert.ok(spot.y + 14 <= label[1] || spot.y - 14 >= label[3] || spot.x + 14 <= label[0] || spot.x - 14 >= label[2]);
    assert.ok(spot.x > 14 && spot.x < vw - 14 && spot.y > 14 && spot.y < vh - 14);
  }
});

test('a full map gives no spot', () => {
  assert.equal(clearSpot(100, 100, 14, [{ x: 100, y: 100, r: 400 }], [], 200, 200), null);
});
