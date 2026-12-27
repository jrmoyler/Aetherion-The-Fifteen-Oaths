// All values are relative to the resident's own orbit. Both irises move
// together under stationary lids. Only the lid morph closes the aperture.
import { Vector2 } from 'three';
import { inlayPulse } from '../char-material-model.js';

const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function portraitMotion(seed, lids, eyes, pulse) {
  let clock = seed * .317 + .7, combat = 0;
  const gaze = new Vector2(), tension = new Vector2();
  function pose(dt, animator) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    clock += dt;
    const dead = animator.state === 'dead';
    const active = !dead && (animator.channel || /^(attack|cast|ultimate|strike)/.test(animator.action));
    const hurt = !dead && /hit|hurt|stagger/.test(animator.action || animator.state);
    // Brows lead the jaw into a cast. Both settle independently of frame rate.
    tension.x += ((hurt ? 1 : active ? .72 : 0) - tension.x) * (1 - Math.exp(-dt * (active || hurt ? 13 : 5)));
    tension.y += ((hurt ? .8 : active ? .42 : 0) - tension.y) * (1 - Math.exp(-dt * (active || hurt ? 8 : 4)));
    combat = active ? 1 : Math.max(0, combat - dt * .45);
    if (pulse) pulse.value = inlayPulse(clock, Math.min(1, combat * 1.4));

    // A fast downstroke, brief closure and slower release. Alternate a
    // short and long interval to avoid a row of sentries blinking in time.
    const cycle = 7.73 + seed * .131;
    let phase = clock % cycle;
    if (phase >= cycle * .42) phase -= cycle * .42;
    const blink = dead ? 1 : ease(phase / .066) * (1 - ease((phase - .086) / .116));
    for (const lid of lids) lid.morphTargetInfluences[0] = blink;
    for (const eye of eyes) eye.scale.y = Math.max(.015, 1 - blink);

    // A small refixation between holds. The graph already steers the head
    // towards its target, so reduce wander when a target has its attention.
    const hold = clock / 1.13, i = Math.floor(hold), t = ease((hold - i) * 18);
    const amount = dead || active ? 0 : 1 - .85 * Math.min(1, animator.lookAt ? animator.lookWeight ?? 0 : 0);
    const a = i * 2.4 + seed, b = i * 4.81 + seed;
    gaze.set(.064 * amount * ((1 - t) * Math.sin(a) + t * Math.sin(a + 2.4)),
             .024 * amount * ((1 - t) * Math.cos(b) + t * Math.cos(b + 4.81)));
    return blink;
  }
  return { gaze, tension, pose };
}
