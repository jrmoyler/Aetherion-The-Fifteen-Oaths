// Grass, blade by blade, wherever the ground atlas says something grows. Three rings of blocks follow the eye: tall
// detailed blades at the feet, broader ones to fifty metres, single slivers beyond that thin out into the tinted
// ground. A blade is five numbers; the vertex shader roots it on the terrain, bends it and lights it.
import * as THREE from 'three';
import { ATLAS_GLSL } from './ground-atlas.js';
import { rng } from '../flora/leaf-atlas.js';

// block edge, blades per square metre, quads per blade, half width at the root, fades in over / out over (metres)
const RINGS = {
  low: [{ edge: 8, per: 9, seg: 1, wide: .026, from: [-2, -1], to: [24, 40] }],
  medium: [{ edge: 4, per: 40, seg: 2, wide: .011, from: [-2, -1], to: [9, 15] }, { edge: 8, per: 13, seg: 1, wide: .021, from: [8, 14], to: [40, 62] }],
  high: [{ edge: 4, per: 88, seg: 3, wide: .0085, from: [-2, -1], to: [12, 19] }, { edge: 8, per: 27, seg: 2, wide: .015, from: [10, 18], to: [38, 54] }, { edge: 16, per: 6, seg: 1, wide: .036, from: [36, 52], to: [84, 128] }],
};
RINGS.ultra = [{ ...RINGS.high[0], per: 110, to: [16, 25] }, { ...RINGS.high[1], from: [14, 24], to: [50, 70] }, { ...RINGS.high[2], per: 7, from: [48, 68], to: [110, 165] }];

function block({ edge, per, seg, wide }, seed) {
  const r = rng(seed), blades = Math.round(edge * edge * per), rows = seg + 1, position = [], root = [], blade = [], index = [];
  let cx = 0, cz = 0;
  for (let i = 0; i < blades; i++) {
    // Blades come up in tufts, and tufts lean outward from their middle.
    const tuft = i % 6; if (!tuft) { cx = r() * edge; cz = r() * edge; } const a = tuft * 1.05 + r() * 1.6, d = (.02 + r() * .1) * (edge > 8 ? 4 : edge > 4 ? 2 : 1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, lean = .14 + r() * .62, tall = .55 + r() * .6, roll = i % 6 ? blade.at(-1) : r(), base = position.length / 3;
    for (let k = 0; k <= seg; k++) for (const s of k === seg ? [0] : [-1, 1]) { position.push(s * wide * (1 - .55 * k / rows), k / seg, 0); root.push(x, z, a, lean); blade.push(tall, r() * .0001 + (i * .61803) % 1, roll); }
    for (let k = 0; k < seg; k++) { const o = base + k * 2; if (k === seg - 1) index.push(o, o + 1, o + 2); else index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('root', new THREE.Float32BufferAttribute(root, 4)); g.setAttribute('blade', new THREE.Float32BufferAttribute(blade, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(position.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return g;
}

export function createGrass(ctx, atlas, wind) {
  const tier = ctx.quality?.name ?? 'high', rings = RINGS[tier] ?? RINGS.high, group = new THREE.Group(); group.name = 'Grass';
  const eye = { value: new THREE.Vector3() }, walker = { value: new THREE.Vector4(1e6, 0, 1e6, 0) }, blow = { value: new THREE.Vector2(.5, .2) };
  const material = (ring) => {
    const m = new THREE.MeshStandardMaterial({ name: 'grass', side: THREE.DoubleSide, roughness: .72, metalness: 0 }); m.envMapIntensity = .7;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, atlas.uniforms, { uEye: eye, uWalker: walker, uBlow: blow, uTime: wind.time, uRing: { value: new THREE.Vector4(...ring.from, ...ring.to) } });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 root; attribute vec3 blade; uniform vec3 uEye; uniform vec4 uWalker, uRing; uniform vec2 uBlow; uniform float uTime;
        varying vec3 vGrass; varying float vTip; ${ATLAS_GLSL}
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + 1.), f.x), f.y); }
        vec3 bladeAt, bladeUp;
        void growBlade() {
          vec2 origin = instanceMatrix[3].xz, xz = origin + root.xy; vec3 g = atlasGround(xz); float away = distance(xz, uEye.xz), t = position.y;
          float here = g.y * smoothstep(uRing.x, uRing.y, away) * (1. - smoothstep(uRing.z, uRing.w, away)), alive = smoothstep(0., .14, here * 1.12 - blade.y);
          float tall = g.z * blade.x * alive * (.62 + .5 * g.y);
          // Gusts cross the field as long fronts; each blade answers late by its own height.
          float front = gNoise(xz * .055 - uBlow * uTime * .16), flutter = sin(uTime * (3.1 + blade.x * 2.) + dot(xz, vec2(1.7, 2.3)) + blade.y * 6.);
          vec2 push = uBlow * (.12 + 1.15 * front * front + .07 * flutter * (.4 + front));
          vec2 facing = vec2(cos(root.z), sin(root.z)), lean = facing * root.w + push;
          vec2 off = xz - uWalker.xz; float near = (1. - smoothstep(.2, 1.05, length(off))) * step(abs(uWalker.y - g.x), 1.6); lean += normalize(off + 1e-4) * near * 1.9; tall *= 1. - .45 * near;
          float reach = min(1.15, length(lean)); vec2 dir = lean / max(length(lean), 1e-4);
          // An arc of constant length: a blade that leans further stands lower.
          float bend = reach * t * t, rise = t * sqrt(max(.12, 1. - reach * reach * .55 * t));
          bladeAt = vec3(xz.x, g.x - .02, xz.y) + vec3(dir.x * bend, rise, dir.y * bend) * tall;
          vec3 side = vec3(-sin(root.z), 0., cos(root.z)), right = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); side = normalize(mix(side, right * (dot(side, right) < 0. ? -1. : 1.), .55));
          bladeAt += side * position.x * (1. + away * .016) * step(.001, alive);
          vec3 along = normalize(vec3(dir.x * reach * 2. * t, 1., dir.y * reach * 2. * t)); bladeUp = normalize(mix(cross(side, along) * sign(cross(side, along).y + .001), vec3(0., 1., 0.), .62) + side * position.x * 22.);
          vec3 soil = atlasColour(xz); float vary = gNoise(xz * .7 + 9.) - .5, dry = smoothstep(.72, 1., blade.z + vary * .5);
          vec3 tint = soil * (1. + vary * vec3(.3, .16, .1) + (blade.y - .5) * .24); tint = mix(tint, vec3(dot(soil, vec3(.36, .56, .08))) * vec3(1.5, 1.25, .62), dry * .55 + t * t * .12);
          vGrass = tint * mix(mix(.5, .85, smoothstep(30., 90., away)), 1.42, t); vTip = t;
        }`)
        .replace('#include <beginnormal_vertex>', 'growBlade(); vec3 objectNormal = bladeUp;')
        .replace('#include <begin_vertex>', 'vec3 transformed = bladeAt - instanceMatrix[3].xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrass; varying float vTip;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrass;')
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = .25; material.specularColor *= .7 * vTip;')
        .replace('#include <lights_fragment_end>', `
          #if NUM_DIR_LIGHTS > 0
          { vec3 toSun = directionalLights[0].direction; float glow = pow(saturate(dot(normalize(vViewPosition), -toSun) * .5 + .5), 6.); reflectedLight.directDiffuse += directionalLights[0].color * keyShadow * glow * vTip * diffuseColor.rgb * vec3(1.2, 1.1, .4) * RECIPROCAL_PI * 1.1; }
          #endif
          #include <lights_fragment_end>`);
    };
    m.customProgramCacheKey = () => 'grass-1'; return m;
  };
  const layers = rings.map((ring, i) => {
    const count = Math.ceil((ring.to[1] * 2 / ring.edge + 2) ** 2 * .62), mesh = new THREE.InstancedMesh(block(ring, 91 + i), material(ring), count); mesh.name = `Grass ${i}`; mesh.frustumCulled = false; mesh.receiveShadow = Boolean(ctx.quality?.shadows); mesh.castShadow = false; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); return { ring, mesh, capacity: count };
  });
  ctx.scene?.add(group);
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(), at = new THREE.Matrix4();
  return {
    group,
    update(camera, player, gust, reduced) {
      if (!camera) return; eye.value.copy(camera.position);
      if (gust) blow.value.set(gust.x ?? 0, gust.z ?? 0).multiplyScalar(reduced ? .03 : .085);
      if (player && !reduced) walker.value.set(player.x, player.y ?? 0, player.z, 0); else walker.value.set(1e6, 0, 1e6, 0);
      camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { ring, mesh, capacity } of layers) {
        const E = ring.edge, R = ring.to[1], x0 = Math.floor((eye.value.x - R) / E), x1 = Math.floor((eye.value.x + R) / E), z0 = Math.floor((eye.value.z - R) / E), z1 = Math.floor((eye.value.z + R) / E); let n = 0;
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1 && n < capacity; i++) {
          const cx = (i + .5) * E, cz = (j + .5) * E, d = Math.hypot(cx - eye.value.x, cz - eye.value.z), half = E * .72; if (d - half > R || d + half < ring.from[0]) continue;
          const y = atlas.heightAt(cx, cz); if (y < -1) { if (atlas.heightAt(cx - E / 2, cz) < 0 && atlas.heightAt(cx + E / 2, cz) < 0 && atlas.heightAt(cx, cz - E / 2) < 0 && atlas.heightAt(cx, cz + E / 2) < 0) continue; }
          ball.center.set(cx, y + .3, cz); ball.radius = half + E * .5; if (!frustum.intersectsSphere(ball)) continue;
          mesh.setMatrixAt(n++, at.makeTranslation(i * E, 0, j * E));
        }
        mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true;
      }
    },
    stats: () => layers.map((l) => l.mesh.count),
    dispose() { group.removeFromParent(); for (const { mesh } of layers) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); } },
  };
}
