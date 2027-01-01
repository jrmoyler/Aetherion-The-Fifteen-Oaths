// Whoever walks through mud carries some of it: it gathers on boots and hems with every metre over soft ground, more when
// the ground is wet, and comes off again in water and, slowly, in the rain on a hard road. Snow clings the same way and
// melts away by itself. One number a body, looked at four times a second; the face is never within its reach.
import { Vector4 } from 'three';
import { heightAt, waterLevelAt } from '@shared/terrain.js';
import { groundMaterialAt } from '@shared/biome-ground.js';
import { regionAt } from '@shared/oaths.js';
import { climateOf } from './weathering.js';
import { bodyBox } from './creatureSkin.js';

/** How readily each ground comes away on a boot, 0..1. */
const SOFT = { organic: 1, soil: .8, vegetation: .5, sand: .4, snow: .3, basalt: .25, masonry: .12, stone: .1, marble: .03 };
const EVERY = .25, SNOW = [.72, .78, .84];
const toward = (v, to, k) => v + (to - v) * k;

/**
 * Walk `moved` metres in `dt` seconds. here: { soft, wet, snow, depth } — how soft the ground is, how wet and how snowed
 * over (0..1), and how deep in water the feet are (m). Changes and returns state { mud, snow }, both 0..1.
 */
export function soilStep(state, dt, moved, here) {
  const wade = Math.max(0, Math.min(1, here.depth / .35)), soft = here.soft * (1 - Math.min(1, here.snow * 1.6));
  // Dry ground only ever dusts a boot; a wet field goes up to the knee.
  const most = Math.min(1, soft * (.38 + .8 * here.wet)), k = 1 - Math.exp(-moved / 22 * (.5 + here.wet));
  if (most > state.mud && !wade) state.mud = toward(state.mud, most, k);
  else if (here.soft < .2) state.mud = toward(state.mud, 0, 1 - Math.exp(-moved / 180));
  if (here.wet > .3) state.mud = toward(state.mud, Math.min(state.mud, most * .7), 1 - Math.exp(-dt * here.wet * .02));
  state.snow = toward(state.snow, Math.min(1, here.snow * 1.25), here.snow * 1.25 > state.snow ? 1 - Math.exp(-moved / 9) : 1 - Math.exp(-dt * .09));
  if (wade) { const off = 1 - Math.exp(-dt * 1.6 * wade); state.mud = toward(state.mud, 0, off); state.snow = toward(state.snow, 0, off); }
  return state;
}

const soiled = new WeakSet();
const PARS = 'varying vec4 vSoil; uniform vec4 uSoil;\nfloat soHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat soNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(soHash(i), soHash(i + vec3(1, 0, 0)), f.x), mix(soHash(i + vec3(0, 1, 0)), soHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(soHash(i + vec3(0, 0, 1)), soHash(i + vec3(1, 0, 1)), f.x), mix(soHash(i + vec3(0, 1, 1)), soHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }\n';
const LAYER = `
  if (uSoil.a > .01 && vSoil.w < .4) {
    // Thick at the sole, then clots, then single splashes; the line climbs as more is carried.
    float clot = soNoise(vSoil.xyz * 16.) * .6 + soNoise(vSoil.xyz * 47.) * .4, line = .03 + .3 * uSoil.a;
    float soil = smoothstep(.0, .1, line * (.35 + 1.1 * clot) - vSoil.w) * min(1., uSoil.a * 2.6), drop = smoothstep(.7, .76, clot) * smoothstep(line * 1.35, line * .5, vSoil.w) * uSoil.a;
    soil = max(soil, drop) * .86; diffuseColor.rgb = mix(diffuseColor.rgb, uSoil.rgb * (.62 + .6 * clot), soil); roughnessFactor = mix(roughnessFactor, .93, soil); metalnessFactor *= 1. - soil;
  }
`;

/** Lets a loaded body carry soil. Returns { step(dt, position) }, or null where there is nothing to soil (spirits, low tier). */
export function soilBody(body, ctx, { floats = false } = {}) {
  if (floats || ctx.quality?.name === 'low') return null;
  const meshes = body.meshes.filter((m) => m.isSkinnedMesh && m.material?.isMeshStandardMaterial && m.geometry?.attributes?.position); if (!meshes.length) return null;
  const [low, high] = bodyBox(meshes), tall = Math.max(1e-4, high - low), scale = 1.8 / tall, uniform = { value: new Vector4(...climateOf(regionAt(0, 0).biome).soil, 0) };
  for (const material of new Set(meshes.map((m) => m.material))) {
    if (soiled.has(material)) continue; soiled.add(material);
    const own = Object.hasOwn(material, 'onBeforeCompile'), prior = material.onBeforeCompile, key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => own ? prior.toString() : '';
    material.onBeforeCompile = (shader, renderer) => {
      if (own) prior.call(material, shader, renderer); shader.uniforms.uSoil = uniform; shader.uniforms.uSoilRest = { value: new Vector4(low, 1 / tall, scale, 0) };
      shader.vertexShader = 'varying vec4 vSoil; uniform vec4 uSoilRest;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil = vec4(position * uSoilRest.z, (position.y - uSoilRest.x) * uSoilRest.y);');
      shader.fragmentShader = PARS + shader.fragmentShader.replace('#include <normal_fragment_begin>', LAYER + '#include <normal_fragment_begin>');
    };
    material.customProgramCacheKey = () => `${key.call(material)}|soil`; material.needsUpdate = true;
  }
  const state = { mud: 0, snow: 0 }, here = { soft: 0, wet: 0, snow: 0, depth: 0 }; let clock = Math.random() * EVERY, moved = 0, px = NaN, pz = NaN, soil = null;
  return { state, uniform, step(dt, { x, y, z }) {
    const way = Math.hypot(x - px, z - pz); if (way < 6) moved += way; px = x; pz = z; clock += dt; if (clock < EVERY) return; // a longer stride than that is a jump between places
    const ground = ctx.surface?.sample?.(x, z), h = heightAt(x, z), afoot = y < h + .6, wet = Math.max(ground?.wetness ?? 0, ctx.world?.wetness?.value ?? 0);
    here.soft = afoot ? SOFT[groundMaterialAt(x, z)] ?? .3 : 0; here.wet = Math.min(1, wet); here.snow = afoot ? Math.min(1, ground?.snow ?? 0) : 0; here.depth = Math.max(0, waterLevelAt(x, z) - y);
    soilStep(state, clock, afoot ? moved : 0, here); clock = 0; moved = 0; soil = climateOf(regionAt(x, z).biome).soil;
    const all = Math.max(state.mud, state.snow), white = all > .001 ? state.snow / (state.mud + state.snow) : 0, v = uniform.value, damp = 1 - .45 * here.wet;
    v.set(toward(soil[0] * damp, SNOW[0], white), toward(soil[1] * damp, SNOW[1], white), toward(soil[2] * damp, SNOW[2], white), all * (1 - .2 * white));
  } };
}
