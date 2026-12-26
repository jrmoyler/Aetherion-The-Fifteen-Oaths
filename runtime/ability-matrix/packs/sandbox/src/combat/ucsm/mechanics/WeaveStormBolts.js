import { Group } from 'three';
import { ForkBolts, STORM_CYAN, STORM_VIOLET } from '../../../abilities/storm-identity/ForkBolts.js';

/**
 * Storm-only live lightning for the Neural Thunder Grid.
 *
 * The coil-and-insulator anchor is a solid, so on its own it reads as a lamp post.
 * Lightning is forked, branching and re-struck, so each anchor gets a pooled
 * `ForkBolts` layer (one draw call) that leaps between its two horn tips and
 * spits crown bolts off the top, and every link gets one elevated forked bolt
 * running anchor to anchor. Re-seeded 14x a second from the presentation's own
 * item age (`userData.weaveBolts.update`), held still in reduced motion.
 * Presentation only: nothing here touches hit rules.
 */
const TAU = Math.PI * 2;
const TIPS = [0.35, 0.35 + Math.PI];
const hashN = (n) => {
  const q = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return q - Math.floor(q);
};

function layer(g, name, capacity, write) {
  const holder = new Group();
  holder.name = name + '-holder';
  g.add(holder);
  // The blue core leaves headroom where three additive channels meet.
  const forks = new ForkBolts(holder, { capacity, name, renderOrder: 18, coreColor: 0xb3cfff });
  g.userData.weaveBoltsDispose = () => forks.dispose();
  g.userData.weaveBolts = {
    update(age, reduced) {
      const k = 1 - Math.min(1, g.userData.vfxExit ?? 0);
      forks.begin();
      if (k > 0.02) write(forks, reduced ? 0 : Math.floor(age * 14), age, k);
      forks.end();
    }
  };
  g.userData.weaveBolts.update(0.3, true);
}

/** Anchor: arcs between the horn tips and a crown of bolts off the head. */
export function buildStormAnchorBolts(g) {
  layer(g, 'weave-storm-anchor-bolts', 520, (fb, tick, age, k) => {
    const tip = (i) => [0.38 * Math.cos(TIPS[i]), 2.11, -0.38 * Math.sin(TIPS[i])];
    const a = tip(0), b = tip(1);
    fb.bolt(a[0], a[1], a[2], b[0], b[1], b[2], {
      seed: tick * 7 + 1, width: .034, jag: .22, segs: 8, forks: 3, forkLen: .51, intensity: 1.05 * k, color: STORM_VIOLET, taper: 0.9, flash: 0.3
    });
    for (let n = 0; n < 5; n++) {
      const ang = (n / 5) * TAU + tick * 0.9;
      const r = 0.55 + 0.4 * hashN(tick * 3 + n);
      fb.bolt(0, 2.15, 0, Math.cos(ang) * r, 2.3 + hashN(tick + n * 9) * 0.9, Math.sin(ang) * r, {
        seed: tick * 11 + n * 29, width: .028, jag: .21, segs: 7, forks: 2, forkLen: .36, intensity: .82 * k, color: n % 2 ? STORM_CYAN : STORM_VIOLET, taper: 0.45
      });
    }
    // Ground leakage: the base discharges into the floor.
    for (let n = 0; n < 2; n++) {
      const ang = hashN(tick * 5 + n) * TAU;
      fb.bolt(0, 0.35, 0, Math.cos(ang) * 0.95, 0.04, Math.sin(ang) * 0.95, {
        seed: tick * 3 + n * 53, width: .024, jag: .2, segs: 6, forks: 1, forkLen: .3, intensity: .66 * k, color: STORM_CYAN
      });
    }
    fb.blob(a[0], a[1], a[2], 0.23, .72 * k, 0.55, 0.5, 1);
    fb.blob(b[0], b[1], b[2], 0.23, .72 * k, 0.55, 0.5, 1);
  });
}

/** Keep the discharge above the physical rail (0.58 m). The cyan return
 * travels a short section of it instead of doubling the entire bright arc. */
export function buildStormLinkBolts(g, shape) {
  const dx = shape.bx - shape.ax, dz = shape.bz - shape.az;
  const len = Math.hypot(dx, dz);
  const w = Math.max(.022, Math.min(.041, shape.r * .092));
  const phase = hashN(shape.ax * 3 + shape.bz * 7);
  layer(g, 'weave-storm-link-bolts', 80, (fb, tick, age, k) => {
    fb.bolt(shape.ax, 1.24, shape.az, shape.bx, 1.24, shape.bz, {
      seed: tick * 5 + 3, width: w, jag: Math.min(.064, .21 / len),
      segs: 11, forks: 3, forkLen: Math.min(.23, .52 / len),
      intensity: .84 * k, color: STORM_VIOLET, taper: .85, flash: .12
    });
    const t = ((tick / 21 + phase) % 1) * .74;
    fb.bolt(shape.ax + dx * (t + .26), .82, shape.az + dz * (t + .26),
      shape.ax + dx * t, .82, shape.az + dz * t, {
        seed: tick * 9 + 41, width: w * .72, jag: Math.min(.08, .28 / len),
        segs: 5, forks: 1, forkLen: .18, intensity: .69 * k, color: STORM_CYAN, taper: .5
      });
  });
}
