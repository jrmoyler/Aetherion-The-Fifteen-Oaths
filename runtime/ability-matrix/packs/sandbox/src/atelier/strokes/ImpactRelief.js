import {Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, ShaderMaterial} from 'three';
import { LAYER } from '../../core/Layers.js';
import { settings } from '../../config/settings.js';
import { frame } from '../../core/FrameUniforms.js';
import { reliefGeometry } from './ReliefGeometry.js';
import { finishFor } from './finishes.js';

const capacity=6, life=1.75;
export class ImpactRelief {
  constructor(group,spell) {
    const [crust,face,tip]=finishFor(spell);
    const geometry=reliefGeometry(spell.element);
    // These moving foreground subjects repeatedly cross their own contact trail.
    // Leave space around the maple wings, husks and lamprey head.
    this.footprintScale=spell.reliefScale ?? ({
      'samara-return':.78, 'lantern-husks':.84, 'bent-note':.65, 'pedal-reeds':.76,
      'swallowtail-tack':.72, 'sirocco-bellows':.76, 'eyewall-iris':.78,
      'dustwing-migration':.64, 'beryl-escapement':.74, 'opal-stairwell':.74,
      'vesper-pomander':.72
    })[spell.id] ?? (spell.contactScale ? .42 + .58 * spell.contactScale : 1.22);
    this.birth=new InstancedBufferAttribute(new Float32Array(capacity),1);
    geometry.setAttribute('birth',this.birth);
    this.mesh=new InstancedMesh(geometry,new ShaderMaterial({
      uniforms:{clock:{value:0},opacity:{value:1},glow:frame.uGlobalGlow,
        crust:{value:new Color(crust)},face:{value:new Color(face)},tip:{value:new Color(tip)}},
      transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
      vertexShader:`
        attribute float mineral,birth; uniform float clock;
        varying float ink,age; varying vec3 vLocal,vNormal;
        void main(){
          age=clamp((clock-birth)/1.75,0.,1.);
          vec3 p=position;
          p.xz*=.38+.62*smoothstep(0.,.28,age);
          p.y*=smoothstep(0.,.14,age)*(1.-.85*smoothstep(.65,1.,age));
          ink=mineral;vLocal=position;
          vNormal=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform float glow,opacity; uniform vec3 crust,face,tip;
        varying float ink,age;varying vec3 vLocal,vNormal;
        void main(){
          float fade=(1.-smoothstep(.72,1.,age))*smoothstep(0.,.04,age);
          if(fade*opacity<.02)discard;
          float bed=.55+.45*abs(dot(normalize(vNormal),normalize(vec3(-.45,.72,.64))));
          float wave=exp(-7.*abs(length(vLocal.xz)-age*1.65));
          float grain=.5+.5*sin(17.*vLocal.y+9.*vLocal.z+2.*sin(6.*vLocal.x));
          vec3 stone=mix(crust*.65,face,smoothstep(.13,.94,ink)*(.52+.38*grain));
          vec3 color=stone*bed+tip*(.24+1.05*wave)*ink*ink*glow;
          gl_FragColor=vec4(color,fade*opacity*(.82+.18*ink));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }),capacity);
    this.mesh.layers.set(LAYER.VFX);
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=2;
    this.matrix=new Matrix4();
    this.sites=Array.from({length:capacity},()=>({x:0,z:0,r:0,born:-Infinity}));
    group.add(this.mesh);
    this.reset();
  }
  reset() {
    this.count=0;
    this.mesh.count=0;
    this.mesh.visible=false;
    this.next=0;
    for(const site of this.sites)site.born=-Infinity;
  }
  strike(age,x,z,r) {
    if(settings.global.explosionIntensity<=0)return;
    for(const site of this.sites){
      if(age-site.born<.78 && Math.hypot(site.x-x,site.z-z)<.73*Math.min(r,site.r))return;
    }
    const index=this.next,site=this.sites[index];
    // Keep simultaneous contacts distinct. Once all slots are occupied,
    // leave the youngest relief intact until the oldest has had time to rise.
    if(age-site.born<.38)return;
    Object.assign(site,{x,z,r,born:age});
    const size=Math.max(.62,Math.min(2.95,r*1.12*this.footprintScale));
    this.matrix.makeRotationY(index*2.39996).multiplyScalar(size);
    this.matrix.elements[15]=1;
    this.matrix.setPosition(x,.045,z);
    this.mesh.setMatrixAt(index,this.matrix);
    this.birth.setX(index,age);
    this.birth.needsUpdate=this.mesh.instanceMatrix.needsUpdate=true;
    this.count=Math.min(capacity,this.count+1);
    this.mesh.count=this.count;
    this.next=(index+1)%capacity;
    this.last=age;
  }
  update(age,t) {
    this.mesh.visible=this.count>0 && age-this.last<life && settings.global.explosionIntensity>0;
    if(!this.mesh.visible)return;
    const u=this.mesh.material.uniforms;
    u.clock.value=age;
    u.opacity.value=settings.global.opacity*Math.min(1,settings.global.explosionIntensity,(1-t)*12);
  }
}
