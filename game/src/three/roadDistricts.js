import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DISTRICTS } from '../../../shared/districts.js';
import { roadYaw } from '../../../shared/road-approaches.js';
import { heightAt } from '../../../shared/terrain.js';
import { roadFlights } from './roadFlights.js';

const url = (import.meta.env?.BASE_URL ?? './') + 'districts/';
const load = async site => (await new GLTFLoader().loadAsync(url+site.id+'.glb')).scene;

// Slice foundations into half-metre cells at walking height. The collision
// world measures positive rotation towards +Z, opposite to Three's Y axis.
// The public aisle stays open even where an arch spans it overhead.
export function installRoadSolids(collision,site,root) {
  const yaw=roadYaw(site), c=Math.cos(yaw), s=Math.sin(yaw);
  const cells=new Map(), solids=[], ground=heightAt(site.x,site.z);
  const a=new Vector3(),b=new Vector3(),d=new Vector3();
  root.getObjectByName('Trailhead_'+site.id)?.traverse(mesh=>{
    if (!mesh.isMesh) return;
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

function release(root) {
  root.removeFromParent();
  const resources=new Set();
  root.traverse(node=>{
    if(!node.isMesh) return;
    resources.add(node.geometry);resources.add(node.material);
  });
  resources.forEach(resource=>resource.dispose());
}

export function streamRoads(ctx,loader=load) {
  const flights=roadFlights(ctx);
  const entries=DISTRICTS.map(site=>({site,retry:0,near:false}));
  const range=ctx.quality?.name==='low'?170:270;
  let elapsed=0,disposed=false;

  function retire(e) {
    e.near=false;
    e.clear?.();e.clear=null;
    if(e.root) release(e.root);
    e.root=null;e.festival=null;
  }
  function decorate(e) {
    const visit=ctx.net?.you?.districts?.visits?.[e.site.n];
    if(e.festival) e.festival.visible=!!visit?.returned;
  }
  function approach(e) {
    e.near=true;
    if(e.root) { decorate(e);return; }
    if(e.pending || elapsed<e.retry) return;
    const site=e.site;
    e.pending=loader(site).then(root=>{
      if(disposed || !e.near) { release(root);return; }
      e.root=root;
      root.name='District '+site.id+' · '+site.name;
      root.position.set(site.x,heightAt(site.x,site.z),site.z);
      root.rotation.y=roadYaw(site);
      root.traverse(mesh=>{
        if(mesh.isMesh) { mesh.receiveShadow=true;mesh.castShadow=ctx.quality?.name!=='low'; }
      });
      e.festival=root.getObjectByName('Festival');
      decorate(e);
      if(ctx.collision) e.clear=installRoadSolids(ctx.collision,site,root);
      ctx.scene.add(root);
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
