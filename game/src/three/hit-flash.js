// The pop of a blow that landed: for two frames the struck body is washed warm white, its own shading still in it, and by a tenth of a second it is itself
// again. A blow a shield, a ward or an armoured front took answers in cyan instead, so the two never read alike.
//
// One uniform a body, mixed over the lit colour just before tone mapping. It is in the body's programs from the day it is
// dressed, so a hit writes four numbers: no material is swapped, cloned or compiled, and nobody else's coat lights up.
import { AdditiveBlending, Vector4 } from 'three';
import { linear } from './fx-palette.js';

/** Peak colours, linear. Luminance stays under the bloom threshold (1.9 by day, 1.3 in the dark): a struck body is white, not a lamp. */
const peak = (c, to) => { const k = to / Math.max(...c); return c.map((v) => v * k); };
export const CLEAN = Object.freeze([1.8, 1.75, 1.65]), WARDED = Object.freeze(peak(linear('#4DE8F4'), 1.5));
export const HOLD = .033, GONE = .09;
/** A hero only blushes: face, cloth and hands stay readable under any blow taken. */
export const HERO_BLUSH = .22;
/** Fewer than three full pops a second on one body; what lands between them is told at a third of the strength. */
export const FULL_EVERY = .36, BETWEEN = .34;
/** The most a body is ever covered. With the lit shading kept inside the colour (see `join`), a struck creature is a white creature and not a paper cut-out. */
export const PEAK = .8;
const CALM = .3, GIANT = .7, DIM = .34; // reduced motion; a boss fills the screen, so it asks for less

/** How white a body is `age` seconds after the blow. */
export function flashAt(age) {
  if (!(age >= 0) || age >= GONE) return 0;
  const k = Math.max(0, (age - HOLD) / (GONE - HOLD)); return 1 - k * k * (3 - 2 * k);
}

/** What a blow is shown as, or null for what does not flash: burns and ticks, and a blow that did nothing. */
export function flashOfHit(e, dst) {
  if (!e || e.dot || !((e.amount ?? 0) > 0 || e.absorbed > 0)) return null;
  return e.block || e.absorbed > 0 || e.ward || dst?.shielded ? WARDED : CLEAN;
}

const uniformOf = (actor) => (actor.hitFlash ??= { value: new Vector4(...CLEAN, 0) });
function join(material, uniform) {
  // What is added light (veils, halos, flames) has no surface to whiten. Not read off `transparent`: a body is dressed while it is still fading in.
  if (!material || material.isShaderMaterial || !(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial || material.isMeshBasicMaterial) || material.blending === AdditiveBlending) return;
  if (material.onBeforeCompile.hitFlash === uniform) return; // a clone that kept its patch still answers; a bare one is bound anew
  const own = Object.hasOwn(material, 'onBeforeCompile'), prior = material.onBeforeCompile, key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => own ? prior.toString() : '';
  material.onBeforeCompile = function (shader, renderer) {
    if (own) prior.call(this, shader, renderer);
    shader.uniforms.uHitFlash = uniform;
    if (!shader.fragmentShader.includes('uniform vec4 uHitFlash;')) shader.fragmentShader = 'uniform vec4 uHitFlash;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{ float hitLit = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722)); gl_FragColor.rgb = mix(gl_FragColor.rgb, uHitFlash.rgb * (.1 + .95 * hitLit / (hitLit + .3)), uHitFlash.a); }');
  };
  material.onBeforeCompile.hitFlash = uniform;
  material.customProgramCacheKey = function () { const k = key.call(this); return k.endsWith('|hit') ? k : `${k}|hit`; }; material.needsUpdate = true;
}
/** Let everything under `root` (the actor's body, a weapon just drawn, armour just put on) answer a blow. Before its first draw; safe to repeat. */
export function bindFlash(actor, root = actor?.root) {
  if (!actor || !root?.traverse) return;
  const uniform = uniformOf(actor);
  root.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) join(m, uniform); });
}

export class HitFlashes {
  /** `gain()` is the player's own flash setting, 0..1; `calm()` whether they asked for less motion; `dark()` how dark the air is, 0..1. */
  constructor({ gain = () => 1, calm = () => false, dark = () => 0 } = {}) { this.gain = gain; this.calm = calm; this.dark = dark; this.live = new Map(); this.clock = 0; this.told = new WeakMap(); }
  flash(actor, color = CLEAN, strength = 1) {
    const u = actor?.hitFlash; if (!u) return 0;
    let s = PEAK * strength * this.gain() * (this.calm() ? CALM : 1) * (actor.kind === 'player' ? HERO_BLUSH : actor.role === 'boss' ? GIANT : 1);
    if (!(s > .01)) return 0;
    if (this.clock - (this.told.get(actor) ?? -1e9) < FULL_EVERY) s *= BETWEEN; else this.told.set(actor, this.clock);
    const was = this.live.get(actor);
    // A lesser blow on the heels of a great one never cuts it short, nor draws it out.
    if (was && was.s * flashAt(was.age) > s) return 0;
    const lit = 1 - DIM * this.dark(); u.value.set(color[0] * lit, color[1] * lit, color[2] * lit, s);
    if (was) { was.age = 0; was.s = s; was.fresh = true; } else this.live.set(actor, { age: 0, s, fresh: true });
    return s;
  }
  update(dt) {
    this.clock += Math.max(0, dt);
    for (const [actor, f] of this.live) {
      if (f.fresh) f.fresh = false; else f.age += dt; // the frame it landed on is drawn whole, however long the last one took
      const a = f.s * flashAt(f.age); actor.hitFlash.value.w = a; if (a <= 0) this.live.delete(actor);
    }
  }
  clear() { for (const actor of this.live.keys()) actor.hitFlash.value.w = 0; this.live.clear(); }
}
