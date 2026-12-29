// Legs for people the clips do not cover: feet that stay where they stand until the body has turned too far and then step
// round after it, and knees that bend when somebody ducks. Works over whatever clip is playing, and undoes itself first.
import { Quaternion, Vector3 } from 'three';
import { applyWorldRotation, rotateBoneToward, setWorldQuaternion } from '../anim-ik.js';

const UP = new Vector3(0, 1, 0), across = new Vector3(), pole = new Vector3(), q = new Quaternion(), spot = [new Vector3(), new Vector3()], turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LIFT = .075, STEP = .27, a = new Vector3(), b = new Vector3(), c3 = new Vector3(), along = new Vector3(), knee = new Vector3(), sole = new Quaternion();

/** Put a foot down at `to` with the knee always toward `pole`: a leg that is nearly straight has no bend of its own to keep, and a robe shows a knee that goes sideways. */
function place(l, to, pole) {
  l.thigh.getWorldPosition(a); l.shin.getWorldPosition(b); l.foot.getWorldPosition(c3); l.foot.getWorldQuaternion(sole);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c3); along.subVectors(to, a); const d = Math.max(Math.abs(l1 - l2) * 1.001, Math.min(along.length(), (l1 + l2) * .9985)); along.normalize();
  const cos = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  knee.copy(pole).addScaledVector(along, -pole.dot(along)).normalize().multiplyScalar(l1 * Math.sqrt(1 - cos * cos)).addScaledVector(along, l1 * cos).add(a); along.multiplyScalar(d).add(a);
  rotateBoneToward(l.thigh, a, b, knee); l.shin.getWorldPosition(b); l.foot.getWorldPosition(c3); rotateBoneToward(l.shin, b, c3, along); setWorldQuaternion(l.foot, sole);
}

/** S: bone sockets. unit: metres of a grown person's 1.8 m in this body, times its scale. */
export function makeLegs(S, unit = 1) {
  const legs = ['L', 'R'].map((s) => ({ thigh: S[`thigh.${s}`], shin: S[`shin.${s}`], foot: S[`foot.${s}`], x: 0, z: 0, yaw: 0, fx: 0, fz: 0, fyaw: 0, t: 1 }));
  const hips = S.hips, bent = [hips, S.spine1, S.spine2, S.neck, ...legs.flatMap((l) => [l.thigh, l.shin, l.foot])].filter(Boolean), kept = bent.map(() => new Quaternion()), base = new Vector3();
  if (!hips || legs.some((l) => !l.thigh || !l.shin || !l.foot)) return { restore() {}, apply() {} };
  let dirty = false, hold = 0, planted = false;
  return {
    /** Before the clip moves on: a held pose would otherwise be bent twice. */
    restore() { if (!dirty) return; dirty = false; hips.position.copy(base); for (let i = 0; i < bent.length; i++) bent[i].quaternion.copy(kept[i]); },
    /** duck 0..1; stand: keep the feet down; vx, vz: how the body drifts, so a step lands ahead of it. */
    apply(dt, yaw, duck, stand, vx = 0, vz = 0) {
      hold += ((stand ? 1 : 0) - hold) * Math.min(1, dt * (stand ? 9 : 14)); if (!stand && hold < .03) { hold = 0; planted = false; }
      if (duck < .01 && !hold) return;
      dirty = true; base.copy(hips.position); for (let i = 0; i < bent.length; i++) kept[i].copy(bent[i].quaternion);
      for (let i = 0; i < 2; i++) legs[i].foot.getWorldPosition(spot[i]);
      if (hold) for (let i = 0; i < 2; i++) {
        const l = legs[i], other = legs[1 - i], tx = spot[i].x + vx * .2, tz = spot[i].z + vz * .2;
        if (!planted) { l.x = l.fx = spot[i].x; l.z = l.fz = spot[i].z; l.yaw = l.fyaw = yaw; l.t = 1; if (i) planted = true; continue; }
        const off = Math.hypot(tx - l.x, tz - l.z), round = Math.abs(turn(yaw - l.yaw));
        if (l.t >= 1 && other.t >= .75 && (off > .13 * unit || round > .42) && off + round * .3 >= Math.hypot(spot[1 - i].x - other.x, spot[1 - i].z - other.z) * .7) { l.fx = l.x; l.fz = l.z; l.fyaw = l.yaw; l.t = 0; }
        if (l.t < 1) { l.t = Math.min(1, l.t + dt / STEP); const k = l.t * l.t * (3 - 2 * l.t); l.x = l.fx + (tx - l.fx) * k; l.z = l.fz + (tz - l.fz) * k; l.yaw = l.fyaw + turn(yaw - l.fyaw) * k; }
        // Left far behind (a stutter, a long skip): follow at once rather than stretch.
        if (off > .7 * unit) { l.x = spot[i].x; l.z = spot[i].z; l.yaw = yaw; l.t = 1; }
        spot[i].x += (l.x - spot[i].x) * hold; spot[i].z += (l.z - spot[i].z) * hold; spot[i].y += Math.sin(l.t * Math.PI) * LIFT * unit * hold;
      }
      const s = Math.sin(yaw), c = Math.cos(yaw);
      if (duck > .01) {
        hips.position.y -= duck * .27 * base.y; hips.position.z -= duck * .1 * base.y; hips.updateWorldMatrix(false, true);
        across.set(c, 0, -s);
        const lean = (b, a) => { if (b) { q.setFromAxisAngle(across, a * duck); applyWorldRotation(b, q); b.updateWorldMatrix(false, true); } };
        lean(S.spine1, .3); lean(S.spine2, .28); lean(S.neck, -.3);
      }
      for (let i = 0; i < 2; i++) {
        const l = legs[i], out = i ? -.25 : .25; pole.set(s + c * out, 0, c - s * out);
        place(l, spot[i], pole);
        const left = turn(l.yaw - yaw) * hold; if (Math.abs(left) > .01) { q.setFromAxisAngle(UP, left); applyWorldRotation(l.foot, q); }
      }
    },
  };
}
