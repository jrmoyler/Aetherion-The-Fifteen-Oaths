// Performed fighting and casting motion, laid onto a hero's own skeleton.
//
// motion-bank.generated.js holds a few takes as body-space joint orientations (tools/blender/motion/bake_moves.py).
// Every hero has a slightly different rest pose and different proportions, so the takes are fitted once per model:
// limbs are turned to match the performer's, and the hips are placed so the lower foot keeps the performed clearance.
// The result is an ordinary AnimationClip under an existing name (attack_1, heavy_slam ...), so combat timing, bone
// masks, crossfades and foot IK all treat it like an authored clip.
import { AnimationClip, QuaternionKeyframeTrack, Quaternion, Vector3, VectorKeyframeTrack } from 'three';
import { PERFORMED } from './performances.js';
import { norm } from './anim-rig.js';

const SOLES = ['foot.L', 'toe.L', 'foot.R', 'toe.R'];
const LIMB_CHILD = { shoulder: 'upperarm', upperarm: 'forearm', forearm: 'hand', thigh: 'shin', shin: 'foot', foot: 'toe' };
const WRIST = 1.1; // how far (radians) a weapon hand may bend from its guard to keep the weapon on line
const decoded = new Map(), fitted = new WeakMap(), beats = new WeakMap();

function decode(name, bank = PERFORMED.motion) {
  if (decoded.has(name)) return decoded.get(name);
  const clip = bank.clips[name], raw = Uint8Array.from(atob(clip.data), c => c.charCodeAt(0));
  const data = new Int16Array(raw.buffer), split = clip.frames * bank.joints.length * 4;
  const out = { ...clip, q: Float32Array.from(data.subarray(0, split), v => v / 32767), hips: Float32Array.from(data.subarray(split), v => v / 16383) };
  decoded.set(name, out);
  return out;
}

/** Names of the performed clips a hero of this class uses, by the clip they stand in for. */
export function performedMoves(cls) {
  const out = {};
  for (const key of Object.keys(PERFORMED.motion.clips)) {
    const [who, name] = key.includes('/') ? key.split('/') : [null, key];
    if (!who || who === cls) out[name] = key;
  }
  return out;
}

function skeletonOf(scene) {
  scene.updateMatrixWorld(true);
  const bones = new Map();
  scene.traverse(node => { if (node.isBone && !bones.has(norm(node.name))) bones.set(norm(node.name), node); });
  const joints = PERFORMED.motion.joints.map(name => bones.get(norm(name)));
  if (joints.some(bone => !bone)) return null;
  const at = joints.map(bone => bone.getWorldPosition(new Vector3())), turn = joints.map(bone => bone.getWorldQuaternion(new Quaternion()));
  const parent = joints.map(bone => { for (let p = bone.parent; p; p = p.parent) { const i = joints.indexOf(p); if (i >= 0) return i; } return -1; });
  // Offset from the parent joint in the parent joint's own frame.
  const offset = at.map((p, i) => parent[i] < 0 ? p.clone() : p.clone().sub(at[parent[i]]).applyQuaternion(turn[parent[i]].clone().invert()));
  return { bones, joints, at, turn, parent, offset };
}

/** Turn from the hero's rest limb onto the performer's, per joint. */
function alignment(skel, rest) {
  const names = PERFORMED.motion.joints, out = names.map(() => new Quaternion()), from = new Vector3(), to = new Vector3();
  names.forEach((name, i) => {
    const [part, side] = name.split('.'), child = names.indexOf(`${LIMB_CHILD[part]}.${side}`);
    if (child < 0 || !rest[i]) return;
    from.copy(skel.at[child]).sub(skel.at[i]); to.fromArray(rest[i]);
    if (part === 'foot') from.y = to.y = 0; // both stand flat: only the toe-out differs
    out[i].setFromUnitVectors(from.normalize(), to.normalize());
  });
  for (const side of ['L', 'R']) out[names.indexOf(`hand.${side}`)].copy(out[names.indexOf(`forearm.${side}`)]);
  return out;
}

const _t = new Quaternion();
/** The part of `q` that turns about unit `axis`. */
function twistAbout(q, axis, out) {
  const d = q.x * axis.x + q.y * axis.y + q.z * axis.z;
  return out.set(axis.x * d, axis.y * d, axis.z * d, q.w).normalize();
}

/** Body-space turn of a joint in the first frame of a clip: each bone's own track where it has one, else its rest turn. */
function turnIn(clip, bone, out = new Quaternion()) {
  out.identity();
  for (let b = bone; b; b = b.parent) {
    const track = clip.tracks.find(t => t.name === `${b.name}.quaternion`);
    out.premultiply(track ? _t.fromArray(track.values) : b.quaternion);
  }
  return out;
}

/**
 * The spells were performed with empty hands, palm out, which would lay a held weapon across the chest or stand a
 * staff on its head. The weapon hand keeps the performed reach but holds its weapon as the hero's guard does: the
 * same way round to the body, with the wrist never far from how the guard bends it.
 */
function weaponHold(skel, guard) {
  const names = PERFORMED.motion.joints, hand = names.indexOf('hand.R'), fore = names.indexOf('forearm.R');
  const held = turnIn(guard, skel.joints[hand]), bend = turnIn(guard, skel.joints[fore]).invert().multiply(held), axis = skel.offset[hand].clone().normalize();
  const wrist = new Quaternion(), roll = new Quaternion();
  return (world) => {
    wrist.copy(world[fore]).invert().multiply(held);
    // Roll belongs to the forearm, as in an arm: take it out of the wrist and turn the bone instead.
    twistAbout(wrist.multiply(_t.copy(bend).invert()), axis, roll); world[fore].multiply(roll);
    wrist.premultiply(roll.invert());
    const angle = 2 * Math.acos(Math.min(1, Math.abs(wrist.w)));
    if (angle > WRIST) { if (wrist.w < 0) wrist.set(-wrist.x, -wrist.y, -wrist.z, -wrist.w); _t.identity(); wrist.slerp(_t, 1 - WRIST / angle); }
    world[hand].copy(world[fore]).multiply(wrist).multiply(bend);
  };
}

/**
 * The performer came down from the leap and rode a quarter of a metre back on both feet, which on stone is a slide.
 * Carry that distance in the air instead, so the feet land where they will finish.
 */
function landStill(stood, hips, frames, size, rootTurn) {
  const toes = [stood[1], stood[3]], up = f => Math.min(toes[0][f * 3 + 1], toes[1][f * 3 + 1]) > .06 * size;
  let land = frames - 1; while (land > 0 && !up(land)) land--;
  let leave = land; while (leave > 0 && up(leave)) leave--;
  if (land++ < 1 || land >= frames) return;
  const mean = (f, k) => (toes[0][f * 3 + k] + toes[1][f * 3 + k]) / 2, d = new Vector3();
  for (let f = leave + 1; f < frames; f++) {
    const at = Math.max(f, land), w = f >= land ? 1 : (f - leave) / (land - leave);
    d.set(mean(frames - 1, 0) - mean(at, 0), 0, mean(frames - 1, 2) - mean(at, 2)).multiplyScalar(w * w * (3 - 2 * w)).applyQuaternion(rootTurn);
    hips[f * 3] += d.x; hips[f * 3 + 1] += d.y; hips[f * 3 + 2] += d.z;
  }
}

function fit(skel, key, name, stand, guard, bank = PERFORMED.motion, clip = decode(key, bank)) {
  const names = PERFORMED.motion.joints, n = names.length, align = alignment(skel, bank.rest[clip.rest]);
  const hipsY = skel.at[0].y, base = align.map((a, i) => a.clone().multiply(skel.turn[i]));
  const times = Float32Array.from({ length: clip.frames }, (_, f) => f / (clip.frames - 1) * clip.duration);
  const values = names.map(() => new Float32Array(clip.frames * 4)), hips = new Float32Array(clip.frames * 3);
  const world = names.map(() => new Quaternion()), at = names.map(() => new Vector3()), local = new Quaternion(), rootTurn = new Quaternion(), rootInverse = skel.joints[0].parent.matrixWorld.clone().invert();
  skel.joints[0].parent.getWorldQuaternion(rootTurn).invert();
  const soles = SOLES.map(s => names.indexOf(s)), place = new Vector3();
  const twists = ['L', 'R'].map(side => {
    const bone = skel.bones.get(norm(`forearm_twist.${side}`)), hand = names.indexOf(`hand.${side}`), fore = names.indexOf(`forearm.${side}`);
    return bone && bone.parent === skel.joints[fore] ? { bone, hand, axis: skel.offset[hand].clone().normalize(), rest: skel.joints[hand].quaternion.clone().invert(), values: new Float32Array(clip.frames * 4) } : null;
  }).filter(Boolean);
  const stood = SOLES.map(() => new Float32Array(clip.frames * 3));
  const hold = (/^cast_/.test(name) || bank !== PERFORMED.motion) && guard ? weaponHold(skel, guard) : null;
  for (let f = 0; f < clip.frames; f++) {
    for (let i = 0; i < n; i++) world[i].fromArray(clip.q, (f * n + i) * 4).normalize().multiply(base[i]);
    hold?.(world);
    for (let i = 0; i < n; i++) {
      const p = skel.parent[i];
      if (p < 0) at[i].set(0, 0, 0); else at[i].copy(skel.offset[i]).applyQuaternion(world[p]).add(at[p]);
      // Joints between two listed bones (none on the shipped rig) would keep their rest turn.
      local.copy(p < 0 ? rootTurn : _t.copy(world[p]).invert()).multiply(world[i]);
      if (f && local.x * values[i][f * 4 - 4] + local.y * values[i][f * 4 - 3] + local.z * values[i][f * 4 - 2] + local.w * values[i][f * 4 - 1] < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      local.toArray(values[i], f * 4);
    }
    let low = Infinity;
    for (const s of soles) low = Math.min(low, at[s].y - skel.at[s].y);
    soles.forEach((s, i) => { stood[i][f * 3] = at[s].x + clip.hips[f * 3] * hipsY; stood[i][f * 3 + 1] = at[s].y - skel.at[s].y - low + Math.max(0, clip.hips[f * 3 + 1] * hipsY); stood[i][f * 3 + 2] = at[s].z + clip.hips[f * 3 + 2] * hipsY; });
    place.set(skel.at[0].x + clip.hips[f * 3] * hipsY, clip.hips[f * 3 + 1] * hipsY - low, skel.at[0].z + clip.hips[f * 3 + 2] * hipsY).applyMatrix4(rootInverse).toArray(hips, f * 3);
    // The wrist's roll is shared with the forearm helper so sleeves and bracers do not wring at the cuff.
    for (const t of twists) {
      local.fromArray(values[t.hand], f * 4).multiply(t.rest);
      twistAbout(local, t.axis, _t); if (_t.w < 0) _t.set(-_t.x, -_t.y, -_t.z, -_t.w);
      local.identity().slerp(_t, .5).multiply(t.bone.quaternion).toArray(t.values, f * 4);
    }
  }
  if (name === 'heavy_slam') landStill(stood, hips, clip.frames, hipsY, rootTurn);
  const tracks = [new VectorKeyframeTrack(`${skel.joints[0].name}.position`, times, hips)];
  names.forEach((_, i) => tracks.push(new QuaternionKeyframeTrack(`${skel.joints[i].name}.quaternion`, times, values[i])));
  for (const t of twists) tracks.push(new QuaternionKeyframeTrack(`${t.bone.name}.quaternion`, times, t.values));
  // Fingers, and any helper the performer has no counterpart for, keep the hero's own authored clip.
  if (stand) {
    const taken = new Set(tracks.map(t => t.name));
    for (const track of stand.tracks) if (!taken.has(track.name) && !track.name.endsWith('.scale')) {
      const own = track.clone(); for (let i = 0; i < own.times.length; i++) own.times[i] *= clip.duration / stand.duration;
      tracks.push(own);
    }
  }
  const made = new AnimationClip(name, clip.duration, tracks);
  made.userData = { contact: clip.contact, performed: key };
  return made;
}

const LEG = /^(thigh|shin|foot|toe)[LR]$/, DEEP = { cast_aoe: .55, heavy_slam: .45 };
/**
 * The same move from a taller stance. The authored groundwork sinks a third of a man's height with one knee driven
 * forward; under a robe to the floor the knee came out through the cloth and the skirt was dragged down after the
 * hips. A robed caster bends less and lets the arms and back do the rest. Timing and upper body are untouched.
 */
export function taller(clip, share) {
  const made = clip.clone(); made.userData = { ...clip.userData };
  const near = new Quaternion(), q = new Quaternion();
  for (const track of made.tracks) {
    const [bone, kind] = track.name.split('.'), v = track.values = track.values.slice();
    if (kind === 'quaternion' && LEG.test(bone)) {
      near.fromArray(v);
      for (let i = 0; i < v.length; i += 4) q.fromArray(v, i).slerp(near, share).toArray(v, i);
    } else if (kind === 'position' && bone === 'hips') {
      // Half-bent legs are a little longer than half-way between bent and straight.
      for (let i = 3; i < v.length; i += 3) for (let k = 0; k < 3; k++) { const down = v[k] - v[i + k]; v[i + k] += down * (share + (k === 1 && down > 0 ? share * (1 - share) * .34 : 0)); }
    }
  }
  return made;
}

/** A hero's clips with the performed moves standing in for the authored ones. Cached per model and class. */
export function withPerformedMoves(scene, clips, cls) {
  if (!cls || !clips?.length || !PERFORMED.motion) return clips;
  let byClass = fitted.get(clips);
  if (!byClass) fitted.set(clips, byClass = new Map());
  if (byClass.has(cls)) return byClass.get(cls);
  const skel = skeletonOf(scene), moves = performedMoves(cls), guard = clips.find(c => c.name.toLowerCase() === 'idle');
  const out = skel ? clips.map(clip => { const name = clip.name.toLowerCase(); return moves[name] ? fit(skel, moves[name], clip.name, clip, guard) : cls === 'sorcerer' && DEEP[name] ? taller(clip, DEEP[name]) : clip; }) : clips;
  byClass.set(cls, out);
  return out;
}

/** The same take for the other foot: left and right change places and everything is seen in a mirror. */
function mirrored(clip) {
  const names = PERFORMED.motion.joints, n = names.length, q = new Float32Array(clip.q.length), hips = clip.hips.slice();
  const other = names.map((name) => (/\.[LR]$/.test(name) ? names.indexOf(name.replace(/.$/, (s) => (s === 'L' ? 'R' : 'L'))) : names.indexOf(name)));
  for (let f = 0; f < clip.frames; f++) {
    hips[f * 3] *= -1;
    for (let i = 0; i < n; i++) { const to = (f * n + i) * 4, from = (f * n + other[i]) * 4; q[to] = clip.q[from]; q[to + 1] = -clip.q[from + 1]; q[to + 2] = -clip.q[from + 2]; q[to + 3] = clip.q[from + 3]; }
  }
  return { ...clip, q, hips };
}

/**
 * The beats between the gaits (motion-beats.generated.js): land_hard, run_stop, stumble_f and stumble_b on
 * this hero, each also as `<name>~` for the other foot. Cached per model. Null until the bank has arrived.
 */
export function beatClips(scene, clips) {
  const bank = PERFORMED.beats; if (!bank || !PERFORMED.motion || !clips?.length) return null;
  if (beats.has(clips)) return beats.get(clips);
  const skel = skeletonOf(scene), idle = clips.find(c => c.name.toLowerCase() === 'idle'), out = [];
  if (skel) for (const name of Object.keys(bank.clips)) {
    const take = decode(name, bank);
    out.push(fit(skel, name, name, idle, idle, bank, take), fit(skel, name, `${name}~`, idle, idle, bank, mirrored(take)));
  }
  beats.set(clips, out);
  return out;
}
