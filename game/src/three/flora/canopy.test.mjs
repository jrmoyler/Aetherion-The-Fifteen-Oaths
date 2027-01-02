import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib, Vector3, MeshStandardMaterial, MeshDepthMaterial } from 'three';
import { TREE_FORMS, growTree } from './tree-forms.js';
import { FOLIAGE } from './leaf-atlas.js';
import { vegetationMotion } from '../realmVegetation.js';

const KEYS = ['forestOak', 'vilPoplar', 'vilWillow', 'taigaSpruce', 'coconut', 'blossom'];
test('bold sprays: five to seven leaves each, and a broad crown is four to six masses', () => {
  for (const [kind, f] of Object.entries(FOLIAGE)) if (!f.needles && !f.frond) assert.ok(f.leaves >= 5 && f.leaves <= 7 && f.leaf >= .25, kind);
  for (const [key, f] of Object.entries(TREE_FORMS)) if (f.lobes && !f.umbrella && f.form !== 'willow' && !(f.tall > 1.4)) assert.ok(f.lobes >= 4 && f.lobes <= 6, key);
});
test('a tree stays light, and every leaf knows its card', () => {
  for (const key of KEYS) {
    const { near, mid } = growTree(key), count = (g) => g.index.count / 3;
    assert.ok(count(near.leaf) <= 7000 && count(near.leaf) + count(near.wood) < 16000, `${key} ${count(near.leaf)}`); assert.ok(count(mid.leaf) <= count(near.leaf));
    for (const leaf of [near.leaf, mid.leaf]) { const { hub, face, position } = leaf.attributes; assert.equal(hub.count, position.count); assert.equal(face.count, position.count);
      for (let i = 0; i < hub.count; i += 37) { assert.ok(hub.getW(i) >= 0 && hub.getW(i) <= 100); assert.ok(Math.hypot(hub.getX(i) / 100 - position.getX(i), hub.getY(i) / 100 - position.getY(i), hub.getZ(i) / 100 - position.getZ(i)) < 5, key); } }
    assert.equal(near.wood.attributes.hub, undefined);
  }
});
test('leaves flutter, wood only leans, both by the same lean, in the shadow too', () => {
  const wind = { time: { value: 0 } }, motion = vegetationMotion(wind), text = (material, kind) => { const shader = { ...ShaderLib[material.isMeshDepthMaterial ? 'depth' : 'standard'], uniforms: {} }; motion.sway(material, 'forestOak', 17, kind).onBeforeCompile(shader); return shader; };
  const wood = text(new MeshStandardMaterial(), 'wood'), leaf = text(new MeshStandardMaterial(), 'leaf'), shade = text(new MeshDepthMaterial(), 'leaf');
  assert.doesNotMatch(wood.vertexShader, /hub|6\.5/); assert.match(leaf.vertexShader, /hub\.w/); assert.match(shade.vertexShader, /hub\.w/);
  for (const s of [wood, leaf, shade]) assert.match(s.vertexShader, /treeLean\(pivot, reach\)/);
  for (let t = 0; t < 900; t += 1 / 20) { wind.time.value = t; motion.update(new Vector3(), false); }
  const gone = wind.travel.value.clone(); wind.time.value += .05; motion.update(new Vector3(), false); assert.ok(wind.travel.value.distanceTo(gone) < .005, 'fronts keep their pace however long the clock has run');
  assert.ok(leaf.uniforms.windForce.value > .02); motion.update(new Vector3(), true); assert.equal(leaf.uniforms.windForce.value, 0); assert.equal(leaf.uniforms.plantBendLate.value.length(), 0);
});
