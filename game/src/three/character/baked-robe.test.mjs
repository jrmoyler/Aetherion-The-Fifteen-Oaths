import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, BufferAttribute, CylinderGeometry, Group, MeshStandardMaterial, Skeleton, SkinnedMesh } from 'three';
import { freeRobe } from './baked-robe.js';

const JOINTS = { hips: [0, 1, 0], spine: [0, 1.1, 0], spine1: [0, 1.2, 0], spine2: [0, 1.35, 0], neck: [0, 1.5, 0], head: [0, 1.58, 0], 'shoulder.L': [.02, 1.46, 0], 'upperarm.L': [.18, 1.45, 0], 'forearm.L': [.38, 1.24, 0], 'hand.L': [.53, 1.04, 0], 'thigh.L': [.087, .94, 0], 'shin.L': [.095, .52, .01], 'foot.L': [.1, .11, -.02], 'toe.L': [.11, .05, .11] };
/** A tube from the chest to the floor whose lowest ring belongs to the feet, as in the welded hero. */
function robed(name = 'art') {
  const bones = Object.entries(JOINTS).flatMap(([n, p]) => (n.endsWith('.L') ? [[n, p], [n.replace('.L', '.R'), [-p[0], p[1], p[2]]]] : [[n, p]])).map(([n, p]) => Object.assign(new Bone(), { name: n }).translateX(p[0]).translateY(p[1]).translateZ(p[2]));
  const g = new CylinderGeometry(.2, .3, 1.3, 16, 13, true).translate(0, .67, 0), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), at = (k) => bones.findIndex((b) => b.name === k);
  for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i), side = g.attributes.position.getX(i) >= 0 ? 'L' : 'R'; si[i * 4] = at(y < .1 ? `foot.${side}` : y < .5 ? `shin.${side}` : y < .95 ? `thigh.${side}` : 'hips'); sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
  const root = new Group(), mesh = new SkinnedMesh(g, new MeshStandardMaterial({ name })); root.add(mesh, ...bones); root.updateMatrixWorld(true); mesh.bind(new Skeleton(bones));
  return { root, mesh, bones, body: { root, meshes: [mesh], dispose() { this.gone = true; } } };
}

test('a robe welded to its shoes is cut free, hung from the hips and given boots', () => {
  const { mesh, bones, body } = robed(), before = mesh.geometry.index.count / 3, boots = freeRobe(body), g = mesh.geometry, { skinIndex, skinWeight, hg } = g.attributes;
  assert.ok(boots && body.meshes.includes(boots)); assert.ok(g.index.count / 3 > before);
  const foot = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (/^foot|^toe/.test(bones[skinIndex.getComponent(i, k)].name)) w += skinWeight.getComponent(i, k); return w; };
  let hung = 0;
  for (let i = 0; i < skinWeight.count; i++) {
    assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1) < 1e-4);
    if (Math.hypot(hg.getX(i), hg.getZ(i)) > 0) { hung++; assert.equal(foot(i), 0, 'cloth does not follow a foot'); }
  }
  assert.ok(hung > 100);
  for (let i = 0; i < g.index.count; i += 3) { const s = [0, 1, 2].filter((k) => foot(g.index.getX(i + k)) > .5).length; assert.ok(s === 0 || s === 3, 'no face joins hem and shoe'); }
  body.dispose(); assert.ok(body.gone && !boots.parent);
});

test('other heroes are left as they are', () => { const { mesh, body } = robed('cloth'), g = mesh.geometry; assert.equal(freeRobe(body), null); assert.equal(mesh.geometry, g); });
