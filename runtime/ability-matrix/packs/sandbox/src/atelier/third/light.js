import { lightSurface } from '../surfaces/light.js';
import { spell, phase, pulse, TAU, sin, cos } from './brush.js';

const sun = ['#ffcc56','#fffbe1','#ff823b','#bbf5ff'];
const rainbow = ['#ffbc54','#fffbda','#ff5c87','#71dffe','#a68bff','#94ffc1','#ff9961'];
function light(id,label,hint,cast,range,radius,duration,paint,tints=sun) {
  return spell({id,label,hint,element:'light',contactScale:.48,cast,range,radius,duration},tints,paint);
}

export const lights = [
  light('lanterncrossing','Lantern Crossing','Three pleated lanterns drift across the mark. Each lights a different patch of floor as it rises.','zone',20,3.3,2.7,(b,t,d,hit)=>{
    for(let i=0;i<3;i++){
      const start=.06+i*.095, drift=phase(t,start,.77+i*.045),a=TAU*i/3;
      const x=(2.85-3.9*drift)*cos(a)+.26*sin(t*5+i),z=(2.85-3.9*drift)*sin(a);
      const y=.67+1.58*drift+.53*sin(Math.PI*drift),beat=.34+i*.15;
      const glint=pulse(t,beat,beat+.19);
      const fold=.23+.77*phase(t,start,start+.18),h=.72*fold;
      const yaw=.27*sin(t*6+i);
      b.put('bellows',x,y,z,.49,h,.49,i===1?2:0,0,yaw);
      for(const end of [-1,1]){
        b.put('bar',x,y+end*h*.98,z,.36,.15,.36,2,0,yaw);
        b.put('bar',x,y+end*h*1.07,z,.22,.09,.22,0,0,yaw);
      }
      // A dark meridian between each pair of paper panels gives the
      // glowing globe a frame even when the burner is at peak brightness.
      for(let j=0;j<6;j++){
        const az=yaw+j*TAU/6,dx=cos(az),dz=sin(az);
        b.stick(x+.34*dx,y-.96*h,z+.34*dz,x+.52*dx,y,z+.52*dz,.026,2);
        b.stick(x+.52*dx,y,z+.52*dz,x+.34*dx,y+.96*h,z+.34*dz,.026,2);
      }
      for(const side of [-1,1]){
        b.stick(x+side*.39,y+h,z,x+side*.17,y+h+.41,z,.052,2);
        b.stick(x+side*.17,y+h+.41,z,x,y+h+.49,z,.049,2);
      }
      for(let n=-1;n<=1;n++){
        const tail=.31+.11*cos(t*7+i+n);
        b.stick(x+n*.16,y-h,z,x+n*.16-.07,y-h-tail,z+.05,.039,2);
        b.put('cone',x+n*.16-.07,y-h-tail-.09,z+.05,.078,.19,.078,2,Math.PI);
      }
      const pool=.54+glint*.98;
      b.put('lanternprint',x,.055,z,pool,1,pool,0,0,yaw);
      // Radiance: each lamp is a small sun. A halo of light stands round the
      // paper, a lens star burns at the burner, and a soft shaft falls from
      // the lamp to the patch of floor it is lighting.
      const bloom=fold*(.62+.38*glint);
      b.put('veil',x,y,z,.95*bloom,1.25*h*bloom+.2,.95*bloom,1);
      b.put('veil',x,y,z,.5*bloom,.62*h*bloom+.1,.5*bloom,3);
      b.star(x,y,z,.58*bloom+.1*glint,1);
      b.put('veil',x,(y-h)*.5,z,.3+.3*glint,(y-h)*.5,.3+.3*glint,0);
      if(glint>.01)b.put('veil',x,y-h-.11,z,.22,.29,.22,0);
      if(t>beat+.045&&t<beat+.16)hit(i,x,z,1.43);
    }
  }),
  light('luxweaver','Luxweaver','Two banks of luminous threads weave a moving crosshatch along the aim line.','line',20,1.2,1.65,(b,t,d,hit)=>{
    const p=phase(t,.05,.82),steps=6,progress=p*steps,row=Math.min(steps-1,Math.floor(progress));
    const u=progress-row,w=1.72,head=p*d,side=row%2?1:-1;
    const shuttle=side*w*(1-2*u),rowZ=row*d/steps;
    for(let i=0;i<steps;i++){
      if(i>row)break;
      const s=i%2?1:-1,f=i<row?1:u,begin=i*d/steps,z=begin+(d/steps)*f;
      b.stick(s*w,.30,begin,s*w*(1-2*f),i<row?.30:.91,z,.036,i===row?1:0);
      b.put('bronze',s*w,.19,begin,.17,.30,.21);
      if(i<row)b.stick(-s*w,.30,begin+d/steps*.68,s*w,.30,begin+d/steps*.32,.031,2);
      // The threads are light: each laid strand glows along its length and
      // crosses its neighbours in additive white, so the weave brightens at
      // every crossing instead of reading as orange cord.
      const x1=s*w*(1-2*f),zm=(begin+z)/2;
      b.put('veil',(s*w+x1)/2,i<row?.31:.6,zm,Math.max(.05,Math.abs(s*w-x1)/2),.047,.037+.014*sin(t*9+i),i===row?3:1);
      if(i<row)b.put('veil',0,.32,begin+d/steps*.5,w,.023,.023,3);
      if(i<row)b.star(s*w*(1-2*f),.31,z,.2+.06*sin(t*8+i*2),1);
    }
    for(const s of [-1,1]){
      b.stick(s*w,.27,0,s*w,.27,Math.max(.01,head),.035,2);
      b.put('bronze',s*1.89,.69,head,.19,1.21,.25);
      b.put('gem',s*1.89,1.36,head,.12,.19,.12,0);
    }
    b.put('bronze',shuttle,.96,head,.60,.37,.44);
    b.put('prism',shuttle,1.09,head,.22,.23,.38,3,0,Math.PI/2);
    // The shuttle is the light's source: a flare, a halo and a beam leading the strand.
    b.star(shuttle,1.05,head,.95,1);
    b.put('veil',shuttle,1.05,head,.58,.43,.58,1);
    b.put('veil',shuttle,.9,head+.9,.12,.12,.9,3);
    b.put('gem',shuttle+side*.32,.96,head,.24,.11,.14,3);
    if(rowZ>.4)b.put('wovenprint',0,.042,rowZ*.50,1.28,1,rowZ*.48,2);
    if(t>.07&&t<.83)hit('warp',0,p*d,1.6);
  }),
  light('needlecamera','Camera Obscura','A floating pinhole gathers wide rays, then projects an inverted fan downrange.','line',24,2.6,1.8,(b,t,d,hit)=>{
    const focus=d*.32,fan=phase(t,.31,.73),cx=2.65*fan,cz=focus+(d-focus)*fan,cy=1.25+.54*fan;
    b.put('rim',0,1.37,focus-.18,.62,.62,.62,0,0,0);
    b.put('mirror',0,1.37,focus-.26,.49,.49,1,3);
    for(let k=0;k<4;k++){
      const a=Math.PI*.25+TAU*k/4,x=1.0*cos(a),y=sin(a),X=cos(a+TAU/4),Y=sin(a+TAU/4);
      b.stick(x,1.37+y,focus-.72,X,1.37+Y,focus-.72,.087,2);
      b.stick(x,1.37+y,focus-.72,.31*x,1.37+.31*y,focus,.063,0);
    }
    // Lacquered bellows narrow towards the aperture. Each rail connects
    // two successive leather folds around the same optical axis as the rays.
    for(let ring=0;ring<4;ring++){
      const f=ring/3,r=.72-.36*f,z=focus-.71+.51*f;
      for(let j=0;j<4;j++){
        const x=(j===0||j===3?-1:1)*r,y=(j<2?-1:1)*r;
        const xx=(j===3||j===2?-1:1)*r,yy=(j===0||j===3?-1:1)*r;
        b.stick(x,1.37+y,z,xx,1.37+yy,z,.082,j%2?2:3);
      }
    }
    b.put('bronze',-.74,.63,focus-.65,.16,.18,.36,2);
    b.put('bronze',.74,.63,focus-.65,.16,.18,.36,2);
    // The pinhole is a point of white light: a lens star burns in the aperture
    // and a cone of light leaves it toward the projected image.
    b.star(0,1.37,focus,.5+.35*phase(t,.2,.4),1);
    b.put('veil',0,1.37,focus,.42,.42,.42,1);
    if(t<.43){
      const gather=phase(t,.015,.29);
      for(let n=-1;n<=1;n++){
        b.stick(n*.96,1.2+n*.41,.38,0,1.37,focus*gather,.040,0);
      }
    }
    if(fan>0){
      b.stick(.32,1.37,focus+.22,cx-.47*fan,cy,cz,.044,3);
      b.put('veil',(cx*.5)*.9,(1.37+cy)/2,(focus+cz)/2,.5*fan+.05,.34*fan+.05,(cz-focus)*.5,1);
      b.star(cx,cy,cz,.5*fan,1);
      b.put('veil',cx,cy,cz,fan*.54,fan*.54,.16,3);
      b.put('pinholeprint',cx,.058,cz,1.42*fan,1,1.09*fan,3,0,-.19);
      if(t<.76)hit('image',cx,cz,1.08);
    }
  }),
  light('heliograph','Heliograph Relay','Three tilted signal mirrors send a pulse down a zigzag route. Aim through the returning glints.','line',21,1.1,2,(b,t,d,hit)=>{
    const xs=[0,-1.8,1.7,-.7,0], zs=[0,.23,.49,.72,1],p=phase(t,.17,.81)*4;
    for(let i=0;i<4;i++){
      if(i>0){
        const y=1.47, yaw=(i%2?.54:-.54)+.53*phase(p,i-.55,i+.08);
        const X=xs[i],Z=zs[i]*d;
        b.put('mirror',X,y,Z,.72,.96,1,3,-.09,yaw,.13);
        b.put('hoop',X,y,Z,.74,.98,.85,2,-.09,yaw,.13);
        for(const side of [-1,1]){
          b.stick(X+side*.72,.77,Z,X+side*.72,1.47,Z,.054,2);
          b.stick(X,.65,Z,X+side*.72,.77,Z,.047,2);
        }
        if(p>i-.2&&p<i+.52)b.put('mirrorprint',X,.057,Z,1.27,1,.85,0,0,yaw);
        b.put('orb',xs[i],.15,zs[i]*d,.37,.13,.37,2);
        b.stick(xs[i],.05,zs[i]*d,xs[i],1.36,zs[i]*d,.06,2);
      }
      if(p<=i) continue;
      const f=Math.min(1,p-i),x=xs[i]+(xs[i+1]-xs[i])*f,z=(zs[i]+(zs[i+1]-zs[i])*f)*d;
      b.stick(xs[i],1.45,zs[i]*d,x,1.45,z,.068,1);
      if(f<1||i===3)b.star(x,1.45,z,.31);
      if(f<1)b.put('veil',x,1.45,z,.22,.25,.22,1);
      if(p<i+1||i===3) hit('signal',x,z,1.08);
    }
  }),
  light('chromafold','Chromafold','A folded strip of spectrum opens into seven diverging blades of color.','line',18,1,1.85,(b,t,d,hit)=>{
    const bend=d*.32,incoming=phase(t,.015,.28),fan=phase(t,.275,.80);
    b.stick(0,1.02,.1,0,1.20,Math.max(.11,bend*incoming),.075,1);
    b.put('spectrumglass',0,1.18,bend,.68,.74,.67,3,.08,.47,t*.53);
    b.put('hoop',0,.12,bend,.64,.64,.64,2,Math.PI/2);
    for(let i=0;i<7&&fan>0;i++){
      const l=i-3,x=l*1.16*fan,z=bend+(d-bend)*fan*(1-.047*Math.abs(l)),h=1.2+fan*(.30-.17*Math.abs(l));
      b.stick(l*.045,1.2,bend+.16,x,h,z,.052,i);
      b.put('spectrumglass',x,h,z,.24,.37,.62,i,.18,l*.11,-l*.19);
      const angle=l*.14;
      b.put('prismprint',x*.65,.061,bend+(z-bend)*.57,.46,1,Math.max(.16,(z-bend)*.49),i,0,angle);
      if(t<.83)hit('spectrum',x,z,.72);
    }
  },rainbow)
// Optical projections already mark the floor. Keep the solid strike
// underneath the instruments so reflected beams and woven thread stay legible.
].map(spell => lightSurface({...spell,reliefScale:({luxweaver:.28,needlecamera:.32,heliograph:.34,chromafold:.35,lanterncrossing:.48})[spell.id]}));
