import {scene, sin, cos, tau, ease, ramp, arch, fringe} from './first-studio.js';
const fire=(...args)=>scene('fire',...args);
export const fireSpells=[
  fire('kilnshutters','Kiln Shutters','Three furnace shutters swing open and blast a widening fan across the floor.','zone',20,3.6,2.25,(a,t,r,hit)=>{
    const breathe=1+.12*sin(t*28);
    for(let i=-1;i<=1;i++){
      const delay=.15+.095*(i+1),k=ramp(t,delay,.6+.07*(i+1)),angle=i*.85;
      const x=i*2.06,z=.62-Math.abs(i)*.52,dx=cos(angle),dz=-sin(angle);
      a.mark('capstone',0,x,.32,z,1.77,.7,1.09,0,angle);
      const door=ease(ramp(t,delay-.08,delay+.19))*(1-ease(ramp(t,.77,.97)));
      for(const side of [-1,1]){
        const hx=x+side*.62*dx,hz=z+side*.62*dz;
        const spin=angle+side*door*1.59;
        const cx=hx-side*cos(spin)*.31,cz=hz+side*sin(spin)*.31-.31;
        a.mark('slab',3,cx,1.15,cz,.64,1.53,.12,0,spin);
        a.mark('slab',5,cx,1.15,cz-.08,.39,.99,.06,0,spin);
        for(let j=-1;j<=1;j++)a.mark('slab',1,cx,.99+j*.26,cz-.13,.44,.057,.055,0,spin);
      }
      for(const s of [-1,1]){
        const cx=x+s*.64*dx,cz=z+s*.64*dz;
        a.mark('slab',0,cx,1.15,cz,.39,1.9,.61,0,angle,s*.1);
        a.link(1,cx,1.98,cz,x+s*.25*dx,2.35,z+s*.25*dz,.34);
      }
      // Refractory arch blocks run radially round the actual opening.
      for(let stone=0;stone<7;stone++){
        const arc=(stone+.5)*Math.PI/7, along=.70*cos(arc);
        a.mark('capstone',stone===3?4:3,x+dx*along,1.79+.69*sin(arc),z+dz*along,
          .43,.49,.73,0,angle,Math.PI/2-arc);
      }
      a.mark('pebble',0,x,2.33,z,.69,.54,.71,0,angle);
      a.fields.flame(x,z,.21,.4+1.28*door,(.6+2.17*door)*breathe,angle,i+2);
      // A furnace exhaust rolls over the lintel as the gate opens. Keep its
      // incandescent core low and let the taller tongues lean out of the flue.
      for(let j=0;j<3;j++){
        const draft=door*(.87+.13*sin(20*t+j*2+i));
        a.fields.flame(x+(j-1)*.28, z+.18,2.12,.93*draft,(1.8+.48*(j%2))*draft,angle,j+i*3);
      }
      for(let j=0;j<5;j++){
        const p=ramp(k,j*.07,.65+j*.07),d=1+p*(2.45+j*.12);
        const hot=arch(p)*(.92-.06*j);
        const cx=x+sin(angle)*(d-.92)+dx*(j-2)*.19,cz=z+cos(angle)*(d-.92)+dz*(j-2)*.19;
        a.fields.flame(cx,cz,.06,hot*2.36,hot*(2.83+j*.27)*breathe,angle,j*.86+i);
        if(p>.05&&p<.96)hit(i,cx,cz,1.23);
      }
      if(t>delay)fringe(a,ramp(t,delay,.78+.06*(i+1)),x,.46,z,12,1.95,2.8,'pebble');
    }
  }),
  fire('brandskipper','Skipping Brand','A white-hot iron skips three times. Each landing throws a skirt of cinders.','line',22,1.65,2.15,(a,t,r,hit)=>{
    const u=ramp(t,.06,.85),b=Math.min(2,Math.floor(u*3)),v=u*3-b,z=r*u;
    const y=.24+arch(v)*(2.9-b*.65),x=sin(tau*u)*.72;
    const spin=.38+u*9.17;
    a.mark('brandDie',2,x,y+.51,z,1.60,1.42,.91,.17+.42*arch(v),.15*sin(u*9),spin);
    // The white-hot iron burns as it flies: a flame mantle on the die and a dragging tongue
    // that lies back along the arc it just flew.
    if(u<.995){
      a.fields.flame(x,z,y+.18,1.15,1.7+.35*sin(t*31),spin,.4);
      for(let f=1;f<=3;f++){
        const q=Math.max(0,u-f*.026),hop=Math.min(2,Math.floor(q*3)),hy=.24+arch(q*3-hop)*(2.9-hop*.65),fade=1-f*.27;
        a.fields.flame(sin(tau*q)*.72,r*q,hy+.12,.95*fade,1.5*fade,spin+f,f+.7);
      }
    }
    // Hot chips peel off the forward corner and cool behind the die.
    for(let k=0;k<4;k++){
      const flight=(u*5+k*.25)%1,h=k*1.8+u*9;
      a.mark('shale',k%2?1:2,x+cos(h)*(.55+.35*flight),y+.43+arch(flight)*.64,z-.16-.53*flight,.08+.09*(1-flight),.09,.24*(1-flight),h,spin,k);
    }
    for(let j=1;j<=6;j++){
      const q=Math.max(0,u-j*.012),hop=Math.min(2,Math.floor(q*3)),h=.26+arch(q*3-hop)*(2.9-hop*.65);
      a.mark('pebble',j===2?2:1,sin(tau*q)*.72+.13*sin(j*3),h,r*q,.27-j*.028,.18-j*.021,.36-j*.035,.1,0,spin);
    }
    for(let i=1;i<=3;i++){
      const v=ramp(u,i/3-.022,i/3+.13),cx=sin(tau*i/3)*.72;
      if(u>=i/3-.022){
        fringe(a,i===3?ramp(t,.825,1):v,cx,.12,r*i/3,11,1.45,.91);
        if(v<.2 || (i===3 && t<.86))hit(i,cx,r*i/3,1.65);
        const age=ramp(t,.06+.79*i/3,.29+.79*i/3),cool=age<.26?6:age<.68?7:8;
        const flare=arch(ramp(t,.06+.79*i/3-.012,.06+.79*i/3+.13));
        for(let j=0;j<3;j++){
          const arc=tau*j/3+.33*i, radius=.49+.35*age;
          a.fields.flame(cx+cos(arc)*radius,r*i/3+sin(arc)*radius,.08,.87*flare,(1.38+.32*j)*flare,arc,i+j);
        }
        a.mark('brandDie',cool,cx,.088,r*i/3,1.49,1.25,.12,-Math.PI/2,0,.23*i);
        for(let n=0;n<6;n++){
          const angle=n*tau/6+.43*i,spread=.57+.69*age;
          a.mark('shale',n%3?0:1,cx+cos(angle)*spread,.09+.52*arch(age),r*i/3+sin(angle)*spread,.18,.10+.11*arch(age),.3,angle,age*3,angle);
        }
      }
    }
  }),
  fire('matchbook','Matchbook Requiem','A folded book of matches opens. Five match heads ignite from left to right.','zone',17,3.3,2.45,(a,t,r,hit)=>{
    const open=ease(t/.28);
    a.mark('matchshell',0,0,.31,.38,4.18,.54,1.43);
    a.mark('slab',4,0,.44,.36,3.96,.24,1.37);
    a.mark('slab',0,0,.31,-.34,4.08,.53,.13);
    // The cover is a folded card with an embossed gilt sun and two ruled
    // borders. Its figure rotates around the real paper hinge.
    const pitch=(1-open)*1.18+.12,c=cos(pitch),si=sin(pitch),cz=.89+c*.92,cy=.37+si*.92;
    a.mark('lintel',0,0,cy,cz,4.18,.18,1.92,-pitch);
    for(const h of [-.73,.73]){
      a.link(4,-1.95,cy+si*h+.12,cz+c*h,1.95,cy+si*h+.12,cz+c*h,.046);
    }
    for(let j=0;j<9;j++){
      const k=j*tau/9;
      a.link(1,.28*cos(k),cy+.16+sin(k)*.28*si,cz+sin(k)*.28*c,.66*cos(k),cy+.16+sin(k)*.66*si,cz+sin(k)*.66*c,.075);
    }
    for(let k=0;k<3;k++)a.mark('slab',3,-1.22+k*1.22,.37,-.44,.21,.3,.09);
    for(let i=0;i<5;i++){
      const s=i-2, tilt=s*.22*open, x=s*.58, xx=x+sin(tilt)*1.81;
      const p=ramp(t,.25+i*.105,.49+i*.105),burn=ramp(t,.37+i*.105,.68+i*.074);
      const y=.64+(2.06-.64*burn)*open-.14*Math.abs(s), flame=arch(p);
      a.link(4,x,.35,0,xx,y,0,.155);
      a.mark('lens',p>.05?2:0,xx,y,0,.39,.55,.35,0,0,-tilt);
      a.fields.flame(xx,0,y-.18,.93*flame,2.27*flame,tilt,i);
      if(t>.26+i*.105&&t<.41+i*.105)hit(i,xx,0,1.26);
      if(burn>.05)fringe(a,burn,xx,y,0,5,.79,.75);
      // The flame front curls away from each consumed head as a sheet of
      // burning paper. The tips light in reading order across the matchbook.
      if(p>.04 && p<.98){
        for(let j=0;j<3;j++){
          const q=j/3,sweep=(.33+q*.63)*flame;
          a.fields.flame(xx+(q-.28)*.65,y*.015+q*.18,y+.16+q*.49,
            (.90+.43*q)*sweep,2.21*sweep,tilt+q*.36,2*i+j);
        }
      }
    }
  }),
  fire('chimneycoil','Chimney Swift','A swift made of coal and flame banks down the lane, then dives beak first.','line',21,2.2,1.95,(a,t,r,hit)=>{
    const u=ease(ramp(t,.05,.8)),z=u*r,x=sin(tau*u)*1.7,y=.43+1.12*arch(u)+.67*(1-u),wing=sin(u*tau*3.5);
    const bank=.52*cos(u*tau),dive=ramp(t,.6,.79);
    // The swift folds its wings in the dive and burns away on contact.
    const wingSize=.88*(1-.91*ease(ramp(t,.70,.83)));
    if(t<.84){
    a.mark('lens',0,x,y,z,.8,.69,2.09,dive*.9,0,bank);
    a.mark('lens',1,x,y+.23,z+.75,.67,.61,.84,dive*.76);
    a.mark('tooth',2,x,y+.18,z+1.17,.26,.52,.25,Math.PI/2+dive*.65);
    for(const s of [-1,1]){
      const roll=s*wing*.63+bank;
      a.mark(s<0?'wingLeft':'wingRight',1,x+s*.17,y+.17,z+.17,wingSize,.95*wingSize,1.45*wingSize,.83+dive*.42,0,roll);
      a.link(2,x+s*.22,y+.23,z+.42,x+s*.91*wingSize,y+.49+sin(roll)*s*.68,z+.33,.075);
      a.mark('pebble',0,x+s*.25,y+.25,z+.92,.105,.105,.09);
      a.link(1,x+s*.12,y,z-.66,x+s*.36,y-.09,z-1.44,.13);
      a.mark(s<0?'quillsLeft':'quillsRight',2,x+s*.17,y+.17,z+.17,
        wingSize,.95*wingSize,1.45*wingSize,.83+dive*.42,0,roll);
      a.fields.flame(x+s*.32*wingSize,z-1.04,y-.23,
        .54*wingSize,1.25*wingSize,.63*s,u+s);
    }
    }
    // The whole swift is alight: a flame mantle on the body and a long fire tail streaming back
    // along the path it banked through.
    if(t<.84){
      a.fields.flame(x,z-.2,y-.2,1.1,1.9+.3*sin(t*37),bank,.2);
      for(let f=1;f<=4;f++){
        const q=Math.max(0,u-f*.045),fade=1-f*.19;
        a.fields.flame(sin(tau*q)*1.7,r*q-.9,.43+1.12*arch(q)+.67*(1-q)-.2,1.0*fade,1.8*fade,bank+f*.5,f+.3);
      }
    }
    // Airflow strips incandescent flecks from the two forked tail feathers.
    for(let j=0;j<8;j++){
      const p=j/8,prev=Math.max(0,u-.1*p);
      a.mark('pebble',j%3?1:2,sin(tau*prev)*1.7+sin(j*3)*p*.32,.36+1.12*arch(prev)+.67*(1-prev),r*prev-1.18,.17*(1-p),.15*(1-p),.38*(1-p));
    }
    if(t>.7){const p=ramp(t,.71,1);fringe(a,p,x,.14,r,19,2.3,1.85);if(t>.76)hit(0,0,r,2.2);}
  }),
  fire('slagladle','Slag Ladle','A foundry ladle tips a glowing stream across the marked basin.','zone',19,3.3,2.35,(a,t,r,hit)=>{
    const tip=ease(ramp(t,.18,.65)),k=ramp(t,.31,.82);
    a.link(0,-3.3,3.7,-.5,-.85,2.8,-.5,.23);
    a.mark('crucible',0,-1.07,2.68,-.5,1.7,1.1,1.48,0,0,-tip*1.15);
    const roll=-tip*1.15;
    for(let j=0;j<12;j++){
      const a0=tau*j/12,h=cos(a0)*.74,v=.21;
      a.mark('pebble',3,-1.07+h*cos(roll)-v*sin(roll),2.68+h*sin(roll)+v*cos(roll),-.5+sin(a0)*.63,.14,.14,.14);
    }
    a.mark('ring',3,-.97,2.96,-.5,1.53,1.42,1,Math.PI/2,0,-tip*.94);
    // A continuous hot ribbon connects the lip to the basin as the ladle tips.
    if(t>.27&&t<.92){
      const flow=arch(ramp(t,.27,.92));
      for(let i=0;i<10;i++){
        const v=i/10,w=(i+1)/10,span=.75+k*2.7;
        const x0=-.66+v*span,x1=-.66+w*span,y0=2.86-2.72*v*v,y1=2.86-2.72*w*w;
        const twist=.09*sin(11*v-t*17),seam=.16+.20*flow;
        a.link(1,x0,y0,-.5,x1,y1,-.5,.12+.32*flow);
        a.facet(1,x0,y0,-.5-seam,x0,y0,-.5+seam,x1,y1,-.5+seam,.05);
        a.facet(2,x0,y0,-.5-seam,x1,y1,-.5+seam,x1,y1,-.5-seam,.045);
        a.link(2,x0,y0+.06,-.5+twist,x1,y1+.06,-.5+.09*sin(11*w-t*17),.09);
      }
    }
    for(let i=0;i<12;i++){
      const p=(t*2.45+i/12)%1,reach=k*2.7;
      const x=-.66+p*(.75+reach),y=2.86-2.72*p*p;
      const size=.06+arch(ramp(t,.23,.92))*.33;
      a.mark('lens',i%4?1:2,x,y,-.5,size,size*(1+p),size);
    }
    const x=.1+2.7*k;
    // The hot front blisters and vents where metal touches the basin.
    const heat=arch(ramp(t,.29,.99));
    for(let j=0;j<4;j++){
      const drift=(j-1.5)*.23,step=.5+.5*cos(t*14.+2.*j);
      a.fields.flame(x-.13*j,-.49+drift,.08,(.65+.40*step)*heat,(.86+.60*step)*heat,.62*j,j);
    }
    for(let j=0;j<12;j++){
      const q=j/11,spread=ease(ramp(k,q*.72,q*.72+.22)),xx=-.29+3.12*q,zz=-.49+sin(q*8)*.23;
      a.mark('capstone',j%3?0:1,xx,.09,zz,.1+.73*spread,.17*spread,.12+(.44+.32*cos(j*3))*spread,0,q*.61);
      a.link(2,xx,.14,zz,xx+.24*spread,.14,zz+.1*sin(j*2)*spread,.035+.035*spread);
    }
    if(t>.32&&t<.87)hit(0,x,-.5,1.08);
  }),
];
