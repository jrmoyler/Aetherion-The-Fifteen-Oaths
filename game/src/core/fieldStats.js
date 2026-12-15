// Physical drawing-buffer budgets. CSS and touch coordinates stay full size.
// Cap *before* applying dynamic relief so even a 4K screen can scale down.
const PIXELS = { low: 921600, medium: 1440000, high: 2560000, ultra: 4147200 };
export function fieldPixelRatio(quality, width, height, dpr, scale) {
  const ceiling = Math.min(dpr || 1, quality.name === 'low' ? 1.25 : 1.75);
  const budget = Math.sqrt(PIXELS[quality.name] / Math.max(1, width * height));
  return Math.min(ceiling * quality.renderScale, budget) * (scale / quality.renderScale);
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
