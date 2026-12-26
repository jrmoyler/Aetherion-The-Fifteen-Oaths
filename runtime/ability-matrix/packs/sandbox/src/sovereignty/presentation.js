import { packSignals, signals, syncSignals } from './signals.js';
import { Mesh, Color, Vector2, Vector3, Vector4, DoubleSide, ShaderMaterial } from 'three';
import { LAYER } from '../core/Layers.js';
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';
import { LOOK } from '../combat/ucsm/comboPlan.js';
import { COLLECTION } from '../foundry/contentCollection.js';
import { reliefGeometry } from './relief.js';
import { vertexShader, fragmentShader } from './domainShaders.js';

const clamp = x => Math.min(1,Math.max(0,x));
const up = new Vector3(0,1,0);

function ownerGlyph(id) {
  if (!id) return 0;
  let h=0;
  for (const ch of id) h=(Math.imul(h,31)+ch.codePointAt(0))>>>0;
  return h%5+1;
}

function createMesh(d,boundary,high,ground){
  const {element,anchor,intensity}=d.definition;
  const ramp=LOOK[element];
  const {r,inner=r*.5,width=2*r,length=2*r,angle=Math.PI/2,points=[]}=boundary;
  // Distance to the nearest edge only shades fragments already clipped by
  // the authoritative outline. No gameplay classification runs on the GPU.
  const profile=['ring','capsule','box','corridor','cone','polygon','composite'].indexOf(boundary.kind);
  const edges=Array.from({length:16},(_,i)=>i<points.length
    ? new Vector4(...points[i],...points[(i+1)%points.length]) : new Vector4());
  // Reuse the polygon buffer for circular composite mouths. The
  // enclosing broad-phase radius is not a playable contact boundary.
  const circles=profile===6 && boundary.parts.every(part=>part.kind==='cylinder')
    ? boundary.parts : [];
  circles.forEach(({offset=[0,0,0],r},i)=>edges[i].set(offset[0],offset[2],r,0));
  const material=new ShaderMaterial({
    vertexShader,fragmentShader,side:DoubleSide,transparent:true,depthWrite:false,
    forceSinglePass:true,uniforms:{
      uWorldOrigin:ground?.uniforms.uWorldOrigin??{value:new Vector2()},
      uWorldExtent:ground?.uniforms.uWorldExtent??{value:1},
      uWorldStrength:ground?.uniforms.uWorldStrength??{value:0},
      uWorldState:ground?.uniforms.uWorldState??{value:null},
      uWorldDetail:ground?.uniforms.uWorldDetail??{value:null},
      uStone:{value:null},uTile:{value:0},uActor:{value:new Vector4()},
      uSpeed:{value:1},uCrowd:{value:1},uSide:{value:0},
      uMouth:{value:Math.abs(boundary.parts?.[0]?.offset?.[0]??0)},
      uShape:{value:new Vector4(r,inner,width*.5,length*.5)},
      uProfile:{value:profile},uAngle:{value:angle*.5},uCount:{value:profile===6?circles.length:points.length},uEdges:{value:edges},
      uTime:{value:0},uStill:{value:0},uGrowth:{value:0},uFall:{value:0},
      uOwner:{value:0},uMute:{value:0},uContest:{value:0},uIntegrity:{value:1},
      uLink:{value:0},uMark:{value:0},uPower:{value:intensity},
      uMode:{value:ELEMENT_IDS.indexOf(element)},uAnchor:{value:new Vector3()},uCharge:{value:0},
      uDark:{value:new Color(ramp.dark).multiplyScalar(.48)},
      uBody:{value:new Color(COLLECTION[element][0])},uHot:{value:new Color(ramp.hot)}
    }
  });
  const mesh=new Mesh(reliefGeometry(boundary,element,anchor,high,d.definition),material);
  mesh.name='Sovereignty '+d.id;
  mesh.layers.set(LAYER.VFX);
  mesh.renderOrder=2;
  mesh.add(signals());
  // Anchor position is supplied as a uniform. A moving anchor can outlive
  // the boundary's original frustum.
  mesh.frustumCulled=!anchor;
  return mesh;
}

/** Arena renderer. The optional facts are the observer's committed snapshot.
 * No simulated contests, inferred dominance, clock reads or world writes. */
export class DomainPresentation {
  constructor(scene,{high=true,ground=null}={}){
    this.ground=ground;
    this.scene=scene;
    this.high=high;
    this.views=new Map();
  }
  update(instances,tick,history=[],reducedMotion=false,facts=null,observer=null,edges=null){
    const keep=new Set();
    const changed=new Map();
    for(let i=history.length-1;i>=0 && history[i].tick>=tick-24;i--){
      const e=history[i];
      if(e.type==='ownership' && !changed.has(e.id)) changed.set(e.id,e.tick);
    }
    const speedSources=new Set(facts?.active?.filter(r=>r.channel==='movementSpeed').map(r=>r.domainId));
    const speed=facts?.values?.movementSpeed??1;
    if(edges) facts=null; // Point predicates cannot tint the entire volume.
    const muted=new Set(facts?.suppressed?.map(r=>r.domainId));
    const links=new Set(), contests=new Set();
    for(const row of facts?.active??[]){
      if(row.reinforced) links.add(row.domainId);
      if(row.contested) contests.add(row.domainId);
    }
    for(const d of instances){
      if(['REQUESTED','VALIDATING','DISPOSED','EXPIRED'].includes(d.state)) continue;
      keep.add(d.id);
      const b=d.boundary;
      const def=d.definition;
      // Expansion, rotation and translation reuse the same vertex buffers.
      const shape=d.conflict ? b : def.boundary;
      const high=this.high && instances.length<=8;
      const key=JSON.stringify([def.element,def.intensity,def.anchor,shape,high,def.rules.find(r=>r.channel==="gravityVector")?.value]);
      let view=this.views.get(d.id);
      if(view?.key!==key){
        if(view) this.retire(d.id);
        view={mesh:createMesh(d,shape,high,this.ground),key};
        this.views.set(d.id,view);
        this.scene.add(view.mesh);
      }
      const {mesh}=view;
      const scale=b.r/shape.r;
      const yaw=b.yaw??0;
      mesh.scale.set(scale,b.kind==='terrain'||b.kind==='composite'?scale:1,scale);
      mesh.position.fromArray(d.origin);
      mesh.position.y+=.026;
      mesh.rotation.y=yaw;
      const u=mesh.material.uniforms;
      u.uStone.value=this.ground?.material.aoMap??null;
      u.uTile.value=u.uStone.value?.repeat.x??0;
      u.uActor.value.set(...(observer?.position??[0,0,0]),Number(!!observer?.position));
      u.uSpeed.value=speedSources.has(d.id)?speed:1;
      u.uCrowd.value=1/Math.sqrt(Math.max(1,instances.length));
      u.uTime.value=reducedMotion?0:(tick-d.createdTick)/60;
      u.uStill.value=Number(reducedMotion);
      u.uFall.value=d.state==='COLLAPSING'?clamp((tick-d.collapseTick)/12):0;
      const forming=d.state==='FORMING'?clamp((tick-d.createdTick)/Math.max(1,def.formation)):1;
      u.uGrowth.value=reducedMotion ? (d.state==='FORMING'?.4:1) : forming*(1-u.uFall.value);
      u.uOwner.value=ownerGlyph(d.ownerId);
      u.uIntegrity.value=clamp(d.integrity/def.integrity);
      u.uContest.value=Number(d.state==='CONTESTED'||contests.has(d.id));
      u.uMute.value=d.state==='SUPPRESSED'?1:muted.has(d.id)?.55:0;
      u.uLink.value=Number(d.conflict?.type==='fuse'||links.has(d.id));
      u.uMark.value=changed.has(d.id)?(reducedMotion?1:1-(tick-changed.get(d.id))/24):0;
      u.uCharge.value=d.anchor?clamp(d.anchor.integrity/def.integrity):0;
      syncSignals(mesh,d,observer,edges?.get(d.id));
      u.uSide.value=mesh.children[0].material.uniforms.side.value;
      if(d.anchor) u.uAnchor.value.fromArray(d.anchor.position).sub(mesh.position)
        .applyAxisAngle(up,-yaw).divide(mesh.scale);
    }
    for (const id of this.views.keys()) if(!keep.has(id)) this.retire(id);
    if(this.views.size) packSignals(this.views);
  }
  retire(id){
    const {mesh}=this.views.get(id);
    mesh.removeFromParent();
    mesh.traverse(node=>{node.geometry.dispose();node.material.dispose();});
    this.views.delete(id);
  }
  dispose(){
    for(const id of this.views.keys()) this.retire(id);
  }
}
