import {scene, sin, cos, tau, ease, ramp, arch, fringe} from './first-studio.js';
const frost=(...args)=>scene('frost',...args);
export const frostSpells=[
  frost('rimedial','Rime Sundial','A frozen gnomon casts a solid ice shadow that sweeps half the dial.','zone',19,3.6,2.25,(a,t,r,hit)=>{
    const angle=-1.5+ease(ramp(t,.23,.81))*3.15;
    a.mark('dialEtch',0,0,.045,0,6.76,6.76,1,-Math.PI/2);
    a.mark('gnomon',4,0,.91,0,.76,1.89,.96,0,0,-.25);
    // The frost is deposited behind the moving blade in branching veins.
    // Their bases stay attached to the engraved dial while their tips grow.
    for(let i=0;i<9;i++){
      const h=-1.5+i*.377,seed=ease(ramp(t,.21+i*.059,.36+i*.056));
      if(seed===0)continue;
      const dx=sin(h),dz=cos(h),len=(1.48+.76*sin(i*2.4)**2)*seed;
      a.link(4,dx*.55,.09,dz*.55,dx*(len+.55),.09,dz*(len+.55),.09);
      for(const sign of [-1,1]){
        const lx=dx*(.55+len*.57),lz=dz*(.55+len*.57);
        a.link(1,lx,.093,lz,lx+sin(h+.58*sign)*len*.43,.105,lz+cos(h+.58*sign)*len*.43,.055);
      }
    }
    for(let j=0;j<6;j++){
      const d=.48+j*.47,x=sin(angle)*d,z=cos(angle)*d;
      const sideX=cos(angle),sideZ=-sin(angle),w=.17+j*.046,height=(.54+j*.19)*(.74+.26*sin(j*4.1+t*7));
      const xx=x+.48*sin(angle),zz=z+.48*cos(angle);
      a.facet(3,x-w*sideX,.12,z-w*sideZ,x+w*sideX,.12,z+w*sideZ,xx,height,zz,.12);
      a.facet(j%2?1:4,x+w*sideX,.12,z+w*sideZ,xx+.24*sin(angle),.17,zz+.24*cos(angle),xx,height,zz,.07);
      a.link(2,x-w*sideX,.13,z-w*sideZ,xx,height,zz,.055);
      if(t>.24&&t<.82)hit(0,x,z,.72);
    }
  }),
  frost('snowshoeprints','Snowshoe Stride','Giant woven snowshoes stamp alternating sides of the lane.','line',19,1.55,2.7,(a,t,r,hit)=>{
    for(let i=0;i<5;i++){
      const p=ramp(t,.035+i*.145,.34+i*.145),s=i%2?1:-1,z=(i+1)*r/5,x=s*.8;
      // Only the descending frame and the lifting heel occupy the air.
      // The settled cast leaves its patterned print at the actual strike.
      const stride=Math.max(.24,Math.min(1,r/9.2));
      const toeOff=ease(ramp(p,.66,.99)),size=ease(p/.23)*(1-toeOff);
      const y=.11+2.30*(1-ease(ramp(p,.2,.65)))+1.14*toeOff;
      const shoeZ=z-.33*toeOff,depth=size*stride;
      if(size>.015){
        a.mark('sled',1,x,y,shoeZ,1.24*size,size,1.14*depth,0,s*.14);
        a.mark('fanrib',0,x,y+.11*size,shoeZ+.35*depth,.59*size,.17*size,.58*depth,0,s*.14);
        a.link(2,x-.29*size,y+.1*size,shoeZ+.25*depth,x,y+.46*size,shoeZ+.44*depth,.09*size);
        a.link(1,x,y+.46*size,shoeZ+.44*depth,x+.29*size,y+.1*size,shoeZ+.25*depth,.09*size);
        for(let j=-2;j<=2;j++){
          const d=j*.28*depth,half=(.55-Math.abs(j)*.09)*size;
          a.link(0,x-half,y,shoeZ+d-.22*depth,x+half,y,shoeZ+d+.22*depth,.096*size);
          a.link(1,x-half,y,shoeZ+d+.22*depth,x+half,y,shoeZ+d-.22*depth,.066*size);
        }
      }
      if(p>.63){
        if(t<.27+i*.145)hit(i,x,z,1.55);
        const freezing=ease(ramp(t,.25+i*.145,.39+i*.145)),settle=.11+freezing*.085;
        // Powder accumulates from heel to toe, then hardens around the strap.
        for(let j=0;j<7;j++){
          const q=j/6,coat=ease(ramp(freezing,q*.62,q*.62+.33));
          const w=Math.sin((q*.84+.06)*Math.PI);
          a.mark('floe',j%3===0?3:4,x+.055*cos(i+j),settle,z+(-.99+1.99*q)*stride,
            1.07*w*coat,.12*coat,.49*coat*stride,0,s*.14);
        }
        fringe(a,ramp(p,.63,1),x,.1,z,8,1.35,.6);
      }
    }
  }),
  frost('iceauger','Glacial Auger','A screw of blue ice bores upward, striking first at the point and then at the cutting lip.','zone',18,2.25,2.35,(a,t,r,hit)=>{
    const rise=ease(ramp(t,.14,.62)),drop=ease(ramp(t,.78,.98)),height=2.8*rise*(1-drop);
    a.mark('brinepipe',3,0,height*.5,0,.91,height,1.02,Math.PI);
    a.mark('icehead',1,0,height+.16,0,.67,.51,.67);
    for(let i=0;i<26;i++){
      const v=i/26,h=v*tau*1.8-t*8.9,d=(.42+(1-v)*1.01)*rise;
      const h2=h+tau*1.8/26,d2=(.42+(1-(i+1)/26)*1.01)*rise;
      const bx=sin(h)*d,bz=cos(h)*d,xx=sin(h2)*d2,zz=cos(h2)*d2;
      const low=height*v,high=height*(v+1/26);
      a.facet(4,bx*.26,low-.1,bz*.26,bx,low,bz,xx,high,zz,.15);
      a.facet(i%3?3:1,bx*.26,low-.1,bz*.26,xx,high,zz,xx*.26,high-.1,zz*.26,.14);
      a.link(i%4?1:2,sin(h)*d,height*v,cos(h)*d,sin(h2)*d,height*(v+1/26),cos(h2)*d,.093);
      if(i%3===0)a.link(1,0,height*v,0,sin(h)*d,height*v,cos(h)*d,.09);
    }
    const lift=ease(ramp(t,.12,.48)),twist=ramp(t,.12,.56);
    for(let j=0;j<8;j++){
      const q=j*tau/8,phase=ease(ramp(t,.13+j*.024,.31+j*.026)),dist=.54+phase*.98;
      const az=q+twist*.67,xx=cos(az)*dist,zz=sin(az)*dist;
      a.mark('floe',j%2?4:3,xx,.14+.57*arch(phase),zz,(.47+.24*lift)*lift,.43*lift,.86*lift,phase*.36,az,phase*.25);
      a.mark('icehead',1,xx,.25+.43*arch(phase),zz,.23*lift,.58*lift,.26*lift,.2,az,phase*.45);
    }
    if(t>.17&&t<.34)hit(0,0,0,.73);
    if(t>.48&&t<.76)hit(1,0,0,2);
    if(t>.45)fringe(a,ramp(t,.45,.93),0,.12,0,19,2.1,1.6,'tooth');
  }),
  frost('coldpleat','Concertina Glacier','A pleated ice fan unfolds across the mark, each rib landing farther from its hinge.','zone',21,3.7,2.2,(a,t,r,hit)=>{
    const p=ease(ramp(t,.15,.68)),hinge=-1.12;
    // Every pleat is two thick triangular crystal planes. The alternating
    // ridge and valley stay readable as a folding screen even at floor level.
    for(let i=0;i<10;i++){
      const fold=ease(ramp(t,.61+i*.019,.82+i*.016));
      const h=-1.2+i*.24*p,hh=h+.24*p,mid=(h+hh)*.5,reach=3.08+.42*fold;
      const x=sin(h)*reach,z=hinge+cos(h)*reach,xx=sin(hh)*reach,zz=hinge+cos(hh)*reach;
      const mx=sin(mid)*3.21,mz=hinge+cos(mid)*3.21;
      const y=(1.35+.49*cos(h*1.28))*(1-.85*fold),ridge=y+.68*(1-.66*fold);
      const tipShift=.29*fold;
      if(fold>.02){
        a.mark('icehead',4,xx,y+.54*arch(fold),zz+tipShift,.32,.7,.43,fold*.56,hh);
        a.link(1,xx,.12,zz,xx+sin(hh)*.53*fold,.09,zz+cos(hh)*.53*fold,.085);
      }
      a.facet(i%3?3:4,0,.16,hinge,x,y,z,mx,ridge,mz,.115);
      a.facet(i%2?1:4,0,.16,hinge,mx,ridge,mz,xx,y,zz,.115);
      a.link(2,0,.2,hinge,mx,ridge,mz,.052);
      a.mark('icehead',1,mx,ridge+.05,mz,.17,.33,.18,0,mid);
      if(t>.18&&t<.7){hit(i,x*.67,hinge+cos(h)*reach*.67,.83);hit(i,x,z,.7);}
    }
  }),
  frost('brinicles','Brinicle Buoy','Three hanging brine tubes grow down from a drifting ice shelf. Their tips freeze separate pools on contact.','zone',18,3.1,2.55,(a,t,r,hit)=>{
    for(let i=0;i<3;i++){
      const h=i*tau/3+.22,x=cos(h)*1.42,z=sin(h)*1.42,p=ease(ramp(t,.08+i*.11,.52+i*.1));
      a.mark('floe',3,x,2.50,z,2.01,.69,1.36,.08,i,.12);
      for(let j=0;j<4;j++){
        const k=j*1.71+i;
        a.mark('icehead',j%2?3:4,x+cos(k)*.58,2.28-.1*cos(k),z+sin(k)*.46,.32,.54+.19*sin(k),.27,Math.PI,i,.13);
      }
      a.mark('floe',1,x+.08,2.65,z,1.92,.22,1.24,.08,i,.12);
      a.mark('brinepipe',4,x,2.43-1.09*p,z,1.01,2.18*p,.98,0,i,.042);
      a.mark('icehead',3,x+.045,2.43-2.19*p,z,.29,.45*p,.32,Math.PI,i);
      const drip=(t*3.3+i*.4)%1;
      a.mark('lens',2,x+.05,(2.38-2.2*p)*(1-drip),z,.10,.18,.1);
      for(let j=0;j<6;j++){
        const q=(j+.5)/6,d=.46-j*.045;
        a.mark('ring',j%3?3:1,x+.19*sin(q*5)*p,2.44-q*2.12*p,z+.14*q,d*1.23,d*1.23,.54,Math.PI/2);
        a.mark('lens',4,x+.19*sin(q*5)*p,2.44-q*2.12*p,z+.14*q,d,.12+.57*p,d);
      }
      if(p>.94){const u=ramp(t,.5+i*.1,.78+i*.07);for(let j=0;j<6;j++){
          const k=i*1.31+j*tau/6,d=(.48+.52*sin(j*2.2+i)**2)*u;
          a.link(1,x,.06,z,x+cos(k)*d,.08,z+sin(k)*d,.07+.08*u);
          a.mark('icehead',j%2?4:1,x+cos(k)*d,.13+.13*u,z+sin(k)*d,.29*u,(.31+.21*cos(k)**2)*u,.25*u,0,k,.26);
        }
        a.mark('lens',4,x,.068,z,(1.16+.37*i)*u,.14,(1.58-.21*i)*u);
        if(t<.64+i*.1)hit(i,x,z,1.42);}
    }
  }),
];
