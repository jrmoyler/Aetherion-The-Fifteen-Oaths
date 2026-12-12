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

test('all four residents retain a skeleton and both gesture and idle tracks',()=>{
  let size=0;
  for(const name of ['Mage','Knight','Rogue_Hooded','Barbarian']){
    const data=readFileSync(new URL('../../public/assets/residents/'+name+'.glb',import.meta.url));
    size+=data.length;
    const model=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
    assert.equal(model.scenes[0].extras.aetherion.presentation,'authored-v1');
    assert.ok(model.skins[0].joints.length>20);
    assert.deepEqual(model.animations.map(a=>a.name).sort(),['idle','interact']);
    assert.ok(model.animations.every(a=>a.channels.length>20));
  }
  assert.ok(size<1300000);
});
