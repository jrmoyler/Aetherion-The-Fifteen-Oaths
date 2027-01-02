import test from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_FX } from './fx-palette.js';
import { createStatusMark, STATUS_LOOKS } from './fx-status.js';

test('every status has a mark of its own, which comes at once, stays near the body and is thinned on request', () => {
  assert.deepEqual([...STATUS_LOOKS].sort(), Object.keys(STATUS_FX).sort());
  const shapes = new Set(), c = { form: { mid: [1, 1, 1], core: [1, 1, 1] } };
  for (const kind of STATUS_LOOKS) {
    const count = (thin) => { const made = [], m = createStatusMark({ spawn: (...a) => made.push(a) }, kind, c, thin); m.update(1 / 60, { x: 5, y: 2, z: 3 }, 1.8, .45); assert.ok(made.length, `${kind} waits`); for (let i = 0; i < 120; i++) m.update(1 / 60, { x: 5, y: 2, z: 3 }, 1.8, .45); return made; };
    const all = count(1), few = count(3); assert.ok(all.length < 26 && few.length < all.length, `${kind} ${all.length} ${few.length}`); shapes.add(`${all[0][0]}|${all[0][1]}|${all.length}`);
    for (const a of all) { assert.ok(a.slice(0, 25).every((v) => Array.isArray(v) || Number.isFinite(v)), kind); assert.ok(Math.hypot(a[2] - 5, a[4] - 3) < 1.6 && a[3] >= 2 && a[3] < 4.6, `${kind} strays`); }
  }
  assert.ok(shapes.size >= 14, `too many alike: ${shapes.size}`);
});
