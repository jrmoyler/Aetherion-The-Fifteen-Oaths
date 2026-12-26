// Flight and hover state, stepped once a frame per airborne creature and read by creature-motion.js `soar`.
// Pure arithmetic over a small state object: no allocation after `newFlight`.

/** beat: wingbeats per second at cruise; glide: how much the beat relaxes when fast and level. */
export const FLIERS = Object.freeze({ drake: { beat: 1.45, glide: .6 }, raptor: { beat: 2.7, glide: .35 } });
/** bob: metres of rise and fall; rate: cycles per second; lean: how far it tips into its travel. */
export const HOVERERS = Object.freeze({ wraith: { bob: .07, rate: .55, lean: .16 }, wisp: { bob: .12, rate: .8, lean: .1 } });

export const canFly = (archetype) => !!FLIERS[archetype];
export const hovers = (archetype) => !!HOVERERS[archetype];

export function newFlight(archetype, seed = 0) {
  return { archetype, hover: hovers(archetype), k: 0, phase: seed * 6.283, amp: 1, bank: 0, pitch: 0, flare: 0, bob: 0, trail: 0, alt: 0, was: false, clock: seed * 10, vy: 0, lastY: null };
}

const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Advance one frame. input: { air, y, ground, speed (m/s over the ground), yawVel (rad/s), slow (boss wing rate) }.
 *   k      0 on the ground .. 1 in flight; take-off and landing run through it
 *   phase  wingbeat angle; amp its depth (shallow in a glide, deep in a climb or the flare)
 *   bank   roll into the turn; pitch nose down in a dive (+), up in a climb (-)
 *   flare  1 as it lands or brakes at the bottom of a dive, falling to 0
 *   trail  lagged turn the tail follows
 */
export function stepFlight(f, input, dt) {
  if (!(dt > 0)) return f;
  const y = input.y ?? 0, alt = Math.max(0, y - (input.ground ?? 0));
  const vyNow = f.lastY == null ? 0 : (y - f.lastY) / dt; f.lastY = y;
  f.vy = damp(f.vy, clamp(vyNow, -20, 20), 8, dt); f.alt = alt; f.clock += dt;
  const speed = input.speed ?? 0, yawVel = input.yawVel ?? 0;
  if (f.hover) {
    const h = HOVERERS[f.archetype];
    f.k = 1; f.bob = h.bob * Math.sin(f.clock * h.rate * 6.283) + h.bob * .35 * Math.sin(f.clock * h.rate * 2.3 * 6.283 + 1.3);
    f.pitch = damp(f.pitch, clamp(speed * .03, 0, h.lean), 4, dt); f.bank = damp(f.bank, clamp(-yawVel * .12, -h.lean, h.lean), 4, dt);
    return f;
  }
  const spec = FLIERS[f.archetype]; if (!spec) return f;
  // The flag decides; height alone also counts, so a flier still looks right on a sim that sends y without `air`.
  const air = input.air === true ? alt > .1 || f.vy > .5 || !f.was : input.air == null && alt > .9;
  if (f.was && !air && f.k > .35) f.flare = 1;            // touching down: brake
  if (air && alt < 2.2 && f.vy < -2.5) f.flare = Math.max(f.flare, clamp((-f.vy - 2.5) / 5, 0, 1)); // pulling out of a dive
  f.was = air;
  f.k = damp(f.k, air ? 1 : 0, air ? 2.6 : 4.2, dt);
  f.flare = Math.max(0, f.flare - dt / .55);
  const climb = clamp(f.vy / 4, -1, 1), level = 1 - Math.abs(climb);
  const glide = clamp((speed - 4) / 6, 0, 1) * level * spec.glide;
  f.amp = damp(f.amp, clamp(1 - glide + .45 * Math.max(0, climb) + .6 * f.flare, .3, 1.6), 5, dt);
  f.phase += dt * 6.283 * spec.beat * (input.slow ? .72 : 1) * (1 + .35 * Math.max(0, climb) + .5 * f.flare - .3 * glide);
  if (f.phase > 6283) f.phase -= 6283;
  f.bank = damp(f.bank, clamp(-yawVel * .34, -.6, .6) * f.k, 5, dt);
  f.trail = damp(f.trail, clamp(yawVel, -3, 3), 2.2, dt);
  f.pitch = damp(f.pitch, clamp(Math.atan2(-f.vy, Math.max(3, speed)), -.5, .8) * f.k, 4, dt);
  return f;
}

/** Opacity and radius factor of the shadow on the ground far below: it spreads and softens with height. */
export function altitudeShadow(alt) {
  const lift = clamp((alt - .6) / 2.4, 0, 1);
  return { opacity: lift * clamp(1 - alt / 40, .22, 1) * .5, spread: 1 + clamp(alt / 14, 0, 1) * .9 };
}
