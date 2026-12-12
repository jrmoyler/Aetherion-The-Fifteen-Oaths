// Inked surfaces retain the scene lights, contact shadows and exposure response
// of the sandbox's standard material. Models provide their own spatial motif.
const fields={
  void:`float bands=sin(p.y*15.+sin(p.x*3.9+uTime*1.9)*2.+p.z*3.-uTime*3.);
        float etch=smoothstep(.84,.98,bands)*smoothstep(.14,.83,sin(p.x*6.5+p.z*1.6));
        vec3 relief=vec3(.15,.085,.25);`,
  blood:`vec2 q=p.xy+vec2(.18*sin(p.z*4.+p.y*2.),.08*sin(uTime*5.+p.x*4.));
         float split=abs(sin(7.*q.x+2.3*sin(q.y*4.)+p.z*4.));
         float etch=(1.-smoothstep(.025,.12,split))*.73+.28*smoothstep(.75,1.,sin(q.y*8.-uTime*9.));
         vec3 relief=vec3(.35,.030,.037);`,
  arcane:`vec2 q=mat2(.866,.5,-.5,.866)*p.xy;
          vec2 tile=abs(fract(q*3.1+p.z*.4)-.5);
          float etch=(1.-smoothstep(.022,.05,min(abs(tile.x-tile.y),abs(tile.x-.36))))*smoothstep(.12,.27,tile.y);
          vec3 relief=vec3(.16,.14,.35);`,
  illusion:`float front=sin(p.x*9.+p.y*3.-uTime*2.);
           float etch=.45+.48*sin(p.y*8.+p.z*3.+front+.9*uTime);
           vec3 relief=mix(vec3(.020,.19,.17),vec3(.22,.065,.18),.5+.5*front);`
};

export function engrave(group,element,index) {
  const time={value:0};
  const seen=new Set();
  group.traverse(object=>{
    if(!object.isMesh)return;
    const m=object.material;
    if(!m.isMeshStandardMaterial||seen.has(m))return;
    seen.add(m);
    m.onBeforeCompile=shader=>{
      shader.uniforms.uTime=time;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vEtch;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvEtch = position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vEtch; uniform float uTime;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 p=vEtch*${(1+index*.065).toFixed(3)};
          ${fields[element]}
          diffuseColor.rgb=diffuseColor.rgb*(.74+.3*etch)+relief*etch;
        `);
    };
    m.customProgramCacheKey=()=>element+'-engraved-'+index;
  });
  return time;
}
