// Longer integration pass over every real resident model. Run in a fresh Node
// process so the wardrobe caches do not compete with other geometry tests.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OATHS } from '../../shared/oaths.js';
import { NPC_ROLES, CREATURES, WILDLIFE } from '../../shared/creatures.js';

registerHooks({ resolve(id, ctx, next) {
  return next(id.startsWith('@shared/') ? new URL('../../shared/' + id.slice(8), import.meta.url).href : id, ctx);
} });
const { AssetLibrary, BodyFactory } = await import('../src/three/models.js');
const { residentClass, dressDenizen } = await import('../src/three/denizens.js');
const { dressCharacter } = await import('../src/three/character/dress.js');
const { installAnimGraph } = await import('../src/three/anim-graph.js');
globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
async function load(url) {
  const bytes = await readFile(new URL('../public/assets/'+url,import.meta.url));
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}

const wardrobe = await load('denizens.glb');
const parent = new Group();
let total = 0;
for (const {id:oath} of OATHS) for (const cls of ['sorcerer','ninja']) {
  const path = 'characters/residents/'+oath+'-'+cls+'.glb';
  const source = await load(path);
  for (const role of NPC_ROLES.filter(r=>residentClass(r)===cls)) {
    const desc = { kind:'npc', oath, cls, role, noWeapon:true };
    const compact = total%2===0, quality = compact ? 'low' : 'high';
    const body = new BodyFactory({quality:{name:quality}}).createGltf(source,desc,parent);
    dressDenizen(body,desc,wardrobe,{value:.6},compact);
    dressCharacter(body,path,{resident:true,compact});
    installAnimGraph(body,source,{kind:'npc',role,identity:oath+'-'+cls,quality,ground:()=>0});
    body.animator.speed = 1.9;
    for (let i=0;i<12;i++) {
      body.animator.update(1/60);
      body.garments.update(1/60,{x:3,z:1},false,1);
    }
    const {steps,panels} = body.garments.stats;
    assert.ok(steps>0 && panels[0] && panels[1] && panels[2] && (panels[5] || panels[3] && panels[4]),
      oath+' '+role+' garment regions '+panels);
    assert.ok(body.animator.poseFace, oath+' '+role+' facial animation');
    body.dispose();
    assert.equal(parent.children.length,0);
    total++;
  }
}
assert.equal(total,90);
console.log(total+' resident combinations dressed, animated and disposed');

// Resolve through the gameplay manifest, including Oath-specific variants.
// The environment test supplies local bytes in place of HTTP and image decode.
const assets = new AssetLibrary({assetBase:'./assets/'});
const manifest = JSON.parse(await readFile(new URL('../public/assets/creatures/manifest.json',import.meta.url)));
assets.creatureFiles = Promise.resolve(new Map(manifest.map(x=>[x.id,x.file.split('/').pop()])));
const rigs = new Map();
const creatures = [...CREATURES,...WILDLIFE];
let coats = 0, bosses = 0;
for (const creature of creatures) {
  const {id,archetype,oath,role} = creature;
  const url = await assets.creatureUrl(archetype,oath);
  assert.ok(url, id);
  if (!rigs.has(url)) rigs.set(url, await load(url.slice('./assets/'.length)));
  const source = rigs.get(url), desc = {kind:'mob',model:id,oath};
  const compact = total%2===0, quality = compact ? 'low' : 'high';
  const body = new BodyFactory({quality:{name:quality}}).createGltf(source,desc,parent);
  dressDenizen(body,desc,wardrobe,{value:.6},compact);
  const graph = installAnimGraph(body,source,{kind:'mob',creature,quality,ground:()=>0});
  assert.ok(graph,id);
  graph.speed = 2.5;
  for (let i=0;i<36;i++) {
    if (i===15) graph.playAnim('attack');
    graph.update(1/60);
    body.updateCoat?.(1,true);
    body.moveRegalia?.(1/60,{x:3,z:1},false);
  }
  body.root.updateMatrixWorld(true);
  for (const mesh of body.meshes) {
    if (!mesh.isSkinnedMesh) continue;
    mesh.skeleton.update();
    assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite),id);
  }
  if (['stag','hound','boar','raptor','spider'].includes(archetype)) {
    const coat = body.meshes.find(m=>m.material.name==='guard-hairs');
    assert.ok(coat?.visible && coat.geometry.attributes.position.count>0,id);
    body.updateCoat(Infinity,false);
    assert.equal(coat.visible,false);
    coats++;
  }
  if (role==='boss') {
    assert.ok(body.strikeLights?.length,id);
    bosses++;
  }
  body.dispose();
  assert.equal(parent.children.length,0);
  total++;
}
assert.equal(total,180);
assert.equal(bosses,15);
console.log(creatures.length+' creatures and animals, '+bosses+' boss telegraphs, '+coats+' coats across '+rigs.size+' rigs');
