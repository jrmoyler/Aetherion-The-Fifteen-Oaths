import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, BufferAttribute, BufferGeometry, Group, Matrix4, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { bindDigits, registerDigits } from './digits.js';
import { loadPerformances } from '../../performances.js';
import { heldWeaponIndices } from './weapon-islands.js';

function actor() {
  const mesh = new SkinnedMesh();
  const bones = ['hand.L', 'hand.R'].map((name, i) => {
    const bone = new Bone(); bone.name = name;
    bone.position.set(i ? -.55 : .55, 1.03, .04);
    bone.rotation.z = i ? -.4 : .4;
    mesh.add(bone); return bone;
  });
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(bones));
  return mesh;
}

await loadPerformances();
test('finger skin matrices preserve bind space, mirror flexion and stay independent at distant spawns', () => {
  const mesh = actor(), other = actor();
  const rig = { mesh, index: { 'hand.L': 0, 'hand.R': 1 } };
  const digits = registerDigits(rig);
  for (const side of ['L', 'R']) for (let j = 0; j < 3; j++) {
    rig.digit(side, 'index', j, new Vector3(.55, .98 - j * .023, .04), new Vector3(.4, 0, .92).normalize(), false);
  }
  const parent = new Group();
  parent.position.set(143, 31, -278); parent.rotation.y = .85;
  parent.add(mesh);
  parent.updateMatrixWorld(true);
  const first = bindDigits(mesh, digits), second = bindDigits(other, digits);
  const localTip = side => new Vector3(side === 'L' ? .55 : -.55, .91, .04);
  function deform(side) {
    parent.updateMatrixWorld(true);
    const index = rig.index[`index2.${side}`];
    const matrix = new Matrix4().multiplyMatrices(first.skeleton.bones[index].matrixWorld, first.skeleton.boneInverses[index]);
    return parent.worldToLocal(localTip(side).applyMatrix4(matrix));
  }
  for (const s of ['L', 'R']) assert.ok(deform(s).distanceTo(localTip(s)) < 1e-10);
  const untouched = second.skeleton.bones.map(b => b.quaternion.toArray());
  first.pose(.33, 'attack_1');
  const left = deform('L'), right = deform('R');
  assert.ok(left.distanceTo(localTip('L')) > .018);
  assert.ok(left.distanceTo(right.multiply(new Vector3(-1, 1, 1))) < 1e-10);
  assert.deepEqual(second.skeleton.bones.map(b => b.quaternion.toArray()), untouched);
  first.pose(2, 'idle');
  assert.ok(deform('L').distanceTo(localTip('L')) < 1e-8);
  first.dispose(); second.dispose();
  assert.equal(mesh.skeleton.bones[0].children.length, 0);
});

test('complete props survive skinning across seams while body and hand geometry is removed', () => {
  const geo = new BufferGeometry();
  // Two triangles of the body share a split seam at (0,0,0). One is entirely hand weighted.
  geo.setAttribute('position', new BufferAttribute(new Float32Array([
    0,0,0, 0,.1,0, .1,0,0, 0,0,0, 0,-.1,0, -.1,0,0,
    .01,0,0, .011,0,0, .02,0,.41, .2,.5,0, .3,.6,0, .41,.4,0,
  ]), 3));
  const index = new Uint16Array(48), weights = new Float32Array(48);
  for (let i = 0; i < 12; i++) {
    index[i * 4] = i === 4 ? 0 : i >= 9 ? 2 : 1;
    weights[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  geo.setIndex([0,1,2,3,4,5,6,7,8,9,10,11]);
  const bones = ['spine', 'hand.R', 'forearm.L'];
  assert.deepEqual([...heldWeaponIndices(geo, bones)], [6,7,8]);
  assert.deepEqual([...heldWeaponIndices(geo, bones, 'forearm.L')], [6,7,8,9,10,11]);
});

import { distributeTwist, twistShare } from './kernel.js';
import { nativeDigitChains } from './digits.js';

test('re-rigged hands: costume digits keep their knuckles and follow the native thumb/fingers curl', () => {
  // hand.L/R plus native chains parented under each hand, bound at rest.
  const mesh = new SkinnedMesh(), bones = [];
  const add = (name, parent, x, y) => { const b = new Bone(); b.name = name; b.position.set(x, y, 0); (parent ?? mesh).add(b); bones.push(b); return b; };
  const hands = { L: add('hand.L', null, .55, 1.03), R: add('hand.R', null, -.55, 1.03) };
  for (const side of ['L', 'R']) for (const chain of ['thumb', 'fingers']) {
    let parent = hands[side];
    for (const j of [1, 2, 3]) parent = add(`${chain}0${j}${side}`, parent, 0, -.03);
  }
  mesh.updateMatrixWorld(true); mesh.bind(new Skeleton(bones));
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const rig = { mesh, index };
  const digits = registerDigits(rig);
  for (const j of [0, 1, 2]) rig.digit('L', 'index', j, new Vector3(.55, .98 - j * .023, .04), new Vector3(1, 0, 0), false);
  rig.digit('R', 'index', 0, new Vector3(.55, .98, .04), new Vector3(1, 0, 0), true);
  assert.deepEqual(digits.map(d => d.follow), ['fingers01L', 'fingers02L', 'fingers03L', 'fingers01R']);
  const hand = bindDigits(mesh, digits);
  const own = n => hand.skeleton.bones.find(b => b.name === n);
  // Blows follow the body clip; idle hands perform their own takes (hand-bank), checked next.
  hand.pose(1, 'attack_1');
  const rest1 = own('index1.L').quaternion.clone();
  // The clip curls the native mitten chain: the costume joint follows about its own axis.
  mesh.getObjectByName('fingers02L').rotateX(1);
  hand.pose(1, 'attack_1');
  assert.ok(Math.abs(own('index1.L').quaternion.angleTo(rest1) - .92) < .02, 'follows the native flexion');
  // The weapon fist does not follow (its geometry is already closed).
  mesh.getObjectByName('fingers01R').rotateX(1.2);
  const before = own('index0.R').quaternion.clone(); hand.pose(1, 'attack_1');
  assert.ok(own('index0.R').quaternion.angleTo(before) < .1);
  // An idle open hand performs: its fingers travel over a few seconds with no help from the body clip, and stay small.
  let low = Infinity, high = 0;
  const open = own('index1.L').quaternion.clone();
  for (let i = 0; i < 480; i++) { hand.pose(1 / 30, 'idle'); const a = own('index1.L').quaternion.angleTo(open); low = Math.min(low, a); high = Math.max(high, a); }
  assert.ok(high - low > .05, 'idle fingers move'); assert.ok(high < 2.4, 'and never fold back on themselves');
  // 23-joint rig: unchanged behaviour.
  const old = { mesh: actor(), index: { 'hand.L': 0, 'hand.R': 1 } };
  assert.deepEqual(nativeDigitChains(old), {});
  const oldDigits = registerDigits(old);
  old.digit('L', 'index', 0, new Vector3(.5, 1, 0), new Vector3(0, 0, 1), false);
  assert.equal(oldDigits[0].follow, null);
  hand.dispose();
});

test('limb weight is shared with twist helpers along the limb and untouched without them', () => {
  const J = { 'upperarm.L': new Vector3(.2, 1.4, 0), 'forearm.L': new Vector3(.5, 1.4, 0), 'hand.L': new Vector3(.75, 1.4, 0),
    'thigh.L': new Vector3(.1, .9, 0), 'shin.L': new Vector3(.1, .5, 0) };
  const index = { 'upperarm.L': 0, 'forearm.L': 1, 'hand.L': 2, 'thigh.L': 3, 'shin.L': 4, upperarm_twistL: 5, forearm_twistL: 6, thigh_twistL: 7 };
  const pts = [[.22, 1.4, 0, 0], [.48, 1.4, 0, 0], [.52, 1.4, 0, 1], [.73, 1.4, 0, 1], [.1, .88, 0, 3], [.6, 1.4, 0, 1]];
  const make = () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flatMap(p => p.slice(0, 3))), 3));
    const si = new Uint16Array(pts.length * 4), sw = new Float32Array(pts.length * 4);
    pts.forEach((p, i) => { si[i * 4] = p[3]; sw[i * 4] = 1; });
    // the mid-forearm vertex also has some hand weight
    si[5 * 4 + 1] = 2; sw[5 * 4] = .8; sw[5 * 4 + 1] = .2;
    g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
    return g;
  };
  const weightOf = (g, i, bone) => { let w = 0; for (let k = 0; k < 4; k++) if (g.attributes.skinIndex.getComponent(i, k) === bone) w += g.attributes.skinWeight.getComponent(i, k); return w; };
  const g = make();
  assert.equal(distributeTwist(g, index, J), 4, "only vertices that gain helper weight are rewritten");
  assert.ok(weightOf(g, 0, 5) > .95, 'shoulder end of the sleeve follows upperarm_twist');
  assert.ok(weightOf(g, 1, 0) > .95, 'elbow end stays on the upper arm');
  assert.ok(weightOf(g, 2, 1) > .95, 'forearm near the elbow stays on the forearm');
  assert.ok(weightOf(g, 3, 6) > .95, 'wrist end follows forearm_twist');
  assert.ok(weightOf(g, 4, 7) > .95, 'hip end follows thigh_twist');
  const mid = weightOf(g, 5, 6);
  assert.ok(mid > .2 && mid < .7 && Math.abs(weightOf(g, 5, 2) - .2) < 1e-6, 'smooth blend mid-forearm, other influences kept');
  for (let i = 0; i < pts.length; i++) { let s = 0; for (let k = 0; k < 4; k++) s += g.attributes.skinWeight.getComponent(i, k); assert.ok(Math.abs(s - 1) < 1e-6); }
  // 23-joint rig: no helpers, nothing changes.
  const h = make();
  const before = [...h.attributes.skinWeight.array];
  assert.equal(distributeTwist(h, { 'upperarm.L': 0, 'forearm.L': 1, 'hand.L': 2, 'thigh.L': 3, 'shin.L': 4 }, J), 0);
  assert.deepEqual([...h.attributes.skinWeight.array], before);
  assert.equal(twistShare(0, true), 1); assert.equal(twistShare(1, false), 1); assert.equal(twistShare(0, false), 0);
});
