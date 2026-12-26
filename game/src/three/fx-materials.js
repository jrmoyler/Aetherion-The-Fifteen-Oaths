// Shader materials for the action-FX layer. Every emissive output is clamped in-shader to the FX HDR
// ceiling (2.0, under the 2.4 bloom-input cap) so cores stay hot without whiting out the frame.
// Programs are shared: each factory returns a new ShaderMaterial with the same source, which three
// compiles once and reuses, so pooled meshes never trigger a compile after the first use.
import { CustomBlending, DoubleSide, NormalBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, ZeroFactor } from 'three';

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
const GLOW = { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor };
const COVER = /* glsl */`
  vec4 fxGlow(vec3 c) { c = min(c, vec3(2.0)); return vec4(c, min(0.82, max(c.r, max(c.g, c.b)) * 0.85)); }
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

/** Ground shock ring: a thin hot wavefront with a soft trailing band, broken up by noise. */
export function ringMaterial() {
  return new ShaderMaterial({
    name: 'FxShockRing',
    uniforms: { uCore: v3(), uRim: v3(), uFront: { value: 0 }, uWidth: { value: 0.08 }, uOpacity: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uCore; uniform vec3 uRim; uniform float uFront, uWidth, uOpacity, uSeed;
      varying vec2 vUv; varying float vLens;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float d = r - uFront;
        float w = d > 0.0 ? uWidth : uWidth * 2.2;
        float band = exp(-(d * d) / (w * w)) * (d > 0.0 ? 1.0 : 0.4);
        float ang = atan(p.y, p.x);
        float breakup = 0.55 + 0.45 * fxNoise(vec2(ang * 5.0 + uSeed, uFront * 6.0));
        band *= breakup * (1.0 - smoothstep(0.85, 1.0, r));
        vec3 col = mix(uRim, uCore, pow(band, 4.0) * 0.8) * band * uOpacity * 0.7 * vLens;
        if (band * uOpacity < 0.003) discard;
        gl_FragColor = fxGlow(col);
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
        } else if (v == 3) { // cracks: radial fractures and a crushed centre
          float cr = pow(1.0 - abs(sin(ang * 4.5 + n * 4.0 + uSeed)), 26.0) * (1.0 - smoothstep(0.25, 1.0, r));
          float ring = pow(1.0 - abs(fract(r * 2.6 + n * 0.6) * 2.0 - 1.0), 18.0) * step(r, 0.8);
          col = vec3(0.03, 0.025, 0.02); a = max(cr, ring * 0.7) * 0.9 + (1.0 - smoothstep(0.0, 0.4, r)) * 0.45 * edge;
          hot = cr * (1.0 - smoothstep(0.0, 0.6, r)) * uHot;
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

/** Casting sigil under the caster: rings, a polygon star, rune ticks and a charge arc. */
export function sigilMaterial() {
  return new ShaderMaterial({
    name: 'FxSigil',
    uniforms: { uCore: v3(), uMid: v3(), uProgress: { value: 0 }, uTime: { value: 0 }, uSides: { value: 6 }, uRunes: { value: 12 }, uOpacity: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: UV_VERTEX,
    fragmentShader: /* glsl */`${COVER}
      uniform vec3 uCore; uniform vec3 uMid;
      uniform float uProgress, uTime, uSides, uRunes, uOpacity, uPulse;
      varying vec2 vUv; varying float vLens;
      ${NOISE}
      float line(float d, float w) { return 1.0 - smoothstep(0.0, max(w, fwidth(d)), abs(d)); }
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float spin = uTime * 0.6;
        float outer = line(r - 0.93, 0.018) + line(r - 0.86, 0.008);
        float inner = line(r - 0.58, 0.012);
        float k = 6.2831853 / uSides;
        float am = mod(ang + spin, k) - k * 0.5;
        float poly = cos(k * 0.5) / max(0.2, cos(am));
        float star = line(r - 0.82 * poly, 0.012) + line(r - 0.5 * poly, 0.01) * 0.6;
        float runeA = fract((ang - spin * 1.7) / 6.2831853 * uRunes);
        float rune = step(0.25, runeA) * step(runeA, 0.7) * step(0.67, r) * step(r, 0.8)
                   * step(0.35, fxNoise(vec2(floor((ang - spin * 1.7) / 6.2831853 * uRunes) * 3.1, floor(r * 30.0))));
        // the charge arc fills clockwise from the front as the cast winds up
        float arcA = fract(-ang / 6.2831853 + 0.25);
        float charged = step(arcA, uProgress) * line(r - 0.93, 0.03);
        float core = exp(-r * r * 9.0) * (0.15 + uProgress * 0.6 + uPulse);
        float m = outer * 0.8 + inner * 0.6 + star * 0.7 + rune * 0.55 + charged * 1.2;
        vec3 col = mix(uMid, uCore, clamp(charged * 0.7 + uPulse * 0.3, 0.0, 1.0)) * m + uMid * core * 0.5;
        col *= uOpacity * (1.0 + uPulse * 0.5);
        if (max(col.r, max(col.g, col.b)) < 0.003) discard;
        gl_FragColor = fxGlow(col);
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
    uniforms: { uPixel: { value: 600 } },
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

/** Camera-facing spark streak quads (head hot, tail cooling). */
export function streakMaterial() {
  return new ShaderMaterial({
    name: 'FxStreaks',
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute vec2 aQuad;
      varying vec3 vColor; varying vec2 vQuad;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vColor = aColor * smoothstep(0.6, 2.4, -mv.z); vQuad = aQuad; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`${COVER}
      varying vec3 vColor; varying vec2 vQuad;
      void main() {
        float across = 1.0 - abs(vQuad.y);
        float m = across * across * (0.25 + 0.75 * vQuad.x);
        if (m < 0.01) discard;
        gl_FragColor = fxGlow(vColor * m);
        ${TAIL}
      }`,
    transparent: true, forceSinglePass: true, depthWrite: false, ...GLOW, side: DoubleSide,
  });
}

/** Status lightning arcs (line segments with per-vertex HDR colour). */
export function arcMaterial() {
  return new ShaderMaterial({
    name: 'FxArcs',
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec3 aColor; varying vec3 vColor;
      void main() { vColor = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${COVER}
      uniform float uOpacity; varying vec3 vColor;
      void main() { gl_FragColor = fxGlow(vColor * uOpacity); ${TAIL} }`,
    transparent: true, depthWrite: false, ...GLOW,
  });
}
