// Continuous world-space fields. Coordinates are metres, t is elapsed seconds.
// Pass a scratch object to sample the vector fields without per-frame allocations.
import { lavaAt, waterLevelAt, MARSH_LEVEL } from './terrain.js';

export function windAt(x, z, t, out = {}) {
  const gust = Math.sin(.017 * x + .011 * z - .79 * t);
  out.x = 3.1 + 1.6 * Math.sin(.007 * z - .27 * t) + .9 * gust;
  out.z = 1.2 * Math.cos(.009 * x - .21 * t) + .6 * gust;
  return out;
}

export function currentAt(x, z, t, out = {}) {
  // Broad eddies with a slow incoming tide. Sheltered pools have much less drift.
  const shelter = waterLevelAt(x, z) === MARSH_LEVEL ? .18 : 1;
  out.x = shelter * (.34 * Math.cos(.026 * z - .15 * t) + .13 * Math.sin(.08 * t));
  out.z = shelter * (.29 * Math.sin(.026 * x + .13 * t) + .08 * Math.cos(.08 * t));
  return out;
}

// Two crossing gravity waves, with angular frequency sqrt(g * wave number).
export function waveHeightAt(x, z, t) {
  const swell = .085 * Math.sin(.41 * x + .18 * z - 2.1 * t)
    + .045 * Math.sin(.23 * x - .76 * z - 2.79 * t);
  return waterLevelAt(x, z) === MARSH_LEVEL ? .18 * swell : swell;
}

// Updraft acceleration in m/s². Even the hottest vent cannot suspend a player.
export function thermalAt(x, z, lava = lavaAt(x, z)) {
  return 9 * lava;
}

export const SWIM_DEPTH = 1.2;
export const FLOAT_RATIO = .6;
export const MOLTEN_THRESHOLD = .55;
