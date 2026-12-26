import { shadowSurface } from '../surfaces/shadow.js';
import { spell, phase, pulse, TAU, sin, cos } from './brush.js';

// The palette keeps its lilac values (they are the cast's preset accent); the
// brush's shadow branch darkens them to ink and keeps colour for the rim light.
const dusk=['#b090ff','#eddcff','#7235bf','#b44ea8'];
// What the shapes are actually painted with: bodies of ink, a dim violet for the
// small accents that catch the rim light.
const ink=['#0d0620','#34236e','#06030e','#1d0a2a'];
// Silver is reserved for narrow seams, eyes and points. The veil and
// footprint retain their dark paint, independent of the studio light.
const accents = {
  gloammoth: ['#8451be','#edd4ff',ink[2],ink[3],'#d9acff'],
  longhound: ['#996ebc','#a9f2ff','#68458d',ink[3],'#d3b8ff',ink[2]],
  thornstitch: ['#c380dd','#ffcef4','#6b4398','#f5aaff','#f4c1ff',ink[2]]
};
function shadow(id,label,hint,cast,range,radius,duration,paint) {
  const tones = accents[id];
  const spec = spell({id,label,hint,element:'shadow',contactScale:.48,cast,range,radius,duration,inkTints:tones ?? ink},dusk,paint);
  if (!tones) return spec;
  return {
    ...spec,
    update(brush,t,reach,strike) {
      spec.update(brush,t,reach,strike);
      // Hold the silhouette through the last contact before dissolving it.
      brush.material.uniforms.alpha.value = phase(t+.012,0,.075)*(1-phase(t,.92,1));
    }
  };
}
export const shadows=[
  shadow('gloammoth','Gloam Moth','A broad-winged moth swerves down the lane, dusting the ground with violet scales beneath each wingbeat.','line',19,1.5,2.05,(b,t,d,hit)=>{
    const p=phase(t,.08,.8),x=1.22*sin(p*TAU*1.25),z=p*d,y=1.64+.32*sin(p*15),flap=.25+.85*sin(p*23);
    b.put('gem',x,y,z,.18,.22,.82,2);
    for(const s of [-1,1]){
      const X=x+s*1.48*cos(flap),Y=y+1.48*sin(flap);
      const shadeX=x+s*(.19+.82*cos(flap));
      b.put('wingprint',x,.071,z+.27,s*1.56*cos(flap),.045,1.25,2);
      if(t>.08&&t<.83)hit('wings',shadeX,z+.27,.91);
      b.stick(x,y,z+.38,X,Y,z+.94,.044,4);
      b.stick(X,Y,z+.94,x+s*.38,y,z-.62,.055,4);
      b.put('shadeWing',x,y,z,s*1.47,1,1.19,0,0,0,s*flap);
      b.put('veil',x+s*.65*cos(flap),y+.72*sin(flap),z+.1,.41,.09,.39,3,0,0,s*flap);
      for(let k=0;k<4;k++){
        const w=.55+k*.18;
        b.stick(x,y+.06,z+.1,x+s*w*cos(flap),y+.07+w*sin(flap),z+.57-k*.31,.033,4);
      }
      const ocX=x+s*.85*cos(flap),ocY=y+.85*sin(flap)+.07;
      b.put('orb',ocX,ocY,z+.18,.23,.075,.33,1,0,s*.3,s*flap);
      b.put('orb',ocX,ocY+.055,z+.18,.09,.04,.16,2,0,s*.3,s*flap);
      b.stick(x,y,z+.46,x+s*.22,y+.34,z+.82,.029,1);
      for(let j=1;j<=5;j++)b.put('gem',X+s*j*.026,Y-j*.16,z-j*.21,.038,.1,.05,0);
    }

  }),
  shadow('longhound','Long Hound','A low shadow hound runs the line before springing forward in a long final pounce.','line',23,1.35,2.3,(b,t,d,hit)=>{
    const run=phase(t,.04,.49),leap=phase(t,.49,.81),p=.57*run+.43*leap;
    const lateral=2.15*sin(TAU*p),yaw=Math.atan2(TAU*2.15*cos(TAU*p),d),z=0;
    b.pose(lateral,d*p,yaw);
    const y=1.05+.15*Math.abs(sin(t*36))+1.8*sin(Math.PI*leap);
    for(let j=0;j<10;j++){
      const f=j/10,tail=z-.85-j*.155,puff=.18*(1-f);
      b.put('seed',sin(j*.85+t*7)*f*.25,y+.18+.45*f,tail,puff,puff*1.3,puff*1.6,j%2?0:2);
    }
    b.put('shadeHound',0,y,z,1.,1.,1.,2);
    // Follow the sculpted back from the haunch over the neck to the brow.
    b.stick(0,y+.54,z-.66,0,y+.40,z-.13,.038,4);
    b.stick(0,y+.40,z-.13,0,y+.69,z+.53,.038,4);
    b.stick(0,y+.69,z+.53,0,y+.94,z+.91,.042,4);
    b.put('gem',0,y+.53,z+1.60,.088,.073,.067,2);
    b.put('gem',0,y+.37,z+1.24,.116,.074,.28,2,-.15);
    b.put('veil',0,y+.12,z-.85,.23,.18,.59,5);
    b.stick(0,y+.04,z-.84,0,y+.64,z-1.55,.13,2);
    for(const s of [-1,1]){
      b.put('gem',s*.18,y+.90,z+.90,.12,.22,.15,2,-.40);
      b.put('cone',s*.17,y+1.08,z+.84,.13,.48,.15,2,-.47,s*.26);
      b.put('cone',s*.17,y+.34,z+1.34,.049,.15,.049,1,Math.PI);
      b.put('gem',s*.25,y+.31,z+.55,.12,.22,.19,2,-.49);
      b.star(s*.228,y+.72,z+1.10,.11,1);
      for(const end of [-1,1]){
        const stride=.43*sin(t*29+s*2+end*2)*(1-leap)+.54*end*leap,hip=z+end*.62;
        b.stick(s*.26,y,hip,s*.29,y-.44,hip+stride,.095,0);
        b.put('orb',s*.33,y-.91,hip+stride*.61+.21,.13,.10,.21,0);
        b.stick(s*.29,y-.44,hip+stride,s*.33,y-.92,hip+stride*.61+.16,.069,2);
      }
    }
    if(t>.12&&t<.82)hit('pounce',lateral+sin(yaw),p*d+cos(yaw),leap>.8?1.35:.79);
  }),
  shadow('nightgnomon','Night Gnomon','A black sundial casts a rotating shadow. Only the sweeping hand strikes the dial face.','zone',20,3.4,2.45,(b,t,d,hit)=>{
    const q=phase(t,.16,.8),a=q*TAU-.84;
    b.put('shadeDial',0,.079,0,2.18,1,2.18,2);
    b.put('hoop',0,.104,0,2.87,2.87,.48,1,Math.PI/2);

    b.put('gem',0,1.12,0,.47,1.66,.71,2,-.31);
    b.put('panel',0,.95,0,.94,.88,.78,0,0,.95,.23);
    b.put('orb',-1.30*cos(a),1.37,-1.30*sin(a),.105,.105,.105,0);
    for(let i=0;i<12;i++){
      const u=i*TAU/12,alignment=Math.max(0,1-Math.abs(Math.atan2(sin(a-u),cos(a-u)))*4.2);
      b.put('slab',2.56*cos(u),.12,2.56*sin(u),.14,.12,.47,1,0,Math.PI/2-u);
      if(alignment>0){
        b.put('gem',2.55*cos(u),.18,2.55*sin(u),.12,.09+.31*alignment,.25,1,0,Math.PI/2-u);
        b.put('pinholeprint',2.55*cos(u),.14,2.55*sin(u),.66*alignment,1,.55*alignment,3);
      }
    }
    for(let i=1;i<=5;i++){
      const r=.57*i,x=r*cos(a),z=r*sin(a);
      b.put('slab',(r-.285)*cos(a),.184,(r-.285)*sin(a),.32-i*.020,.027,.65,0,0,Math.PI/2-a);
      b.put('gem',x,.146,z,.11,.019,.20,3,0,Math.PI/2-a);
      if(t>.16&&t<.82&&Math.abs(sin(a*6))<.56)hit('hand',x,z,.59);
    }
    b.star(2.78*cos(a),.21,2.78*sin(a),.21,1);
  }),
  shadow('cellardoor','Cellar Door','A dark cellar door opens under the target. Reaching fingers curl over the rim before the lid slams shut.','zone',18,2.3,2.4,(b,t,d,hit)=>{
    const open=phase(t,.13,.36)*(1-phase(t,.61,.72)),a=open*1.48;
    b.pose(0,0,1.05);
    b.put('abyss',0,.083,0,1.64,1,1.29,2);
    const cave=phase(t,.17,.43)*(1-phase(t,.63,.72)),lip=.43;
    for(const side of [-1,1]){
      b.put('slab',side*1.56,lip*.5,0,.21,lip,2.75,0);
      b.segment('slab',side*1.48,lip, -1.22,side*(1.43-.54*cave),lip-.32*cave,-.61,.15,.23);
      b.segment('slab',side*1.48,lip,.88,side*(1.42-.52*cave),lip-.31*cave,1.24,.16,.17);
    }
    // Do not send a singular instance normal matrix when the recess is closed.
    for(let j=1;j<=4&&cave>.001;j++){
      const deep=j/5;
      b.put('slab',0,.13+(1-deep)*.18,-.87+.27*j,(1.82-.28*j)*cave,.06,.085,0);
    }
    for(let k=-2;k<=2;k++){
      b.put('slab',k*.615,.14+1.25*sin(a),-1.25+1.25*cos(a),.59,.14,2.5,0,-a);
    }
    for(const along of [.46,1.99]){
      b.put('slab',0,.22+along*sin(a),-1.25+along*cos(a),3.12,.13,.18,1,-a);
    }
    b.put('rim',0,.23+1.98*sin(a),-1.25+1.98*cos(a),.25,.28,.24,3,Math.PI/2-a);
    if(open>.001)b.put('veil',0,.26,0,.53,.19,.41,2);
    for(const x of [-1.65,1.65])b.stick(x,.13,-1.32,x,.13,1.32,.082,1);
    b.stick(-1.52,.21+1.24*sin(a),-1.25+1.24*cos(a),1.52,.21+1.24*sin(a),-1.25+1.24*cos(a),.052,2);
    for(const side of [-1,1]){
      b.put('gem',side*1.42,.22+2.19*sin(a),-1.25+2.19*cos(a),.12,.13,.12,1);
    }
    const hand=pulse(t,.27,.73);
    if(hand>.001)for(const s of [-1,1]) for(let i=0;i<4;i++){
      const x=s*(.72+i*.19),z=.58+i*.105,h=(1.28-i*.16)*hand;
      if(!i){
        b.put('orb',s*.97,.25+hand*.44,.54,.42,.45*hand+.01,.21,2,-.46,0,s*.22);
        b.put('veil',s*.97,.36+hand*.39,.54,.59,.68*hand+.02,.37,0);
      }
      b.stick(x,.13,z,x,h+.15,z+.25,.068,2);
      b.stick(x,h+.15,z+.25,x+s*.06,h*.76+.15,z+.51,.057,3);
      b.put('gem',x+s*.06,h*.76+.12,z+.51,.065,.13,.07,1);
    }
    if(t>.37&&t<.51)hit('clutch',.85*sin(1.05),.85*cos(1.05),1.55);
    if(t>.69&&t<.77)hit('lid',0,0,2.15);
  }),
  shadow('thornstitch','Thornstitch','A crooked seam stitches forward along the floor. Side thorns unfold successively from its bends.','line',20,1.2,2.25,(b,t,d,hit)=>{
    const p=phase(t,.035,.78)*5;
    for(let i=0;i<5;i++){
      const f=Math.max(0,Math.min(1,p-i));
      if(!f)continue;
      const s=i%2?1:-1,x0=i===0?0:-s*.59,x1=s*.59,z0=d*i/5,z1=d*(i+1)/5;
      const x=x0+(x1-x0)*f,z=z0+(z1-z0)*f;
      b.stick(x0,.11,z0,x,.12,z,.092,2);
      b.stick(x0,.205,z0,x,.215,z,.063,1);
      const mid=(x0+x)*.5,midZ=(z0+z)*.5;
      b.put('abyss',mid,.058,midZ,.17,1,Math.max(.15,(z-z0)*.48),5,0,s*.18);
      b.stick(mid-.19,.11,midZ-.11,mid,.27,midZ,.034,3);
      b.stick(mid,.27,midZ,mid+.21,.11,midZ+.13,.034,3);
      const k=.11+i*.125,raise=phase(t,k,k+.075),clasp=phase(t,k+.047,k+.14),recoil=phase(t,k+.148,k+.26);
      const tall=raise*(1-recoil),width=1.04*(1-clasp)+.08+.64*recoil;
      for(const side of [-1,1]){
        const base=x+side*.98,joint=x+side*(1.26-.28*clasp),tip=x+side*width;
        b.stick(base,.12,z,joint,.17+.92*tall,z-.16,.104,2);
        b.stick(joint,.17+.92*tall,z-.16,tip,.16+1.50*tall,z,.094,3);
        b.put('gem',tip,.15+1.49*tall,z,.16,.30,.17,1,0,0,-side*.65);
        if(clasp>.76&&recoil<.35)hit(i,tip,z,.73);
      }
      if(f<1){
        b.put('gem',x,.29,z,.11,.14,.47,1,.38,s*.23);
        hit('thread',x,z,.73);
      }
    }
  })
].map(shadowSurface);
