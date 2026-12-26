import { createArcaneSeal } from './ArcaneSeal.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Fill the common seal pose from a cast's own clock: the circle writes itself on
 * through the approach (`cast.u`), flares on the beat and holds through the
 * linger at the cast's own `fade`. Returns `out` for the caller to tweak.
 */
export function sealPose(out, cast, x, z, radius, fade, spin, g, rings) {
  const approach = clamp01(cast.u);
  const landed = cast.impactTime > 0 || cast.fadeTime > 0 || cast.u >= 1;
  out.x = x;
  out.y = 0;
  out.z = z;
  out.radius = radius;
  out.time = cast.age;
  out.spin = spin * 0.35 + cast.age * 0.5;
  out.grow = landed ? 1 : 0.18 + 0.82 * approach;
  out.alpha = clamp01(fade) * (landed ? 1 : 0.35 + 0.5 * approach) * Math.min(1, g.opacity ?? 1);
  out.glow = (g.glow ?? 1) * (landed ? 1.15 : 0.75);
  // The travelling cord and projectiles already occupy the second tier.
  // Keep the script low and thin so its front does not cover contact.
  if (cast.element === 'leywhip' || cast.element === 'sigilvolley') {
    out.ringHeight = .31;
    out.ringAlpha = .68;
    out.floorAlpha = .8;
    out.rings = 1;
  } else {
    out.rings = rings;
  }
  return out;
}

/**
 * Give a Codex cast with a `{ mesh, update(cast, st, c, g), dispose }`
 * signature an arcane seal as well. The seal is added to the cast group on its
 * first update and driven from the same state the signature reads, so it never
 * touches hit timing: it only draws a magic circle where the cast lands.
 *
 * `pose(cast, st, c, g, out)` may adjust the defaults (radius, ring heights...).
 */
export function wearSeal(signature, sealOptions = {}, pose = null) {
  const seal = createArcaneSeal(sealOptions);
  const out = {};
  let attached = false;
  return {
    mesh: signature.mesh,
    seal,
    update(cast, st, c, g) {
      signature.update(cast, st, c, g);
      if (!attached) {
        cast.group.add(seal.group);
        attached = true;
      }
      if (!cast.isActive) {
        seal.hide();
        return;
      }
      const zone = st.groundCenter ?? st.center;
      sealPose(out, cast, zone.x, zone.z, st.radius, st.fade, st.spin, g, sealOptions.rings ?? 2);
      if (pose) pose(cast, st, c, g, out);
      seal.update(out);
    },
    dispose() {
      signature.dispose();
      seal.group.removeFromParent();
      seal.dispose();
    }
  };
}
