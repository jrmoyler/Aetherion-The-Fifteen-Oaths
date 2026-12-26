// Hands that hold. The finished heroes come with open, relaxed hands, and every clip leaves them so: a hilt used to
// float across an open palm, and a blade carried at rest lay along the thigh where the camera behind the hero could
// not see it. This closes the fingers round whatever the hand has, and while no strike or cast is running turns the
// wrist out, so the weapon stands clear of the body from any side. A strike gets the wrist back before it lands.
//
// It runs after the animation graph (its `poseHands` hook). The mixer writes a bone only when a clip changes it, so
// each bone keeps the pose it was handed and never adds to its own last answer.
import { Matrix4, Quaternion, Vector3 } from 'three';

/** Angle of each finger joint from straight, round a grip (radians), and how the thumb closes over it. */
const CURL = [.95, 2.3, 3.5], FIST = [1.25, 2.75, 4.1], THUMB = [.2, .55, .95];
/** Wrist while carried: turned out about the forearm, then dropped toward the little finger. */
const CARRY = { blade: [.72, .5], long: [.3, .12], bow: [0, 0], shield: [0, 0], fist: [0, 0], book: [.25, 0] };
/** Moves that need the hand as the clip has it. */
const BUSY = /^(attack|heavy|dash|cast|hit|stagger|death|victory|dodge|interact|emote|sit|swim|tread|jump_start)/;
export const loader = (name) => name.replace(/[[\].:/]/g, '');
const _q = new Quaternion(), _q2 = new Quaternion(), _p = new Vector3(), _s = new Vector3();

export function carryStyle(entry, mode) {
  if (mode === 'fists' || mode === 'forearm' || mode === 'reins' || mode === 'bar') return 'fist';
  if (mode === 'left') return 'bow';
  if (mode === 'shield') return 'shield';
  if (entry.family === 'ritual') return 'book';
  return entry.family === 'polearms' || (entry.dims?.[1] ?? 0) > 1.4 ? 'long' : 'blade';
}

/** Run `fn(dt, clip)` on the finished pose, after whatever is already there. Passing null takes it off again. */
export function poseAfter(body, key, fn) {
  const animator = body?.animator; if (!animator) return;
  const list = body.poseList ??= new Map();
  if (fn) list.set(key, fn); else list.delete(key);
  if (animator.poseHands === body.poseRun && body.poseRun) return;
  const before = animator.poseHands;
  animator.poseHands = body.poseRun = (dt, clip) => { before?.(dt, clip); for (const f of list.values()) f(dt, clip); };
}

export function restOf(bones, skeleton) {
  // Bind pose, from the inverse binds: the clip that happens to be running has no say in what a closed hand is.
  return bones.map((bone) => { const i = skeleton.bones.indexOf(bone); return i < 0 ? null : new Matrix4().copy(skeleton.boneInverses[i]).invert(); });
}
const backs = new WeakMap();
/** How far the wearer's own back (pack, cape and all) stands behind the back socket, in metres: slung arms lie on it. */
export function backDepth(body, socket) {
  const mesh = body.meshes?.find((m) => m.isSkinnedMesh), bone = socket?.parent, usual = 0; if (!mesh || !bone?.isBone) return usual;
  if (backs.has(mesh.geometry)) return backs.get(mesh.geometry);
  const [rest] = restOf([bone], mesh.skeleton); let far = Infinity;
  if (rest) {
    const at = _p.copy(socket.position).applyMatrix4(rest), P = mesh.geometry.attributes.position, x0 = at.x, y0 = at.y, z0 = at.z;
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x0) < .06 && Math.abs(P.getY(i) - y0) < .11) far = Math.min(far, P.getZ(i) - z0);
  }
  const depth = Number.isFinite(far) ? Math.max(-.2, Math.min(.3, -far)) : usual;
  backs.set(mesh.geometry, depth); return depth;
}
/** Local rotations that wrap a finger chain round the socket's Y axis. Null when the rig has no such chain. */
function wrap(body, side, kind, angles) {
  const s = body.sockets, socket = s[`socket.hand.${side}`], hand = s[`hand.${side}`], bones = [1, 2, 3].map((n) => s[loader(`${kind}.0${n}.${side}`)]);
  const skeleton = body.meshes.find((m) => m.isSkinnedMesh)?.skeleton;
  if (!socket || !hand || !skeleton || bones.some((b) => !b)) return null;
  const [H, ...B] = restOf([hand, ...bones], skeleton); if (!H || B.some((b) => !b)) return null;
  const rot = (m) => { const q = new Quaternion(); m.decompose(_p, q, _s); return q; };
  const hq = rot(H), frame = hq.clone().multiply(socket.quaternion), axis = new Vector3(0, 1, 0).applyQuaternion(frame), fore = new Vector3(0, 0, -1).applyQuaternion(frame), palm = new Vector3(side === 'R' ? -1 : 1, 0, 0).applyQuaternion(frame);
  const at = B.map((b) => new Vector3().setFromMatrixPosition(b)), turn = side === 'R' ? 1 : -1, out = [];
  let parent = hq;
  for (let i = 0; i < 3; i++) {
    const d = i < 2 ? at[i + 1].clone().sub(at[i]) : at[2].clone().sub(at[1]); d.addScaledVector(axis, -d.dot(axis));
    const has = Math.atan2(d.dot(palm), d.dot(fore)), world = new Quaternion().setFromAxisAngle(axis, turn * (angles[i] - has)).multiply(rot(B[i]));
    out.push({ bone: bones[i], q: parent.clone().invert().multiply(world) }); parent = world;
  }
  return out;
}
/** Hold a bone at `q` by weight without piling up on yesterday's answer. */
export function lay(track, q, w) {
  const now = track.bone.quaternion;
  if (!track.wrote || !now.equals(track.wrote)) (track.base ??= new Quaternion()).copy(now);
  now.copy(track.base).slerp(q, w); (track.wrote ??= new Quaternion()).copy(now);
}

/** Close a hand on what it carries, and turn the wrist out unless `turn` is false. Returns a release function. */
export function gripHand(body, side, entry, mode, turn = true) {
  const animator = body.animator; if (!animator || !body.emptyHands) return () => {};
  const style = carryStyle(entry, mode), hands = body.grips ??= new Map(), key = `${side}:${entry.family}:${mode}`;
  const fingers = wrap(body, side, 'fingers', style === 'fist' ? FIST : style === 'book' ? [.35, .9, 1.4] : CURL); if (!fingers) return () => {};
  const wrist = body.sockets[`hand.${side}`], socket = body.sockets[`socket.hand.${side}`], [out, drop] = CARRY[style], s = side === 'R' ? 1 : -1;
  // Both turns are taken in the socket's frame, then carried into the wrist's.
  const local = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), s * out).multiply(_q.setFromAxisAngle(new Vector3(1, 0, 0), -drop));
  const turned = socket.quaternion.clone().multiply(local).multiply(socket.quaternion.clone().invert());
  const thumb = wrap(body, side, 'thumb', THUMB);
  const grip = { side, w: 1, fingers, thumb: thumb && style !== 'book' ? thumb : null, wrist: turn && (out || drop) ? { bone: wrist } : null, turned };
  hands.set(side, grip); grip.key = key;
  poseAfter(body, 'grip', (dt, clip) => { for (const g of hands.values()) apply(g, dt, clip); });
  return () => { if (hands.get(side) !== grip) return; hands.delete(side); for (const t of [...grip.fingers, ...(grip.thumb ?? []), ...(grip.wrist ? [grip.wrist] : [])]) if (t.wrote && t.bone.quaternion.equals(t.wrote)) t.bone.quaternion.copy(t.base); };
}
function apply(g, dt, clip) {
  const free = BUSY.test(clip ?? '') ? 0 : 1; g.w += (free - g.w) * (1 - Math.exp(-(free ? 7 : 26) * Math.max(0, dt)));
  for (const f of g.fingers) lay(f, f.q, 1);
  if (g.thumb) for (const f of g.thumb) lay(f, f.q, .8);
  if (!g.wrist) return;
  const bone = g.wrist.bone, t = g.wrist;
  if (!t.wrote || !bone.quaternion.equals(t.wrote)) (t.base ??= new Quaternion()).copy(bone.quaternion);
  _q2.identity().slerp(g.turned, g.w); bone.quaternion.copy(t.base).multiply(_q2); (t.wrote ??= new Quaternion()).copy(bone.quaternion);
}

/**
 * Drawn size of a hand-held piece, per weapon axis. True to life, a tanto is a 39 cm sliver that vanishes at the play
 * camera; short pieces are drawn larger the shorter they are, and blades get breadth. Reach in the rules is unchanged.
 */
export function heldScale(entry, mode) {
  const long = Math.max(...(entry.dims ?? [1])), blade = entry.family === 'swords' || entry.family === 'short_blades';
  if (entry.build) return entry.family === 'short_blades' ? [1.35, 1.35, 1.35] : [1, 1, 1];
  if (mode === 'fists') return [1.3, 1.15, 1.3];
  if (/grimoire/.test(entry.preview ?? '')) return [.8, .8, .8]; // a 43 cm ledger is a lectern's book, not a hand's
  if (entry.family === 'archery' || entry.family === 'shields' || entry.family === 'ritual' || !['right', 'dual'].includes(mode)) return [1, 1, 1];
  const k = long < .85 ? 1 + (.85 - long) * .95 : 1;
  return blade ? [k * 1.35, k * 1.06, k * 1.5] : [k * (k > 1 ? 1.12 : 1), k, k * (k > 1 ? 1.12 : 1)];
}
