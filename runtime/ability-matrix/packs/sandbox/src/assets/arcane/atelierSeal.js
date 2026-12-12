import { createArcaneSeal } from './ArcaneSeal.js';

const ease = (a, b, t) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/**
 * Wrap an Atelier spell so its art also stands on an arcane seal: a filled rune
 * circle with floating glyph bands, drawn in the spell's own local frame (metres,
 * floor at y = 0), so reach, scale and reflection place it with the rest of the
 * art. Presentation only: it never calls `hit`.
 *
 * cfg: { z: (reach) => metres, radius, appear: [a, b], gone: [a, b], rings,
 *        ringRadius, ringLift, ringHeight }
 */
export function withArcaneSeal(spell, cfg) {
  const { appear = [0.06, 0.4], gone = [0.84, 1], rings = 1 } = cfg;
  return {
    ...spell,
    build(group) {
      const art = spell.build(group);
      const seal = createArcaneSeal({ rings });
      group.add(seal.group);
      art.arcaneSeal = seal;
      art.arcanePose = {};
      return art;
    },
    update(art, t, reach, hit) {
      spell.update(art, t, reach, hit);
      const o = art.arcanePose;
      const grow = ease(appear[0], appear[1], t);
      o.x = 0;
      o.y = 0;
      o.z = cfg.z ? cfg.z(reach) : 0;
      o.radius = cfg.radius;
      o.grow = grow;
      o.alpha = Math.min(1, grow * 2.2) * (1 - ease(gone[0], gone[1], t));
      o.time = t * spell.duration;
      o.spin = t * spell.duration * 0.45;
      o.glow = 1.1;
      o.rings = rings;
      o.ringRadius = cfg.ringRadius ?? 0.62;
      o.ringLift = cfg.ringLift;
      o.ringHeight = cfg.ringHeight;
      art.arcaneSeal.update(o);
    }
  };
}
