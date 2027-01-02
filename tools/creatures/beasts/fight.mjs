// What a body needs to stand in a fight: a blow, a flinch, a cry and a fall, on top of how it stands and walks.
import { smooth } from './forge.mjs';
const TAU = Math.PI * 2;
/** The blow lands at this part of the take; game/src/three/beasts/own.js times it to the mark. */
export const CONTACT = .38;
/**
 * `o.blow(p, g, r)`: what this one does with its own limbs; g gathers 0..1 before the blow, r is the blow itself.
 * `o.live(p, t, k)`: parts that never stop (an orbit, a pendulum); k is 0 standing, 1 walking, 2 running.
 * `o.back`, `o.dip`, `o.throw`: how far the trunk draws back, sinks and goes forward, in parts of its height.
 */
export function fighting(spec, { H, back = .16, dip = .12, throw: out = .26, blow, live, sink = .5, lean = .2, neck = .5 } = {}) {
  const feet = Object.keys(spec.legs ?? {}), plant = (p) => { for (const id of feet) p.foot(id, 0, 0, 0); }, C = spec.clips;
  const act = (k, reach) => (p, t) => {
    plant(p); const g = smooth(0, CONTACT - .06, t) * (1 - smooth(CONTACT - .05, CONTACT + .02, t)) * k, r = smooth(CONTACT - .05, CONTACT + .01, t) * (1 - smooth(CONTACT + .14, 1, t)) * k;
    p.move('hips', 0, (-dip * g - dip * .5 * r) * H, (-back * g + out * r) * H * reach); p.rot('hips', -.1 * g + .1 * r); p.rot('chest', -.08 * g + .14 * r);
    p.rot('neck1', -neck * .7 * g + neck * .8 * r); p.rot('neck2', -neck * .3 * g + neck * .3 * r); p.rot('head', neck * .6 * g - neck * .4 * r); p.rot('jaw', .25 * g + .5 * r * (1 - smooth(CONTACT + .04, CONTACT + .2, t)));
    for (let i = 1; i <= 6; i++) p.rot(`tail${i}`, .08 * g - .1 * r, 0); p.rot('earL', -.5 * g); p.rot('earR', -.5 * g); blow?.(p, g, r, t);
  };
  spec.clips = {
    idle: C.idle, walk: C.walk, run: C.run, attack: { seconds: 1.15, keys: 26, pose: act(1, 1) },
    roar: { seconds: 1.5, keys: 16, pose(p, t) { plant(p); const k = Math.sin(Math.PI * Math.min(1, t * 1.05)) ** .7; p.move('hips', 0, .01 * H * Math.sin(TAU * t * 9) * k); p.rot('chest', -.1 * k); p.rot('neck1', -.3 * k); p.rot('head', -.1 * k, .05 * Math.sin(TAU * t * 8) * k); p.rot('jaw', .6 * k); blow?.(p, .8 * k, 0, t); } },
    hit: { seconds: .42, keys: 8, pose(p, t) { plant(p); const k = Math.sin(Math.PI * t) * (1 - t * .5); p.move('hips', 0, -.05 * H * k, -.09 * H * k); p.rot('hips', 0, .1 * k, .06 * k); p.rot('chest', -.08 * k, .1 * k); p.rot('neck1', .15 * k, .25 * k); p.rot('head', .1 * k, .2 * k); } },
    death: { seconds: 1.5, keys: 20, end: true, pose(p, t) { plant(p); const k = smooth(.05, .62, t), j = Math.sin(Math.PI * smooth(.6, .95, t)) * .04; p.move('hips', .05 * H * k, -(sink * k - j) * H, 0); p.rot('hips', .04 * k, .05 * k, lean * k); p.rot('chest', .05 * k, 0, lean * .4 * k); p.rot('neck1', .45 * k * neck, .3 * k); p.rot('neck2', .35 * k * neck, .2 * k); p.rot('head', .2 * k, 0, .3 * k); p.rot('jaw', .2 * k); for (let i = 1; i <= 6; i++) p.rot(`tail${i}`, i === 1 ? -.2 * k : 0, .12 * k); blow?.(p, 0, .35 * k, t); } },
  };
  if (live) for (const [n, c] of Object.entries(spec.clips)) { const was = c.pose, k = n === 'run' ? 2 : n === 'walk' ? 1 : 0, still = n === 'death'; c.pose = (p, t) => { was(p, t); if (!still) live(p, t, k); }; }
  delete spec.extras.seat; return spec;
}
