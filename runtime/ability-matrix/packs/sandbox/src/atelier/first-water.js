import {scene,sin,cos,tau,ease,ramp,arch,fringe} from './first-studio.js';
const water=(...args)=>scene('water',...args);
export const waterSpells=[
  water('scooptide','Tide Dippers','Paired water scoops counterbalance on a pivot and spill onto opposite banks.','zone',19,3.5,2.75,(a,t,r,hit)=>{
    const tilt=sin(ramp(t,.07,.89)*tau)*.72;
    a.mark('shale',0,0,.22,0,1.62,.5,1.07);
    a.mark('gnomon',3,0,.93,0,.92,1.46,.73);
    a.mark('ring',1,0,1.58,-.22,.54,.54,.76);
    for(const s of [-1,1]){
      const x=s*2.26*cos(tilt),y=1.68+s*1.55*sin(tilt);
      a.link(3,0,1.57,0,x,y,0,.22);
      a.mark('dipper',1,x,y,0,1.56,.98,1.23,0,0,tilt);
      a.mark('ring',3,x,y+.34,0,1.52,1.23,.8,Math.PI/2,tilt);
      const spill=Math.max(0,-s*sin(tilt)),fill=.5+.47*s*sin(ramp(t,.07,.89)*tau);
      // The meniscus rises inside one bowl while the opposed one empties.
      a.mark('lens',1,x-s*.08,y-.22+.68*fill,0,.43+.94*fill,.16+.15*fill,.40+.65*fill,0,0,tilt*.38);
      a.mark('ring',2,x-s*.08,y-.18+.68*fill,0,.33+.90*fill,.35+.62*fill,.26,Math.PI/2,tilt*.3);
      for(let i=0;i<9;i++){
        const p=(t*2.35+i/9)%1,k=(.09+.26*spill);
        a.mark('lens',i%3?1:2,x+s*p*.83,y*(1-p*p),.18*sin(i*2.4)*p,k,k*(1+p),k);
      }
      if(spill>.18){
        for(let j=0;j<6;j++){
          const q=j/6,w=(j+1)/6;
          const qx=x+s*(.43+q*.83),wx=x+s*(.43+w*.83),qy=(y+.15)*(1-q*q),wy=(y+.15)*(1-w*w);
          const edge=.13+.56*q*spill,nedge=.13+.56*w*spill;
          a.facet(1,qx,qy,-edge,qx,qy,edge,wx,wy,nedge,.048);
          a.facet(0,qx,qy,-edge,wx,wy,nedge,wx,wy,-nedge,.048);
          a.link(2,qx,qy,edge,wx,wy,nedge,.061);
          a.link(1,qx,qy,-edge,wx,wy,-nedge,.096);
        }
      }
      if(spill>.41){
        const bx=x+s*1.26;
        for(let n=0;n<5;n++){
          const k=n*1.26+t*1.1,v=(t*3+n*.22)%1;
          a.mark('lens',n%2+1,bx+cos(k)*v,.14+.57*arch(v),sin(k)*v,.11,.21,.11);
        }
        hit(s,bx,0,1.3);
      }
    }
  }),
  water('nautiluswake','Nautilus Wake','A chambered shell rolls down the lane. Its siphon sends alternating jets to either side.','line',20,1.45,2.5,(a,t,r,hit)=>{
    const u=ease(ramp(t,.07,.86)),z=u*r,roll=-u*9;
    a.mark('nautilus',1,0,1.24,z,1.23,1.23,1.23,.21,.32,roll);
    for(let j=0;j<19;j++){
      const v=j/18,h=roll+v*9.65,d=.073*Math.exp(2.37*v);
      a.mark('pebble',2,cos(h)*d*1.23,1.24+sin(h)*d*1.23,z-.08-.53*v*v,.08+.08*v,.075+.1*v,.12);
    }
    for(const side of [-1,1]){
      for(let j=0;j<6;j++){
        const q=j/6,qq=(j+1)/6,d=Math.min(z,3.8);
        const xx=side*(.36+q*1.31),xxx=side*(.36+qq*1.31);
        a.facet(j%3?1:2,xx,.11,z-q*d,xxx,.11,z-qq*d,xxx+side*.44,.25+.39*arch(q),z-qq*d+.15,.055);
      }
    }
    const beat=Math.min(5,Math.floor(u*6)),p=u*6-beat,s=beat%2?1:-1;
    for(let j=0;j<8;j++){
      const k=j/7,x=s*k*2.65*arch(p),y=.65+arch(k)*.52;
      a.mark('lens',j%2+1,x,y,z-k*.42,.17+.28*(1-k),.19,.26);
      if(p>.14&&p<.84&&t<.86)hit(beat,x,z-k*.42,.79);
    }
  }),
  water('upwellingsteps','Upwelling Steps','Four suspended pools climb like steps. Water cascades back down the staircase toward the caster.','line',19,1.65,2.65,(a,t,r,hit)=>{
    for(let i=0;i<4;i++){
      const z=r*(i+1)/4,y=.51+i*.65,x=(i%2?1:-1)*.69;
      const lift=ease(ramp(t,.025+i*.048,.29+i*.052)),fall=ease(ramp(t,.45+(3-i)*.087,.61+(3-i)*.087));
      const top=.09+y*lift*(1-fall);
      const height=top+.11,ripple=(t*1.54+i*.21)%1;
      a.mark('lens',0,x,top,z,2.86,.45,1.96,0,i*.17);
      a.mark('lens',1,x,height,z,2.76,.24,1.93,0,i*.17);
      a.mark('ring',2,x+.08*sin(t*11),height+.12,z,(.23+ripple)*1.56,(.23+ripple)*1.12,.22,Math.PI/2);
      // Five lobes of the curved leading lip pour first; their free edges
      // travel toward the next stair and break into drops as the ledge sinks.
      for(let j=0;j<5;j++){
        const n=(j-2)*.44,f=1-n*n*.37,lip=z-.85*f,hang=(.51+.28*sin(t*12+j*1.7))*lift*(1-fall);
        const ends=Math.max(.06,height-hang),edgeZ=lip-.08-.40*hang;
        a.facet(1,x+n-.27,height+.04,lip,x+n+.25,height+.04,lip,x+n+.21,ends,edgeZ,.025);
        a.facet(j%2?0:1,x+n-.27,height+.04,lip,x+n+.21,ends,edgeZ,x+n-.17,ends+.14,edgeZ+.05,.027);
        a.link(2,x+n-.24,height+.05,lip,x+n-.15,ends+.13,edgeZ,.043);
        const v=(t*2.1+j*.219)%1;
        if(lift>.3)a.mark('lens',2,x+n+.08*sin(j),Math.max(.05,ends*(1-v)),edgeZ-.15*v,.095,.13+.14*v,.09);
      }
      if(fall>0){
        const zz=z-(i===0?0:fall*r/4),h=(y+.08)*(1-fall)+arch(fall)*.6;
        for(let j=-2;j<=2;j++)a.mark('lens',j%2?1:2,x*(1-fall)+j*.35,h+.08*cos(j),zz,.38,.32,.8+.85*arch(fall));
        hit(i,x*(1-fall),zz,1.5);
      }
    }
  }),
  water('raincomb','Rain Comb','A long comb pulls hanging streams of rain from the back of the mark to the front.','zone',20,3.7,2.1,(a,t,r,hit)=>{
    // A chased, crescent-shaped comb turns through a diagonal arc. Each tine
    // cups an incoming bead, then combs it into a curved sheet below the tip.
    const sweep=ease(ramp(t,.18,.83)),yaw=-.95+sweep*1.74,c=cos(yaw),s=sin(yaw);
    const cx=-1.45+2.90*sweep,cz=-.99+1.98*sweep,low=ease(ramp(t,.15,.39));
    let px,py,pz;
    for(let i=0;i<9;i++){
      const v=(i-4)/4,across=v*2.11,bow=-.65*v*v;
      const x=cx+across*c+bow*s,z=cz-across*s+bow*c,y=2.21+.71*v*v-.17*v;
      if(i){a.link(3,px,py,pz,x,y,z,.26);a.link(1,px,py+.17,pz,x,y+.17,z,.14);}
      px=x;py=y;pz=z;
      const len=(1-.3*v*v)*low,tx=x-.37*s,tz=z-.37*c,ty=y-.42-.99*len;
      a.link(0,x,y,z,x-.21*s,y-.48,z-.21*c,.19);
      a.link(3,x-.21*s,y-.48,z-.21*c,tx,ty,tz,.14);
      const pull=arch(sweep),reach=.31+1.68*pull,dx=reach*.88,dz=-.41*reach;
      const mx=tx-dx*.56,my=ty-.19,mz=tz+dz*.36,ex=tx-dx,ey=.17+.36*pull,ez=tz+dz;
      a.link(1,tx,ty,tz,mx,my,mz,.10+.15*pull);
      a.link(i%2?2:1,mx,my,mz,ex,ey,ez,.07+.11*pull);
      a.facet(1,tx,ty,tz,mx,my+.14,mz,ex,ey,ez,.045);
      const bead=(t*2.3+i*.17)%1;
      a.mark('lens',2,ex-.63*bead,ey+.54*arch(bead)-ey*bead,ez+.19*bead,.11,.14,.11);
      if(t>.25&&t<.8)hit(0,ex,ez,.68);
    }
    a.mark('dipper',1,cx,2.49,cz,.79,.61,.7,0,yaw);
  }),
  water('beadchain','Capillary Chain','Water beads bridge a line of glass cups. The last cup overflows into a broad pool.','line',22,2.15,2.7,(a,t,r,hit)=>{
    const u=ramp(t,.13,.8)*4;
    for(let i=1;i<=4;i++){
      const z=i*r/4,x=1.72*sin(i*2.1),p=Math.min(1,Math.max(0,u-i+1));
      a.mark('basin',3,x,.53,z,1.55,.91,1.55);
      a.mark('ring',1,x,.92,z,1.48,1.48,.36,Math.PI/2);
      a.mark('rod',0,x,.24,z,.56,.39,.56);
      if(p<=0)continue;
      const startX=1.72*sin((i-1)*2.1),spent=ease(ramp(t,.13+.67*i/4,.29+.67*i/4));
      for(let j=0;j<9;j++){
        const q=p*j/8,h=.89+1.68*arch(q)*(1-.82*spent),xx=startX+(x-startX)*q,zz=(i-1+q)*r/4;
        if(j && (spent<.16 || j%3!==1&&spent<.65)){
          const q0=p*(j-1)/8,xx0=startX+(x-startX)*q0,zz0=(i-1+q0)*r/4;
          a.link(1,xx0,.89+1.68*arch(q0)*(1-.82*spent),zz0,xx,h,zz,(.14+.12*arch(q))*(1-spent));
          a.link(2,xx0+.095,.92+1.68*arch(q0)*(1-.82*spent),zz0,xx+.095,h+.03,zz,.039*(1-spent));
        }
        const drop=(t*2.4+j*.217)%1;
        a.mark('lens',j%4?1:2,xx,h*(1-drop*spent),zz,.18*(1-.45*spent),.24+.13*spent,.23*(1-.45*spent));
        if(j===8&&p<1)hit(i,xx,zz,.84);
      }
      // The receiving cup fills from the bottom. Its last meniscus catches
      // the light of the bridge before the next arc leaves its lip.
      a.mark('lens',1,x,.34+p*.41,z,(.27+.88*p)*p,.22+.20*p,(.27+.88*p)*p);
      a.mark('ring',2,x,.37+.47*p,z,1.11*p,1.11*p,.23,Math.PI/2);
      if(i===4&&p>=1){
        const flood=ease(ramp(t,.8,.96));a.mark('lens',1,x,.1,z,4.15*flood,.21,4.15*flood);
        for(let j=0;j<5;j++){
          const a0=tau*j/5,fall=arch(flood),span=.71+.82*flood;
          const dx=cos(a0),dz=sin(a0);
          a.facet(1,x+dx*.54-dz*.16,.84,z+dz*.54+dx*.16,
            x+dx*.54+dz*.16,.84,z+dz*.54-dx*.16,
            x+dx*span,.13+.32*fall,z+dz*span,.04);
          a.link(2,x+dx*.54,.85,z+dz*.54,x+dx*span,.14+.30*fall,z+dz*span,.047);
        }
        hit(5,x,z,.72+1.43*flood);
      }
    }
  }),
];
