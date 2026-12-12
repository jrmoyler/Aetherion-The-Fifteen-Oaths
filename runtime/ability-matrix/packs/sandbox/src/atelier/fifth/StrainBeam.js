import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';

// The spring pack splits around the character lane. The curled flanks join
// the actual receiving pan and fork again rather than crossing the target.
export function strainBeam(lever) {
  const pos=[], coords=[], indices=[];
  for(let bank=0;bank<2;bank++){
    const side=bank?1:-1;
    for(let leaf=0;leaf<2;leaf++){
      const strip=bank*2+leaf;
      for(let j=0;j<=56;j++){
        const u=j/56, arch=Math.sin(Math.PI*u);
        for(let k=0;k<5;k++){
          const s=(k-2)/2;
          const flare=side*(.18+1.95*arch);
          const width=.11+.25*arch;
          pos.push(-1.61+4.16*u,-.04+leaf*.18+.46*arch+.18*arch*(1-s*s),
            .11+flare+s*width);
          coords.push(u,s,leaf,side);
        }
        if(j===56)continue;
        const a=(strip*57+j)*5;
        for(let k=0;k<4;k++)indices.push(a+k,a+k+5,a+k+1,a+k+1,a+k+5,a+k+6);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('strain',new Float32BufferAttribute(coords,4));geo.setIndex(indices);
  const time={value:0};
  const mat=new ShaderMaterial({
    side:DoubleSide,uniforms:{time},
    vertexShader:`attribute vec4 strain;uniform float time;varying vec4 v;varying float load;
      void main(){
        v=strain;
        // The first pulse runs on the near spring. A delayed echo on the
        // opposite rail keeps the direction clear, including from the side.
        float t=time-.045*step(0.,strain.w);
        float forward=clamp((t-.39)/.31,0.,1.);
        float back=clamp((t-.68)/.19,0.,1.);
        float wave=exp(-18.*pow(abs(strain.x-forward),2.))*sin(3.14159*forward);
        float rebound=exp(-23.*pow(abs(strain.x-(1.-back)),2.))*sin(3.14159*back);
        load=wave+.43*rebound;
        vec3 p=position;
        p.y+=(.94+.39*strain.z)*(wave-.29*rebound)*(1.-.33*abs(strain.y));
        p.z+=strain.w*.34*wave;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec4 v;varying float load;
      void main(){
        float rib=pow(.5+.5*cos(36.*v.x+5.*v.y-3.*load),3.);
        float lip=smoothstep(.65,.94,abs(v.y));
        vec3 steel=mix(vec3(.09,.054,.052),vec3(.66,.30,.10),.26*rib+.49*lip);
        vec3 crest=mix(vec3(.96,.38,.087),vec3(1.48,1.06,.68),.42*rib+.48*lip);
        vec3 c=mix(steel,crest,smoothstep(.09,.80,load));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const spring=new Mesh(geo,mat);
  spring.name='fulcrum-flip outer leaf springs';
  spring.frustumCulled=false;
  lever.add(spring);
  return time;
}
