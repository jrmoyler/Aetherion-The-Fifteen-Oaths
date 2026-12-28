// What townsfolk do with their hands, made for each body. A hero's clip copied onto a figure sculpted with its hands in
// its lap throws the arms over the head, so these are aimed at places in front of the chest instead, and no arm goes
// further than its sleeve allows: `limits` tries every pose on the real surface and stops short of tearing it.
import { Quaternion, Vector3 } from '../../../game/node_modules/three/build/three.module.js';

const M = 1 / 1.8, X = new Vector3(1, 0, 0), smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Right hand, from the chest, in metres on a person of 1.8 m; the left mirrors it. The runtime reaches (townsfolk/person.js) stay inside these. */
export const POSES = { offer: [-.2, -.2, .34], open: [-.29, -.2, .28], raise: [-.38, .33, .22], guard: [-.15, .16, .3], carry: [-.2, -.16, .3] };

/** World turns of one arm that bring the wrist to `spot`, by `w`. The hand goes with the forearm, palm turned up by `roll`. */
export function armTo(side, J, chest, chestAt, spot, w, roll = 0) {
  const s = side === 'R' ? 1 : -1, V = (b) => new Vector3(...J[b]), S0 = V(`upperarm.${side}`), E0 = V(`forearm.${side}`), H0 = V(`hand.${side}`), root = V('spine2');
  const S = S0.clone().sub(root).applyQuaternion(chest).add(chestAt), rest = H0.clone().sub(root).applyQuaternion(chest).add(chestAt), goal = new Vector3(spot[0] * s * M, spot[1] * M, spot[2] * M).applyQuaternion(chest).add(chestAt);
  const T = rest.lerp(goal, w), a = E0.distanceTo(S0), b = H0.distanceTo(E0), line = T.clone().sub(S), d = Math.min(line.length(), (a + b) * .985); line.normalize();
  const pole = new Vector3(-.5 * s, -1, -.35).applyQuaternion(chest); pole.addScaledVector(line, -pole.dot(line)).normalize();
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along)), E = S.clone().addScaledVector(line, along).addScaledVector(pole, out), end = S.clone().addScaledVector(line, d);
  const u0 = E0.clone().sub(S0).normalize().applyQuaternion(chest), upper = new Quaternion().setFromUnitVectors(u0, E.clone().sub(S).normalize()).multiply(chest);
  const f0 = H0.clone().sub(E0).normalize().applyQuaternion(upper), way = end.clone().sub(E).normalize(), fore = new Quaternion().setFromUnitVectors(f0, way).multiply(upper);
  // At w = 0 the elbow would still move onto the pole's side: ease from the sculpted arm.
  const ease = smooth(0, .3, w), U = chest.clone().slerp(upper, ease), F = chest.clone().slerp(fore, ease), hand = new Quaternion().setFromAxisAngle(way, roll * w * -s).multiply(F);
  return { [`upperarm.${side}`]: U, [`forearm.${side}`]: F, [`hand.${side}`]: hand };
}

/** How far each arm may go into each pose, 0..1, before cloth or skin is pulled out of shape. */
export function limits({ P, W, near, J, spec, bones, parent }) {
  const n = P.length / 3, B = bones.length, I = new Quaternion(), out = {}, V = Object.fromEntries(bones.map((b) => [b, new Vector3(...J[b])]));
  const strain = (side, turns) => {
    const names = [`upperarm.${side}`, `forearm.${side}`, `hand.${side}`], at = { [names[0]]: V[names[0]].clone() };
    for (const b of names.slice(1)) at[b] = V[b].clone().sub(V[parent[b]]).applyQuaternion(turns[parent[b]]).add(at[parent[b]]);
    const ids = names.map((b) => bones.indexOf(b)), moved = new Map(), p = new Vector3(), q = new Vector3();
    for (let i = 0; i < n; i++) { let some = 0; for (const k of ids) some += W[i * B + k]; if (some < .01) continue; q.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).multiplyScalar(1 - some); names.forEach((b, c) => { const w = W[i * B + ids[c]]; if (w) q.addScaledVector(p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(V[b]).applyQuaternion(turns[b]).add(at[b]), w); }); moved.set(i, q.clone()); }
    let bad = 0; const o = new Vector3(), r = new Vector3(), t = new Vector3();
    for (const [i, a] of moved) for (const j of near[i]) { if (moved.has(j) && j < i) continue; r.set(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]); const now = a.distanceTo(moved.get(j) ?? r), was = o.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).distanceTo(t.copy(r)); if (now > was * 3 && now - was > .014) bad += now - was; }
    return bad;
  };
  for (const [k, side] of ['R', 'L'].entries()) { const fixed = spec.arms[k] < .3; out[side] = {}; for (const [name, spot] of Object.entries(POSES)) { let w = fixed ? 0 : 1; while (w > 0 && strain(side, armTo(side, J, I, V.spine2, spot, w)) > .9) w = Math.max(0, +(w - .1).toFixed(1)); out[side][name] = w < .3 ? 0 : w; } }
  return out;
}

const turn = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
/** The authored clips: seconds, and for a moment 0..1 the bend of the trunk and what each arm does. */
export function gestures(limit) {
  const R = limit.R, L = limit.L, lead = R.offer >= L.offer ? 'R' : 'L', hold = (t) => smooth(.02, .3, t) * smooth(1, .7, t), beat = (t, n) => Math.sin(t * Math.PI * 2 * n), up = R.raise >= L.raise ? 'R' : 'L';
  const move = (spot, y, x = 0) => [spot[0] + x, spot[1] + y, spot[2]];
  return {
    // Take, hand over, point something out: one open palm, the head going with it.
    interact: { end: 2.4, at: (t) => { const h = hold(t); return { bend: .05 * h, nod: .1 * h + .04 * h * beat(t, 2), arms: { [lead]: [move(POSES.offer, .03 * beat(t, 2)), h * limit[lead].offer, .85] } }; } },
    // Welcome, or a long answer: both palms, not quite together.
    cast_buff: { end: 2.8, at: (t) => { const h = hold(t), late = hold(Math.max(0, t - .06)); return { bend: -.02 * h, nod: .06 * h * beat(t, 1.5), arms: { R: [move(POSES.open, .025 * beat(t, 2)), h * R.open, .8], L: [move(POSES.open, .025 * beat(t + .15, 2)), late * L.open, .8] } }; } },
    victory: { end: 2.6, at: (t) => { const h = hold(t), pump = .05 * beat(t, 3); return { bend: -.05 * h, nod: -.12 * h + .05 * h * beat(t, 3), arms: { [up]: [move(POSES.raise, pump), h * limit[up].raise, 0], [up === 'R' ? 'L' : 'R']: [POSES.open, h * .6 * limit[up === 'R' ? 'L' : 'R'].open, .4] } }; } },
  };
}
export const bendOf = ({ bend, nod }) => ({ spine1: turn(X, bend * .5), spine2: turn(X, bend), neck: turn(X, bend + nod * .4), head: turn(X, bend * .6 + nod) });
