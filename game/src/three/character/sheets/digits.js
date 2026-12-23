// Extend only the costume palette. Baked body and equipment keep their original
// skin indices and inverse binds, while each actor owns its finger joints.
import { Bone, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';
import { PERFORMED } from '../../performances.js';

const jointName = (digit, joint, side) => `${digit}${joint}.${side}`;

// Re-rigged heroes carry their own digit chains (thumb.01-.03 and one grouped fingers.01-.03 per mitten hand,
// "thumb01L" after GLTFLoader), and every clip curls them. The costume's digits are sculpted around their own
// knuckles, which do not sit on the native joints (skinning them to the native bones directly pivots each phalanx
// about the wrong point and shears the finger), so each costume joint keeps its pivot and FOLLOWS its native
// counterpart: it takes the native joint's flexion from rest about its own curl axis. A hand sculpted closed
// around a weapon keeps the runtime grip pose (its geometry is already a fist).
const NATIVE = { thumb: 'thumb', index: 'fingers', middle: 'fingers', ring: 'fingers', little: 'fingers' };
export function nativeDigitChains(rig) {
  const out = {};
  for (const side of ['L', 'R']) {
    const chains = {};
    for (const chain of ['thumb', 'fingers']) {
      const names = [1, 2, 3].map(j => `${chain}0${j}${side}`);
      if (names.every(n => rig.index[n] !== undefined)) chains[chain] = names;
    }
    if (chains.thumb && chains.fingers) out[side] = chains;
  }
  return out;
}

export function registerDigits(rig) {
  const digits = [];
  const baseCount = rig.mesh.skeleton.bones.length;
  const native = nativeDigitChains(rig);
  rig.digit = (side, digit, joint, point, axis, closed) => {
    const follow = native[side]?.[NATIVE[digit]]?.[Math.min(2, joint)] ?? null;
    const name = jointName(digit, joint, side);
    const position = point.clone(), curlAxis = axis.clone().normalize();
    if (side === 'R') {
      position.x *= -1;
      // A rotation axis is an axial vector under reflection.
      curlAxis.y *= -1;
      curlAxis.z *= -1;
    }
    const parent = joint ? jointName(digit, joint - 1, side) : `hand.${side}`;
    const parentIndex = rig.index[parent];
    if (parentIndex === undefined) throw new Error(`Missing parent ${parent} for ${name}`);
    rig.index[name] = baseCount + digits.length;
    digits.push({ name, parentIndex, position, curlAxis, closed, digit, joint, follow });
    // Bag mirrors the bone name along with the point when drawing the right side.
    return [[jointName(digit, joint, 'L'), 1]];
  };
  return digits;
}

const CURL = { thumb: .46, index: .78, middle: .92, ring: 1, little: 1.08 };
const RELEASE = { thumb: -.12, index: -.27, middle: -.31, ring: -.23, little: -.14 };
const FOLLOW = { thumb: .7, index: .92, middle: 1, ring: 1.04, little: 1.08 };
const _p = new Vector3(), _s = new Vector3();
const FLEX = { thumb: .18, index: .48, middle: .56, ring: .63, little: .67 };


// Performed hands (hand-bank.generated.js). A cue plays one take: `from` is where in the take the clip starts, `rate`
// its speed, chosen so the fingers open or close on the clip's own contact.
const DIGIT_ORDER = ['thumb', 'index', 'middle', 'ring', 'little'];
const CUES = {
  cast_projectile: { take: 'toss', from: .72, rate: 1.7 },
  cast_release: { take: 'flick', from: .95, rate: 1.7 },
  cast_aoe: { take: 'fan', from: .05, rate: 1.5 },
  cast_buff: { take: 'gather', from: .55, rate: 1.6 },
  cast_channel: { take: 'ripple', from: .2, rate: .85, loop: true },
  interact: { take: 'press', from: .1, rate: 1.1 },
  victory: { take: 'resolve', from: .5, rate: 1.1 },
  sit: { take: 'drum', from: 0, rate: .8, loop: true },
};
// Standing about: mostly breathing hands, now and then a stretch or a fidget. Every take starts and ends relaxed.
const IDLE = ['rest', 'rest', 'rest', 'stretch', 'rest', 'rest', 'fidget'];
const IDLE_CLIPS = /^(idle|idle_combat|walk)$/;
const takes = new Map();
let nextHands = 0; // people standing together start at different points of the round
function takeOf(name) {
  if (!takes.has(name)) {
    const take = PERFORMED.hands[name], raw = Uint8Array.from(atob(take.data), c => c.charCodeAt(0));
    takes.set(name, { ...take, q: Float32Array.from(new Int16Array(raw.buffer), v => v / 32767) });
  }
  return takes.get(name);
}
/** Turn of one phalanx at time t of a take, in hand space. */
function readTake(take, t, slot, out) {
  const at = Math.min(Math.max(t / take.duration, 0), 1) * (take.frames - 1), f = Math.min(take.frames - 2, Math.floor(at)), k = at - f;
  const a = (f * 15 + slot) * 3, b = a + 45, q = take.q;
  const x = q[a] + (q[b] - q[a]) * k, y = q[a + 1] + (q[b + 1] - q[a + 1]) * k, z = q[a + 2] + (q[b + 2] - q[a + 2]) * k;
  return out.set(x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)));
}

/** Hand space to model space, from the knuckles: fingertips, thumb side, and the axis across both. */
function handBasis(digits, side, wrist) {
  const at = (digit) => digits.find(d => d.digit === digit && d.joint === 0 && d.name.endsWith(`.${side}`))?.position;
  const index = at('index'), middle = at('middle'), little = at('little');
  if (!index || !middle || !little || !wrist) return null;
  const tips = middle.clone().sub(wrist).normalize(), across = index.clone().sub(little);
  across.addScaledVector(tips, -across.dot(tips)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(tips, across, new Vector3().crossVectors(tips, across)));
}

export function bindDigits(mesh, digits) {
  const bones = [...mesh.skeleton.bones], inverses = [...mesh.skeleton.boneInverses];
  const local = new Matrix4(), delta = new Quaternion(), restQ = new Quaternion(), scratch = new Matrix4();
  const byName = new Map(bones.map((b, i) => [b.name, i]));
  const joints = digits.map(def => {
    const bind = new Matrix4().makeTranslation(def.position.x, def.position.y, def.position.z)
      .premultiply(mesh.bindMatrix);
    const bone = new Bone();
    bone.name = def.name;
    local.multiplyMatrices(inverses[def.parentIndex], bind)
      .decompose(bone.position, bone.quaternion, bone.scale);
    bones[def.parentIndex].add(bone);
    bones.push(bone);
    inverses.push(bind.invert());
    // The native joint this one follows, with its bind (rest) local rotation from the inverse binds.
    let follow = null;
    const ni = def.follow != null ? byName.get(def.follow) : undefined;
    if (ni !== undefined && !def.closed) {
      const nb = bones[ni], pi = bones.indexOf(nb.parent);
      if (pi >= 0) {
        scratch.copy(inverses[ni]).invert().premultiply(inverses[pi]).decompose(_p, restQ, _s);
        follow = { bone: nb, rest: restQ.clone() };
      }
    }
    return { def, bone, rest: bone.quaternion.clone(), angle: 0, follow, side: def.name.at(-1), slot: DIGIT_ORDER.indexOf(def.digit) * 3 + def.joint, turn: new Quaternion() };
  });
  const toGeometry = new Matrix4().copy(mesh.bindMatrix).invert(), basis = {}, back = {};
  for (const side of ['L', 'R']) {
    const i = bones.findIndex(b => b.name === `hand${side}` || b.name === `hand.${side}`);
    const wrist = i < 0 ? null : new Vector3().setFromMatrixPosition(scratch.copy(inverses[i]).invert().premultiply(toGeometry));
    basis[side] = handBasis(digits, side, wrist);
    back[side] = basis[side]?.clone().invert();
  }
  let playing = '', clock = 0, performed = 0, life = 0, idleAt = nextHands++ % IDLE.length, take = null, takeTime = 0;
  const turn = new Quaternion(), full = new Quaternion();
  const skeleton = new Skeleton(bones, inverses);
  return {
    skeleton,
    pose(dt, clip = '') {
      const swimming = clip === 'swim' || clip === 'tread_water' || clip === 'tread';
      const cast = clip.startsWith('cast_');
      const release = clip === 'cast_release' || clip === 'cast_aoe';
      const brace = clip.startsWith('attack') || clip.startsWith('dodge') || clip === 'hit';
      const run = clip === 'sprint' || clip === 'run';
      const blend = 1 - Math.exp(-dt * (release ? 22 : 12));
      // Which performance the free hand gives now, and where in it we are.
      if (clip !== playing) { playing = clip; clock = 0; }
      clock += dt;
      const ready = PERFORMED.hands, cue = ready && CUES[clip], idle = ready && !cue && (clip === '' || IDLE_CLIPS.test(clip));
      if (cue) {
        take = takeOf(cue.take); takeTime = cue.from + clock * cue.rate;
        if (cue.loop) takeTime %= take.duration;
      } else if (idle) {
        if (!take || take !== takeOf(IDLE[idleAt])) { take = takeOf(IDLE[idleAt]); takeTime = 0; }
        takeTime += dt * .8;
        if (takeTime >= take.duration) { idleAt = (idleAt + 1) % IDLE.length; take = takeOf(IDLE[idleAt]); takeTime = 0; }
      }
      performed += ((cue ? 1 : idle ? .9 : 0) - performed) * (1 - Math.exp(-dt * (cue ? 26 : 9)));
      const settle = 1 - Math.exp(-dt * (cue ? 34 : 14)), grip = ready && takeOf('rollgrip'), gripTime = ready ? (life += dt * .55) % grip.duration : 0;
      for (const joint of joints) {
        const { def } = joint, space = basis[joint.side];
        if (space && take) {
          // A closed hand keeps its hold and only works the grip a little; an open one takes the whole performance.
          readTake(def.closed ? grip : take, def.closed ? gripTime : takeTime, joint.slot, turn);
          if (joint.side === 'R') turn.set(-turn.x, -turn.y, turn.z, turn.w);
          full.copy(space).multiply(turn).multiply(back[joint.side]);
          joint.turn.slerp(full, settle);
        }
        const share = def.closed ? (idle ? .7 : 0) : performed * (cue ? 1 : .6);   // the takes rest wider than a relaxed hand
        // The weapon hand is sculpted around its grip. The free hand shapes the spell.
        let target = 0;
        if (joint.follow) {
          // Flexion of the native joint from its rest pose (the clips only ever curl mitten digits).
          target = Math.min(1.7, joint.follow.bone.quaternion.angleTo(joint.follow.rest)) * FOLLOW[def.digit];
          joint.angle += (target - joint.angle) * (1 - Math.exp(-dt * 40));
          joint.bone.quaternion.copy(joint.rest).multiply(delta.setFromAxisAngle(def.curlAxis, joint.angle).slerp(joint.turn, share));
          continue;
        }
        if (swimming && def.closed) target = -.55 * CURL[def.digit];
        else if (def.closed) target = brace ? .045 * CURL[def.digit] : 0;
        else if (release) target = RELEASE[def.digit];
        else if (cast) target = def.digit === 'index' ? -.13 : FLEX[def.digit] * .75;
        else if (brace || run) target = FLEX[def.digit] * (brace ? 1 : .62);
        target *= def.joint === 2 ? .67 : 1;
        joint.angle += (target - joint.angle) * blend;
        joint.bone.quaternion.copy(joint.rest).multiply(delta.setFromAxisAngle(def.curlAxis, joint.angle).slerp(joint.turn, share));
      }
    },
    dispose() {
      for (const { bone } of joints) bone.removeFromParent();
      skeleton.dispose();
    },
  };
}
