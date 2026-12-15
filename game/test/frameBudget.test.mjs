import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrameBudget } from '../src/core/frameBudget.js';
test('sustained slow frames lower scale within bounds, fast recovery is deliberately slower', () => {
  const b = createFrameBudget();
  for(let i=0;i<2000;i++) b.sample(40);
  assert.equal(b.scale,0.5);
  for(let i=0;i<300;i++) b.sample(10);
  assert.equal(b.scale,0.5);
  for(let i=0;i<14000;i++) b.sample(10);
  assert.equal(b.scale,1);
});
test('background gaps and invalid samples do not degrade resolution', () => {
  const b = createFrameBudget({maxScale:0.6});
  for(let i=0;i<1000;i++) { b.sample(Infinity); b.sample(4000); b.sample(-10); }
  assert.equal(b.scale,0.6);
  b.reset(); assert.equal(b.scale,0.6);
});
test('sustained casting stalls trigger relief even below four frames per second', () => {
  const budget = createFrameBudget();
  for (let frame = 0; frame < 6; frame++) budget.sample(310);
  assert.equal(budget.scale, .84);
});

import { createFieldStats, fieldPixelRatio } from '../src/core/fieldStats.js';
import { TIERS } from '../src/core/quality.js';

test('4K and high-DPI field buffers stay bounded and still have room for dynamic relief', () => {
  for (const [tier, cap] of [[TIERS.low, 921600], [TIERS.medium, 1440000], [TIERS.high, 2560000], [TIERS.ultra, 4147200]]) {
    const r = fieldPixelRatio(tier, 3840, 2160, 3, tier.renderScale);
    assert.ok(3840 * 2160 * r * r <= cap + 1);
    assert.ok(fieldPixelRatio(tier, 3840, 2160, 3, .5) < r);
  }
  assert.equal(fieldPixelRatio(TIERS.low, 390, 844, 3, .6), .75);
});

test('field timings include real stalls and age out old frames', () => {
  const stats = createFieldStats(20);
  for (const ms of [NaN, Infinity, 0, -1]) stats.record(ms);
  assert.equal(stats.snapshot(), null);
  stats.record(1500);
  for (let i = 0; i < 18; i++) stats.record(16);
  stats.record(50);
  assert.equal(stats.snapshot().p95, 50);
  assert.equal(stats.snapshot().stalls, 2);
  stats.record(16);
  assert.equal(stats.snapshot().stalls, 1);
  assert.equal(stats.snapshot().p95, 16);
  assert.equal(stats.snapshot().frames, 20);
});
