import { cosmicSurface } from '../surfaces/cosmic.js';
import { spell, phase, pulse, TAU, sin, cos } from './brush.js';

const galaxy=['#ac83ff','#fff1d8','#5ccfff','#ff83c8'];
function cosmic(id,label,hint,cast,range,radius,duration,paint) {
  // The rolling arms and the tacking prow revisit their own path. Leave
  // small, separated star prints so the previous sweep stays in the rear.
  const trail = id === 'galaxywheel' || id === 'heliopausesail'
    ? { contactScale: .48, reliefScale: .52 } : {};
  return spell({id,label,hint,element:'cosmic',cast,range,radius,duration,...trail},galaxy,paint);
}
const dipX=[-2.9,-1.6,-.6,.1,2.5,2.1,-.6], dipZ=[1.8,.9,.65,-1.3,-1.45,.55,.65];
export const cosmics=[
  cosmic('spectralbinary','Spectral Binary','Two stars spiral toward one another at the mark and merge in a compact flare.','zone',20,3.1,2.3,(b,t,d,hit)=>{
    const q=phase(t,.08,.69),r=2.65*(1-q),a=q*8,tint=[2,3];
    for(let i=0;i<2;i++){
      const f=a+i*Math.PI,x=cos(f)*r,z=sin(f)*r*.74,y=1.35+.35*sin(f);
      const tide=.14*pulse(t,.18,.69);
      b.put('veil',x,y,z,.86+tide,.83,.86,tint[i]);
      b.put('orb',x,y,z,.48+tide,.48,.48,tint[i]);
      for(let n=0;n<4;n++){
        const f=n*.25+t*2.1,A=f*TAU;
        b.put('hoop',x+.48*cos(A),y+.4*sin(A),z,.15,.24,.12,tint[i],1.13,A,.51);
      }b.star(x,y,z,.63);
      for(let j=1;j<=9;j++){
        const u=Math.max(0,q-j*.014),A=u*8+i*Math.PI,R=2.65*(1-u);
        b.put('seed',cos(A)*R,1.35+.35*sin(A),sin(A)*R*.74,.13-j*.009,.12-j*.008,.13-j*.009,tint[i]);
      }
      const outflow=pulse(t,.14,.67);
      for(let j=1;j<8;j++){
        const f=j/8,A=a+i*Math.PI+f*.72;
        b.put('veil',x*(1-f)+.56*outflow*sin(A)*sin(f*Math.PI),y+(1.35-y)*f+.23*sin(f*Math.PI),z*(1-f),outflow*(.13+.12*f),outflow*.13,outflow*.15,tint[i]);
      }
      if(t>.11&&t<.68)hit('orbit',x,z,.82);
    }
    for(let j=0;j<16;j++){
      const f=j/16,R=.32+(1-q)*1.95,A=f*TAU+q*7;
      const eject=phase(t,.65,.91);
      b.put('gem',cos(A)*(R+2.1*eject),1.35+sin(A)*.24+.53*eject*sin(j*2.4),sin(A)*(R*.7+1.54*eject),.066,.12,.066,j%2?2:3,0,A,A);
    }
    const flash=pulse(t,.62,.89);b.star(0,1.4,0,flash*2.7,1);
    if(t>.66&&t<.74)hit('nova',0,0,1.62);
  }),
  cosmic('ladleofstars','Ladle of Stars','A seven-point constellation draws itself on the ground and pours starlight from its bowl.','zone',21,3.6,2.45,(b,t,d,hit)=>{
    const p=phase(t,.03,.55)*6,tilt=phase(t,.48,.72),lift=phase(t,.15,.49);
    b.put('starchart',0,.045,0,2.92,1,1.97,0,0,-.11);
    for(let i=0;i<6;i++){
      const x=dipX[i],z=dipZ[i],y=.68+.36*lift+.23*tilt*(x+2.9);
      const xx=dipX[i+1],zz=dipZ[i+1],yy=.68+.36*lift+.23*tilt*(xx+2.9);
      b.put('orb',x,y,z,.13,.13,.13,i%2?2:3);
      b.star(x,y,z,i<=p?.30:.14,1);
      b.stick(x,y,z,xx,yy,zz,.047,i%2?0:2);
      if(i<p){
        const f=Math.min(1,p-i),X=x+(xx-x)*f,Z=z+(zz-z)*f,Y=y+(yy-y)*f;
        b.stick(x,y,z,X,Y,Z,.081,2);
        if(f<1)hit('trace',X,Z,.8);
      }
    }
    // Starlight leaves the low edge of the tilting bowl in three separate pours.
    b.put('starbowl',1.05,1.18+.30*tilt,-.48,1.26,.46+.17*lift,.73,0,0,0,tilt*.55);
    for(let j=0;j<9;j++){
      const a=TAU*j/9,x=1.26*cos(a);
      b.star(1.05+x*cos(tilt*.55),1.18+.30*tilt+x*sin(tilt*.55),-.48+.73*sin(a),j%3?.10:.19,j%2?1:2);
    }
    for(let n=0;n<3;n++){
      const k=.39+n*.125,f=phase(t,k,k+.27);
      if(!f)continue;
      const X=-1.57+n*1.25,Z=.67-n*.54;
      for(let j=0;j<7;j++){
        const u=Math.max(0,f-j*.067);
        const x=.04+(X-.04)*u,z=-.42+(Z+.42)*u;
        const y=1.09+1.18*sin(Math.PI*u)-.97*u;
        if(j%2===0)b.star(x,y,z,.26-j*.026,n%2?2:1);
        else b.put('gem',x,y,z,.085,.14,.085,3);
      }
      if(f>.83&&t<k+.38){
        b.put('pinholeprint',X,.058,Z,.86,1,.78,2);
        hit(n,X,Z,1.12);
      }
    }
  }),
  cosmic('galaxywheel','Cartwheel Galaxy','A tilted spiral galaxy rolls down the lane. Its two bright arms sweep the outer edges.','line',20,2.1,2.25,(b,t,d,hit)=>{
    const z=d*phase(t,.1,.8),theta=t*11;
    b.put('orb',0,1.65,z,.44,.44,.44,1);
    b.put('rim',0,1.65,z,.53,.53,.53,3,.92,theta*.22);
    const spray=phase(t,.67,.91);
    for(let k=0;k<12;k++){
      const A=k*TAU/12+t*.4,tr=1.4+spray*(.85+k%3*.15);
      b.put('gem',tr*cos(A),1.65+tr*.65*sin(A),z+tr*.7*sin(A),.045+.09*spray,.066+.12*spray,.055,k%2?2:3,0,A);
    }
    for(let k=0;k<23;k++){
      const r=.58+1.52*(k%7)/6,a=theta+(k*2.4),size=.03+.032*(k%3);
      b.put('gem',r*cos(a),1.65+r*.64*sin(a),z+r*.7*sin(a),size,size*1.8,size,k%2?2:3);
    }
    for(let arm=0;arm<2;arm++){
      let x=0,y=1.65,Z=z;
      for(let j=1;j<=15;j++){
        const r=j*.135,a=theta+arm*Math.PI+j*.205,X=r*cos(a),Y=1.65+r*.65*sin(a),zz=z+r*.7*sin(a);
        b.stick(x,y,Z,X,Y,zz,.025+j*.003,arm?0:2);
        const cloud=.16+.23*j/15;
        b.put('veil',X,Y,zz,cloud*1.31,cloud*.57,cloud*.76,arm?0:2,.5,a);
        if(j%3===0)b.star(X,Y,zz,.19);
        x=X;y=Y;Z=zz;
      }
      if(t>.1&&t<.82)hit('arm',x,Z,.91);
    }
    if(t>.1&&t<.82)hit('bulge',0,z,.68);
  }),
  cosmic('heliopausesail','Heliopause Sail','A four-sided solar sail tacks left, then right. The luminous prow strikes along its curved course.','line',22,1.4,2.3,(b,t,d,hit)=>{
    const p=phase(t,.08,.83),x=2.4*sin(p*TAU),z=p*d,h=1.5,bank=.52*cos(p*TAU);
    const sx=cos(bank),sy=sin(bank);
    for(const s of [-1,1]){
      const X=x+s*1.35*sx,Y=h+s*1.35*sy;
      const spread=.15+.85*phase(t,.035,.26),tack=.56*cos(p*TAU);
      b.put('solarfilm',x,h+.26,z-.37,s*1.39*spread,1.31,2.46,s>0?2:3,0,tack,bank);
      b.put('bronze',x,h+.13,z-.4,.095,2.62,.09);
      b.stick(X,Y,z,x,h+1.65,z-.55,.045,1);b.stick(X,Y,z,x,h-.95,z-.4,.045,1);
      b.stick(X,Y,z,x,h,z+.9,.052,0);
      for(let j=1;j<3;j++){
        const u=j/3;
        b.stick(x+(X-x)*u,h+1.65*(1-u)+(Y-h)*u,z-.55*(1-u),x+(X-x)*u,h-.95*(1-u)+(Y-h)*u,z-.4*(1-u),.024,s>0?2:3);
      }
    }
    b.put('gem',x,h,z,.21,.25,.84,0);
    for(let j=0;j<14;j++){
      const q=Math.max(0,p-j*.012),xx=2.4*sin(q*TAU),zz=q*d;
      for(const side of [-1,1]){
        const scale=.10*(1-j/18);
        b.put('gem',xx+side*.31,h-.13-j*.03,zz-.64,scale,scale,scale*2,side<0?2:3);
      }
    }
    // Solar wind: gold streaks pour past the sail, with a field of far stars behind.
    for(let k=0;k<22;k++){
      const f=(k*.4137+t*(1.1+.5*(k%3)))%1,lx=x+((k*.7391)%1-.5)*5.2,ly=.5+((k*.3173)%1)*2.8;
      const fade=Math.sin(Math.PI*f);
      b.put('seed',lx,ly,z+2.8-f*7.2,.028+.02*fade,.028,.55+.5*fade,k%4===0?3:1);
    }
    for(let k=0;k<16;k++){
      const tw=.5+.5*Math.sin(t*9+k*2.1);
      b.put('seed',-4+((k*.6180)%1)*8,.4+((k*.4142)%1)*3.6,z+3+((k*.2236)%1)*6,.04*tw,.04*tw,.04*tw,k%3?1:2);
    }
    b.star(x,h,z+.9,.45);if(t>.08&&t<.86)hit('prow',x,z+.9,1.4);
  }),
  cosmic('violettransit','Violet Transit','A violet moon passes across a bright stellar disk. At totality a narrow shadow tracks across the target.','zone',21,2.8,2.35,(b,t,d,hit)=>{
    const p=phase(t,.12,.83),x=-3.35+6.7*p;
    b.put('stellarDisk',0,2.65,0,1.36,1.36,.38,2);b.ring(0,2.65,0,1.52,1,0);
    const eclipse=Math.max(0,1-Math.abs(x)/2.45);
    const corona=pulse(t,.31,.66);
    for(let j=0;j<8;j++){
      const A=j*TAU/8+.32*t,spread=1.31+.24*corona;
      b.put('hoop',spread*cos(A),2.65+spread*sin(A),0,.19+.13*corona,.33+.24*corona,.19,3,0,.33,A);
    }
    // A starfield around the disk and an orbit arc the moon rides.
    for(let k=0;k<26;k++){
      const tw=.5+.5*Math.sin(t*8+k*1.9),a=k*2.399,r=1.9+((k*.3819)%1)*2.2;
      b.put('seed',r*cos(a),2.65+r*sin(a)*.85,-.3-((k*.2718)%1)*.5,.045*tw+.01,.045*tw+.01,.045*tw+.01,k%3?1:3);
    }
    for(let j=0;j<18;j++){
      const q=j/17,ox=-3.35+6.7*q;
      b.put('seed',ox,2.65+.18*Math.sin(q*Math.PI*2),.45,.035,.035,.035,0);
    }
    const lunarRadius=.88+.80*eclipse;
    b.put('transitMoon',x,2.65,0,lunarRadius,lunarRadius,lunarRadius,0);
    for(let i=0;i<18;i++){
      const a=i*TAU/18+.12*t,R=1.48+.34*pulse(t,.39,.65);
      b.stick(1.39*cos(a),2.65+1.39*sin(a),0,R*cos(a),2.65+R*sin(a),0,.038,1);
    }
    if(Math.abs(x)<2.45){
      const contact=x*.89;
      const aligned=1-Math.abs(x)/2.45;
      b.stick(x,2.50,.64,contact,.13,1.24,.09+.09*aligned,2);
      b.put('orb',contact,.077,1.24,.41+.63*aligned,.032,.72+.25*aligned,2);
      b.put('hoop',contact,.105,1.24,.51+.63*aligned,.77+.25*aligned,.63,3,Math.PI/2);
      if(aligned>.48){
        b.star(contact,.2,1.24,.24+.39*aligned,1);
        hit('umbra',contact,1.24,.99);
      }
    }
  })
].map(cosmicSurface);
