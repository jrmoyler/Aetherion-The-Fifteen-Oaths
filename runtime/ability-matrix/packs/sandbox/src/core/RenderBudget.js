import { BufferAttribute, ShaderMaterial } from 'three';

export function renderBudget(query, touch, gpu) {
  const mode = new URLSearchParams(query).get('quality');
  const software = /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(gpu);
  const lean = mode === 'performance' || (mode !== 'cinematic' && (software || touch));
  return {
    lean, software,
    pixels: !lean ? Infinity : software ? 68000 : 560000,
    maxRatio: lean ? (software ? 1 : 1.25) : 1.75
  };
}

// Keep original vertices, weights, bind poses and cut attributes. The target
// rig has three FBX material groups, two of which use the same material.
export async function simplifyRig(root, target) {
  const { MeshoptSimplifier: opt } = await import('three/addons/libs/meshopt_simplifier.module.js');
  if (!opt.supported) return;
  await opt.ready;
  const seen = new Set();
  root.traverse(mesh => {
    const g = mesh.geometry;
    if (!mesh.isSkinnedMesh || seen.has(g)) return;
    seen.add(g);
    const p = g.attributes.position;
    const count = g.index?.count ?? p.count;
    if (count < target * 3 || p.isInterleavedBufferAttribute) return;
    const src = g.index?.array ?? Uint32Array.from({length:count}, (_, i) => i);
    const remap = opt.generatePositionRemap(p.array, 3);
    const materials = new Map();
    for (const { start, count: n, materialIndex } of g.groups.length ? g.groups : [{start:0,count,materialIndex:0}]) {
      if (!materials.has(materialIndex)) materials.set(materialIndex, []);
      const group = materials.get(materialIndex);
      for (let i=start; i<start+n; i++) group.push(g.index ? src[i] : remap[src[i]]);
    }
    const combined = [], groups = [];
    for (const [materialIndex, indices] of materials) {
      const size = Math.min(indices.length, Math.max(90, Math.floor(target * indices.length / count) * 3));
      const [result] = opt.simplify(new Uint32Array(indices), p.array, 3, size, .035, ['Permissive']);
      const reduced = result.length ? result : indices;
      groups.push([combined.length, reduced.length, materialIndex]);
      for (const index of reduced) combined.push(index);
    }
    if (g.groups.length) {
      g.clearGroups();
      for (const group of groups) g.addGroup(...group);
    }
    g.setIndex(new BufferAttribute(new Uint32Array(combined), 1));
  });
}

// Skip unoccupied slots in native and hosted particle rings. Keep capacity
// intact for wrapping writes, changes to lifetime and reactivation on rewind.
export function trimRings(scene) {
  let active = false;
  for (const mesh of scene.children) {
    if (!mesh.name.startsWith('Particles:')) continue;
    const g = mesh.geometry, u = mesh.material?.uniforms;
    const life = g?.attributes.aLife, spawn = g?.attributes.aSpawn;
    if (!life || !spawn || !u?.uTime || !u.uLifeScale || !g.isInstancedBufferGeometry) continue;
    const now = u.uTime.value, scale = u.uLifeScale.value;
    let i = life.count;
    while (i && (life.array[i-1] <= 0 || spawn.array[i-1] + life.array[i-1] * scale < now)) i--;
    g.instanceCount = i;
    if (i) active = true;
  }
  return active;
}

export function arenaFloor(uniforms) {
  return new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 world;
      void main() {
        vec4 point = modelMatrix * vec4(position,1.);
        world = point.xz;
        gl_Position = projectionMatrix * viewMatrix * point;
      }`,
    fragmentShader: `
      uniform vec2 uFocus, uWorldOrigin;
      uniform float uWorldExtent, uWorldStrength;
      uniform vec3 uFloorColor;
      uniform sampler2D uWorldState;
      varying vec2 world;
      void main() {
        vec2 delta = world - uFocus;
        float radius = length(delta);
        float light = 1. / (1. + .012 * radius * radius);
        float wave = sin(world.x * 2.4 + sin(world.y * 2.9)) + sin(world.y * 5. + world.x);
        vec3 rock = mix(vec3(.008,.019,.043), uFloorColor, .16);
        vec3 color = rock * light * (1.12 + .04 * wave);
        float rim = abs(radius - 6.);
        color += vec3(.007,.019,.028) * (1. - smoothstep(.0,.05+fwidth(radius),rim));
        vec2 uv = (world-uWorldOrigin)/(2.*max(1.,uWorldExtent))+.5;
        if (uWorldStrength > .001 && all(lessThan(abs(uv-.5),vec2(.5)))) {
          vec4 state = texture2D(uWorldState, uv);
          color += uWorldStrength * (vec3(.18,.043,.01)*max(0.,state.r-.53)
            + vec3(.004,.04,.11)*state.g + vec3(.072,.04,.18)*state.b + vec3(.046,.1,.01)*state.a);
        }
        color *= mix(.19,1.,smoothstep(.04,.54,length(delta*vec2(1.,1.5))));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}
