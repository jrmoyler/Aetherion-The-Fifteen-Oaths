import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { prefersReducedMotion } from '../../abilities/expansion-2026/ExpansionAtmosphere.js';
import { settings } from '../../config/settings.js';

// Each surface has its own choreography in local metres. A row is sampled
// along its spine (u), across the section (v), and over the copies (i).
// The shader computes the pose directly from the combat clock, so mirrors,
// slowed casts and pooled replays follow the existing figures.
function surfaceGrid(copies) {
  const positions = [], indices = [];
  const lengthSteps = 32, sectionSteps = 6;
  for (let i = 0; i < copies; i++) {
    const first = positions.length / 3;
    for (let a = 0; a <= lengthSteps; a++) {
      for (let b = 0; b <= sectionSteps; b++) {
        positions.push(a / lengthSteps, 2 * b / sectionSteps - 1, i);
        if (a === lengthSteps || b === sectionSteps) continue;
        const k = first + a * (sectionSteps + 1) + b, next = k + sectionSteps + 1;
        indices.push(k, next, k + 1, k + 1, next, next + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

const common = `
  const float PI=3.14159265, TAU=6.2831853;
  float phase(float t, float a, float b) { return clamp((t-a)/(b-a),0.,1.); }
  float ease(float t, float a, float b) { return smoothstep(a,b,t); }
  float pulse(float t,float a,float b){ return sin(PI*phase(t,a,b)); }
  float gate(float t,float a,float b,float feather){
    return smoothstep(a,a+feather,t)*(1.-smoothstep(b-feather,b,t));
  }
  vec2 radial(float angle){ return vec2(cos(angle),sin(angle)); }
  vec3 ground(vec2 xz,float y){ return vec3(xz.x,y,xz.y); }
`;

// All five casts of one element share a compiled program. No geometry rebuild,
// texture fetch, scene capture or new material is needed during animation.
export function surfaceFamily(element, colors, finish, designs) {
  const entries = Object.entries(designs);
  const kernels = entries.map(([, [, shape]], index) =>
    `vec4 shape${index}(float u,float v,float i,float t,float L){
      ${shape}
    }`
  ).join('\n');
  const select = entries.map((_, i) => `if (variant==${i}) p=shape${i}(u,v,i,clock,reach);`).join('\n');
  const vertexShader = `
    uniform float clock, reach;
    uniform int variant;
    varying vec3 surfaceCoord, viewPosition;
    varying float coverage;
    ${common}
    ${kernels}
    void main(){
      float u=position.x,v=position.y,i=position.z;
      vec4 p=vec4(0.);
      ${select}
      coverage=p.w;
      surfaceCoord=position;
      vec4 eye=modelViewMatrix*vec4(p.xyz,1.);
      viewPosition=eye.xyz;
      gl_Position=projectionMatrix*eye;
    }
  `;
  const fragmentShader = `
    uniform float clock, opacity;
    uniform int variant;
    uniform vec3 body, middle, trim;
    varying vec3 surfaceCoord, viewPosition;
    varying float coverage;
    ${common}
    void main(){
      if(coverage<.015) discard;
      float u=surfaceCoord.x,v=surfaceCoord.y,i=surfaceCoord.z,t=clock;
      vec3 areaNormal=cross(dFdx(viewPosition),dFdy(viewPosition));
      vec3 n=areaNormal*inversesqrt(max(dot(areaNormal,areaNormal),1.e-20));
      float lambert=.32+.68*abs(dot(n,normalize(vec3(-.42,.77,.47))));
      float rim=pow(max(0.,1.-abs(dot(n,normalize(-viewPosition)))),2.);
      float edge=smoothstep(.71,.97,abs(v));
      vec3 color=middle;
      float density=1.;
      ${finish}
      // A thin lit bevel gives dark moving sheets a readable rim.
      float grazing = rim * smoothstep(.54,.96,abs(v));
      color += trim * grazing * (.10 + .16 * (1. - lambert));
      gl_FragColor=vec4(color,clamp(coverage*density*opacity,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;
  return spell => {
    const variant = entries.findIndex(([id]) => id === spell.id);
    if (variant < 0) throw new Error('Missing '+element+' surface for '+spell.id);
    const [copies] = entries[variant][1];
    return {
      ...spell,
      build(group) {
        const art = spell.build(group);
        const material = new ShaderMaterial({
          uniforms: { clock:{value:0}, reach:{value:1}, opacity:{value:1}, variant:{value:variant},
            body:{value:new Color(colors[0])}, middle:{value:new Color(colors[1])}, trim:{value:new Color(colors[2])} },
          vertexShader, fragmentShader, side:DoubleSide, transparent:true, depthWrite:false
        });
        material.forceSinglePass = true;
        const surface = new Mesh(surfaceGrid(copies),material);
        surface.name = spell.label+' animated surface';
        surface.layers.mask = group.layers.mask;
        surface.frustumCulled = false;
        surface.visible = false;
        group.add(surface);
        return {art,surface,reduced:false};
      },
      update(state,t,reach,strike) {
        spell.update(state.art,t,reach,strike);
        if(t===0) state.reduced=prefersReducedMotion();
        state.surface.visible=!state.reduced && settings.global.opacity>0 && t>0 && t<1;
        state.surface.material.uniforms.opacity.value=settings.global.opacity;
        state.surface.material.uniforms.clock.value=t;
        state.surface.material.uniforms.reach.value=reach;
      }
    };
  };
}
