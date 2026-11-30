// Measures authored clips on the actual skeleton once per clip (cached), so blending never depends on how an
// animator happened to key a cycle:
//  - footPhase: normalised time of the LEFT heel strike (foot furthest along the travel direction), used to sync
//    walk / run / sprint / strafes / backpedal on one shared phase.
//  - strikeContact: normalised time of peak hand (or weapon helper) speed, used to retime new combat clips whose
//    contact frame is not in the hand-authored COMBAT_TIMING table.
import { AnimationMixer, Matrix4, Vector3 } from 'three';

const TRAVEL = { walk: [0, 1], run: [0, 1], sprint: [0, 1], backpedal: [0, -1], strafe_l: [1, 0], strafe_r: [-1, 0], swim: [0, 1] };
const phaseCache = new WeakMap(), contactCache = new WeakMap();
const _p = new Vector3(), _inv = new Matrix4();

function sample(root, clip, samples, read) {
  const mixer = new AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  try {
    for (let i = 0; i < samples; i++) {
      mixer.setTime(clip.duration * i / samples);
      root.updateMatrixWorld(true);
      read(i);
    }
  } finally {
    // Deactivation restores the bones' original (pre-sample) state.
    mixer.stopAllAction(); mixer.uncacheRoot(root);
    root.updateMatrixWorld(true);
  }
}

/** Left heel-strike phase 0..1 of a gait clip on this skeleton (0 when it cannot be measured). */
export function footPhase(root, clip, rig, samples = 48) {
  if (phaseCache.has(clip)) return phaseCache.get(clip);
  const dir = TRAVEL[clip.name.replace(/@.*$/, '')];
  const foot = rig?.legs?.L?.foot, hips = rig?.hips;
  let phase = 0;
  if (dir && foot && hips && clip.duration > 0) {
    let best = -Infinity, at = 0;
    const base = hips.parent ?? root;
    sample(root, clip, samples, i => {
      _inv.copy(base.matrixWorld).invert();
      foot.getWorldPosition(_p).applyMatrix4(_inv);
      const along = _p.x * dir[0] + _p.z * dir[1];
      if (along > best) { best = along; at = i; }
    });
    phase = at / samples;
  }
  phaseCache.set(clip, phase);
  return phase;
}

/** Normalised time of peak striking-hand speed (falls back to `fallback`). */
export function strikeContact(root, clip, rig, fallback = 0.4, samples = 40) {
  if (contactCache.has(clip)) return contactCache.get(clip);
  const weapon = rig?.get?.('weaponR') ?? rig?.get?.('weapon');
  const hand = weapon ?? rig?.hands?.R ?? rig?.hands?.L;
  const base = rig?.hips?.parent ?? root;
  let result = fallback;
  if (hand && clip.duration > 0) {
    const pts = [];
    sample(root, clip, samples, () => { _inv.copy(base.matrixWorld).invert(); pts.push(hand.getWorldPosition(new Vector3()).applyMatrix4(_inv)); });
    let best = 0, at = -1;
    // Ignore the first/last 8 % (settle frames) when searching for the blow.
    for (let i = Math.ceil(samples * 0.08); i < Math.floor(samples * 0.92); i++) {
      const v = pts[i + 1].distanceTo(pts[i]);
      if (v > best) { best = v; at = i; }
    }
    if (at >= 0) result = (at + 0.5) / samples;
  }
  contactCache.set(clip, result);
  return result;
}
