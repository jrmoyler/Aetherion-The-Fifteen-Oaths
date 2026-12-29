// Physical pixel budgets. CSS and touch coordinates stay full size.
// Cap *before* applying dynamic relief so even a 4K screen can scale down.
const PIXELS = { low: 921600, medium: 1843200, high: 3686400, ultra: 6220800 };
const CEILING = { low: 1.5, medium: 1.75, high: 2, ultra: 2 };
// The canvas itself: the scene is scaled up to this by the last pass (three/upscale.js), not by the browser.
const CANVAS = { low: 2073600, medium: 4147200, high: 8294400, ultra: 8294400 };
// Relief stops at 960 x 540, or at nine tenths of a CSS pixel on a small screen: below that faces and signs dissolve.
export const LEGIBLE = 518400;
// Unless even that is too much for the device: then a soft picture that moves is worth more than a sharp one that does not.
export const STRAINED = 248832;
const fit = (pixels, width, height) => Math.sqrt(pixels / Math.max(1, width * height));
export function fieldPixelRatio(quality, width, height, dpr, scale, strained = false) {
  const full = Math.min(Math.min(dpr || 1, CEILING[quality.name]) * quality.renderScale, fit(quality.handheld ? Math.min(PIXELS[quality.name], 1152000) : PIXELS[quality.name], width, height));
  return Math.max(Math.min(full, strained ? .65 : .9, fit(strained ? STRAINED : LEGIBLE, width, height)), full * (scale / quality.renderScale));
}
/** Pixel ratio of the canvas. It does not move with dynamic relief. */
export function canvasPixelRatio(quality, width, height, dpr) {
  return Math.max(fieldPixelRatio(quality, width, height, dpr, quality.renderScale), Math.min(dpr || 1, fit(quality.handheld ? 1440000 : CANVAS[quality.name], width, height)));
}

// Ring buffer includes long stalls. Only foreground gameplay calls record().
// Sorting happens when Settings opens, never in the rendering loop.
export function createFieldStats(size = 1800) {
  const samples = new Float32Array(size);
  let cursor = 0, count = 0;
  return {
    record(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return;
      samples[cursor] = ms;
      cursor = (cursor + 1) % size;
      count = Math.min(size, count + 1);
    },
    snapshot() {
      if (!count) return null;
      const frames = samples.slice(0, count).sort();
      let total = 0, stalls = 0;
      for (const ms of frames) { total += ms; if (ms >= 50) stalls++; }
      return {
        frames: count, seconds: total / 1000, fps: count * 1000 / total,
        p95: frames[Math.ceil(count * .95) - 1], stalls,
      };
    },
  };
}
