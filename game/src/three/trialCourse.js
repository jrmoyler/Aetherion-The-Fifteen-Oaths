// World-space brass chronometer, gate threads and the light of your previous run.
// Built on demand, without postprocessing, and reused for the whole course.
import * as T from 'three';
import { wards } from '../../../shared/ward-plan.js';
import { sliver } from './sliver.js';
import { sampleEcho } from '../core/trialEcho.js';

export function createCourse(scene) {
  const root = new T.Group(), dial = new T.Group(), echo = new T.Group();
  root.name = 'All Roads · time trial';
  scene.add(root);
  root.add(dial, echo);
  const surfaces=new Set(), shapes=new Set();
  function paint(color, opacity=1) {
    const m=new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,
      depthWrite:false,toneMapped:false});
    surfaces.add(m);
    return m;
  }
  function add(parent, geometry, material) {
    shapes.add(geometry);
    const mesh=new T.Mesh(geometry,material);
    parent.add(mesh);
    return mesh;
  }
  const gold=paint(0xffd079), glow=paint(0x77ffda,.85), white=paint(0xfffae2), veil=paint(0x41dea8,.11);
  const haze=paint(0x7abffe,.67), outline=paint(0x081c28,.8);
  for(const [inner,outer,material] of [[.78,1.06,outline],[.985,1,gold],[.825,.84,gold],[0,.78,veil]]){
    add(dial,new T.RingGeometry(inner,outer,80),material).rotation.x=-Math.PI/2;
  }
  const sweep=add(dial,new T.RingGeometry(.865,.965,96,1,Math.PI/2),glow);
  sweep.rotation.x=-Math.PI/2;
  const prism=sliver();
  for(const s of [-1,1]){
    const tooth=add(dial,prism,gold);
    tooth.position.set(s*.96,.45,0);
    tooth.scale.set(.07,.47,.07);
    const tip=add(dial,prism,white);
    tip.position.set(s*.96,1,0);
    tip.scale.set(.055,.065,.055);
  }
  const crown=add(dial,prism,gold);
  crown.scale.set(.115,.22,.115);
  const path=new T.InstancedMesh(prism,glow,26);
  path.frustumCulled=false;
  root.add(path);
  const burst=new T.InstancedMesh(prism,gold,24);
  burst.frustumCulled=false; root.add(burst);
  const gem=add(echo,prism,haze);
  gem.scale.set(.18,.48,.18);
  add(echo,new T.TorusGeometry(.33,.013,10,64),haze).rotation.x=.75;
  const pose=new T.Object3D();
  let lastMark=-1,flash=-1;
  const stamp=(mesh,i,x,y,z,k,h=k)=>{
    pose.position.set(x,y,z);pose.scale.set(k,h,k);pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  };
  return {
    update(trial, spec, now, p, deck, reduced, record){
      const point=spec.points[trial.index];
      root.visible=!!point;
      if(!point)return;
      const {site}=wards[trial.n-1], t=(now-trial.startedAt)/1000;
      const ground=site.y+.18+deck;
      const dx=point.x-p.x,dz=point.z-p.z,length=Math.hypot(dx,dz);
      if(lastMark!==trial.index){
        if(lastMark>=0 && !reduced){flash=t;burst.position.set(p.x,p.y,p.z);}
        lastMark=trial.index;
      }
      dial.position.set(point.x,ground,point.z);
      dial.rotation.y=Math.atan2(dx,dz);
      dial.scale.set(point.radius,1,point.radius);
      crown.position.y=2.05+(reduced?0:.11*Math.sin(t*3));
      crown.rotation.y=reduced?0:t;
      const fraction=trial.enteredAt==null||!point.hold?1:T.MathUtils.clamp((now-trial.enteredAt)/point.hold,0,1);
      sweep.geometry.setDrawRange(0,6*Math.round(fraction*96));
      path.count=Math.min(26,Math.max(0,Math.floor((length-point.radius)/.88)));
      for(let i=0;i<path.count;i++){
        const f=(i+.55)/path.count;
        const s=.054+(reduced?0:.023*Math.sin(i-t*5));
        stamp(path,i,p.x+dx*f,ground+.09+.23*Math.sin(f*Math.PI),p.z+dz*f,s,s*.63);
      }
      path.instanceMatrix.needsUpdate=true;
      const a=(t-flash)/.78;
      burst.visible=!reduced && flash>=0 && a>=0 && a<1;
      if(burst.visible){
        for(let i=0;i<burst.count;i++){
          const angle=i*2.4,r=.21+a*(1+i%5*.39);
          stamp(burst,i,Math.cos(angle)*r,.2+(2+i%4*.81)*a-2*a*a,Math.sin(angle)*r,.049*(1-a),.11*(1-a));
        }
        burst.instanceMatrix.needsUpdate=true;
      }
      const q=!reduced && sampleEcho(record,now-trial.startedAt);
      echo.visible=!!q;
      if(q){
        echo.position.set(q.x,q.y+.95,q.z);
        echo.rotation.y=t*2;
      }
    },
    dispose(){
      root.removeFromParent();
      path.dispose();burst.dispose();
      for(const r of [...shapes,...surfaces])r.dispose();
    }
  };
}
