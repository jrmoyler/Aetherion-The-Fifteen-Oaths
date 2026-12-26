import { gravitySurface } from '../surfaces/gravity.js';
import { spell, phase, pulse, TAU, sin, cos } from './brush.js';
import { GravitySignature } from '../../abilities/gravity/GravitySignature.js';
const iron=['#dfbb99','#fff0b9','#a16fff','#7aa9b3'];
function gravity(id,label,hint,cast,range,radius,duration,paint) {
  return spell({id,label,hint,element:'gravity',contactScale:id==='monolithcascade'?.27:.56,cast,range,radius,duration},iron,paint);
}
/**
 * Bent space under each gravity cast. The Atelier casts are built from a
 * brush kit and know nothing of the sandbox's particle engine, so each one
 * carries a particle-free GravitySignature (sheet, lens, warp) hosted in its
 * own group: a gravity well gold-gridded into the floor that follows the
 * mass, and an Einstein ring of bent light where the cast hangs matter in the
 * air. `at(t, d)` is where the well sits in the cast's local frame.
 */
const BENT = {
  // The moon drags a well along the line; the debris lanes fall into it.
  rochelimit: { at: (t, d) => [0, d * (.07 + .51 * phase(t, .025, .68) + .2 * phase(t, .49, .89))], radius: 3.1, set: { gsDepth: .9, gsRing: .85, gsRingSize: 1.7, gsRingHeight: 1.55, gsCore: .5, gsDisc: .55, gsFlow: .6 } },
  // Plates rise on a long shelf of lifted space, then drop into the floor.
  tidalterrace: { at: (t, d) => [0, d * .5], radius: 3.15, set: { gsDepth: .75, gsRing: 0, gsThroat: .55, gsBowl: .8, gsWell: .14, gsRings: 4, gsSpokes: 10 } },
  // Weight reversed: the sheet bulges up and its lines flow outward.
  inversionrain: { at: () => [0, 0], radius: 3.7, set: { gsDepth: -.85, gsFlow: -.6, gsTwist: -.7, gsRing: .8, gsRingSize: 1.32, gsRingHeight: 2.08, gsColorB: '#ffd9a8', gsColorC: '#c25bd9' } },
  // A caliper bite: a tight pinching well between the jaws.
  masscalipers: { at: () => [0, 0], radius: 3.9, set: { gsDepth: 1.05, gsThroat: .2, gsPit: .1, gsRing: .7, gsRingSize: 1.3, gsRingHeight: .8, gsFlow: .9 } },
  // The topple front carries a well down the line.
  monolithcascade: { at: (t, d) => [0, d * Math.min(.96, .08 + .88 * phase(t, .1, .8))], radius: 2.48, set: { gsDepth: .95, gsRing: 0, gsGlow: 1.12, gsFlow: .8, gsThroat: .26 } }
};

function withBentSpace(spec) {
  const bent = BENT[spec.id];
  if (!bent) return spec;
  return {
    ...spec,
    build(group) {
      const state = spec.build(group);
      state.bentGroup = group;
      // The authored moon, plates and jaws carry the mass. A second black
      // core and full-strength grid covered those silhouettes at contact.
      state.bent = new GravitySignature(null, group, spec.id, { defaults: {
        ...bent.set, gsMass: 0, gsWell: bent.set.gsWell ?? .24, gsGlow: .8, gsRings: bent.set.gsRings ?? 6,
        gsSpokes: bent.set.gsSpokes ?? 14, gsLens: .36, gsRing: bent.set.gsRing * .46
      } });
      return state;
    },
    update(state, t, reach, strike) {
      spec.update(state, t, reach, strike);
      // The surface keeps the reduced-motion preference it read at t=0: the
      // bent space is motion too, so it stands down with it.
      if (state.reduced || t <= 0 || t >= 1) return state.bent.hide();
      const [x, z] = bent.at(t, reach);
      state.bent.tickGroup(state.bentGroup, x, z, bent.radius, t);
    }
  };
}

export const gravities=[
  gravity('rochelimit','Roche Limit','A layered moon stretches and splits under tidal stress. The broken hemispheres shear into two debris lanes with a safe gap between them.','line',23,1.75,2.65,(b,t,d,hit)=>{
    const transit=phase(t,.025,.68),tear=phase(t,.24,.70),run=phase(t,.49,.89);
    const center=d*(.07+.51*transit),height=1.56+.22*sin(Math.PI*transit);
    const sideGap=2.05*run,advance=d*.39*run;
    const spin=.58*phase(t,.01,.58),radius=.96;
    for(let row=0;row<4;row++){
      const latitude=-Math.PI/2+(row+.5)*Math.PI/4;
      for(let i=0;i<8;i++){
        const angle=i*TAU/8+spin+.19,dx=cos(latitude)*sin(angle),dy=sin(latitude),dz=cos(latitude)*cos(angle);
        const side=dx>0?1:-1, k=row*8+i, jitter=sin(k*12.17),echo=cos(k*5.27);
        const phaseGap=.16*tear+.53*run;
        const x=dx*(radius+tear*.36)+side*(sideGap+phaseGap*(.5+.5*jitter));
        const y=height+dy*radius*(1-.37*tear)+.46*run*echo-.48*run*run;
        const Z=center+dz*radius*(1+.97*tear)+advance+jitter*run*1.18;
        const shard=radius*(1-.30*run);
        b.put('crust'+row,x,y,Z,shard,shard,shard,i%4?0:3,run*jitter,angle+run*echo,run*jitter*.63);
        if((row===1||row===2)&&tear>.12){
          b.put('gem',x-dx*.18,y-dy*.18,Z-dz*.18,.07,.14,.13,1,0,angle);
          const tail=.22+.76*run; b.put('veil',x,y,Z-tail*.5,.15,.13,tail,2);
        }
      }
    }
    if(t<.67){
      const core=radius*.77*(1-tear);
      b.put('orb',0,height,center,core,core,core*(1+.7*tear),2);
    }
    for(const s of [-1,1]){
      const x=s*(sideGap+.86*tear),Z=center+advance;
      if(t>.10&&t<.48)hit('moon',0,center,1.03);
      if(t>.46&&t<.89)hit('hemisphere',x,Z,.88);
    }
  }),
  gravity('tidalterrace','Tidal Terrace','Floating survey plates climb in a staircase, then descend in reverse order and crush their marked landings.','line',18,1.65,2.75,(b,t,d,hit)=>{
    for(let i=0;i<5;i++){
      const z=d*(i+1)/5,lift=phase(t,.03+i*.038,.23+i*.045),k=.48+(4-i)*.073,fall=phase(t,k,k+.09);
      const y=.17+(.92+i*.54)*lift*(1-fall);
      const off=.99*sin(i*1.64);
      b.put('basalt',off,y,z,1.69,.33,d*.108,0,0,i*.74);
      b.put('basalt',off+.16,y-.20,z+.13,1.34,.23,d*.092,3,0,i*.74+.2);
      for(const x of [-1,1])b.stick(off+x*1.24,.06,z,off+x,y,z,.043,2);
      b.ring(off,.055,z,.74+.55*fall,3);
      b.put('veil',off,.18,z,.72,.10+(.13*fall),.51,2);
      for(let k=0;k<3;k++){
        const theta=k*TAU/3+i;
        const debris=pulse(t,k*.015+.10+i*.03,k*.015+.72);
        b.put('seed',cos(theta)*1.25,.12+(y+.34)*debris,z+sin(theta)*.64,.14,.11,.21,3,theta,t*3);
      }
      const chips=phase(t,k+.052,k+.235);
      if(chips>0&&chips<1){
        for(let n=0;n<7;n++){
          const sign=n%2?1:-1,fr=chips*(.72+(n%3)*.13);
          b.put('basalt',off+sign*(.56+fr*1.15),.16+0.74*sin(Math.PI*fr),z-.25-fr*(.85+.16*n),.12,.12,.17,0,fr*5,n);
        }
      }
      if(t>k+.071&&t<k+.19)hit(i,off,z,1.65);
    }
  }),
  gravity('inversionrain','Inversion Rain','Weight reverses under a ring of stones. They hang overhead, then fall back onto their separate footprints.','zone',19,3.2,2.6,(b,t,d,hit)=>{
    for(let i=0;i<9;i++){
      const a=i*2.4,r=.7+1.76*(i%4)/3,x=r*cos(a),z=r*sin(a);
      const k=.49+.025*(i%5),rise=phase(t,.06+i*.009,.34+i*.008),fall=phase(t,k,k+.21);
      const y=.28+rise*(1-fall)*(1.66+(i%3)*.46),s=.3+i%3*.105;
      const landX=x+.94*cos(a+.63),landZ=z+.94*sin(a+.63);
      const drift=phase(t,k-.055,k+.17),moveX=(landX-x)*drift,moveZ=(landZ-z)*drift;
      b.pose(moveX,moveZ,0);
      b.put('basalt',x,y,z,s*1.23,s*.9,s*1.15,i%2?0:3,rise*2,a+fall);
      b.put('slab',x,.09,z,s*1.15,.075,s*1.21,2,0,a);
      b.put('abyss',x,.085,z,s*.96,1,s*.82,2);
      for(const side of [-1,1])b.stick(x+s*side*.47,.12,z,x+s*side*.23,y-.18,z,.025,3);
      for(let n=0;n<3;n++){
        const A=a+n*2.4,rr=s*.92;
        b.put('seed',x+rr*cos(A),y+.28*rise*(1-fall)*sin(A),z+rr*sin(A),s*.26,s*.29,s*.37,0,A,t*6);
      }
      for(let k=1;k<=3;k++){
        const v=k*.28;
        b.put('gem',x+.18*cos(i+k),.18+(y-.18)*v,z+.18*sin(i+k),.038,.12,.038,2);
      }
      b.ring(x,.05,z,s+.35,2);
      b.put('gem',x,y+.44,z,.053,.25+fall*.11,.053,1);
      if(fall>.12&&fall<.94){
        for(let j=1;j<5;j++){
          const u=j/5;
          b.put('gem',x-moveX*u,y+u*.83,z-moveZ*u,.045,.13,.045,1);
        }
      }
      if(t>k+.16&&t<k+.29){
        b.put('wovenprint',x,.071,z,.59,1,.45,3);
        hit(i,landX,landZ,.95);
      }
    }
  }),
  gravity('masscalipers','Mass Calipers','Two articulated jaws converge from either side. Aim between targets to catch them in the moving tips.','zone',17,3.4,2.15,(b,t,d,hit)=>{
    const close=phase(t,.35,.61),spread=3.02*(1-close)+.27;
    b.put('bronze',0,3.65,0,3.78,.35,.58);
    // Rack and involute-like pinion read through the open centre. The
    // opposing bevelled jaws remain visible around the target at closure.
    for(let k=-6;k<=6;k++){
      b.put('bronze',k*.24,3.81,.23,.105,.16,.12,0,0,0,.19);
      b.put('slab',k*.24,3.62,.305,.035,k%2?.08:.16,.045,1);
    }
    b.put('mirror',0,3.68,.35,.41,.41,.57,3,0,0,-close*2.7);
    for(let k=0;k<10;k++){
      const a=TAU*k/10-close*2.7;
      b.put('bronze',.43*cos(a),3.68+.43*sin(a),.36,.18,.12,.14,2,0,0,a);
    }
    b.put('rim',0,3.68,-.37,.48,.48,.48,0,0,0,close*3);
    for(let k=0;k<4;k++){
      const q=TAU*k/4+close*3;
      b.stick(0,3.68,-.37,.45*cos(q),3.68+.45*sin(q),-.37,.044,2);
    }
    for(const s of [-1,1]){
      const x=spread*s,joint=(1.65+spread*.43)*s,y=1.46+close*.27;
      b.stick(s*1.56,3.7,0,joint,y,0,.18,0);
      b.stick(joint,y,0,x,.66,0,.145,0);
      b.put('bronze',joint,y,0,.61,.68,.57,0,0,0,s*.23);
      b.put('orb',joint,y,-.36,.21,.21,.12,2);
      b.put('bronze',x,.62,0,.39,.79,.47,0,0,0,-s*.38);
      b.ring(joint,y,.28,.22,1,0);
      b.stick(s*1.41,3.6,.21,joint-s*.19,y+.12,.21,.065,3);
      b.ring(s*1.56,3.69,0,.28,0,0);
      b.put('veil',x,.54,0,.61,.72,.55,2);
      b.put('gem',x,.61,0,.22,.46,.30,1);
      b.segment('monolith',x+s*.11,.89,0,x-s*.26,.39,0,.14,.23,0);
      for(let tooth=0;tooth<3;tooth++)
        b.put('cone',x-s*(.22+.045*tooth),.40+.14*tooth,0,.072,.24,.10,1,0,0,-s*Math.PI/2);
      b.ring(x,.06,0,.78,2);
      if(t>.51&&t<.67){
        b.stick(x,.61,0,0,.61,0,.061,1);
        b.put('gem',x,.61,-.39,.13,.14,.10,3);
        hit('jaw',x,0,.95);
      }
    }
    const squeeze=pulse(t,.56,.83);
    b.put('prism',0,.64,0,.13*squeeze,.57*squeeze,.17*squeeze,3,0,0,Math.PI/4);
    for(let j=0;j<8&&squeeze>0;j++){
      const a=TAU*j/8,r=.25+.88*phase(t,.56,.81);
      b.put('gem',r*cos(a),.65+r*.6*sin(a),0,.055*squeeze,.17*squeeze,.055*squeeze,j%2?0:3,0,0,a);
    }
  }),
  gravity('monolithcascade','Monolith Cascade','Seven weighted slabs topple in sequence. The far edge of each slab drives the next into the ground.','line',19,1.25,2.55,(b,t,d,hit)=>{
    const spacing=d/8,width=Math.min(2.28,d*.23);
    for(let i=0;i<7;i++){
      const x=width*sin(i*.98-.63),z=(i+.57)*spacing;
      const nextX=width*sin((i+1)*.98-.63),vx=nextX-x,step=Math.hypot(vx,spacing);
      const ux=vx/step,uz=spacing/step,h=Math.min(3.02,step*.85);
      const k=.12+i*.095,f=phase(t,k,k+.19),a=1.46*f;
      const X=x+h*sin(a)*ux,Y=.17+h*cos(a),Z=z+h*sin(a)*uz;
      b.segment('monolith',x,.17,z,X,Y,Z,.46,.2,i%2?3:0);
      b.segment('bronze',x,.17,z,x+(X-x)*.18,.17+(Y-.17)*.18,z+(Z-z)*.18,.55,.23);
      for(let j=1;j<=3;j++){
        const u=j*.22,xx=x+(X-x)*u,yy=.17+(Y-.17)*u,zz=z+(Z-z)*u;
        b.put('gem',xx,yy,zz-.26,.21,.14,.096,1,a);
      }
      if(f>.65){
        const scatter=phase(t,k+.12,k+.29);
        if(scatter<1){
          for(let n=0;n<7;n++){
            const fan=(n-3)*.26,travel=scatter*(.65+.12*(n%3));
            const xx=X+ux*travel+uz*fan*scatter,zz=Z+uz*travel-ux*fan*scatter;
            b.put('basalt',xx,.13+.73*sin(scatter*Math.PI),zz,.077,.11,.14,0,scatter*4,n);
          }
        }
        if(t<k+.25)hit(i,X,Z,1.12);
      }
    }
  })
].map(gravitySurface).map(withBentSpace);
