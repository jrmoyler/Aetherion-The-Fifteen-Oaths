// Two-bone IK (analytic, law of cosines) and the bone-space helpers that apply it to a three.js skeleton.
// The solver is pure vector math on world positions so it is unit-tested without a renderer.
import { Quaternion, Vector3 } from 'three';

const _ab = new Vector3(), _ac = new Vector3(), _at = new Vector3(), _n = new Vector3(), _bend = new Vector3();
const _q = new Quaternion();

/**
 * Solve a two-segment chain root `a` → mid `b` → end `c` so the end reaches `target`, keeping segment lengths and
 * the current bend plane (falls back to `pole`, a direction the mid joint should point toward, when straight).
 * Writes the new mid / end world positions into outB / outC and returns the reach ratio (1 = reached).
 */
export function solveTwoBone(a, b, c, target, pole, outB, outC) {
  const l1 = b.distanceTo(a), l2 = c.distanceTo(b);
  _at.subVectors(target, a);
  const dist = _at.length();
  if (l1 < 1e-6 || l2 < 1e-6 || dist < 1e-6) { outB.copy(b); outC.copy(c); return 0; }
  const reach = Math.max(Math.abs(l1 - l2) * 1.0005, Math.min(dist, (l1 + l2) * 0.9995));
  _at.multiplyScalar(1 / dist);
  // Bend direction: keep the limb's current bend plane (normal = ab × ac); the pole decides when it is straight.
  _ab.subVectors(b, a); _ac.subVectors(c, a);
  _n.crossVectors(_ab, _ac);
  if (_n.lengthSq() < 1e-10 && pole) _n.crossVectors(pole, _at);
  if (_n.lengthSq() < 1e-10) { _n.crossVectors(_bend.set(0, 0, 1), _at); if (_n.lengthSq() < 1e-10) _n.set(1, 0, 0); }
  _bend.crossVectors(_at, _n);
  _bend.normalize();
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + reach * reach - l2 * l2) / (2 * l1 * reach)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  outB.copy(a).addScaledVector(_at, l1 * cosA).addScaledVector(_bend, l1 * sinA);
  outC.copy(a).addScaledVector(_at, reach);
  return reach / dist;
}

const _wq = new Quaternion(), _pq = new Quaternion(), _from = new Vector3(), _to = new Vector3();
const _pa = new Vector3(), _pb = new Vector3(), _pc = new Vector3(), _nb = new Vector3(), _nc = new Vector3();

/** Rotate `bone` (in world space) so the direction pivot→fromPt becomes pivot→toPt, weighted by w. */
export function rotateBoneToward(bone, pivot, fromPt, toPt, w = 1) {
  _from.subVectors(fromPt, pivot); _to.subVectors(toPt, pivot);
  if (_from.lengthSq() < 1e-10 || _to.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(_from.normalize(), _to.normalize());
  if (w < 1) _q.slerp(_wq.identity(), 1 - w);
  applyWorldRotation(bone, _q);
}

/** Premultiply a world-space rotation onto a bone, expressed back in its parent's space. */
export function applyWorldRotation(bone, q) {
  bone.getWorldQuaternion(_wq);
  _wq.premultiply(q);
  if (bone.parent) { bone.parent.getWorldQuaternion(_pq); _wq.premultiply(_pq.invert()); }
  bone.quaternion.copy(_wq);
  bone.updateWorldMatrix(false, false);
}

/** Set a bone's world quaternion exactly (used to keep the foot's animated orientation after the leg moved). */
export function setWorldQuaternion(bone, q) {
  _wq.copy(q);
  if (bone.parent) { bone.parent.getWorldQuaternion(_pq); _wq.premultiply(_pq.invert()); }
  bone.quaternion.copy(_wq);
  bone.updateWorldMatrix(false, false);
}

/**
 * Drive a leg (thigh → shin → foot) so the foot lands on `target` (world). `pole` world direction for the knee.
 * Keeps the foot's world orientation (the caller can tilt it afterwards). Weight blends from the animated pose.
 */
const _footQ = new Quaternion(), _tgt = new Vector3();
export function legIK(leg, target, pole, w = 1) {
  if (w <= 1e-3) return 1;
  const { thigh, shin, foot } = leg;
  thigh.getWorldPosition(_pa); shin.getWorldPosition(_pb); foot.getWorldPosition(_pc);
  foot.getWorldQuaternion(_footQ);
  _to.copy(_pc).lerp(target, w);
  const target2 = _tgt.copy(_to);
  const reach = solveTwoBone(_pa, _pb, _pc, target2, pole, _nb, _nc);
  rotateBoneToward(thigh, _pa, _pb, _nb, 1);
  shin.getWorldPosition(_pb); foot.getWorldPosition(_pc);
  rotateBoneToward(shin, _pb, _pc, _nc, 1);
  setWorldQuaternion(foot, _footQ);
  return reach;
}
