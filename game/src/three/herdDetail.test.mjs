import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Frustum, Group, Mesh, ShaderLib } from 'three';
import * as BT from './biome-creatures.generated.js';
import { animateCaribou, herdShadow, refineHerd } from './herdDetail.js';

const file = await readFile(new URL('../../public/assets/herds.glb',import.meta.url));
const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');

test('sculpted pasture and plains geometry preserves each animated batch and its shadow', () => {
  const pens = BT.VIL_PENS.filter(x=>x.kind!=='pig');
  const village = BT.villageLivestock({VIL_PENS:pens, R:BT.rng(9), group:new Group()});
  const plains = BT.savannaWildlife({R:BT.rng(9),group:new Group()});
  const pairs = [...village.herds,...plains.herds].map(h=>[h.mesh,h.kind ?? Object.keys(BT.VIL_BEASTS).find(k=>BT.VIL_BEASTS[k]===h.B)]);
  const before = pairs.map(([mesh])=>[mesh.geometry,mesh.instanceMatrix,mesh.instanceColor]);
  for (const [mesh] of pairs) herdShadow(mesh);
  refineHerd(scene,pairs);
  for (const [i,[mesh,name]] of pairs.entries()) {
    const [old,matrices,colors] = before[i];
    assert.equal(mesh.geometry.userData.herd,name);
    assert.equal(mesh.geometry.attributes.aLeg,old.attributes.aLeg);
    assert.equal(mesh.instanceMatrix,matrices);
    assert.equal(mesh.instanceColor,colors);
    assert.ok(mesh.geometry.index.count > old.index.count);
    const shader = {...ShaderLib.depth,uniforms:{}};
    mesh.customDepthMaterial.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/aLeg/);
    assert.ok(shader.uniforms.uBeast);
  }
});

test('caribou share a continuous coat, keep individual gait phase and cull correctly', () => {
  const {cari,moose} = BT.taigaWildlife({R:BT.rng(1),group:new Group(),meshH:()=>1,ICE_Y:-1});
  for (const c of cari) { animateCaribou(c); herdShadow(c.m); }
  refineHerd(scene,[[moose,'moose'],...cari.map(c=>[c.m,'caribou'])]);
  const a = cari[0], b = cari[1];
  assert.equal(a.m.geometry,b.m.geometry);
  assert.notEqual(a.m.material,b.m.material);
  const shader = {...ShaderLib.depth,uniforms:{}};
  a.m.customDepthMaterial.onBeforeCompile(shader);
  const start = shader.uniforms.herdStep.value.x;
  a.walk(.14);
  assert.notEqual(start,shader.uniforms.herdStep.value.x);
  const frustum = new Frustum();
  assert.doesNotThrow(()=>frustum.intersectsObject(a.m));
  for (const mesh of scene.children) {
    const g = mesh.geometry;
    assert.ok(g.boundingBox.min.y >= -.001 && g.boundingBox.min.y < .01);
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
  assert.equal(scene.children.length,9);
  const fallback = new Mesh(BT.taigaDeerGeo(true)), source = fallback.geometry;
  refineHerd(new Group(),[[fallback,'caribou']]);
  assert.equal(fallback.geometry,source);
});
