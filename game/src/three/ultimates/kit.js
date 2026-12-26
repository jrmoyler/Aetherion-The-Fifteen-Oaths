// The stage the thirty Oath Ultimates are built on: a small set of bespoke shader layers and authored
// geometry, a tween clock, and the budget every recipe is held to. Each recipe (oath-NN.js) composes its
// own show from these; nothing here knows about a particular ultimate.
//
// Rules the kit enforces
//   - every emissive colour goes through hdr() and stays at or under 2.0 (bloom threshold 1.9, cap 2.4);
//   - a show allocates when it is built, never while it runs: tweens live in a fixed pool, particle
//     motion is computed in the vertex shader from seeds, instance matrices are written through scratch;
//   - a show is kept and reused the next time the same ultimate fires, and disposed on context loss;
//   - each tier has a hard budget (ULT_BUDGET) that game/src/three/ultimates/ultimates.test.mjs checks
//     for every recipe. `low` thins particles, drops the light and distortion-like extras, and keeps
//     the hero form and the ground mark, so a low-end player sees the same spell, cheaper.
import { workedSurface } from './surface.js';
import * as THREE from 'three';
import { FX_PALETTE, hdr } from '../fx-palette.js';

/** Per show, at its busiest moment. draws = visible meshes, tris = triangles submitted, points = particles. */
export const ULT_BUDGET = Object.freeze({
  low: Object.freeze({ draws: 9, tris: 12000, points: 420, particles: 0.3, light: false, detail: 0 }),
  medium: Object.freeze({ draws: 15, tris: 30000, points: 1400, particles: 0.65, light: true, detail: 1 }),
  high: Object.freeze({ draws: 20, tris: 48000, points: 2600, particles: 1, light: true, detail: 2 }),
});
export const ultTier = (name) => ULT_BUDGET[name === 'ultra' ? 'high' : name] ? (name === 'ultra' ? 'high' : name) : 'medium';
/** One tier down, for an ultimate somebody else fired. */
export const reducedTier = (name) => (name === 'high' ? 'medium' : 'low');

const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h21(i+g),h21(i+g+7.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
const HEAD = /* glsl */`uniform float uTime,uGrow,uFade,uSeed,uA,uB;uniform int uKind;uniform vec3 uCore,uMid,uRim;varying vec2 vUv;`;
const gramp = /* glsl */`vec3 gramp(float k){return mix(uRim,uMid,smoothstep(0.,.75,k))*.82;}`;
const ramp = /* glsl */`vec3 ramp(float k){return mix(uRim,uMid,smoothstep(0.,.6,k))+uCore*pow(clamp(k,0.,1.),3.)*.45;}`;

// ---- ground disc: nine procedural floor treatments. uA is the fuse (0..1 fill), uB a free angle/amount.
const DISC_F = HEAD + NOISE + gramp + /* glsl */`
void main(){
  vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); if(r>1.) discard;
  float rim=(1.-smoothstep(.9,1.,r)), grow=(1.-smoothstep(uGrow-.12,uGrow,r)), k=0.;
  if(uKind==0){ vec2 v=vor(p*5.+uSeed); float c=(1.-smoothstep(.0,.09,v.y-v.x)); k=c*(1.2-r)+.25*(1.-smoothstep(.0,.5,r))*fbm(p*6.+uTime*.3); }            // cracks
  else if(uKind==1){ float ring=(1.-smoothstep(.0,.03,abs(r-.94)))+(1.-smoothstep(.0,.02,abs(r-.7)))*.7+(1.-smoothstep(.0,.02,abs(r-.42)))*.5; float tick=step(.5,fract(a*uB/6.2832+uTime*.05))*(1.-smoothstep(.0,.06,abs(r-.82))); float spoke=smoothstep(.46,.5,abs(fract(a*uB/6.2832)-.5))*step(.42,r)*step(r,.7)*.6; k=ring+tick+spoke; } // sigil
  else if(uKind==2){ float w=sin(r*26.-uTime*5.)*.5+.5; k=pow(w,3.)*(1.-r)*1.2+(1.-smoothstep(.0,.04,abs(r-.95))); k+=.3*fbm(p*4.+vec2(uTime*.4,0.))*(1.-r); }          // ripples
  else if(uKind==3){ vec2 v=vor(p*7.+uSeed); float f=smoothstep(.0,.5,v.y-v.x); k=(1.-f)*.9+fbm(p*14.)*.35; k*=.55+.45*(1.-smoothstep(.2,1.,r)); }                     // frost
  else if(uKind==4){ float ring=(1.-smoothstep(.0,.025,abs(r-.95)))+(1.-smoothstep(.0,.015,abs(r-.88))); float marks=smoothstep(.44,.5,abs(fract(a*12./6.2832)-.5))*step(.74,r)*step(r,.88); float ha=a-uB; float hand=(1.-smoothstep(.0,.035,abs(sin(ha*.5)))) *step(cos(ha*.5),1.)*step(r,.8)*step(0.,cos(ha)); k=ring+marks+hand*1.3+.12*(1.-r); } // clock
  else if(uKind==5){ float e=fbm(p*5.+uSeed); float glow=smoothstep(.55,.9,e+ (1.-r)*.5)*(.6+.4*sin(uTime*3.+e*20.)); k=glow*1.3+(1.-smoothstep(.0,.05,abs(r-.96)))*.6; }  // molten
  else if(uKind==6){ vec2 g=p*6.; g.x+=step(1.,mod(floor(g.y),2.))*.5; vec2 c=abs(fract(g)-.5); float line=smoothstep(.46,.5,max(c.x,c.y)); float scan=(1.-smoothstep(.0,.1,abs(fract(r-uTime*.6)-.5)-.4)); k=line*(.4+scan)+(1.-smoothstep(.0,.03,abs(r-.95))); } // grid
  else if(uKind==7){ float sw=fbm(vec2(a*2.+r*6.-uTime*1.5, r*5.)); float arm=pow(sin(a*3.+r*9.-uTime*2.5)*.5+.5,2.); k=(sw*.7+arm*.8)*smoothstep(.0,.25,r)*(1.-r*.3)+(1.-smoothstep(.0,.2,r))*-.6; k=max(k,0.); }        // vortex
  else { float m=fbm(p*5.+uSeed)*fbm(p*11.-uSeed); float vein=(1.-smoothstep(.0,.04,abs(fbm(p*3.+uSeed)-.5))); k=m*2.2+vein*.6; k*=(1.-smoothstep(.3,1.,r))+.3; }           // growth
  float fuse=uA>0.?(1.-smoothstep(.0,.04,abs(r-uA)))*1.5+step(r,uA)*.18:0.;
  float al=clamp((k*grow+fuse)*rim*uFade,0.,1.);
  gl_FragColor=vec4(gramp(clamp(k,0.,1.))*al,al);
}`;
// ---- darkness: a soft ground shadow (normal blending) that sets an emissive effect off against bright ground.
const SHADE_F = HEAD + NOISE + /* glsl */`
void main(){ vec2 p=vUv*2.-1.; float r=length(p); float n=fbm(p*3.+uTime*.15); float al=(1.-smoothstep(.25+.2*n,1.,r))*uGrow*uFade; gl_FragColor=vec4(uRim*.06,al*uA); }`;
// ---- pillar: an open cylinder. kinds: flame, light, lightning, water, vapour, void.
const PILLAR_V = /* glsl */`uniform float uTime,uGrow,uB;uniform int uKind;varying vec2 vUv;varying float vN;
void main(){ vUv=uv; vec3 q=position; float w=sin(q.y*3.+uTime*4.)*.5+sin(q.y*7.-uTime*6.)*.25; q.xz*=uKind==6?.5+uv.y*(.45+uGrow*.6):1.+w*uB*(.3+uv.y); q.y*=uGrow; vN=abs(normalize(normalMatrix*normal).z); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`;
const PILLAR_F = HEAD + NOISE + ramp + /* glsl */`varying float vN;
void main(){ float y=vUv.y, x=vUv.x, k=0., top=(1.-smoothstep(.3,1.,y)), foot=smoothstep(0.,.06,y);
  if(uKind==0){ float n=fbm(vec2(x*7.,y*3.-uTime*2.6+uSeed)); k=smoothstep(.25+y*.5,.95,n+.35*(1.-y)); }
  else if(uKind==1){ float st=fbm(vec2(x*18.,y*1.2-uTime*1.4)); k=(.3+.7*st)*(.25+.75*vN*vN); }
  else if(uKind==2){ float beat=floor(uTime*13.); for(int i=0;i<3;i++){ float s=float(i)*7.3+beat*1.7+uSeed, c=y*9.+float(i)*.37, i0=floor(c), f=c-i0; float cx=h21(vec2(s,3.))+(mix(h21(vec2(i0,s)),h21(vec2(i0+1.,s)),f)-.5)*.16; float d=abs(fract(x-cx+.5)-.5); float on=step(.25,h21(vec2(s,9.))); k+=on*((1.-smoothstep(.004,.013,d))*1.1+(1.-smoothstep(.0,.07,d))*.28); } top=1.-smoothstep(.75,1.,y); }
  else if(uKind==3){ float n=fbm(vec2(x*8.,y*4.+uTime*uA)); float foam=smoothstep(.6,.75,fbm(vec2(x*20.,y*9.+uTime*uA*1.6))); k=.35+n*.5+foam; }
  else if(uKind==4){ float n=fbm(vec2(x*5.+uTime*.2,y*2.5-uTime*.5+uSeed)); k=smoothstep(.3,.8,n)*.8; }
  else if(uKind==6){ float c=x*13.; vec2 id=vec2(floor(c),uSeed); float t=abs(fract(c)-.5)*2., lim=.3+.66*h21(id)*h21(id+3.)*pow(1.-t,1.5)+.16*pow(1.-t,1.2)+.05*sin(x*25.13+uSeed); float d=lim-y, on=smoothstep(0.,.02,d); k=on*(.3+.35*y+(1.-smoothstep(.02,.09,d))*.75); float al=on*uFade*.92; gl_FragColor=vec4(ramp(clamp(k,0.,1.05))*al,al); return; }
  else { float n=fbm(vec2(x*6.,y*5.-uTime*1.2)); k=pow(1.-vN,2.)*.9+smoothstep(.55,.75,n)*.8; }
  float al=clamp(k*top*foot*uFade*(.45+.55*vN),0.,1.)*.85;
  gl_FragColor=vec4(ramp(clamp(k*top,0.,1.1))*al,al);
}`;
// ---- dome: fresnel shell. kinds: facets (mirror), frost, dark, canopy.
const DOME_V = /* glsl */`uniform float uGrow;varying vec2 vUv;varying vec3 vNw,vVw,vP;
void main(){ vUv=uv; vP=position; vec4 w=modelMatrix*vec4(position*vec3(1.,uGrow,1.),1.); vNw=normalize(mat3(modelMatrix)*normal); vVw=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
// dark: the lights are out for six seconds of fighting, so the shell shades who is inside it and does not hide them.
const DOME_F = HEAD + NOISE + ramp + /* glsl */`varying vec3 vNw,vVw,vP;
void main(){ float fr=pow(1.-abs(dot(normalize(vNw),normalize(vVw))),2.2), k=fr;
  vec2 s=vec2(atan(vP.z,vP.x)*3.,vP.y*5.);
  if(uKind==0){ vec2 v=vor(s*1.6+uSeed); float edge=(1.-smoothstep(.0,.1,v.y-v.x)); float glint=step(.86,h21(floor(s*1.6)+floor(uTime*3.))); k=fr*.9+edge*.8+glint*.5*uA; }
  else if(uKind==1){ vec2 v=vor(s*2.2); k=fr+(1.-smoothstep(.0,.12,v.y-v.x))*.6+fbm(s*3.)*.25; }
  else if(uKind==2){ float n=fbm(s+uTime*.3); k=fr*1.2+smoothstep(.62,.7,n)*.3; float body=.4*uFade*smoothstep(0.,.3,uGrow); gl_FragColor=vec4(uRim*.05*(1.-fr)+ramp(k)*fr*.9, clamp(body*(1.-fr*.4)+fr,0.,1.)*uFade); return; }
  else { float n=fbm(s*1.4+vec2(0.,uTime*.25)); k=fr*.6+smoothstep(.5,.8,n)*.35; }
  float al=clamp(k*uFade*smoothstep(0.,.2,uGrow),0.,1.);
  gl_FragColor=vec4(ramp(clamp(k,0.,1.2))*al,al);
}`;
// ---- ring: a flat shock ring; the mesh scale is its radius.
const RING_F = HEAD + NOISE + gramp + /* glsl */`
void main(){ vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.y,p.x); vec2 q=vec2(cos(a),sin(a)); float n=fbm(q*7.+uSeed+uTime*.4), tear=1.-uA*(.2+1.1*n*n); float lip=(1.-smoothstep(.006,.02+uA*.05,abs(r-.965)))*(.55+.6*n), body=pow(smoothstep(tear-.02,1.,r),1.5)*(1.-smoothstep(.95,.98,r))*.55; float k=lip*.85+body; float al=clamp(k*uFade,0.,1.)*.72; gl_FragColor=vec4(gramp(clamp(k*.85,0.,1.))*al,al); }`;
// ---- arc: a ground sector (slashes, sweeps, cones). uA = half angle (rad), uB = inner radius (0..1).
const ARC_F = HEAD + NOISE + gramp + /* glsl */`
void main(){ vec2 p=vUv*2.-1.; float r=length(p), a=atan(p.x,-p.y); if(r>1.||abs(a)>uA) discard; float edge=(1.-smoothstep(uA-.12,uA,abs(a))); float front=(1.-smoothstep(uGrow-.18,uGrow,r))*(1.-smoothstep(.85,1.,r)); float lead=smoothstep(uGrow-.4,uGrow-.14,r)*front; float body=smoothstep(uB,uB+.1,r)*front*.35; float n=.7+.5*fbm(vec2(a*5.,r*8.-uTime*3.)); float k=(lead*1.3+body)*n*edge; float al=clamp(k*uFade,0.,1.); gl_FragColor=vec4(gramp(clamp(k,0.,1.))*al,al); }`;
// ---- strand: two crossed ribbons from uP0 to uP1. uA = width (m), uB = jitter (m): 0 is a beam, >0 a bolt.
const STRAND_V = /* glsl */`uniform vec3 uP0,uP1;uniform float uA,uB,uSeed,uGrow,uTime;attribute float aT,aSide,aPlane;varying vec2 vUv;
float hh(float n){return fract(sin(n*91.345)*47453.5453);} float nz(float x){float i=floor(x),f=fract(x);f=uB<0.?f:f*f*(3.-2.*f);return mix(hh(i),hh(i+1.),f)-.5;}
void main(){ float t=aT*uGrow; vec3 d=uP1-uP0; vec3 dir=normalize(d+vec3(1e-5)); vec3 side=normalize(cross(dir,vec3(0.,1.,0.))+vec3(1e-5,0.,0.)); vec3 up=normalize(cross(side,dir));
  vec3 p=uP0+d*t; float env=sin(3.14159*aT), jump=uB<0.?floor(uTime*16.)*3.7:0.; p+=(side*nz(aT*9.+uSeed*13.+jump)+up*nz(aT*7.+uSeed*29.+5.+jump))*abs(uB)*env*2.;
  p+=mix(side,up,aPlane)*aSide*uA*.5; vUv=vec2(aT,aSide*.5+.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const STRAND_F = HEAD + ramp + /* glsl */`
void main(){ float c=1.-abs(vUv.y*2.-1.); float k=pow(c,1.5)*(.8+.3*sin(vUv.x*60.-uTime*30.)); float tip=smoothstep(0.,.04,vUv.x)*(1.-smoothstep(.96,1.,vUv.x)); float al=clamp(k*tip*uFade,0.,1.); gl_FragColor=vec4(ramp(clamp(pow(c,3.)*1.2,0.,1.2))*al,al); }`;
// ---- motes: particles whose whole motion is a function of a seed and a clock, in the vertex shader.
// kinds: 0 burst, 1 rise (loop), 2 gather, 3 fall (loop), 4 orbit (loop), 5 fountain. uA radius, uB height, uGrow = life 0..1 for one-shots.
const MOTE_V = /* glsl */`uniform float uTime,uGrow,uA,uB,uSize,uFade;uniform int uKind;attribute vec4 aSeed;varying float vK,vR;
void main(){ float t=uGrow; vR=aSeed.x*6.2832+uTime*(aSeed.z-.5)*3.; vec3 p; float life=1.; float ang=aSeed.x*6.2832; vec3 dir=normalize(vec3(cos(ang)*sqrt(1.-aSeed.y*aSeed.y),abs(aSeed.y)*.9+.1,sin(ang)*sqrt(1.-aSeed.y*aSeed.y)));
  if(uKind==0){ float e=1.-pow(1.-t,2.5); p=dir*uA*e*(.35+aSeed.w); p.y=dir.y*uB*e*(.3+aSeed.z)-2.2*t*t*uB*.4; life=(1.-t)*smoothstep(0.,.14,t); }
  else if(uKind==1){ float c=fract(aSeed.w+uTime*(.15+aSeed.z*.25)); float rr=sqrt(aSeed.y*.5+.5)*uA; p=vec3(cos(ang)*rr,c*uB,sin(ang)*rr); p.xz+=vec2(sin(uTime*2.+ang*3.),cos(uTime*1.7+ang))*0.25; life=sin(c*3.14159); }
  else if(uKind==2){ float e=1.-t; float sw=ang+t*4.*(aSeed.z+.5); float rr=uA*e*(.4+aSeed.w*.6); p=vec3(cos(sw)*rr,(.2+abs(aSeed.y))*uB*e,sin(sw)*rr); life=sin(t*3.14159)*smoothstep(0.,.45,e); }
  else if(uKind==3){ float c=fract(aSeed.w+uTime*(.5+aSeed.z*.5)); float rr=sqrt(aSeed.y*.5+.5)*uA; p=vec3(cos(ang)*rr,(1.-c)*uB,sin(ang)*rr); life=smoothstep(0.,.15,c)*(1.-smoothstep(.8,1.,c)); }
  else if(uKind==4){ float sw=ang+uTime*(.6+aSeed.z*1.4); float rr=uA*(.35+.65*aSeed.w); p=vec3(cos(sw)*rr,(aSeed.y*.5+.5)*uB,sin(sw)*rr); life=.6+.4*sin(uTime*3.+ang*5.); }
  else { float c=fract(aSeed.w+t*1.0); float rr=uA*c*(.4+aSeed.z); p=vec3(cos(ang)*rr,uB*4.*c*(1.-c),sin(ang)*rr); life=1.-c; }
  vK=clamp(life,0.,1.); vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=uSize*(.5+aSeed.w)*vK*uFade*(320./max(1.,-mv.z)); gl_Position=projectionMatrix*mv; }`;
const MOTE_F = /* glsl */`uniform vec3 uCore,uMid;uniform float uFade;uniform int uShape;varying float vK,vR;
void main(){ vec2 c=gl_PointCoord*2.-1.; float s=sin(vR),o=cos(vR); vec2 q=mat2(o,-s,s,o)*c; float d,a;
  if(uShape==1){ d=abs(q.x)*2.8+abs(q.y); a=1.-smoothstep(.82,1.,d); a*=q.x>0.?1.:.62; }
  else if(uShape==2){ d=(sqrt(abs(c.x))+sqrt(abs(c.y))); d*=d; a=1.-smoothstep(.55,1.,d); }
  else if(uShape==3){ d=length(vec2(q.x*2.1+q.y*q.y*.7,q.y)); a=1.-smoothstep(.8,1.,d); }
  else if(uShape==4){ d=length(c); a=(1.-smoothstep(.86,1.,d))*(.25+.75*smoothstep(.5,.85,d)); }
  else { d=dot(c,c); a=pow(max(0.,1.-d),1.5); }
  if(a<.01) discard; a*=min(1.,vK*1.6)*uFade; gl_FragColor=vec4(mix(uMid,uCore,pow(max(0.,1.-d),2.)*.6)*a,a); }`;
// ---- lance: a bore of light along +z. uGrow = reach, uA = twist; it burns out in filaments, not as a flat fade.
const LANCE_V = /* glsl */`uniform float uTime,uGrow;varying vec2 vUv;varying float vN;
void main(){ vUv=vec2(uv.x,position.z); float z=position.z; vec3 q=position; float flare=1.+.7*exp(-z*26.)+.13*sin(z*34.-uTime*38.); q.xy*=flare*(1.-.75*smoothstep(.9,1.,z)); q.z*=uGrow; vec4 mv=modelViewMatrix*vec4(q,1.); vec3 v=normalize(-mv.xyz), a=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz); vN=abs(dot(normalize(normalMatrix*normal),normalize(v-a*dot(v,a)+1e-5))); gl_Position=projectionMatrix*mv; }`;
const LANCE_F = HEAD + NOISE + ramp + /* glsl */`varying float vN;
void main(){ float z=vUv.y; float coil=smoothstep(.72,.95,sin(vUv.x*12.566+z*44.-uTime*34.)); float run=fbm(vec2(vUv.x*8.,z*16.-uTime*14.)); float core=smoothstep(.62,.98,vN); float k=core*.95+coil*.55*(1.-core)+pow(1.-vN,3.)*.35+run*.22;
  float burn=smoothstep(1.02-uFade*1.1,1.16-uFade*1.1,run+.25*core); float al=clamp(k*burn,0.,1.)*smoothstep(0.,.02,z+.01); gl_FragColor=vec4(ramp(clamp(k,0.,1.05))*al,al); }`;
// ---- phantom: a figure made of the school's light. Bright at the silhouette, cut by drifting slices, dissolving from the feet.
const PHANTOM_V = /* glsl */`varying vec3 vNw,vVw;varying float vH;varying vec2 vUv;
void main(){ vUv=vec2(0.); vH=position.y; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vNw=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vVw=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const PHANTOM_F = HEAD + NOISE + ramp + /* glsl */`varying vec3 vNw,vVw;varying float vH;
void main(){ float fr=pow(1.-abs(dot(normalize(vNw),normalize(vVw))),1.7); float cut=step(.9,fract(vH*7.-uTime*.9)); float gone=vn(vec2(vH*9.,uTime*3.+vH*31.))*.5+vH*.28; if(gone<(1.-uFade)*1.05||vH>uGrow*2.1) discard; float k=.16+fr*1.05+cut*.18; vec3 c=ramp(clamp(k,0.,1.05)); float al=clamp(.42+fr*.5,0.,.95)*(1.-cut*.55); gl_FragColor=vec4(c*al,al); }`;
const FLAT_V = /* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const KINDS = Object.freeze({
  disc: { crack: 0, sigil: 1, ripple: 2, frost: 3, clock: 4, molten: 5, grid: 6, vortex: 7, growth: 8 },
  pillar: { flame: 0, light: 1, lightning: 2, water: 3, vapour: 4, void: 5, crown: 6 },
  dome: { facets: 0, frost: 1, dark: 2, canopy: 3 },
  motes: { burst: 0, rise: 1, gather: 2, fall: 3, orbit: 4, fountain: 5 },
});

/** The grain of each school's particles: 0 soft, 1 shard, 2 glint, 3 petal, 4 bubble. */
const GRAIN = { frost: 1, crystal: 1, tech: 1, arcane: 1, illusion: 1, earth: 1, force: 1, void: 1, shadow: 1, fire: 2, storm: 2, light: 2, holy: 2, cosmic: 2, gravity: 1, time: 2, sound: 2, motion: 2, nature: 3, wind: 3, poison: 4, water: 4 };

const EASE = { lin: (t) => t, out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * t, io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 };
const scratch = new THREE.Object3D(); scratch.rotation.order = 'YXZ';
const nop = () => {};
/** Give an instanced layer place(i, …) and clear() (park every instance out of sight). */
const placer = (l, m, count) => {
  l.place = (i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { scratch.position.set(x, y, z); scratch.rotation.set(rx, ry, rz); scratch.scale.set(sx, sy, sz); scratch.updateMatrix(); m.setMatrixAt(i, scratch.matrix); m.instanceMatrix.needsUpdate = true; };
  l.clear = (from = 0) => { for (let i = from; i < count; i++) l.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); };
  l.clear(); return l;
};

/** Shared geometry, built once per kit and disposed with it. */
function geometries() {
  const g = {};
  // non-indexed parts joined into one
  const join = (...parts) => { const pos = [], nor = []; for (const q of parts) { const n = q.index ? q.toNonIndexed() : q; pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); if (n !== q) n.dispose(); q.dispose(); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o; };
  g.plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  g.pillar = new THREE.CylinderGeometry(1, 1, 1, 28, 10, true).translate(0, 0.5, 0);
  g.dome = new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  g.sphere = new THREE.SphereGeometry(1, 24, 14);
  // crossed ribbons, 24 segments
  { const N = 24, aT = [], aSide = [], aPlane = [], idx = [], pos = [];
    for (let pl = 0; pl < 2; pl++) for (let i = 0; i <= N; i++) for (const s of [-1, 1]) { aT.push(i / N); aSide.push(s); aPlane.push(pl); pos.push(0, 0, 0); }
    for (let pl = 0; pl < 2; pl++) for (let i = 0; i < N; i++) { const b = pl * (N + 1) * 2 + i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    g.strand = new THREE.BufferGeometry();
    g.strand.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.strand.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1)); g.strand.setAttribute('aSide', new THREE.Float32BufferAttribute(aSide, 1)); g.strand.setAttribute('aPlane', new THREE.Float32BufferAttribute(aPlane, 1));
    g.strand.setIndex(idx); g.strand.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); }
  // authored solids (base at y = 0, about one metre tall, so recipes scale them in metres)
  g.spike = new THREE.ConeGeometry(0.42, 1, 6, 1).translate(0, 0.5, 0);
  g.slab = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  g.rock = (() => { const k = new THREE.IcosahedronGeometry(1, 1), p = k.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 0.78 + 0.34 * Math.abs(Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 + x * 1.9)); p.setXYZ(i, x * n, y * n, z * n); } k.computeVertexNormals(); return k; })();
  g.blade = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.13, 0.16); s.lineTo(0.09, 0.78); s.lineTo(0, 1); s.lineTo(-0.09, 0.78); s.lineTo(-0.13, 0.16); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03); })();
  // a greatsword, pommel at 0 and point at 1: diamond section, guard and grip, so it reads as a sword from any side
  g.sword = join(new THREE.CylinderGeometry(0.075, 0.1, 0.6, 4).scale(1, 1, 0.42).translate(0, 0.56, 0), new THREE.CylinderGeometry(0, 0.075, 0.14, 4).scale(1, 1, 0.42).translate(0, 0.93, 0), new THREE.BoxGeometry(0.44, 0.045, 0.1).translate(0, 0.24, 0), new THREE.BoxGeometry(0.05, 0.1, 0.08).translate(0.2, 0.27, 0), new THREE.BoxGeometry(0.05, 0.1, 0.08).translate(-0.2, 0.27, 0), new THREE.CylinderGeometry(0.028, 0.034, 0.18, 6).translate(0, 0.14, 0), new THREE.IcosahedronGeometry(0.055, 0).translate(0, 0.03, 0));
  // a hooded duellist, blade out along +z, about 1.8 m
  g.duelist = join(new THREE.LatheGeometry([[0.36, 0], [0.3, 0.3], [0.19, 0.86], [0.23, 1.02], [0.29, 1.3], [0.17, 1.44], [0.07, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 12), new THREE.SphereGeometry(0.16, 10, 8).scale(1, 1.2, 1.08).translate(0, 1.6, 0), new THREE.ConeGeometry(0.13, 0.24, 6).rotateX(-0.9).translate(0, 1.72, -0.12), new THREE.CylinderGeometry(0.055, 0.075, 0.62, 6).rotateX(1.25).translate(0.27, 1.2, 0.26), new THREE.CylinderGeometry(0.055, 0.075, 0.5, 6).rotateX(-0.45).rotateZ(-0.5).translate(-0.36, 1.12, -0.08), new THREE.CylinderGeometry(0.012, 0.045, 1.15, 4).scale(1, 1, 0.4).rotateX(1.42).translate(0.27, 1.17, 1.16), new THREE.BoxGeometry(0.24, 0.05, 0.05).translate(0.27, 1.1, 0.58));
  // a bowed thorn branch: root at 0, tip leaning out along +z, five spines
  g.thorn = (() => { const at = (t) => [0.5 * Math.sin(t * 2.5), 0.06 + t * 0.94 - 0.18 * t * t], parts = []; const N = 7; for (let i = 0; i < N; i++) { const [z0, y0] = at(i / N), [z1, y1] = at((i + 1) / N), r0 = 0.075 * (1 - i / N) + 0.008, r1 = 0.075 * (1 - (i + 1) / N) + 0.006, len = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(z1 - z0, y1 - y0); parts.push(new THREE.CylinderGeometry(r1, r0, len * 1.06, 5, 1, true).rotateX(a).translate(0, (y0 + y1) / 2, (z0 + z1) / 2)); if (i > 0 && i < 6) parts.push(new THREE.ConeGeometry(0.03, 0.17, 4, 1, true).rotateX(a + (i % 2 ? 1.2 : -1.2)).rotateY(i % 2 ? 0.7 : -0.7).translate(0, y0 + 0.02, z0 + (i % 2 ? 0.07 : -0.07))); } return join(...parts); })();
  g.gate = join(new THREE.TorusGeometry(1, 0.055, 5, 24), ...[0, 1, 2].map((i) => new THREE.BoxGeometry(0.3, 0.2, 0.14).translate(0, 1.05, 0).rotateZ(i * 2.0944)));
  g.lance = new THREE.CylinderGeometry(1, 1, 1, 20, 28, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  g.petal = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.42, 0.35, 0, 1); s.quadraticCurveTo(-0.42, 0.35, 0, 0); const k = new THREE.ShapeGeometry(s, 6); const p = k.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * Math.PI) * 0.22); k.computeVertexNormals(); return k; })();
  g.hammer = new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.56, 0.08], [0.56, 0.5], [0.44, 0.56], [0.14, 0.6], [0.11, 1.6], [0, 1.62]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  g.glass = join(new THREE.LatheGeometry([[0.3, 0.06], [0.37, 0.16], [0.33, 0.3], [0.07, 0.49], [0.07, 0.51], [0.33, 0.7], [0.37, 0.84], [0.3, 0.94]].map(([x, y]) => new THREE.Vector2(x, y)), 12), new THREE.CylinderGeometry(0.5, 0.5, 0.07, 12).translate(0, 0.035, 0), new THREE.CylinderGeometry(0.5, 0.5, 0.07, 12).translate(0, 0.965, 0), ...[0, 1, 2].map((i) => new THREE.CylinderGeometry(0.035, 0.035, 0.9, 5).translate(Math.sin(i * 2.094) * 0.43, 0.5, Math.cos(i * 2.094) * 0.43)));
  g.plumb = new THREE.LatheGeometry([[0, 0], [0.34, 0.42], [0.4, 0.62], [0.16, 0.92], [0.05, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  g.figure = new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.24, 0.5], [0.36, 0.98], [0.34, 1.34], [0.12, 1.44], [0.17, 1.56], [0.17, 1.72], [0, 1.82]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  // a pile-driver: square head, collar, and a rod that runs up out of frame 
  g.maul = join(new THREE.BoxGeometry(1, 0.62, 1).translate(0, 0.31, 0), new THREE.BoxGeometry(1.14, 0.1, 1.14).translate(0, 0.67, 0), new THREE.CylinderGeometry(0.3, 0.42, 0.34, 8).translate(0, 0.89, 0), new THREE.CylinderGeometry(0.15, 0.15, 7, 8).translate(0, 4.5, 0));
  // a rail cannon lying along +z: two rails and three hoops
  g.cannon = join(new THREE.BoxGeometry(0.2, 0.2, 6).translate(0.72, 0, 3), new THREE.BoxGeometry(0.2, 0.2, 6).translate(-0.72, 0, 3), new THREE.TorusGeometry(1, 0.09, 6, 16).translate(0, 0, 1.1), new THREE.TorusGeometry(1, 0.09, 6, 16).translate(0, 0, 3), new THREE.TorusGeometry(1, 0.09, 6, 16).translate(0, 0, 4.9));
  g.flask = new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.48, 0.2], [0.5, 0.38], [0.4, 0.56], [0.16, 0.7], [0.13, 0.94], [0.2, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  g.wedge = new THREE.CylinderGeometry(0, 0.5, 1, 4, 1).translate(0, 0.5, 0);
  return g;
}

export function createKit(tierName = 'medium') {
  const tier = ULT_BUDGET[ultTier(tierName)], name = ultTier(tierName);
  const geo = geometries();
  const made = [];
  const pal = (key) => FX_PALETTE[key] ?? FX_PALETTE.arcane;
  /** Linear colours of a school, intensity-limited. */
  const tone = (key, i = 1) => { const p = pal(key); return { core: hdr(p.core, 1.6 * i), mid: hdr(p.mid, 1.15 * i), rim: hdr(p.rim, 0.7 * i) }; };
  const uni = (key, kind, i, extra) => { const t = tone(key, i); return { uTime: { value: 0 }, uGrow: { value: 0 }, uFade: { value: 1 }, uSeed: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uKind: { value: kind }, uCore: { value: new THREE.Vector3(...t.core) }, uMid: { value: new THREE.Vector3(...t.mid) }, uRim: { value: new THREE.Vector3(...t.rim) }, ...extra }; };
  // Light and mist thin out within a few metres of the lens: a wave may wash over the camera without whiting out the fight.
  const clearLens = (fs, dark, body) => `${fs.replace('void main(){', 'void show(){')}\nvoid main(){ show(); gl_FragColor${dark ? '.a' : ''}*=smoothstep(1.5,5.5,1./gl_FragCoord.w);${dark ? '' : ` gl_FragColor.a*=${body.toFixed(2)};`} }`;
  const glow = (vs, fs, uniforms, o = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: clearLens(fs, o.dark, o.body ?? 0.7), uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending, premultipliedAlpha: !o.dark, ...(o.dark ? {} : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }) }); made.push(m); return m; };
  const layer = (mesh, tris, o = {}) => { mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = o.order ?? 4; return { mesh, u: mesh.material.uniforms ?? null, tris, points: o.points ?? 0, lit: !!o.lit }; };

  const kit = {
    tier, tierName: name, geo, KINDS, tone,
    /** Ground treatment of radius r. */
    disc(key, kind, r, i = 1) { const m = new THREE.Mesh(geo.plane, glow(FLAT_V, DISC_F, uni(key, KINDS.disc[kind], i))); m.scale.set(r, 1, r); m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; const l = layer(m, 2, { order: 2 }); l.lift = 0.07; l.u.uGrow.value = 1.2; return l; },
    /** Soft darkness on the ground under an effect: the lighting beat. strength 0..1. */
    shade(key, r, strength = 0.6) { const m = new THREE.Mesh(geo.plane, glow(FLAT_V, SHADE_F, uni(key, 0, 1), { dark: true })); m.scale.set(r, 1, r); const l = layer(m, 2, { order: 1 }); l.lift = 0.04; l.u.uA.value = strength; return l; },
    pillar(key, kind, r, h, i = 1) { const m = new THREE.Mesh(geo.pillar, glow(PILLAR_V, PILLAR_F, uni(key, KINDS.pillar[kind], i), { body: kind === 'crown' ? 0.85 : kind === 'void' || kind === 'water' ? 0.5 : 0.12 }));  m.scale.set(r, h, r); return layer(m, 560); },
    dome(key, kind, r, i = 1) { const dark = kind === 'dark'; const m = new THREE.Mesh(geo.dome, glow(DOME_V, DOME_F, uni(key, KINDS.dome[kind], i), { dark, body: 0.35 })); m.scale.setScalar(r); return layer(m, 832, { order: dark ? 3 : 5 }); },
    ring(key, width = 0.18, i = 1) { const m = new THREE.Mesh(geo.plane, glow(FLAT_V, RING_F, uni(key, 0, i))); const l = layer(m, 2, { order: 3 }); l.lift = 0.12; l.u.uA.value = width; return l; },
    /** Ground sector, pointing along +z of the mesh; half angle in radians. */
    arc(key, r, half, inner = 0.25, i = 1) { const m = new THREE.Mesh(geo.plane, glow(FLAT_V, ARC_F, uni(key, 0, i))); m.scale.set(r, 1, r); const l = layer(m, 2, { order: 3 }); l.lift = 0.1; l.u.uA.value = half; l.u.uB.value = inner; return l; },
    /** Beam (jitter 0) or bolt between two points. */
    strand(key, width, jitter = 0, i = 1) { const m = new THREE.Mesh(geo.strand, glow(STRAND_V, STRAND_F, uni(key, 0, i, { uP0: { value: new THREE.Vector3() }, uP1: { value: new THREE.Vector3(0, 0, 1) } }))); const l = layer(m, 96); l.u.uA.value = width; l.u.uB.value = jitter; l.u.uGrow.value = 1; return l; },
    /** A thick bore of light of radius r along the mesh's +z; scale.z is its length. */
    lance(key, r, i = 1) { const m = new THREE.Mesh(geo.lance, glow(LANCE_V, LANCE_F, uni(key, 0, i), { body: 0.85 })); m.scale.set(r, r, 1); m.rotation.order = 'YXZ'; return layer(m, 1120); },
    /** Instanced figures of light; place() like an instanced solid. */
    phantom(key, geometry, count, i = 1) { const mat = glow(PHANTOM_V, PHANTOM_F, uni(key, 0, i), { body: 0.9 }); mat.side = THREE.FrontSide; mat.depthWrite = true; const m = new THREE.InstancedMesh(geometry, mat, count), l = layer(m, geometry.attributes.position.count / 3 * count); l.u.uGrow.value = 1; return placer(l, m, count); },
    /** Particles. n is the high-tier count; the tier thins it. */
    motes(key, kind, n, radius, height, size = 0.5, i = 1) {
      const count = Math.max(12, Math.round(n * tier.particles)), seed = new Float32Array(count * 4);
      let s = 1234567 + n * 7919 + count; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let k = 0; k < count; k++) { seed[k * 4] = rnd(); seed[k * 4 + 1] = rnd() * 2 - 1; seed[k * 4 + 2] = rnd(); seed[k * 4 + 3] = rnd(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
      made.push(g);
      const t = tone(key, i);
      const m = new THREE.Points(g, glow(MOTE_V, MOTE_F, { uTime: { value: 0 }, uGrow: { value: 0 }, uFade: { value: 1 }, uA: { value: radius }, uB: { value: height }, uSize: { value: size }, uKind: { value: KINDS.motes[kind] }, uShape: { value: GRAIN[key] ?? 0 }, uCore: { value: new THREE.Vector3(...t.core) }, uMid: { value: new THREE.Vector3(...t.mid) } }));
      return layer(m, 0, { points: count });
    },
    /** A lit solid: rock, ice, crystal, metal, wood. `glowAmt` is emissive strength (kept well under bloom), `light` its colour when it is not the school's. */
    solid(key, geometry, { color = null, light = null, glowAmt = 0.35, rough = 0.55, metal = 0.1, count = 0, flat = true, opacity = 1 } = {}) {
      const p = pal(key);
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color ?? p.rim), emissive: new THREE.Color(light ?? p.mid), emissiveIntensity: Math.min(1.2, glowAmt), roughness: rough, metalness: metal, flatShading: flat, transparent: opacity < 1, opacity });
      if (opacity >= 1) workedSurface(mat);
      made.push(mat);
      const tri = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
      if (count > 0) { const m = new THREE.InstancedMesh(geometry, mat, count); m.count = count; return placer(layer(m, tri * count, { lit: true }), m, count); }
      return layer(new THREE.Mesh(geometry, mat), tri, { lit: true });
    },
    /** One point light, where the tier allows it. Intensity is in the scene's units; recipes keep it modest. */
    light(key, intensity = 6, distance = 26) { if (!tier.light) return null; const l = new THREE.PointLight(new THREE.Color(pal(key).light ?? pal(key).mid), 0, distance, 1.6); l.visible = false; return { mesh: l, u: null, tris: 0, points: 0, light: true, peak: intensity }; },
    dispose() { for (const m of made) m.dispose(); for (const k of Object.values(geo)) k.dispose(); },
  };
  return kit;
}

const TWEENS = 96;
/**
 * A running ultimate. Recipes add layers and register handlers by stage name ('start', 'fire', the stage
 * names of shared/sim/ultimates.js, 'end'). The director feeds events and calls update().
 */
export class Show {
  constructor(kit, def) {
    this.kit = kit; this.def = def; this.group = new THREE.Group(); this.group.visible = false;
    this.layers = []; this.handlers = new Map(); this.t = 0; this.live = false; this.ending = 0; this.frame = null; this.linger = 0;
    this.tw = Array.from({ length: TWEENS }, () => ({ on: false, set: null, a: 0, b: 0, t: 0, d: 1, delay: 0, ease: EASE.out, done: null }));
    this.origin = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); this.yaw = 0;
    this.ground = (x, z) => 0; this.actor = () => null; this.self = true; this.calm = false; this.flashScale = 1;
    this.cpos = new THREE.Vector3(); this.casterAt = null; this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3();
  }
  add(l) { if (!l) return null; this.layers.push(l); this.group.add(l.mesh); l.s0 = l.mesh.scale.clone(); return l; }
  /** A layer only the richer tiers carry (level 1 = medium and up, 2 = high). */
  opt(level, make) { return this.kit.tier.detail >= level ? this.add(make()) : null; }
  on(stage, fn) { this.handlers.set(stage, fn); return this; }
  /** Per-frame hook (dt, t): only for motion a tween cannot express. Must not allocate. */
  each(fn) { this.frame = fn; return this; }
  /** Put a layer on the ground at (x, z), dy above it, and show it. */
  at(l, x, z, dy = 0) { if (!l) return null; l.used = true; l.leaving = false; l.mesh.visible = true; l.mesh.position.set(x, this.ground(x, z) + (l.lift ?? 0) + dy, z); if (l.u?.uFade) l.u.uFade.value = 1; return l; }
  hide(l) { if (l) l.mesh.visible = false; }
  /** A solid that hangs in the air shrinks away evenly; one that stands on the ground sinks into it. */
  air(l) { if (l) l.air = true; return l; }
  leave(l, d, delay, done = null) { if (!l.air) return this.run((v) => { l.mesh.scale.y = v; }, l.mesh.scale.y, 0.001, d, delay, 'in', done); const { x, y, z } = l.mesh.scale; this.run((v) => l.mesh.scale.set(x * v, y * v, z * v), 1, 0.001, d, delay, 'in', done); }
  /** Mark a layer as aftermath: it outlives the end of the ultimate by `this.linger` seconds. */
  stay(l) { if (l) l.stay = true; return l; }
  /** World position of an entity (or the caster with no id) into `out`; false when it is not on screen. */
  where(id, out) { const a = this.actor(id); const p = a?.position; if (!p) return false; out.set(p.x, p.y, p.z); return true; }
  /** Keep a layer on the caster. */
  follow(l, dy = 0) { if (l) { l.follow = true; l.fdy = dy; } return l; }
  wait(d, fn) { this.run(nop, 0, 1, d, 0, 'lin', fn); }
  /** Tween a uniform or any {value}. */
  go(target, to, d = 0.4, delay = 0, ease = 'out', from = null, done = null) { if (!target) return; const s = this.run((v) => { target.value = v; }, from ?? target.value, to, d, delay, ease, done); s.key = target; }
  /** Drop whatever is still tweening a uniform. */
  drop(target) { for (const s of this.tw) if (s.on && s.key === target) { s.on = false; s.done = null; } }
  run(set, a, b, d = 0.4, delay = 0, ease = 'out', done = null) {
    let s = this.tw.find((x) => !x.on); if (!s) s = this.tw[0];
    s.on = true; s.key = null; s.set = set; s.a = a; s.b = b; s.t = 0; s.d = Math.max(1e-3, d); s.delay = delay; s.ease = EASE[ease] ?? EASE.out; s.done = done;
    if (delay <= 0) set(a);
    return s;
  }
  /** Bring a glow layer in at (x, z) and take it out again after `hold`. */
  pulse(l, x, z, { dy = 0, grow = 0.25, hold = 0.5, fade = 0.5, from = 0, to = 1, delay = 0 } = {}) {
    if (!l) return;
    if (delay > 0) return this.wait(delay, () => this.pulse(l, x, z, { dy, grow, hold, fade, from, to }));
    this.at(l, x, z, dy); l.gen = (l.gen ?? 0) + 1; const gen = l.gen;
    this.go(l.u.uGrow, to, grow, 0, 'out', from);
    if (hold >= 0) { l.leaving = true; this.go(l.u.uFade, 0, fade, grow + hold, 'in', 1, () => { if (l.gen === gen) l.mesh.visible = false; }); }
  }
  /** A shock ring from radius r0 to r1. */
  ringOut(l, x, z, r0, r1, d = 0.55, delay = 0) {
    if (!l) return;
    if (delay > 0) return this.wait(delay, () => this.ringOut(l, x, z, r0, r1, d));
    this.at(l, x, z); l.gen = (l.gen ?? 0) + 1; const gen = l.gen;
    this.run((v) => { l.mesh.scale.set(v, 1, v); }, r0, r1, d, 0, 'out');
    this.go(l.u.uFade, 0, d * 0.6, d * 0.4, 'in', 1, () => { if (l.gen === gen) l.mesh.visible = false; });
  }
  /** A beam or bolt between two points (heights are above ground). hold < 0 keeps it until the end. */
  beam(l, x0, z0, h0, x1, z1, h1, { grow = 0.1, hold = 0.25, fade = 0.35, delay = 0 } = {}) {
    if (!l) return;
    if (delay > 0) return this.wait(delay, () => this.beam(l, x0, z0, h0, x1, z1, h1, { grow, hold, fade }));
    l.mesh.visible = true; l.gen = (l.gen ?? 0) + 1; const gen = l.gen;
    l.u.uP0.value.set(x0, this.ground(x0, z0) + h0, z0); l.u.uP1.value.set(x1, this.ground(x1, z1) + h1, z1);
    l.u.uSeed.value = (x1 * 0.37 + z1 * 0.11 + gen) % 7; l.u.uFade.value = 1;
    this.go(l.u.uGrow, 1, grow, 0, 'out', 0);
    if (hold >= 0) this.go(l.u.uFade, 0, fade, grow + hold, 'in', 1, () => { if (l.gen === gen) l.mesh.visible = false; });
  }
  /** Grow a solid out of the ground (scale.y) and optionally sink it again. */
  rise(l, h, d = 0.3, { delay = 0, hold = -1, sink = 0.4, ease = 'back' } = {}) {
    if (!l) return; l.mesh.visible = true; l.gen = (l.gen ?? 0) + 1; const gen = l.gen;
    this.run((v) => { l.mesh.scale.y = v; }, 0.001, h, d, delay, ease);
    if (hold >= 0) this.run((v) => { l.mesh.scale.y = v; }, h, 0.001, sink, delay + d + hold, 'in', () => { if (l.gen === gen) l.mesh.visible = false; });
  }
  /** One-shot particles (burst, gather, fountain): play once over d seconds. */
  puff(l, x, z, d = 0.8, dy = 0.3, delay = 0) {
    if (!l) return;
    if (delay > 0) return this.wait(delay, () => this.puff(l, x, z, d, dy));
    this.at(l, x, z, dy); l.gen = (l.gen ?? 0) + 1; const gen = l.gen;
    this.go(l.u.uGrow, 1, d, 0, 'lin', 0, () => { if (l.gen === gen) l.mesh.visible = false; });
  }
  /** Stand n instances of an instanced solid on a circle of radius r around its anchor. */
  ringOf(l, n, r, h, w = 1, lean = 0, y = 0, spin = 0) { if (!l) return; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + spin; l.place(i, Math.sin(a) * r, y, Math.cos(a) * r, a, w, h * (0.8 + 0.08 * ((i * 7) % 5)), w, lean, 0); } }
  /** Fade a looping layer out. */
  out(l, d = 0.5, delay = 0) { if (!l || !l.mesh.visible) return; l.leaving = true; l.gen = (l.gen ?? 0) + 1; const gen = l.gen; if (l.u?.uFade) this.go(l.u.uFade, 0, d, delay, 'in', l.u.uFade.value, () => { if (l.gen === gen) l.mesh.visible = false; }); else this.leave(l, d, delay, () => { if (l.gen === gen) l.mesh.visible = false; }); }
  /** Light punch: up fast, down slowly. Scaled by the player's flash setting. */
  flash(l, x, z, h = 2.5, k = 1, d = 0.9) { if (!l || this.calm) return; l.mesh.visible = true; l.mesh.position.set(x, this.ground(x, z) + h, z); this.run((v) => { l.mesh.intensity = v; }, l.peak * k * this.flashScale, 0, d, 0, 'out', () => { l.mesh.visible = false; }); }
  emit(stage, ev) { const h = this.handlers.get(stage); if (h) h(ev, this); }
  begin(ev) {
    for (const s of this.tw) s.on = false;
    for (const l of this.layers) { l.mesh.visible = false; l.used = false; l.gen = (l.gen ?? 0) + 1; if (l.s0) l.mesh.scale.copy(l.s0); if (l.u?.uFade) l.u.uFade.value = 1; if (l.light) l.mesh.intensity = 0; }
    this.group.visible = true; this.live = true; this.ending = 0; this.t = 0;
    this.emit('start', ev);
  }
  end(ev) { if (!this.live) return; this.emit('end', ev); const L = this.linger; this.ending = 0.7 + L;
    // a plain aftermath with nothing left standing: the largest ground treatment this run used comes back dim
    if (this.plain && !this.layers.some((l) => l.stay && l.mesh.visible && !l.leaving)) { let best = null; for (const l of this.layers) if (l.auto && l.used && l.u && (!best || l.mesh.scale.x > best.mesh.scale.x)) best = l; if (best) { best.gen = (best.gen ?? 0) + 1; best.mesh.visible = true; best.leaving = false; this.drop(best.u.uFade); best.u.uFade.value = 0.5; best.u.uGrow.value = Math.max(best.u.uGrow.value, 1.2); } } for (const l of this.layers) if (l.mesh.visible && l.u?.uFade) { if (l.stay && l.auto) this.go(l.u.uFade, 0.5, 0.3, 0, 'out'); this.go(l.u.uFade, 0, 0.6, l.stay ? L : 0, 'in', l.stay && l.auto ? 0.5 : null); } else if (l.mesh.visible && l.lit) this.leave(l, 0.6, l.stay ? L : 0); else if (l.light) this.run((v) => { l.mesh.intensity = v; }, l.mesh.intensity, 0, 0.5); }
  update(dt) {
    if (!this.live) return false;
    this.t += dt; this.casterAt = this.where(null, this.cpos) ? this.cpos : null;
    for (const s of this.tw) {
      if (!s.on) continue;
      if (s.delay > 0) { s.delay -= dt; if (s.delay > 0) continue; }
      s.t += dt; const k = Math.min(1, s.t / s.d);
      s.set(s.a + (s.b - s.a) * s.ease(k));
      if (k >= 1) { s.on = false; const f = s.done; s.done = null; if (f) f(); }
    }
    const c = this.casterAt;
    for (const l of this.layers) { if (l.u?.uTime) l.u.uTime.value = this.t * (this.calm ? 0.4 : 1); if (l.follow && l.mesh.visible && c) l.mesh.position.set(c.x, c.y + (l.lift ?? 0) + (l.fdy ?? 0), c.z); }
    if (this.frame) this.frame(dt, this.t, this);
    if (this.ending > 0) { this.ending -= dt; if (this.ending <= 0) { this.live = false; this.group.visible = false; } }
    return this.live;
  }
  /** What this show costs at its busiest: every layer counted as visible (an upper bound). */
  stats() { let draws = 0, tris = 0, points = 0; for (const l of this.layers) { if (l.light) continue; draws++; tris += l.tris; points += l.points; } return { draws, tris: Math.round(tris), points, layers: this.layers.length }; }
}
