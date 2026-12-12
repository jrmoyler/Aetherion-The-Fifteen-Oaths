import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';

// The tip deposits a continuous triangular fillet. The molten front stays
// white-hot while the cooled copper behind it rises into an embossed star.
export function solderTrace(group, vertices) {
  const position=[], samples=[], index=[];
  const section=[[-1,0],[-.74,.38],[0,1],[.74,.38],[1,0]];
  for(let j=0;j<vertices.length;j++) {
    const [x,z]=vertices[j],[nx,nz]=vertices[(j+1)%vertices.length];
    const dx=nx-x,dz=nz-z,len=Math.hypot(dx,dz);
    for(let k=0;k<=28;k++) {
      const u=k/28;
      for(const [s,h] of section){
        const w=.095+.11*Math.sin(Math.PI*u);
        position.push(x+dx*u-dz*s*w/len,.145,z+dz*u+dx*s*w/len);
        samples.push(j+u,s,h);
      }
      if(k===28) continue;
      const a=(j*29+k)*section.length;
      for(let q=0;q<section.length-1;q++)
        index.push(a+q,a+q+5,a+q+1,a+q+1,a+q+5,a+q+6);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(position,3));
  geometry.setAttribute('seam',new Float32BufferAttribute(samples,3));
  geometry.setIndex(index);
  const progress={value:0};
  const material=new ShaderMaterial({
    uniforms:{progress},side:DoubleSide,
    vertexShader:`attribute vec3 seam;uniform float progress;varying vec3 trace;
      void main(){
        trace=seam;
        float age=progress-seam.x;
        float crest=smoothstep(.01,.44,age)*(1.-.38*smoothstep(.8,2.1,age));
        vec3 p=position;p.y+=seam.z*(.055+.43*crest);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float progress;varying vec3 trace;
      void main(){
        float age=progress-trace.x;
        if(age<0.)discard;
        float rib=pow(.5+.5*cos(trace.x*97.+trace.y*4.),5.);
        float hot=1.-smoothstep(.02,.58,age);
        vec3 copper=mix(vec3(.14,.047,.031),vec3(.69,.33,.085),trace.z*.67+.19*rib);
        vec3 patina=mix(copper,vec3(.10,.52,.46),smoothstep(.3,1.8,age)*(.43+.3*trace.z));
        vec3 c=mix(patina,vec3(1.4,.81,.30),hot);
        c+=vec3(.47,.64,.43)*pow(trace.z,4.);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  group.add(new Mesh(geometry,material));
  return progress;
}
