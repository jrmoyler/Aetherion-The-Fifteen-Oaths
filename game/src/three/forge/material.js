// Surfaces of code-built weapons and of rarity effects. Two materials, both ordinary three.js materials with a
// shader patch, so lights, fog, shadows, tone mapping and the actor fade (opacity) all keep working:
//   forgeSurface  the weapon itself: metalness, roughness and a glow mask come from vertex attributes, and the
//                 element decides what the masked metal does (heat, rime, arcs, a starfield, a pulse…)
//   forgeFx       the additive shell: edge sheaths, motes, arcs and orbiting glyphs, animated in the vertex shader
// Every patch reads one shared clock uniform and compile-time constants only, and each material carries its own
// clone(), so `material.clone()` (the actor fade clones) keeps the shader. No per-frame allocation anywhere.
import { MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending, DoubleSide } from 'three';
import { weathered } from '../weathering.js';
import { fxPalette, hdr, linear, FX_HDR_CEILING } from '../fx-palette.js';
import { FORGE_CLOCK, tickForge } from './clock.js';

export { FORGE_CLOCK, tickForge };
export const ELEMENT_INDEX = Object.freeze({ fire: 0, frost: 1, storm: 2, water: 3, earth: 4, wind: 5, nature: 6, poison: 7, light: 8, cosmic: 9, shadow: 10, blood: 11, arcane: 12, time: 13, tech: 14 });
const v3 = (c) => `vec3(${c.map((x) => x.toFixed(4)).join(',')})`;

/** Give a patched material a clone() that keeps the patch, its cache key and its (shared) uniform objects. */
export function keepPatch(material) {
  material.clone = function cloneWithPatch() {
    const twin = Object.getPrototypeOf(this).clone.call(this);
    twin.onBeforeCompile = this.onBeforeCompile; twin.customProgramCacheKey = this.customProgramCacheKey;
    twin.userData = { ...this.userData }; twin.clone = this.clone;
    return twin;
  };
  return material;
}

export const NOISE_GLSL = /* glsl */`
float fgHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float fgNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(fgHash(i), fgHash(i + vec3(1, 0, 0)), f.x), mix(fgHash(i + vec3(0, 1, 0)), fgHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(fgHash(i + vec3(0, 0, 1)), fgHash(i + vec3(1, 0, 1)), f.x), mix(fgHash(i + vec3(0, 1, 1)), fgHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// x: a value per cell, y: distance to the nearest cell wall (facets and their seams)
vec2 fgCell(vec3 p) {
  vec3 i = floor(p), f = fract(p); float best = 8., second = 8., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)); float h = fgHash(i + g);
    vec3 r = g + vec3(h, fract(h * 37.1), fract(h * 91.7)) - f; float d = dot(r, r);
    if (d < best) { second = best; best = d; id = h; } else if (d < second) second = d;
  }
  return vec2(id, sqrt(second) - sqrt(best));
}`;

// What the masked surface of each element does. In scope: p (weapon space, m), a (0 grip .. 1 tip), m (glow mask),
// t (s), fr (fresnel 0..1); albedo, rough, metal are in/out; glow is out. Constants FG_CORE, FG_MID, FG_RIM.
const SURFACE = {
  fire: `float n = fgNoise(vec3(p.x * 30., p.y * 9. - t * 1.7, p.z * 30.)); float heat = smoothstep(.2, 1., m) * (.5 + .5 * n);
    albedo = mix(albedo, albedo * vec3(.22, .16, .14), m * .75); rough = mix(rough, .6, m * .6);
    glow = mix(FG_RIM, FG_MID, heat) * heat * 1.15 + FG_CORE * pow(heat, 3.) * .8;`,
  frost: `vec2 c = fgCell(p * 26.); float rime = smoothstep(.3, .9, fr + fgNoise(p * 60.) * .55);
    albedo = mix(albedo, vec3(.74, .9, 1.), clamp(rime * .7 + m * .45, 0., 1.)); rough = mix(rough, .08 + c.x * .3, m); metal = mix(metal, .15, m * .85);
    float spark = step(.988, fgHash(floor(p * 140.) + floor(t * 3.)));
    glow = FG_MID * m * (.22 + .3 * c.x + .5 * fr) + FG_CORE * (spark * rime * .9 + m * (1. - smoothstep(0., .05, c.y)) * .35);`,
  storm: `float line = abs(fgNoise(vec3(p.x * 34., p.y * 7. + t * 3.2, floor(t * 14.) * .37 + p.z * 20.)) - .5);
    float arc = (1. - smoothstep(0., .07, line)) * m; float flick = .45 + .55 * step(.5, fgHash(vec3(floor(t * 17.), 1., 2.)));
    albedo = mix(albedo, albedo * vec3(.55, .6, .85), m * .4);
    glow = FG_MID * m * .22 + FG_CORE * arc * flick * 1.5;`,
  water: `float w = sin(p.y * 30. - t * 3.4 + fgNoise(p * 9. + t * .4) * 5.) * .5 + .5;
    albedo = mix(albedo, vec3(.05, .3, .42), m * .7); rough = mix(rough, .03, m); metal = mix(metal, .25, m);
    glow = FG_MID * m * (.14 + .4 * pow(w, 4.)) + FG_CORE * fr * m * .5;`,
  earth: `vec2 c = fgCell(p * 17.); albedo *= .72 + .5 * c.x; rough = mix(rough, .3 + .6 * c.x, .7);
    float geode = m * smoothstep(.45, .85, c.x);
    albedo = mix(albedo, FG_RIM * .6 + .1, geode * .7); rough = mix(rough, .1, geode);
    glow = FG_MID * geode * (.45 + .25 * sin(t * 1.3 + c.x * 20.)) + FG_CORE * m * (1. - smoothstep(0., .06, c.y)) * .55;`,
  wind: `float s = fgNoise(vec3(p.x * 9., p.y * 30. - t * 6., p.z * 9.)); float streak = smoothstep(.6, .95, s);
    albedo = mix(albedo, vec3(.86, 1., .95), m * .4); rough = mix(rough, .18, m * .6);
    glow = FG_MID * m * streak * .75 + FG_CORE * fr * m * .2;`,
  nature: `float grain = sin((p.x * p.x + p.z * p.z) * 2600. + p.y * 46. + fgNoise(p * 12.) * 7.) * .5 + .5;
    albedo *= mix(1., .72 + .4 * grain, 1. - metal);
    float sap = m * (.55 + .45 * sin(t * 1.1 - a * 6.)) * smoothstep(.45, .75, fgNoise(p * 26.));
    glow = FG_MID * sap * .8 + FG_RIM * m * .12;`,
  poison: `float b = fgNoise(vec3(p.x * 34., p.y * 16. + t * .9, p.z * 34.)); float blot = smoothstep(.5, .78, b);
    albedo = mix(albedo, albedo * vec3(.5, .68, .26), m * .65); rough = mix(rough, .75 - blot * .68, m);
    glow = FG_MID * m * blot * .8 + FG_CORE * m * pow(blot, 6.) * .5;`,
  light: `float ray = pow(abs(sin(atan(p.z, p.x) * 6. + p.y * 9. - t * .8)), 8.); float pulse = .78 + .22 * sin(t * 2.1);
    albedo = mix(albedo, vec3(1., .92, .72), m * .55); rough = mix(rough, .1, m * .7);
    glow = FG_MID * m * .5 * pulse + FG_CORE * m * (ray * .35 + fr * .55);`,
  cosmic: `float h = fgHash(floor(p * 150.)); float star = step(.972, h) * (.45 + .55 * sin(t * (2. + h * 6.) + h * 40.));
    float neb = fgNoise(p * 11. + t * .05);
    albedo = mix(albedo, vec3(.02, .015, .07), m * .92); rough = mix(rough, .12, m); metal = mix(metal, .3, m);
    glow = FG_RIM * m * neb * .55 + FG_CORE * m * star * 1.4 + FG_MID * fr * m * .45;`,
  shadow: `float wisp = fgNoise(vec3(p.x * 18., p.y * 7. + t * .6, p.z * 18.));
    albedo = mix(albedo, vec3(.006, .004, .012), m * .96); rough = mix(rough, .7, m); metal = mix(metal, 0., m);
    glow = FG_MID * pow(fr, 2.2) * m * 1.7 + FG_RIM * m * wisp * .1;`,
  blood: `float beat = pow(.5 + .5 * sin(t * 4.4), 6.) + .6 * pow(.5 + .5 * sin(t * 4.4 - 1.1), 6.);
    float vein = (1. - smoothstep(0., .09, abs(fgNoise(p * vec3(30., 8., 30.)) - .5)));
    albedo = mix(albedo, vec3(.2, .008, .015), m * .85); rough = mix(rough, .07, m);
    glow = FG_MID * m * (.1 + vein * (.3 + .65 * beat));`,
  arcane: `vec2 uv = vec2(atan(p.z, p.x) * 1.2 + p.x * 24., p.y * 16. - t * .35); vec2 id = floor(uv), f = fract(uv) - .5; float h = fgHash(vec3(id, 1.));
    float glyph = step(abs(f.x), .32) * step(abs(f.y), .38) * step(.5, fgHash(vec3(floor((f + .5) * 3.), h * 91.)));
    albedo = mix(albedo, albedo * vec3(.6, .45, .8), m * .5);
    glow = FG_MID * m * .2 + FG_CORE * m * glyph * (.45 + .4 * sin(t * 2. + h * 30.));`,
  time: `float beat = fract(t); float marks = step(.86, fract(p.y * 22.)) * step(fract(p.y * 2.2 - floor(t) * .0833), .18);
    albedo = mix(albedo, albedo * vec3(1.05, .9, .6), m * .4); rough = mix(rough, .22, m * .6);
    glow = FG_MID * m * (.16 + .7 * marks) + FG_CORE * m * exp(-beat * 7.) * .45;`,
  tech: `vec3 g = p * 46.; float trace = clamp(step(.88, fract(g.y)) + step(.9, fract(g.x + g.z)) * step(.5, fgHash(floor(g.yyy))), 0., 1.);
    float run = (1. - smoothstep(0., .12, abs(fract(a * 1.5 - t * .7) - .5)));
    albedo = mix(albedo, albedo * vec3(.5, .62, .7), m * .5); rough = mix(rough, .25, m * .5);
    glow = FG_MID * m * trace * .4 + FG_CORE * m * trace * run * 1.2;`,
};
const SURFACE_HDR_CAP = 1.84; // strictly < 1.85 (below 1.9 bloom threshold)

// Derivative normal bump (three's perturbNormalArb construction), fragment-only.
const BUMP_GLSL = /* glsl */`
vec3 fgBump(vec3 pos, vec3 n, float h) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(max(abs(det), 1e-6) * n - grad);
}`;

const OBSIDIAN_ELEMENTS = new Set(['shadow', 'cosmic']);
const JADE_ELEMENTS = new Set(['nature', 'water', 'earth', 'frost']);

// Unpowered base-substrate pass (Damascus folded steel, volcanic/cosmic obsidian glass, jade/mineral crystal).
function substrateGlsl(key, rarity) {
  const damBoost = rarity === 1 ? '1.25' : '1.0';
  let code = /* glsl */`
    fgMetalW = smoothstep(.55, .72, vFgSurf.x);
    float fgWarp = fgNoise(p * 20. + vec3(0., p.y * 3.5, 0.));
    float fgDPhase = 240. * (p.x + .42 * p.z) + 4.5 * sin(26. * p.y + fgWarp * 8.5) + fgWarp * 10.;
    float fgDam = sin(fgDPhase) * (1. - smoothstep(.55, 2.7, fwidth(fgDPhase))) * fgMetalW;
    baseRough = clamp(baseRough + fgDam * .08 * ${damBoost}, .04, 1.);
    baseAlbedo *= 1. + fgDam * .06 * ${damBoost};
    fgH += fgDam * .00042 * ${damBoost};`;
  if (OBSIDIAN_ELEMENTS.has(key)) {
    code += /* glsl */`
    {
      float fgObsW = (1. - smoothstep(.42, .62, vFgSurf.x)) * (1. - smoothstep(.62, .80, vFgSurf.y));
      vec2 fgObsC = fgCell(p * 34.);
      float fgObsAA = 1. - smoothstep(.2, .7, length(fwidth(p * 34.)));
      float fgObsEdge = (1. - smoothstep(0., .06, fgObsC.y)) * fgObsAA;
      baseRough = mix(baseRough, .07 + fgObsC.x * .08, fgObsW);
      baseAlbedo = mix(baseAlbedo, baseAlbedo * (.82 + .32 * fgObsC.x) + FG_RIM * pow(fr, 1.8) * .22 + FG_MID * fgObsEdge * .08, fgObsW);
      fgH += ((fgObsC.x - .5) * .00055 - fgObsEdge * .0003) * fgObsW * fgObsAA;
    }`;
  } else if (JADE_ELEMENTS.has(key)) {
    code += /* glsl */`
    {
      float fgJadeW = (1. - smoothstep(.40, .60, vFgSurf.x)) * (1. - smoothstep(.86, .96, vFgSurf.y));
      float fgCloud = fgNoise(p * 18.) * .6 + fgNoise(p * 44. + vec3(3.1, 1.7, 2.3)) * .4;
      float fgJadeAA = 1. - smoothstep(.18, .65, length(fwidth(p * 24.)));
      float fgSss = pow(clamp(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.), 1.5);
      baseAlbedo = mix(baseAlbedo, baseAlbedo * (.78 + .44 * fgCloud) + mix(FG_RIM, FG_MID, .45) * fgSss * .24 * (.5 + .5 * fgCloud), fgJadeW);
      baseRough = clamp(baseRough + (fgCloud - .5) * .09 * fgJadeW, .04, 1.);
      fgH += (fgCloud - .5) * .00035 * fgJadeW * fgJadeAA;
    }`;
  }
  return code;
}

// AA-safe fuller/spine engraved Oath rune band (weapon space).
const RUNE_BAND_GLSL = /* glsl */`
  {
    float fgRSpan = smoothstep(.07, .12, a) * (1. - smoothstep(.66, .74, a));
    float fgRBand = (1. - smoothstep(.008, .017, abs(p.x))) * fgRSpan * smoothstep(.05, .25, vFgSurf.x + m);
    float fgRCellY = p.y * 28.;
    fgRId = floor(fgRCellY);
    vec2 fgRUv = vec2(p.x / .012, fract(fgRCellY) - .5);
    fgRHash = fgHash(vec3(fgRId, 7.3, 1.9));
    float fgRFlip = step(.5, fgRHash) * 2. - 1.;
    vec2 fgRq = vec2(fgRUv.x * fgRFlip, fgRUv.y);
    float fgRDia = abs(abs(fgRq.x) * .85 + abs(fgRq.y) - .34) - .065;
    float fgRBar = max(abs(fgRq.x - fgRq.y * (.35 + .45 * fract(fgRHash * 13.))) - .055, abs(fgRq.y) - .36);
    float fgRSdf = min(fgRDia, fgRBar);
    float fgRAA = clamp(fwidth(fgRSdf) * .75, .01, .16);
    float fgRCov = 1. - smoothstep(.18, .55, fwidth(fgRCellY));
    fgRune = (1. - smoothstep(-fgRAA, fgRAA, fgRSdf)) * fgRBand * fgRCov;
    fgGroove = (1. - smoothstep(.04 - fgRAA, .04 + fgRAA, fgRSdf)) * fgRBand * fgRCov;
  }`;

// Rarity as a material tier: weathered forged iron -> polished folded steel -> inlaid rare runes ->
// breathing epic Oath script -> sequential mythic rune ignition + traveling blade glint.
const TIER = [
  `albedo *= .80 + .08 * fgNoise(p * 55.); rough = min(1., rough * 1.24 + .08); glow *= .22;
   albedo *= 1. - fgGroove * .44; rough = mix(rough, .74, fgGroove * .6); fgH -= fgGroove * .0006;`,
  `float fgBevel = smoothstep(.18, .55, m) * fgMetalW;
   albedo *= 1. + fgBevel * .10; rough = mix(rough * .86, max(.10, rough * .70), fgBevel); glow *= .55;
   albedo *= 1. - fgGroove * .48; fgH -= fgGroove * .00065;`,
  `rough *= .74;
   albedo = mix(albedo * (1. - fgGroove * .54), mix(FG_RIM * .42 + vec3(.52, .45, .34), FG_MID * .48, .28), fgRune);
   rough = mix(rough, .20, fgRune); metal = mix(metal, .92, fgRune); fgH -= fgGroove * .00065;
   glow += FG_MID * pow(fr, 2.4) * .32 * smoothstep(.15, .45, vFgSurf.x + m);`,
  `rough *= .64; glow *= 1.08 * (.9 + .1 * sin(t * 2.3));
   { float fgBreath = .55 + .45 * sin(t * 2.2 - a * 5.2 + fgRHash * 3.14);
     albedo *= 1. - fgGroove * .64; fgH -= fgGroove * .0007;
     glow += mix(FG_MID, FG_CORE, .45) * fgRune * fgBreath * 1.15; }`,
  `rough *= .54; glow *= 1.16;
   { float fgWave = fract(t * .30) * 1.45 - .20;
     float fgIgnite = exp(-pow((a - fgWave) * 7.5, 2.));
     float fgSeq = .42 + .58 * fgIgnite + .22 * sin(t * 2.8 - fgRId * .65);
     albedo *= 1. - fgGroove * .72; fgH -= fgGroove * .00075;
     glow += mix(FG_MID, FG_CORE, clamp(.38 + fgIgnite * .62, 0., 1.)) * fgRune * fgSeq * 1.32;
     float at = fract(t * .27) * 1.7 - .35;
     glow += FG_CORE * (1. - smoothstep(0., .06, abs(a - at))) * (.35 + .65 * metal); }`,
];

const VERTEX_ANIM = /* glsl */`
  // aAnim: pivot.xyz and a code. floor(code): 1 orbit about the weapon axis, 2 bob, 3 spin about Z through the pivot,
  // 4 flutter. fract(code) * 8 - 4: speed.
  float fgKind = floor(aAnim.w + .001), fgSpeed = fract(aAnim.w) * 8. - 4.;
  mat3 fgTurn = mat3(1.);
  if (fgKind > .5 && fgKind < 1.5) { float c = cos(fgTime * fgSpeed), s = sin(fgTime * fgSpeed); fgTurn = mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  else if (fgKind > 2.5 && fgKind < 3.5) { float c = cos(fgTime * fgSpeed), s = sin(fgTime * fgSpeed); fgTurn = mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }`;

/**
 * The weapon's own surface. One program per (element, tier, lod bucket).
 * Geometry must carry: color (linear albedo), aSurf (metalness, roughness, glow mask, along 0..1), aAnim.
 */
export function forgeSurface({ element = 'arcane', tier = 0, quality = 'high' } = {}) {
  const key = SURFACE[element] ? element : 'arcane', pal = fxPalette(key), rarity = Math.max(0, Math.min(4, tier | 0));
  const cheap = quality === 'low';
  const material = new MeshStandardMaterial({ name: `forge-${key}`, vertexColors: true, metalness: 1, roughness: 1 });
  const consts = `const vec3 FG_CORE = ${v3(hdr(pal.core, 1.7))}; const vec3 FG_MID = ${v3(hdr(pal.mid, 1.5))}; const vec3 FG_RIM = ${v3(hdr(pal.rim, 1.2))};`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fgTime = FORGE_CLOCK;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSurf;\nattribute vec4 aAnim;\nuniform float fgTime;\nvarying vec4 vFgSurf;\nvarying vec3 vFgP;')
      .replace('#include <beginnormal_vertex>', `${VERTEX_ANIM}\n#include <beginnormal_vertex>\nobjectNormal = fgTurn * objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed = fgTurn * (transformed - aAnim.xyz) + aAnim.xyz;
        if (fgKind > 1.5 && fgKind < 2.5) transformed.y += sin(fgTime * fgSpeed + aAnim.x * 40.) * .012;
        if (fgKind > 3.5) transformed += objectNormal * sin(fgTime * fgSpeed + position.y * 30.) * .006;
        vFgSurf = aSurf; vFgP = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float fgTime;\nvarying vec4 vFgSurf;\nvarying vec3 vFgP;\nvec3 fgGlow = vec3(0.);\nfloat fgH = 0.;\n${consts}\n${NOISE_GLSL}${cheap ? '' : BUMP_GLSL}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        {
          vec3 p = vFgP, baseAlbedo = diffuseColor.rgb, glow = vec3(0.); float a = vFgSurf.w, m = vFgSurf.z, t = fgTime;
          float baseMetal = vFgSurf.x, baseRough = vFgSurf.y;
          float fr = pow(1. - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0., 1.), 2.);
          float fgMetalW = 0., fgGroove = 0., fgRune = 0., fgRHash = 0., fgRId = 0.;
          fgH = 0.;
          ${cheap ? '' : substrateGlsl(key, rarity)}
          vec3 albedo = baseAlbedo; float metal = baseMetal, rough = baseRough;
          ${cheap ? 'glow = FG_MID * m * .5;' : SURFACE[key]}
          // Keep physical fittings distinct: even an ice blade has dry leather
          // and unlit enamel. The powered material owns only the masked area.
          float powered = smoothstep(0., .09, m);
          albedo = mix(baseAlbedo, albedo, powered);
          rough = mix(baseRough, rough, powered);
          metal = mix(baseMetal, metal, powered);
          glow *= powered;
          ${cheap ? '' : RUNE_BAND_GLSL}
          ${TIER[rarity]}
          diffuseColor.rgb = albedo; metalnessFactor = clamp(metal, 0., 1.); roughnessFactor = clamp(rough, .04, 1.);
          fgGlow = min(glow, vec3(${SURFACE_HDR_CAP.toFixed(2)}));
        }`)
      .replace('#include <normal_fragment_maps>', cheap ? '#include <normal_fragment_maps>' : '#include <normal_fragment_maps>\nnormal = fgBump(-vViewPosition, normal, fgH);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fgGlow;');
  };
  material.customProgramCacheKey = () => `forge-surface:${key}:${rarity}:${cheap ? 'l' : 'h'}`;
  material.userData.forge = { element: key, tier: rarity };
  return keepPatch(weathered(material, { held: true, metal: true, amount: .45 })); // used, not ruined
}

// How each element's shell moves. mote: 1 rise, 2 fall, 3 orbit, 4 jitter, 5 drift. sheath: GLSL for the strip's
// alpha from c (x across -1..1, y along 0..1), n (scrolling noise), t.
const FX = {
  fire: { mote: 1, rate: .9, flow: 2.6, sheath: '(1. - smoothstep(0., 1., abs(c.x) * 1.15 + (1. - n) * 1.1)) * (.55 + .45 * n)' },
  frost: { mote: 2, rate: .35, flow: .25, sheath: 'pow(1. - abs(c.x), 3.) * (.35 + .4 * step(.62, n))' },
  storm: { mote: 4, rate: 9., flow: 7., sheath: '(1. - smoothstep(0., .16, abs(c.x + (n - .5) * 1.3))) * step(.35, fgHash(vec3(floor(t * 15.), seed, 3.)))' },
  water: { mote: 2, rate: .7, flow: 1.6, sheath: 'pow(1. - abs(c.x), 2.) * (.3 + .5 * smoothstep(.4, .9, sin(c.y * 26. - t * 4. + n * 5.) * .5 + .5))' },
  earth: { mote: 5, rate: .25, flow: .15, sheath: 'pow(1. - abs(c.x), 4.) * .35 * step(.45, n)' },
  wind: { mote: 5, rate: 1.4, flow: 4.5, sheath: 'smoothstep(.75, 1., n) * (1. - abs(c.x)) * .9' },
  nature: { mote: 5, rate: .4, flow: .4, sheath: 'pow(1. - abs(c.x), 3.) * .3 * (.5 + .5 * sin(t * 1.1 - c.y * 6.))' },
  poison: { mote: 2, rate: .6, flow: -.9, sheath: '(1. - smoothstep(.1, 1., abs(c.x) + (1. - n) * .9)) * .6' },
  light: { mote: 1, rate: .5, flow: .8, sheath: 'pow(1. - abs(c.x), 2.5) * (.6 + .2 * sin(t * 2.1) + .2 * n)' },
  cosmic: { mote: 3, rate: .5, flow: .2, sheath: 'pow(1. - abs(c.x), 3.) * (.25 + .6 * step(.8, n))' },
  shadow: { mote: 5, rate: .5, flow: -.7, sheath: '(1. - smoothstep(0., 1., abs(c.x) + (1. - n) * .8)) * .55' },
  blood: { mote: 2, rate: .8, flow: -1.2, sheath: 'pow(1. - abs(c.x), 3.) * (.25 + .5 * pow(.5 + .5 * sin(t * 4.4), 6.))' },
  arcane: { mote: 3, rate: .8, flow: .5, sheath: 'pow(1. - abs(c.x), 3.) * (.3 + .5 * step(.6, fgHash(vec3(floor(c.y * 14. - t * .5), seed, 1.))))' },
  time: { mote: 3, rate: 1., flow: .3, sheath: 'pow(1. - abs(c.x), 3.) * (.25 + .6 * exp(-fract(t) * 6.))' },
  tech: { mote: 4, rate: 5., flow: 3., sheath: 'step(abs(c.x), .5) * (1. - smoothstep(0., .14, abs(fract(c.y * 2. - t * .8) - .5))) + pow(1. - abs(c.x), 4.) * .2' },
};

/**
 * The additive shell. Geometry (forge/fx.js) carries position, normal (the way a strip leans out), aFx
 * (corner.xy, kind, seed) and aFx2 (size, along, speed, radius). kind: 0 sheath, 1 mote, 2 arc, 3 orbiting glyph.
 * @param o.strength 0..1 overall intensity (rarity scales it)
 */
export function forgeFx({ element = 'arcane', strength = 1, quality = 'high' } = {}) {
  const key = FX[element] ? element : 'arcane', pal = fxPalette(key), fx = FX[key];
  const core = hdr(pal.core, 1.8), mid = hdr(pal.mid, 1.6);
  const material = new MeshBasicMaterial({ name: `forge-fx-${key}`, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true, fog: false });
  material.opacity = Math.max(0, Math.min(1, strength));
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fgTime = FORGE_CLOCK;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aFx;\nattribute vec4 aFx2;\nuniform float fgTime;\nvarying vec4 vFx;\nvarying vec2 vFxC;\n${NOISE_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float fxKind = aFx.z, fxSeed = aFx.w, fxLife = 1., fxT = fgTime;
        vec2 fxCorner = aFx.xy; float fxSize = aFx2.x;
        if (fxKind < .5) {
          transformed += normal * (fgNoise(vec3(position.y * 9. - fxT * ${fx.flow.toFixed(2)}, fxSeed * 7., fxT * .7)) - .5) * fxSize * .5 * abs(fxCorner.x);
        } else if (fxKind < 1.5) {
          float life = fract(fxSeed * 7.31 + fxT * ${fx.rate.toFixed(2)} * (.6 + fract(fxSeed * 3.7) * .8));
          vec3 dir = normalize(vec3(fract(fxSeed * 13.1) - .5, 0., fract(fxSeed * 29.7) - .5) + 1e-4);
          ${fx.mote === 1 ? 'transformed += vec3(dir.x * .05, .26, dir.z * .05) * life + dir * sin(life * 9. + fxSeed * 40.) * .012;'
            : fx.mote === 2 ? 'transformed += vec3(dir.x * .03, -.3 * life * life, dir.z * .03);'
            : fx.mote === 3 ? '{ float ang = fxSeed * 6.2832 + fxT * aFx2.z; float rad = aFx2.w * (.8 + .2 * sin(fxT + fxSeed * 9.)); transformed += vec3(cos(ang), sin(ang * 2. + fxSeed * 5.) * .25, sin(ang)) * rad; life = .5; }'
            : fx.mote === 4 ? '{ vec3 j = vec3(fgHash(vec3(fxSeed, floor(fxT * 14.), 1.)), fgHash(vec3(fxSeed, floor(fxT * 14.), 2.)), fgHash(vec3(fxSeed, floor(fxT * 14.), 3.))) - .5; transformed += j * .16; life = fract(fxT * 14.); }'
            : 'transformed += dir * (.05 + .12 * life) + vec3(0., sin(life * 6.2832 + fxSeed * 30.) * .04 + .06 * life, 0.);'}
          fxLife = sin(life * 3.1416);
        } else if (fxKind < 2.5) {
          float hop = floor(fxT * 16. + fxSeed * 5.);
          vec3 j = vec3(fgHash(vec3(fxSeed + position.y * 31., hop, 1.)), fgHash(vec3(fxSeed + position.y * 31., hop, 2.)), fgHash(vec3(fxSeed + position.y * 31., hop, 3.))) - .5;
          transformed += j * fxSize * 6. * sin(aFx2.y * 3.1416);
          fxLife = step(.42, fgHash(vec3(fxSeed, floor(fxT * 9.), 7.)));
        } else {
          float ang = fxSeed * 6.2832 + fxT * aFx2.z;
          // normal is the authored axis of the ring (edge or shield normal).
          vec3 tangent = normalize(cross(normal, abs(normal.y) < .9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.)));
          transformed += (tangent * cos(ang) + cross(normal, tangent) * sin(ang)) * aFx2.w;
        }
        vFx = vec4(fxKind, fxSeed, fxLife, aFx2.y); vFxC = fxCorner;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (fxKind > .5) { mvPosition.xy += fxCorner * fxSize * (fxKind > 1.5 && fxKind < 2.5 ? vec2(1., 0.) : vec2(1.)); gl_Position = projectionMatrix * mvPosition; }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float fgTime;\nvarying vec4 vFx;\nvarying vec2 vFxC;\n${NOISE_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 c = vec2(vFxC.x, vFx.w); float kind = vFx.x, seed = vFx.y, t = fgTime, alpha;
          vec3 tint = ${v3(mid)};
          if (kind < .5) {
            float n = fgNoise(vec3(c.x * 2.2 + seed * 9., c.y * 9. - t * ${fx.flow.toFixed(2)}, t * .35));
            alpha = clamp(${fx.sheath}, 0., 1.) * smoothstep(0., .08, c.y) * (1. - smoothstep(.9, 1., c.y));
            tint = mix(${v3(mid)}, ${v3(core)}, pow(1. - abs(c.x), 4.) * .7);
          } else if (kind < 1.5) {
            float d = length(vFxC); alpha = pow(max(0., 1. - d), 2.2) * vFx.z; tint = mix(${v3(mid)}, ${v3(core)}, pow(max(0., 1. - d), 6.));
          } else if (kind < 2.5) {
            alpha = (1. - smoothstep(.15, 1., abs(vFxC.x))) * vFx.z; tint = ${v3(core)};
          } else {
            // A cut diamond with one of four interior strokes. Silhouette must
            // survive minification, so do not use a random 3x3 pixel mask.
            vec2 q = vec2(vFxC.x * (step(.5, fract(seed * 9.)) * 2. - 1.), vFxC.y);
            float band = abs(abs(q.x) * 1.33 + abs(q.y) - .72);
            float spine = abs(q.x - q.y * (step(.5, fract(seed * 5.)) * .6));
            float d = min(band - .14, max(spine - .09, abs(q.y) - .96));
            float aa = max(fwidth(d) * .55, .015);
            alpha = (1. - smoothstep(-aa, aa, d)) * (.55 + .45 * sin(t * 2. + seed * 40.));
          }
          diffuseColor.rgb = min(tint, vec3(${FX_HDR_CEILING.toFixed(1)})); diffuseColor.a *= alpha;
        }`);
  };
  material.customProgramCacheKey = () => `forge-fx:${key}:${quality === 'low' ? 'l' : 'h'}`;
  material.userData.forge = { element: key, fx: true };
  return keepPatch(material);
}

/** Linear palette of an element, for callers that tint their own geometry (vertex colours). */
export function elementTints(element) {
  const pal = fxPalette(FX[element] ? element : 'arcane');
  return { core: linear(pal.core), mid: linear(pal.mid), rim: linear(pal.rim), light: linear(pal.light ?? pal.mid) };
}
