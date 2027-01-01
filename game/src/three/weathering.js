// Nothing that stands outdoors is clean. One thin layer over every made surface: soil splashed up from the ground it
// stands on, rust or verdigris that starts in the damp and runs down, edges rubbed bright, a few scratches, and what the
// realm's air leaves behind (moss, snow, soot, salt, dust). It is worked out from where a pixel lies in the world, so
// nothing tiles and no picture is fetched; the height above the ground comes from the ground atlas the grass already uses.
import { DataTexture, FloatType, RGFormat, Vector4 } from 'three';
import { regionAt } from '../../../shared/oaths.js';
import { ATLAS } from './ground/ground-atlas.js';

/** What a realm's air and soil do to things: damp (rust, verdigris, moss), frost, soot and salt, 0..1; the colour of its
 * soil and how much of it blows about as dust; and, for what polished things reflect, how high the land stands at the
 * horizon and the colour of what grows there. */
const C = (damp, frost, soot, salt, soil, dust, ridge, growth) => Object.freeze({ damp, frost, soot, salt, soil: [(soil >> 16 & 255) / 255, (soil >> 8 & 255) / 255, (soil & 255) / 255].map((v) => v ** 2.2), dust, ridge, growth: [(growth >> 16 & 255) / 255, (growth >> 8 & 255) / 255, (growth & 255) / 255].map((v) => v ** 2.2) });
export const CLIMATE = Object.freeze({
  volcanic: C(.18, 0, .8, 0, 0x3a332e, .35, .16, 0x3a3431), glacial: C(.22, .85, 0, .05, 0x8c949a, 0, .15, 0xa9b6c0), alpine: C(.34, .38, 0, 0, 0x6c6455, .08, .24, 0x59645a),
  coast: C(.55, 0, 0, .8, 0x9a8a68, .12, .05, 0x66734c), canyon: C(.1, 0, 0, 0, 0xa06a44, .6, .22, 0x9a6844), cliffs: C(.45, 0, 0, .3, 0x6a5b40, .06, .12, 0x56673f),
  forest: C(.68, 0, 0, 0, 0x4a3a28, 0, .2, 0x2f4526), marsh: C(.95, 0, 0, 0, 0x3a3222, 0, .1, 0x3d4a2c), meadow: C(.4, 0, 0, 0, 0x6b563a, .06, .09, 0x4f6636),
  highland: C(.3, .5, 0, 0, 0x6a6254, .08, .16, 0x3c4b40), badlands: C(.08, 0, 0, 0, 0xb09468, .7, .05, 0xa58c62), crimson: C(.4, 0, .06, 0, 0x6a3a32, .12, .11, 0x6e3836),
  terraces: C(.5, 0, 0, 0, 0x75603f, .1, .13, 0x56653a), plateau: C(.18, 0, 0, 0, 0x96774a, .5, .06, 0x7d7746), industrial: C(.5, 0, .9, 0, 0x47423c, .2, .08, 0x4a4843),
});
export const climateOf = (biome) => CLIMATE[biome] ?? CLIMATE.meadow;

const bare = new DataTexture(new Float32Array([-60, 0]), 1, 1, RGFormat, FloatType); bare.needsUpdate = true;
/** One set for every weathered material. Safe to bind before the world exists: no ground, a temperate realm. */
export const weatherUniforms = { uWeatherGround: { value: bare }, uWeatherAir: { value: new Vector4(.4, 0, 0, 0) }, uWeatherSoil: { value: new Vector4(...CLIMATE.meadow.soil, .06) } };
/** What lies round the horizon here, for the reflections (sky-environment.js). */
export const horizon = { ridge: CLIMATE.meadow.ridge, growth: [...CLIMATE.meadow.growth] };
let tier = 2;

const ease = (from, to, k) => from + (to - from) * k;
/** Move the shared air towards a realm's. `k` 1 arrives at once. */
export function breathe(biome, k = 1) {
  const c = climateOf(biome), a = weatherUniforms.uWeatherAir.value, s = weatherUniforms.uWeatherSoil.value;
  a.set(ease(a.x, c.damp, k), ease(a.y, c.frost, k), ease(a.z, c.soot, k), ease(a.w, c.salt, k));
  s.set(ease(s.x, c.soil[0], k), ease(s.y, c.soil[1], k), ease(s.z, c.soil[2], k), ease(s.w, c.dust, k));
  horizon.ridge = ease(horizon.ridge, c.ridge, k); for (let i = 0; i < 3; i++) horizon.growth[i] = ease(horizon.growth[i], c.growth[i], k);
}
/** Started by the world before it makes its first material; `update(dt, x, z)` keeps the air that of the player's realm. */
export function initWeathering(quality, atlas = null) {
  tier = quality?.name === 'low' ? 0 : quality?.name === 'medium' ? 1 : 2; let here = null, px = 0, pz = 0;
  weatherUniforms.uWeatherGround.value = atlas?.uniforms.uGroundHeight.value ?? bare;
  return { update(dt, x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const jump = here === null || Math.hypot(x - px, z - pz) > 200; px = x; pz = z; here = regionAt(x, z).biome;
    breathe(here, jump ? 1 : 1 - Math.exp(-Math.min(dt, .2) * .6));
  } };
}

const VERTEX = /* glsl */`
  { vec4 weAt = vec4(transformed, 1.); mat3 weTurn = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      weAt = instanceMatrix * weAt; weTurn = weTurn * mat3(instanceMatrix);
    #endif
    weAt = modelMatrix * weAt; vWeatherN = weTurn * objectNormal;
    ivec2 weSize = textureSize(uWeatherGround, 0);
    float weGround = weSize.x > 1 ? texelFetch(uWeatherGround, ivec2(floor(weAt.xz / ${ATLAS.texel.toFixed(4)} + .5)) & (weSize - 1), 0).r : -60.;
    vWeather = vec4(weAt.xyz, weGround < -59. ? 99. : weAt.y - weGround); }`;
// What is carried, worn or ridden has no ground of its own: its marks are fixed to the thing itself, and finer.
const FINER = 6, HELD = `
  vWeatherN = mat3(modelMatrix) * objectNormal; vWeather = vec4(position * ${FINER}., 99.);`;
const PARS = /* glsl */`
varying vec4 vWeather; varying vec3 vWeatherN; uniform vec4 uWeatherAir, uWeatherSoil;
float weHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float weNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(weHash(i), weHash(i + vec3(1, 0, 0)), f.x), mix(weHash(i + vec3(0, 1, 0)), weHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(weHash(i + vec3(0, 0, 1)), weHash(i + vec3(1, 0, 1)), f.x), mix(weHash(i + vec3(0, 1, 1)), weHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
// After metalness is known and before the light: colour, polish and metal all change together where something has settled.
const LAYER = (tier, amount, metal, unit) => /* glsl */`
{ float weFar = (1. - smoothstep(110., 240., length(vViewPosition))) * ${amount.toFixed(2)};
  if (weFar > .01) {
    vec3 wp = vWeather.xyz, wn = normalize(vWeatherN) * (gl_FrontFacing ? 1. : -1.); float up = max(0., wn.y), wall = 1. - abs(wn.y), high = vWeather.w;
    float we = weNoise(wp * 1.6), fine = ${tier ? 'weNoise(wp * 7.3 + 11.)' : 'we'}, patchy = we * .6 + fine * .4;
    // What lies flat at ankle height is walked clean, and its inlay has to be read.
    float trodden = smoothstep(.85, .95, up) * (1. - smoothstep(.5, 1., high)), keep = weFar * (1. - .85 * trodden), steel = smoothstep(.35, .7, metalnessFactor);
    float run = ${tier ? 'smoothstep(.56, .84, weNoise(vec3((wp.x + wp.z) * 5.2, wp.y * .45, (wp.x - wp.z) * 5.2))) * wall' : 'smoothstep(.5, .8, we) * wall * .6'};
    ${tier ? `// Rubbed edges: where the surface turns within a few centimetres.
    float turnAt = length(fwidth(wn)) / max(length(fwidth(wp)) / ${unit}., 1e-4), edge = smoothstep(9., 40., turnAt) * (1. - smoothstep(.01, .05, length(fwidth(wp)) / ${unit}.)) * (.35 + .9 * fine);
    diffuseColor.rgb *= 1. + edge * keep * (.2 + .25 * steel); roughnessFactor -= edge * keep * .1 * steel;` : 'const float edge = 0.;'}
    ${metal && tier > 1 ? `// A few long thin scores, seen only from close by.
    { vec3 q = vec3(wp.x + wp.y * .35, wp.y - wp.z * .3, wp.z); float px = length(fwidth(q)), cut = abs(weNoise(q * vec3(5., 62., 62.)) - .5);
      float score = (1. - smoothstep(.012, .05, cut)) * smoothstep(.58, .72, we) * (1. - smoothstep(.002, .01, px)) * steel * keep; diffuseColor.rgb *= 1. + score * .3; roughnessFactor += score * .16; }` : ''}
    ${metal ? `// Yellow metals go green, grey ones go red; both begin where water stands and run down from there.
    { float warm = smoothstep(1.25, 2.1, diffuseColor.r / max(diffuseColor.b, .004)), damp = uWeatherAir.x + .5 * uWeatherAir.w;
      float age = smoothstep(.68 - .24 * damp, .94 - .2 * damp, patchy + .2 * run + .12 * (1. - smoothstep(.1, 1.1, high)) - .35 * edge) * steel * keep * min(1., .25 + damp);
      vec3 rust = mix(vec3(.12, .042, .016), vec3(.235, .1, .038), fine), green = mix(vec3(.05, .13, .105), vec3(.16, .31, .245), fine);
      float k = age * mix(.85, .42, warm); diffuseColor.rgb = mix(diffuseColor.rgb, mix(rust, green, warm), k); metalnessFactor *= 1. - k * .8; roughnessFactor = mix(roughnessFactor + (patchy - .5) * .3 * steel * weFar, .88, k); }` : ''}
    // Rain throws the soil up the foot of everything that stands.
    float splash = smoothstep(-1.2, -.3, high) * (1. - smoothstep(.04, .28 + .75 * patchy, high)) * (1. - .5 * up), tears = run * (.13 + .2 * uWeatherAir.x);
    diffuseColor.rgb *= 1. - tears * keep * .8;
    diffuseColor.rgb = mix(diffuseColor.rgb, uWeatherSoil.rgb * (.55 + .5 * fine), splash * keep * .62);
    // Then what settles: dust and soot on ledges, salt low and in the runs, moss where it is damp and never walked on, snow on top.
    float ledge = smoothstep(.25, .9, up), settle = ledge * (.25 + .9 * patchy);
    diffuseColor.rgb = mix(diffuseColor.rgb, uWeatherSoil.rgb * 1.15, min(.5, settle * uWeatherSoil.a) * keep);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .02, .019), min(.6, uWeatherAir.z * (settle * .6 + run * .3 + .1 * we)) * keep);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .52, .49), uWeatherAir.w * smoothstep(.45, .8, fine + .3 * run) * (1. - smoothstep(.3, 3.4, high)) * .34 * keep);
    float moss = (1. - steel) * smoothstep(.42, .7, uWeatherAir.x) * (1. - uWeatherAir.y) * smoothstep(.66, .86, patchy + .24 * ledge + .12 * (1. - smoothstep(0., 1.6, high)));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .075, .022), vec3(.115, .14, .045), fine), moss * .72 * keep);
    float snow = uWeatherAir.y * smoothstep(.62, .84, up + .3 * (patchy - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .85), snow * .85 * keep);
    roughnessFactor = clamp(mix(roughnessFactor, .95, min(1., splash * .7 + settle * max(uWeatherSoil.a, uWeatherAir.z) * .6 + moss * .8 + snow * .6) * keep), .08, 1.);
    metalnessFactor *= 1. - min(1., splash * .6 + snow * .9) * keep; } }`;

/** Adds the layer to a shader that has standard chunks. For callers that build their own onBeforeCompile. */
export function patchWeather(shader, { amount = 1, metal = true, held = false } = {}) {
  if (shader.fragmentShader.includes('vWeatherN')) return;
  Object.assign(shader.uniforms, weatherUniforms);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform highp sampler2D uWeatherGround; varying vec4 vWeather; varying vec3 vWeatherN;').replace('#include <worldpos_vertex>', `#include <worldpos_vertex>${held ? HELD : VERTEX}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`); // after all that the material itself does to its colour and metal
  const at = ['#include <normal_fragment_begin>', '#include <normal_fragment_maps>', '#include <emissivemap_fragment>'].find((chunk) => shader.fragmentShader.includes(chunk));
  shader.fragmentShader = shader.fragmentShader.replace(at, `${LAYER(tier, amount, metal, held ? FINER : 1)}\n${at}`);
  // three.js gives every material the scene's one reflection strength, which is set low for stone and leaves, and ignores the
  // material's own. Metal is nothing but its reflection: lift it here, where nobody has done so already.
  if (metal && !shader.fragmentShader.includes('radiance *=')) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n  radiance *= mix(1., 1.7, smoothstep(.35, .7, metalnessFactor));`);
}
const done = new WeakSet(); // not in userData, which a clone would copy without the shader
/** Weather a finished material, whatever else has been done to its shader. `metal: false` leaves out rust and scratches; `held` is for what moves about. */
export function weathered(material, o = {}) {
  if (done.has(material)) return material; done.add(material);
  const own = Object.hasOwn(material, 'onBeforeCompile'), named = Object.hasOwn(material, 'customProgramCacheKey'), prior = material.onBeforeCompile, key = named ? material.customProgramCacheKey : () => own ? prior.toString() : '';
  const metal = o.metal ?? material.metalness > .3, amount = o.amount ?? 1, held = !!o.held;
  material.onBeforeCompile = (shader, renderer) => { if (own) prior.call(material, shader, renderer); patchWeather(shader, { amount, metal, held }); };
  material.customProgramCacheKey = () => `${key.call(material)}|weather-${tier}${metal ? 'm' : ''}${held ? 'h' : ''}-${amount}`;
  return material;
}
