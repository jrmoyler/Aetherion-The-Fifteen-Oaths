import { canopyMaterials } from './wardCanopy.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { finishDistrict } from './districtFinish.js';
import { grained } from './stuff.js';
import { weathered } from './weathering.js';

const root=(import.meta.env?.BASE_URL??'./')+'districts/';
const finishes={
  stone:'monastery_stone_floor', wall:'castle_brick_01', wood:'medieval_wood',
  roof:'grey_roof_tiles', metal:'metal_plate', cloth:'quatrefoil_jacquard_fabric'
};
const tint=new T.Color();
const up=new T.Vector3(0,1,0);

// Blocks, posts and drums are one unit shape each, stretched to every size a street needs. Their edges are eased by the
// same few centimetres whatever the size: `aEase` says which way a point draws in from the sharp corner, and the shader
// moves it there. A flat face keeps its own normal to the edge, so the light rolls over the chamfer between two faces.
function easedBlock(){
  const position=[],normal=[],uv=[],ease=[],index=[],at=new Map();
  for(let axis=0;axis<3;axis++)for(const s of [-1,1])for(const a of [-1,1])for(const b of [-1,1]){
    const p=[0,0,0],n=[0,0,0],e=[0,0,0],u=(axis+1)%3,v=(axis+2)%3;
    p[axis]=s;p[u]=a;p[v]=b;n[axis]=s;e[u]=-a;e[v]=-b;
    at.set([axis,...p].join(),position.length/3);
    position.push(...p.map(k=>k/2));normal.push(...n);ease.push(...e);
    // Read the same way round as a plain box: across, then up.
    const [x,y]=axis===0?[-p[2]*s,p[1]]:axis===1?[p[0],-p[2]*s]:[p[0]*s,p[1]];
    uv.push(x/2+.5,y/2+.5);
  }
  const P=(axis,...p)=>at.get([axis,...p].join());
  const face=(...q)=>{ // wound outward from the middle of the block
    const [a,b,c]=q.map(i=>new T.Vector3().fromArray(position,i*3).addScaledVector(new T.Vector3().fromArray(ease,i*3),.1));
    const out=b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).add(c))>0;
    for(let i=1;i<q.length-1;i++)index.push(...(out?[q[0],q[i],q[i+1]]:[q[0],q[i+1],q[i]]));
  };
  const put=(i,j,k,x,y,z)=>{const p=[0,0,0];p[i]=x;p[j]=y;p[k]=z;return p;};
  for(let i=0;i<3;i++){
    const j=(i+1)%3,k=(i+2)%3;
    for(const s of [-1,1]){
      face(...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>P(i,...put(i,j,k,s,a,b))));
      for(const t of [-1,1]){const [m,n]=[-1,1].map(x=>put(i,j,k,s,t,x));face(P(i,...m),P(i,...n),P(j,...n),P(j,...m));}
    }
  }
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])face(P(0,x,y,z),P(1,x,y,z),P(2,x,y,z));
  return shaped(position,normal,uv,ease,index);
}
function shaped(position,normal,uv,ease,index){
  const g=new T.BufferGeometry();
  for(const [name,list,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['aEase',ease,3]])g.setAttribute(name,new T.Float32BufferAttribute(list,size));
  g.setIndex(index);
  return g;
}
function easedDrum(sides){
  const position=[],normal=[],uv=[],ease=[],index=[];
  for(const y of [-1,1])for(const cap of [0,1])for(let i=0;i<=sides;i++){
    const a=i/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    position.push(c,y/2,s);normal.push(...(cap?[0,y,0]:[c,0,s]));ease.push(...(cap?[-c,0,-s]:[0,-y,0]));
    uv.push(...(cap?[c,s]:[a,y/2+.5]));   // times the radius: metres
  }
  const row=sides+1,quad=(a,b)=>{for(let i=0;i<sides;i++)index.push(a+i,b+i,a+i+1,a+i+1,b+i,b+i+1);};
  quad(row,0);quad(0,row*2);quad(row*2,row*3);          // chamfer, wall, chamfer
  for(const [start,flip] of [[row,1],[row*3,0]])for(let i=1;i<sides-1;i++)index.push(start,start+i+flip,start+i+1-flip);
  // From the foot: the lower cap looks down, the upper one up.
  for(let i=index.length-(sides-2)*3;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]];
  for(let i=index.length-(sides-2)*6;i<index.length-(sides-2)*3;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]];
  return shaped(position,normal,uv,ease,index);
}
function eased(m){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey.call(m);
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer);
    shader.vertexShader='attribute vec3 aEase;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 full=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        transformed+=aEase*min(.035,.16*min(full.x,min(full.y,full.z)))/full;
      #endif`);
  };
  m.customProgramCacheKey=()=>'eased-'+key;
  return m;
}
// Grain in metres on every size of one shape, and never the same patch twice.
const everySize=shader=>{shader.vertexShader=shader.vertexShader.replace('vPropP = position;',`
  #ifdef USE_INSTANCING
    vPropP=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))+fract(instanceMatrix[3].xyz*.37)*7.;
  #else
    vPropP=position;
  #endif`);};
const worked=(m,grain,key)=>weathered(grained(m,{grain,key:'-ward'+key,also:everySize}));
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
  return weathered(m);
}

// Large hoops, drums and globes get more sides than the hundreds of small ones.
const GRAND={ring:['hoop',1.6],bar:['drum',.34],globe:['orb',.6]};
export function craftKit(model,maps={},canopy=null,low=false) {
  const fine=low?.6:1,n=v=>Math.round(v*fine);
  const block=easedBlock();
  // Masonry and tiles are laid in metres: a round thing is 2 pi radii about, and a dome's side is a quarter of that.
  const laid=(g,v=1)=>{const {uv}=g.attributes;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.PI*2,uv.getY(i)*v);return g;};
  const geo={block,
    ring:new T.TorusGeometry(1,.046,n(10),n(56)),hoop:new T.TorusGeometry(1,.046,n(14),n(144)),
    rib:new T.TorusGeometry(1,.046,n(12),n(64),Math.PI),
    bar:easedDrum(n(14)),drum:easedDrum(n(56)),
    taper:laid(new T.CylinderGeometry(.1,1,1,n(40),3)),globe:laid(new T.SphereGeometry(1,n(22),n(14)),Math.PI),orb:laid(new T.SphereGeometry(1,n(64),n(40)),Math.PI),
    dome:laid(new T.SphereGeometry(1,n(64),n(24),0,Math.PI*2,0,Math.PI/2),Math.PI/2)};
  // A crafted piece is a mesh for each stuff it is made of: `pieces` says which, and in what finish each is drawn.
  const pieces={},made={};
  finishDistrict(model,{low});
  model.traverse(o=>{
    if(!o.isMesh)return;
    geo[o.name]=o.geometry;
    const finish=o.material.name.startsWith('Sculpt')?o.material.name:'made '+o.material.name;
    made[finish]=o.material;
    const name=(o.parent?.isGroup&&o.parent.parent&&o.parent.name&&o.name.startsWith(o.parent.name)?o.parent.name:o.name).replace(/_/g,' ');
    (pieces[name]??=[]).push([o.name,finish]);
  });
  canopy?.traverse(o=>{if(o.isMesh){geo[o.name]=o.geometry;pieces[o.name]=[[o.name,'brass']];}});
  const mat={
    vellum:new T.MeshStandardMaterial({roughness:.62,emissive:0x452300,emissiveIntensity:.4}),
    silk:new T.MeshStandardMaterial({roughness:.82,side:T.DoubleSide,map:maps.cloth?.[0]??null}),
    brass:new T.MeshStandardMaterial({color:0xdac094,roughness:.44,metalness:.52,side:T.DoubleSide,vertexColors:true,normalMap:maps.metal?.[1]??null,normalScale:new T.Vector2(.18,.18)}),
    enamel:worked(new T.MeshStandardMaterial({roughness:.5,metalness:.1,side:T.DoubleSide,vertexColors:true}),[9,.0016,.2],'-enamel'),
    patina:worked(new T.MeshStandardMaterial({roughness:.4,metalness:.72}),[13,.0012,.16],'-patina'),
    pane:new T.MeshStandardMaterial({roughness:.18,transparent:true,depthWrite:false,opacity:.33,side:T.DoubleSide}),
    water:new T.MeshStandardMaterial({roughness:.19,metalness:.21,normalMap:maps.metal?.[1]??null,normalScale:new T.Vector2(.19,.19)}),
    lamp:new T.MeshBasicMaterial({toneMapped:false}),
    shade:new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.46}),
    beam:new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.2,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}),
  };
  const time={value:0};
  if(canopy){
    geo.aureole=new T.PlaneGeometry(1,1);
    Object.assign(mat,canopyMaterials(maps,time));
  }
  Object.assign(mat,made);
  if(made['made leaves']){
    const leaves=made['made leaves'],before=leaves.onBeforeCompile;
    leaves.onBeforeCompile=s=>{
      before(s);
      s.uniforms.wardTime=time;
      s.vertexShader='uniform float wardTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase=dot(instanceMatrix[3].xz,vec2(.48,.23))+position.z*.56;
          transformed.x+=min(1.,abs(position.y)*.4)*(.05*sin(phase+wardTime*1.4)+.02*sin(phase*2.1+wardTime*3.3+position.x*2.));
        #endif
      `);
    };
    leaves.customProgramCacheKey=()=>'ward-leaves';
  }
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
  for(const key of new Set([...Object.keys(finishes),'patina','vellum','lamp','pane','water','shade']))if(!mat[key].userData.eased){eased(mat[key]);mat[key].userData.eased=true;}
  return {mat,geo,pieces,time,dispose(){
    const pictures=Object.values(made).flatMap(m=>Object.values(m).filter(v=>v?.isTexture));
    for(const r of new Set([...Object.values(mat),...Object.values(geo),...Object.values(maps).flat(),...pictures])) r.dispose();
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
  return craftKit(results[0].value.scene,maps,results[1].value?.scene,low);
}

// What stands in the court at the end of a street belongs to that street alone (tools/blender/courts.py): one file each,
// fetched on the way there and let go with the ward. A court whose file does not come is plainer, never a blocked road.
export async function loadCourt(n,low=false){
  if(n===9)return null;   // Axis Deep is built from the shared library
  try{
    const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(root+'courts/'+String(n).padStart(2,'0')+'.glb');
    await finishDistrict(scene,{low});
    return scene;
  }catch(err){
    console.warn('[All Roads] court',n,err.message);
    return null;
  }
}
/** The shared kit with one court's own pieces added. `drop` frees only what the court brought. */
export function courtKit(kit,scene){
  if(!scene)return {...kit,drop(){}};
  const geo={...kit.geo},pieces={...kit.pieces},mat={...kit.mat},own=[];
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const {name}=o.material,finish=name.startsWith('Sculpt')||name==='ghost'||name==='clear'?name:'made '+name;
    const shape='court '+o.name;
    geo[shape]=o.geometry;own.push(o.geometry);
    if(!mat[finish]){
      if(finish==='ghost')mat[finish]=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.42,depthWrite:false,roughness:.2,emissive:0x35589c,emissiveIntensity:.5,side:T.DoubleSide});
      else if(finish==='clear')mat[finish]=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.55,depthWrite:false,roughness:.14,metalness:.05,side:T.DoubleSide});
      else mat[finish]=o.material;
      own.push(mat[finish]);
    }
    for(const v of Object.values(o.material))if(v?.isTexture)own.push(v);
    const key=(o.parent?.isGroup&&o.parent.parent&&o.parent.name&&o.name.startsWith(o.parent.name)?o.parent.name:o.name).replace(/_/g,' ');
    (pieces[key]??=[]).push([shape,finish]);
  });
  return {...kit,geo,pieces,mat,drop(){for(const r of new Set(own))r.dispose();}};
}

// A settlement holds many crafted pieces that stand there once or twice: a desk, a wheel, a pantry. Each kind would be
// a draw of its own, and one more in the shadow map. Those that never move and share a finish are set into one piece.
// Only finishes whose shader reads nothing from the instance can be: their colour goes into the vertices.
// What hangs over the lane keeps its own name and box, so that the clear passage under it can be proved.
const GATHER=new Set(['enamel','brass',...['wood','paint','stone','metal','iron','bone','cloth','paper','skin','bark','glass'].map(s=>'made '+s)]), OVERHEAD=new Set(['Arcade','Pendant','Silk','SilkHem']);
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
    if(shape==='carved')shape='block';
    const [grand,from]=GRAND[shape]??[];
    if(grand&&Math.max(w,d)>from)shape=grand;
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
  // One matrix for all the stuffs of a piece, so that moving it moves the whole.
  function craft(name,x,y,z,scale=1,spin=0,c=0xffffff,detail=false){
    if(!kit.pieces[name]){absent.add(name);return new T.Matrix4();}   // a court file that never came
    const [first,...rest]=kit.pieces[name],m=part(first[0],first[1],c,x,y,z,scale,scale,scale,spin,0,0,detail);
    for(const [shape,finish] of rest){
      const key=shape+finish+detail;
      if(!batches.has(key))batches.set(key,{shape,finish,detail,items:[]});
      batches.get(key).items.push({color:c,matrix:m});
    }
    return m;
  }
  function solid(x,z,w,d,h=4,a=0,floor=false){
    if(!collision) return;
    const p=new T.Vector3(x,0,z).applyMatrix4(frame);
    const q=ward.world(p.x,-p.z);
    solids.push(collision.addBox(q.x,q.z,w*.5,d*.5,-yaw-angle-a,site.y-1,site.y+h,{walkable:floor,tag:'ward-'+site.id}));
  }
  function line(a,b,r,c,f='patina'){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A);
    const m=part('bar',f,c,0,0,0,r);
    m.compose(A.lerp(B,.5),new T.Quaternion().setFromUnitVectors(up,v.clone().normalize()),new T.Vector3(r,v.length(),r)).premultiply(frame);
    return m;
  }
  function shade(x,z,w,d,y=.127){box('shade',0x170e09,x,y,z,w,.002,d);}
  function move(m,fn){
    const initial=m.clone();
    moving.push((t,progress)=>{m.copy(initial);fn(m,t,progress,turned,choice);});
  }
  // Every plate has two States. `turned` runs from the first to the second once the traveller has chosen here, and what
  // depends on it alone is only worked out while it changes.
  const staged=new Set(),settle=[],size=new T.Vector3();
  let turned=-1,choice=null,was=0,spotted=true;
  function when(m,fn){
    const initial=m.clone();
    staged.add(m);
    settle.push(()=>{m.copy(initial);fn(m,turned,choice);});
    return m;
  }
  function show(m,amount=s=>s){return when(m,(k,s,c)=>k.scale(size.setScalar(Math.max(1e-4,Math.min(1,amount(s,c))))));}
  function turn(visit,t){
    const goal=visit?.choice?1:0,step=t===was?1:Math.abs(t-was)/2.4;was=t;
    const next=turned<0?goal:turned+Math.max(-step,Math.min(step,goal-turned));
    if(next===turned&&choice===(visit?.choice??null))return;
    turned=next;choice=visit?.choice??null;
    for(const fn of settle)fn();
    for(const mesh of reset)mesh.instanceMatrix.needsUpdate=true;
  }
  const absent=new Set(),anim=new Set(),reset=new Set(),owned=[];
  function finish(){
    for(const {shape,finish,items,detail} of [...gather(batches,kit,new Set([...dynamic,...staged])),...batches.values()]){
      const mesh=new T.InstancedMesh(shape.isBufferGeometry?shape:kit.geo[shape],kit.mat[finish],items.length);
      if(shape.isBufferGeometry)owned.push(shape);
      mesh.name=(shape.isBufferGeometry?'gathered':shape)+' · '+finish;
      mesh.castShadow=!detail && !['shade','pane','made glass','lamp','water','halo','damask','hem','beam','ghost','clear'].includes(finish);
      mesh.receiveShadow=finish!=='shade' && finish!=='halo';
      items.forEach(({matrix,color},i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,tint.set(color));
        if(dynamic.has(matrix)){
          anim.add(mesh);
          moving.push(()=>mesh.setMatrixAt(i,matrix));
        }else if(staged.has(matrix)){
          reset.add(mesh);
          settle.push(()=>mesh.setMatrixAt(i,matrix));
        }
      });
      if(anim.has(mesh)||reset.has(mesh)){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);}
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
  return {group,absent,bay,painting,box,craft,part,line,solid,shade,finish,when,show,mat:kit.mat,soft:!!kit.geo.aureole,has:name=>!!kit.pieces[name],
    move(m,f){dynamic.add(m);move(m,f);return m;},
    glint(m,f){dynamic.add(m);move(m,(k,t)=>{if(spotted)k.scale(size.setScalar(1e-4));else f(k,t);});},
    update(t,progress,near,visit){
      kit.time.value=t;
      spotted=!visit?.seen||!!visit.found;
      turn(visit,t);
      for(const mesh of close) mesh.visible=near;
      for(const fn of moving) fn(t,progress);
      for(const mesh of anim) mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      group.removeFromParent();
      for(const mesh of group.children) mesh.dispose?.();
      owned.forEach(r=>r.dispose());
      solids.forEach(s=>collision.remove(s));
      kit.drop?.();
    }};
}
