// Folded Theatre mirror codex. Four framed wedges, paired inset pins and
// ivory end leaves measured from assets/production/oath-13/weapons/mirror-codex/front.png.
import * as T from 'three';
import { applyFinish } from './denizenSurfaces.js';
import { weatherCloth } from './character/heroSurfaces.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const templates = new Map();
function tablet(edge) {
  if(templates.has(edge)) return templates.get(edge);
  const pieces=[], colors=[];
  function add(geometry,hue) {
    const g=geometry.index?geometry.toNonIndexed():geometry;
    const color=new T.Color(hue);
    for(let i=0;i<g.attributes.position.count;i++) colors.push(color.r,color.g,color.b);
    pieces.push(g);
  }
  function facet(points,color){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    add(new T.ExtrudeGeometry(shape,{depth:2,bevelSize:1.8,bevelThickness:1.1,bevelSegments:2}).translate(0,0,2),color);
  }
  const brass=0xb77834;
  add(new T.BoxGeometry(105,142,6),0x2f1c19);
  facet([[-45,-58],[41,61],[-45,61]],edge?0xe7d8b9:0x879db1);
  facet([[45,58],[-41,-61],[45,-61]],0x62768a);
  add(new T.BoxGeometry(2.6,157,2).rotateZ(-.604).translate(0,0,5),brass);
  for(const i of [-1,1]) {
    add(new T.BoxGeometry(103,3,9).translate(0,i*68,1),brass);
    add(new T.BoxGeometry(3,136,9).translate(i*50,0,1),brass);
    for (const j of [-1,1])
      add(new T.CylinderGeometry(3,3,21,20).translate(i*54,j*46,0),brass);
  }
  const geometry=mergeGeometries(pieces);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.scale(1/436,1/436,1/436);
  templates.set(edge,geometry);
  return geometry;
}

export function mirrorCodex() {
  const model=new T.Group(), wings=[];
  model.name='Mirror codex';
  for (const sign of [-1,1]) {
    let parent=model;
    for (let index=0;index<2;index++) {
      const joint=new T.Group();
      joint.position.x=sign*index*.25;
      parent.add(joint);
      const panel=new T.Mesh(tablet(index===1),new T.MeshStandardMaterial({
        vertexColors:true,metalness:.54,roughness:.31,
      }));
      panel.name=(sign===1?'right':'left')+(index?'Ivory':'Mirror');
      panel.position.x=.125*sign;
      panel.receiveShadow=panel.castShadow=true;
      joint.add(panel);
      wings.push({sign,index,joint,panel});
      parent=joint;
    }
  }
  const parts=wings.map(w=>w.panel);
  const fold=angle=>wings.forEach(w=>{w.joint.rotation.y=w.sign*angle*(w.index?1:.48);});
  model.userData.sculptRuntime={
    parts, fold, pick:hit=>parts.find(p=>hit.object===p),
    explode:amount=>wings.forEach(w=>{w.panel.position.x=w.sign*(.125+amount*.08*(1+w.index));})
  };
  return model;
}

// Length in rows, warp spacing and contrasting weft rows from the hem.
// Short working sashes stay clear of tools. Ceremonial bands fall to the hip.
const cuts={
  warden:[9,.044,[1,4]], artisan:[7,.039,[1,2]], trainer:[6,.037,[2,4]],
  quartermaster:[8,.048,[1,3]], chronicler:[10,.035,[1,5,6]], oathkeeper:[11,.047,[1,3,5]],
};

// Small cloth panel with a pinned upper seam. Constraint projection after
// each integration substep holds the hem length during a turn or a gust.
export function sash(color, role='warden', wet={value:0}) {
  const [rows,u,bands]=cuts[role]??cuts.warden;
  const cols=5, v=.067;
  const geometry=new T.PlaneGeometry((cols-1)*u,rows*v,cols-1,rows);
  const material=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.87,vertexColors:true});
  applyFinish(material,'weave',material.color);
  weatherCloth(material,wet);
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Woven witness sash';
  const pos=geometry.attributes.position;
  const colors=[], points=[], previous=[], constraints=[];
  for(let i=0;i<pos.count;i++){
    const x=i%cols, y=Math.floor(i/cols);
    geometry.attributes.uv.setXY(i,x*u*2.3,y*v*2.3);
    points.push(new T.Vector3((x-2)*u,-y*v,-.014*y));
    previous.push(points[i].clone());
    const braid=x===0||x===4||(x===2&&bands.includes(rows-y));
    colors.push(...(braid?[1,.8,.47]:[.115,.16,.26]));
    if(x)constraints.push([i-1,i,u]);
    if(y)constraints.push([i-cols,i,v]);
    if(y&&x)constraints.push([i-cols-1,i,Math.hypot(u,v)]);
    if(y&&x<cols-1)constraints.push([i-cols+1,i,Math.hypot(u,v)]);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const tmp=new T.Vector3();
  function update(dt,speed=0,turn=0,gust=0) {
    const duration=Math.min(.066,Math.max(0,dt));
    const steps=Math.max(1,Math.ceil(duration*90)),h=duration/steps;
    for(let s=0;s<steps && h>0;s++){
      for(let i=cols;i<points.length;i++) {
        const p=points[i], old=previous[i];
        tmp.subVectors(p,old).multiplyScalar(Math.exp(-4*h));
        old.copy(p); p.add(tmp);
        p.x+=h*h*(gust*2-T.MathUtils.clamp(turn,-3,3)*1.25-2*p.x);
        p.y-=h*h*9.81;
        p.z-=h*h*(1.15+Math.min(10,speed)*.95);
      }
      for(let k=0;k<4;k++) for(const [a,b,length] of constraints){
        tmp.subVectors(points[b],points[a]);
        const factor=1-length/Math.max(.0001,tmp.length());
        tmp.multiplyScalar(a<cols?factor:factor*.5);
        if (a>=cols) points[a].add(tmp);
        points[b].sub(tmp);
        points[b].z=Math.min(-.009*Math.floor(b/cols),points[b].z);
      }
    }
    // Permanent pleats below the stitched seam, opening toward the hem.
    points.forEach((p,i)=>{
      const t=Math.floor(i/cols)/rows;
      const crease=(i%cols)%2 ? .011 : 0;
      pos.setXYZ(i,p.x,p.y,p.z-crease*Math.min(1,t*4)*(1-.65*t));
    });
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  update(0);
  return {mesh,update};
}

export function regalia(body,desc,creature,palette,wet,compact) {
  const resident=desc.kind==='npc';
  const machine=creature?.archetype==='construct';
  if(!resident && (!machine || creature.oath!=='oath-13')) return;
  const socket=machine?body.sockets.chest:body.sockets['socket.back'];
  if(!socket) return;
  const frame=new T.Group();
  const bind=body.root.matrixWorld.clone().invert().multiply(socket.matrixWorld);
  bind.setPosition(0,0,0).invert().decompose(frame.position,frame.quaternion,frame.scale);
  socket.add(frame);
  const cloth=resident?sash(palette.accent,desc.role,wet):null;
  if(cloth) {
    cloth.mesh.position.set(0,-.04,-.071);
    frame.add(cloth.mesh);
    body.meshes.push(cloth.mesh);
    const release=body.dispose.bind(body);
    body.dispose=()=>{cloth.mesh.geometry.dispose();release();};
  }
  let leaf;
  if ((creature?.oath??desc.oath)==='oath-13') {
    leaf=mirrorCodex();
    leaf.position.set(0,machine ? .095:-.089,machine ? .415:-.118);
    if(resident)leaf.rotation.y=Math.PI;
    leaf.scale.setScalar(machine ? .84:.37);
    frame.add(leaf);
    body.meshes.push(...leaf.userData.sculptRuntime.parts);
    leaf.userData.sculptRuntime.fold(.42);
  }
  let elapsed=0;
  body.moveRegalia=(dt,wind,still)=>{
    const anim=body.animator;
    elapsed=still?0:elapsed+dt;
    if(cloth && !still && (!compact || elapsed>=1/30)){
      cloth.update(elapsed,anim.speed,anim.yawVel,wind?.gust||0);
      elapsed=0;
    }
    if(leaf)leaf.userData.sculptRuntime.fold(!still && anim.action ? .18 : .42);
  };
}
