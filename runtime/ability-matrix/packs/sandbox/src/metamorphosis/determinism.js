/**
 * Deterministic primitives shared by every Metamorphosis module.
 * Reuses Genesis' canonical serialisation and FNV hash so state hashes are
 * produced the same way across the three Phase II systems.
 */
import { canonicalStringify, fnv1a32 } from '../world/genesis/materials.js';

export { canonicalStringify, fnv1a32 };

export const snap = n => Math.round(n * 1000) / 1000;
export const clampInt = (n, min, max) => Math.max(min, Math.min(max, Math.round(n)));
export const clamp01 = n => Math.max(0, Math.min(1, n));
export const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Hash an arbitrary value canonically. */
export function hashOf(value) {
  return fnv1a32(canonicalStringify(value));
}

/** Seed a 32-bit state from strings and numbers. */
export function seedFrom(...parts) {
  return parseInt(fnv1a32(parts.map(String).join('|')), 16) >>> 0 || 0x9e3779b9;
}

/**
 * Mulberry32 step on an explicit state. Returns [value01, nextState].
 * Instances carry their own state, so child identity and chance rolls do not
 * depend on how many other instances exist or on frame timing.
 */
export function nextRandom(state) {
  let t = (state + 0x6d2b79f5) >>> 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** Integer split of `total` into `n` shares by weights; shares sum exactly to total. */
export function splitInteger(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return weights.map(() => 0);
  const raw = weights.map(w => Math.floor((total * w) / sum));
  let rest = total - raw.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0; i = (i + 1) % raw.length, rest--) raw[i]++;
  return raw;
}

export function rotate(dir, radians) {
  const c = Math.cos(radians), s = Math.sin(radians);
  return [snap(dir[0] * c - dir[1] * s), snap(dir[0] * s + dir[1] * c)];
}

export function normalize2(x, z) {
  const len = Math.hypot(x, z);
  return len > 1e-9 ? [snap(x / len), snap(z / len)] : [0, 1];
}
