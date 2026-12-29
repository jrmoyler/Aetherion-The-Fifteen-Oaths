import { Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DISTRICTS } from '../../../shared/districts.js';
import { roadYaw } from '../../../shared/road-approaches.js';
import { heightAt } from '../../../shared/terrain.js';
import { roadFlights } from './roadFlights.js';
import { finishDistrict } from './districtFinish.js';

const url = (import.meta.env?.BASE_URL ?? './') + 'districts/';
const load = async site => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url+site.id+'.glb')).scene;

// Slice foundations into half-metre cells at walking height. The collision
// world measures positive rotation towards +Z, opposite to Three's Y axis.
// The public aisle stays open even where an arch spans it overhead.
export function installRoadSolids(collision,site,root) {
  const yaw=roadYaw(site), c=Math.cos(yaw), s=Math.sin(yaw);
  const cells=new Map(), solids=[], ground=heightAt(site.x,site.z);
  const a=new Vector3(),b=new Vector3(),d=new Vector3();
  root.getObjectByName('Trailhead_'+site.id)?.traverse(mesh=>{
    if (!mesh.isMesh || mesh.material.name==='leaves') return;   // foliage gives way
    const {attributes:{position},index}=mesh.geometry;
    for(let i=0;i<index.count;i+=3) {
      a.fromBufferAttribute(position,index.getX(i));
      b.fromBufferAttribute(position,index.getX(i+1));
      d.fromBufferAttribute(position,index.getX(i+2));
      const bottom=Math.min(a.y,b.y,d.y), top=Math.max(a.y,b.y,d.y);
      if (bottom>5 || top< -3) continue;
      const x0=Math.floor(Math.min(a.x,b.x,d.x)*2),x1=Math.floor(Math.max(a.x,b.x,d.x)*2);
      const z0=Math.floor(Math.min(a.z,b.z,d.z)*2),z1=Math.floor(Math.max(a.z,b.z,d.z)*2);
      for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++){
        const u=(i+.5)/2,v=(j+.5)/2;
        if (Math.abs(u)<1.5) continue;
        const k=i*128+j;
        let tile=cells.get(k);
        if(!tile) {
          const x=site.x+u*c+v*s, z=site.z-u*s+v*c;
          tile={x,z,y:heightAt(x,z)-ground,top:-Infinity};
          cells.set(k,tile);
        }
        if (bottom<tile.y+2.1 && top>tile.y+.19) tile.top=Math.max(tile.top,top);
      }
    }
  });
  for(const {x,z,top} of cells.values()) if(Number.isFinite(top)) {
    solids.push(collision.addBox(x,z,.25,.25,-yaw,ground-4,ground+top,{tag:'district-'+site.id}));
  }
  return () => solids.splice(0).forEach(shape=>collision.remove(shape));
}

// The Blender meshes share site coordinates. Put each moving assembly on
// its actual bearing, leaving approaches, supports and collision stationary.
const mechanisms = {
  6: ['Armillary', [0,7.15,-2], (p,t)=>{ p.rotation.y=t*.16; }],
  8: ['Pendulum', [0,13.84,-1], (p,t)=>{ p.rotation.z=.23*Math.sin(t*Math.sqrt(9.81/8.84)); }],
  9: ['Spindle', [0,10.6,0], (p,t)=>{ p.rotation.y=t*.39; p.position.y=10.6+.14*Math.sin(t*1.34); }],
  17: ['Shell', [0,9.7,-1], (p,t)=>{ p.rotation.z=.042*Math.sin(t*.7); }],
  19: ['Sundial', [0,6.5,-3.72], (p,t)=>{ p.rotation.z=-t*.092; }],
  21: ['SkyRays', [0,9,0], (p,t)=>{ p.position.y=9+.36*Math.sin(t*.61); p.rotation.z=.08*Math.cos(t*.61); }],
  26: ['PaperSun', [0,11.88,0], (p,t)=>{ p.rotation.y=.24*Math.sin(t*.48); p.rotation.z=.043*Math.sin(t*1.15); }],
};

function rig(root,n) {
  const lights=new Set();
  root.traverse(node=>{
    if(node.material?.name==='Candlelight') lights.add(node.material);
  });
  const [name,origin,pose]=mechanisms[n]??[];
  const moving=name && root.getObjectByName(name);
  const pivot=new Group();
  if(moving) {
    pivot.position.fromArray(origin);
    moving.position.sub(pivot.position);
    pivot.add(moving);
    root.add(pivot);
  }
  let last;
  return (seconds, choice)=>{
    if(moving) pose(pivot,seconds);
    if(choice!==last) {
      // A local promise keeps the lamps warm. A road pact adopts the blue
      // signal used by the travelling company at the other end of a route.
      for(const light of lights) light.emissive.set(choice==='share'?0x58bfc7:0xfaa559);
      last=choice;
    }
    for(const light of lights) light.emissiveIntensity=(choice?1.16:.84)+.07*Math.sin(2.7*seconds+n);
  };
}

function release(root) {
  root.removeFromParent();
  const resources=new Set();
  root.traverse(node=>{
    if(!node.isMesh) return;
    resources.add(node.geometry);resources.add(node.material);
    if(node.material.name.startsWith('Sculpt')) for(const map of ['map','normalMap','roughnessMap']) if(node.material[map]) resources.add(node.material[map]);
  });
  resources.forEach(resource=>resource.dispose());
}

export function streamRoads(ctx,loader=load,lean=null) {
  const flights=roadFlights(ctx);
  const entries=DISTRICTS.map(site=>({site,retry:0,near:false}));
  const range=ctx.quality?.name==='low'?170:270;
  let elapsed=0,seconds=0,disposed=false;

  function retire(e) {
    e.near=false;
    e.clear?.();e.clear=null;
    e.poles?.forEach(pole=>ctx.collision.remove(pole));
    e.poles=null;
    if(e.root) release(e.root);
    e.root=null;e.festival=null;e.animate=null;
  }
  function decorate(e) {
    const visit=ctx.net?.you?.districts?.visits?.[e.site.n];
    if(e.festival) e.festival.visible=!!visit?.returned;
    if(ctx.collision && visit?.returned && !e.poles) {
      // Festival standards appear only on a confirmed return. The smaller
      // Aurora Fleet kiosk uses a different span, as in the Blender export.
      const small=e.site.n===13;
      e.poles=[-1,1].map(side=>{
        const position=e.root.localToWorld(new Vector3(side*(small?2.6:3.54),0,small?2.97:5.94));
        return ctx.collision.addCircle(position.x,position.z,.15,position.y-3,position.y+5.08,{tag:'festival-'+e.site.id});
      });
    }
    e.animate(seconds,visit?.choice);
  }
  function approach(e) {
    e.near=true;
    if(e.root) { decorate(e);return; }
    if(e.pending || elapsed<e.retry) return;
    const site=e.site;
    e.pending=loader(site).then(async root=>{
      if(typeof document!=='undefined') await finishDistrict(root,{low:ctx.quality?.name==='low'});
      await ctx.render?.warm?.(root);
      if(disposed || !e.near) { release(root);return; }
      e.root=root;
      root.name='District '+site.id+' · '+site.name;
      root.position.set(site.x,heightAt(site.x,site.z),site.z);
      root.rotation.y=roadYaw(site);
      root.traverse(mesh=>{
        if(mesh.isMesh) { mesh.receiveShadow=true;mesh.castShadow=ctx.quality?.name!=='low'; }
      });
      e.festival=root.getObjectByName('Festival');
      e.animate=rig(root,site.n);
      decorate(e);
      if(ctx.collision) e.clear=installRoadSolids(ctx.collision,site,root);
      ctx.scene.add(root);
      if(lean) {
        // The moving assembly and the festival's dressing stay as made: levels are dealt by where a part stands.
        const still=[];root.updateMatrixWorld(true);
        root.traverse(mesh=>{if(mesh.isMesh && !Object.values(mechanisms).some(([name])=>name===mesh.name||name===mesh.parent?.name)) still.push(mesh);});
        const leave=lean.add(still),solids=e.clear;e.clear=()=>{leave();solids?.();};
      }
    }).catch(error=>{
      retire(e);e.retry=elapsed+12;
      console.warn('[All Roads]',site.name,error.message);
    }).finally(()=>{e.pending=null;});
  }
  return {
    ready(x,z) {
      if(disposed || (loader===load && typeof document==='undefined')) return;
      const entry=entries.find(({site})=>Math.hypot(site.x-x,site.z-z)<45);
      if(entry) {approach(entry);return entry.pending;}
    },
    update(dt,p) {
      if(disposed || !p || (loader===load && typeof document==='undefined')) return;
      elapsed+=dt;
      if(!ctx.actors?.orbit?.reducedMotion) seconds+=Math.min(dt,.1);
      flights.update(dt,p);
      for (const e of entries) {
        const dx=p.x-e.site.x,dz=p.z-e.site.z,r=range+(e.near?42:0);
        if(dx*dx+dz*dz<r*r) approach(e);
        else if(e.near) retire(e);
      }
    },
    dispose(){
      if(disposed) return;
      disposed=true;
      entries.forEach(retire);
      flights.dispose();
    },
  };
}
