import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrameBudget } from '../src/core/frameBudget.js';
test('light shafts and motion blur go when resolution is spent, and return only when all of it is back', () => {
  const budget = createFrameBudget({ maxScale: 1, minScale: .5 });
  const run = (ms, until) => { for (let n = 0; n < 40000 && !until(); n++) budget.sample(ms); assert.ok(until()); };
  run(41, () => budget.scale < 1); assert.equal(budget.lean, false);
  run(41, () => budget.spent); assert.equal(budget.lean, true);
  run(16.6, () => budget.scale > .7); assert.equal(budget.lean, true);
  run(16.6, () => budget.scale === 1); assert.equal(budget.lean, false);
});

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

import { canvasPixelRatio, createFieldStats, fieldPixelRatio, LEGIBLE } from '../src/core/fieldStats.js';
import { TIERS } from '../src/core/quality.js';

test('4K and high-DPI field buffers stay bounded and still have room for dynamic relief', () => {
  for (const [tier, cap] of [[TIERS.low, 921600], [TIERS.medium, 1843200], [TIERS.high, 3686400], [TIERS.ultra, 6220800]]) {
    const r = fieldPixelRatio(tier, 3840, 2160, 3, tier.renderScale);
    assert.ok(3840 * 2160 * r * r <= cap + 1);
    assert.ok(fieldPixelRatio(tier, 3840, 2160, 3, .5) < r);
  }
  // A phone on low used to get three quarters of a CSS pixel: 292 x 633 stretched over a 1170 x 2532 screen.
  assert.ok(Math.abs(fieldPixelRatio(TIERS.low, 390, 844, 3, TIERS.low.renderScale) - 1.2) < 1e-9);
});

test('relief never goes below a legible picture, and the canvas stays put while it works', () => {
  for (const tier of Object.values(TIERS)) for (const [w, h, dpr] of [[1440, 810, 2], [1920, 1080, 1], [1280, 720, 1], [390, 844, 3], [3840, 2160, 1]]) {
    const full = fieldPixelRatio(tier, w, h, dpr, tier.renderScale), least = fieldPixelRatio(tier, w, h, dpr, .5), canvas = canvasPixelRatio(tier, w, h, dpr);
    assert.ok(least <= full && canvas >= full && canvas <= dpr + 1e-9, `${tier.name} ${w}x${h}@${dpr}`);
    assert.ok(w * h * least * least >= Math.min(LEGIBLE, w * h * Math.min(full, .9) ** 2) - 1, `${tier.name} ${w}x${h}@${dpr} falls to ${least}`);
  }
  const pixels = (tier, w, h, dpr) => w * h * fieldPixelRatio(tier, w, h, dpr, tier.renderScale) ** 2;
  // Where the discrete tiers have the pixels to spend, a common screen is drawn at its own resolution.
  assert.equal(fieldPixelRatio(TIERS.high, 1920, 1080, 1, 1), 1); assert.equal(fieldPixelRatio(TIERS.high, 2560, 1440, 1, 1), 1);
  const at = [TIERS.low, TIERS.medium, TIERS.high, TIERS.ultra].map((t) => pixels(t, 1440, 810, 2));
  assert.ok(at[0] >= 1280 * 720 - 1 && at.every((n, i) => !i || n > at[i - 1]), at.join(' < '));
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

test('a stable 60 Hz screen can recover detail without impossible 80 FPS samples', () => {
  const b = createFrameBudget();
  for (let i=0; i<6; i++) b.sample(48);
  assert.equal(b.scale,.84);
  for (let i=0; i<300; i++) b.sample(1000/60);
  assert.equal(b.scale,.84);
  for (let i=0; i<2700; i++) b.sample(1000/60);
  assert.equal(b.scale,1);
});

test('a single compile stall does not force relief but repeated dropped presents do', () => {
  const b = createFrameBudget();
  b.sample(900);
  for (let i=0; i<60; i++) b.sample(1000/60);
  assert.equal(b.scale,1);
  b.reset();
  for (let i=0; i<85; i++) b.sample(i%8===0 ? 1000/30 : 1000/60);
  assert.equal(b.scale,.92);
});

test('a screen held at 50 or 30 Hz keeps its picture: relief that buys nothing is handed back', () => {
  for (const beat of [20, 1000 / 30]) {
    const b = createFrameBudget(); let least = 1;
    for (let i = 0; i < 20000 / beat; i++) { b.sample(beat + (i % 3 - 1) * .4); least = Math.min(least, b.scale); }
    assert.ok(least < .8, 'relief is tried first'); assert.equal(b.scale, 1, `${beat.toFixed(0)} ms`); assert.ok(Math.abs(b.goal - beat) < .1);
    // Real trouble below the held beat still brings relief.
    for (let i = 0; i < 200; i++) b.sample(beat * 2); assert.ok(b.scale < .8);
  }
});

test('a held beat is questioned ever more rarely, and dropped as soon as frames come faster', () => {
  const b = createFrameBudget(); let falls = 0, before = 1;
  for (let i = 0; i < 20 * 60 * 50; i++) { b.sample(20); if (b.scale < 1 && before === 1) falls++; before = b.scale; }
  assert.ok(falls <= 4, `${falls} trials in twenty minutes`);
  for (let i = 0; i < 400; i++) b.sample(1000 / 60);
  assert.ok(Math.abs(b.goal - 1000 / 60) < 1e-9);
});

test('a graphics card that misses 60 Hz by half answers relief and is not mistaken for a slow screen', () => {
  // Double-buffered vsync: 21 ms of work at full size shows as 33 ms, and fits again below about .87.
  const b = createFrameBudget();
  for (let i = 0; i < 4000; i++) { const work = 4 + 17 * b.scale ** 2; b.sample(work < 1000 / 60 ? 1000 / 60 : 1000 / 30); }
  assert.ok(b.scale >= .72 && b.scale < .95, String(b.scale)); assert.ok(Math.abs(b.goal - 1000 / 60) < 1e-9);
});

test('fast screens are never asked for more than sixty', () => {
  for (const hz of [75, 90, 120, 144, 165]) { const b = createFrameBudget(); for (let i = 0; i < 4000; i++) b.sample(1000 / hz * (hz >= 120 && i % 7 === 0 ? 2 : 1)); assert.equal(b.scale, 1, `${hz} Hz`); }
});

test('a device that is still too slow at the lowest resolution gets a softer picture, and the tier below it always helps', () => {
  const run = (budget, ms, n) => { for (let i = 0; i < n; i++) budget.sample(ms); };
  const slow = createFrameBudget({ maxScale: .8 }); run(slow, 30, 60); assert.equal(slow.strained, false, 'not before the usual relief is used up');
  run(slow, 45, 900); assert.equal(slow.strained, true); run(slow, 15, 12000); assert.deepEqual([slow.strained, slow.scale], [false, .8]);
  const nearly = createFrameBudget({ maxScale: .8 }); run(nearly, 20.5, 6000); assert.equal(nearly.strained, false, 'almost sixty is not worth a soft picture');
  const software = createFrameBudget({ strained: true }); run(software, 10, 12000); assert.equal(software.strained, true, 'drawn by the processor: that does not change');
  for (const tier of Object.values(TIERS)) for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 1], [2560, 1440, 1]]) {
    const usual = fieldPixelRatio(tier, w, h, dpr, .5), least = fieldPixelRatio(tier, w, h, dpr, .5, true);
    assert.ok(least <= usual && w * h * least * least <= Math.max(w * h * (.5 / tier.renderScale) ** 2, 518400) + 1); if (tier.name === 'low') assert.ok(least ** 2 < usual ** 2 * .75, `${w}x${h}`);
  }
});
