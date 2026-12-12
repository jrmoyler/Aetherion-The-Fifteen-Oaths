import { BufferGeometry, Float32BufferAttribute, ShaderMaterial, Color, DoubleSide } from 'three';

// Silhouette is independent of pigment. Each pair shares a profile but has
// different topology, path, and angular momentum. No source comes from a graph.
// [section, crest count, height, width, spiral angle, wake count, wake curl, spin]
const profiles = {
  fire: ['tongue', 11, 1.52, 0.28, 1.34, 5, -2.1, 1.4],
  frost: ['thorn', 12, 1.22, 0.22, 0.06, 6, 0.36, 0.08],
  storm: ['fork', 7, 1.34, 0.16, 1.6, 4, -0.9, 2],
  water: ['wave', 5, 0.96, 0.36, 2.59, 3, 3.4, 1.1],
  earth: ['plate', 8, 1.05, 0.34, 0, 5, 0.13, 0.03],
  crystal: ['prism', 5, 1.58, 0.3, 0.23, 3, 1.25, 0.29],
  wind: ['wave', 4, 1.38, 0.18, -3.9, 4, -4.36, 2.23],
  sound: ['orbit', 6, 1.22, 0.15, 4.83, 5, 0.36, 1.55],
  nature: ['leaf', 9, 1.05, 0.36, 1.58, 5, 2.7, 0.37],
  poison: ['drop', 14, 1.32, 0.2, -0.63, 7, -1.6, 0.52],
  light: ['ray', 15, 1.52, 0.14, 0, 9, 0.31, 0.15],
  holy: ['wing', 8, 1.32, 0.24, -0.74, 4, -1.29, 0.31],
  cosmic: ['orbit', 3, 1.55, 0.18, 5.94, 4, 4.8, 0.72],
  gravity: ['plate', 13, 1.08, 0.22, 1.6, 8, 3.11, -0.63],
  shadow: ['tongue', 6, 1.42, 0.3, -2.96, 6, -3.9, -0.65],
  void: ['orbit', 4, 1.14, 0.22, -5.15, 3, -4.7, -1.14],
  blood: ['drop', 8, 1.02, 0.26, 1.54, 5, 0.36, 0.68],
  arcane: ['prism', 9, 1.12, 0.2, 2.42, 6, 2.98, 0.74],
  illusion: ['wing', 5, 1.36, 0.32, 2.17, 3, -2.91, 0.53],
  time: ['ray', 12, 1.16, 0.16, 0.49, 6, 1.83, -0.51],
  motion: ['fork', 4, 1.22, 0.18, 0.71, 3, 0.26, 2.61],
  tech: ['plate', 6, 1.18, 0.22, 0.27, 4, 0.49, 0.88],
  force: ['thorn', 7, 1.12, 0.26, -0.37, 5, -0.87, 0.56],
};

export const PRESENTATION_PRESETS = Object.freeze(
  Object.fromEntries(
    Object.entries(profiles).flatMap(([element, [section, count, height, width, curl, strands, bend, spin]]) =>
      ['crest', 'wake'].map((mode) => {
        const wake = mode === 'wake';
        const id = element + '-' + mode;
        return [
          id,
          Object.freeze({
            id,
            element,
            section,
            wake,
            height,
            width,
            count: wake ? strands : count,
            curl: wake ? bend : curl,
            spin: wake ? -spin : spin,
          }),
        ];
      }),
    ),
  ),
);

const { sin, cos, PI } = Math;
export function buildMantle(preset, high = true) {
  const { section: s, count, height, width, curl, wake } = preset;
  const pos = [],
    uv = [],
    indices = [];
  const steps = high ? 24 : 12;
  const sides = ['plate', 'prism', 'thorn', 'ray', 'fork'].includes(s) ? 4 : high ? 8 : 5;
  for (let k = 0; k < count; k++) {
    const phi = (k * 2 * PI) / count;
    const l = height * (0.85 + 0.15 * cos(3 * phi) + 0.12 * (k % 2));
    const base = pos.length / 3;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        arch = sin(PI * t);
      let a = phi + curl * t;
      let r = 0.18 + 0.62 * t,
        y = l * t;
      let w = width * (1 - 0.95 * t),
        depth = 0.55;
      switch (s) {
        case 'tongue':
          a += 0.31 * sin(7 * t + phi) * arch;
          r += 0.25 * arch - 0.6 * t * t;
          w *= 0.7 + arch;
          break;
        case 'thorn':
          r = 0.12 + t;
          y *= 0.36 + 0.6 * (k % 2);
          depth = 0.94;
          break;
        case 'fork':
          r += 0.11 * sin(Math.floor(t * 9) * 3.1 + k);
          depth = 0.84;
          break;
        case 'wave':
          r = 0.4 + 0.5 * arch;
          y *= 0.7 + 0.35 * sin(t * 4 + phi);
          w = width * arch;
          depth = 0.16;
          break;
        case 'plate':
          w = width * (0.78 + 0.22 * arch);
          depth = 0.81;
          r = 0.71 + 0.14 * (k % 2);
          break;
        case 'prism':
          w = width * Math.min(1, 4 * t, (1 - t) * 3);
          depth = 0.91;
          break;
        case 'orbit':
          r = 0.86 + 0.21 * cos(phi);
          y = l * (0.53 + 0.46 * sin(6 * t + phi));
          w = width * arch;
          break;
        case 'leaf':
          w = width * arch;
          y = l * (0.4 * t + 0.63 * arch);
          r = t;
          depth = 0.19;
          break;
        case 'drop':
          r = 0.55 + 0.22 * cos(3 * phi) + 0.15 * arch;
          w = width * arch * arch * t * 2;
          depth = 1;
          break;
        case 'ray':
          r = 0.24 + 0.72 * t;
          y *= k % 2 ? 1 : 0.44;
          break;
        case 'wing':
          r = 0.13 + arch * 0.98;
          w = width * arch * (0.78 + 0.24 * cos(21 * t));
          depth = 0.24;
          break;
      }
      for (let h = 0; h < sides; h++) {
        const b = (2 * PI * h) / sides;
        const lateral = cos(b) * w,
          radial = sin(b) * w * depth;
        const x = (r + radial) * cos(a) - lateral * sin(a);
        const z = (r + radial) * sin(a) + lateral * cos(a);
        if (wake) pos.push(x * (1 - 0.38 * t), 0.78 + z * 0.72 * (1 - 0.22 * t), -2.25 * t * l);
        else pos.push(x, y + radial * 0.35, z);
        uv.push(t, k / count);
        if (j < steps) {
          const u = base + j * sides + h,
            v = base + j * sides + ((h + 1) % sides);
          indices.push(u, v, u + sides, v, v + sides, u + sides);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

export function mantleMaterial(d, accent) {
  return new ShaderMaterial({
    uniforms: {
      tint: { value: new Color(d.color) },
      secondary: { value: accent },
      age: { value: 0 },
      strength: { value: d.glow },
      style: { value: ['veins', 'facets', 'bands'].indexOf(d.texture) },
      finish: { value: ['glass', 'ember', 'metal'].indexOf(d.material) },
      opening: { value: 0 },
      aperture: { value: 0 },
    },
    side: DoubleSide,
    transparent: true,
    depthWrite: true,
    vertexShader: /*glsl*/ `
      uniform float age, opening;
      varying vec2 st;
      varying vec3 world;
      varying float radial;
      void main(){
        st=uv;
        vec3 p=position;
        p.xz*=mix(.42,1.,opening);
        p.y+=.05*uv.x*sin(age*3.+uv.y*11.+p.y*3.);
        radial=length(p.xz);
        world=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: /*glsl*/ `
      uniform vec3 tint,secondary;
      uniform float age,strength,style,finish,aperture;
      varying vec2 st;
      varying vec3 world;
      varying float radial;
      void main(){
        vec3 v=normalize(cameraPosition-world);
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        if(dot(n,v)<0.)n=-n;
        float rim=pow(1.-clamp(dot(n,v),0.,1.),2.2);
        vec3 transmitted=refract(-v,n,.72);
        vec3 q=world*3.2+transmitted;
        float flow=age*1.5+st.y*7.;
        float vein=sin(q.x*2.4+sin(q.z*3.1+flow))+cos(q.y*2.2-flow);
        float mask=1.-smoothstep(.04,.22,abs(vein));
        if(style>.5) mask=step(.62,fract(dot(floor(q*2.4),vec3(.173,.389,.715))));
        if(style>1.5) mask=pow(.5+.5*cos(st.x*28.-flow*1.3),4.);
        vec3 pigment=mix(tint,secondary,smoothstep(.15,.88,st.x)*.85+.18*mask);
        float light=clamp(dot(n,normalize(vec3(.37,.84,.31))),0.,1.);
        float highlight=pow(max(0.,reflect(-v,n).y),28.);
        vec3 body=pigment*(.22+.78*light);
        vec3 shine=mix(pigment,vec3(1.),.32);
        if(finish<.5){
          vec3 film=.5+.5*cos(transmitted*7.+vec3(0.,2.09,4.18)+vein);
          body=mix(pigment*.42,pigment*film,.62);
          body+=shine*highlight*.4;
        }else if(finish<1.5){
          float heat=smoothstep(.12,.92,1.-st.x);
          body=mix(pigment*.16,pigment,heat);
          body+=tint*(.32+.22*vein)*heat;
        }else{
          body=mix(pigment*.26,pigment,.55+.45*highlight);
          body+=shine*highlight*.5;
        }
        float edge=clamp(rim*.62+mask*.2,0.,1.);
        vec3 color=mix(body,shine,edge*clamp(strength,.15,.8)*.55);
        float hole=mix(1.,smoothstep(.22,.7,radial),aperture);
        color*=mix(.38,1.,hole);
        float peak=max(color.r,max(color.g,color.b));
        if(peak>0.9) color*=0.9/peak;
        gl_FragColor=vec4(color,mix(.32,1.,hole));
        #include <colorspace_fragment>
      }`,
  });
}
