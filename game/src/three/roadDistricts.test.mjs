import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { Scene, Box3, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DISTRICTS } from '../../../shared/districts.js';
import { OATHS, ROUTES } from '../../../shared/oaths.js';
import { approachWeight, onApproach, roadYaw } from '../../../shared/road-approaches.js';
import { heightAt, lavaAt, waterLevelAt } from '../../../shared/terrain.js';
import { migration } from '../../../shared/migrations.js';
import { streamRoads } from './roadDistricts.js';
import { WATCH_MS } from '../../../shared/district-life.js';

registerHooks({resolve(id,context,next) {
  return next(id.startsWith('@shared/')?new URL('../../../shared/'+id.slice(8),import.meta.url).href:id,context);
}});
const { CollisionWorld }=await import('../core/collision.js');
const load=async site=>{
  const bytes=readFileSync(new URL('../../public/districts/'+site.id+'.glb',import.meta.url));
  // The sculpts carry pictures, which only a browser can decode.
  const pictures=()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()});
  return (await new GLTFLoader().register(pictures).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
};
const setup=()=>({
  scene:new Scene(), collision:new CollisionWorld(),
  net:{you:{districts:{visits:{},watchStart:0,watch:0}},serverTime:()=>WATCH_MS/2},
});

test('one gate per direct road plus two host extensions, continuous migration on every leg',()=>{
  const route=pair=>[...pair].sort().join('/');
  const roads=new Set(DISTRICTS.filter(d=>d.ids.length===2).map(d=>route(d.ids.map(n=>OATHS[n-1].id))));
  assert.deepEqual(roads,new Set(ROUTES.map(route)));
  assert.equal(roads.size,30);
  for (const {n} of DISTRICTS) for(let w=0;w<4;w++) {
    const current=migration(n,w), next=migration(n,w+1);
    assert.deepEqual(current.to,next.from);
    assert.notEqual(current.inbound,next.inbound);
    assert.equal(current.count,next.count);
  }
});

for(const site of DISTRICTS) test(site.id+' '+site.name+' loads, admits passage, celebrates and retires',async()=>{
  const ctx=setup(), roads=streamRoads(ctx,load);
  const {x,z,from,id,n}=site, yaw=roadYaw(site);
  await roads.ready(x,z);
  const group=ctx.scene.getObjectByName('District '+id+' · '+site.name);
  assert.ok(group);
  const bounds=new Box3().setFromObject(group);
  assert.ok(bounds.max.y>heightAt(x,z)+3 && bounds.min.y<heightAt(x,z));
  assert.ok(ctx.collision.count>0,'missing foundations');
  const distance=Math.hypot(x-from[0],z-from[1]);
  for(let i=-5;i<=distance;i+=.4){
    const px=x+Math.sin(yaw)*i,pz=z+Math.cos(yaw)*i,y=heightAt(px,pz);
    const pos={x:px,z:pz,y};
    assert.ok(y>waterLevelAt(px,pz) && lavaAt(px,pz)===0,'dry aisle');
    assert.ok(onApproach(px,pz));
    if(i>=0) assert.ok(approachWeight(px,pz)>.99);
    ctx.collision.resolve(pos,.5,1.9);
    assert.deepEqual(pos,{x:px,z:pz,y});
  }
  const festival=group.getObjectByName('Festival');
  assert.equal(festival.visible,false);
  const baseCount=ctx.collision.count;
  ctx.net.you.districts.visits[n]={returned:true};
  roads.update(.05,site);
  assert.equal(festival.visible,true);
  assert.equal(ctx.collision.count,baseCount+2);
  roads.update(.05,{x:4000,z:4000});
  assert.equal(group.parent,null);
  assert.equal(ctx.collision.count,0);
  roads.dispose(); roads.dispose();
  assert.equal(ctx.scene.children.length,0);
  assert.equal(ctx.collision.cells.size,0);
});

test('late GLB completion cannot resurrect a retired scene',async()=>{
  const ctx=setup(), site=DISTRICTS[0], model=await load(site);
  let resolve;
  const roads=streamRoads(ctx,()=>new Promise(r=>{resolve=r;}));
  const pending=roads.ready(site.x,site.z);
  roads.dispose();resolve(model);await pending;
  assert.equal(ctx.scene.children.length,0);
  assert.equal(ctx.collision.count,0);
});

test('a missing model backs off and retries while travel remains possible',async()=>{
  const ctx=setup(),site=DISTRICTS[0];
  let attempts=0;
  const roads=streamRoads(ctx,async d=>{
    if (!attempts++) throw Error('offline');
    return load(d);
  });
  await roads.ready(site.x,site.z);
  await roads.ready(site.x,site.z);
  assert.equal(attempts,1);
  roads.update(13,site);
  await roads.ready(site.x,site.z);
  assert.ok(ctx.collision.count>0);
  roads.dispose();
});

test('moving assemblies turn on their bearings and respect reduced motion',async()=>{
  for(const [n,name] of [[6,'Armillary'],[8,'Pendulum'],[9,'Spindle'],[17,'Shell'],[19,'Sundial'],[21,'SkyRays'],[26,'PaperSun']]){
    const site=DISTRICTS[n-1],ctx=setup(),roads=streamRoads(ctx,load);
    await roads.ready(site.x,site.z);
    const pivot=ctx.scene.getObjectByName(name).parent;
    const snapshot=()=>{ pivot.updateMatrix(); return pivot.matrix.toArray(); };
    const initial=snapshot();
    roads.update(.1,site);
    const moved=snapshot();
    assert.notDeepEqual(moved,initial);
    ctx.actors={orbit:{reducedMotion:true}};
    roads.update(.1,site);
    assert.deepEqual(snapshot(),moved);
    roads.dispose();
  }
});
