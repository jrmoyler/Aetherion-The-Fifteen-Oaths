import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three';
import { outline } from './spatial.js';

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const arch = t => sin(PI * t);
const tip = t => 1 - .996 * t;
const pod = t => Math.sqrt(Math.max(0, arch(t)));
const flat = () => 1;

// Each relief is written in the local frame of a perimeter station. Sweep
// samples return [tangent, altitude, normal]. The mould can tilt, bifurcate
// or close on itself. Adjacent strips share vertices inside the same batch.
function carve(element, i, sweep) {
  const side = i % 2 ? -1 : 1;
  const loop = (r, height, tilt, w, z = 0) =>
    sweep(24, 4, t => [r*cos(t*tau),height+r*sin(t*tau)*cos(tilt),z+r*sin(t*tau)*sin(tilt)], w, flat);
  const pearl = (x,y,z,r) => sweep(6, 7, t => [x,y+(2*t-1)*r,z], r, pod);
  switch (element) {
    case 'fire': // opposing tongues curl around a suspended clinker
      for (const j of [-1,0,1]) sweep(12,5,t => [
        j*.23*tip(t) + .22*sin(6*t+j)*t, t*(1.4-.58*Math.abs(j)), .2*arch(t+j*.2)
      ], j ? .115 : .18, t => tip(t)*(.8+.4*sin(5*t)));
      pearl(.08,1.49,.1,.055);
      break;
    case 'frost':
      for (const j of (i%3===0 ? [-1,0,1] : [0,side])) {
        sweep(4,5,t => [j*.46*t, t*(1.36-.65*Math.abs(j)), -.22*t], .16, t => t < .7 ? 1-.36*t : tip(t)*2);
        for (const k of [-1,1]) sweep(2,4,t=>[j*.2+k*.17*t,.4+.28*t,-.1],.047,tip);
      }
      break;
    case 'storm':
      for (const j of [-1,1]) {
        sweep(5,5,t=>[j*.23,.73*t,.05],.047,flat);
        pearl(j*.23,.76,.05,.09);
        sweep(8,3,t=>[j*.23*tip(t)+.09*sin(38*t+j)*arch(t),.76+.7*t,.12*sin(15*t)*arch(t)],.04,tip);
      }
      break;
    case 'water':
      for (let j=0;j<4;j++) sweep(16,5,t=>[
        -.67+1.35*t+.12*sin(t*tau),(.25+.15*j)*arch(t)+.12,.14*j+.14*cos(t*tau)
      ],.095,t=>pod(t)*(.5+t));
      pearl(.38,.89,.11,.08);
      break;
    case 'earth':
      for(let j=-1;j<=1;j++) sweep(5,6,t=>[j*.32+.13*t,(1-.43*Math.abs(j))*t,.08*j],
        .22,t=>t<.9 ? 1 : .79);
      break;
    case 'crystal':
      for(const j of [-1,1]) {
        sweep(4,4,t=>[j*.38*arch(t),1.46*t,.22*side*t],.12,pod);
        sweep(2,4,t=>[j*.48,.65+.4*t,0],.105,pod);
      }
      sweep(2,5,t=>[0,.35+.81*t,.1],.19,pod);
      break;
    case 'wind':
      for(let j=0;j<3;j++) sweep(16,4,t=>[
        1.66*t-.83,.04+t*(.51+.27*j)+.21*arch(2*t),.42*sin(t*4+.52*j)
      ],.066,pod);
      break;
    case 'sound':
      for(let j=-4;j<=4;j++) sweep(3,5,t=>[j*.13,.1+t*(.6+.43*cos(j*1.7+i)),0],.048,flat);
      break;
    case 'nature':
      sweep(12,5,t=>[.16*sin(5*t),1.23*t,.11*sin(8*t)],.079,tip);
      for(let j=1;j<=6;j++) {
        const f=j*.13, s=j%2?1:-1;
        sweep(7,4,t=>[.16*sin(5*f)+s*t*.45,.16+f+.36*t+.11*arch(t),.11*sin(8*f)+.13*arch(t)],.138,arch,.28);
      }
      for(let j=0;j<5;j++) sweep(5,4,t=>[-.16+.21*t*cos(tau*j/5),1.23+.24*t,.11+.21*t*sin(tau*j/5)],.09,arch);
      break;
    case 'poison':
      for(let j=0;j<3;j++) {
        const x=(j-1)*.29,h=.46+.42*sin(i+j*1.8);
        sweep(7,6,t=>[x*t,h*t,0],.13,t=>.4+.68*t**3);
        pearl(x,h+.07,0,.182);
        pearl(x,h+.39,.05,.046);
      }
      break;
    case 'light':
      for(let j=-3;j<=3;j++) sweep(3,3,t=>[.16*j*t,(1.56-.26*Math.abs(j))*t,0],.05,pod);
      loop(.35,.6,0,.028);
      break;
    case 'holy':
      for(let j=1;j<=5;j++) for(const s of [-1,1])
        sweep(8,4,t=>[s*t*(.32+.075*j),.11*j+t*(.24+.11*j),.15*arch(t)],.087,arch,.45);
      loop(.24,1.3,1.18,.037);
      break;
    case 'cosmic':
      pearl(0,.73,0,.2);
      loop(.5,.73,1.26,.026);
      loop(.5,.73,-.53,.021);
      pearl(-.5,.73,0,.079);
      pearl(0,.73+.5*cos(-.53),.5*sin(-.53),.059);
      break;
    case 'gravity':
      // Suspended ballast, paired with the descending field lines.
      for(let j=0;j<3;j++) {
        const y=.2+j*.41;
        sweep(2,5,t=>[.09*j,y+.28*t,.066*j],.26-.043*j,pod);
      }
      break;
    case 'shadow':
      for(const s of [-1,1]) sweep(14,5,t=>[
        side*(.52*t*t-.31*arch(t))+.13*s, t*(1.11+.34*s), .26*sin(5*t)
      ],.21,t=>tip(t)*(.63+.44*arch(t)));
      break;
    case 'void':
      for (const s of [-1,1]) sweep(16,3,t=>[.4*s*cos(t*PI),.62+.57*s*sin(t*PI),.22*s],.121,pod);
      sweep(2,4,t=>[0,.15+.94*t,0],.07,pod);
      break;
    case 'blood':
      for (const s of [-1,1]) sweep(8,5,t=>[.35*s*arch(t),.64*t,.08*sin(6*t)],.071,tip);
      sweep(12,8,t=>[0,.49+.81*t,0],.206,t=>pod(t)*1.73*tip(t));
      pearl(.26,.97,0,.051);
      break;
    case 'arcane':
      for (const s of [-1,1]) {
        sweep(4,4,t=>[s*.47*cos(t*tau),.73+s*.67*sin(t*tau),s*.12],.046,flat);
        sweep(3,3,t=>[s*.44*cos(t*tau+PI/2),.73+s*.44*sin(t*tau+PI/2),0],.035,flat);
      }
      pearl(0,.73,0,.078);
      break;
    case 'illusion':
      for(let j=-1;j<=1;j++) sweep(18,4,t=>[
        .48*cos(t*tau)+j*.19,.65+.49*sin(2*t*tau),.32*sin(t*tau)+j*.11
      ],.052,flat);
      break;
    case 'time':
      for(const s of [-1,1]) {
        loop(.28,.7+.54*s,PI/2,.045);
        sweep(6,6,t=>[0,.7+s*.51*t,0],.23,t=>.14+.86*t*t);
        sweep(3,4,t=>[s*.29,.16+1.08*t,0],.029,flat);
      }
      break;
    case 'motion':
      for(let j=0;j<3;j++) for (const s of [-1,1])
        sweep(4,4,t=>[-.31+j*.39+.29*t,.56+s*.35*tip(t),-.2*t],.082,t=>.51+.49*t);
      break;
    case 'tech':
      for(let j=-2;j<=2;j++) {
        const h=.68+.39*cos(j*1.46);
        sweep(3,4,t=>[.19*j*(t>.4?1:.41),t*h,0],.037,flat);
        sweep(2,4,t=>[.19*j,h+.14*t,0],.085,flat);
      }
      break;
    case 'force':
      for(let j=-1;j<=1;j++) sweep(6,4,t=>[
        .45*cos(t*tau),.65+.52*sin(t*tau),.18*j
      ],j===0?.093:.039,flat);
      sweep(2,4,t=>[0,.66,.5*t-.25],.28,pod);
  }
}

export function reliefGeometry(boundary, element, anchor, detailed = true, definition=null) {
  const positions=[], params=[], indices=[];
  const loops=outline({...boundary,yaw:0}, detailed ? 64 : 32);
  const vertex = (p, role, u, v, phase) => {
    positions.push(...p);
    params.push(role,u,v,phase);
    return positions.length/3-1;
  };
  // Disconnected components can each contain a hole.
  let next=0;
  for(const part of boundary.parts ?? [boundary]){
    const rings=loops.slice(next,next+(part.kind==='ring'?2:1));
    next+=rings.length;
    const [outer,...holes]=rings.map(r=>r.map(([x,,z])=>new Vector2(x,z)));
    const start=positions.length/3;
    for(const ring of rings) for(const p of ring) vertex(p,0,p[0],p[2],0);
    for(const tri of ShapeUtils.triangulateShape(outer,holes)) for(const i of tri) indices.push(start+i);
  }

  function station(center,tangent,size,phase,role) {
    const along=new Vector3(tangent.x,0,tangent.z).normalize();
    const outward=new Vector3(along.z,0,-along.x);
    return (steps,sides,sample,w,profile,flatness=1)=>{
      const base=positions.length/3;
      const stride=detailed? sides : Math.min(sides,4);
      const count=detailed || steps<7 ? steps : Math.ceil(steps*.6);
      const path=Array.from({length:count+1},(_,i)=>{
        const [x,y,z]=sample(i/count);
        return center.clone().addScaledVector(along,x*size).addScaledVector(outward,z*size).add(new Vector3(0,y*size,0));
      });
      for(let k=0;k<=count;k++){
        const t=k/count, width=size*w*profile(t);
        const dir=path[Math.min(k+1,count)].clone().sub(path[Math.max(k-1,0)]).normalize();
        const u=new Vector3().crossVectors(dir,Math.abs(dir.dot(outward))>.94 ? along : outward).normalize();
        const v=new Vector3().crossVectors(dir,u);
        for(let j=0;j<stride;j++){
          const a=j*tau/stride;
          const p=path[k].clone().addScaledVector(u,width*cos(a)).addScaledVector(v,width*sin(a)*flatness);
          const n=vertex(p.toArray(),role,t,j/stride,phase);
          if(k){
            const m=base+k*stride+(j+1)%stride;
            indices.push(n-stride,m-stride,n,m-stride,m,n);
          }
        }
      }
    };
  }

  // Paint short contact occlusion on the floor below each carving. The
  // stamp shares its draw call and never masks an actor's depth silhouette.
  function contact(center,radius,phase){
    const base=positions.length/3;
    for(const x of [-1,1]) for(const z of [-1,1])
      vertex([center.x+radius*x,center.y+.002,center.z+radius*z],4,x,z,phase);
    indices.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  const holes=new Set();
  let cursor=0;
  for(const sub of boundary.parts??[boundary]){
    cursor++;
    if(sub.kind==='ring') holes.add(loops[cursor++]);
  }
  for(const ring of loops) {
    const path=ring.map(p=>new Vector3(...p));
    const lengths=[0];
    for(let i=0;i<path.length;i++){
      const a=path[i], b=path[(i+1)%path.length];
      const end=lengths[i]+a.distanceTo(b);
      lengths.push(end);
      const n=vertex(a.toArray(),1,lengths[i],0,0);
      vertex(b.toArray(),1,end,0,0);
      vertex([a.x,a.y+1.12,a.z],1,lengths[i],1,0);
      vertex([b.x,b.y+1.12,b.z],1,end,1,0);
      indices.push(n,n+1,n+2,n+2,n+1,n+3);
    }
    const winding=Math.sign(ShapeUtils.area(ring.map(([x,,z])=>new Vector2(x,z))));
    const inward=winding*(holes.has(ring)?1:-1);
    const total=lengths.at(-1);
    const stations=Math.min(detailed?14:6,Math.max(3,Math.round(total/(detailed?2.15:4))));
    let k=0;
    for(let j=0;j<stations;j++){
      const d=(j+.5)*total/stations;
      while(k+1<path.length && lengths[k+1]<d) k++;
      const a=path[k], b=path[(k+1)%path.length];
      const center=a.clone().lerp(b,(d-lengths[k])/Math.max(1e-6,lengths[k+1]-lengths[k]));
      const size=Math.min(1,total/stations*.59)*(.81+.17*cos(j*2.39))*(element==="frost"?1+.48*sin(j*7.12):1);
      const tangent=b.clone().sub(a);
      contact(center,size*.91,j);
      // Four-sided chips share the parent draw. Phase is constant across
      // each chip, so fracture never stretches a face between trajectories.
      for(let chip=0;chip<(detailed?5:2);chip++){
        const seed=j*5+chip+1;
        const foot=center.clone().addScaledVector(tangent.clone().normalize(),.66*sin(seed*7.9));
        const w=.035+.045*(1+cos(seed*5.6));
        const n=vertex(foot.toArray(),8,0,0,seed);
        vertex([foot.x+w,foot.y+.04,foot.z+w],8,.2,1,seed);
        vertex([foot.x-w,foot.y+.06,foot.z+w],8,.3,0,seed);
        vertex([foot.x,foot.y+2*w,foot.z-w],8,1,1,seed);
        indices.push(n,n+1,n+2,n,n+3,n+1,n,n+2,n+3,n+1,n+3,n+2);
      }
      if(detailed){
        // The feet transition into roots, striated fans, scree or mechanical
        // braces instead of ending abruptly above the surface.
        const base=station(center,tangent,size,j*2.39,5);
        const reach=Math.min(1,boundary.r*.35);
        if(['nature','poison','blood','shadow','void'].includes(element)){
          for(const k of [-1,0,1]) base(9,4,t=>[
            k*.63*t+.14*sin(8*t+k+j)*arch(t),.036+.14*arch(2*t)**2,
            inward*reach*t*(1.34+.36*cos(j+k))
          ],.104,tip);
        } else if(['frost','earth','crystal','fire'].includes(element)){
          for(let k=-2;k<=2;k++) {
            const dx=.27*k, dz=.18+.22*(1+sin(j+2*k));
            const height=(element==='earth'?.33:.19)*(.7+.38*cos(k+j));
            base(3,5,t=>[dx*(1+.3*t),height*t,inward*reach*(dz+.24*t)],
              .16,t=>t<.9?1-.32*t:.42);
          }
        } else if(['water','wind','cosmic','illusion','motion'].includes(element)){
          for(let k=0;k<2;k++) base(12,4,t=>[
            1.9*t-.95,.055+.069*arch(t),inward*reach*(.18+.14*k+.41*arch(t))
          ],.061,pod,.56);
        } else {
          for(const k of [-1,1]) base(4,4,t=>[
            k*(.17+.22*t),.045+.06*arch(t),inward*reach*t*.95
          ],.084,tip);
          base(6,6,t=>[0,.11*t,0],.32,t=>1-.18*t);
        }
      }
      carve(element,j,station(center,tangent,size,j*2.39,2));
    }
  }
  // Secondary forms carry the characteristic direction and height of each
  // topology. The local station's third coordinate points along negative Z.
  // Always keep player and targeting clearance through the central lane.
  const {kind,r,inner=r/2,length=2*r,width=2*r,angle=PI/2}=boundary;
  const origin=new Vector3(), east=new Vector3(1,0,0);
  function trace(phase,path,w,steps=24,profile=pod){
    const sweep=station(origin,east,1,phase,6);
    sweep(steps,3,t=>{
      const [x,y,z]=path(t);
      return [x,y,-z];
    },w,profile);
  }
  function sail(phase,path,steps=20){
    const count=detailed?steps:Math.ceil(steps/2);
    for(let i=0;i<=count;i++){
      const t=i/count;
      const n=vertex(path(t,0),7,t,0,phase);
      vertex(path(t,1),7,t,1,phase);
      if(i)indices.push(n-2,n-1,n,n,n-1,n+1);
    }
  }
  if(kind==='sphere'&&element==='gravity'){
    // Use the horizontal projection of the registered gravity offset to
    // orient descending paths. The upper envelope follows the actual r.
    const [gx,gy,gz]=definition?.rules?.find(rule=>rule.channel==='gravityVector')?.value??[3,-4,0];
    const tilt=Math.atan2(gz,gx)+(boundary.yaw??0);
    const axis=(s,y,q)=>[s*cos(tilt)-q*sin(tilt),y,q*cos(tilt)+s*sin(tilt)];
    for(let i=-2;i<=2;i++){
      const z=i*r*.38,rad=Math.sqrt(r*r-z*z);
      trace(i,t=>axis(rad*sin(PI*t*.5),rad*cos(PI*t*.5),z),.037,24,flat);
      const pull=Math.min(.87,Math.hypot(gx,gz)/Math.max(.1,Math.abs(gy)));
      trace(i+.34,t=>axis(rad*(-.42+pull*t*t),rad*.86*(1-t),z),.054);
    }
  }
  if(kind==='hemisphere' && element==='sound'){
    // Latitude strings carry the wave front up from the receiver array.
    for(let j=1;j<=3;j++){
      const y=r*j*.295,rad=Math.sqrt(r*r-y*y);
      for(let i=0;i<4;i++) trace(i+j*.34,t=>{
        const a=(i+.055+.89*t+j*.21)*PI/2;
        return [rad*cos(a),y+.043*sin(5*PI*t),rad*sin(a)];
      },.035,16);
    }
    for(let i=0;i<4;i++) trace(i,t=>{
      const a=i*PI/2;
      return [r*cos(a)*cos(t*PI/2),r*sin(t*PI/2),r*sin(a)*cos(t*PI/2)];
    },.027);
  }
  if(kind==='hemisphere' && element==='arcane'){
    for(let i=0;i<6;i++){
      const vault=(t,h)=>{
        const a=i*PI/3+1.66*t+h*.24*arch(t);
        return [r*cos(a)*cos(t*PI/2),r*sin(t*PI/2),r*sin(a)*cos(t*PI/2)];
      };
      sail(i,vault);
      trace(i,t=>vault(t,0),.039);
    }
    for(let i=0;i<2;i++) trace(i,t=>{
      const a=t*tau,rad=r*(.16+.08*i);
      return [rad*cos(a),r*(.975-.038*i),rad*sin(a)];
    },.032,28,flat);
  }
  if(kind==='cone'){
    if(element==='fire'){
      for(let j=0;j<5;j++) sail(j,(t,h)=>{
        const a=((j+t)/5-.5)*angle;
        const span=r-.42*arch(t)*h;
        return [span*sin(a),h*(.21+1.25*arch(t)),span*cos(a)];
      });
      for(let i=-3;i<=3;i++) trace(i,t=>{
        const a=i*angle*.124+.05*sin(17*t+i)*arch(t);
        return [r*t*sin(a),.046+.044*arch(t),r*t*cos(a)];
      },.065);
    }
    if(element==='light'){
      for(let i=-3;i<=3;i++){
        const a=i*angle/6;
        sail(i,(t,h)=>[r*t*sin(a),.11+h*(.6+1.74*t),r*t*cos(a)]);
        trace(i,t=>[r*t*sin(a),.11+.18*t,r*t*cos(a)],.034);
      }
    }
  }
  if(kind==='corridor'){
    if(element==='storm'){
      for(let j=0;j<3;j++) trace(10+j,t=>[
        width*(t-.5)*.94,.67+arch(t)*(.35+.15*sin(t*58+j)),
        length*(j+1)/4+.21*sin(83*t+j)*arch(t)
      ],.054,26);
    }
    if(element==='wind'){
      for(const side of [-1,1]) trace(8+side,t=>[
        side*(.44+.23*sin(t*9)),.046+.09*arch(t),length*t
      ],.041,32);
    }
    for(const side of [-1,1]){
      if(element==='storm'){
        for(let j=0;j<4;j++) trace(j,t=>[
          side*width*(.465+.025*sin(t*83)*arch(t)),
          .67+.33*arch(t)+.24*arch(t)*sin(42*t+j),
          length*(j+t)/4
        ],.045,16);
      } else if(element==='wind'){
        for(let j=0;j<3;j++) trace(j,t=>[
          side*width*(.32+.055*j+.05*sin(8*t+j)),
          .11+(.25+.36*j)*t+.15*arch(t*3),length*t
        ],.075,36);
      }
    }
  }
  if(kind==='capsule'){
    for(const side of [-1,1]){
      if(element==='water'){
        for(let i=0;i<3;i++) sail(i,(t,h)=>[
          side*r*(.58+.14*i+.043*sin(t*13+i)-.12*h),
          .033+h*(.2+.21*i+.15*cos(17*t+i)),length*(t-.5)
        ],28);
      } else if(element==='shadow'){
        for(let j=0;j<7;j++) sail(j,(t,h)=>[
          side*r*(.92-.25*t),h*arch(t)*(.71+.7*sin(j)**2),length*((j+t)/7-.5)+.51*h
        ],9);
      } else if(element==='motion'){
        for(let j=0;j<3;j++) trace(j,t=>[
          side*r*(.55+.16*j),.075+.11*j,length*(t-.5)
        ],.048,8);
        for(const end of [-1,1]) trace(1,t=>[
          r*cos(PI*t),.14+.28*arch(t),end*(length/2+r*sin(PI*t))
        ],.069);
      }
    }
  }
  if(kind==='ring'){
    const count=element==='holy'?8:11;
    for(let j=0;j<count;j++){
      if(element==='holy') trace(j,t=>{
        const a=(j+.5)*tau/count;
        return [cos(a)*(inner+(r-inner)*t),.06+.14*arch(t),sin(a)*(inner+(r-inner)*t)];
      },.046,10);
      if(element==='void') sail(j,(t,h)=>{
        const a=(j+t)*tau/count+.16*h;
        return [(inner+.46*h)*sin(a),h*(.32+arch(t)),(inner+.46*h)*cos(a)];
      });
    }
  }
  if(kind==='composite' && element==='cosmic'){
    for(const part of boundary.parts){
      const [x,y,z]=part.offset??[0,0,0];
      for(const k of [-1,1]) trace(k,t=>[
        x+.26*k*arch(t),y+part.r*.89*arch(t),z+part.r*.88*cos(t*PI)
      ],.047);
    }
  }
  if(kind==='terrain' && element==='nature'){
    const [dx,dz]=boundary.slope??[0,0];
    for(let j=0;j<9;j++){
      const root=(t,branch)=>{
        const a=j*tau/9+.16*sin(t*8+j)+branch*(t-.57)*.41;
        const x=r*t*cos(a),z=r*t*sin(a);
        return [x,x*dx+z*dz+.046+.077*arch(t*4)**2,z];
      };
      trace(j,t=>root(t,0),.132,26,tip);
      for(const s of [-1,1]) trace(j,t=>root(.57+.38*t,s),.068,10,tip);
    }
  }
  if(kind==='terrain'&&element==='frost'){
    const [dx,dz]=boundary.slope??[0,0];
    for(let j=0;j<9;j++) trace(j,t=>{
      const a=j*tau/9+.058*sin(43*t+j);
      const x=r*(1-.62*t)*cos(a),z=r*(1-.62*t)*sin(a);
      return [x,x*dx+z*dz+.031,z];
    },.079,9,tip);
  }
  if(kind==='cylinder'){
    if(element==='poison') for(let i=0;i<9;i++) sail(i,(t,h)=>{
      const a=(i+t)*tau/9,rad=r*(.87+.09*h);
      return [rad*sin(a),(.41+.67*arch(t))*h,rad*cos(a)];
    });
    if(element==='time') for(let i=0;i<12;i++) trace(i,t=>{
      const a=i*tau/12;
      const span=r*(1-(i%3===0?.41:.21)*t);
      return [span*cos(a),.04,span*sin(a)];
    },i%3===0?.066:.037,5,flat);
  }
  if(kind==='box'){
    for(const side of [-1,1]){
      if(element==='earth') for(let i=0;i<3;i++) trace(i,t=>[
        width*(t-.5),.04+.17*i+.11*arch(t*6)**2,side*(length*.5-.29+.11*i)
      ],.132,24,flat);
      if(element==='tech') for(let i=-1;i<=1;i++) trace(i,t=>[
        side*width*(.5-.33*t),.065,length*(.22*i+.072*Math.min(1,Math.max(0,6*t-2)))
      ],.046,12,flat);
      if(element==='illusion') for(let i=0;i<4;i++) sail(i,(t,h)=>[
        side*width*(.47-.042*h),.12+1.64*h,length*((i+.12+.76*t)/4-.5)
      ],5);
    }
  }
  if(kind==='polygon'){
    const pts=boundary.points;
    for(let j=0;j<pts.length;j++){
      const [x,z]=pts[j], [nx,nz]=pts[(j+1)%pts.length];
      if(element==='crystal'){
        for(const s of [-1,1]) sail(j,(t,h)=>[
          x+((nx-x)*.21*t)*s,h*(1.84-1.29*t),z+(nz-z)*.21*t*s
        ],4);
      }
      if(element==='force') for(let i=0;i<3;i++) trace(i,t=>[
        x+(nx-x)*t,.08+.32*i+.36*arch(t),z+(nz-z)*t+.16*i
      ],.074,12);
      if(element==='blood') for(const s of [-1,1]) trace(j,t=>[
        x*t+.25*s*arch(t*3),.045+.055*arch(t*4)**2,z*t+.22*s*arch(t*4)
      ],.083,18);
    }
  }
  if(anchor){
    const sculpt=station(new Vector3(),new Vector3(1,0,0),1,0,3);
    sculpt(2,6,t=>[0,.17+.79*t,0],.245,pod);
    for(let i=0;i<4;i++) sculpt(6,4,t=>[.32*cos(t*2+i*PI/2),.1+.75*t,.32*sin(t*2+i*PI/2)],.055,tip);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('aRelief',new Float32BufferAttribute(params,4));
  g.setIndex(indices);
  return g;
}
