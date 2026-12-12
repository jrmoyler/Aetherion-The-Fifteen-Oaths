import { CircleGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Color, Vector3 } from 'three';

// Semi-transparent, displaced surfaces preserve the floor grain through their
// quiet regions. The moving boundary is coloured independently from the body.
const media={
  void:{
    colors:['#110d22','#443c6e','#a9a0ff'],
    height:'.26*sin(a*3.+r*7.-u*4.)*(1.-r)',
    field:`float bend=abs(sin(a*vShape+r*5.-u*2.));
       float hollow=1.-smoothstep(.03,.22,abs(r-.46-.17*bend));
       float spokes=(1.-smoothstep(.012,.049,bend))*smoothstep(.3,.7,r);
       body=.48*(1.-smoothstep(.27,.96,r))+.34*hollow;highlight=hollow*.54+spokes*.48;`
  },
  blood:{
    colors:['#360b20','#83122c','#ff696a'],
    height:'.11*sin(r*18.-u*12.)*(1.-r)',
    field:`float veins=abs(sin(a*vShape+sin(r*12.-u*4.)*.80+sin(a*3.+r*23.)*.31));
       float vessel=(1.-smoothstep(.022,.11,veins))*smoothstep(.18,.53,r);
       float skin=(1.-smoothstep(.01,.085,abs(r-.69-.12*sin(a*5.+u*2.))));
       body=.74*(1.-smoothstep(.42,.99,r))+.32*vessel;highlight=.65*vessel+.46*skin;`
  },
  arcane:{
    colors:['#241638','#675297','#ebd08a'],
    height:'.07*sin(a*5.+u*3.)*(1.-r)',
    field:`float sides=floor(vShape);float polygon=cos(floor(.5+a/(6.28318/sides))*(6.28318/sides)-a)*r;
       float etch=1.-smoothstep(.009,.032,abs(polygon-.75+.08*u));
       float script=(1.-smoothstep(.035,.12,abs(sin(a*(sides+2.)+r*6.))))*step(.40,r)*step(r,.61);
       body=.34*(1.-smoothstep(.17,.94,r))+.45*etch;highlight=etch+script*.70;`
  },
  illusion:{
    colors:['#1d3543','#79709b','#c8fff0'],
    height:'.19*cos(a*2.+r*8.-u*4.)*(1.-r)',
    field:`vec2 q=vPoint; q.x+=.12*sin(q.y*8.+u*5.);
       float curtain=abs(sin(q.x*vShape*2.+q.y*5.-u*4.));
       float crossfade=.5+.5*sin(q.y*9.+u*3.);
       float ridge=(1.-smoothstep(.05,.2,curtain))*crossfade;
       body=.28*(1.-smoothstep(.12,.95,r))+.28*ridge;highlight=ridge*.67;`
  }
};

export class Echoes {
  constructor(group,spell,index) {
    this.anchor=new Vector3();this.clock={value:0};this.slot=0;this.last=-2;
    const spec=media[spell.element],plane=new CircleGeometry(1,48),geo=new InstancedBufferGeometry().copy(plane);
    plane.dispose();
    const count=12;
    this.dots=new InstancedBufferAttribute(new Float32Array(count*4),4);
    this.turn=new InstancedBufferAttribute(new Float32Array(count),1);geo.setAttribute('aStamp',this.dots);geo.setAttribute('aTurn',this.turn);geo.instanceCount=count;
    this.size=(spell.element==='illusion'?1.38:1.26)*(spell.contactScale??1);
    this.strength=spell.contactScale??1;
    const [ink,tint,hot]=spec.colors.map(c=>new Color(c));
    const mat=new ShaderMaterial({transparent:true,depthWrite:false,side:DoubleSide,
      uniforms:{uStrength:{value:this.strength},uClock:this.clock,uAnchor:{value:this.anchor},uInk:{value:ink},uTint:{value:tint},uHot:{value:hot},uSides:{value:[3,7,5,8,4][index]}},
      vertexShader:`attribute vec4 aStamp;attribute float aTurn;uniform float uClock,uSides;uniform vec3 uAnchor;
        varying vec2 vPoint;varying float vLife,vShape;
        void main(){float age=uClock-aStamp.w,u=clamp(age/.74,0.,1.),live=step(0.,age)*(1.-step(.74,age));
        float fadein=smoothstep(0.,.18,u), dilate=.57+.6*fadein+.11*u;
        vec2 p=position.xy;float a=atan(p.y,p.x)+aTurn,r=length(p);
        vec2 local=p*mat2(cos(aTurn),sin(aTurn),-sin(aTurn),cos(aTurn));
        float lift=${spec.height};
        vec3 center=vec3(aStamp.x,.065,aStamp.y)-uAnchor;
        vec3 wp=center+vec3(local.x*aStamp.z*dilate,lift*aStamp.z*sin(u*3.14159),local.y*aStamp.z*dilate)*live;
        vPoint=p;vLife=u;vShape=uSides;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
      fragmentShader:`uniform vec3 uInk,uTint,uHot;uniform float uStrength;varying vec2 vPoint;varying float vLife,vShape;
        void main(){float r=length(vPoint),a=atan(vPoint.y,vPoint.x),u=vLife,body=0.,highlight=0.;
        ${spec.field}
        float fade=smoothstep(0.,.10,u)*(1.-smoothstep(.53,1.,u));
        float alpha=clamp(body+highlight,0.,.81)*(1.-smoothstep(.80,1.,r))*fade*uStrength;
        if(alpha<.016)discard;
        vec3 c=mix(uInk,uTint,clamp(body,0.,1.));gl_FragColor=vec4(mix(c,uHot*1.28,clamp(highlight,0.,1.)),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    this.mesh=new Mesh(geo,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=1;group.add(this.mesh);this.reset();
  }
  reset(){this.last=-2;this.slot=0;this.mesh.visible=false;for(let i=0;i<this.dots.count;i++)this.dots.setW(i,-3);this.dots.needsUpdate=true;}
  deposit(x,z,r){
    const t=this.clock.value;
    if(t-this.last<.145)return;
    this.mesh.visible=true;this.last=t;
    this.anchor.set(x,0,z);this.mesh.position.copy(this.anchor);
    this.dots.setXYZW(this.slot,x,z,Math.max(.65,r*this.size),t);
    this.turn.setX(this.slot,(this.slot*1.83)%6.28);
    this.slot=(this.slot+1)%this.dots.count;this.dots.needsUpdate=this.turn.needsUpdate=true;
  }
}
