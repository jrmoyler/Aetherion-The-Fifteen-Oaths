// Where and when a move does its harm, for whoever draws it. Pure. The numbers are the simulation's own
// (shared/sim/combat.js resolveAbility); fx-facts.test.js casts every technique in the real one and compares, so a
// change of balance there cannot leave the picture behind.
export const ZONE_MIN = 1.5, NOVA_MIN = 4, LANE_MIN = .8, NOVA_DELAY = .1, ZONE_DELAY = .25;
const QUIET = new Set(['stance', 'counter']);   // wait for a blow, harm nothing by themselves

/** How often a move strikes, and the seconds between. */
export const beatsOf = (ab) => ({ count: ab?.family === 'weave' ? 3 : ab?.family === 'worldshape' ? 4 : Math.max(1, ab?.repeat ?? 1), gap: ab?.interval ?? 1 });

/**
 * kind: 'zone' a circle at the aim; 'lane' a strip from the caster; 'nova' a circle round the caster; null when nothing on
 * the ground is struck. radius: of the circle, or half the lane's width. beats: seconds after the release.
 * sweep: seconds the front of a lane takes to run its length (each body is struck as it passes).
 */
export function moveFacts(ab, { distance = 0, ultimate = false } = {}) {
  const shape = ab?.shape ?? 'line', { count, gap } = beatsOf(ab), beats = [];
  if (shape === 'zone') {
    const range = ab.range ?? 10, delay = ab.speed ? Math.min(1, Math.min(distance, range) / ab.speed) : ZONE_DELAY;
    for (let i = 0; i < count; i++) beats.push(delay + i * gap);
    if (ultimate) for (let i = 1; i < 4; i++) beats.push(delay + i);
    return { kind: 'zone', radius: Math.max(ZONE_MIN, ab.radius ?? 3), length: 0, sweep: 0, beats: beats.sort((a, b) => a - b) };
  }
  if (shape === 'line') {
    for (let i = 0; i < count; i++) beats.push(i * gap);
    const length = ab.range ?? 10; return { kind: 'lane', radius: Math.max(LANE_MIN, ab.radius ?? 1), length, sweep: ab.speed ? Math.min(1, length / ab.speed) : 0, beats };
  }
  if (shape === 'self' && !ab.healing && !QUIET.has(ab.family)) return { kind: 'nova', radius: Math.max(NOVA_MIN, ab.radius || 0), length: 0, sweep: 0, beats: [NOVA_DELAY] };
  return { kind: null, radius: 0, length: 0, sweep: 0, beats };
}
