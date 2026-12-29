import { test } from 'node:test';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Matrix4, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wards } from '../../../shared/ward-plan.js';
import { trialFor,trialHeight } from '../../../shared/ward-trials.js';
import { craftKit } from './wardKit.js';
import { buildWard } from './wardArchitecture.js';
// The sculpts carry pictures, which only a browser can decode.
const pictures=()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()});

registerHooks({resolve(id,context,next){
  return next(id.startsWith('@shared/')?new URL('../../../shared/'+id.slice(8),import.meta.url).href:id,context);
}});
const { CollisionWorld }=await import('../core/collision.js');
const file=readFileSync(new URL('../../public/districts/Craft.glb',import.meta.url));
const kit=craftKit((await new GLTFLoader().register(pictures).setMeshoptDecoder(MeshoptDecoder).parseAsync(
  file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')).scene);

for(const n of [9,15,16]) test(trialFor(n).name+' · every segment and lift clears the live capsule',()=>{
  const ward=wards[n-1],world=new CollisionWorld();
  const stage=buildWard(kit,ward,world),points=trialFor(n).points;
  stage.stage(null,0,world);
  const count=world.count;
  const matrix=new Matrix4();
  function pose(trial,now){
    stage.stage(trial,now,world);
    stage.update(0,0,true); // reduced-motion clock is deliberately stopped
    assert.equal(world.count,count,'no per-frame collider growth');
    return trialHeight(trial,now);
  }
  function capsule(x,z,h,index){
    const pos={x,z,y:ward.site.y+.12+h};
    world.resolve(pos,.47,1.96,.33);
    assert.ok(Math.hypot(pos.x-x,pos.z-z)<1e-6,'blocked toward '+index+' at '+ward.local({x,z})+' + '+h+'m');
  }
  let lifts=0;
  for(let index=2;index<points.length;index++){
    const p=points[index-1],q=points[index],trial={n,index,enteredAt:null};
    const base=pose(trial,0);
    assert.equal(base,p.h);
    for(let k=0;k<=64;k++) capsule(p.x+(q.x-p.x)*k/64,p.z+(q.z-p.z)*k/64,p.h,index);
    if(q.h!==p.h){
      lifts++;
      trial.enteredAt=100;
      for(let k=0;k<=12;k++){
        const y=pose(trial,100+q.hold*k/12);
        capsule(q.x,q.z,y,index);
        // Verify an actual rendered horizontal deck follows the authoritative
        // displacement, including intermediate heights on express descent.
        const mesh=stage.group.children.find(m=>m.name===(n===9?'block · metal':'block · wood')&&!m.frustumCulled);
        let underfoot=false;
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,matrix);
          const a=matrix.elements;
          if(Math.abs(a[12]-q.u)<.01 && Math.abs(a[14]+q.d)<a[10]/2 &&
            Math.abs(a[13]+a[5]/2-.12-y)<1e-5) underfoot=true;
        }
        assert.ok(underfoot,'missing rendered deck at '+y+'m');
      }
    }
  }
  assert.equal(lifts,n===9?10:n===16?2:0);
  pose(null,99999);
  stage.dispose();
  assert.equal(world.count,0);
  assert.equal(world.cells.size,0);
});
