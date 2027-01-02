import test from 'node:test';
import { stageCampaignWitnesses } from '../../../shared/sim/campaign.js';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import * as THREE from 'three';
import {fileURLToPath} from 'node:url';

// Runs the real city generation and collision adapters; catches engine-port
// winding, scale, shader-program reuse, and missing walkable surfaces.
test('fifteen native Three cities preserve finite geometry and collision metadata',async()=>{
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const server=await createServer({root,server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]}});
 try {
  const {buildSanctuaries}=await server.ssrLoadModule('/src/three/worldArchitecture.js');
  const {CollisionWorld}=await server.ssrLoadModule('/src/core/collision.js');
  const {SANCTUARY_LAYOUT}=await server.ssrLoadModule('/@fs'+fileURLToPath(new URL('../../../shared/sanctuary-layout.js',import.meta.url)));
  const collision=new CollisionWorld(),scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera();
  const ctx={scene,collision,quality:{name:'high'},camera,world:{wind:{x:1,z:-3}},actors:{orbit:{}}};
  const group=buildSanctuaries(ctx);
  assert.equal(group.sanctuaries.length,15);
  assert.ok(collision.count>4000,'authored walls, stairs, ramps and platforms have collision');
  assert.equal(new Set(group.children.filter(c=>c.userData.oathId).map(c=>c.userData.vertices)).size,15,'all cities have distinct authored layouts');
  let triangles=0,backward=0;
  const checked=new Set();
  group.traverse(mesh=>{
   if(!mesh.isMesh||checked.has(mesh.geometry))return;checked.add(mesh.geometry);
   const g=mesh.geometry;
   for(const attribute of Object.values(g.attributes))for(const value of attribute.array)assert.ok(Number.isFinite(value),`${mesh.name}: invalid vertex attribute`);
   const p=g.attributes.position,n=g.attributes.normal,index=g.index.array;
   for(let i=0;i<index.length;i+=3){
    const a=new THREE.Vector3().fromBufferAttribute(p,index[i]),b=new THREE.Vector3().fromBufferAttribute(p,index[i+1]),c=new THREE.Vector3().fromBufferAttribute(p,index[i+2]);
    const normal=new THREE.Vector3().fromBufferAttribute(n,index[i]).add(new THREE.Vector3().fromBufferAttribute(n,index[i+1])).add(new THREE.Vector3().fromBufferAttribute(n,index[i+2]));
    const dot=b.sub(a).cross(c.sub(a)).dot(normal);if(dot<-.00001)backward++;triangles++;
   }
  });
  assert.ok(triangles>100000);assert.equal(backward,0,'Three front faces agree with vertex normals');
  for(const city of group.sanctuaries){
   assert.ok(city.npcSpots.length>=4);assert.equal(group.shrineAt(city.shrine.x,city.shrine.z),city);
   assert.ok(Math.abs(collision.groundAt(city.spawn.x,city.spawn.z,city.spawn.y)-city.spawn.y)<.5,'spawn lies on traversable plaza');
   const canonical=SANCTUARY_LAYOUT[city.oathId];
   assert.ok(Math.hypot(city.spawn.x-canonical.spawn.x,city.spawn.z-canonical.spawn.z)<.02,`${city.oathId}: server spawn mismatch`);
   const pos={...city.spawn};
   for(let step=0;step<40;step++){pos.x+=Math.sin(city.spawn.ry)*.25;pos.z+=Math.cos(city.spawn.ry)*.25;pos.y=collision.groundAt(pos.x,pos.z,pos.y);collision.resolve(pos);}
   assert.ok(Math.hypot(pos.x-city.spawn.x,pos.z-city.spawn.z)>9.5,`${city.oathId}: spawn exit blocked`);
  }
  // The campaign places the quartermaster on the plaza. Check the direct walk
  // to interaction range using the same city collision as the renderer.
  const stagedCities=structuredClone(Object.entries(SANCTUARY_LAYOUT).map(([oathId,layout])=>({oathId,...layout})));
  stageCampaignWitnesses(stagedCities);
  for (const city of stagedCities) {
   const npc=city.npcs.find(n=>n.role==='quartermaster');
   const pos={...city.spawn};
   const remaining=()=>Math.hypot(npc.x-pos.x,npc.z-pos.z);
   for (let i=0;i<170 && remaining()>5;i++) {
    const d=remaining();
    pos.x+=.25*(npc.x-pos.x)/d; pos.z+=.25*(npc.z-pos.z)/d;
    pos.y=collision.groundAt(pos.x,pos.z,pos.y);
    collision.resolve(pos);
   }
   assert.ok(remaining()<8,city.oathId+' quartermaster out of reach');
  }
  // The runtime emits colliders, shrine positions and NPCs for every city,
  // but a first frame should only pay to materialise visible geometry.
  const stagedCollision = new CollisionWorld();
  const staged = buildSanctuaries({scene:new THREE.Scene(), collision:stagedCollision, quality:{name:'high'},camera}, {stream:true});
  assert.deepEqual(staged.sanctuaries, group.sanctuaries);
  assert.equal(stagedCollision.count, collision.count);
  const lowCollision = new CollisionWorld();
  buildSanctuaries({scene:new THREE.Scene(), collision:lowCollision, quality:{name:'low'},camera}, {stream:true});
  assert.equal(lowCollision.count, collision.count, 'the low tier has the same houses to walk around');
  assert.equal(staged.children.filter(c => c.userData.vertices).length, 0);
  const home = staged.sanctuaries[8].spawn;
  camera.position.set(home.x, home.y, home.z);
  await staged.prepare(camera.position);
  staged.update(.016);
  assert.ok(staged.children[8].visible);
  assert.ok(staged.children.filter(c => c.userData.vertices).length < 15);
  for (let i=0; i<15; i++) {
    const {x,y,z} = staged.sanctuaries[i].spawn;
    camera.position.set(x,y,z);
    // A jump across the map never stops the game: the town follows within moments, a few milliseconds a frame.
    for (let n = 0; n < 3000 && !staged.children[i].visible; n++) staged.update(.016);
    assert.ok(staged.children[i].visible);
    assert.deepEqual(staged.children[i].userData, group.children[i].userData);
  }
  assert.equal(stagedCollision.count, collision.count);
  group.update(.016);
  const sheets=new Set(), leaves=new Set();
  group.traverse(mesh=>{
   const mat=mesh.material;
   if(mat?.name.startsWith('banner:')) sheets.add(mat);
   if(mat?.name.startsWith('foliage.')) leaves.add(mat);
  });
  assert.equal(sheets.size,15);
  assert.ok(leaves.size>0);
  const winds=[];
  for (const material of [...sheets,...leaves]) {
   const shader={...THREE.ShaderLib.standard,uniforms:{}};
   material.onBeforeCompile(shader);
   assert.equal(shader.vertexShader.match(/attribute vec4 aEdge;/g)?.length,1);
   assert.match(shader.vertexShader,/transformed.xz \+= localWind/);
   if (sheets.has(material)) assert.ok(shader.uniforms.uHeroView,'banner cutaway is retained');
   const wind=shader.uniforms.uCityWind;
   assert.equal(wind.value.x,1);
   assert.equal(wind.value.y,-3);
   winds.push(wind);
  }
  ctx.actors.orbit.reducedMotion=true;
  group.update(.016);
  assert.ok(winds.every(wind=>wind.value.x===0 && wind.value.y===0));
  const fixtures=group.getObjectByName('Authored sanctuary illumination');
  assert.equal(fixtures.children.filter(o=>o.isPointLight).length,6,'high tier has exactly six reusable lights');
  for(const city of group.sanctuaries){
   camera.position.set(city.shrine.x,city.shrine.y,city.shrine.z);
   for(let i=0;i<120;i++)group.update(1/60);
   assert.ok(fixtures.children.some(light=>light.intensity>.01),`${city.oathId}: authored shrine lights connected`);
   for(const light of fixtures.children)assert.ok(light.position.toArray().every(Number.isFinite));
  }
 } finally {await server.close();}
});
