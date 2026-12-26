import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { Scene, Vector3 } from 'three';
registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('@shared/')?new URL('../../../shared/'+id.slice(8),import.meta.url).href:id,ctx);
}});
const {initSurfaceState}=await import('./surfaceState.js');

test('Matrix impacts propagate in the local Biome Triad window and expire',()=>{
  const scene=new Scene();
  const state=initSurfaceState({scene,camera:{position:new Vector3()},quality:{name:'low'}});
  state.strike('fire',0,0,5,1);
  state.update(.12);
  assert.ok(state.stats.genesisCells>0);
  for(let i=0;i<125;i++){
    state.update(.1);
    assert.ok(state.stats.genesisCells<=96);
  }
  assert.equal(state.stats.genesisCells,0);
  state.dispose();
  assert.equal(scene.children.length,0);
});

const { NPC_ROLES, CREATURES } = await import('@shared/creatures.js');
const { OATHS } = await import('@shared/oaths.js');
const { residentClass, dressDenizen } = await import('./denizens.js');
const { castRole, castTrade } = await import('./townsfolk/cast.js');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const { Bone, Group } = await import('three');
const asset = path => readFileSync(new URL('../../public/assets/' + path, import.meta.url));
function glb(path) {
  const data = asset(path + '.glb');
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
}

test('every city casts its own people, and none of them is a hero', () => {
  const heroes = new Set(OATHS.flatMap(o => ['ninja', 'sorcerer'].map(cls => glb('characters/' + o.id + '-' + cls))).map(g => g.accessors[g.meshes[0].primitives[0].attributes.POSITION].count));
  for (const { id: oath } of OATHS) {
    const givers = NPC_ROLES.map(role => castRole(role, oath));
    assert.equal(new Set(givers).size, NPC_ROLES.length, oath + ': two quest givers share a face');
    const crowd = new Set(Array.from({ length: 60 }, (_, i) => castTrade(i % 8 ? 'porter' : 'guard', oath, i, 6)));
    assert.ok(crowd.size >= 6 && [...crowd].every(id => id.endsWith('-far')), oath);
    for (const id of [...givers, ...crowd]) {
      const model = glb('characters/folk/' + id), mesh = model.meshes[0].primitives[0];
      assert.equal(model.scenes[0].extras.aetherion.presentation, 'folk-v1');
      assert.match(model.asset.copyright, /CC0 1\.0/);
      assert.ok(!heroes.has(model.accessors[mesh.attributes.POSITION].count), id);
      assert.ok(model.accessors[mesh.indices].count / 3 <= (id.endsWith('-far') ? 6500 : 20500), id);
      for (const name of ['idle', 'walk', 'run', 'interact', 'emote_bow', 'victory', 'cast_buff', 'hit']) assert.ok(model.animations.find(a => a.name === name)?.channels.length > 18, id + ' ' + name);
    }
  }
});

test('each role and creature has a fitted Blender set and isolated materials', async () => {
  const data = asset('denizens.glb');
  assert.ok(data.length < 2e6);
  const kit = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '');
  const files = new Set(JSON.parse(asset('creatures/manifest.json')).map(e => e.id));
  const check = (desc, path, key) => {
    const rig = glb(path);
    const root = new Group(), sockets = {};
    root.scale.setScalar(2.6);
    root.rotation.y = .87;
    for (const id of rig.skins[0].joints) {
      const bone = sockets[rig.nodes[id].name] = new Bone();
      bone.rotation.x = 1;
      root.add(bone);
    }
    const body = { root, sockets, meshes: [] };
    dressDenizen(body, desc, kit);
    assert.ok(body.meshes.length >= 2 && body.meshes.length <= 3, key);
    for (const piece of body.meshes) {
      assert.ok(piece.name.startsWith(key + '__'));
      assert.ok(piece.geometry.attributes.uv);
      assert.ok(piece.material.map && piece.material.normalMap && piece.material.roughnessMap);
      assert.ok(piece.castShadow && piece.receiveShadow);
      assert.equal(piece.parent, sockets[piece.name.split('__')[1]]);
      assert.ok(Math.abs(piece.scale.x - 1) < 1e-6);
      assert.notEqual(piece.material, kit.scene.getObjectByName(piece.name).material);
    }
  };
  for (const role of NPC_ROLES) check({ kind: 'npc', role, oath: 'oath-01' }, 'characters/oath-01-' + residentClass(role), role);
  for (const c of CREATURES) {
    const local = c.archetype + '-' + c.oath;
    check({ kind: 'mob', model: c.id }, 'creatures/' + (files.has(local) ? local : c.archetype), c.role === 'boss' ? c.id : c.archetype);
  }
});
