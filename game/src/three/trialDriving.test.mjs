import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { Group, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wards } from '../../../shared/ward-plan.js';
import { trialFor,trialHeight,TRIAL_COUNTDOWN } from '../../../shared/ward-trials.js';
import { createSim } from '../../../shared/sim/index.js';
import { tick,view } from '../../../shared/sim/districts.js';
import * as terrain from '../../../shared/terrain.js';
import { craftKit } from './wardKit.js';
import { buildWard } from './wardArchitecture.js';
import { installRoadSolids } from './roadDistricts.js';
// The sculpts carry pictures, which only a browser can decode.
const pictures=()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()});

registerHooks({resolve(id,context,next){
  return next(id.startsWith('@shared/')?new URL('../../../shared/'+id.slice(8),import.meta.url).href:id,context);
}});
const { CollisionWorld }=await import('../core/collision.js');
const { PlayerController }=await import('../actors/controller.js');
async function read(name){
  const b=readFileSync(new URL('../../public/districts/'+name+'.glb',import.meta.url));
  return (await new GLTFLoader().register(pictures).setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')).scene;
}
const kit=craftKit(await read('Craft'));

for(const ward of wards)test(ward.site.name+' · drive full course with 60 Hz input',async()=>{
  const {site}=ward,n=site.n,course=trialFor(n);
  const sim=createSim({seed:15015,now:()=>1700000000000,campsPerRegion:0,
    firstEventMs:1e9,riftFirstMs:1e9,allowSpawnParam:true});
  sim.addPlayer('driver',{name:'Driver',oath:'oath-09',cls:'ninja',spawn:site});
  const S=sim._S,p=S.players.get('driver');
  const collision=new CollisionWorld();
  const clear=installRoadSolids(collision,site,await read(site.id));
  const stage=buildWard(kit,ward,collision);
  const actor={root:new Group(),alive:true,cls:'ninja'};
  const input={state:{moveX:0,moveY:0,sprint:true},consume:()=>false};
  const net={send:m=>sim.handle('driver',m),you:{},serverTime:()=>S.serverTime()};
  const controller=new PlayerController({world:terrain,collision,input,net},actor,()=>0);
  controller.teleport(p.x,p.y,p.z,0);
  net.send({t:'district',op:'start',n});
  net.you.districts=view(p,S);
  assert.equal(net.you.districts.trial?.index,0);
  let target,peak=0;
  const pos=actor.root.position;
  // Only steer the stick. Movement packets come from the real client, the
  // sim scores at 20 Hz and the driver sees a fresh snapshot every 250 ms.
  for(let frame=0;frame<(course.limit+TRIAL_COUNTDOWN+1000)*.06;frame++){
    const trial=net.you.districts.trial;
    if(!trial) break;
    const now=net.serverTime();
    stage.stage?.(trial,now,collision);
    target=course.points[trial.index];
    const dx=target.x-pos.x,dz=target.z-pos.z,dist=Math.hypot(dx,dz);
    const drive=now<trial.startedAt || dist<.2 ? 0 : Math.min(1,dist/1.25)/dist;
    input.state.moveX=-dx*drive;
    input.state.moveY=dz*drive;
    controller.update(1/60);
    const h=trialHeight(trial,now);
    if(h>0){
      assert.ok(Math.abs(pos.y-site.y-h)<.4,'deck and player height diverged at '+target.label);
      peak=Math.max(peak,pos.y-site.y);
    }
    if(frame%3===2){
      S.t+=50;
      tick(S);
      assert.ok(Math.abs(p.y-S.groundY(p.x,p.z))<1,'move included deck displacement');
      if(frame%15===14) net.you.districts=view(p,S);
    }
  }
  assert.equal(p.violations,0);
  assert.ok(net.you.districts.visits[n].last,'stuck toward '+target.label+' at '+ward.local(pos));
  assert.equal(p.districts.visits[n].runs,1);
  if(n===9 || n===16) assert.ok(peak>=(n===9 ? 48.6 : 16)-.01);
  stage.dispose();
  clear();
  assert.equal(collision.count,0);
});
