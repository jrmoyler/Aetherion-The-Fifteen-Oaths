// Shader materials for the action-FX layer. Every emissive output is clamped in-shader to the FX HDR
// ceiling (2.0, under the 2.4 bloom-input cap) so cores stay hot without whiting out the frame.
// Programs are shared: each factory returns a new ShaderMaterial with the same source, which three
// compiles once and reuses, so pooled meshes never trigger a compile after the first use.
import { CustomBlending, DoubleSide, NormalBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, ZeroFactor } from 'three';
import { PALE } from './fx-forms.js';

const NOISE = /* glsl */`
  float fxHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float fxNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(fxHash(i), fxHash(i + vec2(1.0, 0.0)), u.x), mix(fxHash(i + vec2(0.0, 1.0)), fxHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fxFbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * fxNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
`;
// Light added to pale paving is lost: white plus gold is white. So a glow also covers a little of what is behind it, as
// much as it is bright. Over dark ground this is plain addition; over marble the colour survives.
// On snow by day even that is white on white, so there a line of light turns into a deep stroke of its own colour (uPale;
// a flash and a shell do not set it: they stay light).
const GLOW = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
const COVER = /* glsl */`
  uniform float uPale;
  vec4 fxGlow(vec3 c, vec3 tint) {
    c = min(c, vec3(2.0)); float m = max(c.r, max(c.g, c.b)), ink = 1.0 - pow(1.0 - min(0.95, m * 0.9), 2.6); vec3 hue = tint / max(0.001, max(tint.r, max(tint.g, tint.b)));
    return mix(vec4(c, min(0.82, m * 0.85)), vec4(hue * hue * 0.15 * ink, ink), uPale);
  }
  vec4 fxGlow(vec3 c) { return fxGlow(c, c); }
`;
const TAIL = /* glsl */`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;
// Anything this close to the lens would cover the fight, so it thins out before it gets there.
const UV_VERTEX = /* glsl */`
  varying vec2 vUv; varying float vLens;
  void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vLens = smoothstep(0.6, 2.4, -mv.z); gl_Position = projectionMatrix * mv; }`;
const v3 = () => ({ value: new Vector3(1, 1, 1) });

/** Camera-facing flash: white-hot core, coloured halo and optional star rays. */
export function flashMaterial() {
  return new ShaderMaterial({
    name: 'FxFlash',
    uniforms: { uCore: v3(), uRim: v3(), uIntensity: { value: 0 }, uRays: { value: 6 }, uRayAmt: { value: 0 }, uRot: { value: 0 }, uCoreSize: { value: 18 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uCore; uniform vec3 uRim;
      uniform float uIntensity, uRays, uRayAmt, uRot, uCoreSize;
      varying vec2 vUv; varying float vLens;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float core = exp(-r * r * uCoreSize);
        float halo = exp(-r * 3.2) * 0.55 * (1.0 - r);
        float a = atan(p.y, p.x) + uRot;
        float rays = pow(abs(cos(a * uRays * 0.5)), 28.0) * exp(-r * 2.6) * uRayAmt * (1.0 - r);
        float v = core + halo + rays;
        vec3 col = mix(uRim, uCore, clamp(core * 1.4 + rays * 0.5, 0.0, 1.0)) * v * uIntensity * vLens;
        if (max(col.r, max(col.g, col.b)) < 0.002) discard;
        gl_FragColor = fxGlow(col);
        ${TAIL}
      }`,
    transparent: true, forceSinglePass: true, depthWrite: false, ...GLOW, side: DoubleSide,
  });
}

/** Ground shock ring: dual-wavefront Mach shockwave with razor leading edge, trailing ripple and radial striations. */
export function ringMaterial() {
  return new ShaderMaterial({
    name: 'FxShockRing',
    uniforms: { uPale: PALE, uCore: v3(), uRim: v3(), uFront: { value: 0 }, uWidth: { value: 0.08 }, uOpacity: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uCore; uniform vec3 uRim; uniform float uFront, uWidth, uOpacity, uSeed;
      varying vec2 vUv; varying float vLens;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float d = r - uFront;
        float wLead = max(0.012, uWidth * 0.55);
        float wWake = max(0.028, uWidth * 2.1);
        float w = d > 0.0 ? wLead : wWake;
        // Razor Mach leading wavefront + hot hairline spine right at r == uFront
        float lead = exp(-(d * d) / (w * w)) * (d > 0.0 ? 1.0 : 0.55);
        float razor = exp(-(d * d) / max(1e-4, wLead * wLead * 0.35));
        // Secondary trailing compression ripple chasing behind the main wavefront
        float trailFront = uFront - max(0.085, uWidth * 2.35);
        float dt = r - trailFront;
        float trailW = max(0.018, uWidth * 1.15);
        float ripple = exp(-(dt * dt) / (trailW * trailW)) * 0.44 * smoothstep(0.08, 0.25, uFront);
        // Supersonic radial velocity striations sheared behind the leading edge
        float wakeMask = smoothstep(-0.26, 0.0, d) * (1.0 - smoothstep(0.0, 0.03, d));
        float shear = fxNoise(vec2(ang * 14.0 + uSeed, r * 4.5 - uFront * 8.0));
        float rays = pow(abs(sin(ang * 9.0 + uSeed * 2.0 + shear * 1.4)), 6.0) * wakeMask * 0.42;
        float breakup = 0.62 + 0.38 * fxNoise(vec2(ang * 5.0 + uSeed, uFront * 6.0));
        float env = 1.0 - smoothstep(0.84, 1.0, r);
        float band = (lead * breakup + razor * 0.58 + ripple * (0.7 + 0.3 * shear) + rays) * env;
        vec3 col = mix(uRim, uCore, clamp(razor * 0.85 + pow(clamp(band, 0.0, 1.0), 3.0) * 0.45, 0.0, 1.0)) * band * uOpacity * 0.72 * vLens;
        if (band * uOpacity < 0.003) discard;
        gl_FragColor = fxGlow(col, uRim);
        ${TAIL}
      }`,
    transparent: true, forceSinglePass: true, depthWrite: false, ...GLOW, side: DoubleSide,
  });
}

/**
 * Ground decal. One program, ten families (DECAL_VARIANT in fx-palette.js). `uHot` is the emissive
 * share (cooling embers in a scorch, a glyph's afterglow), `uFade` the overall fade-out.
 */
export function decalMaterial() {
  return new ShaderMaterial({
    name: 'FxDecal',
    uniforms: { uVariant: { value: 0 }, uMain: v3(), uGlow: v3(), uHot: { value: 0 }, uFade: { value: 0 }, uSeed: { value: 0 }, uSides: { value: 6 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`
      uniform vec3 uMain; uniform vec3 uGlow;
      uniform float uVariant, uHot, uFade, uSeed, uSides;
      varying vec2 vUv; varying float vLens;
      ${NOISE}
      // 2D cellular Voronoi returning (nearest cell distance, ridge distance f2 - f1).
      vec2 fxCrackCells(vec2 x, float seed) {
        vec2 n = floor(x), f = fract(x);
        float f1 = 8.0, f2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = vec2(fxHash(n + g + seed), fxHash(n + g + seed + 31.7));
            vec2 rv = g + 0.18 + 0.64 * o - f;
            float d = dot(rv, rv);
            if (d < f1) { f2 = f1; f1 = d; }
            else if (d < f2) { f2 = d; }
          }
        }
        return vec2(sqrt(f1), sqrt(f2) - sqrt(f1));
      }
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float n = fxFbm(p * 3.0 + uSeed);
        float edge = (1.0 - smoothstep(0.55, 1.0, r + (n - 0.5) * 0.55));
        vec3 col = uMain; float a = 0.0; float hot = 0.0;
        int v = int(uVariant + 0.5);
        if (v == 0) {        // scorch: char with cooling ember veins
          col = vec3(0.025, 0.02, 0.018); a = edge * 0.82;
          float veins = pow(1.0 - abs(fxNoise(p * 7.0 + uSeed) * 2.0 - 1.0), 7.0);
          hot = veins * (1.0 - smoothstep(0.0, 0.85, r)) * uHot;
        } else if (v == 1) { // frost: radial crystal spikes over a pale bloom
          float spikes = pow(abs(sin(ang * 7.0 + n * 3.0)), 10.0) * (1.0 - smoothstep(0.15, 1.0, r));
          float sparkle = step(0.985, fxHash(floor(p * 40.0) + uSeed));
          col = mix(uMain, vec3(1.0), 0.45); a = (edge * 0.35 + spikes * 0.55) * edge + sparkle * edge * 0.6;
          hot = sparkle * 0.6 * uHot + spikes * 0.25 * uHot;
        } else if (v == 2) { // wet: dark soaked ground with a lighter rim
          col = vec3(0.015, 0.02, 0.026); a = edge * 0.5 + smoothstep(0.7, 0.95, r) * edge * 0.15;
        } else if (v == 3) { // cracks: cellular Voronoi fissure ridges, beveled edges and cooling magma veins
          float rMask = 1.0 - smoothstep(0.18, 0.98, r);
          vec2 cp = p * 3.3 + (n - 0.5) * 0.42;
          vec2 c1 = fxCrackCells(cp, uSeed);
          vec2 c2 = fxCrackCells(cp * 2.15 + 4.3, uSeed + 11.0);
          float mainFissure = 1.0 - smoothstep(0.015, 0.085, c1.y);
          float subFissure = (1.0 - smoothstep(0.01, 0.055, c2.y)) * 0.65;
          float radialSplit = pow(1.0 - abs(sin(ang * 5.0 + n * 3.6 + uSeed)), 24.0) * rMask;
          float coreCrack = clamp(max(max(mainFissure, subFissure), radialSplit) * rMask, 0.0, 1.0);
          // Beveled lit lip along the cell fracture rim so cracks read as recessed 3D stone even when cooled
          float lipBand = smoothstep(0.03, 0.09, c1.y) * (1.0 - smoothstep(0.07, 0.16, c1.y)) * rMask;
          float lightDir = 0.45 + 0.55 * clamp(dot(normalize(p + vec2(1e-4)), vec2(0.6, 0.8)), 0.0, 1.0);
          float bevel = lipBand * lightDir;
          float crater = (1.0 - smoothstep(0.0, 0.36, r)) * 0.52 * edge;
          vec3 darkCore = vec3(0.018, 0.015, 0.013);
          vec3 litEdge = mix(vec3(0.22, 0.19, 0.17), uMain * 0.5, 0.45);
          col = mix(darkCore, litEdge, clamp(bevel * 1.15, 0.0, 1.0));
          a = clamp(max(coreCrack * 0.94, bevel * 0.58) + crater, 0.0, 1.0);
          // Cooling elemental magma veins glowing inside the deepest fracture cores
          float veinCore = (1.0 - smoothstep(0.005, 0.055, c1.y)) * 0.85 + radialSplit * 0.55;
          hot = clamp(veinCore, 0.0, 1.0) * (1.0 - smoothstep(0.0, 0.82, r)) * uHot;
        } else if (v == 4) { // glyph: burnt sigil rings and rune ticks
          float rings = (1.0 - smoothstep(0.0, 0.03, abs(r - 0.86))) + (1.0 - smoothstep(0.0, 0.02, abs(r - 0.68)));
          float ticks = step(0.82, fract(ang / 6.2831853 * 24.0 + uSeed)) * step(0.7, r) * step(r, 0.84);
          float poly = cos(3.14159265 / uSides) / cos(mod(ang + uSeed, 6.2831853 / uSides) - 3.14159265 / uSides);
          float star = (1.0 - smoothstep(0.0, 0.025, abs(r - 0.62 * poly)));
          float m = clamp(rings + ticks + star, 0.0, 1.0);
          col = mix(vec3(0.04, 0.035, 0.03), uMain, 0.25); a = m * 0.55 + edge * 0.12;
          hot = m * uHot;
        } else if (v == 5) { // moss: green blotches and petals
          float blot = smoothstep(0.45, 0.7, fxFbm(p * 5.0 + uSeed)) * edge;
          col = mix(uMain * 0.2, uMain * 0.45, n); a = blot * 0.7;
          hot = blot * 0.3 * uHot;
        } else if (v == 6) { // acid: bubbling caustic puddle
          float bub = (1.0 - smoothstep(0.0, 0.08, abs(fract(fxNoise(p * 9.0 + uSeed) * 3.0) - 0.5) - 0.42));
          col = mix(uMain * 0.12, uMain * 0.3, n); a = edge * 0.45;
          hot = (bub * 0.6 + 0.15) * edge * uHot;
        } else if (v == 7) { // blood: splat with satellite drops
          float splat = (1.0 - smoothstep(0.45, 0.62, r + (fxNoise(vec2(ang * 3.0, uSeed)) - 0.5) * 0.5));
          float drops = step(0.9, fxNoise(p * 6.0 + uSeed)) * step(0.5, r);
          col = uMain * 0.28; a = max(splat, drops) * 0.85;
        } else if (v == 8) { // void: stain with motes of starlight
          float stars = step(0.992, fxHash(floor(p * 55.0) + uSeed)) * edge;
          col = vec3(0.012, 0.008, 0.02); a = edge * 0.72;
          hot = (stars * 1.5 + (1.0 - smoothstep(0.6, 0.9, r)) * smoothstep(0.3, 0.6, r) * 0.2) * uHot;
        } else {             // swirl: pressure-scoured streaks
          float s = pow(abs(sin(ang * 3.0 + r * 9.0 + n * 2.0)), 8.0) * edge * smoothstep(0.1, 0.4, r);
          col = mix(uMain, vec3(0.6), 0.5) * 0.35; a = s * 0.4;
          hot = s * 0.2 * uHot;
        }
        a *= uFade; hot = clamp(hot, 0.0, 1.0) * uFade;
        vec3 glow = uGlow * hot;
        if (a + hot < 0.004) discard;
        gl_FragColor = vec4(min(col * (1.0 - hot) + glow, vec3(2.0)), clamp(a + hot * 0.5, 0.0, 1.0));
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, blending: NormalBlending,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
}

/** Casting sigil under the caster: counter-rotating SDF rune rings, converging radial ticks and sweeping charge bead. */
export function sigilMaterial() {
  return new ShaderMaterial({
    name: 'FxSigil',
    uniforms: { uPale: PALE, uCore: v3(), uMid: v3(), uProgress: { value: 0 }, uTime: { value: 0 }, uSides: { value: 6 }, uRunes: { value: 12 }, uOpacity: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uCore; uniform vec3 uMid;
      uniform float uProgress, uTime, uSides, uRunes, uOpacity, uPulse;
      varying vec2 vUv; varying float vLens;
      ${NOISE}
      float line(float d, float w) { return 1.0 - smoothstep(0.0, max(w, fwidth(d)), abs(d)); }
      // Procedural SDF arcane rune glyph inside a local cell uv in [-1, 1]^2.
      float fxRuneGlyph(vec2 q, float id) {
        if (abs(q.x) > 0.78 || abs(q.y) > 0.85) return 0.0;
        float h1 = fxHash(vec2(id, 3.1));
        float h2 = fxHash(vec2(id, 11.7));
        float h3 = fxHash(vec2(id, 23.4));
        float spine = 1.0 - smoothstep(0.05, 0.14, abs(q.x - (h1 - 0.5) * 0.28));
        float bar = step(0.32, h2) * (1.0 - smoothstep(0.05, 0.14, abs(q.y - (h2 - 0.5) * 0.7))) * step(abs(q.x), 0.55);
        float diag = 1.0 - smoothstep(0.05, 0.15, abs(q.x * (h3 > 0.5 ? 1.0 : -1.0) - q.y * 0.72 + (h1 - 0.5) * 0.45));
        float cap = step(0.45, h3) * (1.0 - smoothstep(0.05, 0.14, abs(abs(q.y) - 0.68))) * step(abs(q.x), 0.45);
        return clamp(max(max(spine, bar), max(diag * 0.85, cap)), 0.0, 1.0);
      }
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float spin = uTime * 0.6;
        float outer = line(r - 0.93, 0.017) + line(r - 0.85, 0.008);
        float inner = line(r - 0.62, 0.011) + line(r - 0.43, 0.008) * 0.75;
        float k = 6.2831853 / max(3.0, uSides);
        float am = mod(ang + spin, k) - k * 0.5;
        float poly = cos(k * 0.5) / max(0.2, cos(am));
        float am2 = mod(ang - spin * 0.85 + k * 0.5, k) - k * 0.5;
        float poly2 = cos(k * 0.5) / max(0.2, cos(am2));
        float star = line(r - 0.82 * poly, 0.012) + line(r - 0.54 * poly2, 0.01) * 0.65;
        // Counter-rotating outer & inner SDF rune glyph rings
        float outSec = (ang - spin * 1.45) / 6.2831853 * max(4.0, uRunes);
        vec2 outUv = vec2((fract(outSec) - 0.5) * 2.0, ((r - 0.66) / 0.16 - 0.5) * 2.0);
        float outerRunes = step(0.65, r) * step(r, 0.83) * fxRuneGlyph(outUv, floor(outSec) + uSides * 7.0);
        float inCount = max(4.0, floor(uRunes * 0.65));
        float inSec = (ang + spin * 1.95) / 6.2831853 * inCount;
        vec2 inUv = vec2((fract(inSec) - 0.5) * 2.0, ((r - 0.45) / 0.14 - 0.5) * 2.0);
        float innerRunes = step(0.44, r) * step(r, 0.60) * fxRuneGlyph(inUv, floor(inSec) + 37.0) * 0.82;
        // Converging radial energy ticks drawn inward toward the caster as charge builds
        float spokes = max(6.0, uSides * 2.0);
        float spA = abs(fract((ang + spin * 0.35) / 6.2831853 * spokes + 0.5) - 0.5);
        float spokeLine = 1.0 - smoothstep(0.018, 0.065, spA);
        float inwardWave = 1.0 - smoothstep(0.06, 0.24, abs(fract(r * 4.2 + uTime * 1.35) - 0.5));
        float ticks = spokeLine * inwardWave * smoothstep(0.12, 0.34, r) * (1.0 - smoothstep(0.68, 0.9, r)) * (0.35 + 0.65 * uProgress);
        // Clockwise charge arc + bright sweeping spark bead right at arcA == uProgress
        float arcA = fract(-ang / 6.2831853 + 0.25);
        float charged = step(arcA, uProgress) * line(r - 0.93, 0.028);
        float arcDelta = fract(uProgress - arcA);
        float arcTail = (1.0 - smoothstep(0.0, 0.14, arcDelta)) * step(arcA, uProgress) * line(r - 0.93, 0.036);
        float headAng = (0.25 - uProgress) * 6.2831853;
        vec2 headPos = vec2(cos(headAng), sin(headAng)) * 0.93;
        float beadDist = length(p - headPos);
        float beadMask = smoothstep(0.0, 0.04, uProgress) * (1.0 - smoothstep(0.985, 1.0, uProgress) * 0.55 + uPulse * 0.55);
        float bead = (exp(-beadDist * beadDist * 420.0) * 1.45 + exp(-beadDist * 18.0) * 0.45) * beadMask;
        float core = exp(-r * r * 9.0) * (0.15 + uProgress * 0.6 + uPulse);
        float m = outer * 0.78 + inner * 0.58 + star * 0.68 + (outerRunes + innerRunes) * 0.62 + ticks * 0.7 + charged * 1.15 + arcTail * 0.55;
        vec3 col = mix(uMid, uCore, clamp(charged * 0.65 + arcTail * 0.6 + ticks * 0.45 + uPulse * 0.3, 0.0, 1.0)) * m
                 + uCore * bead * 1.25 + uMid * core * 0.5;
        col *= uOpacity * (1.0 + uPulse * 0.5);
        if (max(col.r, max(col.g, col.b)) < 0.003) discard;
        gl_FragColor = fxGlow(col, uMid);
        ${TAIL}
      }`,
    transparent: true, forceSinglePass: true, depthWrite: false, ...GLOW, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

/**
 * Body shell for status readability: a fresnel envelope fitted to the body capsule.
 * uMode: 0 ice, 1 shield (hex lattice), 2 miasma, 3 heat, 4 wet sheen, 5 glow.
 */
export function shellMaterial() {
  return new ShaderMaterial({
    name: 'FxStatusShell',
    uniforms: { uColor: v3(), uCore: v3(), uMode: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      void main() {
        vObj = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uColor; uniform vec3 uCore; uniform float uMode, uTime, uOpacity;
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      ${NOISE}
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float fres = pow(f, 2.4);
        int m = int(uMode + 0.5);
        vec2 q = vec2(atan(vObj.z, vObj.x) * 1.6, vObj.y * 2.2);
        float v = fres;
        if (m == 0) {        // ice: faceted crystalline sheen with glints
          float facets = abs(fract(fxNoise(q * 3.0) * 4.0) - 0.5) * 2.0;
          float glint = pow(fxNoise(q * 9.0 + uTime * 0.3), 12.0) * 3.0;
          v = fres * (0.35 + 0.75 * facets * facets) + glint * fres;
        } else if (m == 1) { // shield: hex lattice ripple
          vec2 h = q * vec2(3.0, 3.4); vec2 g = abs(fract(h + vec2(0.5 * floor(h.y), 0.0)) - 0.5);
          float hex = smoothstep(0.42, 0.5, max(g.x, g.y));
          float wave = 0.5 + 0.5 * sin(vObj.y * 6.0 - uTime * 3.0);
          v = fres * 0.9 + hex * (0.25 + 0.35 * wave) * (0.3 + fres);
        } else if (m == 2) { // miasma: drifting sick haze
          v = fres * 0.45 + smoothstep(0.55, 0.9, fxFbm(q * 1.5 + vec2(0.0, -uTime * 0.5))) * 0.3 * (0.3 + fres);
        } else if (m == 3) { // heat: licking flame tongues climbing the silhouette
          float tongues = fxFbm(vec2(q.x * 2.0, q.y * 1.2 - uTime * 2.4));
          v = fres * smoothstep(0.35, 0.8, tongues) * 1.4 * (1.0 - smoothstep(0.2, 1.0, vObj.y));
        } else if (m == 4) { // wet: thin glossy sheen with running streaks
          float run = smoothstep(0.7, 1.0, fxNoise(vec2(q.x * 6.0, q.y * 0.6 + uTime * 0.8)));
          v = fres * 0.45 + run * fres * 0.6;
        } else {             // glow: overcharged rim pulse
          v = fres * (0.7 + 0.3 * sin(uTime * 6.0));
        }
        vec3 col = mix(uColor, uCore, clamp(v * v, 0.0, 1.0)) * v * uOpacity;
        if (max(col.r, max(col.g, col.b)) < 0.003) discard;
        gl_FragColor = fxGlow(col);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, ...GLOW, side: DoubleSide,
  });
}

/**
 * Screen-space distortion writer (render layer 2, read by the DistortionShader pass in
 * postprocessing.js): RG = offset around 0.5, B = strength, A = coverage. uMode 0 = pressure ring,
 * 1 = rising heat haze.
 */
export function distortionMaterial() {
  return new ShaderMaterial({
    name: 'FxDistortion',
    uniforms: { uFront: { value: 0 }, uStrength: { value: 0 }, uMode: { value: 0 }, uTime: { value: 0 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`
      uniform float uFront, uStrength, uMode, uTime;
      varying vec2 vUv; varying float vLens;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0 || r < 0.001) discard;
        vec2 offset; float window;
        if (uMode < 0.5) {
          float d = r - uFront;
          window = exp(-(d * d) / 0.012) * (1.0 - smoothstep(0.8, 1.0, r));
          offset = (p / r) * sin(d * 40.0);
        } else {
          window = (1.0 - smoothstep(0.3, 1.0, r));
          float nx = fxNoise(vec2(p.x * 4.0, p.y * 3.0 - uTime * 3.0)) - 0.5;
          float ny = fxNoise(vec2(p.x * 4.0 + 7.0, p.y * 3.0 - uTime * 3.5)) - 0.5;
          offset = vec2(nx, ny) * 2.0;
        }
        if (window < 0.004) discard;
        gl_FragColor = vec4(offset * 0.5 + 0.5, uStrength * window, window);
      }`,
    transparent: true, forceSinglePass: true, depthWrite: false, depthTest: false, blending: NormalBlending, side: DoubleSide, toneMapped: false,
  });
}

/** Additive point sprites: embers, motes, droplets, shards, leaves, bubbles (shape attribute). */
export function glowPointsMaterial() {
  return new ShaderMaterial({
    name: 'FxGlowPoints',
    uniforms: { uPale: PALE, uPixel: { value: 600 } },
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute float aSize; attribute float aShape; attribute float aSeed;
      uniform float uPixel;
      varying vec3 vColor; varying float vShape; varying float vSeed;
      void main() {
        vColor = aColor * smoothstep(0.6, 2.4, -(modelViewMatrix * vec4(position, 1.0)).z); vShape = aShape; vSeed = aSeed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize <= 0.0 ? 0.0 : clamp(aSize * uPixel / max(0.3, -mv.z), 1.5, 72.0);
      }`,
    fragmentShader: /* glsl */`${COVER}
      varying vec3 vColor; varying float vShape; varying float vSeed;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float ca = cos(vSeed * 6.2831853), sa = sin(vSeed * 6.2831853);
        vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
        float r = length(p), m;
        int s = int(vShape + 0.5);
        if (s == 0) m = exp(-r * r * 5.0) * (1.0 - r) + exp(-r * r * 40.0);          // ember / mote
        else if (s == 1) m = (1.0 - smoothstep(0.6, 1.0, r)) * (0.55 + 0.45 * (1.0 - smoothstep(0.0, 0.6, length(p + vec2(0.3, -0.3))))); // droplet
        else if (s == 2) m = (1.0 - smoothstep(0.75, 1.0, abs(q.x) * 2.6 + abs(q.y)));          // shard sliver
        else if (s == 4) m = (1.0 - smoothstep(0.8, 1.0, length(q * vec2(2.2, 1.0))));          // leaf
        else if (s == 5) m = (1.0 - smoothstep(0.0, 0.2, abs(r - 0.75))) + exp(-r * r * 30.0) * 0.3; // bubble ring
        else m = (1.0 - smoothstep(0.7, 1.0, r));
        if (r > 1.0 || m < 0.01) discard;
        gl_FragColor = fxGlow(vColor * m);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, ...GLOW,
  });
}

/** Alpha-blended point sprites: dust, smoke, mist, rock chunks (shape 3). */
export function softPointsMaterial() {
  return new ShaderMaterial({
    name: 'FxSoftPoints',
    uniforms: { uPixel: { value: 600 } },
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute float aSize; attribute float aShape; attribute float aSeed; attribute float aAlpha;
      uniform float uPixel;
      varying vec3 vColor; varying float vShape; varying float vSeed; varying float vAlpha;
      void main() {
        vColor = aColor; vShape = aShape; vSeed = aSeed; vAlpha = aAlpha * smoothstep(0.6, 2.4, -(modelViewMatrix * vec4(position, 1.0)).z);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize <= 0.0 ? 0.0 : clamp(aSize * uPixel / max(0.3, -mv.z), 1.5, 96.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vShape; varying float vSeed; varying float vAlpha;
      ${NOISE}
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float a; vec3 col = vColor;
        if (vShape > 2.5 && vShape < 3.5) {        // rock chunk: hard faceted silhouette, top-lit
          float ang = atan(p.y, p.x) + vSeed * 6.28;
          float rad = 0.62 + 0.25 * fxNoise(vec2(ang * 1.3, vSeed * 11.0));
          a = 1.0 - smoothstep(rad - 0.02, rad + 0.06, r);
          col *= 0.7 + 0.5 * clamp(-p.y * 0.8 + 0.4, 0.0, 1.0);
        } else {                                  // smoke / dust puff
          float n = fxNoise(p * 2.5 + vSeed * 13.0);
          a = (1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.5)) * 0.75;
        }
        a *= vAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
        ${TAIL}
      }`,
    transparent: true, depthWrite: false, blending: NormalBlending,
  });
}

/** Camera-facing spark streak quads (head hot-core -> cooling elemental tail). */
export function streakMaterial() {
  return new ShaderMaterial({
    name: 'FxStreaks',
    uniforms: { uPale: PALE, uCore: { value: new Vector3(1.65, 1.6, 1.5) }, uMid: { value: new Vector3(0.76, 0.72, 0.7) } },
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute vec2 aQuad;
      varying vec3 vColor; varying vec2 vQuad;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vColor = aColor * smoothstep(0.6, 2.4, -mv.z); vQuad = aQuad; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uCore; uniform vec3 uMid;
      varying vec3 vColor; varying vec2 vQuad;
      void main() {
        float across = clamp(1.0 - abs(vQuad.y), 0.0, 1.0);
        float along = clamp(vQuad.x, 0.0, 1.0);
        float lum = max(vColor.r, max(vColor.g, vColor.b));
        if (lum < 0.002) discard;
        float coreLine = across * across;
        float head = smoothstep(0.32, 1.0, along);
        float tipCore = smoothstep(0.6, 0.98, along) * smoothstep(0.25, 0.95, across);
        vec3 tailCol = vColor * uMid;
        vec3 hotCol = mix(vColor * 1.25, uCore * lum, 0.52 * tipCore);
        vec3 col = mix(tailCol, hotCol, head);
        float m = coreLine * (0.18 + 0.82 * pow(along, 0.75)) + tipCore * 0.45;
        if (m < 0.01) discard;
        gl_FragColor = fxGlow(col * m, vColor);
        ${TAIL}
      }`,
    transparent: true, forceSinglePass: true, depthWrite: false, ...GLOW, side: DoubleSide,
  });
}

/** Status lightning arcs (line segments with per-vertex HDR colour). */
export function arcMaterial() {
  return new ShaderMaterial({
    name: 'FxArcs',
    uniforms: { uPale: PALE, uOpacity: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aColor; varying vec3 vColor;
      void main() { vColor = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${COVER}
      uniform float uOpacity; varying vec3 vColor;
      void main() { gl_FragColor = fxGlow(vColor * uOpacity); ${TAIL} }`,
    transparent: true, depthWrite: false, ...GLOW,
  });
}
