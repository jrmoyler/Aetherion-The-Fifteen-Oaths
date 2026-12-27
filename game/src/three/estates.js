import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ESTATES } from '@shared/estates.js';
import { installEstateSolids } from './estateLayout.js';
import { mapleBlade, mapBlades } from './mapleCanopy.js';
import { rainMirror, mapleFall } from './estateWeather.js';

const base = (import.meta.env?.BASE_URL ?? "./")+'assets/estates/';
const leaves = /^(moss|fern|jade|reed|wine|ember|copper)$/;
const metric = /^(cedar|timber|lacquer|path|bank)$/;
const stain = /^(cedar|lacquer)$/;
async function model(name) {
  const response=await fetch(base+name+'.bin');
  if (!response.ok) throw Error('District unavailable '+response.status);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(stream).arrayBuffer();
  return (await new GLTFLoader().parseAsync(data,base)).scene;
}

async function maps(name, textureLoader, ultra) {
  const assets=await Promise.allSettled(['base','normal','arm','height'].map(async key=>{
    const compact=()=>textureLoader.loadAsync(base+name+'-'+key+'.webp');
    const map=await (ultra && key==='base' ?
      textureLoader.loadAsync(base+'ultra/'+name+'.webp').catch(compact) : compact());
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=4;
    map.flipY=false;
    if(key==='base') map.colorSpace=T.SRGBColorSpace;
    return map;
  }));
  return assets.map(result=>result.value);
}

// Per-instance variation is measured in local metres, independent of UV seams.
function finish(m, textures, state) {
  const key=m.name, plant=leaves.test(key), road=key==='path';
  if (plant || key==='tile' || key==='cell') m.side=T.DoubleSide;
  if (textures) {
    const [color, normal, arm]=textures;
    if (color) {
      m.map=color;
      if (!stain.test(key)) m.color.setScalar(key==="path" ? .81 : .66);
    }
    if (stain.test(key)) m.color.multiplyScalar(key==='lacquer'?2.45:1.65);
    if (normal) { m.normalMap=normal; m.normalScale.setScalar(.78); }
    if (arm) { m.aoMap=m.roughnessMap=arm; m.roughness=.95; }
  }
  m.customProgramCacheKey=()=> 'estate-'+key;
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,state);
    const common='varying vec3 estateP; uniform float clock, wet; uniform vec2 breeze;\n';
    shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 localP=vec4(position,1.);
      #ifdef USE_INSTANCING
        localP=instanceMatrix*localP;
      #endif
      estateP=localP.xyz;
      ${plant?`float flex=clamp(position.y*.16,0.,1.);
        transformed.xz+=breeze*flex*(.021*sin(clock*1.8+localP.x*.74+localP.z)+.009*sin(clock*3.14+position.x*6.));`:''}
    `);
    // Modulate emission itself. Changing albedo alone leaves flat orange
    // lamps and perfectly white blinds as soon as bloom is enabled.
    if (key==='paper' || key==='sunblind') {
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float yPaper=estateP.y;
        float fadePaper=1.-smoothstep(.015,.065,fwidth(yPaper));
        ${key==='paper' ? `
          float dy=yPaper-(yPaper>3.?3.96:2.13);
          float rib=smoothstep(.24,.47,abs(fract(dy*9.146+.5)-.5));
          totalEmissiveRadiance*=mix(.72,1.-.68*rib,fadePaper)
            *(1.-.82*smoothstep(.07,.325,abs(dy))); ` : `
          totalEmissiveRadiance*=.44+.17*fadePaper*sin(yPaper*53.); `}
      `);
    }
    shader.fragmentShader=common+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 pEstate=estateP;
      float marks=sin(pEstate.x*4.7+sin(pEstate.z*3.3))*sin(pEstate.z*7.2+pEstate.y);
      float patina=.5+.5*marks;
      ${plant ? 'diffuseColor.rgb*=.84+.35*patina;' : `
        float dirt=(1.-smoothstep(.1,1.18,pEstate.y))*(.22+.26*patina);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.44,.23),dirt);
        roughnessFactor=clamp(roughnessFactor+.068*marks-wet*${road?'.36':'.13'},.12,.99);
        diffuseColor.rgb*=1.-wet*.21;
        ${key==='glass'||key==='shade' ? `
          // Light falls off behind the deep eaves of each planted terrace.
          float reveal=mod(pEstate.y-.65,3.2);
          diffuseColor.rgb*=.32+.67*smoothstep(.78,1.14,reveal)*(1.-smoothstep(1.81,3.13,reveal));
          roughnessFactor*=.72+.25*patina;
        ` : ''}
        ${key==='porcelain' ? `
          vec3 runoff=abs(normalize(cross(dFdx(estateP),dFdy(estateP))));
          float wash=smoothstep(.25,.94,marks)*(1.-runoff.y*runoff.y);
          diffuseColor.rgb*=mix(vec3(.91,.89,.84),vec3(.66,.68,.59),wash);
        ` : ''}
        ${textures ? `#ifdef USE_AOMAP
          float worn=smoothstep(.75,.99,texture2D(aoMap,vAoMapUv).r)*patina;
          diffuseColor.rgb*=.88+.23*worn;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.044,.085,.02),dirt*(1.-worn)*.62);
        #endif`:''}
      `}
    `);
  };
}

// The exporter writes one indexed quad per leaf. Draw a subset distributed
// over every branch, without reallocating buffers as the viewer moves.
export function leafLod(geometry, compact) {
  const source=geometry.index?.array;
  if (!source || source.length%6) return null;
  const order=new source.constructor(source.length);
  let offset=0;
  for (const start of [0,2,1,3]) {
    for (let i=start*6;i<source.length;i+=24) {
      order.set(source.subarray(i,i+6),offset);
      offset+=6;
    }
  }
  geometry.setIndex(new T.BufferAttribute(order,1));
  const count=source.length/6;
  return distance=>{
    const fraction=distance>145 ? .25 : compact || distance>83 ? .5 : 1;
    geometry.setDrawRange(0,Math.ceil(count*fraction)*6);
  };
}

export async function assembleEstate(site, ctx, state) {
  const root=await model(site.id);
  const cheap=['low','medium'].includes(ctx.quality.name);
  const loader=new T.TextureLoader();
  const textures={};
  for(const tag of site.id==='maple'?['path','bank','timber']:['path','bank']) {
    textures[tag]=await maps(tag,loader,ctx.quality.name==='ultra' && !ctx.quality.handheld);
  }
  const group=new T.Group(), batches=new Map(), materials=new Set(), anchors=[];
  group.name=site.label;
  group.position.set(site.x,site.y,site.z);
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh) return;
    const m=o.material;
    if(!materials.has(m)) {
      materials.add(m);
      finish(m,metric.test(m.name)?textures[stain.test(m.name)?'timber':m.name]:null,state);
    }
    if(m.name==='paper'){
      const positions=o.name.startsWith('Gate')?[[1.85,3.9,.32],[-1.85,3.9,.32]]:[[-2.6,2.1,4.57]];
      for(const p of positions) anchors.push(new T.Vector3(...p).applyMatrix4(o.matrixWorld));
    }
    if (!batches.has(o.geometry)) batches.set(o.geometry,[]);
    batches.get(o.geometry).push(o);
  });
  const detail=[];
  let blade;
  for (const [geometry, parts] of batches) {
    const {material, name}=parts[0];
    let surface=geometry;
    if (/^(ember|wine|copper)$/.test(material.name) && mapBlades(geometry)) {
      material.map = blade ??= mapleBlade();
      material.alphaTest = .28;
    }
    if (leaves.test(material.name) && /^(Canopy|Understory)/.test(name)) {
      const adjust=leafLod(geometry,ctx.quality.name==='low');
      if (adjust) { adjust(0); detail.push(adjust); }
    }
    if (name.startsWith('Walk-path') && !cheap && textures.path[3]) {
      // Tessellate only the path. The collision plane sits at mean height.
      surface=new T.PlaneGeometry(5.93,60,76,674).rotateX(-Math.PI/2).translate(0,.064,0);
      const {uv,position}=surface.attributes;
      for(let i=0;i<uv.count;i++) uv.setXY(i,position.getX(i)/4.2+.5,position.getZ(i)/4.2+.5);
      material.displacementMap=textures.path[3];
      material.displacementScale=.026;
      material.displacementBias=-.013;
    }
    const mesh=new T.InstancedMesh(surface,material,parts.length);
    mesh.name=name;
    parts.forEach((part,i)=>mesh.setMatrixAt(i,part.matrixWorld));
    mesh.castShadow=!cheap && !name.startsWith('Understory');
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  const lights=[];
  if(anchors.length) for(let i=0;i<(cheap?2:4);i++){
    const light=new T.PointLight(0xff9d42,16,6.8,2);
    lights.push(light);group.add(light);
  }
  const fall=site.id==='maple'?mapleFall(cheap?54:160):null;
  if(fall) group.add(fall.mesh);
  const mirror=!cheap && ctx.postprocessing?.enabled && textures.path[3] ?
    rainMirror(ctx.camera,textures.path[3],state) : null;
  if (mirror) group.add(mirror);
  const local=new T.Vector3();
  const off=ctx.bus?.on?.('render:lost',()=>mirror?.getRenderTarget().dispose());
  return {
    group,
    update(p, reduced) {
      local.copy(p).sub(group.position);
      const distance=local.length();
      for (const adjust of detail) adjust(distance);
      if(mirror) mirror.visible=!!ctx.postprocessing?.enabled && state.wet.value>.1 && Math.abs(local.z)<42 && Math.abs(local.x)<22;
      if(fall) {
        fall.mesh.visible=!reduced && distance<80;
        if(fall.mesh.visible) fall.update(state.clock.value,state.breeze.value);
      }
      anchors.sort((a,b)=>a.distanceToSquared(local)-b.distanceToSquared(local));
      for (const [i,l] of lights.entries()){
        l.position.copy(anchors[i]);
        l.intensity=17*(1-T.MathUtils.smoothstep(l.position.distanceTo(local),6,12));
      }
    },
    dispose(){
      blade?.dispose();
      off?.();
      group.removeFromParent();
      for(const mesh of group.children) if (mesh.isInstancedMesh) {
        mesh.dispose();
        if (!batches.has(mesh.geometry) && mesh!==fall?.mesh) mesh.geometry.dispose();
      }
      for(const g of batches.keys()) g.dispose();
      for(const m of materials) m.dispose();
      for(const map of Object.values(textures).flat()) map?.dispose();
      if (fall) { fall.mesh.geometry.dispose(); fall.mesh.material.dispose(); }
      if (mirror) { mirror.geometry.dispose(); mirror.dispose(); }
    }
  };
}

export function streamEstates(ctx) {
  const state={clock:{value:0},rain:{value:0},wet:{value:0},breeze:{value:new T.Vector2()}};
  const off=ctx.bus?.on?.('world:weather',({kind,intensity})=>{
    state.rain.value=['rain','storm'].includes(kind)?intensity:0;
  });
  const entries=ESTATES.map(site=>({site,retry:0}));
  let disposed=false, elapsed=0;
  function retire(entry) {
    entry.value?.dispose();
    entry.remove?.(); entry.remove=null;
    entry.value=entry.pending=null;
  }
  return {
    wetness:state.wet,
    async ready(x,z) {
      // Publish nearby solids before releasing input after a resume or teleport.
      const nearby=entries.find(({site})=>Math.hypot(x-site.x,z-site.z)<65);
      if (!nearby) return;
      this.update(0,new T.Vector3(x,nearby.site.y,z));
      await nearby.pending;
    },
    update(dt,p) {
      if (!p || disposed || typeof document === "undefined") return;
      elapsed+=dt;
      const reduced=ctx.actors?.orbit?.reducedMotion;
      const wind=ctx.world?.wind;
      state.breeze.value.set(reduced?0:wind?.x||0,reduced?0:wind?.z||0);
      if(!reduced) state.clock.value+=dt;
      const target=Math.min(1,state.rain.value*2.1);
      state.wet.value=T.MathUtils.damp(state.wet.value,target,target>state.wet.value ? .85 : .047,dt);
      const mist=ctx.postprocessing?.mist;
      if (mist) mist.enabled=false;
      for(const entry of entries){
        const {site}=entry, distance=Math.hypot(p.x-site.x,p.z-site.z);
        entry.near=distance<=490;
        if (!entry.near) { if(entry.value) retire(entry); continue; }
        if(entry.value) {
          if (mist && distance<74) {
            const u=mist.uniforms;
            u.baseHeight.value=site.y;
            u.seconds.value=state.clock.value;
            u.humidity.value=(1-T.MathUtils.smoothstep(distance,29,74))*
              ((site.id==="maple" ? .007 : .001)+.012*state.rain.value);
            mist.enabled=true;
          }
          entry.value.group.visible=distance<405;
          if(distance<405) entry.value.update(p,reduced);
        } else if(!entry.pending && elapsed>=entry.retry) {
          entry.pending=assembleEstate(site,ctx,state).then(async value=>{
            await ctx.render?.warm?.(value.group);
            if(disposed || !entry.near) {value.dispose();return;}
            entry.remove=ctx.collision && installEstateSolids(ctx.collision,site);
            entry.value=value;
            ctx.scene.add(value.group);
          }).catch(e=>{
            console.warn('[estate]',e.message);
            entry.retry=elapsed+12;
          }).finally(()=>entry.pending=null);
        }
      }
    },
    dispose(){ disposed=true; off?.(); entries.forEach(retire); },
  };
}
export { ESTATES };
