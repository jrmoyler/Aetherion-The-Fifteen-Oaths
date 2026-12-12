import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshPhysicalMaterial, ShaderMaterial } from 'three';
import { poolGeometry, poolMaterial } from './ConvergenceCounterStanceVfx.js';

function surface(positions, colors, uv, index, flat = false) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const result = flat ? geometry.toNonIndexed() : geometry;
  result.computeVertexNormals();
  return result;
}

// Cut the perimeter on alternating levels. Rotated rings produce pavilion
// and crown faces with different normals, visible even without an environment map.
function cutStone(rings, sides, palette) {
  const positions = [], colors = [], uv = [], index = [];
  const tones = palette.map(hex => new Color(hex));
  rings.forEach(([y, radius, offset, cx = 0, cz = 0], row) => {
    for (let i = 0; i <= sides; i++) {
      const facet = i % sides;
      const angle = (i + offset) * Math.PI * 2 / sides;
      positions.push(cx + Math.cos(angle) * radius, y, cz + Math.sin(angle) * radius * 0.74);
      const c = tones[(facet + row * 2) % tones.length];
      colors.push(c.r, c.g, c.b);
      uv.push(i / sides, row / (rings.length - 1));
      if (row && i) {
        const d = row * (sides + 1) + i;
        index.push(d - sides - 2, d - 1, d, d - sides - 2, d, d - sides - 1);
      }
    }
  });
  return surface(positions, colors, uv, index, true);
}

// A turning sheet of fluid, tapered towards the crest. World-space thickness
// and normals come from its inward curl, instead of an extruded flat profile.
function curlingSheet(fire) {
  const positions = [], colors = [], uv = [], index = [];
  const body = new Color(fire ? 0xa62d0a : 0x043661);
  const edge = new Color(fire ? 0xffcb71 : 0xaef5ef);
  const tint = new Color();
  const cols = 12, rows = 20;
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, w = u * 2 - 1;
      if (fire) {
        const theta = (0.85 + 0.4 * w) * Math.PI + v * (1.95 + w * 0.3);
        const radius = (0.40 + 0.18 * Math.sin(v * Math.PI)) * (1 - 0.78 * v);
        positions.push(Math.sin(theta) * radius + 0.35 * v * v,
          v * (1.65 + 0.28 * Math.sin(w * 2.1 + 0.4)) - 0.67, Math.cos(theta) * radius);
      } else {
        const theta = w * (0.60 - 0.14 * v) - 0.42 * v;
        const curl = v * 2.58;
        const radius = 0.95 - 0.42 * Math.sin(curl) + 0.28 * (1 - Math.cos(curl));
        positions.push(Math.sin(theta) * radius,
          (0.25 + 0.91 * Math.sin(curl)) * (1 - 0.31 * w * w) - 0.32,
          Math.cos(theta) * radius - 0.79);
      }
      const lip = Math.min(1, 0.12 + 0.55 * v ** 5 + 0.2 * Math.cos(w * 4.2 + v * 7) ** 4);
      tint.copy(body).lerp(edge, lip);
      colors.push(tint.r, tint.g, tint.b);
      uv.push(u, v);
      if (j && i) {
        const d = j * (cols + 1) + i;
        index.push(d - cols - 2, d - 1, d, d - cols - 2, d, d - cols - 1);
      }
    }
  }
  return surface(positions, colors, uv, index);
}

export function returnSurface(v, name) {
  const geo = poolGeometry(v, 'counterReturn:' + name, () => {
    if (name === 'water' || name === 'fire') return curlingSheet(name === 'fire');
    if (name === 'basalt') return cutStone([
      [-0.62, 0.59, 0, -0.08], [-0.18, 0.64, 0.05], [0.17, 0.52, 0.14, 0.09],
      [0.27, 0.49, -0.04, 0.12], [0.54, 0.27, 0.09, 0.21], [0.63, 0.02, 0, 0.25]
    ], 7, ['#544842', '#736953', '#403b38', '#57443a', '#766858']);
    if (name === 'ice') return cutStone([
      [-0.60, 0.04, 0], [-0.23, 0.3, 0.10], [0.22, 0.24, 0.32, 0.07], [0.63, 0.012, 0, 0.22, -0.05]
    ], 5, ['#236886', '#9edce0', '#d0f3fd', '#3d92b1', '#70a5b7']);
    return cutStone([
      [-0.64, 0.012, 0], [-0.14, 0.34, 0.5], [0.03, 0.48, 0],
      [0.10, 0.47, 0], [0.30, 0.28, 0.5], [0.31, 0.008, 0.5]
    ], 9, ['#52246e', '#a889c6', '#276588', '#4e347c', '#976eaa']);
  });
  const mat = poolMaterial(v, 'counterReturnMaterial:' + name, () => {
    if (name === 'fire') return new ShaderMaterial({
      side: DoubleSide, vertexColors: true, transparent: true, depthWrite: false,
      uniforms: { time: v.terrainTime },
      vertexShader: 'varying vec2 vUv; varying vec3 heat; void main(){vUv=uv;heat=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv; varying vec3 heat; uniform float time;
        void main(){
          float strand=sin(vUv.x*26.+sin(vUv.y*15.-time*11.)*2.1-vUv.y*9.);
          float edge=sin(3.14159*vUv.x);
          float taper=smoothstep(0.,.16,edge)*(1.-smoothstep(.64,1.,vUv.y-.11*strand+.16*abs(2.*vUv.x-1.)));
          gl_FragColor=vec4(heat*(1.3+.45*strand)+vec3(.4,.12,.015)*edge,taper*(.66+.27*edge));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    if (name === 'water') return new ShaderMaterial({
      side: DoubleSide, vertexColors: true, transparent: true, depthWrite: false,
      uniforms: { time: v.terrainTime },
      vertexShader: `varying vec2 coords; varying vec3 tone; varying float facing;
        void main(){coords=uv;tone=color;vec4 p=modelViewMatrix*vec4(position,1.);
          facing=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 coords; varying vec3 tone; varying float facing; uniform float time;
        void main(){
          float u=coords.x,v=coords.y;
          float surge=sin(u*19.+2.5*sin(v*7.-time*3.));
          float crest=smoothstep(.74,.98,v+.08*surge);
          float lace=pow(.5+.5*sin(u*71.+v*31.+3.*surge-time*4.),5.);
          float ripples=pow(.5+.5*sin(u*16.-v*24.+1.8*sin(time*2.+v*8.)),7.);
          float rim=pow(1.-facing,2.);
          vec3 water=mix(tone*.72,vec3(.055,.39,.55),.26+rim*.29);
          vec3 foam=vec3(.63,.94,.99)*(crest*(.42+.58*lace)+.32*ripples+.23*rim);
          float edge=smoothstep(0.,.08,min(u,1.-u));
          gl_FragColor=vec4(water+foam,(.46+.34*rim+.20*crest)*edge);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    if (name === 'basalt') return new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.035 });
    return new MeshPhysicalMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.24,
      metalness: 0.28, clearcoat: 0.78, clearcoatRoughness: 0.12 });
  });
  return { geo, mat };
}
