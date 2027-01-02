// Grass, blade by blade, wherever the ground atlas says something grows. Three rings of blocks follow the eye: tall
// detailed blades at the feet, broader ones to fifty metres, single slivers beyond that sink one by one into the tinted
// ground. A blade is five numbers; the vertex shader roots it on the terrain, bends it and lights it.
//
// At its foot a blade has the colour the terrain shader draws there and the slope's own normal, in a cool shade; towards
// the tip it is its own brighter green. Shade, brightness and bend all ease off with distance, so the field has no edge.
import * as THREE from 'three';
import { ATLAS_GLSL } from './ground-atlas.js';
import { BEND_GLSL, bendUniforms } from './bend.js';
import { SHADE_GLSL, fieldGlow, growthUniforms } from './shade.js';
import { PREVAILING } from './pattern.js';
import { surfaceUniforms } from '../surfaceState.js';
import { rng } from '../flora/leaf-atlas.js';

// block edge, blades per square metre, quads per blade, half width at the root, fades in over / out over (metres)
const RINGS = {
  low: [{ edge: 8, per: 9, seg: 1, wide: .026, from: [-2, -1], to: [24, 40] }],
  medium: [{ edge: 4, per: 40, seg: 2, wide: .011, from: [-2, -1], to: [9, 15] }, { edge: 8, per: 13, seg: 1, wide: .021, from: [8, 14], to: [40, 62] }],
  high: [{ edge: 4, per: 88, seg: 3, wide: .0085, from: [-2, -1], to: [12, 19] }, { edge: 8, per: 27, seg: 2, wide: .015, from: [10, 18], to: [38, 54] }, { edge: 16, per: 6, seg: 1, wide: .036, from: [36, 52], to: [84, 128] }],
};
RINGS.ultra = [{ ...RINGS.high[0], per: 110, to: [16, 25] }, { ...RINGS.high[1], from: [14, 24], to: [50, 70] }, { ...RINGS.high[2], per: 7, from: [48, 68], to: [110, 165] }];

/** How much of the ground a tier's blades hide, which is how much shade they may throw on it. */
const COVER = { low: .25, medium: .6 };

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

/** What the terrain's surface textures do to its painted colour on average (ground-layers.js), measured off its pixels. */
const SOIL = '.84';
const GROW = /* glsl */`
  attribute vec4 root; attribute vec3 blade; uniform vec3 uEye; uniform vec4 uRing, uSurfaceRect, uSurfaceAmbient; uniform vec2 uBlow, uTravel; uniform float uTime; uniform sampler2D uSurfaceMap;
  varying vec3 vRoot, vLit; varying float vTip, vShade; ${ATLAS_GLSL}${BEND_GLSL}${SHADE_GLSL}
  // The terrain's own noise (biome-ground.generated.js), so that a blade is light and dark where the ground is.
  float th21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float tvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th21(i), th21(i + vec2(1, 0)), f.x), mix(th21(i + vec2(0, 1)), th21(i + 1.), f.x), f.y); }
  vec3 bladeAt, bladeUp;
  void growBlade() {
    vec2 origin = instanceMatrix[3].xz, xz = origin + root.xy; vec3 g = atlasGround(xz); float away = distance(vec3(xz.x, g.x, xz.y), uEye), t = position.y;
    float here = g.y * smoothstep(uRing.x, uRing.y, away) * (1. - smoothstep(uRing.z, uRing.w, away)), alive = smoothstep(0., .14, here * 1.12 - blade.y);
    bladeAt = vec3(xz.x, g.x - .02, xz.y); bladeUp = vec3(0., 1., 0.); vRoot = vLit = vec3(0.); vTip = t; vShade = 0.;
    if (alive <= 0.) return; // sunk: no width, no height, no more work
    float far = smoothstep(uGrassReach.x, uGrassReach.y, away); vec2 slope = atlasSlope, sat = (xz - uSurfaceRect.xy) * uSurfaceRect.zw;
    vec4 state = uSurfaceRect.z > 0. && min(sat.x, sat.y) > 0. && max(sat.x, sat.y) < 1. ? textureLod(uSurfaceMap, sat, 0.) : uSurfaceAmbient;
    float snow = smoothstep(.06, .5, state.g), burnt = smoothstep(.04, .55, state.b), tall = g.z * blade.x * alive * (.62 + .5 * g.y) * (1. - .3 * snow) * (1. - .8 * burnt);
    // Gusts cross the field as long fronts; each blade answers late by its own height.
    float front = tvn(xz * .055 - uTravel), flutter = sin(uTime * (3.1 + blade.x * 2.) + dot(xz, vec2(1.7, 2.3)) + blade.y * 6.);
    vec2 over = bendAt(xz); float pressed = min(length(over), 1.), free = 1. - pressed;
    vec2 push = uBlow * (.12 + 1.15 * front * front + .07 * flutter * (.4 + front)), lean = (vec2(cos(root.z), sin(root.z)) * root.w + push) * (.25 + .75 * free);
    // A tilt at the root, where something has trodden on it, and an even curve above: an arc whose length never changes
    // (bladeArc in bend.js), so a blade that goes over comes down.
    vec2 heading = lean + over * 2.4; vec2 dir = heading / max(length(heading), 1e-4);
    float tilt = pressed * (1.12 + .22 * blade.y), curl = max(.02, min(1.15, length(lean)) * 1.55 * (.4 + .6 * free)), turned = tilt + curl * t;
    float along = (cos(tilt) - cos(turned)) / curl * tall, rise = (sin(turned) - sin(tilt)) / curl * tall;
    bladeAt += vec3(dir.x * along, rise + dot(slope, dir) * along * pressed + .025 * pressed * t, dir.y * along); // what lies down lies along the slope
    vec3 side = vec3(-sin(root.z), 0., cos(root.z)), right = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); side = normalize(mix(side, right * (dot(side, right) < 0. ? -1. : 1.), .55));
    bladeAt += side * position.x * (1. + away * .016);
    // Lit as the slope it stands on at the foot, more and more as a leaf above; far off the field is one surface again.
    vec3 ground = normalize(vec3(-slope.x, 1., -slope.y)), stem = vec3(dir.x * sin(turned), cos(turned), dir.y * sin(turned)), face = cross(side, stem); face *= sign(face.y + .001);
    float leaf = smoothstep(0., .6, t) * mix(.45, .12, far); bladeUp = normalize(mix(ground, face, leaf) + side * position.x * 22. * smoothstep(0., .4, t) * (1. - far));
    // What the terrain shader draws here: its painted colour, its two broad noises and the swathes the gusts have combed.
    vec2 tw = xz + g.x * vec2(.27, .23); float n3 = .5 * tvn(tw * .045) + .25 * tvn(tw * .09135 + 17.3) + .094, n1 = tvn(tw * 1.1);
    vec3 soil = atlasColour(xz) * ${SOIL} * (.74 + .5 * n3) * (.86 + .28 * n1);
    #ifdef COMBED
      vec2 q = vec2(dot(xz, WIND_WAY), dot(xz, vec2(-WIND_WAY.y, WIND_WAY.x)) + (tvn(xz * .19) - .5) * 7.); soil *= 1. + g.y * (tvn(q * vec2(.13, .62) + 3.) - .5) * .34;
    #endif
    // Its own green: brighter and a little warmer than the earth, every sixth tuft gone to straw.
    float plain = max(far, .8 * (1. - uGrassReach.z)), dry = smoothstep(.72, 1., blade.z + (n1 - .5) * .5) * (1. - .7 * far);
    vec3 tip = soil * mix(vec3(1.62, 1.55, 1.12), vec3(1.14, 1.12, 1.02), plain) * (1. + (blade.y - .5) * .3); tip = mix(tip, vec3(dot(soil, vec3(.36, .56, .08))) * vec3(2.05, 1.72, .84), dry * .5);
    tip *= 1. - .34 * pressed; // laid flat it lies in its neighbours' shade: what makes a trail show from above
    vec3 wet = vec3(1. - .36 * state.r * (1. - snow)); soil *= wet; tip *= wet;
    soil = mix(soil, vec3(.05, .045, .04), burnt * .92); tip = mix(tip, vec3(.075, .062, .05), burnt * .92); soil = mix(soil, vec3(.87, .9, .94), snow); tip = mix(tip, vec3(.8, .84, .88), snow * .6);
    vRoot = soil; vLit = tip; vShade = shadeDepth(g.y, away) * (1. - snow);
  }`;

export function createGrass(ctx, atlas, wind) {
  const tier = ctx.quality?.name ?? 'high', rings = RINGS[tier] ?? RINGS.high, group = new THREE.Group(); group.name = 'Grass';
  const eye = { value: new THREE.Vector3() }, blow = { value: new THREE.Vector2(.5, .2) }, last = rings.at(-1).to;
  growthUniforms.uGrassReach.value.set(last[0] * .25, last[1] * .85, COVER[tier] ?? 1);
  const { uSurfaceMap, uSurfaceRect, uSurfaceAmbient } = surfaceUniforms;
  const material = (ring) => {
    const m = new THREE.MeshStandardMaterial({ name: 'grass', side: THREE.DoubleSide, roughness: .72, metalness: 0 }); m.envMapIntensity = .7;
    if (tier !== 'low') m.defines.COMBED = '';
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, atlas.uniforms, bendUniforms, growthUniforms, { uSurfaceMap, uSurfaceRect, uSurfaceAmbient, uEye: eye, uBlow: blow, uTravel: wind.travel ??= { value: new THREE.Vector2() }, uTime: wind.time, uRing: { value: new THREE.Vector4(...ring.from, ...ring.to) } });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nconst vec2 WIND_WAY = vec2(${PREVAILING.join(', ')});${GROW}`)
        .replace('#include <beginnormal_vertex>', 'growBlade(); vec3 objectNormal = bladeUp;')
        .replace('#include <begin_vertex>', 'vec3 transformed = bladeAt - instanceMatrix[3].xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRoot, vLit; varying float vTip, vShade;${SHADE_GLSL}`)
        // From the earth to the tip, and the shade it stands in at the foot: both read off the height alone.
        .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vRoot, vLit, smoothstep(.15, .85, vTip)) * mix(mix(vec3(1.), ROOT_SHADE, vShade), vec3(1.), smoothstep(0., .55, vTip));')
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = .25; material.specularColor *= .7 * vTip;')
        .replace('#include <lights_fragment_end>', `
          ${fieldGlow('vTip')}
          #include <lights_fragment_end>`);
    };
    m.customProgramCacheKey = () => 'grass-2'; return m;
  };
  const layers = rings.map((ring, i) => {
    const count = Math.ceil((ring.to[1] * 2 / ring.edge + 2) ** 2 * .62), mesh = new THREE.InstancedMesh(block(ring, 91 + i), material(ring), count); mesh.name = `Grass ${i}`; mesh.frustumCulled = false; mesh.receiveShadow = Boolean(ctx.quality?.shadows); mesh.castShadow = false; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); return { ring, mesh, capacity: count };
  });
  ctx.scene?.add(group);
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(), at = new THREE.Matrix4();
  return {
    group,
    update(camera, gust, reduced) {
      if (!camera) return; eye.value.copy(camera.position);
      if (gust) blow.value.set(gust.x ?? 0, gust.z ?? 0).multiplyScalar(reduced ? .03 : .085);
      camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { ring, mesh, capacity } of layers) {
        const E = ring.edge, R = ring.to[1], x0 = Math.floor((eye.value.x - R) / E), x1 = Math.floor((eye.value.x + R) / E), z0 = Math.floor((eye.value.z - R) / E), z1 = Math.floor((eye.value.z + R) / E); let n = 0;
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1 && n < capacity; i++) {
          const cx = (i + .5) * E, cz = (j + .5) * E, y = atlas.heightAt(cx, cz), d = Math.hypot(cx - eye.value.x, eye.value.y - y, cz - eye.value.z), half = E * .72; if (d - half > R || d + half < ring.from[0]) continue;
          if (y < -1) { if (atlas.heightAt(cx - E / 2, cz) < 0 && atlas.heightAt(cx + E / 2, cz) < 0 && atlas.heightAt(cx, cz - E / 2) < 0 && atlas.heightAt(cx, cz + E / 2) < 0) continue; }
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
