import { Group } from 'three';
import { ForkBolts, STORM_CYAN, STORM_VIOLET } from '../../../abilities/storm-identity/ForkBolts.js';

/**
 * Storm-only live lightning for the Neural Thunder Grid.
 *
 * The coil-and-insulator anchor is a solid, so on its own it reads as a lamp post.
 * Lightning is forked, branching and re-struck, so each anchor gets a pooled
 * `ForkBolts` layer (one draw call) that leaps between its two horn tips and
 * spits crown bolts off the top, and every link gets one thick forking bolt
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
  const forks = new ForkBolts(holder, { capacity, name, renderOrder: 18 });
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
      seed: tick * 7 + 1, width: 0.05, jag: 0.28, segs: 8, forks: 4, forkLen: 0.7, intensity: 2.8 * k, color: STORM_VIOLET, taper: 0.9, flash: 0.3
    });
    for (let n = 0; n < 5; n++) {
      const ang = (n / 5) * TAU + tick * 0.9;
      const r = 0.55 + 0.4 * hashN(tick * 3 + n);
      fb.bolt(0, 2.15, 0, Math.cos(ang) * r, 2.3 + hashN(tick + n * 9) * 0.9, Math.sin(ang) * r, {
        seed: tick * 11 + n * 29, width: 0.04, jag: 0.24, segs: 7, forks: 2, forkLen: 0.4, intensity: 2.0 * k, color: n % 2 ? STORM_CYAN : STORM_VIOLET, taper: 0.45
      });
    }
    // Ground leakage: the base discharges into the floor.
    for (let n = 0; n < 2; n++) {
      const ang = hashN(tick * 5 + n) * TAU;
      fb.bolt(0, 0.35, 0, Math.cos(ang) * 0.95, 0.04, Math.sin(ang) * 0.95, {
        seed: tick * 3 + n * 53, width: 0.03, jag: 0.2, segs: 6, forks: 1, forkLen: 0.3, intensity: 1.5 * k, color: STORM_CYAN
      });
    }
    fb.blob(a[0], a[1], a[2], 0.3, 1.6 * k, 0.55, 0.5, 1);
    fb.blob(b[0], b[1], b[2], 0.3, 1.6 * k, 0.55, 0.5, 1);
  });
}

/** Link: one thick forking bolt anchor to anchor plus a thin companion. */
export function buildStormLinkBolts(g, shape) {
  const len = Math.hypot(shape.bx - shape.ax, shape.bz - shape.az);
  layer(g, 'weave-storm-link-bolts', 700, (fb, tick, age, k) => {
    const w = Math.max(0.05, Math.min(0.14, shape.r * 0.22));
    fb.bolt(shape.ax, 1.0, shape.az, shape.bx, 1.0, shape.bz, {
      seed: tick * 5 + 3, width: w, jag: 0.1, segs: 13, forks: 5, forkLen: Math.min(0.5, 2.2 / Math.max(1, len)), intensity: 3.0 * k, color: STORM_VIOLET, taper: 1, flash: 0.2
    });
    fb.bolt(shape.bx, 0.8, shape.bz, shape.ax, 0.8, shape.az, {
      seed: tick * 9 + 41, width: w * 0.6, jag: 0.14, segs: 11, forks: 3, forkLen: 0.3, intensity: 2.0 * k, color: STORM_CYAN, taper: 1
    });
  });
}
