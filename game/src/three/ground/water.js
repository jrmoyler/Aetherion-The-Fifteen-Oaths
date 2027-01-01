// Open water: the sea and the marsh pool.
//
// The colour of water is mostly not its own. Looking down you see the bed, dimmed by the depth the ground atlas
// reports; looking along it you see the far shore and the sky, drawn a second time from under the surface on the high
// tiers. The surface itself is slopes only: the simulation's two swells plus a baked sea of short waves, whose lost
// detail comes back as roughness so the sun's path stays wide and calm at the horizon instead of crawling.
import * as THREE from 'three';
import { reflectionRefresh } from '../reflectionRefresh.js';
import { MARSH_RADIUS } from '@shared/terrain.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { fbm, cells } from '../flora/bark.js';
import { rng } from '../flora/leaf-atlas.js';
import { ATLAS_GLSL } from './ground-atlas.js';
import { AIR_PARS, AIR_UNIFORMS } from '../aerial.js';

const marsh = new THREE.Vector2(...OATH_BY_ID['oath-08'].center);
/** The swells of shared/environment.js waveHeightAt, so what floats rides what is seen. */
export const SWELL_GLSL = /* glsl */`
vec3 swellAt(vec2 p, float t) { // height, d/dx, d/dz
  vec2 a = vec2(dot(p, vec2(.41, .18)) - 2.1 * t, dot(p, vec2(.23, -.76)) - 2.79 * t), s = sin(a) * vec2(.085, .045), c = cos(a) * vec2(.085, .045);
  return vec3(s.x + s.y, c.x * .41 + c.y * .23, c.x * .18 - c.y * .76);
}`;

let baked = null;
/** rg: slope of a tileable patch of wind waves, b: mean square of that slope (survives mipmapping), a: lace of foam. */
function waveTexture(N = 256) {
  if (baked) return baked;
  const r = rng(77), waves = [], sx = new Float32Array(N * N), sy = new Float32Array(N * N), data = new Uint8Array(N * N * 4);
  for (let i = 0; i < 54; i++) { const k = 2 * Math.pow(13, i / 53), a = .5 + (r() + r() + r() - 1.5) * 1.5; waves.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * 6.283, .6 + r() * .8]); }
  const table = Float32Array.from({ length: N }, (_, i) => Math.sin(i / N * 2 * Math.PI)); let power = 0;
  for (const [kx, ky, phase, amp] of waves) {
    const m = Math.hypot(kx, ky) || 1, ax = amp * kx / m, ay = amp * ky / m, p = Math.round(phase / 6.283 * N);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const s = table[((kx * x + ky * y + p) % N + N) % N]; sx[i] += ax * s; sy[i] += ay * s; }
  }
  for (let i = 0; i < N * N; i++) power += (sx[i] ** 2 + sy[i] ** 2) / (N * N);
  const unit = 1 / Math.sqrt(power); // unit rms slope, stored over -3..3
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const a = sx[i] * unit, b = sy[i] * unit, u = x / N, v = y / N, w = (fbm(u, v, 5, 5, 31, 3) - .5) * .16, [e] = cells(u + w, v - w, 7, 7, 32), [f] = cells(u - w, v + w, 19, 19, 33);
    data[i * 4] = 127.5 + a * 42.5; data[i * 4 + 1] = 127.5 + b * 42.5; data[i * 4 + 2] = Math.min(255, (a * a + b * b) * 28); data[i * 4 + 3] = 255 * Math.max((1 - THREE.MathUtils.smoothstep(e, .02, .3)), .75 * (1 - THREE.MathUtils.smoothstep(f, .02, .34)));
  }
  const t = baked = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** One-metre cells around the viewer, then ever longer ones to the horizon. */
export function waterGrid(low, extent) {
  const line = [0]; const even = low ? 10 : 26; for (let i = 1; i <= even; i++) line.push(i);
  for (let step = 1; line.at(-1) < extent;) line.push(Math.min(extent, line.at(-1) + (step *= 1.45)));
  const axis = [...line.slice(1).reverse().map((v) => -v), ...line], n = axis.length, position = new Float32Array(n * n * 3), index = [];
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 3) { position[o] = axis[i]; position[o + 2] = axis[j]; }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(index); g.computeBoundingSphere(); return g;
}

const VERTEX = /* glsl */`
uniform float uTime, uSwell; varying vec3 vWorld; ${SWELL_GLSL}
void main() { vec4 w = modelMatrix * vec4(position, 1.); w.y += swellAt(w.xz, uTime).x * uSwell * (1. - smoothstep(14., 24., length(position.xz))); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAGMENT = /* glsl */`
${AIR_PARS}
uniform float uTime, uSwell, uLevel, uChop, uSurf, uFogDensity, uGroundFarSpan, uReach; uniform bool uPool; uniform vec2 uMarsh; uniform vec3 uSun, uSunColour, uZenith, uHorizon, uFog, uDeep, uAbsorb;
uniform sampler2D uWaves; uniform highp sampler2D uGroundFar; varying vec3 vWorld;
#ifdef MIRROR
uniform sampler2D uMirror; uniform mat4 uMirrorMatrix;
#endif
${ATLAS_GLSL} ${SWELL_GLSL}
float farGround(vec2 xz) {
  vec2 p = (xz / uGroundFarSpan + .5) * float(textureSize(uGroundFar, 0).x - 1), f = fract(p); ivec2 i = ivec2(floor(p)), top = textureSize(uGroundFar, 0) - 1;
  if (any(lessThan(i, ivec2(0))) || any(greaterThanEqual(i, top))) return -60.;
  return mix(mix(texelFetch(uGroundFar, i, 0).r, texelFetch(uGroundFar, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uGroundFar, i + ivec2(0, 1), 0).r, texelFetch(uGroundFar, i + 1, 0).r, f.x), f.y);
}
vec3 skyward(vec3 r) { return mix(uHorizon, uZenith, pow(clamp(r.y, 0., 1.), .5)); }
vec3 mirrored(vec2 slope, vec3 V) {
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y)), r = reflect(-V, n); r.y = max(abs(r.y), .012);
  #ifdef MIRROR
    // The point of still water that would show the same direction.
    vec3 q = cameraPosition + vec3(r.x, -r.y, r.z) * ((cameraPosition.y - uLevel) / r.y); q = mix(vec3(vWorld.x, uLevel, vWorld.z), q, .8);
    vec4 p = uMirrorMatrix * vec4(q, 1.); vec2 uv = p.xy / p.w; vec3 c = texture2D(uMirror, clamp(uv, .002, .998)).rgb;
    // Past the picture's rim its last pixel is still the best guess: under a cliff that is cliff, not open sky.
    vec2 e = smoothstep(vec2(.55), vec2(1.1), abs(uv - .5)); return min(mix(c, skyward(r), max(e.x, e.y) * step(0., p.w)), vec3(6.));
  #else
    return skyward(r);
  #endif
}
void main() {
  if ((distance(vWorld.xz, uMarsh) < ${MARSH_RADIUS.toFixed(1)}) != uPool) discard;
  vec3 toEye = cameraPosition - vWorld; float away = length(toEye); vec3 V = toEye / away; vec2 xz = vWorld.xz;
  float bed = mix(atlasGround(xz).x, farGround(xz), smoothstep(uReach * .7, uReach, distance(xz, cameraPosition.xz))), depth = max(0., vWorld.y - bed);
  if (!gl_FrontFacing) { // from below: a bright window straight up, the dark of the water around it
    vec4 w = texture2D(uWaves, xz / 7. + uTime * .02); float up = abs(V.y) + (w.x - .5) * .12;
    gl_FragColor = vec4(mix(uDeep * (uSunColour + uZenith), uZenith * 1.3 + uSunColour * .06, smoothstep(.6, .74, up)), .9); return;
  }
  // --- slopes: two swells, then three scales of wind waves crossing each other
  vec4 a = texture2D(uWaves, xz / 23. - uTime * vec2(.021, .012)), b = texture2D(uWaves, mat2(.8, .6, -.6, .8) * xz / 7.3 - uTime * vec2(.052, -.018)), c = texture2D(uWaves, mat2(.28, -.96, .96, .28) * xz / 2.7 + uTime * vec2(.03, .1));
  // Waves need room to grow: with land close on several sides the wind passes over and the water lies quiet.
  vec4 banks = smoothstep(-4., 3., vec4(farGround(xz + vec2(75., 20.)), farGround(xz + vec2(-20., 75.)), farGround(xz - vec2(75., 20.)), farGround(xz - vec2(-20., 75.)))); float lee = uPool ? 1. : mix(1., .3, smoothstep(.8, 2.6, dot(banks, vec4(1.))));
  float gust = .72 + .56 * smoothstep(.3, .7, texture2D(uWaves, xz / 310. + uTime * .0016).x), chop = uChop * gust * mix(.4, 1., smoothstep(.05, 1.6, depth)) * lee;
  vec3 amp = vec3(1., .72, .5) * chop; vec2 sa = (a.xy - .5) * 6., sb = mat2(.8, -.6, .6, .8) * ((b.xy - .5) * 6.), sc = mat2(.28, .96, -.96, .28) * ((c.xy - .5) * 6.);
  vec2 slope = swellAt(xz, uTime).yz * uSwell * lee * smoothstep(0., 1.2, depth) + sa * amp.x + sb * amp.y + sc * amp.z;
  float lost = dot(max(vec3(a.z, b.z, c.z) * 9.1 - vec3(dot(sa, sa), dot(sb, sb), dot(sc, sc)), 0.), amp * amp), rough = sqrt(lost * .5 + .00012);
  // --- surf: lines of broken water that roll in as the bed rises
  float open = uPool ? 0. : uSurf, wander = a.a * 1.3 + b.x * 1.6, roll = depth * 5.2 + uTime * .85 + wander, crest = pow(.5 + .5 * sin(roll), 5.) * smoothstep(1.5, .25, depth) * uSurf;
  float lace = max(texture2D(uWaves, xz / 3.1 + slope * .05).a, .8 * texture2D(uWaves, xz.yx / 1.27 - uTime * .01).a), edge = smoothstep(.17, .02, depth);
  float foam = open * smoothstep(.12, .62, crest * (.35 + .95 * lace) + edge * (.25 + .7 * lace) - .22) * smoothstep(0., .03, depth);
  foam = max(foam, open * smoothstep(.62, .95, lace * gust * length(slope) * 3.) * .5 * smoothstep(260., 40., away)); slope *= 1. - .6 * foam;
  vec3 N = normalize(vec3(-slope.x, 1., -slope.y)); float facing = clamp(dot(V, N), .02, 1.);
  // --- mirror: a rough surface seen at a slant never reaches the full Fresnel, and smears what it shows up and down
  float F = .02 + .98 * pow(1. - facing, 5. * exp(-2.69 * rough)) / (1. + 22.7 * pow(rough, 1.5)); vec2 along = normalize(V.xz + 1e-5);
  float smear = max(rough * 1.1, .012); vec3 sky = mirrored(slope, V) * .4 + mirrored(slope + along * smear, V) * .3 + mirrored(slope - along * smear, V) * .3;
  #ifndef MIRROR
    sky *= mix(.42, 1., smoothstep(.3, 1., lee)); // no mirror to see them in: high banks still shade the water between them
  #endif
  vec3 H = normalize(V + uSun); float nh = clamp(dot(N, H), .001, 1.), s2 = rough * rough * .5 + .0011, tan2 = (1. - nh * nh) / (nh * nh);
  vec3 glitter = uSunColour * min(exp(-tan2 / (2. * s2)) / (12.566 * s2 * nh * nh * nh * nh) * (.02 + .98 * pow(1. - clamp(dot(V, H), 0., 1.), 5.)) * smoothstep(0., .08, uSun.y) / max(.25, facing), 9.);
  #ifdef MIRROR
    // The sun only glitters where the water can see the sky: a mirror full of dark cliff hides it.
    const vec3 LUM = vec3(.3, .59, .11); glitter *= smoothstep(.3, .75, dot(sky, LUM) / max(1e-4, dot(skyward(reflect(-V, N)), LUM)));
  #endif
  // --- body: what light the water itself sends back, and how much of the bed still shows
  float path = depth / max(.62, sqrt(1. - (1. - V.y * V.y) * .566)), through = exp(-path * uAbsorb.y * 1.7); vec3 light = uSunColour * max(0., uSun.y) + uZenith * 1.2;
  vec3 body = uDeep * light * (1. - through) * (1. + .5 * clamp(slope.x * uSun.x + slope.y * uSun.z, -.4, .6));
  float clear = through * (1. - F) * (1. - foam); vec3 colour = mix(body * (1. - F) + sky * F + glitter, (uSunColour * (.35 + .5 * max(0., uSun.y)) + uZenith) * .62, foam);
  float air = uFogDensity * away * airShare(cameraPosition.y, vWorld.y), mist = 1. - exp(-air * air); colour = mix(colour, airTone(-V, mist, uFog) * (1. - clear), mist);
  gl_FragColor = vec4(colour, 1. - clear);
}`;

/** Sees the scene from under the surface. Reuse the last capture and projection between refreshes. */
function createMirror(ctx, scale) {
  const renderer = ctx.renderer;
  const target = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 0 }), camera = new THREE.PerspectiveCamera(), matrix = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2(), flip = new THREE.Matrix4();
  const refresh = reflectionRefresh(target);
  const off = ctx.bus?.on?.('render:lost', () => target.dispose());
  return {
    target, matrix,
    render(scene, eye, level, hiddenObjects, time) {
      if (ctx.postprocessing?.field) size.copy(ctx.postprocessing.field);
      else renderer.getDrawingBufferSize(size);
      const ratio = Math.min(scale, 1280 / Math.max(size.x, size.y));
      const w = Math.max(64, Math.round(size.x * ratio)), h = Math.max(64, Math.round(size.y * ratio));
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      if (!refresh(eye, time, ctx.postprocessing?.strained)) return;
      const hide = hiddenObjects();
      // Reflect the eye in y = level. The image is turned over once more in clip space so triangles keep their winding.
      flip.makeScale(1, -1, 1).setPosition(0, 2 * level, 0); camera.matrixAutoUpdate = false; camera.matrixWorldAutoUpdate = false;
      camera.matrixWorld.copy(flip).multiply(eye.matrixWorld).multiply(flip.identity().makeScale(1, -1, 1)); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); camera.position.setFromMatrixPosition(camera.matrixWorld); camera.far = eye.far; camera.near = eye.near;
      camera.projectionMatrix.copy(eye.projectionMatrix); camera.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
      matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      // Oblique near plane at the surface: nothing below the water may enter (Lengyel).
      plane.normal.set(0, 1, 0); plane.constant = -level + .04; plane.applyMatrix4(camera.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = camera.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const denominator = clip.dot(q);
      if (Math.abs(denominator) < 1e-6) return;
      clip.multiplyScalar(2 / denominator); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      const seen = hide.map((o) => o.visible), before = renderer.getRenderTarget(), shadow = renderer.shadowMap.autoUpdate, clear = renderer.autoClear; hide.forEach((o) => { o.visible = false; });
      try {
        renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
        renderer.setRenderTarget(target); renderer.state.buffers.depth.setMask(true);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = shadow; renderer.autoClear = clear;
        hide.forEach((o, i) => { o.visible = seen[i]; });
      }
    },
    dispose() { off?.(); target.dispose(); },
  };
}

/** One body of water. `shared` holds the uniforms both bodies use. */
export function createWaterBody(ctx, { pool, level, atlas, shared, hide }) {
  const quality = ctx.quality?.name ?? 'high', low = quality === 'low', plain = typeof document === 'undefined' || !atlas, reflective = !plain && ctx.postprocessing?.enabled !== false && (ctx.quality?.water ?? 'reflective') === 'reflective';
  const geometry = waterGrid(low, pool ? MARSH_RADIUS * 2 : 6000), mirror = reflective ? createMirror(ctx, quality === 'ultra' ? .75 : .5) : null;
  // Without a canvas (tests, server) the same sheet in a stock material.
  const material = plain ? new THREE.MeshStandardMaterial({ roughness: .06, transparent: true, opacity: .8 }) : new THREE.ShaderMaterial({
    name: pool ? 'marsh water' : 'sea water', vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    defines: reflective ? { MIRROR: 1 } : {}, uniforms: { ...AIR_UNIFORMS, ...shared, ...atlas.uniforms, uWaves: { value: waveTexture() }, uPool: { value: pool }, uMarsh: { value: marsh }, uLevel: { value: level }, uSwell: { value: pool ? .18 : 1 }, uSurf: { value: 1 }, uChop: { value: pool ? .022 : .085 },
      uDeep: { value: new THREE.Color() }, uAbsorb: { value: pool ? new THREE.Vector3(.5, .62, 1.1) : new THREE.Vector3(.42, .1, .07) }, uReach: { value: quality === 'low' || quality === 'medium' ? 300 : 440 }, uMirror: { value: mirror?.target.texture ?? null }, uMirrorMatrix: { value: mirror?.matrix ?? new THREE.Matrix4() } },
  });
  const mesh = new THREE.Mesh(geometry, material); mesh.name = pool ? 'Marsh pool' : 'Sea'; mesh.position.y = level; mesh.renderOrder = 1; mesh.frustumCulled = false;
  if (mirror) mesh.onBeforeRender = (renderer, scene, camera) => {
    // A mid-session HDR failure must not immediately allocate a half-float
    // attachment again when the next frame reaches the ocean.
    if (ctx.postprocessing?.enabled === false) {
      delete material.defines.MIRROR;
      material.uniforms.uMirror.value = null;
      material.needsUpdate = true;
      mirror.target.dispose();
      mesh.onBeforeRender = THREE.Mesh.prototype.onBeforeRender;
      return;
    }
    if (!scene.overrideMaterial && camera === ctx.camera && camera.position.y > level)
      mirror.render(scene, camera, level, hide, shared.uTime.value);
  };
  return {
    mesh, material, mirror,
    /** Snap to whole metres: the grid moves under the waves without dragging them. */
    place(x, z) { mesh.position.x = Math.round(x); mesh.position.z = Math.round(z); },
    dispose() { geometry.dispose(); material.dispose(); mirror?.dispose(); },
  };
}
