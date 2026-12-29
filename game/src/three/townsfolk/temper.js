// What somebody is like. It comes from their seed and their trade alone, so the same baker is brave every day and no two
// neighbours move on the same beat.
const clamp = (v) => Math.max(0, Math.min(1, v));
export const TRADERS = new Set(['baker', 'porter', 'courier']);
/** nerve 0 (bolts) .. 1 (stands); curious 0 .. 1; quick: seconds before it sinks in; side: which way they dodge; way: any other choice. */
export function temperOf(seed, job) {
  let n = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) ^ (seed >>> 5);
  const roll = () => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
  const nerve = clamp(.1 + roll() * .7 + (job === 'guard' ? .35 : 0)), curious = clamp(roll() * .85 + (job === 'guard' ? .3 : job === 'minstrel' ? .15 : 0));
  return { nerve, curious, quick: .12 + roll() * .6, side: roll() < .5 ? -1 : 1, way: roll(), beat: roll(), trader: TRADERS.has(job) };
}
/** Fights are left at different distances: a timid person goes at 1.3 of its reach, a guard at three quarters. */
export const wary = (t, tone = 0) => 1.3 - t.nerve * .5 + Math.max(0, -tone) * .35 - Math.max(0, tone) * .12;
/** Seconds of quiet before somebody comes out. Whoever was nearest is last. */
export const lull = (t, close, reach) => 2.2 + (1 - t.nerve) * 4 + t.way * 2 + Math.max(0, 1 - close / Math.max(1, reach)) * 7;
