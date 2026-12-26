import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, BufferAttribute, BufferGeometry, MeshStandardMaterial, Skeleton, SkinnedMesh } from 'three';
import { markSkin } from './dye.js';

test('no dye reaches a face, a hand or a foot, even where the chest shares the weight', () => {
  const bones = [['hips', 0, 1], ['chest', 0, 1.3], ['neck', 0, 1.5], ['head', 0, 1.6], ['hand.L', .5, 1], ['foot.L', .1, .1]].map(([name, x, y]) => { const b = new Bone(); b.name = name; b.position.set(x, y, 0); b.updateMatrixWorld(true); return b; });
  // chin (mostly chest weight), chest, hand, foot, thigh
  const at = [0, 1.55, .1, 0, 1.3, .1, .5, 1, 0, .1, .05, 0, .1, .7, 0], joint = [1, 1, 4, 5, 0], g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(joint.flatMap((j) => [j, 0, 0, 0])), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(joint.flatMap(() => [1, 0, 0, 0])), 4));
  const mesh = new SkinnedMesh(g, new MeshStandardMaterial()); mesh.bind(new Skeleton(bones));
  markSkin(mesh); assert.deepEqual([...g.attributes.aCloth.array], [0, 255, 0, 0, 255]);
});
