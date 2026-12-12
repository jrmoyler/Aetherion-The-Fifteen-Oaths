import { forgedBlock } from '../stock.js';
import {AdditiveBlending, CylinderGeometry, DoubleSide, IcosahedronGeometry, LatheGeometry, NormalBlending, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2} from 'three';

import {houndBody, lunarPlate, lunaWing, sailPanel} from './forms.js';

// The bellows are geometry: each folded paper face alternates its surface normal.
// Six broad sides and flat top/bottom rails keep this silhouette distinct from an orb.
function bellows() {
  const profile=[new Vector2(.67,-.94)];
  for(let i=0;i<=16;i++){
    const u=i/16;
    const bulge=.65+.46*Math.pow(Math.sin(Math.PI*u),.75);
    profile.push(new Vector2(bulge*(i%2?.90:1),-.89+u*1.78));
  }
  profile.push(new Vector2(.67,.94));
  return new LatheGeometry(profile,12,Math.PI/6);
}
function chalice(){
  const lathe=[[.23,0],[.37,.12],[.55,.24],[.77,.45],[.94,.76],[1,.92],[.95,1],[.84,.92],[.74,.71],[.55,.49],[.26,.34],[.04,.33]];
  return new LatheGeometry(lathe.map(([r,y])=>new Vector2(r,y)),40);
}
const floor=()=>new PlaneGeometry(2,2).rotateX(-Math.PI/2);
export const opticalShapes={
  basalt:()=>new IcosahedronGeometry(1,0), monolith:()=>forgedBlock(1,1,1),
  crust0:()=>lunarPlate(0),crust1:()=>lunarPlate(1),crust2:()=>lunarPlate(2),crust3:()=>lunarPlate(3),
  abyss:floor,dialface:floor,wing:lunaWing,wingprint:lunaWing, bellows, chalice, starchart:floor, solarfilm:sailPanel, manuscript:floor, mirror:()=>new CylinderGeometry(1,1,.10,32).rotateX(Math.PI/2),
  spectrumglass:()=>new CylinderGeometry(1,1,2,3).rotateX(Math.PI/2),
  prism:()=>new CylinderGeometry(1,1,2,3).rotateX(Math.PI/2),
  lanternprint:floor, wovenprint:floor, pinholeprint:floor, mirrorprint:floor, prismprint:floor,
  houndBody,
  stellarDisk:()=>new SphereGeometry(1,32,24),
  transitMoon:()=>new SphereGeometry(1,32,22),
  starbowl:()=>new SphereGeometry(1,32,14,0,Math.PI*2,Math.PI*.46,Math.PI*.54),
  bronze:()=>forgedBlock(1,1,1)
};
const roles=['bellows','mirror','prism','bronze','lanternprint','wovenprint','pinholeprint','mirrorprint','prismprint','manuscript','chalice','starchart','solarfilm','basalt','monolith','crust0','crust1','crust2','crust3','abyss','dialface','wing','spectrumglass','wingprint','stellarDisk','transitMoon','starbowl','houndBody'];
export function opticalMaterial(shape,uniforms) {
  const role=roles.indexOf(shape), projected=role>=4 && role<=8;
  return new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:DoubleSide,toneMapped:false,
    blending:projected?AdditiveBlending:NormalBlending,
    defines:{ROLE:role},
    vertexShader:`
      uniform float t;
      varying vec3 hue,viewDirection,vNormal,localPos;
      varying vec2 tex;
      #if ROLE==24
        varying vec3 moonCenter;
        varying float moonRadius;
      #endif
      void main(){
        vec3 posed=position;
        #if ROLE==12
          float chord=max(.001,1.-position.x);
          float loose=sin(clamp(position.x,0.,1.)*3.14159)*clamp(1.-pow(abs(position.y)/chord,2.),0.,1.);
          posed.z+=loose*(.51*sin(t*11.4+position.x*3.)+.23*cos(t*6.2-position.y*4.));
        #endif
        vec4 v=modelViewMatrix*instanceMatrix*vec4(posed,1.);
        #if ROLE==24
          float across=-3.35+6.7*smoothstep(.12,.83,t);
          float align=max(0.,1.-abs(across)/2.45);
          moonCenter=(modelViewMatrix*vec4(across,2.65,0.,1.)).xyz*.91;
          moonRadius=(.88+.80*align)*.91*length(modelViewMatrix[0].xyz);
        #elif ROLE==25
          // Draw the near moon on the same sightline at every orbit angle.
          v.xyz*=.91;
        #endif
        hue=instanceColor;tex=uv;localPos=position;viewDirection=-v.xyz;
        vNormal=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float t,alpha;
      varying vec3 hue,viewDirection,vNormal,localPos;
      varying vec2 tex;
      #if ROLE==24
        varying vec3 moonCenter;
        varying float moonRadius;
      #endif
      float band(float x,float width){return 1.-smoothstep(width,width+fwidth(x)*1.25,abs(x));}
      void main(){
        vec2 p=tex*2.-1.;
        float intensity=1.;
        vec3 color=hue;
        #if ROLE==27
          float hairs=sin(localPos.z*36.+4.*sin(localPos.x*17.+localPos.y*12.));
          vec3 N=normalize(vNormal),V=normalize(viewDirection);
          float glancing=pow(max(0.,1.-abs(dot(N,V))),2.8);
          float guard=smoothstep(.54,.92,localPos.y+.16*sin(localPos.z*8.));
          color=mix(vec3(.028,.019,.053),vec3(.19,.12,.27),.24+.33*abs(N.y)+.15*hairs);
          color+=vec3(.33,.30,.49)*glancing+vec3(.14,.18,.24)*guard*(.6+.4*hairs);
        #elif ROLE==26
          float a=atan(localPos.z,localPos.x),rings=abs(sin(localPos.y*11.+2.*sin(a*3.)));
          float etch=band(rings-.15,.035)+.41*band(sin(a*5.+localPos.y*6.),.064);
          float lip=smoothstep(-.14,.04,localPos.y);
          color=mix(vec3(.038,.031,.11),vec3(.25,.20,.53),.36+.36*cos(a+localPos.y*3.2));
          color+=vec3(.61,.57,.86)*etch+.64*lip*vec3(.52,.82,.95);
        #elif ROLE==24
          vec3 q=normalize(localPos),V=normalize(viewDirection);
          float granule=sin(q.x*26.+sin(q.y*12.+t*4.)*2.)*sin(q.y*30.+sin(q.z*19.-t*3.)*2.);
          float belt=.5+.5*sin(q.y*12.+2.3*sin(q.x*4.+q.z*3.+t*2.));
          float limb=pow(max(0.,1.-abs(dot(normalize(vNormal),V))),2.1);
          // A star, not a pool: white-gold photosphere granulation with a violet-blue limb halo.
          float core=pow(max(0.,dot(normalize(vNormal),V)),.7);
          color=mix(vec3(.95,.52,.16),vec3(1.5,1.28,.92),.25+.35*belt+.4*smoothstep(-.2,1.,granule))*(.55+.7*core);
          color+=vec3(.42,.34,1.)*(limb*1.1+.2*pow(belt,11.));
          // These translucent batches intentionally leave the scene depth
          // available to VFX. Clip this emitter on the actual viewing ray
          // through the moon, independent of transparent-object sort order.
          float miss=length(cross(normalize(-viewDirection),moonCenter))-moonRadius;
          intensity=smoothstep(-.025,.025,miss);
          if(intensity<.01)discard;
          color+=vec3(1.06,.78,.39)*exp(-17.*abs(miss));
        #elif ROLE==25
          vec3 q=normalize(localPos);
          float light=smoothstep(-.13,.44,dot(q,normalize(vec3(-.57,.32,.70))));
          float crater=length(q.xy-vec2(.24,.33));
          float scar=band(crater-.24,.022)+band(length(q.xy-vec2(-.31,-.14))-.17,.027);
          float rock=.5+.5*sin(q.x*25.+q.z*18.)*cos(q.y*29.+2.*sin(q.z*12.));
          color=mix(vec3(.022,.014,.061),vec3(.31,.13,.37),light*(.68+.32*rock));
          color+=vec3(.44,.30,.57)*scar*(.26+.74*light)+vec3(.18,.12,.30)*pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(viewDirection)))),3.);
        #elif ROLE==23
          float vein=pow(.5+.5*sin(atan(localPos.z,localPos.x)*18.),12.);
          color=mix(vec3(.017,.009,.027),vec3(.30,.16,.41),vein*.55);
          intensity=.85;
        #elif ROLE==22
          vec3 N=normalize(vNormal),V=normalize(viewDirection);
          float edge=pow(max(0.,1.-abs(dot(N,V))),1.5);
          float strip=band(abs(localPos.z)-.89,.075);
          color=hue*(.26+.53*abs(N.x)+.57*edge+.36*strip)+vec3(.022,.034,.041);
          intensity=.59+.32*edge;
        #elif ROLE==21
          float veins=pow(.5+.5*sin(atan(localPos.z,localPos.x)*23.+localPos.x*12.),14.);
          float velvet=.5+.5*sin(localPos.x*36.+localPos.z*19.);
          color=mix(vec3(.065,.035,.13),vec3(.28,.19,.48),.15+.52*velvet);
          color+=vec3(.34,.32,.48)*veins*.55;
          float eye=length((localPos.xz-vec2(.72,.40))*vec2(1.2,1.));
          color=mix(color,vec3(.10,.56,.52),band(eye-.12,.045));
        #elif ROLE>=13 && ROLE<=18
          vec3 N=normalize(vNormal),V=normalize(viewDirection);
          float grain=.5+.5*sin(localPos.x*39.+sin(localPos.z*20.)*3.+localPos.y*13.);
          float bed=sin(localPos.y*29.+localPos.x*3.+sin(localPos.z*5.));
          color=mix(vec3(.046,.049,.073),vec3(.26,.17,.11),.22+.56*grain);
          color*=.65+.77*abs(dot(N,normalize(vec3(-.5,.8,.4))));
          color+=vec3(.25,.18,.10)*smoothstep(.78,1.,bed);
          color+=vec3(.39,.29,.24)*pow(max(0.,1.-abs(dot(N,V))),3.);
        #elif ROLE==19
          float depth=max(abs(p.x),abs(p.y));
          float steps=fract(-log(max(depth,.07))*3.3);
          vec3 ledge=mix(vec3(.018,.007,.029),vec3(.33,.16,.37),pow(depth,2.0));
          color=ledge*(.34+smoothstep(.03,.27,steps)*.66);
          color+=vec3(.34,.21,.16)*band(steps-.16,.046)*depth;
        #elif ROLE==20
          float r=length(p),a=atan(p.y,p.x);
          if(r>1.)discard;
          float tick=band(sin(a*12.),.065)*smoothstep(.61,.87,r);
          float marks=band(r-.68,.012)+band(r-.91,.017)+tick;
          color=mix(vec3(.037,.029,.064),vec3(.67,.43,.20),min(1.,marks));
          color+=vec3(.07,.06,.11)*sin(a*8.+r*10.)*r;
        #elif ROLE==11
          float r=length(p),theta=atan(p.y,p.x);
          vec2 cell=floor((p+1.)*18.),f=fract((p+1.)*18.);
          float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
          float star=(1.-smoothstep(.025,.12,length(f-.5)))*step(.56,seed);
          float grid=.26*band(fract(r*4.+.5)-.5,.045)+.23*band(sin(theta*6.),.041);
          color=mix(vec3(.028,.037,.12),vec3(.32,.42,.69),min(1.,grid+star));
          intensity=(.72+.25*star)*(1.-smoothstep(.70,1.,r));
        #elif ROLE==12
          vec3 N=normalize(vNormal),V=normalize(viewDirection);
          float facing=abs(dot(N,V)),crease=pow(.5+.5*cos(localPos.y*30.+localPos.x*13.),8.);
          float lobe=pow(.5+.5*sin(localPos.x*5.2+localPos.y*2.+t*4.),3.);
          // Solar sail: deep violet-blue film, thin-film iridescence, gold edge-light from the sun.
          float film=.5+.5*sin(localPos.x*9.+localPos.y*6.+facing*7.+t*2.);
          color=mix(vec3(.035,.025,.15),vec3(.20,.10,.50),.30+.45*lobe);
          color+=mix(vec3(.30,.16,.80),vec3(.15,.62,.95),film)*(.22+.30*(1.-facing));
          color+=vec3(.75,.80,1.)*crease*.45+vec3(1.1,.78,.38)*pow(max(0.,1.-facing),2.2);
          intensity=.72+.25*crease;
        #elif ROLE==9
          float lineY=fract(tex.y*11.);
          float letter=fract(tex.x*12.+floor(tex.y*11.)*.279);
          float nib=band(lineY-.48-.22*sin(letter*6.2831853+floor(tex.y*11.)*.51),.052)*step(.12,letter)*step(letter,.88);
          nib=max(nib,band(letter-.21,.044)*step(.31,lineY)*step(lineY,.77));
          float border=band(abs(p.x)-.87,.015)+band(abs(p.x)-.79,.009);
          float initial=band(length(vec2((tex.x-.19)*4.,(tex.y-.14)*5.))-.36,.08);
          float parchment=.87+.10*sin(tex.x*71.+sin(tex.y*24.));
          color=mix(vec3(.84,.56,.27)*parchment,vec3(.19,.028,.015),clamp((nib+initial)*step(abs(p.x),.71)+border,0.,1.));
        #elif ROLE==10
          vec3 N=normalize(vNormal),V=normalize(viewDirection);
          float shine=pow(abs(dot(reflect(-normalize(vec3(-.4,.87,.6)),N),V)),13.);
          float engraving=band(sin(atan(localPos.z,localPos.x)*10.)+.74*cos(localPos.y*8.),.15)*smoothstep(.12,.41,localPos.y);
          float rim=smoothstep(.82,.96,localPos.y);
          color=mix(vec3(.18,.065,.018),vec3(.75,.40,.08),.22+.6*abs(N.y));
          color=mix(color,vec3(.038,.26,.24),engraving*.92);
          color+=vec3(.86,.66,.27)*(shine+.22*rim);
        #elif ROLE < 4
          vec3 N=normalize(vNormal),V=normalize(viewDirection),R=reflect(-V,N);
          float edge=pow(max(0.,1.-abs(dot(N,V))),2.2);
          #if ROLE==0
            float paper=.5+.5*sin(localPos.y*43.0);
            float fiber=.5+.5*sin(localPos.y*84.+sin(localPos.x*35.+localPos.z*27.)*2.);
            color=mix(vec3(.16,.044,.012),hue*(.76+.38*paper),.74+.22*fiber);
            color*=.67+.34*abs(dot(N,normalize(vec3(-.4,.9,.7))));
          #elif ROLE==1
            float horizon=smoothstep(-.18,.31,R.y+.24*sin(R.x*5.+t*2.));
            color=mix(vec3(.023,.071,.105),vec3(.13,.43,.51),horizon);
            color+=vec3(.48,.67,.70)*band(R.y+.13*sin(R.x*4.)-.09,.036);
            float silver=band(R.x*.53+R.y+localPos.x*.42+.14*sin(t*6.)-.11,.105);
            float bevel=band(length(localPos.xy)-.90,.056);
            color+=vec3(.48,.68,.72)*(.63*silver+.47*bevel)+vec3(.94,.66,.31)*edge*.65;
          #elif ROLE==2
            color=mix(hue*.42,vec3(.3,.68,.76),.27);
            color+=edge*mix(hue,vec3(1.),.34);
            color+=vec3(.65,.42,.26)*band(R.y+.19*sin(R.x*5.+t*2.),.06);
            intensity=.49+edge*.46;
          #else
            color=mix(vec3(.035,.025,.034),vec3(.55,.24,.06),.20+.51*max(dot(N,normalize(vec3(-.5,.8,.5))),0.));
            color+=edge*vec3(.48,.24,.065);
          #endif
        #else
          float r=length(p),a=atan(p.y,p.x),mask=0.;
          #if ROLE==4
            float petal=.49+.18*cos(a*6.);
            mask=band(r-petal,.032)+.36*band(r-(.54+.15*cos(a*6.+.75)),.026)+.30*exp(-r*r*6.);
          #elif ROLE==5
            float warp=abs(fract((p.x+p.y)*2.5)-.5);
            float weft=abs(fract((p.x-p.y)*2.5)-.5);
            mask=(.68*band(warp,.060)+.35*band(weft,.052))*(1.-smoothstep(.69,1.,max(abs(p.x),abs(p.y))));
          #elif ROLE==6
            float fold=abs(fract(a/6.2831853*5.+.5)-.5)*2.;
            mask=band(r-mix(.30,.84,fold),.042)+.33*band(r-mix(.21,.61,fold),.027);
          #elif ROLE==7
            mask=(band(p.y-sin(p.x*4.)*.085,.042)+.44*band(p.y+sin(p.x*4.+.6)*.13-.13,.023))*(1.-smoothstep(.55,1.,abs(p.x)));
          #else
            mask=(.68*band(p.x+.13*sin(p.y*4.),.077)+.32*band(p.x-.20-.12*sin(p.y*3.2),.063))*(1.-smoothstep(.52,1.,abs(p.y)));
          #endif
          if(mask<.015)discard;
          color=hue*1.18;intensity=min(.87,mask)*(1.-smoothstep(.87,1.,r));
        #endif
        gl_FragColor=vec4(color,intensity*alpha);
      }`
  });
}
