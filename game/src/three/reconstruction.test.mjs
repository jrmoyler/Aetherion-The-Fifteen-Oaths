import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {buildReferenceHair} from './character/reference-hair.js';
import {faceParams} from './character/head.js';
import {PROFILES} from './character/profiles.js';
const keys=['oath-01-sorcerer','oath-03-sorcerer','oath-14-sorcerer'];
const root=new URL('../../../',import.meta.url);
function parse(b){const n=b.readUInt32LE(12);return {json:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};}
// The 30 heroes are finished meshes made from their turnaround sheets (see MEMORY.md). They replaced the Blender-forged
// bodies, so what must survive is the contract the game relies on: the same joints in the same order, every clip, one skinned
// authored body inside the budgets, and hands left empty for the equipped weapon.
const HEROES=JSON.parse(readFileSync(new URL('game/public/assets/characters/manifest.json',root)));
test('the manifest lists all 30 heroes',()=>assert.equal(HEROES.length,30));
for(const hero of HEROES)test(`${hero.id}: keeps the joints and clips of the hero it replaced`,()=>{
 const path=`game/public/assets/characters/${hero.id}.glb`;
 const before=parse(execFileSync('git',['show',`3c991ee6e83dce6bd13a8bade714fc463e4263be:${path}`],{cwd:root,maxBuffer:16*1024*1024}));
 const file=readFileSync(new URL(path,root)),after=parse(file);
 const oldJoints=before.json.skins[0].joints,newJoints=after.json.skins[0].joints;
 for(let i=0;i<oldJoints.length;i++)assert.equal(after.json.nodes[newJoints[i]].name,before.json.nodes[oldJoints[i]].name);
 const names=new Set(after.json.animations.map(a=>a.name));
 for(const a of before.json.animations)assert.ok(names.has(a.name),`missing clip ${a.name}`);
 assert.deepEqual([...names].sort(),[...hero.clips].sort());
 const mark=after.json.scenes[after.json.scene??0].extras.aetherion;
 assert.equal(mark.presentation,'authored-v1');assert.equal(mark.hands,'empty');
 assert.equal(file.length,hero.bytes);assert.equal(newJoints.length,hero.bones);
 let tris=0;
 for(const p of after.json.meshes.flatMap(m=>m.primitives)){
  tris+=after.json.accessors[p.indices].count/3;
  const a=after.json.accessors[p.attributes.JOINTS_0],v=after.json.bufferViews[a.bufferView],wide=a.componentType===5123,at=(v.byteOffset??0)+(a.byteOffset??0),step=v.byteStride??(wide?8:4);
  assert.ok(p.attributes.WEIGHTS_0!==undefined);
  for(let i=0;i<a.count;i++)for(let k=0;k<4;k++)assert.ok((wide?after.bin.readUInt16LE(at+i*step+k*2):after.bin[at+i*step+k])<newJoints.length);
 }
 assert.equal(tris,hero.tris);assert.ok(tris<40000,`${tris} triangles`);
});
test('reference hair is finite volume geometry in every quality tier',()=>{
 const counts=[];
 for(const key of keys)for(const quality of ['low','medium','high']){
  const hair=buildReferenceHair(key,faceParams(PROFILES[key]),.24,quality);
  assert.ok(hair.geometry.index.count>3000);assert.ok(hair.geometry.attributes.color);
  hair.geometry.computeBoundingBox();const b=hair.geometry.boundingBox;
  assert.ok(b.max.y-b.min.y>.15);assert.ok(b.max.z-b.min.z>.1);
  for(const n of hair.geometry.attributes.position.array)assert.ok(Number.isFinite(n));
  counts.push(hair.geometry.index.count);hair.geometry.dispose();hair.material.dispose();
 }
 assert.ok(new Set(counts).size>=3);
});
test('Time sorcerer uses the young dark-haired reference without invented eyewear',()=>{
 const p=PROFILES['oath-14-sorcerer'];assert.ok(p.age<.4);assert.equal(p.hair.color,'#211b19');assert.deepEqual(p.gear,[]);
});
