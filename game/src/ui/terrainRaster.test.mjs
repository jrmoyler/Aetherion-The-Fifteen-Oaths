import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier.startsWith('@shared/')) return nextResolve(new URL(`../../../shared/${specifier.slice(8)}`, import.meta.url).href, context); return nextResolve(specifier, context); } });
const { rasterize } = await import('./terrainRaster.js');
const { ROUTE_SEGMENTS } = await import('./mapData.js');
const sheet = (x, z, mpp, w, h) => ({ w, h, ...rasterize({ minX: x - w * mpp / 2, maxZ: z + h * mpp / 2, mpp, w, h, ink: true }) });
const light = (s, k) => s.rgba[k * 4] * .3 + s.rgba[k * 4 + 1] * .59 + s.rgba[k * 4 + 2] * .11;

test('the coast line is shared by the pixels on both sides of the waterline, so it has no steps', () => {
  const s = sheet(-1250, -1700, 2, 200, 120);
  let shore = 0, soft = 0; const tones = new Set();
  for (let k = s.w; k < s.w * (s.h - 1); k++) if (s.heights[k] < 0 && s.heights[k - s.w] >= 0) {
    shore++; tones.add(Math.round(light(s, k) / 4));
    if (s.rgba[k * 4 + 1] < 100) soft++; // open shallows are never this dark: part of the line lies here
  }
  assert.ok(shore > 100, 'the sheet crosses a coast');
  assert.ok(soft > shore * .8, `${soft} of ${shore} water pixels at the shore carry the line`);
  assert.ok(tones.size > 6, `the line has ${tones.size} weights`);
});

test('no road embankment smears a dark band across the ground', () => {
  for (const { a, b } of ROUTE_SEGMENTS.slice(0, 8)) {
    const s = sheet((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2, 90, 70);
    let ground = 0, dark = 0;
    for (let k = 0; k < s.w * s.h; k++) if (s.heights[k] > 2) { ground++; if (light(s, k) < 62) dark++; }
    if (ground) assert.ok(dark < ground * .02, `${(100 * dark / ground).toFixed(1)}% of the ground by ${a} is near black`);
  }
});
