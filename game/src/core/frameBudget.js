/** Measure foreground presentation intervals, not simulation time. A vsync-capped
 * display cannot report spare headroom as FPS above its refresh rate. */
export function createFrameBudget({ maxScale = 1, minScale = Math.min(0.5, maxScale), targetMs = 1000 / 60 } = {}) {
  let scale = maxScale, elapsed = 0, frames = 0, stable = 0, missed = 0, severe = 0, bounded = 0;
  function clear() { elapsed = frames = missed = severe = bounded = 0; }
  return {
    get scale() { return scale; },
    reset() { clear(); stable = 0; },
    sample(ms) {
      if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) return null;
      elapsed += ms; frames++;
      bounded += Math.min(ms, targetMs * 1.5);
      if (ms > targetMs * 1.35) missed++;
      if (ms > targetMs * 2) severe++;
      // Six truly slow draws merit relief before the usual 1.5 second window.
      if (frames < 6 || (elapsed < 1500 && severe < 6)) return null;
      const average = elapsed / frames, late = missed / frames, cost = bounded / frames;
      clear();
      let next = scale;
      // One shader compilation after travel should not change the resolution.
      if (late >= .1 || cost > targetMs * 1.15) {
        next = Math.max(minScale, scale - (average > targetMs * 2 ? .16 : .08));
        stable = 0;
      } else if (average <= targetMs * 1.025 && late < .02) {
        if (++stable >= 6) { next = Math.min(maxScale, scale + .04); stable = 0; }
      } else stable = 0;
      if (next === scale) return null;
      scale = Number(next.toFixed(2)); return scale;
    },
  };
}
