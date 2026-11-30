// Extend only the costume palette. Baked body and equipment keep their original
// skin indices and inverse binds, while each actor owns its finger joints.
import { Bone, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';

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
    return { def, bone, rest: bone.quaternion.clone(), angle: 0, follow };
  });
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
      for (const joint of joints) {
        const { def } = joint;
        // The weapon hand is sculpted around its grip. The free hand shapes the spell.
        let target = 0;
        if (joint.follow) {
          // Flexion of the native joint from its rest pose (the clips only ever curl mitten digits).
          target = Math.min(1.7, joint.follow.bone.quaternion.angleTo(joint.follow.rest)) * FOLLOW[def.digit];
          joint.angle += (target - joint.angle) * (1 - Math.exp(-dt * 40));
          joint.bone.quaternion.copy(joint.rest).multiply(delta.setFromAxisAngle(def.curlAxis, joint.angle));
          continue;
        }
        if (swimming && def.closed) target = -.55 * CURL[def.digit];
        else if (def.closed) target = brace ? .045 * CURL[def.digit] : 0;
        else if (release) target = RELEASE[def.digit];
        else if (cast) target = def.digit === 'index' ? -.13 : FLEX[def.digit] * .75;
        else if (brace || run) target = FLEX[def.digit] * (brace ? 1 : .62);
        target *= def.joint === 2 ? .67 : 1;
        joint.angle += (target - joint.angle) * blend;
        joint.bone.quaternion.copy(joint.rest).multiply(delta.setFromAxisAngle(def.curlAxis, joint.angle));
      }
    },
    dispose() {
      for (const { bone } of joints) bone.removeFromParent();
      skeleton.dispose();
    },
  };
}
