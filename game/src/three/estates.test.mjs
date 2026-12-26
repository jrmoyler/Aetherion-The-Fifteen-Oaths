import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PerspectiveCamera, Vector3 } from 'three';
import { fieldOfView } from './camera.js';
import { mirrorCodex, sash } from './estateRegalia.js';
import { ESTATES, cultivated } from '../../../shared/estates.js';
import { heightAt } from '../../../shared/terrain.js';
import { installEstateSolids } from './estateLayout.js';
import { SANCTUARY_LAYOUT } from '../../../shared/sanctuary-layout.js';
import { mapBlades } from './mapleCanopy.js';
import { valleyMist } from './valleyMist.js';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/'+id.slice(8),import.meta.url).href : id,context);
} });
const { CollisionWorld } = await import('../core/collision.js');
const { leafLod } = await import('./estates.js');
const { growthAt } = await import('./ground/growth.js');

for(const site of ESTATES) {
  test(site.label+' keeps a clear route and removes streamed collision on departure',()=>{
    const c=new CollisionWorld();
    const {x,y,z}=site;
    const witness=c.addCircle(x+90,z,1,y,y+1);
    for (let pass=0;pass<3;pass++) {
      const release=installEstateSolids(c,site);
      assert.ok(c.count>20);
      for (let t=-29;t<=29;t++) {
        assert.equal(heightAt(x,z+t),y);
        assert.equal(c.groundAt(x,z+t,y),y+.064);
        assert.ok(cultivated(x,z+t));
        for (const dx of [-6,0,6]) assert.equal(growthAt("meadow",x+dx,z+t,20,1,{roadW:0,plaza:0,lava:0}).density,0);
      }
      assert.equal(c.segmentHit(x,y+1,z+32,x,y+1,z-29,.55),1);
      assert.ok(c.segmentHit(x,y+1,z+10,x+14,y+1,z+10,.1)<1);
      for(const a of Object.values(SANCTUARY_LAYOUT).flatMap(s=>[s.spawn,s.shrine,...s.npcs])) {
        assert.equal(cultivated(a.x,a.z),false);
      }
      release(); release();
      assert.equal(c.count,1);
      assert.deepEqual(c._near(witness.cx,witness.cz),[witness]);
    }
    c.remove(witness);
    assert.equal(c.cells.size,0);
  });
  test(site.label+' exports real shared geometry and metre-scale UVs',async()=>{
    const raw=gunzipSync(readFileSync(new URL('../../public/assets/estates/'+site.id+'.bin',import.meta.url)));
    const data=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
    const {scene}=await new GLTFLoader().parseAsync(data,'');
    const meshes=scene.children.filter(m=>m.isMesh);
    const path=meshes.find(m=>m.name==='Walk-path');
    assert.ok(path.geometry.attributes.uv);
    assert.ok(meshes.length>100);
    assert.ok(new Set(meshes.map(m=>m.geometry)).size<60);
    assert.ok(meshes.some(m=>m.name.startsWith(site.id==='sun'?'Heliotrope-cell':'Gate-paper')));
    for(const m of meshes) assert.ok(m.geometry.attributes.position.count>0);
    const leaves=meshes.find(m=>/^Canopy-(moss|ember)/.test(m.name)).geometry;
    const original=leaves.index.array.slice();
    if (site.id==='maple') {
      for (const geo of new Set(meshes.filter(m=>/^(ember|wine|copper)$/.test(m.material.name)).map(m=>m.geometry))) {
        assert.ok(mapBlades(geo));
        assert.equal(geo.attributes.uv.count,geo.attributes.position.count);
        assert.deepEqual(Array.from(geo.attributes.uv.array.slice(0,8)),[128,0,0,128,128,255,255,128]);
      }
    }
    const adjust=leafLod(leaves,false);
    adjust(180);
    assert.equal(leaves.drawRange.count,6*Math.ceil(original.length/24));
    assert.deepEqual(leaves.index.array.slice(6,12),original.slice(24,30));
    adjust(10);
    assert.equal(leaves.drawRange.count,original.length);
    assert.deepEqual(leaves.index.array.slice().sort(),original.sort());
  });
}
test('a folded panel maintains its pivots and isolated actor materials',()=>{
  const a=mirrorCodex(), b=mirrorCodex();
  const {parts,pick,fold,explode}=a.userData.sculptRuntime;
  assert.equal(parts.length,4);
  const rest=parts.map(p=>p.getWorldPosition(new Vector3()));
  assert.notEqual(parts[0].material,b.userData.sculptRuntime.parts[0].material);
  fold(.55);
  assert.ok(parts[0].getWorldPosition(new Vector3()).z<0);
  assert.equal(pick({object:parts[2]}),parts[2]);
  explode(1);explode(0);fold(0);
  assert.deepEqual(parts.map(p=>p.getWorldPosition(new Vector3())),rest);
});
test('the pinned cloth stays finite and outside the torso across stalls and turns',()=>{
  const {mesh,update}=sash('#bd9067');
  const p=mesh.geometry.attributes.position;
  const top=p.array.slice(0,15);
  for(let i=0;i<500;i++)update(i%45===0 ? .4 : 1/60,i%8,Math.sin(i)*4,.62);
  assert.deepEqual(p.array.slice(0,15),top);
  assert.ok(p.array.every(Number.isFinite));
  for(let i=5;i<p.count;i++) {
    const dist=new Vector3().fromBufferAttribute(p,i).distanceTo(new Vector3().fromBufferAttribute(p,i-5));
    assert.ok(dist>.06 && dist<.079);
    assert.ok(p.getZ(i)<0);
  }
});
test('lens and volumetric pass follow the active projection',()=>{
  const camera=new PerspectiveCamera(fieldOfView(16/9),16/9,.3,500);
  camera.filmGauge=36;
  // 24 mm, no longer the 35 mm of the village still: at 35 the horizon lay above the frame in play.
  assert.ok(Math.abs(camera.getFocalLength()-23.8)<.1, camera.getFocalLength());
  const mist=valleyMist(camera);
  assert.equal(mist.enabled,false);
  assert.equal(mist.uniforms.inverseLens.value,camera.projectionMatrixInverse);
  assert.equal(mist.uniforms.cameraWorld.value,camera.matrixWorld);
  mist.dispose();
});
