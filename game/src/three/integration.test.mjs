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
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const { Bone, Group } = await import('three');
const asset = path => readFileSync(new URL('../../public/assets/' + path, import.meta.url));
function glb(path) {
  const data = asset(path + '.glb');
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
}

test('all sanctuary roles retain animated idle and interaction on each native rig', () => {
  for (const oath of OATHS) for (const cls of new Set(NPC_ROLES.map(residentClass))) {
    const model = glb('characters/' + oath.id + '-' + cls);
    assert.ok(model.skins[0].joints.length > 20);
    for (const name of ['idle', 'interact']) {
      assert.ok(model.animations.find(a => a.name === name)?.channels.length > 20);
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
