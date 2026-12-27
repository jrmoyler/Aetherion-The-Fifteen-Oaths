// A body plan for every Oath boss, on the rig it shares with its species.
//
// Five bosses walk on the golem's skeleton, three on the wraith's, two on the drake's and two on the construct's, and
// under their regalia they had the same outline. Here each gets its own proportions: the vertices are scaled about the
// joints that carry them, AND the joints move to match (rest pose, inverse bind and the position tracks of every take),
// so a longer neck still bends at its base, a longer leg still stands on the ground, and hands, sockets and ornaments
// stay where the arm ends. Nothing here changes the simulation: reach and collision are the creature table's.
import { BufferAttribute, Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { variantsFor } from './character/primitive-geometry.js';

/**
 * id → { rules, ornament }. Rules are [pattern, r], first match wins:
 *   s     scale about the joint: a number, or [across, up, deep] in the bind pose
 *   thick / long   the same across and along the bone, for limbs
 *   at    where the joint moves, in bind metres (x is outward on a paired joint)
 * ornament: scale of the sculpted headdress or back-piece, then its shift [x, y, z] in bind metres.
 */
export const PROPORTIONS = Object.freeze({
  // A furnace on legs: barrel chest, bull neck, a blunt head like an anvil, a stump of a tail.
  'furnace-wyrm-vahl': { ornament: [.9], rules: [
    [/^jaw$/, { s: [1.7, 1.75, 1.35] }], [/^head$/, { s: [1.62, 1.6, 1.3], at: [0, -.1, .06] }], [/^neck2/, { thick: 1.95, long: .72 }], [/neck1/, { thick: 2.1, long: .78 }],
    [/^(chest|sternum)$/, { s: [1.75, 1.42, 1.25] }], [/^(belly|spine2)$/, { s: [1.7, 1.4, 1] }], [/^(spine1|hips)$/, { s: [1.38, 1.18, 1] }],
    [/scap/, { s: [1.5, 1.4, 1.5], at: [.15, 0, .03] }], [/upper/, { thick: 1.8, long: 1.06 }], [/fore/, { thick: 1.85, long: 1.04 }], [/carp|ftoe/, { s: [1.6, 1.15, 1.45] }],
    [/thigh/, { thick: 1.6, at: [.1, 0, 0] }], [/shin/, { thick: 1.55 }], [/meta|htoe/, { s: [1.45, 1.05, 1.35] }], [/^tail[12]$/, { thick: 1.75, long: .8 }], [/^tail/, { thick: 1.7, long: .68 }], [/wing1/, { thick: 1.5, at: [.14, .06, 0] }], [/wing|fing/, { thick: 1.18 }]] },
  // Starved and strung out: a neck like a noose, wasp waist, stilt legs, a whip of a tail, wide wings.
  'crimson-rite': { ornament: [.72], rules: [
    [/^(head|jaw)$/, { s: [.74, .8, 1.16] }], [/^neck2/, { thick: .62, long: 1.75 }], [/neck1/, { thick: .72, long: 1.7 }], [/^(chest|sternum)$/, { s: [.98, 1.3, 1.02], at: [0, .3, 0] }], [/^belly$/, { s: [.5, .5, 1], at: [0, .1, 0] }], [/^spine2$/, { s: [.6, .72, 1.1] }], [/^spine1$/, { s: [.58, .66, 1.1] }], [/^hips$/, { s: [.72, .82, 1], at: [0, .22, 0] }],
    [/scap/, { s: [.72, 1, .9] }], [/upper/, { thick: .72, long: 1.36 }], [/fore/, { thick: .66, long: 1.4 }], [/carp|ftoe/, { s: [.86, 1, 1.3] }], [/thigh/, { thick: .82, long: 1.24 }], [/shin/, { thick: .72, long: 1.3 }], [/meta/, { thick: .74, long: 1.26 }], [/htoe/, { s: [.9, 1, 1.25] }], [/^tail/, { thick: .58, long: 1.42 }], [/wing1/, { long: 1.3, thick: .85 }], [/wing2/, { long: 1.32, thick: .9 }], [/fing/, { long: 1.3, thick: .9 }]] },
  // Tall, stooped, narrow: long arms for high shelves, a small bowed head on a neck pushed forward.
  'glacier-librarian': { ornament: [.8, [0, .02, -.06]], rules: [
    [/^head$/, { s: [.86, 1.12, .9], at: [0, -.02, .1] }], [/^neck$/, { long: 1.8, thick: .9, at: [0, -.05, .1] }], [/^chest$/, { s: [.72, 1.08, .86], at: [0, .06, .12] }], [/^spine1$/, { s: [.56, 1.35, .66] }], [/^hips$/, { s: [.72, .95, .8] }],
    [/clav/, { s: [.72, .8, .8] }], [/upperarm/, { thick: .62, long: 1.2 }], [/forearm/, { thick: .7, long: 1.34 }], [/hand/, { s: [.8, 1.25, .8] }], [/thigh/, { thick: .72, long: 1.36 }], [/shin/, { thick: .7, long: 1.4 }], [/foot|toe/, { s: [.8, 1, 1] }]] },
  // A thunderhead: all shoulder and fist over hips no wider than a man's, the head sunk between.
  'thunderhead-colossus': { ornament: [1.12, [0, .1, 0]], rules: [
    [/^(head|neck)$/, { s: .74, at: [0, -.02, .06] }], [/^chest$/, { s: [1.5, 1.28, 1.3], at: [0, .06, 0] }], [/^spine1$/, { s: [.64, 1.12, .72] }], [/^hips$/, { s: [.62, .85, .78] }],
    [/clav/, { s: [1.3, 1.3, 1.3] }], [/upperarm/, { thick: 1.3, long: 1.02, at: [.1, .08, 0] }], [/forearm/, { thick: 1.72, long: 1.06 }], [/hand/, { s: 1.75 }], [/thigh/, { thick: .76, long: 1.05 }], [/shin/, { thick: .84 }], [/foot|toe/, { s: [.95, 1, 1] }]] },
  // Half of it is mouth.
  'abyssal-maw': { ornament: [1.15], rules: [
    [/^jaw$/, { s: [2.1, 1.9, 2.05], at: [0, -.12, 0] }], [/^tongue$/, { s: 1.5 }], [/^head$/, { s: [2.05, 1.7, 1.85], at: [0, .06, .04] }], [/^neck_end|^spine9/, { thick: 1.6 }], [/^hood/, { s: [1.5, 1.35, 1.2], at: [.1, 0, -.02] }], [/^spine[78]/, { thick: 1.45, long: 1.05 }], [/^spine[56]/, { thick: 1.3, long: 1.08 }], [/^spine/, { thick: 1.12 }], [/^tail[456]/, { thick: .8 }]] },
  // A landslide with fists: wide, low, no neck, and one arm twice the other.
  'geode-titan': { ornament: [1.08, [0, -.04, 0]], rules: [
    [/^head$/, { s: [.92, .92, .87], at: [0, .08, .18] }], [/^neck$/, { s: [.86, .98, .84], at: [0, -.05, .15] }], [/^chest$/, { s: [1.36, 1.02, 1.42], at: [0, -.04, .06] }], [/^spine1$/, { s: [1.42, 1, 1.5] }], [/^hips$/, { s: [1.36, 1, 1.4] }],
    [/upperarm_R|upperarmR/, { thick: 1.6, long: 1.02, at: [.14, .06, 0] }], [/forearm_R|forearmR/, { thick: 2.1, long: 1.05 }], [/hand_R|handR/, { s: 2.05 }], [/upperarm/, { thick: 1.05, at: [.08, -.02, 0] }], [/forearm/, { thick: 1.12 }], [/hand/, { s: 1.1 }],
    [/thigh/, { thick: 1.3, long: .74, at: [.1, 0, 0] }], [/shin/, { thick: 1.4, long: .72 }], [/foot|toe/, { s: [1.35, .95, 1.2] }]] },
  // The one that conducts: no waist to speak of, a long throat, arms that reach the last row.
  'hollow-chorus': { ornament: [.62], rules: [
    [/^(head|jaw)$/, { s: [.92, 1.3, .95] }], [/^neck$/, { long: 2.6, thick: .8 }], [/^chest$/, { s: [.82, 1.12, .8], at: [0, .16, 0] }], [/^spine1$/, { s: [.7, 1.4, .7], at: [0, .12, 0] }], [/^hips$/, { at: [0, .2, 0] }], [/clav/, { s: 1 }], [/upperarm/, { long: 1.38, thick: .85 }], [/forearm/, { long: 1.5, thick: .85 }], [/hand/, { s: 1.35 }], [/cloth\d_1/, { s: [1, 1.2, 1] }], [/cloth/, { s: [1.15, 1.25, 1.15] }]] },
  // An old trunk: thick at the base, arms like boughs that touch the ground.
  'elder-graft-behemoth': { ornament: [1.18, [0, .06, 0]], rules: [
    [/^(head|neck)$/, { s: .82, at: [0, -.05, .1] }], [/^chest$/, { s: [1.28, 1.05, 1.3] }], [/^spine1$/, { s: [1.5, 1.1, 1.55] }], [/^hips$/, { s: [1.6, 1.05, 1.6] }], [/upperarm/, { thick: 1.35, long: 1.12, at: [.08, 0, 0] }], [/forearm/, { thick: 1.75, long: 1.16 }], [/hand/, { s: 1.5 }], [/thigh/, { thick: 1.55, long: .82, at: [.1, 0, 0] }], [/shin/, { thick: 1.7, long: .8 }], [/foot|toe/, { s: [1.5, 1, 1.45] }]] },
  // A still on needles: the abdomen is the vessel, the rest is what carries it.
  'mother-of-vials': { ornament: [1.3, [0, .1, -.08]], rules: [
    [/^abdomen$/, { s: [1.62, 1.6, 1.55], at: [0, .16, -.06] }], [/^hips$/, { s: [.86, .9, 1], at: [0, .1, 0] }], [/fang/, { s: [1.2, 1.7, 1.3] }], [/palp/, { s: 1.2 }], [/femur/, { thick: .8, long: 1.16 }], [/tibia/, { thick: .72, long: 1.1 }], [/tarsus/, { thick: .7 }]] },
  // Drawn upward: narrow, weightless, all wing.
  'seraph-last-light': { ornament: [1.14, [0, .04, 0]], rules: [
    [/^(head|jaw)$/, { s: [.82, .98, .84], at: [0, .03, 0] }], [/^neck$/, { long: 1.6, thick: .8 }], [/^chest$/, { s: [.8, 1.12, .84], at: [0, .06, 0] }], [/^spine1$/, { s: [.6, 1.3, .64] }], [/clav/, { s: .9 }], [/upperarm/, { thick: .78, long: 1.12 }], [/forearm/, { thick: .78, long: 1.2 }], [/hand/, { s: [.9, 1.15, .9] }], [/cloth\d_[23]/, { s: [.86, 1.35, .86] }]] },
  // Not so much a body as what a well of gravity has collected: a ball of rock with hands.
  'gravemass': { ornament: [.92, [0, -.04, -.04]], rules: [
    [/^(head|neck)$/, { s: [.6, .56, .6], at: [0, -.34, .26] }], [/^chest$/, { s: [1.34, 1.26, 1.62], at: [0, 0, .04] }], [/^spine1$/, { s: [1.2, 1.1, 1.4] }], [/^hips$/, { s: [.9, .9, 1] }], [/upperarm/, { thick: 1.0, long: .72, at: [.18, -.18, .1] }], [/forearm/, { thick: 1.42, long: 1.12, at: [.1, -.08, .04] }], [/hand/, { s: 1.9, at: [0, -.1, 0] }],
    [/thigh/, { thick: .8, long: .72 }], [/shin/, { thick: .84, long: .7 }], [/foot|toe/, { s: .95 }]] },
  // A column of cloth with a gap for a face.
  'absent-magistrate': { ornament: [1.1, [0, .1, 0]], rules: [
    [/^(head|jaw)$/, { s: [.86, 1.12, .9], at: [0, .06, 0] }], [/^neck$/, { long: 1.9, thick: .9 }], [/^chest$/, { s: [1.3, 1.14, 1.1], at: [0, .2, 0] }], [/^spine1$/, { s: [1.05, 1.3, 1], at: [0, .14, 0] }], [/^hips$/, { at: [0, .16, 0] }], [/clav/, { s: [1.5, 1, 1.2] }], [/upperarm/, { thick: 1.25, long: 1.15 }], [/forearm/, { thick: 1.3, long: 1.2 }], [/hand/, { s: 1.3 }], [/cloth\d_1/, { s: [1.2, 1.3, 1.2] }], [/cloth/, { s: [1.3, 1.35, 1.3] }]] },
  // Folded from one sheet: nothing but edges, on legs like a crane's.
  'the-unfolded': { ornament: [1.1, [0, .06, 0]], rules: [
    [/^(head|neck)$/, { s: [.6, 1.0, .8], at: [0, .08, .02] }], [/^chest$/, { s: [.86, 1, .66], at: [0, .05, 0] }], [/^spine1$/, { s: [.42, 1.3, .46] }], [/^hips$/, { s: [.58, .82, .62] }], [/clav/, { s: [.8, .7, .7] }], [/upperarm/, { thick: .5, long: 1.3 }], [/forearm/, { thick: .66, long: 1.42 }], [/hand/, { s: [.7, 1.5, .7] }], [/thigh/, { thick: .58, long: 1.5 }], [/shin/, { thick: .56, long: 1.62 }], [/foot/, { s: [.66, 1, .9] }], [/toe/, { s: [.6, 1, 1.4] }]] },
  // A clock case that stood up: drum of a chest, thin brass shanks.
  'escapement-engine': { ornament: [1.16, [0, .02, -.1]], rules: [
    [/^(head|neck)$/, { s: [.8, .86, .8], at: [0, .06, 0] }], [/^chest$/, { s: [1.24, 1.26, 1.5], at: [0, .06, 0] }], [/^spine1$/, { s: [.8, 1.1, .9] }], [/^hips$/, { s: [.92, .9, 1] }], [/upperarm/, { thick: .74, long: 1.08, at: [.12, .04, 0] }], [/forearm/, { thick: 1.34, long: 1.1 }], [/hand/, { s: 1.4 }], [/thigh/, { thick: .72, long: 1.08 }], [/shin/, { thick: 1.12, long: 1.08 }], [/foot|toe/, { s: [1.2, 1, 1.15] }]] },
  // A gatehouse: square, wall-wide, legs like buttresses, and a shield arm.
  'bulwark-prime': { ornament: [.66, [0, -.1, -.05]], rules: [
    [/^(head|neck)$/, { s: [.66, .62, .7], at: [0, -.16, .1] }], [/^chest$/, { s: [1.46, 1.12, 1.22], at: [0, 0, 0] }], [/^spine1$/, { s: [1.5, .95, 1.3] }], [/^hips$/, { s: [1.5, 1, 1.3] }], [/upperarm/, { thick: 1.24, long: .95, at: [.2, .02, 0] }], [/forearm/, { thick: 1.42, long: .98 }], [/hand/, { s: 1.25 }], [/thigh/, { thick: 1.42, long: .86, at: [.16, 0, 0] }], [/shin/, { thick: 1.7, long: .84 }], [/foot|toe/, { s: [1.7, 1, 1.35] }]] },
});

const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _d = new Vector3(), _o = new Vector3(), _n = new Vector3();
const bindOf = (skeleton, i) => new Matrix4().copy(skeleton.boneInverses[i]).invert();

/** Where every joint goes, and the matrix that takes the skin on it along. All in the space of the bind pose. */
export function planBody(skeleton, spec) {
  const bones = skeleton.bones, index = new Map(bones.map((b, i) => [b, i])), bind = bones.map((_, i) => bindOf(skeleton, i));
  const at = bind.map((m) => new Vector3().setFromMatrixPosition(m)), to = at.map((p) => p.clone()), skin = [], normal = [], done = new Uint8Array(bones.length);
  const depth = (b) => { let n = 0; for (let k = b; k; k = k.parent) n++; return n; };
  const order = bones.map((_, i) => i).sort((a, b) => depth(bones[a]) - depth(bones[b]));
  for (const i of order) {
    const bone = bones[i], parent = index.get(bone.parent), rule = spec.rules.find(([p]) => p.test(bone.name))?.[1] ?? {}, j = at[i];
    if (parent !== undefined) to[i].copy(j).applyMatrix4(skin[parent]);
    if (rule.at) { const s = Math.abs(j.x) > .04 ? Math.sign(j.x) : 0; to[i].x += rule.at[0] * s; to[i].y += rule.at[1]; to[i].z += rule.at[2]; }
    const m = new Matrix4();
    if (rule.long || rule.thick) {
      // Along the bone: toward the child that carries the chain on.
      const kids = bone.children.filter((c) => index.has(c) && !/^half_/.test(c.name)).map((c) => at[index.get(c)]).sort((a, b) => b.distanceToSquared(j) - a.distanceToSquared(j));
      const twin = /^half_/.test(bone.name) ? bones.findIndex((b) => b.name === bone.name.slice(5)) : -1;
      const end = kids[0] ?? (twin >= 0 ? bones[twin].children.map((c) => at[index.get(c)]).find(Boolean) : null);
      const axis = end ? _d.subVectors(end, j).normalize().clone() : parent !== undefined ? j.clone().sub(at[parent]).normalize() : new Vector3(0, 1, 0);
      const a = rule.thick ?? 1, b = (rule.long ?? 1) - a, e = m.elements;
      e[0] = a + b * axis.x * axis.x; e[4] = b * axis.x * axis.y; e[8] = b * axis.x * axis.z; e[1] = e[4]; e[5] = a + b * axis.y * axis.y; e[9] = b * axis.y * axis.z; e[2] = e[8]; e[6] = e[9]; e[10] = a + b * axis.z * axis.z;
    } else { const s = rule.s ?? 1; if (typeof s === 'number') m.makeScale(s, s, s); else m.makeScale(s[0], s[1], s[2]); }
    normal[i] = new Matrix3().setFromMatrix4(m).invert().transpose();
    _p.copy(j).applyMatrix4(m); m.setPosition(to[i].x - _p.x, to[i].y - _p.y, to[i].z - _p.z);
    skin[i] = m; done[i] = 1;
  }
  // Stand it back on the ground: the feet give the height, everything above follows.
  let lift = 0, feet = 0; bones.forEach((b, i) => { if (/^(toe|htoe|ftoe|tarsus\d)/.test(b.name)) { lift += at[i].y - to[i].y; feet++; } });
  if (feet) { lift /= feet; const up = new Matrix4().makeTranslation(0, lift, 0); for (const i of order) if (bones[i].name !== 'root') { to[i].y += lift; skin[i].premultiply(up); } }
  // Local shift of each rest position, for the bones themselves and for the position tracks of the takes.
  const shift = new Map(), inverses = [];
  bones.forEach((bone, i) => {
    const parent = index.get(bone.parent), delta = to[i].clone().sub(at[i]); if (parent !== undefined) delta.sub(_o.subVectors(to[parent], at[parent]));
    const frame = parent !== undefined ? bind[parent] : null; if (frame) { frame.decompose(_p, _q, _n); delta.applyQuaternion(_q.invert()).divide(_n); }
    if (delta.lengthSq() > 1e-10) shift.set(bone.name, delta);
    inverses.push(new Matrix4().copy(bind[i]).setPosition(to[i]).invert());
  });
  return { skin, normal, inverses, shift, joints: new Map(bones.map((b, i) => [b.name, to[i]])), lift };
}

/** Carry the skin along: each vertex by the joints that hold it. */
export function reshape(geometry, plan) {
  const { position, normal, skinIndex, skinWeight } = geometry.attributes, n = position.count, pos = new BufferAttribute(new Float32Array(n * 3), 3), nor = normal && new BufferAttribute(new Float32Array(n * 3), 3);
  for (let i = 0; i < n; i++) {
    _p.fromBufferAttribute(position, i); _o.set(0, 0, 0); if (normal) _n.set(0, 0, 0); let total = 0;
    for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k); if (!w) continue; const j = skinIndex.getComponent(i, k); total += w; _o.addScaledVector(_d.copy(_p).applyMatrix4(plan.skin[j]), w); if (normal) _n.addScaledVector(_d.fromBufferAttribute(normal, i).applyMatrix3(plan.normal[j]), w); }
    _o.multiplyScalar(1 / (total || 1)); pos.setXYZ(i, _o.x, Math.max(Math.min(_p.y, .005), _o.y), _o.z); if (normal) { _n.normalize(); nor.setXYZ(i, _n.x, _n.y, _n.z); }
  }
  geometry.setAttribute('position', pos); if (normal) geometry.setAttribute('normal', nor);
  geometry.computeBoundingBox(); geometry.computeBoundingSphere(); return geometry;
}

const plans = new WeakMap(), built = new WeakMap();
/** Give a boss its body. Geometry and plan are shared by every body of the same boss; joints belong to the instance. */
export function proportion(body, creature) {
  const spec = creature.role === 'boss' ? PROPORTIONS[creature.id] : null; if (!spec) return null;
  let plan = null; const before = body.height, seen = new Map(), moved = new Set();
  for (const mesh of body.meshes) {
    if (!mesh.isSkinnedMesh || !mesh.geometry.attributes.skinIndex) continue;
    const source = mesh.geometry, variants = variantsFor(plans, source), skeleton = mesh.skeleton;
    let mine = built.get(source); if (!mine) built.set(source, mine = new Map());
    // Meshes may share a skeleton: it is measured once, before its joints move.
    if (!mine.has(creature.id)) mine.set(creature.id, seen.get(skeleton) ?? planBody(skeleton, spec));
    const own = mine.get(creature.id); plan ??= own;
    if (!variants.has(creature.id)) variants.set(creature.id, reshape(source.clone(), own));
    mesh.geometry = variants.get(creature.id);
    if (seen.has(skeleton)) continue;
    seen.set(skeleton, own); skeleton.boneInverses = own.inverses;
    for (const bone of skeleton.bones) { const d = own.shift.get(bone.name); if (d && !moved.has(bone)) bone.position.add(d); moved.add(bone); }
  }
  if (!plan) return null;
  body.root.updateMatrixWorld(true);
  body.jointShift = { id: creature.id, shift: plan.shift }; body.ornament = spec.ornament;
  if (before) { let top = 0; for (const mesh of body.meshes) if (mesh.isSkinnedMesh) top = Math.max(top, mesh.geometry.boundingBox?.max.y ?? 0); if (top > .3) body.height = top * (body.root.children[0]?.scale?.y || 1); }
  return plan;
}

const shifted = new WeakMap();
/** The species' takes with their joints where this body has them. Cached per boss, for the life of the source clips. */
export function shiftClips(raw, jointShift) {
  if (!jointShift?.shift.size) return raw;
  let byId = shifted.get(raw); if (!byId) shifted.set(raw, byId = new Map());
  if (!byId.has(jointShift.id)) byId.set(jointShift.id, raw.map((source) => {
    const clip = source.clone();
    for (const track of clip.tracks) {
      const m = /^(.*)\.position$/.exec(track.name), d = m && jointShift.shift.get(m[1]); if (!d) continue;
      for (let i = 0; i < track.values.length; i += 3) { track.values[i] += d.x; track.values[i + 1] += d.y; track.values[i + 2] += d.z; }
    }
    return clip;
  }));
  return byId.get(jointShift.id);
}
