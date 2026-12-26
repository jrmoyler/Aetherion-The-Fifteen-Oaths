// Body plans on top of the forge creatures: heavier necks and haunches where a species reads as a pipe, and a
// headdress of its own for every wraith, which all left the forge under the same hat.
//
// Everything happens once per species in bind space, on a copy of the shared geometry: joints, weights, clips and
// sockets are untouched, so a thicker serpent still swims, bites and dies on its own animations.
import { BufferAttribute, Matrix4, Vector3 } from 'three';
import { variantsFor } from './character/primitive-geometry.js';
import { proportion } from './creatureProportions.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

/** Girth by joint: [pattern, across the bone, uniform about the joint]. First match wins. */
const GIRTH = {
  serpent: [[/^(head|jaw|tongue)$/, 0, 1.42], [/^hood/, 0, 1.6], [/^neck_end|^spine9/, 1.42], [/^spine[5-8]/, 1.6], [/^spine|^hips|^tail1$/, 1.78], [/^tail[2-3]/, 1.7], [/^tail/, 1.55]],
  raptor: [[/^(head|jaw)$/, 0, 1.3], [/neck/, 1.55], [/^(chest|sternum|spine1|belly|hips)$/, 1.3], [/^tail[1-2]/, 1.5], [/^tail/, 1.4], [/thigh/, 1.42], [/shin/, 1.36], [/^(meta|toe)/, 1.22], [/arm|hand/, 1.32]],
  stag: [[/neck/, 1.22], [/thigh|^upper|shoulder/, 1.12]],
};
/** What each wraith wears. The witch's hat stays with the Court, whose sheet shows it. */
const HEADDRESS = { 'archive-wraith': 'mitre', 'drowned-wraith': 'kasa', 'masked-wraith': 'hood', 'hollow-chorus': 'hood', 'absent-magistrate': 'mitre' };

export const formOf = (creature) => ({ girth: GIRTH[creature.archetype] ?? null, headdress: creature.archetype === 'wraith' ? HEADDRESS[creature.id] ?? null : null });

/** Swell bind-space positions about the bones that carry them. */
export function swell(position, skinIndex, skinWeight, skeleton, table) {
  const joints = skeleton.bones.map((bone, i) => {
    const rule = table.find(([pattern]) => pattern.test(bone.name)); if (!rule) return null;
    const at = new Vector3().setFromMatrixPosition(new Matrix4().copy(skeleton.boneInverses[i]).invert());
    // The axis runs to the child that continues the chain; a tip keeps the direction of its parent.
    const kin = (b) => { const k = skeleton.bones.indexOf(b); return k < 0 ? null : new Vector3().setFromMatrixPosition(new Matrix4().copy(skeleton.boneInverses[k]).invert()); };
    const next = bone.children.filter((b) => b.isBone && !/^half_/.test(b.name)).map(kin).filter(Boolean).sort((a, b) => b.distanceToSquared(at) - a.distanceToSquared(at))[0], back = bone.parent?.isBone ? kin(bone.parent) : null;
    const axis = next ? next.clone().sub(at) : back ? at.clone().sub(back) : new Vector3(0, 1, 0);
    return { at, axis: axis.lengthSq() > 1e-8 ? axis.normalize() : new Vector3(0, 1, 0), across: rule[1], all: rule[2] };
  });
  const p = new Vector3(), d = new Vector3(), out = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i); out.set(0, 0, 0); let total = 0;
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k), j = joints[skinIndex.getComponent(i, k)]; if (!w) continue; total += w;
      if (!j) { out.addScaledVector(p, w); continue; }
      d.subVectors(p, j.at);
      if (j.all) d.multiplyScalar(j.all); else { const s = d.dot(j.axis); d.addScaledVector(j.axis, -s).multiplyScalar(j.across).addScaledVector(j.axis, s); }
      out.addScaledVector(d.add(j.at), w);
    }
    if (total > 0) position.setXYZ(i, out.x / total, Math.max(Math.min(p.y, .01), out.y / total), out.z / total);   // never through the ground
  }
}

/** Reshape the forge hat, a separate piece worn over the sculpted hood. Bare: folded away inside the skull. */
function headdress(position, kind, { y: brimY, z: cz, r: brimR, height }) {
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i) - cz, r = Math.hypot(x, z);
    if (y < 2.165 || r > brimR + .06) continue;
    if (kind === 'hood') { position.setXYZ(i, 0, 2.12, .08); continue; }
    const front = r > 1e-4 ? z / r : 0, side = r > 1e-4 ? x / r : 0, out = clamp01((r - .17) / (brimR - .17)), up = y - brimY;
    let rr, yy, zz = -.07;
    if (up > .1) {                       // the crown
      const h = clamp01((up - .1) / (height - .1));
      if (kind === 'mitre') { rr = lerp(.2, .03, h ** 2.2) * (1 + .3 * h * Math.abs(side)); yy = brimY + .1 + .5 * h; }
      else { rr = lerp(.3, .015, h); yy = brimY + .11 + .17 * h; }
    } else if (kind === 'mitre') { rr = lerp(.17, .222, out); yy = brimY + .02 + up * .7 + .07 * smooth(.3, 1, front); }
    else { rr = lerp(.26, brimR * 1.24, out); yy = brimY + .13 - .24 * out + up * .3; }
    const s = r > 1e-4 ? rr / r : 0; position.setXYZ(i, x * s, yy, z * s + cz + zz);
  }
}

const plans = new WeakMap();
/** Give a mob's body its own plan. Geometry is shared between every creature of the same species. */
export function shapeCreature(body, creature) {
  shapeSpecies(body, creature);
  proportion(body, creature);   // each Oath boss has a body plan of its own
}
function shapeSpecies(body, creature) {
  const { girth, headdress: hat } = formOf(creature); if (!girth && !hat) return;
  for (const mesh of body.meshes) {
    if (!mesh.isSkinnedMesh || !mesh.geometry.attributes.skinIndex) continue;
    const source = mesh.geometry, key = girth ? creature.archetype : creature.id;
    const variants = variantsFor(plans, source);
    if (!variants.has(key)) {
      const geometry = source.clone(), a = source.attributes.position, position = new BufferAttribute(new Float32Array(a.count * 3), 3);
      for (let i = 0; i < a.count; i++) position.setXYZ(i, a.getX(i), a.getY(i), a.getZ(i));
      if (girth) swell(position, geometry.attributes.skinIndex, geometry.attributes.skinWeight, mesh.skeleton, girth);
      if (hat && mesh.material.name === 'accent') headdress(position, hat, { y: 2.27, z: .04, r: .46, height: .4 });
      geometry.setAttribute('position', position);
      if (hat) { const n = geometry.attributes.normal.clone(); geometry.computeVertexNormals(); const m = geometry.attributes.normal; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - position.getX(i)) + Math.abs(a.getY(i) - position.getY(i)) > 1e-5) n.setXYZ(i, m.getX(i), m.getY(i), m.getZ(i)); geometry.setAttribute('normal', n); }
      geometry.computeBoundingBox(); geometry.computeBoundingSphere(); variants.set(key, geometry);
    }
    mesh.geometry = variants.get(key);
  }
}
