import * as T from 'three';
import { DISTRICTS } from '../../../shared/districts.js';
import { WATCH_MS } from '../../../shared/district-life.js';
import { migration } from '../../../shared/migrations.js';
import { heightAt } from '../../../shared/terrain.js';
import { OATHS } from '../../../shared/oaths.js';

// Local +Z is the beak. Each wing has two joints and a separated row of primaries.
// All visible flights share one draw, including their independent flight phases.
function bird() {
  const points=[], colors=[];
  const ink=[.06,.05,.09], pearl=[1,.95,.84], ash=[.42,.42,.53];
  function tri(a,b,c,dye) { points.push(...a,...b,...c); colors.push(...dye,...dye,...dye); }
  for (const s of [-1,1]) {
    const shoulder=[s*.1,0,.16], hip=[s*.08,0,-.26], head=[0,.12,.39], tail=[0,.05,-.48];
    const wrist=[s*.53,.07,.16], elbow=[s*.45,.04,-.22];
    tri(shoulder,hip,head,pearl); tri(hip,tail,head,ash);
    tri(shoulder,hip,[0,-.08,.05],ash); tri(shoulder,[0,-.08,.05],head,pearl);
    tri(head,[0,.06,.59],[s*.048,.06,.32],ink);
    tri(hip,tail,[s*.16,.02,-.65],ink);
    tri(shoulder,wrist,hip,pearl); tri(hip,wrist,elbow,ash);
    for (let i=0;i<7;i++) {
      const p=i/7, root=t=>[s*(.53-.08*t),.07-.03*t,.16-.38*t];
      const tip=[s*(1.03-.33*p*p),.03,-.03-.41*p];
      tri(root(p),root(p+1/7),tip,i>3?ink:ash);
      tri(root(p),tip,[tip[0]*.99,.025,tip[2]+.058],i>3?ink:ash);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

export function roadFlights(ctx) {
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84});
  const clock={value:0}, beat={value:1};
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,{flightClock:clock,flap:beat});
    shader.vertexShader='uniform float flightClock, flap;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float span = abs(position.x);
      float phase = flightClock*7.4 + float(gl_InstanceID)*2.13;
      float cycle = sin(phase)*.56 + .18;
      transformed.y += flap * (max(0.,span-.12)*cycle + max(0.,span-.52)*.48*sin(phase-.95));
      transformed.x *= 1. - flap*cycle*cycle*smoothstep(.12,1.,span)*.39;
    `);
  };
  const mesh=new T.InstancedMesh(bird(),material,9*DISTRICTS.length);
  mesh.count=0; mesh.frustumCulled=false; mesh.name='All Roads · seasonal flights';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  ctx.scene.add(mesh);
  const pose=new T.Object3D(), faded=new T.Color('#f8ebd2');
  let watch=-1, flights=[];
  function update(dt, player) {
    const state=ctx.net?.you?.districts;
    mesh.count=0;
    if (!player || !state) return;
    if (watch!==state.watch) {
      watch=state.watch;
      flights=DISTRICTS.map(({n,ids})=>{
        const {from,to,count}=migration(n,watch);
        const dx=to[0]-from[0],dz=to[1]-from[1];
        return {from,dx,dz,count,yaw:Math.atan2(dx,dz),color:new T.Color(OATHS[ids[0]-1].palette.accent).lerp(faded,.54)};
      });
    }
    const reduced=ctx.actors?.orbit?.reducedMotion;
    if (!reduced) clock.value+=Math.min(dt,.1);
    beat.value=reduced?0:1;
    const t=T.MathUtils.clamp((ctx.net.serverTime()-state.watchStart)/WATCH_MS,0,1);
    const progress=t*t*(3-2*t);
    for (const {from,dx,dz,yaw,count,color} of flights) {
      const x=from[0]+dx*progress,z=from[1]+dz*progress;
      const range=Math.hypot(player.x-x,player.z-z);
      if (range>=340) continue;
      const y=Math.max(0,heightAt(x,z))+30+14*Math.cos(2*Math.PI*t);
      const scale=(1-T.MathUtils.smoothstep(range,245,340))*.85;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(let i=0;i<count;i++) {
        const row=Math.ceil(i/2), side=(i%2?1:-1)*row*2.6, trail=row*2;
        pose.position.set(x+side*c-trail*s,y+Math.sin(clock.value*1.3+i)*.45+row*.32,z-side*s-trail*c);
        pose.rotation.set(0,yaw,.11*Math.sin(clock.value*.8+i));
        pose.scale.setScalar(scale*(1-(i%3)*.055));
        pose.updateMatrix();
        mesh.setColorAt(mesh.count,color);
        mesh.setMatrixAt(mesh.count++,pose.matrix);
      }
    }
    if(mesh.count) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  return {update, dispose(){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();material.dispose();}};
}
