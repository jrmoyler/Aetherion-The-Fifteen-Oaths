import { canopyMaterials } from './wardCanopy.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const root=(import.meta.env?.BASE_URL??'./')+'districts/';
const finishes={
  stone:'monastery_stone_floor', wall:'castle_brick_01', wood:'medieval_wood',
  roof:'grey_roof_tiles', metal:'metal_plate', cloth:'quatrefoil_jacquard_fabric'
};
const tint=new T.Color();
const up=new T.Vector3(0,1,0);
function surface(finish,textures,detail) {
  const [map,normalMap,arm]=textures;
  const m=new T.MeshStandardMaterial({map,normalMap,aoMap:arm,roughnessMap:arm,metalnessMap:arm,
    metalness:finish==='metal'?1:0,roughness:1,normalScale:new T.Vector2(.64,.64),aoMapIntensity:.75});
  // Each batch contains many sizes. Tile in metres, including cut ends, without
  // stretching knots or stone courses across entire elevations.
  m.onBeforeCompile=shader=>{
    // Analytic occlusion under the four roof footprints and pools of warm
    // bounced light. No per-room PointLights or extra shadow passes.
    shader.vertexShader='varying vec3 vWard;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      vWard=(instanceMatrix*vec4(position,1.)).xyz;
      #include <uv_vertex>
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 span=abs(normal.y)>.6 ? size.xz : abs(normal.x)>.6 ? size.zy : size.xy;
      vec2 tile=uv*span/${finish==='cloth'?'1.3':finish==='roof'?'2.8':'3.6'}+fract(instanceMatrix[3].xz*.73);
      vMapUv=vNormalMapUv=vRoughnessMapUv=vMetalnessMapUv=vAoMapUv=tile;
    `);
    shader.fragmentShader='varying vec3 vWard;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 room=vec2(abs(vWard.x)-14.,abs(vWard.z+26.)-8.);
      float cover=(1.-smoothstep(4.22,5.08,max(abs(room.x),abs(room.y))))*(1.-smoothstep(5.5,6.8,vWard.y));
      float candle=1./(1.+dot(room,room)*.18);
      float edge=1.-smoothstep(0.,.84,vWard.y);
      diffuseColor.rgb*=1.-cover*(.5-.33*candle)-edge*.13;
      totalEmissiveRadiance+=cover*diffuseColor.rgb*vec3(.53,.295,.12)*candle;
    `);
    if(!detail)return;
    if(finish==='stone'||finish==='wall'){
      // The repeat scale of the base scan and the large secondary sample
      // deliberately differ. Use geometry coordinates to keep overlapping
      // weathering stable as the camera moves.
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 macroUv=(vWard.xz+vec2(.41,.66)*vWard.y)*.069;
        float wash=texture2D(roughnessMap,macroUv).g;
        float soot=1.-smoothstep(.12,1.7,vWard.y+.56*wash);
        float patina=smoothstep(.28,.85,wash);
        diffuseColor.rgb*=mix(vec3(.55,.58,.52),vec3(1.21,1.18,1.06),patina);
        diffuseColor.rgb*=1.-.26*soot;
        ${finish==='stone'?`
          // Water pools along the staggered gutters. Lanterns contribute
          // warm diffuse pools, without multiplying runtime light passes.
          vec2 gutter=vec2(abs(vWard.x)-4.43,mod(vWard.z+4.,8.)-4.);
          float wet=(1.-smoothstep(.1,2.6,abs(gutter.x)+wash))*(1.-smoothstep(.24,.49,vWard.y));
          float falloff=1./(1.+.65*dot(gutter,gutter));
          roughnessFactor=mix(roughnessFactor,.24,.79*wet);
          diffuseColor.rgb*=1.-.16*wet;
          totalEmissiveRadiance+=vec3(1.,.49,.16)*(.12+.58*diffuseColor.rgb)*falloff*wet;
        `:`roughnessFactor=clamp(.89*roughnessFactor+.16*wash,.28,1.);`}
      `);
    }
  };
  m.customProgramCacheKey=()=>finish+(detail?'-canopy':'');
  return m;
}

export function craftKit(model,maps={},canopy=null) {
  const geo={block:new T.BoxGeometry(),carved:new RoundedBoxGeometry(1,1,1,1,.055),
    ring:new T.TorusGeometry(1,.046,7,48),bar:new T.CylinderGeometry(1,1,1,10),
    taper:new T.CylinderGeometry(.1,1,1,16),globe:new T.SphereGeometry(1,16,10),
    dome:new T.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2)};
  model.traverse(o=>{if(o.isMesh) geo[o.name]=o.geometry;});
  canopy?.traverse(o=>{if(o.isMesh) geo[o.name]=o.geometry;});
  const mat={
    vellum:new T.MeshStandardMaterial({roughness:.62,emissive:0x452300,emissiveIntensity:.4}),
    silk:new T.MeshStandardMaterial({roughness:.65,side:T.DoubleSide,map:maps.cloth?.[0]??null}),
    brass:new T.MeshStandardMaterial({color:0xdac094,roughness:.44,metalness:.52,side:T.DoubleSide,vertexColors:true,normalMap:maps.metal?.[1]??null,normalScale:new T.Vector2(.18,.18)}),
    verdure:new T.MeshStandardMaterial({roughness:.81,side:T.DoubleSide,vertexColors:true,normalMap:maps.wood?.[1]??null,normalScale:new T.Vector2(.24,.24)}),
    enamel:new T.MeshStandardMaterial({roughness:.46,metalness:.24,side:T.DoubleSide,vertexColors:true}),
    patina:new T.MeshStandardMaterial({roughness:.39,metalness:.38}),
    pane:new T.MeshStandardMaterial({roughness:.18,transparent:true,depthWrite:false,opacity:.33,side:T.DoubleSide}),
    water:new T.MeshStandardMaterial({roughness:.19,metalness:.21,normalMap:maps.metal?.[1]??null,normalScale:new T.Vector2(.19,.19)}),
    lamp:new T.MeshBasicMaterial({toneMapped:false}),
    shade:new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.46}),
  };
  const time={value:0};
  if(canopy){
    geo.aureole=new T.PlaneGeometry(1,1);
    Object.assign(mat,canopyMaterials(maps,time));
  }
  mat.verdure.onBeforeCompile=s=>{
    s.uniforms.wardTime=time;
    s.vertexShader='uniform float wardTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(.48,.23))+position.z*.56;
      float leaf=step(color.r*.54,color.g)*min(1.,abs(position.y)*.76);
      transformed.x+=leaf*(.063*sin(phase+wardTime*1.4)+.025*sin(phase*2.1+wardTime*3.3));
    `);
  };
  if(mat.water.normalMap)mat.water.onBeforeCompile=s=>{
    s.uniforms.wardTime=time;
    s.vertexShader='uniform float wardTime;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
      vNormalMapUv=uv*size*.19+wardTime*vec2(.023,.041);
    `);
  };
  mat.vellum.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 vStain;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vStain=uv;');
    s.fragmentShader='varying vec2 vStain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=fract(vStain*vec2(6.,4.));
      float rim=pow(abs(cell.x-.5)*2.,9.)+pow(abs(cell.y-.5)*2.,9.);
      float pattern=abs(sin(18.84956*vStain.x)*sin(12.56637*vStain.y));
      totalEmissiveRadiance+=diffuseColor.rgb*(.35+pattern*.82+.25*vStain.y);
      diffuseColor.rgb*=.35;
      totalEmissiveRadiance*=1.-.29*rim;
    `);
  };
  mat.shade.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 shadeUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n shadeUV=uv*2.-1.;');
    s.fragmentShader='varying vec2 shadeUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=1.-smoothstep(.06,1.,length(shadeUV));\n#include <opaque_fragment>');
  };
  for(const key of Object.keys(finishes)) mat[key]=maps[key]?surface(key,maps[key],!!canopy):mat.patina;
  return {mat,geo,time,dispose(){
    for(const r of new Set([...Object.values(mat),...Object.values(geo),...Object.values(maps).flat()])) r.dispose();
  }};
}

export async function loadCraft(low=false){
  const loader=new T.TextureLoader();
  const model=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(root+'Craft.glb');
  // The mobile tier keeps the original clear streets, without loading or
  // uploading detail meshes. A missing optional kit never blocks a visit.
  const canopy=low?null:new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(root+'Canopy.glb');
  const maps={};
  const loaded=new Set();
  const surfaces=Object.entries(finishes).map(async ([key,name])=>{
    const channels=await Promise.allSettled(['diff','nor_gl','arm'].map(async channel=>{
      const t=await loader.loadAsync(root+'surfaces/'+name+'_'+channel+'.webp');
      loaded.add(t);
      // Retain a canvas for context restore. Downsample before the first
      // upload so the mobile tier keeps one quarter of the surface texels.
      if(low && t.image.width>512){
        const image=document.createElement('canvas');
        image.width=image.height=512;
        const ctx=image.getContext('2d');
        if(ctx){
          ctx.drawImage(t.image,0,0,512,512);
          t.image=image;
          t.needsUpdate=true;
        }
      }
      if(channel==='diff') t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.anisotropy=low?2:4;
      return t;
    }));
    if(channels.every(c=>c.status==='fulfilled'))maps[key]=channels.map(c=>c.value);
    else console.warn('[All Roads] Missing texture for',name);
  });
  const results=await Promise.allSettled([model,canopy,...surfaces]);
  if(results[0].status==='rejected'){
    loaded.forEach(t=>t.dispose());
    results[1].value?.scene.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
    throw results[0].reason;
  }
  for(const t of Object.values(maps).flat())loaded.delete(t);
  loaded.forEach(t=>t.dispose());
  return craftKit(results[0].value.scene,maps,results[1].value?.scene);
}

// A settlement holds many crafted pieces that stand there once or twice: a desk, a wheel, a pantry. Each kind would be
// a draw of its own, and one more in the shadow map. Those that never move and share a finish are set into one piece.
// Only finishes whose shader reads nothing from the instance can be: their colour goes into the vertices.
// What hangs over the lane keeps its own name and box, so that the clear passage under it can be proved.
const GATHER=new Set(['enamel','brass']), OVERHEAD=new Set(['Arcade','Pendant','Silk','SilkHem']);
// Whatever a model file packs its numbers in, as plain ones, once per shape.
const plains=new WeakMap();
function plain(a,size){
  let out=plains.get(a);
  if(!out){out=new Float32Array(a.count*size);for(let i=0;i<a.count;i++){out[i*size]=a.getX(i);out[i*size+1]=a.getY(i);if(size>2)out[i*size+2]=a.getZ(i);}plains.set(a,out);}
  return out;
}
export function gather(batches,kit,dynamic=new Set()){
  const sets=new Map(), out=[];
  for(const [key,b] of batches){
    const g=kit.geo[b.shape];
    if(!GATHER.has(b.finish)||OVERHEAD.has(b.shape)||b.items.length>8||!g?.index||!g.attributes.color||!g.attributes.uv||g.index.count*b.items.length>30000||b.items.some(i=>dynamic.has(i.matrix)))continue;
    const k=b.finish+!!b.detail;
    if(!sets.has(k))sets.set(k,[]);
    sets.get(k).push([key,b]);
  }
  for(const list of sets.values()){
    if(list.length<2)continue;
    let verts=0,corners=0;
    for(const [,b] of list){const g=kit.geo[b.shape];verts+=g.attributes.position.count*b.items.length;corners+=g.index.count*b.items.length;}
    const position=new Float32Array(verts*3),normal=new Float32Array(verts*3),color=new Float32Array(verts*3),uv=new Float32Array(verts*2),index=new Uint32Array(corners);
    const c=new T.Color(),turn=new T.Matrix3();let at=0,i=0;
    for(const [key,b] of list){
      const g=kit.geo[b.shape],{position:P,normal:N,color:C,uv:U}=g.attributes;
      const p=plain(P,3),q=plain(N,3),tone=plain(C,3),map=plain(U,2),r=turn.elements;
      for(const item of b.items){
        const m=item.matrix.elements;
        turn.getNormalMatrix(item.matrix);c.set(item.color);
        const flip=item.matrix.determinant()<0;
        for(let k=0;k<g.index.count;k+=3){
          const x=g.index.getX(k),y=g.index.getX(k+1),z=g.index.getX(k+2);
          index[i++]=at+x;index[i++]=at+(flip?z:y);index[i++]=at+(flip?y:z);
        }
        for(let k=0;k<P.count;k++,at++){
          const o=at*3,s=k*3,x=p[s],y=p[s+1],z=p[s+2],a=q[s],b=q[s+1],d=q[s+2];
          position[o]=m[0]*x+m[4]*y+m[8]*z+m[12];position[o+1]=m[1]*x+m[5]*y+m[9]*z+m[13];position[o+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
          const nx=r[0]*a+r[3]*b+r[6]*d,ny=r[1]*a+r[4]*b+r[7]*d,nz=r[2]*a+r[5]*b+r[8]*d,l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
          normal[o]=nx/l;normal[o+1]=ny/l;normal[o+2]=nz/l;
          color[o]=tone[s]*c.r;color[o+1]=tone[s+1]*c.g;color[o+2]=tone[s+2]*c.b;
          uv[at*2]=map[k*2];uv[at*2+1]=map[k*2+1];
        }
      }
      batches.delete(key);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(position,3));geometry.setAttribute('normal',new T.BufferAttribute(normal,3));
    geometry.setAttribute('color',new T.BufferAttribute(color,3));geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
    geometry.setIndex(new T.BufferAttribute(index,1));
    const [,first]=list[0];
    out.push({shape:geometry,finish:first.finish,detail:first.detail,items:[{color:0xffffff,matrix:new T.Matrix4()}]});
  }
  return out;
}

// Build once per visit. Instance writes are grouped by surface and mesh,
// including separate near-only batches for cutlery, stacked goods and moulding.
export function masonry(kit,ward,collision) {
  const group=new T.Group(), pose=new T.Object3D(), batches=new Map(), solids=[], moving=[], close=[];
  const {site,yaw}=ward;
  group.name='Ward '+site.id+' · '+site.name;
  group.position.set(ward.origin.x,site.y,ward.origin.z);
  group.rotation.y=yaw;
  const frame=new T.Matrix4();
  let angle=0;
  function bay(x,z,a=0) {frame.makeRotationY(a).setPosition(x,0,z);angle=a;}
  function part(shape,finish,color,x,y,z,w=1,h=w,d=w,spin=0,tilt=0,roll=0,detail=false){
    const key=shape+finish+detail;
    if(!batches.has(key)) batches.set(key,{shape,finish,detail,items:[]});
    pose.position.set(x,y,z);
    pose.rotation.set(tilt,spin,roll,'YXZ');
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    const matrix=pose.matrix.clone().premultiply(frame);
    batches.get(key).items.push({color,matrix});
    return matrix;
  }
  function box(f,c,x,y,z,w,h,d,...rot){return part('block',f,c,x,y,z,w,h,d,...rot);}
  function craft(name,x,y,z,scale=1,spin=0,c=0xffffff,detail=false){const finish=['Maple','Orchard','Ivy','Wildflowers'].includes(name)?'verdure':
      ['Filigree','Lattice','Pillar','Voussoirs'].includes(name)?'brass':'enamel';
    return part(name,finish,c,x,y,z,scale,scale,scale,spin,0,0,detail);}
  function solid(x,z,w,d,h=4,a=0,floor=false){
    if(!collision) return;
    const p=new T.Vector3(x,0,z).applyMatrix4(frame);
    const q=ward.world(p.x,-p.z);
    solids.push(collision.addBox(q.x,q.z,w*.5,d*.5,-yaw-angle-a,site.y-1,site.y+h,{walkable:floor,tag:'ward-'+site.id}));
  }
  function line(a,b,r,c,f='patina'){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A);
    const m=part('bar',f,c,0,0,0);
    m.compose(A.lerp(B,.5),new T.Quaternion().setFromUnitVectors(up,v.clone().normalize()),new T.Vector3(r,v.length(),r)).premultiply(frame);
    return m;
  }
  function shade(x,z,w,d,y=.127){box('shade',0x170e09,x,y,z,w,.002,d);}
  function move(m,fn){
    const initial=m.clone();
    moving.push((t,progress)=>{m.copy(initial);fn(m,t,progress);});
  }
  const anim=new Set(),owned=[];
  function finish(){
    for(const {shape,finish,items,detail} of [...gather(batches,kit,dynamic),...batches.values()]){
      const mesh=new T.InstancedMesh(shape.isBufferGeometry?shape:kit.geo[shape],kit.mat[finish],items.length);
      if(shape.isBufferGeometry)owned.push(shape);
      mesh.name=(shape.isBufferGeometry?'gathered':shape)+' · '+finish;
      mesh.castShadow=!detail && !['shade','pane','lamp','water','halo','damask','hem'].includes(finish);
      mesh.receiveShadow=finish!=='shade' && finish!=='halo';
      items.forEach(({matrix,color},i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,tint.set(color));
        if(dynamic.has(matrix)){
          anim.add(mesh);
          moving.push(()=>mesh.setMatrixAt(i,matrix));
        }
      });
      if(anim.has(mesh)){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);}
      if(detail) close.push(mesh);
      group.add(mesh);
    }
  }
  function painting(x,y,z,spin){
    // The archive displays the corresponding 10:3 road illustration.
    if(typeof document==='undefined')return;
    const map=new T.TextureLoader().load((import.meta.env?.BASE_URL??'./')+'ui/roads/'+site.id+'.webp');
    map.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshStandardMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.37,roughness:.86});
    const geometry=new T.PlaneGeometry(6,1.8);
    const panel=new T.Mesh(geometry,material);
    panel.name='Archive · '+site.id;
    panel.position.set(x,y,z).applyMatrix4(frame);
    panel.rotation.y=spin+angle;
    group.add(panel);
    owned.push(material,geometry,map);
  }
  const dynamic=new Set();
  return {group,bay,painting,box,craft,part,line,solid,shade,finish,move(m,f){dynamic.add(m);move(m,f);},
    update(t,progress,near){
      kit.time.value=t;
      for(const mesh of close) mesh.visible=near;
      for(const fn of moving) fn(t,progress);
      for(const mesh of anim) mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      group.removeFromParent();
      for(const mesh of group.children) mesh.dispose?.();
      owned.forEach(r=>r.dispose());
      solids.forEach(s=>collision.remove(s));
    }};
}
