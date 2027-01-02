// The two TSL packs share a transparent renderer. Only load it for a shot.
import { Group } from 'three';
import { ownCircles } from './shot-circles.js';
import { GpuLayer } from '../../../runtime/ability-matrix/packs/sandbox/src/sandbox/shots/GpuLayer.js';
import * as first from '../../../runtime/ability-matrix/packs/sandbox/src/vendor/runtimes/vfx-shots.js';
import * as second from '../../../runtime/ability-matrix/packs/sandbox/src/vendor/runtimes/vfx-shots-2.js';

export async function createShots(ctx, sandbox, shake, flash, targetsAt) {
  const host = {
    scene:ctx.scene, canvas:ctx.renderer.domElement, renderer:{gl:ctx.renderer},
    camera:ctx.camera, environment:{equirect:ctx.sourceEnvironmentTexture}, settings:sandbox.settings, frame:sandbox.frame, shake, flash,
    get character(){return ctx.actors?.player;},
    terrain:()=>Array.from(ctx.actors?.entities?.values() ?? []).filter(a=>a.root?.visible).map(a=>a.root)
  };
  const layer = new GpuLayer(host);
  // WebGPU initialization may take seconds or fail outright. The overlay
  // should cover no pixels before its first compositable frame or after idle.
  layer.canvas.style.visibility = 'hidden';
  try { await layer.init(); } catch (error) { layer.canvas.remove(); throw error; }
  layer.floor.visible=false;
  const sessions=new Map();
  let disposed=false, kept=new Set();
  // The stage of a pack in the worn kit is built and drawn once behind the loading screen and then stays: it used to be thrown
  // away after five idle seconds, and the next cast built its trees and compiled its programs again in the middle of the fight.
  const warmed=new Map();
  async function warm(ids){
    kept=new Set(ids.map(id=>id.split('/')[0]));
    for(const full of ids){
      const [pack,id]=full.split('/'), idle=[...sessions].find(([key])=>key.startsWith(pack+':'));
      const runtime=await api.session(pack,idle?idle[1].floor:0);
      if(!runtime||disposed)continue;
      let done=warmed.get(runtime);if(!done)warmed.set(runtime,done=new Set());
      if(done.has(id)||runtime.active.length)continue;
      done.add(id);layer.canvas.style.visibility='hidden';runtime.prewarm?.(id);
      await new Promise(next=>setTimeout(next,0));   // one a turn: the page breathes in between
    }
  }
  const api = {
    warm,
    async session(pack,floor){
      // Each stage owns its particle pools and rune textures. Limit concurrent floors.
      const key=pack+':'+floor;
      if(!sessions.has(key)){
        // An idle stage of the same pack is carried to the new height, programs and all.
        const spare=[...sessions].find(([k,s])=>k.startsWith(pack+':')&&s.runtime&&!s.runtime.active.length&&s.age>1);
        if(spare){const [oldKey,s]=spare;sessions.delete(oldKey);s.floor=floor;s.stage.position.y=floor;s.stage.updateMatrixWorld(true);sessions.set(key,s);}
      }
      if(!sessions.has(key)){
        if(sessions.size>=4){
          // Keep initializing stages and the longest possible windup (.9s).
          // A fifth active stage gets the primary renderer's fallback.
          const idle = [...sessions].filter(([,s]) => s.runtime && !s.runtime.active.length && s.age > 1);
          if (!idle.length) return null;
          const [oldKey,old]=idle.sort((a,b)=>b[1].age-a[1].age)[0];
          old.runtime?.dispose();
          old.stage.removeFromParent();
          sessions.delete(oldKey);
        }
        const stage=new Group();
        stage.position.y=floor;
        layer.scene.add(stage);
        const factory=pack==='vfx-shots'?first:second;
        const record={stage,age:0,floor};
        sessions.set(key,record);
        record.ready=factory.create({...host,shotLayer:layer,shotStage:stage,dummies:targetsAt(()=>record.floor)})
          .then(runtime=>{
            if(disposed || ![...sessions.values()].includes(record)){runtime.dispose();return null;}
            const mark=ownCircles(pack,runtime.ctx.runes), cast=runtime.cast;
            runtime.cast=(id,...rest)=>{mark(id);return cast(id,...rest);};
            record.runtime=runtime;
            return runtime;
          }).catch(error=>{stage.removeFromParent();if(sessions.get(key)===record)sessions.delete(key);throw error;});
      }
      const session=sessions.get(key);
      session.age=0;
      return session.ready;
    },
    update(dt,time){
      for(const [key,s] of sessions){
        const r=s.runtime;
        if(!r||s.age>6)continue;   // kept for the next cast and asleep until it comes
        r.update(dt,dt);
        r.afterBodies(dt,time);
        s.age=r.active.length?0:s.age+dt;
        if(s.age>5&&!kept.has(key.split(':')[0])){
          r.dispose();s.stage.removeFromParent();sessions.delete(key);
          layer.markFrame();
        }
      }
      // A kept stage with nothing on it is not laid over the picture.
      if (![...sessions.values()].some(s => s.runtime && s.age < 5)) {
        layer.canvas.style.visibility = 'hidden';
        return;
      }
      try {
        layer.render();
        layer.canvas.style.visibility = 'visible';
      } catch (error) {
        layer.canvas.style.visibility = 'hidden';
        throw error;
      }
    },
    clear(){
      for(const s of sessions.values())s.runtime?.clear();
      layer.canvas.style.visibility = 'hidden';
      layer.clearCanvas();
    },
    dispose(){
      disposed=true;
      layer.canvas.remove();
      for(const s of sessions.values())s.runtime?.dispose();
      sessions.clear();
      layer.pipeline.dispose();layer.depthTarget.dispose();layer.linearTarget.dispose();layer.gl.dispose();
    }
  };
  return api;
}
