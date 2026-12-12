import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { LAYER } from '../core/Layers.js';
import { outline } from './spatial.js';

// Only mark samples which the simulation places inside both territories.
// Sparse perimeter observations stay bounded even in a coincident cluster.
export function observeEdges(engine,subject,instances) {
  const edges=new Map();
  const n=Math.min(32,Math.floor(256/instances.length));
  if(instances.length<2) return edges;
  for(const d of instances){
    if(!['ACTIVE','CONTESTED','UNSTABLE'].includes(d.state)) continue;
    const segments=[];
    let total=0;
    for(const loop of outline(d.boundary,32)) loop.forEach((p,i)=>{
      const q=loop[(i+1)%loop.length],len=Math.hypot(q[0]-p[0],q[2]-p[2]);
      if(len) segments.push({p,q,len,end:total+=len});
    });
    let j=0;
    const samples=[];
    for(let i=0;i<n && total;i++){
      const at=total*(i+.5)/n;
      while(segments[j].end<at) j++;
      const {p,q,len,end}=segments[j], t=1-(end-at)/len;
      const point=p.map((x,k)=>d.origin[k]+(x+(q[k]-x)*t)*.9999);
      const f=engine.facts(point,subject);
      if(f.domainIds.length<2 || !f.domainIds.includes(d.id)) continue;
      const own=r=>r.domainId===d.id;
      const role=f.suppressed.some(own)?4:f.active.some(r=>own(r)&&r.contested)?3:
        f.active.some(r=>own(r)&&r.reinforced)?2:1;
      samples.push({point,role});
    }
    edges.set(d.id,samples);
  }
  return edges;
}

// One draw per territory. Screen-space insignia retain their silhouettes at
// mobile resolution. The ground stitches encode overlap independently of hue.
export function signals(){
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(33*3),3));
  geometry.setAttribute('role',new BufferAttribute(new Float32Array(33),1));
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{shift:{value:new Vector2()},side:{value:0},health:{value:1},capture:{value:0},fade:{value:1},anchored:{value:0}},
    vertexShader:`
      attribute float role;
      uniform vec2 shift;
      varying float kind;
      void main(){
        kind=role;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        if(role<.5) gl_Position.xy+=shift*gl_Position.w;
        gl_PointSize=role<.5?34.:10.;
      }`,
    fragmentShader:`
      varying float kind;
      uniform float side,health,capture,fade,anchored;
      void main(){
        vec2 p=gl_PointCoord*2.-1., a=abs(p);
        vec3 ink=vec3(.012,.019,.042);
        vec3 c=side>0.?vec3(.055,1.,.64):side<0.?vec3(1.,.23,.045):vec3(.82);
        float d;
        if(kind<.5){
          p.y+=.15;
          float frame=abs(p.x)+abs(p.y);
          d=frame-.66;
          float mark=side>0.?abs(length(p)-.18):side<0.?abs(abs(p.x)-abs(p.y)):abs(p.y);
          if(mark>.076 || frame>.35) c=ink;
          if(frame>.45 && frame<.55) c=vec3(.91,.95,1.);
          if(anchored>.5 && a.x>.48 && a.x<.80 && abs(p.y)<.23){
            d=-1.;
            c=a.x>.58 && abs(p.y)<.14?vec3(1.,.78,.28):ink;
          }
          if(a.x<.76 && p.y>.53 && p.y<.84){
            d=-1.;
            c=abs(p.y-.68)<.073 && p.x<health*1.36-.68 && a.x<.68?vec3(.89,.94,1.):ink;
          }
          if(capture>0. && p.y<-.58 && a.x<.68){
            d=-1.;
            c=p.x<capture*1.36-.68?vec3(1.,.62,.08):ink;
          }
        }else{
          if(kind>3.5){ d=abs(a.y-.30)-.12;c=vec3(.81,.77,1.); }
          else if(kind>2.5){ d=abs(a.x-a.y)-.18;c=vec3(1.,.56,.12); }
          else if(kind>1.5){ d=min(a.x,a.y)-.15;c=vec3(.16,1.,.72); }
          else d=abs(a.x+a.y-.46)-.14;
          d=max(d,max(a.x,a.y)-.65);
          if(d>0.) c=ink;
        }
        gl_FragColor=vec4(c,fade*(1.-smoothstep(0.,.18,d)));
      }`
  });
  const node=new Points(geometry,material);
  node.layers.set(LAYER.VFX);
  node.frustumCulled=false;
  node.renderOrder=12;
  return node;
}

const up=new Vector3(0,1,0), v=new Vector3();
export function syncSignals(mesh,d,observer,samples){
  const node=mesh.children[0],u=node.material.uniforms;
  const {position,role}=node.geometry.attributes;
  const set=(i,p,k,lift)=>{
    v.fromArray(p).sub(mesh.position);
    v.y+=lift;
    v.applyAxisAngle(up,-mesh.rotation.y).divide(mesh.scale);
    position.setXYZ(i,v.x,v.y,v.z);
    role.setX(i,k);
  };
  u.side.value=!d.ownerId || !d.teamId || d.teamId==='neutral' || !observer?0:
    d.teamId===observer.teamId || d.ownerId===observer.id?1:-1;
  u.anchored.value=Number(!!d.anchor);
  u.health.value=(d.anchor??d).integrity/d.definition.integrity;
  u.capture.value=(d.capture?.progress??0)/100;
  u.fade.value=1-mesh.material.uniforms.uFall.value;
  set(0,d.anchor?.position??d.origin,0,d.anchor?2.55:1.85);
  let count=1;
  for(const s of samples??[]) set(count++,s.point,s.role,.13);
  position.needsUpdate=role.needsUpdate=true;
  node.geometry.setDrawRange(0,count);
}

// Keep coincident ownership marks separate without displacing any world
// geometry. Compute once on first draw with the actual pass camera.
export function packSignals(views){
  const viewport=new Vector4();
  let previous;
  function project(renderer,scene,camera){
    if(camera===previous) return;
    previous=camera;
    renderer.getCurrentViewport(viewport);
    const placed=[];
    for(const {mesh} of views.values()){
      const node=mesh.children[0];
      const shift=node.material.uniforms.shift.value.set(0,0);
      v.fromBufferAttribute(node.geometry.attributes.position,0)
        .applyMatrix4(node.matrixWorld).project(camera);
      if(Math.abs(v.z)>1 || Math.abs(v.x)>1 || Math.abs(v.y)>1) continue;
      const x=v.x*viewport.z/2,y=v.y*viewport.w/2;
      for(const dx of [0,32,-32,64,-64,96,-96]){
        if(Math.abs(x+dx)>viewport.z/2-14 ||
           placed.some(p=>Math.abs(x+dx-p.x)<30 && Math.abs(y-p.y)<29)) continue;
        shift.x=2*dx/viewport.z;
        placed.push({x:x+dx,y});
        break;
      }
    }
  }
  for(const {mesh} of views.values()) mesh.children[0].onBeforeRender=project;
}

// Render a short wake only on a simulation-confirmed flight correction.
// Sample the actual previous positions, never extrapolate past a collision.
export function flightWake(scene){
  const geometry=new BufferGeometry();
  const position=new BufferAttribute(new Float32Array(8*7*3),3);
  const strength=new BufferAttribute(new Float32Array(8*7),1);
  geometry.setAttribute('position',position);
  geometry.setAttribute('strength',strength);
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float strength;
      varying float v;
      void main(){
        v=strength;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=4.+6.*strength;
      }`,
    fragmentShader:`
      varying float v;
      void main(){
        float r=length(gl_PointCoord-.5);
        vec3 c=mix(vec3(.04,.08,.16),vec3(.52,.94,1.),1.-smoothstep(.22,.32,r));
        gl_FragColor=vec4(c,v*(1.-smoothstep(.35,.5,r)));
      }`
  });
  const node=new Points(geometry,material);
  node.layers.set(LAYER.VFX);
  node.renderOrder=8;
  node.frustumCulled=false;
  node.visible=false;
  scene.add(node);
  return {
    update(engine,still){
      let n=0;
      if(!still && engine) for(const shot of engine.correctedFlights()){
        const path=shot.history;
        const count=Math.min(6,path.length);
        for(let j=count;j>=0;j--){
          const [x,y,z]=j?path[path.length-j]:shot.position;
          position.setXYZ(n,x,y+.17,z);
          strength.setX(n++,1-j/7);
        }
      }
      geometry.setDrawRange(0,n);
      node.visible=n>0;
      if(n) position.needsUpdate=strength.needsUpdate=true;
    },
    dispose(){node.removeFromParent();geometry.dispose();material.dispose();}
  };
}
