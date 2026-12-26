import { GravitySignature } from '../../../abilities/gravity/GravitySignature.js';
import { Easing, saturate } from '../../../utils/math.js';

/**
 * Bent space for the gravity mechanics.
 *
 * The mechanics' own forms (a violet collar, two shoulder masses, a pair of
 * yoked posts, a spiral diagram) are objects; what makes them *gravity* is the
 * space they sit in. A presentation item for one of the gravity mechanics
 * carries a particle-free GravitySignature in its group — a gold-gridded
 * gravity well sunk into the floor under it, a lensed Einstein ring where it
 * hangs a mass in the air — driven from the item's age.
 *
 * `BENT[uid][kind]` = { r: metres, set: signature settings, y?: where, ring?: ... }.
 * `r` may be a function of the item (a worldshape's footprint, a stance's
 * finisher radius). Returns nothing for any item that is not listed, so every
 * other mechanic is untouched.
 */
const BENT = {
  'mechanics/counter/mass-reversal': {
    // The collar at the caster: the blow is caught in a small deep well.
    counter: { r: 1.9, set: { gsDepth: 0.55, gsPit: 0.1, gsRing: 0.55, gsRingSize: 0.9, gsRingHeight: 1.1, gsFlow: 0.9, gsGlow: .75, gsRings: 4, gsSpokes: 10 } },
    // The return: the same mass dropped on the attacker — a crushing well.
    reversal: { r: 2.6, set: { gsDepth: 1.15, gsPit: 0.14, gsThroat: 0.22, gsRing: 0.8, gsRingSize: 1.2, gsRingHeight: 1.0, gsFlow: 1.3, gsGlow: .92, gsRings: 5, gsSpokes: 12 } }
  },
  'mechanics/stance/singularity-sovereign': {
    // Suspend the dark core above the head, with a dim, sparse field at the feet.
    stance: { r: 2.1, set: {
      gsDepth: 0.45, gsRings: 4, gsSpokes: 10, gsGlow: 0.48, gsColorB: '#ad93ef',
      gsMassSize: 0.67, gsLens: 0.36, gsRing: 0.84, gsRingSize: 0.73, gsRingHeight: 2.85, gsDisc: 0.45, gsCore: 0.72, gsFlow: 0.5
    } },
    finisher: { r: 4.4, set: { gsDepth: 1.1, gsGlow: .74, gsRings: 5, gsSpokes: 12, gsLine: .006, gsColorB: '#bba4ec', gsPit: 0.1, gsRing: 0.7, gsRingSize: 1.8, gsRingHeight: 1.6, gsFlow: 1.2 } },
    reversal: { r: 3.4, set: { gsDepth: 0.9, gsRing: 0.6, gsRingSize: 1.5, gsRingHeight: 1.5 } }
  },
  'mechanics/weave/lagrangian-architecture': {
    // Each yoke stands at a balance point: a shallow saddle of bent space under it.
    anchor: { r: 2.1, set: { gsDepth: 0.5, gsBowl: 0.8, gsRing: 0.5, gsRingSize: 0.9, gsRingHeight: 1.2, gsGlow: .65, gsRings: 4, gsSpokes: 10, gsLine: .006, gsFlow: 0.35 } }
  },
  'mechanics/worldshape/the-inverted-expanse': {
    // Weight reversed: the sheet is a dome, its lines flowing outward.
    worldshape: { r: (item) => (item.data.shape?.r ?? item.data.radius ?? 4) * 1.05, set: {
      gsDepth: -0.29, gsFlow: -0.55, gsTwist: -0.8, gsRing: 0.86, gsRingSize: 1.85, gsRingHeight: 2.7,
      gsRings: 5, gsSpokes: 12, gsLine: .006, gsLens: .5, gsMassSize: 1.4,
      gsColorA: '#dfc6fa', gsColorB: '#ae87e7', gsColorC: '#c25bd9', gsGlow: .61
    } }
  }
};

/** Drive the item's bent space for this frame; no-op for items that have none. */
export function driveBentSpace(item, age, exit = 1) {
  const spec = BENT[item.data?.uid]?.[item.kind];
  if (!spec) return;
  const g = item.g;
  let sig = g.userData.bentSpace;
  if (!sig) sig = g.userData.bentSpace = new GravitySignature(null, g, item.data.uid, { defaults: spec.set });
  const R = typeof spec.r === 'function' ? spec.r(item) : spec.r;
  const timed = item.life !== null && item.life !== undefined;
  const fade = (timed ? saturate((item.life - age) / 0.25) : 1) * saturate(exit);
  const reveal = saturate(age / 0.2);
  const open = Easing.outCubic(saturate(age / 0.45));
  const beat = timed ? Math.exp(-age * 3.2) : 0;
  sig.tickWorld(g.position.x, g.position.z, R, age, reveal, open, fade, beat);
}

/** Free an item's bent space (its meshes leave with the group). */
export function disposeBentSpace(item) {
  const sig = item.g.userData.bentSpace;
  if (!sig) return;
  sig.dispose();
  item.g.userData.bentSpace = null;
}
