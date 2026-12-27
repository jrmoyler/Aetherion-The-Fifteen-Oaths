import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Quaternion, Vector3, Euler } from 'three';
import { carryRest } from './anim-carry.js';
import { heldScale } from './grip.js';

function rig(family, { side = -1, tip = .84, yaw = 0 } = {}) {
  const root = new Group(), hand = new Group(), holder = new Group(), end = new Group();
  root.rotation.y = yaw; hand.position.set(side * .3, .9, .1); hand.quaternion.setFromEuler(new Euler(1.1, .3, -.2));
  root.add(hand); hand.add(holder); holder.add(end); end.position.y = tip;
  const handle = { entry: { family }, held: true, plan: { basis: 'edge' }, mode: 'right', holders: [holder], edge: { tip: end }, stowed: false };
  const local = () => { root.updateMatrixWorld(true); return root.worldToLocal(end.getWorldPosition(new Vector3())).sub(hand.position).normalize(); };
  return { handle, holder, root, local, rest: carryRest(handle, root) };
}
const loco = { state: 'loco', slots: [], combatW: 0 };

test('a walking hero carries the blade out past the silhouette, whatever way they face and whichever hand holds it', () => {
  for (const side of [-1, 1]) for (const yaw of [0, 1, 3]) for (const family of ['swords', 'short_blades', 'polearms', 'heavy_impact', 'casting_implements']) {
    const r = rig(family, { side, yaw }); r.rest(0, loco); const d = r.local();
    assert.ok(d.x * side > .25, `${family}: out ${d.x}`);
    assert.ok(family === 'swords' || family === 'short_blades' ? d.y < -.2 : d.y > .6, `${family}: up ${d.y}`);
  }
});
test('a greatsword rides on the shoulder, and a guard comes up in a fight', () => {
  const r = rig('swords', { tip: 1.5 }); r.rest(0, loco); assert.ok(r.local().y > .6);
  r.rest(0, { ...loco, combatW: 1 }); assert.ok(r.local().y > .15 && r.local().z > .3);
});
test('an action takes the authored grip back within 80 ms, and it eases down again afterwards', () => {
  const r = rig('swords'), seated = new Quaternion(); r.rest(0, loco);
  const swing = { state: 'loco', slots: [{}], combatW: 1 };
  for (let t = 0; t < .08; t += 1 / 60) r.rest(1 / 60, swing);
  assert.ok(r.holder.quaternion.angleTo(seated) < .2, String(r.holder.quaternion.angleTo(seated)));
  for (let t = 0; t < .3; t += 1 / 60) r.rest(1 / 60, swing);
  assert.ok(r.holder.quaternion.angleTo(seated) < 1e-3);
  for (let t = 0; t < 1.2; t += 1 / 60) r.rest(1 / 60, loco);
  assert.ok(r.local().y < -.2);
});
test('knives read at play distance; worn, aimed and slung pieces are left alone', () => {
  assert.ok(heldScale({ family: 'short_blades', dims: [.05, .39, .03] }, 'right')[1] > 1.3); assert.ok(heldScale({ family: 'short_blades', build: 'x' }, 'right')[1] > 1.3);
  assert.equal(rig('short_blades').holder.scale.x, 1); // sized once, by the grip
  assert.equal(rig('archery').rest, null);
  const r = rig('swords'), q = r.holder.quaternion.clone(); r.handle.stowed = true; r.rest(0, loco); assert.ok(r.holder.quaternion.equals(q));
});
