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
  let disposed=false;
  return {
    async session(pack,floor){
      // Each stage owns its particle pools and rune textures. Limit concurrent floors.
      const key=pack+':'+floor;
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
        const record={stage,age:0};
        sessions.set(key,record);
        record.ready=factory.create({...host,shotLayer:layer,shotStage:stage,dummies:targetsAt(floor)})
          .then(runtime=>{
            if(disposed || sessions.get(key)!==record){runtime.dispose();return null;}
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
        if(!r)continue;
        r.update(dt,dt);
        r.afterBodies(dt,time);
        s.age=r.active.length?0:s.age+dt;
        if(s.age>5){
          r.dispose();s.stage.removeFromParent();sessions.delete(key);
          layer.markFrame();
        }
      }
      if (![...sessions.values()].some(s => s.runtime)) {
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
}
