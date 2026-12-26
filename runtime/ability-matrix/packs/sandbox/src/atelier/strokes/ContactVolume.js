import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { settings } from '../../config/settings.js';
import { finishFor } from './finishes.js';
import { impactMedia } from './impactMedia.js';

// The camera-facing slice stack integrates a material-specific density field.
// Its foot stays at the reported hit disc. It never participates in collision.
export class ContactVolume {
  constructor(group,spell) {
    const [base,lit,edge] = finishFor(spell);
    this.mesh = new Mesh(new PlaneGeometry(1,1),new ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{
        age:{value:0}, radius:{value:1}, opacity:{value:1}, glow:frame.uGlobalGlow,
        base:{value:new Color(base)},lit:{value:new Color(lit)},edge:{value:new Color(edge)}
      },
      vertexShader:`
        uniform float radius,age; varying vec2 panel;
        void main(){
          panel=uv;
          vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
          // Project world up into the camera so that a tilted view still sees
          // the plume rise from its foot; keep its width in screen space.
          float scale=length(modelMatrix[0].xyz)*radius;
          center.x+=position.x*2.3*scale;
          center.y+=uv.y*1.65*scale*length(viewMatrix[1].xy);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        uniform float age,opacity,glow;uniform vec3 base,lit,edge;varying vec2 panel;
        float noise3(vec3 p){
          vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          vec4 n=dot(i,vec3(1.,57.,113.))+vec4(0.,57.,113.,170.);
          vec4 a=fract(sin(n)*4375.137),b=fract(sin(n+1.)*4375.137);
          vec4 k=mix(a,b,f.x);return mix(mix(k.x,k.y,f.y),mix(k.z,k.w,f.y),f.z);
        }
        float cloud(float x){return smoothstep(-.17,.18,x);}
        float crust(float x,float w){return 1.-smoothstep(w*.15,w,abs(x));}
        float density(vec3 p){
          float r=length(p.xz);float angle=atan(p.z,p.x+.00001);
          vec3 rise=vec3(0.,age*2.,0.);
          vec3 q=p+.14*(vec3(noise3(p*3.-rise),noise3(p*2.5+.7),noise3(p*3.+1.3))-.5);
          ${impactMedia[spell.element]}
        }
        void main(){
          float spread=.46+.65*smoothstep(0.,.67,age);
          vec2 xy=vec2((panel.x-.5)*2.3/spread,panel.y*1.65/(.54+.65*sin(age*2.35)));
          vec4 sum=vec4(0.);
          for(int i=0;i<8;i++){
            float z=(float(i)-3.5)*.24;
            vec3 p=vec3(xy,z);
            float d=density(p);
            float a=.38*d;
            vec3 col=mix(base,lit,.22+.62*d+.16*z);
            col+=edge*pow(d,3.)*(.22+.34*max(z,0.))*glow;
            sum.rgb+=col*a*(1.-sum.a);sum.a+=a*(1.-sum.a);
          }
          float fade=smoothstep(0.,.08,age)*(1.-smoothstep(.58,1.,age));
          float alpha=sum.a*fade*opacity*1.18*smoothstep(0.,.04,panel.y);
          if(alpha<.014) discard;
          gl_FragColor=vec4(sum.rgb/max(.001,sum.a),min(1.,alpha));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    this.mesh.frustumCulled=false;
    this.mesh.layers.set(LAYER.VFX);
    group.add(this.mesh);
    this.reset();
  }

  reset() {
    this.mesh.visible=false;
    this.started=-Infinity;
  }

  strike(age,x,z,r) {
    if (age-this.started < .46 || settings.global.explosionIntensity<=0) return;
    this.started=age;
    this.mesh.position.set(x,.07,z);
    this.mesh.material.uniforms.radius.value=Math.max(.58,Math.min(1.65,r*.86));
  }

  update(age) {
    const elapsed=(age-this.started)/.54;
    this.mesh.visible=elapsed>=0 && elapsed<1 && settings.global.explosionIntensity>0;
    if (!this.mesh.visible) return;
    const uniforms=this.mesh.material.uniforms;
    uniforms.age.value=elapsed;
    uniforms.opacity.value=.46*settings.global.opacity*Math.min(1,settings.global.explosionIntensity);
  }
}
