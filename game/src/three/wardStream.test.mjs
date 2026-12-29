import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { Scene,Matrix4, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { craftKit } from './wardKit.js';
import { buildWard } from './wardArchitecture.js';
import { streamWards } from './wardStream.js';
import { installRoadSolids } from './roadDistricts.js';
import { heightAt,lavaAt,waterLevelAt } from '../../../shared/terrain.js';
import { wards,atHall } from '../../../shared/ward-plan.js';
// The sculpts carry pictures, which only a browser can decode.
const pictures=()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()});

registerHooks({resolve(id,context,next){
  return next(id.startsWith('@shared/')?new URL('../../../shared/'+id.slice(8),import.meta.url).href:id,context);
}});
const {CollisionWorld}=await import('../core/collision.js');
async function read(name){
  const b=readFileSync(new URL('../../public/districts/'+name+'.glb',import.meta.url));
  return (await new GLTFLoader().register(pictures).setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')).scene;
}
const library=await read('Craft');
const kit=craftKit(library);
test('every Blender kit mesh has a unique key, usable normals, colour, UVs and valid indices',()=>{
  const seen=new Set();
  library.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {name,geometry:g}=mesh;
    assert.ok(name && !seen.has(name),name);
    seen.add(name);
    assert.equal(kit.geo[name],g);
    const count=g.attributes.position.count;
    assert.ok(count>0);
    for(const attr of ['position','normal','color','uv']){
      const stream=g.attributes[attr];
      assert.equal(stream.count,count,name+' '+attr);
      assert.ok(stream.array.every(Number.isFinite),name+' '+attr);
    }
    assert.ok(g.index.count>0 && g.index.count%3===0);
    assert.ok(g.index.array.every(i=>i<count),name);
  });
  assert.ok(seen.size>=31);
});
for(const ward of wards)test(ward.site.name+' · walk from gate to all four counters',async()=>{
  const {site,rooms,halls}=ward;
  const world=new CollisionWorld();
  const clear=installRoadSolids(world,site,await read(site.id));
  const b=buildWard(kit,ward,world);
  const matrix=new Matrix4();
  for(const t of [0,12]){
    b.update(t,t?15:0,true);
    for(const mesh of b.group.children){
      if(!mesh.isInstancedMesh)continue;
      assert.ok(mesh.geometry.attributes.position.count>0);
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,matrix);
        assert.ok(matrix.elements.every(Number.isFinite),mesh.name);
      }
    }
  }
  function step(u,d){
    const p=u===0 ? ward.path(d) : ward.world(u,d),y=heightAt(p.x,p.z);
    assert.ok(y>waterLevelAt(p.x,p.z)+.3 && !lavaAt(p.x,p.z));
    if(d>=8)assert.ok(Math.abs(y-site.y)<.01);
    const target={...p,y:world.groundAt(p.x,p.z,y)};
    const pos={...target};
    world.resolve(pos,.47,1.96,.33);
    assert.ok(Math.hypot(pos.x-p.x,pos.z-p.z)<1e-6,'blocked at '+[u,d]+' '+site.name);
  }
  for(let i=0;i<=200;i++)step(0,i*.2);
  for(const {i,...point} of rooms){
    const [u,d]=halls[i];
    for(let j=0;j<=64;j++)step((u-1.45*Math.sign(u))*j/64,d);
    assert.equal(atHall(point,site.n),i);
  }
  clear();b.dispose();
  assert.equal(world.count,0);
  assert.equal(world.cells.size,0);
});
test('delayed kit is released after teardown and never spawns stale solids',async()=>{
  let resolve,disposed=false;
  const scene=new Scene(),collision=new CollisionWorld();
  const stream=streamWards({scene,collision},()=>new Promise(r=>{resolve=r;}));
  const wait=stream.ready(wards[0].site.x,wards[0].site.z);
  stream.dispose();resolve({dispose(){disposed=true;}});
  await wait;
  assert.ok(disposed);assert.equal(scene.children.length,0);assert.equal(collision.count,0);
});

test('low tier respects reduced motion and reuses the library across a district change',async()=>{
  const scene=new Scene(),collision=new CollisionWorld();
  const orbit={reducedMotion:true};
  const ctx={scene,collision,actors:{orbit},quality:{name:'low'},net:{you:{districts:{visits:{}}}}};
  let loads=0,releases=0;
  const stream=streamWards(ctx,async low=>{
    assert.ok(low);
    loads++;
    return {...kit,dispose:()=>{releases++;}};
  });
  const [first,second]=wards;
  await stream.ready(first.site.x,first.site.z);
  const group=scene.children[0];
  assert.equal(scene.children.length,1);
  assert.ok(collision.count>0);
  assert.ok(group.children.every(mesh=>!mesh.castShadow));
  const sign=group.children.find(m=>m.name==='Filigree · made metal' && !m.frustumCulled);
  const before=sign.instanceMatrix.array.slice();
  stream.update(.1,first.site);
  assert.equal(kit.time.value,0);
  assert.deepEqual(sign.instanceMatrix.array,before);
  ctx.net.you.districts.visits[1]={work:1};
  stream.update(.1,first.site);
  assert.notDeepEqual(sign.instanceMatrix.array,before,'seal responds to a shift even with motion off');
  orbit.reducedMotion=false;
  stream.update(.1,first.site);
  assert.ok(kit.time.value>0);
  stream.update(.1,second.site);
  assert.equal(loads,1);
  assert.equal(group.parent,null);
  assert.equal(scene.children.length,1);
  stream.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(collision.count,0);
  assert.equal(releases,1);
});

test('pieces of one finish that stand still are drawn as one, in the same place and colour',async()=>{
  const {gather}=await import('./wardKit.js'),names=Object.keys(kit.geo).filter(n=>kit.geo[n].attributes.color&&kit.geo[n].index.count<9000).slice(0,3);
  const at=new Matrix4().makeTranslation(5,0,-3),moving=new Matrix4(),batch=(shape,matrix)=>({shape,finish:'enamel',detail:false,items:[{color:0x808080,matrix}]});
  const batches=new Map([['a',batch(names[0],at)],['b',batch(names[1],new Matrix4())],['c',batch(names[2],moving)]]);
  const [one,...rest]=gather(batches,kit,new Set([moving]));
  assert.equal(rest.length,0);assert.deepEqual([...batches.keys()],['c']);
  const g=kit.geo[names[0]],p=one.shape.attributes.position;
  assert.equal(one.shape.index.count,g.index.count+kit.geo[names[1]].index.count);
  assert.ok(Math.abs(p.getX(0)-g.attributes.position.getX(0)-5)<1e-4&&Math.abs(p.getZ(0)-g.attributes.position.getZ(0)+3)<1e-4);
  assert.ok(Math.abs(one.shape.attributes.color.getX(0)-g.attributes.color.getX(0)*.2158605)<1e-3);
});

test('medium wards retain close detail at the boundary and release their shadow batches', async () => {
  const scene = new Scene(), collision = new CollisionWorld();
  const { site } = wards[15];
  const ctx = { scene, collision, quality: { name: 'medium', shadows: true } };
  const stream = streamWards(ctx, async () => ({ ...kit, dispose() {} }));
  await stream.ready(site.x, site.z);
  const group = scene.children[0];
  const count = d => {
    stream.update(.05, { x: site.x + d, z: site.z });
    return group.children.filter(m => m.visible).length;
  };
  const full = count(0);
  assert.equal(count(52), full);
  const far = count(62);
  assert.ok(far < full);
  assert.equal(count(52), far);
  assert.equal(count(46), full);
  assert.ok(group.getObjectByName('Rigid shadow casters'));
  stream.dispose();
  assert.equal(group.getObjectByName('Rigid shadow casters'), undefined);
  assert.equal(collision.count, 0);
});
