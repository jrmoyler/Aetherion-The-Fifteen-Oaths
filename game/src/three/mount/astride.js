// A seat in the saddle. The heroes' only seated take is cross-legged on the ground, so a rider used to float over the
// stag like someone at a picnic. This sits them astride from the bind pose: hips square, thighs round the barrel,
// shins hanging to the stirrups with the heel down, hands low over the withers on the reins.
import { Quaternion, Vector3 } from 'three';
import { gripHand, lay, loader, poseAfter, restOf } from '../grip.js';

/** Prone under the wing: arms up the A-frame to the bar, the body one long line behind them. */
const HANG = [
  ['spine', 'spine1', null, [0, 1, -.05]], ['spine1', 'spine2', 'spine', [0, 1, -.12]], ['spine2', 'neck', 'spine1', [0, 1, -.12]],
  ['thigh', 'shin', 'hips', [.05, -1, -.04]], ['shin', 'foot', 'thigh', [-.02, -1, -.2]], ['foot', 'toe', 'shin', [.04, -1, .3]],
  ['shoulder', 'upperarm', 'spine2', null], ['upperarm', 'forearm', 'shoulder', [.62, .62, .62]], ['forearm', 'hand', 'upperarm', [-.24, 1, -.02]], ['hand', 'fingers.01', 'forearm', [0, .9, -.3]],
];
/** Where each bone points, in the rider's own frame: x out to the side, y up, z ahead. */
const SEAT = [
  ['spine', 'spine1', null, [0, 1, .06]], ['spine1', 'spine2', 'spine', [0, 1, .1]], ['spine2', 'neck', 'spine1', [0, 1, .02]],
  ['thigh', 'shin', 'hips', [.72, -.52, .78]], ['shin', 'foot', 'thigh', [.05, -1, -.2]], ['foot', 'toe', 'shin', [.16, -.12, 1]],
  ['shoulder', 'upperarm', 'spine2', null], ['upperarm', 'forearm', 'shoulder', [.3, -1, .34]], ['forearm', 'hand', 'upperarm', [-.34, -.2, 1]], ['hand', 'fingers.01', 'forearm', [-.12, -.34, 1]],
];

/**
 * Pose `body` for travel: 'ride' in the saddle, 'glide' under the wing. Returns `{ hold(on, drive), release() }`;
 * `drive` is 0 at rest, 1 at full pace. Hands close on the reins or the bar.
 */
export function travelPose(body, mode) {
  const bones = body.sockets, skeleton = body.meshes?.find((m) => m.isSkinnedMesh)?.skeleton;
  const get = (name) => bones?.[loader(name)] ?? bones?.[name];
  const hips = get('hips'); if (!hips || !skeleton || !get('thigh.L') || !get('shin.R')) return null;
  const world = new Map(), tracks = [], p = new Vector3(), s = new Vector3();
  const rest = (bone) => { const [m] = restOf([bone], skeleton); if (!m) return null; const q = new Quaternion(); m.decompose(p, q, s); return { q, at: p.clone() }; };
  const base = rest(hips); if (!base) return null;
  world.set('hips', base.q);
  // The hips' parent never turns in these rigs, so what the bind pose says of the hips is their local turn too.
  const above = hips.parent?.isBone ? rest(hips.parent)?.q ?? new Quaternion() : new Quaternion();
  tracks.push({ bone: hips, q: above.clone().invert().multiply(base.q) });
  for (const [name, next, from, way] of mode === 'glide' ? HANG : SEAT) for (const side of ['thigh', 'shin', 'foot', 'shoulder', 'upperarm', 'forearm', 'hand'].includes(name) ? ['L', 'R'] : ['']) {
    const tag = (n) => (n === 'hips' || n?.startsWith('spine') || n === 'neck' ? n : n && `${n}.${side}`), bone = get(tag(name)), tip = get(tag(next));
    if (!bone || !tip) continue;
    const a = rest(bone), b = rest(tip), parent = world.get(tag(from) ?? 'hips'); if (!a || !b || !parent) continue;
    let q = a.q.clone();
    if (way) q.premultiply(new Quaternion().setFromUnitVectors(b.at.sub(a.at).normalize(), new Vector3(way[0] * (side === 'R' ? -1 : 1), way[1], way[2]).normalize()));
    world.set(tag(name), q);
    tracks.push({ bone, q: parent.clone().invert().multiply(q), name });
  }
  let weight = 0, on = true, drive = 0, clock = 0;
  const nod = new Quaternion(), X = new Vector3(1, 0, 0), want = new Quaternion();
  const sway = mode === 'glide' ? .4 : 1;
  const hands = ['L', 'R'].map((side) => gripHand(body, side, { family: 'travel' }, mode === 'glide' ? 'bar' : 'reins'));
  poseAfter(body, mode, (dt) => {
    weight += ((on ? 1 : 0) - weight) * (1 - Math.exp(-12 * Math.max(0, dt))); if (mode === 'ride' && body.seated) body.seated.value = weight; if (weight < .002) return;
    clock += dt * (2 + drive * 9);
    for (const t of tracks) {
      // The back gives with the stride and the hands go with the mouth; the legs stay round the horse.
      const give = t.name === 'spine1' ? Math.sin(clock) * (.02 + drive * .06) * sway : t.name === 'upperarm' ? Math.sin(clock - .6) * drive * .09 * sway : 0;
      lay(t, give ? want.copy(t.q).multiply(nod.setFromAxisAngle(X, give)) : t.q, weight);
    }
  });
  return { hold(state, pace = 0) { on = state; drive = Math.min(1, Math.max(0, pace)); }, release() { if (body.seated) body.seated.value = 0; for (const open of hands) open(); poseAfter(body, mode, null); } };
}
