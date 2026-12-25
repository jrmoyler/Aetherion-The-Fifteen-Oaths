// Who is drawn. Inside gameplay distance everybody is, on every tier: a crowd may cost a weak device animation rate,
// never a person. The per-tier count only limits the figures beyond that, nearest first.
export const GAMEPLAY_DISTANCE = 60;
export const ACTOR_CAPS = Object.freeze({
  low: { visible: 18, lively: 10, shadows: 0 }, medium: { visible: 32, lively: 24, shadows: 8 },
  high: { visible: 70, lively: 70, shadows: 16 }, ultra: { visible: 110, lively: 110, shadows: 24 },
});

/** `actor`: { dist, visible }, `rank`: its place in the list sorted by distance. Leaving takes a little more than arriving did. */
export function actorShown(actor, rank, caps, reach, wanted = false) {
  const keep = actor.visible ? 1 : 0;
  if (actor.dist < GAMEPLAY_DISTANCE + keep * 6) return true;
  return actor.dist < reach * (1 + keep * .05) && (wanted || rank < caps.visible + keep * 3);
}
/** Seconds between poses. Past the lively few a low tier halves the rate of bodies that are not right in front. */
export function poseInterval(dist, rank, caps) {
  const far = dist < 22 ? 0 : dist < 45 ? 1 / 30 : dist < 80 ? 1 / 15 : 1 / 8;
  return rank >= caps.lively && dist > 9 ? Math.max(far, 1 / 15) : far;
}
/** Next opacity on the way in or out. Runs on real time, so three frames a second do not leave ghosts standing about. */
export const fadeStep = (fade, inward, dt, wall) => { const t = Math.max(dt, Math.min(wall, .25)); return Math.max(0, Math.min(1, fade + (inward ? 2.5 : -2) * t)); };
