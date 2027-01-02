import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weatheredRock} from './terrain-detail.js';
import {translucent} from './flora/leafLight.js';
import {BEND_GLSL,PLANT_BEND,bendUniforms} from './ground/bend.js';
import {STEM_SHADE} from './ground/shade.js';
import {sampleTerrain} from '@shared/terrain.js';
import {regionAt} from '@shared/oaths.js';

// Original botanical and mineral geometry. Shared per-world resources, per-tile instance
// buffers; all placement is seeded and outside roads/city footprints. No external assets.
const hash=(a,b)=>{let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const lush=new Set(['forest','meadow','coast','cliffs','crimson']);
export function detailKind(biome,sample,distance,random){
  if(sample.plaza>.02||distance<165||sample.road<12||sample.lava>.12)return null;
  if(biome==='marsh'&&sample.h>3.1&&sample.h<7)return 'reed';
  if(sample.h<4)return null;
  if(lush.has(biome))return random<.32?'flower':'fern';
  if(['glacial','canyon','badlands','plateau'].includes(biome)&&random<.28)return 'crystal';
  return 'scree';
}
function colored(g,color){const c=new THREE.Color(color),p=g.attributes.position,a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)c.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
function combine(parts){const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());g.computeBoundingSphere();return g;}
/** Collects triangles that are all lit as leaves are: from above, whichever side is seen. */
function foliage(){
  const pos=[],cols=[],nor=[],ink=new THREE.Color();
  return {
    tri(p,q,r,color,shade,n=[0,1,0]){pos.push(...p,...q,...r);ink.set(color).multiplyScalar(shade);for(let j=0;j<3;j++){cols.push(ink.r,ink.g,ink.b);nor.push(...n);}},
    done(){const g=new THREE.BufferGeometry();for(const [name,list]of [['position',pos],['color',cols],['normal',nor]])g.setAttribute(name,new THREE.Float32BufferAttribute(list,3));return g;}
  };
}
// Nine arching fronds, each a thin midrib with close, narrow leaflets that shorten to the tip and droop from the rib.
function fernGeometry(){
  const f=foliage();
  for(let leaf=0;leaf<9;leaf++){
    const angle=leaf*2.39996,len=.62+(leaf%3)*.16,lift=.62-(leaf%4)*.09,dx=Math.cos(angle),dz=Math.sin(angle),pairs=17;
    const rib=t=>[dx*len*t*(.72+.28*t),lift*Math.sin(t*2.3)*(1-.2*t)*len*1.2,dz*len*t*(.72+.28*t)];
    for(let j=0;j<pairs;j++){
      const t=.12+.88*j/pairs,p=rib(t),out=.2*len*Math.sin(Math.PI*Math.min(1,.24+t*.76))+.012,shade=.6+.5*t,w=out*.13;
      for(const side of [-1,1]){
        const ox=-dz*side*.9+dx*.42,oz=dx*side*.9+dz*.42,n=[dx*.25-dz*side*.3,.9,dz*.25+dx*side*.3],color=j%2?'#5f7d3f':'#69874a';
        const mid=[p[0]+ox*out*.4,p[1]-out*.04,p[2]+oz*out*.4],a=[mid[0]-dx*w,mid[1],mid[2]-dz*w],b=[mid[0]+dx*w,mid[1],mid[2]+dz*w];
        f.tri(p,a,b,color,shade*.85,n);f.tri(a,[p[0]+ox*out,p[1]-out*.34,p[2]+oz*out],b,color,shade,n);
      }
      const q=rib(Math.min(1,t+.06)),r=.005;f.tri([p[0]-dz*r,p[1],p[2]+dx*r],[p[0]+dz*r,p[1],p[2]-dx*r],q,'#6d7440',shade);
    }
  }
  return f.done();
}
// Bulrushes: bowed stems, each with a felted head and its spike, among long blades that fold over at the tip.
function reedGeometry(){
  const parts=[],f=foliage();
  for(let i=0;i<5;i++){
    const a=i*2.39996,x=Math.cos(a)*.2,z=Math.sin(a)*.2,h=.9+i*.17,bow=.1+.04*(i%3),at=t=>[x+Math.cos(a)*bow*t*t,h*t,z+Math.sin(a)*bow*t*t];
    const turned=(rows,color,n)=>{const g=new THREE.CylinderGeometry(1,1,1,n,rows.length-1,true),p=g.attributes.position;for(let k=0;k<p.count;k++){const row=rows[Math.floor(k/(n+1))],c=at(row[1]/h);p.setXYZ(k,c[0]+p.getX(k)*row[0],row[1],c[2]+p.getZ(k)*row[0]);}g.computeVertexNormals();return colored(g,color);};
    parts.push(turned([[.007,h+.12],[.01,h*.5],[.014,0]],'#6f7a4c',5),turned([[.004,h+.14],[.02,h+.125],[.03,h+.09],[.033,h],[.03,h-.1],[.012,h-.125]],i%2?'#5a4330':'#664a33',8));
    for(let k=0;k<3;k++){
      const b=a+k*2.1+i,c=Math.cos(b),q=Math.sin(b),l=.75+.2*((i+k)%3),px=t=>[x*.7+c*.3*t*t*l,(t<.8?t:.8+(t-.8)*.1)*l*1.15,z*.7+q*.3*t*t*l],w=t=>.017*(1-t*t*.9);
      for(let j=0;j<4;j++){const t=j/4,u=(j+1)/4,m=px(t),n=px(u),W=w(t),V=w(u),A=[m[0]-q*W,m[1],m[2]+c*W],B=[m[0]+q*W,m[1],m[2]-c*W],C=[n[0]-q*V,n[1],n[2]+c*V],D=[n[0]+q*V,n[1],n[2]-c*V],hue=(i+k)%2?'#6d8049':'#7d8b52';f.tri(A,B,C,hue,.65+.35*t);f.tri(B,D,C,hue,.65+.35*u);}
    }
  }
  return combine([...parts.map(g=>{const q=g.toNonIndexed();q.deleteAttribute('uv');g.dispose();return q;}),f.done()]);
}
// Five stems with narrow leaves; each head is a cupped ring of eight petals round a raised eye, tipped to the light.
function flowerGeometry(){
  const f=foliage();
  for(let i=0;i<5;i++){
    const a=i*2.4,x=Math.cos(a)*(.07+i*.035),z=Math.sin(a)*(.07+i*.035),h=.24+(i*37%5)*.07,bx=x*1.6,bz=z*1.6,w=.006;
    for(const [u,v]of [[w,0],[0,w]])f.tri([x-u,0,z-v],[x+u,0,z+v],[bx,h,bz],'#5c7a40',.85);
    for(let k=0;k<3;k++){const b=a+k*2.1,at=.12+k*.2,l=.13-k*.02,px=x+(bx-x)*at,pz=z+(bz-z)*at,y=h*at,c=Math.cos(b),s=Math.sin(b),m=[px+c*l*.5,y+l*.55,pz+s*l*.5];
      f.tri([px,y,pz],[m[0]-s*.014,m[1],m[2]+c*.014],[m[0]+s*.014,m[1],m[2]-c*.014],'#58763c',.8);f.tri([m[0]-s*.014,m[1],m[2]+c*.014],[m[0]+s*.014,m[1],m[2]-c*.014],[px+c*l,y+l*.62,pz+s*l],'#66854a',.95);}
    const R=.052+(i%3)*.009,tone=i%2?'#ece0c4':'#b9b6d6',tx=Math.cos(a)*.3,tz=Math.sin(a)*.3,at=(r,b,up)=>[bx+Math.cos(b)*r,h+up-(Math.cos(b)*tx+Math.sin(b)*tz)*r,bz+Math.sin(b)*r];
    for(let k=0;k<8;k++){const b=k*Math.PI/4,q=.3;f.tri(at(R*.18,b,0),at(R*.72,b-q,.012),at(R*.72,b+q,.012),tone,.86);f.tri(at(R*.72,b-q,.012),at(R,b,.008),at(R*.72,b+q,.012),tone,1);
      f.tri(at(R*.26,b,.006),at(R*.26,b+Math.PI/4,.006),[bx,h+.02,bz],'#d0a63c',.95);}
  }
  return f.done();
}
// A cluster of quartz: six-sided points of unequal faces, milky at the root and clear at the tip, leaning out of one bed.
function crystalGeometry(){
  const pos=[],col=[],root=new THREE.Color('#7f7a72'),tip=new THREE.Color('#c4dcdf'),ink=new THREE.Color(),R=(i,k)=>hash(i*31+7,k*17+3);
  for(let i=0;i<9;i++){
    const main=i<3,a=i*2.4,h=main?.62-i*.13:.12+R(i,1)*.2,r=h*(main?.17:.22),lean=main?.12+i*.13:.5+R(i,2)*.4,off=main?.05+i*.05:.13+R(i,3)*.12;
    const up=new THREE.Vector3(Math.cos(a)*lean,1,Math.sin(a)*lean).normalize(),u=new THREE.Vector3(1,0,0).cross(up).normalize(),v=up.clone().cross(u),o=new THREE.Vector3(Math.cos(a)*off,-.05,Math.sin(a)*off);
    const ring=(t,q)=>Array.from({length:6},(_,k)=>{const b=k*Math.PI/3+R(i,k+5)*.35,rr=r*q*(.82+.36*R(i,k+20));return o.clone().addScaledVector(up,h*(t+(t>.5?.1*R(i,k+40):0))).addScaledVector(u,Math.cos(b)*rr).addScaledVector(v,Math.sin(b)*rr);});
    const foot=ring(0,1.06),neck=ring(.68,.94),top=o.clone().addScaledVector(up,h).addScaledVector(u,r*.2);
    const tri=(...q)=>q.forEach(([p,t])=>{pos.push(p.x,p.y,p.z);ink.copy(root).lerp(tip,t);col.push(ink.r,ink.g,ink.b);});
    for(let k=0;k<6;k++){const n=(k+1)%6;tri([foot[k],0],[foot[n],0],[neck[k],.75]);tri([foot[n],0],[neck[n],.75],[neck[k],.75]);tri([neck[k],.75],[neck[n],.75],[top,1]);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  g.computeBoundingSphere();return g;
}
export function createBiomeDetails(ctx){
  const low=ctx.quality?.name==='low',medium=ctx.quality?.name==='medium';
  const time={value:0},geometries={fern:fernGeometry(),reed:reedGeometry(),flower:flowerGeometry(),crystal:crystalGeometry(),scree:colored(weatheredRock(1,2),'#8f8879')};
  const plant=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});
  plant.onBeforeCompile=s=>{Object.assign(s.uniforms,bendUniforms,{detailTime:time});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float detailTime;'+BEND_GLSL).replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
    transformed.x+=sin(detailTime*1.4+instanceMatrix[3].x*.21+instanceMatrix[3].z*.13)*position.y*position.y*.06;
    ${PLANT_BEND}
    ${STEM_SHADE}
    #endif`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'));};
  plant.customProgramCacheKey=()=> 'aetherion-undergrowth-wind-v3';translucent(plant,{through:.85,yellow:.6});
  const mineral=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.08});
  const transform=new THREE.Object3D(),tint=new THREE.Color();let disposed=false;
  function build(ix,iz,size,parent){
    const made=[];if(disposed)return made;
    const lists={fern:[],reed:[],flower:[],crystal:[],scree:[]};
    const budget=low?50:medium?110:180;
    for(let i=0;i<budget;i++){
      // Clusters break an even point distribution; shared origin keeps chunk edges stable.
      const x=ix*size+hash(ix*719+i,iz*443)*size,z=iz*size+hash(ix*359,iz*557+i)*size;
      const s=sampleTerrain(x,z,{}),o=regionAt(x,z),r=hash(i+710,ix*91+iz*53);
      const kind=detailKind(o.biome,s,Math.hypot(x-o.center[0],z-o.center[1]),r);if(!kind)continue;
      if(kind==='fern'&&hash(Math.floor(x/22),Math.floor(z/22))>.52)continue;
      const n=kind==='scree'?2:kind==='flower'?3:1;
      for(let j=0;j<n;j++){
        const px=x+Math.cos(j*2.4)*j*.65,pz=z+Math.sin(j*2.4)*j*.65,at=sampleTerrain(px,pz,{});
        // Recheck offsets so clustered details never creep into a path or lava bank.
        if(!detailKind(o.biome,at,Math.hypot(px-o.center[0],pz-o.center[1]),r))continue;
        lists[kind].push({x:px,y:at.h-.015,z:pz,r,biome:o.biome});
      }
    }
    for(const [kind,list]of Object.entries(lists)){
      if(!list.length)continue;
      const mesh=new THREE.InstancedMesh(geometries[kind],kind==='scree'||kind==='crystal'?mineral:plant,list.length);
      mesh.name=`Biome ${kind}`;mesh.receiveShadow=true;mesh.castShadow=false;
      list.forEach((p,i)=>{
        const s=.7+p.r*.8;transform.position.set(p.x,p.y,p.z);transform.rotation.set(0,p.r*6.283,0);
        transform.scale.set(kind==='scree'?s*.42:s,kind==='scree'?s*.19:s,kind==='scree'?s*.33:s);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
        tint.set(p.biome==='crimson'?'#bd8a80':p.biome==='glacial'?'#deefff':p.biome==='volcanic'?'#6e6861':p.biome==='canyon'?'#d3b38c':'#ffffff');mesh.setColorAt(i,tint);
      });mesh.computeBoundingSphere();parent.add(mesh);made.push(mesh);
    }
    return made;
  }
  return {build,update(t){time.value=t;},dispose(){disposed=true;Object.values(geometries).forEach(g=>g.dispose());plant.dispose();mineral.dispose();}};
}
