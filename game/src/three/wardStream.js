import { shadowBatch } from './shadowBatch.js';
import { wards } from '../../../shared/ward-plan.js';
import { loadCourt, loadCraft } from './wardKit.js';
import { buildWard } from './wardArchitecture.js';

// Keep one shared library while moving between settlements. A late response
// belongs to the current active set, never to a scene that has been torn down.
export function streamWards(ctx,load=loadCraft,lean=null,court=load===loadCraft?loadCourt:null){
  const active=new Map(),coming=new Map();
  const low=ctx.quality?.name==='low';
  const radius=low?124:190;
  const enabled=load!==loadCraft || typeof document!=='undefined';
  let kit,pending,disposed=false,elapsed=0,retryAt=0,seconds=0;
  function enter(ward){
    if(active.has(ward)||coming.has(ward))return;
    if(!court)return raise(ward,null);
    const wait=court(ward.site.n,low).then(scene=>{
      // Somebody who has ridden on by now needs no court: its pictures are let go unseen.
      if(coming.get(ward)!==wait||disposed){release(scene);return;}
      coming.delete(ward);
      raise(ward,scene);
    });
    coming.set(ward,wait);
  }
  function release(scene){
    scene?.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();for(const v of Object.values(o.material))if(v?.isTexture)v.dispose();o.material.dispose();});
  }
  function raise(ward,scene){
    const work=buildWard(kit,ward,ctx.collision,scene);
    if(low)for(const mesh of work.group.children)mesh.castShadow=false;
    const meshes = [...work.group.children];
    if(ctx.quality?.name==='medium' && ctx.quality.shadows){
      const batch=shadowBatch(work.group,meshes), end=work.dispose;
      if(batch)work.dispose=()=>{batch.dispose();end();};
    }
    active.set(ward,work);
    // Shown once its shaders are linked, so that riding up to a settlement never stops the game.
    const {warm}=ctx.render??{};
    if(warm){work.group.visible=false;warm(work.group).then(()=>{work.group.visible=true;});}
    ctx.scene.add(work.group);
    if(lean){work.group.updateMatrixWorld(true);const release=lean.add(meshes),end=work.dispose;work.dispose=()=>{release();end();};}
  }
  function update(dt,p){
    if(!enabled||!p||disposed)return;
    elapsed+=dt;
    if(!ctx.actors?.orbit?.reducedMotion) seconds+=Math.min(.1,dt);
    for(const ward of wards){
      const {site}=ward;
      const dist=Math.hypot(p.x-site.x,p.z-site.z);
      if(dist>radius+(active.has(ward)?34:0)){
        if(active.has(ward)){active.get(ward).dispose();active.delete(ward);}
        if(dist>radius+34)coming.delete(ward);
        continue;
      }
      if(!kit){
        if(!pending&&elapsed>=retryAt) pending=load(low).then(bundle=>{
          if(disposed) bundle.dispose();
          else kit=bundle;
        }).catch(err=>{
          retryAt=elapsed+8;
          console.warn('[All Roads] workshop assets',err.message);
        }).finally(()=>{pending=null;});
        continue;
      }
      enter(ward);
      if(!active.has(ward))continue;
      const state=ctx.net?.you?.districts?.visits?.[site.n];
      active.get(ward).stage?.(ctx.net?.you?.districts?.trial,ctx.net?.serverTime?.()??0,ctx.collision);
      const work=active.get(ward);
      // Indoor props and fine filigree sit inside the ward. Retain them a
      // little longer on departure to avoid flicker at the streaming boundary.
      work.near=ctx.quality?.name==='medium' ? dist<(work.near?56:48) : dist<84;
      work.update(seconds,state?.work??0,work.near,state);
    }
  }
  let request=0;
  return {update,async ready(x,z){
    const id=++request;
    update(0,{x,z});
    if(pending && wards.some(w=>Math.hypot(w.site.x-x,w.site.z-z)<78)){
      await pending;
      if(id===request) update(0,{x,z});
    }
    const near=[...coming].filter(([w])=>Math.hypot(w.site.x-x,w.site.z-z)<78);
    if(near.length){
      await Promise.all(near.map(([,wait])=>wait));
      if(id===request) update(0,{x,z});
    }
  },dispose(){
    disposed=true;
    for(const work of active.values())work.dispose();
    active.clear();coming.clear();kit?.dispose();kit=null;
  }};
}
