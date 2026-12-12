import * as T from 'three';
import {LAYER} from '../core/Layers.js';

const noise=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fb(vec2 p){return .56*n(p)+.29*n(p*2.13)+.15*n(p*4.31);}
`;
const profile={
  fire:`float flow=fb(p*5.+vec2(seed,-clock*7.));float vein=pow(max(0.,1.-abs(flow-.5)*5.),5.);
     col=mix(vec3(.21,.012,.001),vec3(3.4,.59,.035),vein);alpha=edge*(.38+.62*vein);`,
  frost:`float arms=pow(abs(cos(atan(p.y,p.x)*3.)),17.);float vane=pow(max(0.,cos(length(p)*32.+abs(atan(p.y,p.x))*5.)),12.);
     col=mix(vec3(.13,.52,.83),vec3(.56,1.14,1.57),max(arms,vane));alpha=edge*(.11+.44*arms+.23*vane);`,
  storm:`float angle=atan(p.y,p.x);float fork=pow(1.-abs(sin(angle*4.+fb(p*6.+seed)*5.4)),6.);
     col=mix(vec3(.31,.18,.95),vec3(1.7,2.5,4.),fork);alpha=edge*(.07+.63*fork);`,
  water:`float rings=pow(.5+.5*cos(length(p)*29.-clock*19.+fb(p*4.+seed)*2.),6.);
     col=mix(vec3(.025,.45,.6),vec3(.75,2.15,1.98),rings);alpha=edge*(.11+.64*rings);`,
  earth:`float crack=pow(max(0.,1.-abs(sin(atan(p.y,p.x)*4.+fb(p*4.+seed)*4.5))),6.);
     float grit=fb(p*14.);vec3 dust=vec3(.46,.40,.33)*(.65+.55*grit);col=mix(dust,vec3(.035,.03,.026),crack);alpha=edge*(.34+.5*crack)*(.7+.3*grit);`,
};
const flameBody=`
 float h=vUV.y;
 // Integrate through the folded mantle: the interior goes incandescent
 // while the outside breaks up into cooler, semi-transparent tongues.
 float x=(vUV.x-.5)*2., scroll=clock*6.4;
 float axis=(fb(vec2(h*2.8+seed,scroll))-.5)*(.19+.71*h);
 float ember=fb(vec2((x-axis)*3.4+seed,h*5.4-scroll));
 vec3 radiance=vec3(0.);float mass=0.;
 for(int i=0;i<6;i++){
   float z=(float(i)-2.5)*.32;
   vec2 f=vec2((x-axis)*2.7+z*1.36+seed,h*4.5-scroll);
   float twist=.57*ember+.43*n(f+vec2(.74*sin(h*4.+seed),z*1.8));
   float ridge=.5-abs(twist-.51);
   float radius=.85*(1.-h*.76)+.62*(twist-.5)-.16*h*h;
   float density=smoothstep(-.12,.21,radius-length(vec2(x-axis,z)))*smoothstep(.09,.35,ridge);
   float heat=clamp((radius-length(vec2(x-axis,z*.8)))*1.78+.32*twist-.22*h,0.,1.);
   vec3 fire=mix(vec3(1.34,.075,.006),vec3(3.1,.68,.024),smoothstep(.12,.56,heat));
   fire=mix(fire,vec3(3.85,2.70,.87),smoothstep(.48,.90,heat));
   float sampleAlpha=.42*density;
   radiance+=fire*sampleAlpha*(1.-mass);mass+=sampleAlpha*(1.-mass);
 }
 col=radiance/max(.001,mass);
 alpha=mass*smoothstep(0.,.085,h)*(1.-smoothstep(.71,1.,h));
`;
// Vertical contact layers have different internal motion and silhouettes. Their bases
// coincide with the sampled strike so a moving hit leaves a visible wake.
const atmosphere={
  frost:`float y=vUV.y;vec2 q=vec2((vUV.x-.5)*2.,y);
    float colID=floor((q.x+1.)*5.);float u=fract((q.x+1.)*5.)-.5;
    float height=.24+.75*hash(vec2(colID,seed));float tilt=.31*sin(colID+seed);
    float stem=1.-smoothstep(.04,.19,abs(u-tilt*y)/max(.05,1.-y/height));
    alpha=stem*(1.-smoothstep(height-.06,height,y))*(1.-smoothstep(.68,1.,abs(q.x)));
    col=mix(vec3(.1,.47,1.05),vec3(.83,1.39,1.83),smoothstep(-.16,.28,u)+y*.14);`,
  storm:`float y=vUV.y;float jag=floor(y*10.)*.5+floor(clock*19.)+seed;
    float bx= .5+.34*sin(jag*4.37)*sin(y*3.14);
    float filament=1.-smoothstep(.008,.032,abs(vUV.x-bx));
    alpha=filament*sin(3.14*y);col=mix(vec3(.55,.32,1.5),vec3(2.2,3.2,4.5),filament);`,
  water:`float y=vUV.y,x=(vUV.x-.5)*2.;float crest=.18+.56*pow(abs(x),1.55)+.12*sin(x*13.+seed);
    float sheet=1.-smoothstep(.015,.12,abs(y-crest));float mist=fb(vec2(x*14.+seed,y*15.-clock*7.));
    alpha=(sheet+.28*mist*(1.-smoothstep(0.,crest,y)))*(1.-smoothstep(.65,.98,abs(x)));
    col=mix(vec3(.07,.52,.71),vec3(.98,2.65,2.3),sheet);`,
  earth:`float y=vUV.y,x=(vUV.x-.5)*2.;float grit=fb(vec2(x*5.+seed,y*4.-clock*3.));
    float roof=.3+.62*grit-.34*abs(x);alpha=.62*(1.-smoothstep(roof-.2,roof,y))*(1.-smoothstep(.6,.99,abs(x)));
    col=mix(vec3(.27,.23,.19),vec3(.62,.55,.45),grit+y*.3);`,
};
const vert=`
 varying vec2 vUV; varying float seed;
 void main(){vUV=uv;seed=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
`;
function material(element,vertical){
  return new T.ShaderMaterial({uniforms:{clock:{value:0},fade:{value:1}},transparent:true,side:T.DoubleSide,depthWrite:false,
    blending:vertical && (element==='fire'||element==='storm')?T.AdditiveBlending:T.NormalBlending,
    vertexShader:vert,fragmentShader:`varying vec2 vUV; varying float seed;uniform float clock,fade;${noise}
    void main(){vec2 p=(vUV-.5)*2.;float edge=1.-smoothstep(.64,1.,length(p));vec3 col;float alpha;
    ${vertical?(element==='fire'?flameBody:atmosphere[element]):profile[element]} if(alpha*fade<.008)discard;gl_FragColor=vec4(col,alpha*fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
}
export class Fields {
  constructor(group,element){
    this.floor=new T.InstancedMesh(new T.PlaneGeometry(1,1),material(element,false),46);
    this.element=element;
    this.flames=new T.InstancedMesh(new T.PlaneGeometry(1,1),material(element,true),88);
    this.meshes=this.flames?[this.floor,this.flames]:[this.floor];
    for(const m of this.meshes){
      m.setColorAt(0,new T.Color(0,0,0));m.frustumCulled=false;m.count=0;m.layers.set(LAYER.VFX);m.renderOrder=m===this.floor?3:5;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);
    }
    this.pen=new T.Object3D();this.ink=new T.Color();this.marks=[];this.seen=new Map();
    this.forward=(key,x,z,r)=>{
      this.strike(key,x,z,r);
      const last=this.seen.get(key);
      if(last&&this.t-last.t<.27&&Math.hypot(x-last.x,z-last.z)<Math.max(.72,r*.86))return;
      // Different ribs can strike nearly the same point on a fan. Keep one
      // imprint there until it cools so separate facets stay legible.
      for(const m of this.marks){
        if(this.t-m.t<.3 && Math.hypot(x-m.x,z-m.z)<Math.max(.44,.71*Math.min(m.r,r)))return;
      }
      const index=this.cursor++%32;
      const mark=this.marks[index]??={};Object.assign(mark,{x,z,r,t:this.t,seed:index*.79});
      this.seen.set(key,{x,z,t:this.t});
    };
  }
  begin(t,strike){
    if(!this.t||t<this.t){this.marks.length=0;this.seen.clear();this.cursor=0;}
    this.t=t;this.strike=strike;
    for(const m of this.meshes){m.count=0;m.material.uniforms.clock.value=t;m.material.uniforms.fade.value=Math.min(1,t/.04,(1-t)/.08)*(m===this.floor?this.strength:1);}
  }
  plane(m,x,y,z,w,h,rx,ry,seed){
    if(w<.025||h<.025||m.count>=m.instanceMatrix.count)return;
    this.pen.position.set(x,y,z);this.pen.scale.set(w,h,1);this.pen.rotation.set(rx,ry,0,'YXZ');this.pen.updateMatrix();
    m.setMatrixAt(m.count,this.pen.matrix);m.setColorAt(m.count,this.ink.setRGB(seed,0,0));m.count++;
  }
  flame(x,z,y,w,h,angle,seed){
    if(!this.flames)return;
    this.plane(this.flames,x,y+h*.5,z,w,h,0,angle,seed);
    this.plane(this.flames,x,y+h*.5,z,w*.77,h*.88,0,angle+1.57,seed+.62);
  }
  end(){
    for(const m of this.marks){
      const life=(this.t-m.t)/.38;if(life<0||life>=1)continue;
      const size=m.r*(.94+1.34*Math.sqrt(life))*(.4+.6*this.strength)*Math.min(1,(1-life)*4);
      this.plane(this.floor,m.x,.052+(m.seed%1)*.012,m.z,size,size,-Math.PI/2,m.seed,m.seed);
      if(life<.76){
        const beat=Math.sin(life/.76*Math.PI);
        const h=m.r*(.35+beat*(this.element==='fire'?1.9:1.25))*(1-life);
        this.flame(m.x,m.z,.06,m.r*(this.element==='fire'?1.31:1.86)*this.strength,h*this.strength,m.seed,m.seed);
      }
    }
    for(const m of this.meshes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
}
