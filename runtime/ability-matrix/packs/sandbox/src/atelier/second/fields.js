import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// Ground projections occupy each particular mechanism's working area. The
// write-free additive pass leaves the floor's shading, depth and actors intact.
const motifs = {
  cleavage: `
    float track=abs(p.x)-(.10+.33*(1.-p.y));
    float ribs=abs(fract((p.y+.28*abs(p.x))*6.-time*.9)-.5);
    ink=stroke(track,.015)*(.4+.6*smoothstep(-.9,.52,p.y));
    ink+=stroke(ribs,.027)*(1.-smoothstep(.02,.29,abs(track)))*.8;`,
  sounding: `
    float a=atan(p.y,p.x);
    float hex=r*cos(mod(a+.5236,1.0472)-.5236);
    float ring=fract((hex-.31*time)*5.);
    ink=stroke(ring-.46,.024)*smoothstep(.08,.27,r)*(.25+.75*pow(abs(cos(3.*a)),3.));
    ink+=stroke(hex-.73,.009)*(.42+.58*smoothstep(-.15,.5,cos(18.*a)));`,
  ratchet: `
    float a=atan(p.y,p.x),stepAngle=mod(a+.19635,.3927)-.19635;
    float shoulder=.65+.11*smoothstep(.02,.16,stepAngle);
    ink=stroke(r-shoulder,.012)+.42*stroke(r-.47,.009);
    ink+=stroke(stepAngle+.08,.009)*smoothstep(.46,.52,r)*(1.-smoothstep(.65,.74,r));`,
  airflow: `
    float a=atan(p.y,p.x);
    float curl=a*4.+r*9.-time*5.;
    float lane=sin(curl+.8*sin(2.*a+time*1.8));
    float strands=stroke(lane-.10,.042)+.45*stroke(lane-.42,.035);
    ink=strands*smoothstep(.15,.43,r)*(1.-smoothstep(.72,1.,r))*(.25+.7*pow(.5+.5*cos(3.*a-r*5.),2.));`,
  lift: `
    float ridge=p.y+.50*p.x*p.x-.12*sin(4.*p.x-time*4.);
    float ribs=abs(fract(ridge*3.25)-.5);
    ink=stroke(ribs,.034)*(1.-smoothstep(.18,.96,abs(p.x)))*(.28+.72*smoothstep(-.8,.55,p.y));`,
  clap: `
    vec2 q=vec2(p.x,p.y*.85);
    float wave=length(q)-beat;
    float a=atan(q.y,q.x);
    float sound=wave-.045*cos(12.*a+time*6.);
    ink=(stroke(sound,.013)+.44*stroke(sound+.078,.012)+.28*stroke(sound+.16,.016))*(.25+.75*abs(cos(a)));`,
  pluck: `
    float from=length(vec2((p.x+.73)*.53,p.y*.78));
    float pulse=from-beat;
    ink=(stroke(pulse,.026)+.59*stroke(pulse+.087,.015)+.34*stroke(pulse+.17,.013))*(.40+.60*smoothstep(-.75,.75,p.x));`,
  chord: `
    float ribs=abs(fract((p.y+.10*sin(p.x*8.+time*6.))*3.20)-.5);
    float rows=stroke(ribs,.037);
    float nodes=pow(.5+.5*cos(12.*p.x-time*3.),2.);
    ink=rows*(.14+.78*nodes)*(1.-smoothstep(.36,.98,abs(p.x)));`
};

export function field(parent, motif, color) {
  const uniforms={tint:{value:new Color(color)},time:{value:0},strength:{value:0},beat:{value:0}};
  const mesh=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,uniforms,toneMapped:false,
    vertexShader:`varying vec2 fieldUV;void main(){fieldUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 fieldUV;uniform vec3 tint;uniform float time,strength,beat;
      float stroke(float d,float w){float aa=max(.001,fwidth(d));return 1.-smoothstep(w,w+aa,abs(d));}
      void main(){vec2 p=fieldUV*2.-1.;float r=length(p),ink=0.;
      ${motifs[motif]}
      float border=1.-smoothstep(.84,1.,max(abs(p.x),abs(p.y)));
      float alpha=clamp(ink*strength*border,0.,.82);
      if(alpha<.008) discard;
      gl_FragColor=vec4(tint,alpha);
      #include <colorspace_fragment>
      }`
  }));
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=2;parent.add(mesh);
  return {mesh,uniforms};
}
export function drawField(art,x,z,width,depth,time,opacity,beat=0,y=.064) {
  art.mesh.position.set(x,y,z);art.mesh.scale.set(width,depth,1);
  art.mesh.visible=opacity>.009;
  art.uniforms.time.value=time;art.uniforms.strength.value=opacity;art.uniforms.beat.value=beat;
}

// Warm edges run along a cooler translucent center, following an actual curved
// strip in three dimensions. Each caster provides its own trajectory and width.
export function stream(parent,path,width,color,speed=1) {
  const positions=[],uv=[],index=[],count=36;
  for(let j=0;j<=count;j++){
    const u=j/count,p=path(u),a=path(Math.max(0,u-.01)),b=path(Math.min(1,u+.01));
    const dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz)||1;
    const w=.5*width*(.06+.94*Math.sin(Math.PI*u)**.64);
    for(const side of [-1,1]){
      positions.push(p[0]+side*w*dz/d,p[1]+side*w*.77,p[2]-side*w*dx/d);
      uv.push(u,(side+1)*.5);
    }
    if(j<count){const k=j*2;index.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(index);
  const uniforms={time:{value:0},tint:{value:new Color(color)},rate:{value:speed}};
  const skin=new ShaderMaterial({
    uniforms,side:DoubleSide,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
    vertexShader:`varying vec2 fuv;void main(){fuv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 fuv;uniform float time,rate;uniform vec3 tint;
    void main(){float edge=abs(2.*fuv.y-1.);
      float vein=.48+.25*sin(fuv.x*14.-time*rate*5.);
      float fiber=1.-smoothstep(.025,.13,abs(fuv.y-vein));
      float sweep=.45+.55*pow(.5+.5*cos(fuv.x*13.-time*rate*6.),2.);
      float alpha=(.14+.52*pow(edge,3.)+.29*fiber)*sweep*pow(sin(3.14159*clamp(fuv.x,0.,1.)),.35);
      gl_FragColor=vec4(mix(tint,vec3(.89,.97,1.),edge*.48),alpha);
      #include <colorspace_fragment>
    }`
  });
  const mesh=new Mesh(g,skin);mesh.renderOrder=3;
  mesh.userData.atelierTime=uniforms.time;
  parent.add(mesh);return mesh;
}
