import {
  Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, DoubleSide, Vector3
} from 'three';

const palette={
  void:['#21152d','#b9a0ff','#cbfff5'],
  blood:['#78152e','#ed4859','#ffc1a9'],
  arcane:['#664f99','#a293ed','#ffe8a4'],
  illusion:['#584c78','#e3a6d5','#bdffef']
};
// A different particle silhouette for each medium: vanishing needles, flying
// liquid drops, squares of script and double-sided stage confetti.
const outlines={
  void:[[-.11,-.48],[.06,-.36],[.10,.48],[-.08,.28]],
  blood:[[-.20,-.25],[0,-.48],[.20,-.25],[.16,.07],[0,.43],[-.16,.07]],
  arcane:[[-.28,-.24],[.26,-.24],[.26,.26],[-.28,.26]],
  illusion:[[-.28,-.02],[0,-.47],[.28,.02],[0,.43]]
};
export class Residue {
  constructor(group,spell,index){
    this.spell=spell;this.index=index;this.slot=0;this.epoch=-2;this.key=0;
    const count=72, geo=new InstancedBufferGeometry(), points=outlines[spell.element], positions=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      positions.push(0,0,.10,a[0],a[1],0,b[0],b[1],0, 0,0,-.09,b[0],b[1],0,a[0],a[1],0);
    }
    geo.setAttribute('position',new Float32BufferAttribute(positions,3));
    this.origins=new InstancedBufferAttribute(new Float32Array(count*4),4);
    this.impulses=new InstancedBufferAttribute(new Float32Array(count*4),4);
    geo.setAttribute('aOrigin',this.origins);geo.setAttribute('aImpulse',this.impulses);geo.instanceCount=count;
    const [dark,mid,glint]=palette[spell.element].map(k=>new Color(k));
    this.clock={value:0};this.anchor={value:new Vector3()};
    const material=new ShaderMaterial({
      uniforms:{uClock:this.clock,uAnchor:this.anchor,uDark:{value:dark},uMid:{value:mid},uGlint:{value:glint}},
      side:DoubleSide,vertexShader:`
        attribute vec4 aOrigin,aImpulse;
        uniform float uClock;uniform vec3 uAnchor;
        varying float vShade;
        void main(){
          float age=uClock-aOrigin.w;
          float u=clamp(age/.52,0.,1.);
          float live=step(0.,age)*(1.-step(.52,age));
          float angle=aImpulse.w*6.28+u*7.;
          vec3 p=position*(.23+.34*aImpulse.w)*live*(1.-u*u);
          p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
          p.xy=mat2(cos(angle*.7),sin(angle*.7),-sin(angle*.7),cos(angle*.7))*p.xy;
          vec3 center=aOrigin.xyz-uAnchor+aImpulse.xyz*age;center.y-=age*age*5.;
          vShade=clamp(.35+position.y*.92+position.z*2.9+.12*sin(angle),0.,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(center+p,1.);
        }`,
      fragmentShader:`uniform vec3 uDark,uMid,uGlint;varying float vShade;
        void main(){vec3 body=mix(uDark,uMid,smoothstep(.03,.64,vShade));
          gl_FragColor=vec4(mix(body,uGlint*1.7,smoothstep(.64,.98,vShade)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh=new Mesh(geo,material);this.mesh.frustumCulled=false;group.add(this.mesh);
    this.reset();
  }
  reset(){
    this.slot=0;this.key=0;this.epoch=-2;this.mesh.visible=false;
    for(let i=0;i<this.origins.count;i++)this.origins.setW(i,-4);
    this.origins.needsUpdate=true;
  }
  deposit(x,z,r){
    const seconds=this.clock.value;
    if(seconds-this.epoch<.073)return;
    this.epoch=seconds;this.mesh.visible=true;
    this.anchor.value.set(x,0,z);this.mesh.position.copy(this.anchor.value);
    const element=this.spell.element, n=this.spell.residueCount ?? (element==='blood'?8:6);
    for(let i=0;i<n;i++){
      const seed=(this.key*17+i*37+this.index*11)%127/127;
      const a=(i+seed*.45)*Math.PI*2/n+this.key*.91;
      const c=Math.cos(a),s=Math.sin(a),start=(element==='void'?.87:.31)*r;
      const thrust=element==='void'?-3.2:element==='blood'?2.8:2.0;
      const lift=element==='illusion'?2.8:1.2;
      this.origins.setXYZW(this.slot,x+c*start,.2+seed*.25,z+s*start,seconds);
      this.impulses.setXYZW(this.slot,c*thrust,lift+2.7*seed,s*thrust,seed);
      this.slot=(this.slot+1)%this.origins.count;
    }
    this.origins.needsUpdate=true;this.impulses.needsUpdate=true;this.key++;
  }
}
