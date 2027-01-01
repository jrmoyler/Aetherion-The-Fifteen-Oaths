// Dust in the beams. Specks drift through the air round the camera and are only seen where the sun reaches them: each
// asks the key light's own near shadow map, the one that shades the ground and the shafts. Out in the open nobody sees
// dust, so a speck shows by how much shade stands round its light. Medium has no light shafts; there the specks alone
// say that the light comes down in beams. Low has no shadow map and draws none.
import { BasicShadowMap, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Sphere, Vector2, Vector3, VSMShadowMap } from 'three';

const COUNT = { medium: 460, high: 900, ultra: 1200 }, BOX = [25, 9, 25];
/** How dusty each realm's air is, and what floats in it (a tint on the sunlight). */
export const DUST = Object.freeze({
  forest: [1, '#ffeec2'], marsh: [.9, '#f2f5b8'], industrial: [1, '#ffd9ae'], canyon: [.85, '#ffe0bd'], badlands: [.85, '#ffdcc0'], plateau: [.8, '#ffe6b8'], volcanic: [.8, '#ffc9a0'],
  crimson: [.75, '#ffd2c4'], terraces: [.75, '#ffe6da'], meadow: [.75, '#fff2cc'], coast: [.5, '#ffeed8'], cliffs: [.5, '#fff4de'], highland: [.5, '#f6eaff'], alpine: [.45, '#f4f6ff'], glacial: [.6, '#eef7ff'],
});
const WHITE = new Color(1, 1, 1);
/** Rain washes the air clean, and there is nothing to light without a sun. */
export const dustShown = (biome, daylight, wet) => (DUST[biome]?.[0] ?? .7) * Math.max(0, Math.min(1, daylight * 1.6 - .3)) * Math.max(0, 1 - wet * 1.6);

const VERTEX = /* glsl */`
  precision highp sampler2DShadow;
  attribute vec3 seed;
  uniform mat4 uSunMatrix; uniform vec3 uEye, uToSun; uniform vec2 uWind; uniform float uTime, uTall;
  #ifdef COMPARE
    uniform sampler2DShadow uShade; float lit(vec3 p) { return texture(uShade, p); }
  #else
    uniform highp sampler2D uShade; float lit(vec3 p) { return step(p.z, textureLod(uShade, p.xy, 0.).r); }
  #endif
  varying float vShow, vWide, vAhead;
  float sunAt(vec3 w) { vec4 p = uSunMatrix * vec4(w, 1.); vec3 q = p.xyz / p.w; vec2 d = abs(q.xy - .5); return max(d.x, d.y) > .49 || q.z > 1. ? 1. : lit(q); }
  void main() {
    const vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')});
    float t = uTime, a = seed.x * 6.28;
    vec3 drift = vec3(uWind.x * .16 * t + sin(t * .23 + a * 3.) * .5, sin(t * .17 + a) * .35 - t * .018 * (.4 + seed.y), uWind.y * .16 * t + cos(t * .19 + a * 5.) * .5);
    // They belong to the world, not to the camera: the box moves over an endless field of them.
    // One that would hang in the shade looks for a place in the light instead, so that beams in a dark wood are full of
    // them and no more are needed for it; the box stands on the ground rather than half below it.
    vec3 mid = uEye + vec3(0., 2.4, 0.), w; float here = 0.;
    for (int i = 0; i < 6; i ++) { w = mid + mod(position + drift + float(i) * vec3(7.1, 3.3, 11.7) - mid, box) - box * .5; here = sunAt(w); if (here > .6) break; }
    vec4 eye = viewMatrix * vec4(w, 1.); float away = -eye.z;
    float round = (sunAt(w + vec3(1.7, .6, 0.)) + sunAt(w + vec3(-1.2, .9, 1.3)) + sunAt(w + vec3(-.3, 1.8, -1.9)) + sunAt(w + vec3(2.6, -.4, 2.2))) * .25;
    // Dust throws light forward: it gleams between the eye and the sun, and is hardly there the other way.
    float toward = .5 + .5 * dot(normalize(w - uEye), uToSun), ahead = toward * toward * toward * toward, glint = .7 + .3 * sin(t * (.5 + seed.z * 1.1) + a * 7.);
    vShow = here * mix(.12 + .88 * smoothstep(.02, .4, 1. - round), 1., ahead * .6) * (.22 + .78 * ahead) * glint * smoothstep(.7, 1.8, away) * smoothstep(box.x * .5, box.x * .34, length(w - uEye)); vAhead = ahead;
    gl_Position = projectionMatrix * eye; gl_PointSize = clamp(uTall * (.016 + .018 * seed.y * seed.y) * (1. + .5 * ahead) / max(away, .5), 2.2, uTall * .011); vWide = gl_PointSize;
    if (vShow < .01) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const FRAGMENT = /* glsl */`
  uniform vec3 uTint; uniform float uShow; varying float vShow, vWide, vAhead;
  void main() { float d = length(gl_PointCoord - .5), a = vShow * uShow * clamp((.5 - d) * vWide * .7 + .4, 0., 1.); if (a < .01) discard; gl_FragColor = vec4(min(uTint * (1. + 1.1 * vAhead), vec3(1.8)), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createAirMotes(ctx) {
  const count = COUNT[ctx.quality?.name]; if (!count || ctx.quality.shadows === false) return null;
  let s = 90173; const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const at = new Float32Array(count * 3), seed = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) { at[i] = rnd() * BOX[i % 3]; seed[i] = rnd(); }
  const geometry = new BufferGeometry(); geometry.setAttribute('position', new BufferAttribute(at, 3)); geometry.setAttribute('seed', new BufferAttribute(seed, 3)); geometry.boundingSphere = new Sphere(new Vector3(), 1e5);
  const uniforms = { uShade: { value: null }, uSunMatrix: { value: null }, uEye: { value: new Vector3() }, uToSun: { value: new Vector3(0, 1, 0) }, uWind: { value: new Vector2() }, uTime: { value: 0 }, uTall: { value: 720 }, uTint: { value: new Color() }, uShow: { value: 0 } };
  // Said at once which kind of shadow map it will read, so that the program linked behind the loading screen is the one used.
  let kind = ctx.renderer?.shadowMap?.type !== BasicShadowMap && ctx.renderer?.shadowMap?.type !== VSMShadowMap;
  const material = new ShaderMaterial({ name: 'dust in the beams', defines: kind ? { COMPARE: '' } : {}, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
  const points = new Points(geometry, material); points.name = 'Dust in the beams'; points.frustumCulled = false; points.visible = false; points.renderOrder = 2; ctx.scene.add(points);
  const tint = new Color('#fff'), goal = new Color(); let known = '';
  return {
    points,
    update(dt, { biome, daylight, wet, wind, direction }) {
      const sun = ctx.render.sun, map = sun?.shadow?.map?.depthTexture, show = dustShown(biome, daylight, wet);
      points.visible = !!map && show > .02 && !(ctx.camera.position.y > 400); if (!points.visible) return;
      const compare = map.compareFunction != null;
      if (compare !== kind) { kind = compare; material.defines = compare ? { COMPARE: '' } : {}; material.needsUpdate = true; }
      if (biome !== known) { known = biome; goal.set(DUST[biome]?.[1] ?? '#fff2d8'); }
      tint.lerp(goal, 1 - Math.exp(-dt / 2));
      uniforms.uShade.value = map; uniforms.uSunMatrix.value = sun.shadow.matrix; // itself, not a copy: the map may be drawn anew before the dust is
      uniforms.uToSun.value.copy(direction).normalize(); uniforms.uEye.value.copy(ctx.camera.position);
      uniforms.uWind.value.set(wind?.x ?? 0, wind?.z ?? 0).multiplyScalar(.25); uniforms.uTime.value += ctx.actors?.orbit?.reducedMotion ? dt * .25 : dt; uniforms.uTall.value = ctx.postprocessing?.field?.y ?? 720;
      // As bright as sunlit dust, and no brighter: well under the bloom threshold.
      uniforms.uTint.value.copy(sun.color).lerp(WHITE, .5).multiply(tint).multiplyScalar(1.5); uniforms.uShow.value = Math.min(.95, show * 1.1);
    },
    dispose() { points.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}
