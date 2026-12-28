import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry, MeshStandardMaterial, ShaderLib } from 'three';
import { scatterSkin, skinReach } from './heroSkin.js';

const names = ['root', 'spine2', 'head', 'hand.L', 'robe_0.01', 'upperarm_twist.R'];
const rows = [[2, 0], [3, 0], [4, 0], [1, 0], [1, 2]], shares = [[1, 0], [1, 0], [1, 0], [1, 0], [.5, .5]];
const indices = new BufferAttribute(new Uint8Array(rows.flatMap((r) => [...r, 0, 0])), 4), weights = new BufferAttribute(new Float32Array(shares.flatMap((r) => [...r, 0, 0])), 4);
test('heads and hands can be skin, chests and robes never', () => {
  const [head, hand, robe, chest, collar] = skinReach(names, indices, weights);
  assert.equal(head, 255); assert.ok(hand > 200); assert.equal(robe, 0); assert.equal(chest, 0);
  assert.ok(collar > 0 && collar < 255, 'a soft edge at the collar');
});
test('the scattering chains onto whatever the material already compiles', () => {
  const geometry = new BufferGeometry(); geometry.setAttribute('skinIndex', indices); geometry.setAttribute('skinWeight', weights);
  const material = new MeshStandardMaterial(); let prior = 0; material.onBeforeCompile = () => prior++;
  const mesh = { geometry, material, skeleton: { bones: names.map((name) => ({ name })) } };
  assert.equal(scatterSkin(mesh, true), true);
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader, null);
  assert.equal(prior, 1);
  assert.match(shader.fragmentShader, /^#define HERO_PORTRAIT/);
  assert.match(shader.fragmentShader, /cmSelfShade, directionalLightShadows/);
  assert.match(shader.fragmentShader, /#ifdef SHADOW_PLANE\s+shadowPlane =/, 'compiles without the soft shadow patch');
  assert.match(material.customProgramCacheKey(), /hero-skin-face$/);
  assert.equal(scatterSkin({ geometry: new BufferGeometry(), material }), false, 'a body without a skeleton is left alone');
});
