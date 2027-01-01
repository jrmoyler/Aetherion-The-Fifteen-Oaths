/** Intervals a display can be held to that no amount of relief will shorten: 50 Hz panels, 40 Hz handhelds, and the
 * 30 Hz a phone falls back to in low-power mode. */
const HELD = [20, 25, 1000 / 30];

/** Measure foreground presentation intervals, not simulation time. A vsync-capped
 * display cannot report spare headroom as FPS above its refresh rate. */
export function createFrameBudget({ maxScale = 1, minScale = Math.min(0.5, maxScale), targetMs = 1000 / 60, strained = false } = {}) {
  let scale = maxScale, elapsed = 0, frames = 0, stable = 0, missed = 0, severe = 0, bounded = 0, lean = false, plight = 0; const born = strained;
  // The interval being aimed for. It is the target, unless the screen has shown that it presents no faster than `goal`.
  let goal = targetMs, held = 0, beat = 0, wait = 40, doubt = 0;
  const steady = HELD.map(() => 0);
  function clear() { elapsed = frames = missed = severe = bounded = 0; steady.fill(0); }
  /** The held interval nearly every frame of this window landed on, or 0. */
  function lockedAt() { const n = steady.findIndex((count) => count >= frames * .92); return n < 0 ? 0 : HELD[n]; }
  return {
    get scale() { return scale; },
    /** Nothing left to give: the picture is as coarse as it is allowed to get. */
    get spent() { return scale <= minScale; },
    /** The dear extras (light shafts, soft distance, motion blur) are off: from the moment resolution is spent until all of it is back,
     * so that they never flicker at the edge. */
    get lean() { return lean; },
    /** Even that did not help for a while: the floor of the resolution drops, and contact shadows and bloom go too.
     * A device that draws in software starts here. */
    get strained() { return strained; },
    /** Frame interval in ms the budget is working towards. */
    get goal() { return goal; },
    reset() { clear(); stable = 0; },
    sample(ms) {
      if (!Number.isFinite(ms) || ms <= 0 || ms > 1000) return null;
      elapsed += ms; frames++;
      bounded += Math.min(ms, goal * 1.5);
      if (ms > goal * 1.35) missed++;
      if (ms > goal * 2) severe++;
      for (let n = 0; n < HELD.length; n++) if (Math.abs(ms - HELD[n]) < HELD[n] * .07) steady[n]++;
      // Six truly slow draws merit relief before the usual 1.5 second window.
      if (frames < 6 || (elapsed < 1500 && severe < 6)) return null;
      const average = elapsed / frames, late = missed / frames, cost = bounded / frames, locked = lockedAt();
      clear();
      let next = scale;
      if (goal > targetMs) {
        // Holding a slower beat. A faster window means the limit is gone; otherwise ask again now and then, ever more rarely.
        if (average < goal * .94) { goal = targetMs; doubt = 0; } else if (--held <= 0) { goal = targetMs; wait = Math.min(wait * 4, 2400); }
      }
      // One shader compilation after travel should not change the resolution.
      if (late >= .1 || cost > goal * 1.15) {
        // The same locked beat before and after giving up half the pixels: it is the screen's, not ours. Take the picture back.
        doubt = locked && locked === beat ? doubt + 1 : 0; beat = locked;
        if (locked > goal * 1.15 && doubt >= 3 && scale <= Math.max(minScale, maxScale - .24)) {
          goal = locked; held = wait; doubt = stable = 0; next = maxScale;
        } else next = Math.max(minScale, scale - (average > goal * 2 ? .16 : .08));
        stable = 0;
      } else if (average <= goal * 1.025 && late < .02) {
        if (++stable >= 6) { next = Math.min(maxScale, scale + .04); stable = 0; }
      } else stable = 0;
      const was = strained;
      plight = scale <= minScale && average > goal * 1.35 ? plight + 1 : 0;
      if (plight >= 3) strained = true; else if (strained && !born && next >= maxScale) strained = false;
      if (next === scale && was === strained) return null;
      scale = Number(next.toFixed(2)); lean = scale <= minScale || (lean && scale < maxScale); return scale;
    },
  };
}
