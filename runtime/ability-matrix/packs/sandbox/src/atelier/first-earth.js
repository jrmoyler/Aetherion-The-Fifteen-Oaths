import {scene,sin,cos,tau,ease,ramp,arch,fringe} from './first-studio.js';
const earth=(...args)=>scene('earth',...args);
// Visual-only growth: marks swell about their own base so the hero stone reads
// at 8 m. Long rails (>2.5) keep their length; hit() positions are untouched.
const chunky=(draw,k)=>(a,t,r,hit)=>{
  const big=Object.create(a);
  big.mark=(shape,ink,x,y,z,sx,sy,sz,rx,ry,rz)=>{
    const gx=sx>2.5?1:k,gz=sz>2.5?1:k,gy=k*(sy>2.5?.7:1);
    a.mark(shape,ink,x,y+sy*(gy-1)*.35,z,sx*gx,sy*gy,sz*gz,rx,ry,rz);
  };
  big.link=(ink,x,y,z,xx,yy,zz,w,shape)=>{if(w>.06)a.link(ink,x,y,z,xx,yy,zz,w*k*.8,shape);};
  draw(big,t,r,hit);
};
const boulder=(a,ink,x,y,z,s,seed,spin=0)=>a.mark('pebble',ink,x,y+s*.42,z,s*1.15,s*.85,s,seed*1.7,seed+spin,seed*.6);
const dust=(a,x,z,k,w,h,seed)=>{if(k>.02&&k<.98)a.fields.flame(x,z,.05,w*(.6+.4*k),h*Math.sin(Math.PI*k),seed,seed*.7);};
export const earthSpells=[
  earth('trilithon','Walking Trilithon','A lintel balances on two stone legs and strides forward. Each footfall pounds its own patch of ground.','line',17,1.27,3.1,(a,t,r,hit)=>{
    const u=ease(ramp(t,.055,.87)),z=r*u,cycles=u*4;
    a.mark('bedBlock',1,0,2.73+.17*Math.abs(sin(cycles*Math.PI)),z,3.09,.7,1.04,0,0,.08*sin(cycles*Math.PI));
    const crown=2.73+.17*Math.abs(sin(cycles*Math.PI));
    for(let j=0;j<4;j++){
      const xx=(j-1.5)*.58;
      a.mark('splitShale',3,xx,crown+.24,z-.27,.55,.22,.52,.03,j*.55);
      a.link(j%2?5:4,xx-.14,crown-.15,z-.51,xx,crown+.12,z-.51,.067);
      a.link(j%2?5:4,xx,crown+.12,z-.51,xx+.14,crown-.1,z-.51,.067);
    }
    for(const s of [-1,1]){
      const p=(cycles+(s>0?.5:0))%1,step=Math.max(0,sin(p*tau)),footZ=z+cos(p*tau)*.89,y=.23+.94*step;
      a.link(0,s*.92,2.57,z,s*1.04,y,footZ,.81,'standingStone');
      a.mark('bedBlock',1,s*1.20,y,footZ,1.07,.59,1.31,0,s*.16);
      const buttress=1.2+.15*sin(p*tau);
      a.mark('splitShale',3,s*1.04,buttress,footZ*.44+z*.56,.74,.3,.68,0,s*.54,s*.2);
      for(let j=0;j<4;j++){
        const q=(p-.48)*2.7;
        if(q<=0||q>=1)continue;
        const h=(j-1.5)*.49,d=(.4+1.09*q);
        a.mark('splitShale',j%3?0:2,s*(1.2+cos(h)*d),.09+.28*arch(q),footZ+sin(h)*d,.27,.15+.19*arch(q),.49,0,h,s*q);
      }
      if(t>.11&&t<.87&&p>.49&&p<.62){hit(Math.floor(cycles+(s>0?.5:0))*2+(s>0?1:0),s*1.04,footZ,1.27);fringe(a,(p-.49)/.13,s*1.04,.1,footZ,7,1.08,.52);}
    }
  }),
  earth('taluszipper','Talus Zipper','Two rows of interlocking shale teeth close behind a traveling wedge.','line',20,1.32,2.55,(a,t,r,hit)=>{
    const u=ease(ramp(t,.07,.84));
    const count=9, spacing=r/count, seamHalf=Math.min(.49,.38*spacing);
    const depth=Math.max(.16,Math.min(1,spacing/1.77));
    for(let i=0;i<count;i++){
      const z=(i+.65)*r/count,s=i%2?1:-1,p=ease(ramp(u,(i-.65)/count,(i+.8)/count));
      const middle=1.20*sin((i+.65)*.59-.7),x=middle+s*(2.35-1.32*p),angle=s*(.61-.32*p)*depth;
      const next=1.20*sin((i+1.65)*.59-.7);
      if(p>.06){
        const toothX=middle+s*.38,mz=z+seamHalf;
        a.link(0,middle,.13,z-seamHalf,toothX,.13,mz,.27*p);
        a.link(5,middle,.37,z-seamHalf,toothX,.37,mz,.11*p);
        a.link(0,toothX,.13,mz,next,.13,z+spacing-seamHalf,.24*p);
      }
      // Bury unloaded teeth until the front reaches them. After seating,
      // the ridges settle flush, leaving one exposed cutting edge at short aim.
      const arrival=ease(ramp(u,(i-2.4)/count,(i-.24)/count));
      const crest=arch(p),lift=.06+.20*arrival+.58*crest-.16*p;
      const height=.16+.39*arrival+.25*crest-.30*p;
      a.mark('splitShale',s>0?0:1,x,lift,z,.91,height,.78*depth,0,angle,s*(.11+.32*crest));
      a.mark('splitShale',s>0?3:2,x-.05*s,lift+.15*height,z-.05*depth,.77,.08,.57*depth,0,angle,s*.20);
      a.mark('splitShale',s>0?4:3,x-s*.55,lift+.04,z+.26*depth,.44,.39*height,.42*depth,0,angle+s*.10*depth,s*.22);
      if(p>.06&&p<.95)a.fields.flame(x-s*.5,z,.04,1.5*depth+.6,.23+.75*arch(p),i*.9,i);
      if(p>.32&&p<.97)hit(i,x,z,1.14);
    }
    const carrier=1.20*sin(u*count*.59-.7);
    a.mark('gnomon',0,carrier,.74,u*r,1.04,1.65,1.25*depth,.39,0,.04);
    a.mark('gnomon',4,carrier+.05,1.00,u*r-.05*depth,.59,1.34,.62*depth,.40,0,.04);
    a.mark('splitShale',2,carrier,1.03,u*r-.16,.41,.26,.72,.53);
  }),
  earth('cairnfall','Cantilever Cairn','A leaning stack of stones topples out from the centre. The capstone lands last and farthest.','zone',20,3.7,2.5,chunky((a,t,r,hit)=>{
    let x=-1.35,y=.38;
    for(let i=0;i<6;i++){
      const built=ease(ramp(t,.014*i,.17+.027*i));
      const p=ease(ramp(t,.3+i*.045,.62+i*.046)),angle=(Math.PI/2)*p;
      const jolt=ramp(t,.66+i*.041,.83+i*.031),bounce=arch(jolt)*(.22+.055*i);
      const tumble=ease(ramp(t,.63+i*.038,.80+i*.031));
      const cx=x+sin(angle)*.36+(i%2?.21:-.12)*tumble,cy=y+cos(angle)*.26*built+bounce;
      const zz=sin(i*2.13)*1.07*p;
      if(tumble>.03&&tumble<.98){
        const dirt=.78*tumble;
        a.mark('splitShale',3,cx+.35*dirt,.16+.31*arch(tumble),zz-.56*dirt,.28,.24,.34,i,tumble*3);
        a.mark('splitShale',5,cx-.65*dirt,.13+.33*arch(tumble),zz+.25*dirt,.20,.21,.24,0,-tumble*2,i);
      }

      a.mark('bedBlock',i===3?3:i%2,cx,cy,zz,1.70-i*.085,.82*built,1.43-i*.06,0,i*.61,-angle);
      a.mark('splitShale',i%2?4:5,cx+.07,cy+.12,zz-.35,.83,.17*built,.58,.08,i*.61,-angle);
      if(i===5){
        a.mark('bedBlock',3,cx,cy+.13,zz,1.43,.95,1.19,.16,i*.61,-angle);
        if(p>.87)fringe(a,jolt,cx,.21,zz,11,1.69,1.22,'splitShale');
      }
      boulder(a,i%3,cx+.1,cy+.2,zz,1.25-i*.05,i,tumble*2);
      boulder(a,(i+1)%3,cx-.45,cy-.05,zz+.4,.7,i+3,tumble);
      dust(a,cx,zz,jolt,4.4,3.2,i*1.7);dust(a,cx+.7,zz-.5,tumble,3.4,2.2,i+.4);
      if(jolt>.02&&jolt<.95)a.fields.flame(cx,zz,.04,1.9+.1*i,1.25*arch(jolt),i*1.7,i+.4);
      if(p>.9 && jolt<.94)hit(i,cx,zz,i===5?1.48:.92);
      x+=sin(angle)*.72;y+=cos(angle)*.36*built;
    }
  },1.3)),
  earth('mortarwheel','Quern and Runner','A millstone traps the centre. Its runner grinds a growing spiral into the surrounding ground.','zone',18,3.6,2.55,chunky((a,t,r,hit)=>{
    const p=ease(ramp(t,.18,.83)),h=p*tau*1.72,d=1.58+1.18*p,x=cos(h)*d,z=sin(h)*d;
    a.mark('rod',0,0,.18,0,2.12,.33,2.12);a.mark('quern',3,0,.52,0,1.96,.51,1.96);
    a.mark('ring',2,0,.86,0,1.41,1.41,.35,Math.PI/2);
    // Seat the runner on a radial axle. Its furrows rotate in the
    // vertical wheel plane while the wheel itself tracks the spiral.
    const axisX=cos(h),axisZ=sin(h),tangentX=-axisZ,tangentZ=axisX;
    a.link(0,0,.94,0,x+.51*axisX,.88,z+.51*axisZ,.24);
    a.mark('quern',1,x,.87,z,1.72,.82,1.72,0,-h,-Math.PI/2);
    for(const side of [-1,1]){
      const faceX=x+side*.35*axisX,faceZ=z+side*.35*axisZ;
      for(let j=0;j<8;j++){
        const angle=j*tau/8-h*2.48;
        const inner=.30*cos(angle),outer=.69*cos(angle+.26);
        a.link(j%2?4:0,faceX+tangentX*inner,.87+sin(angle)*.30,faceZ+tangentZ*inner,
          faceX+tangentX*outer,.87+sin(angle+.26)*.69,faceZ+tangentZ*outer,.083);
      }
    }
    for(let j=1;j<=22;j++){
      const q=p*j/22,last=p*(j-1)/22,theta=q*tau*1.72,previous=last*tau*1.72;
      const radius=1.58+1.18*q,from=1.58+1.18*last;
      const inner=radius-.17,outer=radius+.25;
      a.facet(0,from*cos(previous),.085,from*sin(previous),inner*cos(theta),.09,inner*sin(theta),
        outer*cos(theta),.17,outer*sin(theta),.06);
      a.mark('splitShale',j%3?1:3,outer*cos(theta),.12,outer*sin(theta),.42,.25,.31,0,-theta,.15);
    }
    const grind=arch(ramp(t,.17,.88));
    boulder(a,3,x,1.35,z,1.3,1,h);boulder(a,0,0,.9,0,1.5,2);
    for(let j=0;j<7;j++){const q=ramp(t,.2+j*.08,.5+j*.08);boulder(a,j%3,x*(.4+q*.2)+sin(j*2.1)*1.2*q,.1+1.1*arch(q),z*(.4+q*.2)+cos(j*2.1)*1.2*q,.32+.2*(j%2),j+4,q*3);}
    dust(a,x,z,grind,4.2,3.0,h);dust(a,0,0,ramp(t,.14,.6),4.4,3.4,2.2);
    for(let j=0;j<3;j++)a.fields.flame(x-j*.21*tangentX,z-j*.21*tangentZ,.10,
      grind*(1.15+j*.23),grind*(.68+j*.31),h+j,j+.3);
    a.fields.flame(0,0,.05,3.2,1.3*arch(ramp(t,.14,.5)),.3,1.2);
    if(t>.14&&t<.32)hit(0,0,0,1.4);
    if(t>.2&&t<.84)hit(1,x,z,1.02);
  },1.7)),
  earth('screeabacus','Scree Abacus','Three ranks of stone counters slide across their rails and slam into opposite stops.','zone',19,3.55,2.6,chunky((a,t,r,hit)=>{
    for(let i=0;i<3;i++){
      const z=(i-1)*1.52,s=i%2?1:-1,p=ease(ramp(t,.19+i*.16,.44+i*.16)),height=.61+i*.34;
      a.mark('bedBlock',0,0,height-.34,z,5.9,.62,.95,0,0,0);a.mark('splitShale',3,0,height-.62,z,5.5,.4,1.15,0,0,0);
      for(let j=0;j<4;j++){
        const k=j*.58,phase=ease(ramp(t,.17+i*.16+j*.014,.41+i*.16+j*.014)),x=s*(2.32-k-(4.64-2*k)*phase);
        // The .58 m pitch needs daylight between counters, even after
        // chunky() magnifies their profile. Inlay marks the leading face.
        a.mark('bedBlock',j===3?4:j===0?3:1,x,height+.35,z,.31,.57,.65,0,0,0);
        a.mark('splitShale',j===3?1:5,x,height+.78,z,.24,.09,.62,0,0,0);
        dust(a,x+s*.5,z,p*(1-p)*4,3.4,2.4,i+j);
        if(p>.06&&p<.95)hit(i,x,z,.74);
      }
      // A loaded stop drives five bedding planes backward under the rail.
      // Each slate rises on its fractured edge, then drops into the groove.
      const impact=.408+i*.16,fracture=ease(ramp(t,impact,impact+.19));
      for(let bed=0;bed<5;bed++){
        const age=ramp(t,impact+.014*bed,impact+.24+.011*bed);
        const slope=arch(age)*(1-bed*.11),cx=-s*(2.29-bed*.92);
        a.mark('bedBlock',bed%2?0:3,cx,.10+.54*slope,z,.97,.24,.97,0,.07*bed,-s*.91*slope);
        if(age>0)a.mark('splitShale',1,cx-s*.26,.13+.75*slope,z-.31,.59,.18,.38,0,bed*.24,-s*.96*slope);
      }
      for(const k of [-1,1]){
        const load=k===-s?fracture:0;
        a.mark('standingStone',0,k*2.85,height*.57,z,.54,1.14*height,.80,0,0,k*.07*load);
        a.mark('bedBlock',3,k*(2.85+.67*load),height*(1.30-.31*load)+.74*arch(load),z+.43*load,
          .78,.54,.89,load*.92,0,-k*.81*load);
      }
      const strike=ramp(t,.408+i*.16,.60+i*.16);
      if(strike>0&&strike<1){
        const stopX=-s*2.66;
        a.fields.flame(stopX,z,.11,4.2*arch(strike),3.2*arch(strike),i*.76,i);
        a.mark('splitShale',2,stopX,height+.1,z,.38,.52*(1-strike),.47);
        for(let n=0;n<8;n++){
          const dx=-s*(.34+.91*((n*5)%9)/9)*strike,zz=z+sin(n*2.4)*.96*strike;
          const heightNow=height*(1-strike)+(.65+.66*((n*3)%7)/7)*arch(strike);
          a.mark('splitShale',n%3===0?4:n%2?5:0,stopX+dx,heightNow,zz,.14+.09*(n%2),.13,.34,n,strike*5,-s*strike*4);
        }
      }
    }
  },1.15)),
];
