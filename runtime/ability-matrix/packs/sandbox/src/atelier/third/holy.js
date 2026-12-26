import { holySurface } from '../surfaces/holy.js';
import { spell, phase, pulse, TAU, sin, cos } from './brush.js';

const pearl=['#ffe9a0','#fffbf0','#ffae68','#ffd9a0'];

// HOLY reads as radiance and reverence before it reads as an object: a nimbus
// of two wheeling rings with a four-point star, and a pillar of light (two
// nested additive columns) standing from the floor. Every holy Atelier cast
// crowns its working with these so it cannot be mistaken for a scroll, a
// staircase or a pair of scales on their own.
const crown=(b,t,x,y,z,r,k=1)=>{
  if(k<=.01)return;
  const bob=.05*sin(t*5+x);
  b.ring(x,y+bob,z,r*k,1);
  b.ring(x,y+bob,z,r*k*.93,0);
  b.ring(x,y+bob+r*.12,z,r*k*.7,0,Math.PI/2+.34*sin(t*2.6+z),t*1.7);
  b.star(x,y+bob+r*.2,z,r*.5*k,1);
};
const pillar=(b,x,z,h,w,k,y0=0)=>{
  if(k<=.01)return;
  b.put('veil',x,y0+h/2*k,z,w*k,h/2*k,w*k,0);
  b.put('veil',x,y0+h/2*k,z,w*.42*k,h/2*k,w*.42*k,1);
};
const motes=(b,t,x,z,r,h,n,k=1)=>{
  if(k<=.01)return;
  for(let j=0;j<n;j++){
    const a=j*2.399+t*.35,rise=(j*.173+t*.31)%1;
    b.star(x+r*Math.sin(a)*(.35+.65*((j*.37)%1)),.12+rise*h,z+r*Math.cos(a)*(.35+.65*((j*.37)%1)),.07*k*(1-rise*.6),j%3?0:1);
  }
};
// Hero silhouette for the Living Rubric: a tall winged halo standing at the
// head of the scroll with a fan of feathers and flanking pillars of light.
const wingedHalo=(b,t,z,k)=>{
  if(k<=.01)return;
  // Keep the crown and all three pillars below four metres, even at
  // full extension. Spread the feathers across the manuscript instead.
  const span=k;
  k*=.56;
  const y=3.1*k+.6,beat=.04*sin(t*6);
  b.ring(0,y,z,2.15*k,1,0);b.ring(0,y,z,2.0*k,0,0);b.ring(0,y,z,1.5*k,2,0,t*.8);
  b.star(0,y,z,1.0*k,1);
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const a=.18+j*.28+beat,len=(2.65-j*.23)*span;
    const x0=s*.55,y0=y-.55-j*.02;
    b.stick(x0,y0,z,x0+s*len*cos(a*.8),y0+len*sin(a)*.9-.3*j*k,z,.2-.018*j,j%2?0:1);
    b.stick(x0,y0+.04,z,x0+s*len*.92*cos(a*.8),y0+.04+len*.92*sin(a)*.9-.3*j*k,z,.07,1);
  }
  for(const s of [-1,1]){
    pillar(b,s*1.8,z,7.5,.5,k*.85);pillar(b,s*2.95,z,5.5,.38,k*.7);
  }
  pillar(b,0,z,9.5,1.1,k*.7);
  b.put('veil',0,y,z,1.9*k,1.9*k,.18,0);
};
function holy(id,label,hint,cast,range,radius,duration,paint) {
  return spell({id,label,hint,element:'holy',contactScale:.61,cast,range,radius,duration},pearl,paint);
}

// FIAT rises from the manuscript one capital at a time. Coordinates are a
// pen path in the letter plane, tilted toward the reading edge of the scroll.
const capitals = [
  [[[-.46,0],[-.46,1],[.49,1]],[[-.46,.54],[.30,.54]]],
  [[[-.34,0],[.34,0]],[[0,0],[0,1]],[[-.34,1],[.34,1]]],
  [[[-.50,0],[0,1],[.50,0]],[[-.30,.41],[.30,.41]]],
  [[[-.53,1],[.53,1]],[[0,1],[0,0]]]
];
export const holies=[
  holy('pilgrimstairs','Pilgrim Stair','Five votive steps rise in procession. Each landing consecrates a separate patch of ground.','line',18,1.65,2.45,(b,t,d,hit)=>{
    for(let i=0;i<5;i++){
      const k=.07+i*.135,show=phase(t,k,k+.1),z=(i+1)*d/5;
      if(!show)continue;
      const lift=pulse(t,k,k+.24),y=.15+i*.21+.51*lift;
      const xOffset=.79*sin(i*.99-.75);
      b.pose(xOffset,0,0);
      b.put('monolith',0,y*show,z,2.35,.27,d*.15,0);
      b.put('bronze',0,y*show+.152,z,1.58,.041,d*.105,2);
      b.put('pinholeprint',0,y*show+.179,z,.55,1,.47,0);
      b.put('gem',0,y*show+.163,z,.24,.028,.34,1);
      b.put('veil',0,y+.19,z,.48,.08,.43,0);
      b.stick(-1.12,y*show+.13,z+d*.071,1.12,y*show+.13,z+d*.071,.04,1);
      for(const x of [-.98,.98]){
        b.put('orb',x,y+.18,z,.17,.075,.17,2);
        b.put('bar',x,y+.32,z,.085,.41,.085,1);
        b.put('veil',x,y+.63,z,.13,.23,.13,2);
        b.put('gem',x,y+.61+.035*sin(t*13+i),z,.065,.13,.065,2);
      }
      const lit=show*(.45+.55*lift);
      pillar(b,0,z,2.5+i*.25,.42,lit,y);
      crown(b,t,0,y+2.05+.12*i,z,.5+.07*i,lit);
      motes(b,t+i,0,z,.9,2.1,5,lit);
      const beat=pulse(t,k,k+.23);
      if(beat>0){
        b.put('prism',0,y+.25,z,.14,.24,.60,2,-.35);
        b.put('pinholeprint',0,.055,z,.44+.91*beat,1,.43+.74*beat,0);
        b.stick(-1.07,.09,z, -1.07,y+.07,z,.052,0);
        b.stick(1.07,.09,z, 1.07,y+.07,z,.052,0);
      }
      if(t>=k+.072&&t<k+.2)hit(i,xOffset,z,1.65);
    }
  }),
  holy('mercydoors','Doors of Mercy','A pointed arch opens over the target. Its two heavy leaves swing shut and strike the threshold.','zone',19,2.6,2.7,(b,t,d,hit)=>{
    const open=phase(t,.1,.36)*(1-phase(t,.55,.67)),h=3.04*phase(t,0,.18),w=1.48;
    for(const s of [-1,1]){
      b.stick(s*w,0,0,s*w,h,0,.135,0);
      b.stick(s*w,h,0,0,h+.73,0,.13,1);
      const a=s*open*1.35,x=s*w-s*cos(a)*w*.5,z=-Math.abs(sin(a))*w*.5;
      b.put('door',x,.14,z,-s*w*.95,h*.84,1,2,0,-a);
      for(let j=0;j<4;j++){
        const local=(j-1.5)*w*.19,xx=x+local*cos(a),zz=z+local*sin(a)-.12;
        b.stick(xx,.28,zz,xx,h*.72,zz,.032,0);
      }
      for(let j=0;j<3;j++){
        const u=(j-1)*.28,xx=x+u*cos(a),zz=z+u*sin(a)-.10;
        b.put('prism',xx,h*.79,zz,.21,.31,.13,j%2?3:2,0,-a);
      }
      b.stick(x,.28,z,x,h*.85,z,.045,1);
      for(let j=0;j<3;j++){
        const q=(j+1)*h*.22;
        b.put('gem',x,q,z-.13,.24,.32,.07,0,0,-a);
      }
      b.put('gem',x,h*.52,z-.14,.11,.23,.11,0);
    }
    // Two nested pointed arches and a pierced quatrefoil crown the tympanum.
    if(h>.1){
      for(const side of [-1,1])for(let j=0;j<5;j++){
        const u=j/5,v=(j+1)/5,x=side*w*(1.-u),xx=side*w*(1.-v);
        const y=h+.73*u+.18*sin(Math.PI*u),yy=h+.73*v+.18*sin(Math.PI*v);
        b.stick(x,y,-.08,xx,yy,-.08,.075,0);
        b.stick(x*.84,y-.17,-.08,xx*.84,yy-.17,-.08,.045,3);
      }
      for(let j=0;j<4;j++){
        const a=j*TAU/4;
        b.put('hoop',.14*cos(a),h+.17+.14*sin(a),-.12,.17,.17,.17,3);
      }
    }
    b.ring(0,.04,0,1+1.65*phase(t,.59,.79),0);
    // Light pours through the opened leaves; a nimbus and star crown the arch.
    pillar(b,0,.35,h*1.4,.95,open*.9+.1*phase(t,0,.2));
    pillar(b,0,-.2,h*1.9,1.3,.55*open);
    crown(b,t,0,h+1.45,0,1.05,phase(t,.08,.3)*(1-.5*phase(t,.8,.95)));
    motes(b,t,0,0,1.9,h+.8,10,open+.25*phase(t,.5,.8));
    const ray=pulse(t,.58,.83);
    b.put('pinholeprint',0,.066,.35,1.52*open,1,1.42*open,3);
    b.put('veil',0,h*.43,0,.27*open+.03,h*.39,.27,0);
    b.put('gem',0,2,0,.24*ray,2.7*ray,.24*ray,1);
    if(t>.59){
      const travel=phase(t,.60,.79),evaporate=1-phase(t,.82,.95);
      for(let j=0;j<9;j++){
        const angle=(j-4)*.33,R=2.66*travel,x=R*sin(angle),z=R*cos(angle);
        b.stick(x*.55,.12,z*.55,x,.12+.20*evaporate,z,.066*evaporate,j%2?0:3);
        b.put('gem',x,.14,z,.13*evaporate,.24*evaporate,.14*evaporate,1);
      }
    }
    if(t>.625&&t<.75) hit('threshold',0,0,2.6);
  }),
  holy('livingrubric','Living Rubric','A scroll unrolls over the floor. Four illuminated letters come alive in reading order.','line',19,1.75,2.5,(b,t,d,hit)=>{
    const len=d*phase(t,.04,.5);
    b.put('slab',0,.1,len/2,2.7,.065,len,0);
    b.put('manuscript',0,.143,len/2,1.31,1,len/2,0);
    b.put('bar',0,.22,.15,.22,3.05,.22,2,0,0,Math.PI/2);
    b.put('bar',0,.29,len,.24,3.15,.24,2,0,0,Math.PI/2);
    for(const side of [-1,1])b.stick(side*1.18,.15,0,side*1.18,.15,len,.035,2);
    wingedHalo(b,t,len,phase(t,.22,.5)*(1-.4*phase(t,.88,.98)));
    for(let i=0;i<4;i++){
      const z=d*(i+1)/4-.5;if(z>len)continue;
      const k=.24+i*.13,glow=pulse(t,k,k+.29),h=.17+glow*1.45;
      for(const stroke of capitals[i]){
        for(let j=1;j<stroke.length;j++){
          const [x,v]=stroke[j-1],[X,V]=stroke[j];
          b.stick(x*1.30,.19+v*(h-.17),z-.48+v*.98,
            X*1.30,.19+V*(h-.17),z-.48+V*.98,.078,2);
        }
      }
      for(const side of [-1,1]){
        b.put('gem',side*.89,.18,z,.13,.036,.28,2);
        b.stick(side*.83,.185,z+.48,side*.96,.185,z+.68,.032,3);
      }
      b.put('veil',0,h+.16,z,.72*glow,1.0*glow,.44*glow,0);
      b.star(0,h+.28,z,glow*.56);
      pillar(b,0,z,3.6,.72,.42+.58*glow);
      crown(b,t,0,h+1.4,z,.91,.45+.55*glow);
      b.ring(0,.2,z,1.55*(.5+.5*glow),1);b.ring(0,.21,z,1.42*(.5+.5*glow),0);
      motes(b,t+i,0,z,.95,2.4,4,.3+.7*glow);
      if(t>k+.035&&t<k+.2)hit(i,0,z,1.75);
    }
  }),
  holy('vesperscales','Vesper Scales','Twin pans take turns descending beside the mark. Stand the aim point between two targets.','zone',18,3.3,2.6,(b,t,d,hit)=>{
    const swing=.49*pulse(t,.17,.51)-.58*pulse(t,.48,.85);
    b.stick(0,.08,0,0,3.58,0,.102,0);b.star(0,3.84,0,.49,1);
    b.ring(0,.06,0,.69,0);
    pillar(b,0,0,3.4,.55,phase(t,0,.14));
    crown(b,t,0,4.55,0,.9,phase(t,.04,.22));
    motes(b,t,0,0,.8,3.6,6,phase(t,0,.2));
    for(const s of [-1,1]){
      const x=s*2*cos(swing),y=3.26+s*2*sin(swing);
      b.stick(0,3.26,0,x,y,0,.088,0);
      for(let j=0;j<3;j++){
        const a=TAU*j/3;
        b.stick(x,y,0,x+.74*cos(a),y-1.62,.74*sin(a),.033,1);
      }
      for(let j=0;j<3;j++){
        const q=j*TAU/3;
        b.put('gem',x+.33*cos(q),y-1.45,.33*sin(q),.17,.29,.17,j===1?2:3);
      }
      b.put('chalice',x,y-1.82,0,.82,.35,.82,0);
      b.ring(x,y-1.63,0,.8,2);
      b.put('veil',x,y-1.42,0,.47,.17,.47,0);
      crown(b,t,x,y-.55,0,.72,phase(t,s<0?.1:.43,s<0?.3:.62)*(1-phase(t,.85,.97)));
      b.put('rim',x,y-.14,0,.16,.21,.16,2,0);
      b.put('bronze',0,3.26,0,.43,.47,.39,0,0,0,swing);
      if((s<0&&t>.28&&t<.43)||(s>0&&t>.59&&t<.76)){
        b.ring(x,.06,0,1.38,3);hit(s,x,0,1.56);
      }
    }
  }),
  holy('brimminggrail','Brimming Grail','A chalice fills, spills over its lip and sends a circular wave of benediction out from its foot.','zone',20,3.65,2.6,(b,t,d,hit)=>{
    b.put('orb',0,.18,0,.81,.19,.81,0);b.put('bar',0,.65,0,.14,.96,.14,0);
    b.put('chalice',0,1.10,0,1.06,1.02,1.06,0);
    b.ring(0,2.10,0,1.04,2);
    pillar(b,0,0,3.48,.65,phase(t,.04,.3),.88);
    crown(b,t,0,3.35,0,1.12,phase(t,.06,.34)*(1-.6*phase(t,.88,.98)));
    motes(b,t,0,0,1.2,3.4,8,phase(t,.06,.4));
    for(const side of [-1,1]){
      b.put('rim',side*.91,1.68,0,.31,.39,.31,2,0,0,side*.22);
    }
    b.put('orb',0,1.2+phase(t,.08,.44)*.82,0,.89,.1,.89,3);
    const spill=phase(t,.30,.64),drain=1-phase(t,.78,.94);
    let x=.88,y=2.03,z=.22;
    for(let j=1;j<=14;j++){
      const u=j/14*spill,X=.88+1.01*u,Y=2.03+.85*u-2.75*u*u,Z=.22+.52*u;
      const width=(.095+.065*u)*drain;
      b.stick(x,y,z,X,Y,Z,width,3);
      b.stick(x-.04,y,z-.025,X-.04,Y,Z-.025,width*.31,1);
      x=X;y=Y;z=Z;
    }
    if(t>.57){
      const R=.18+3.14*phase(t,.57,.86);
      b.ring(1.89,.11,.74,R,3);
      b.put('lanternprint',1.89,.055,.74,R*.88,1,R*.88,3);
      b.put('veil',1.89,.18,.74,.45,.23,.45,3);
      for(let i=0;i<18&&t<.88;i++){
        const a=i*TAU/18;hit('wash',1.89+R*cos(a),.74+R*sin(a),.78);
      }
    }
  })
 ].map(spell => holySurface({...spell,reliefScale:({pilgrimstairs:.42,livingrubric:.38,mercydoors:.56})[spell.id]}));
