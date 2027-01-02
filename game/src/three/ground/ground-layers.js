import { detailSurface } from '../surfaceScans.js';
// What the ground is made of, up close: six tileable surfaces baked at load into two texture arrays.
//   colour array   albedo relative to the surface's mean (0.5 = unchanged) and height in alpha
//   relief array   slope in rg, contact shade in b, roughness in a
// The realm's own painted colour multiplies the first, so palettes stay exactly where the realms put them.
import * as THREE from 'three';
import { PATTERN_GLSL, PATTERN_MAIN, PRINT_MAIN } from './pattern.js';
import { PRINT_GLSL } from './prints.js';
import { SHADE_GLSL } from './shade.js';
import { noise, fbm, cells } from '../flora/bark.js';
import { leafPath, nrm, rng } from '../flora/leaf-atlas.js';

export const LAYERS = Object.freeze({ litter: 0, turf: 1, gravel: 2, sand: 3, rock: 4, snow: 5 });
/** Metres each surface spans before it repeats. */
export const SPAN = Object.freeze([2.6, 2.1, 2.4, 2.8, 5.2, 4.5]);
const S = THREE.MathUtils.smoothstep;

// Surfaces that are a pile of separate things are painted; the rest are height fields.
function painted(N, draw, seed) {
  const sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); }), [g, n] = sheets, r = rng(seed);
  g.fillStyle = '#3f352a'; g.fillRect(0, 0, N, N); n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, N, N);
  // Everything is drawn at its wrapped positions too, so the edges meet.
  draw((x, y, reach, paint) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -reach && x + ox < N + reach && y + oy > -reach && y + oy < N + reach) paint(g, n, x + ox, y + oy); }, r, N / 512);
  return sheets.map((c) => c.getImageData(0, 0, N, N).data);
}
const PAINTED = {
  litter(at, r, k) {
    for (let i = 0; i < 1500; i++) {
      const x = r() * 512 * k, y = r() * 512 * k, a = r() * 6.28, len = (18 + r() * 26) * k, h = 18 + r() * 26, s = 22 + r() * 34, l = (12 + r() * 27) * (.55 + .5 * i / 1500), tx = (r() - .5) * 1.3, ty = (r() - .5) * 1.3, shape = r() < .45 ? 'lobed' : 'ovate';
      at(x, y, len, (g, n, px, py) => { g.fillStyle = 'rgba(8,5,3,.45)'; leafPath(g, shape, px + 2 * k, py + 3 * k, a, len); g.fill(); g.fillStyle = `hsl(${h},${s}%,${l}%)`; leafPath(g, shape, px, py, a, len); g.fill(); g.strokeStyle = `hsla(${h},${s}%,${l * 1.5}%,.5)`; g.lineWidth = k; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke(); n.fillStyle = nrm(tx, ty); leafPath(n, shape, px, py, a, len); n.fill(); });
      if (i % 26 === 0) { const L = (50 + r() * 90) * k; at(x, y, L, (g, n, px, py) => { const ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L; for (const [c, w, o] of [['rgba(6,4,2,.5)', 5, 3], ['#4c3d2e', 3.4, 0], ['#75624c', 1.2, -.8]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(px, py + o * k); g.lineTo(ex, ey + o * k); g.stroke(); } n.strokeStyle = nrm(-Math.sin(a) * .8, Math.cos(a) * .8); n.lineWidth = 3 * k; n.beginPath(); n.moveTo(px, py); n.lineTo(ex, ey); n.stroke(); }); }
    }
  },
  turf(at, r, k) {
    for (let i = 0; i < 9000; i++) {
      const x = r() * 512 * k, y = r() * 512 * k, a = r() * 6.28, len = (10 + r() * 24) * k, dry = r() < .22, d = i / 9000, l = (13 + r() * 20) * (.4 + .7 * d), bend = (r() - .5) * 1.4;
      at(x, y, len, (g, n, px, py) => { const mx = px + Math.cos(a) * len * .5, my = py + Math.sin(a) * len * .5, ex = mx + Math.cos(a + bend) * len * .5, ey = my + Math.sin(a + bend) * len * .5; g.strokeStyle = dry ? `hsl(44,30%,${l * 1.35}%)` : `hsl(${78 + r() * 26},34%,${l}%)`; g.lineWidth = (1.5 + r() * 1.3) * k; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(mx, my, ex, ey); g.stroke(); n.strokeStyle = nrm(-Math.sin(a) * (r() - .5) * 2.2, Math.cos(a) * (r() - .5) * 2.2); n.lineWidth = g.lineWidth; n.beginPath(); n.moveTo(px, py); n.quadraticCurveTo(mx, my, ex, ey); n.stroke(); });
    }
  },
};
// u, v in 0..1 → [height, r, g, b, roughness]
const FIELDS = {
  gravel(u, v) {
    const w = (fbm(u, v, 6, 6, 61, 3) - .5) * .05; let h = fbm(u, v, 24, 24, 62, 3) * .22, tone = .34 + h * .5, hue = 0;
    for (const [p, amp, seed] of [[34, .3, 63], [17, .5, 64], [8, .8, 65]]) { const [e, id] = cells(u + w, v - w, p, p, seed); if (id < (p === 34 ? .8 : p === 17 ? .5 : .3)) { const dome = S(e, .06, .5) * amp; if (dome > h * .8) { h = Math.max(h, dome + .12); tone = (.42 + id * .9 * (p === 34 ? .6 : 1)) * (.62 + .5 * S(e, .02, .3)) * (.9 + .2 * fbm(u, v, 40, 40, 66, 2)); hue = (id * 7) % 1 - .5; } } }
    return [h, tone * (1 + hue * .16), tone, tone * (1 - hue * .2), .9];
  },
  sand(u, v) {
    // Grain and small unevenness only: the ripples are the wind's (pattern.js) and would repeat if they were baked in here.
    const g = hashGrain(u, v), h = .05 + fbm(u, v, 10, 10, 72, 4) * .3 + g * .05;
    const t = .5 + (h - .2) * .3 + (g - .5) * .2; return [h, t * 1.01, t, t * .98, .92];
  },
  rock(u, v) {
    // Broken faces stepping against each other, a few deep fractures, and the grain of the stone itself. Cracks come and
    // go along their length: an unbroken net of them reads as dried mud.
    const wx = (fbm(u, v, 3, 3, 81, 5) - .5) * .34, wy = (fbm(u, v, 3, 3, 82, 5) - .5) * .34, [e, id] = cells(u + wx, v + wy, 3, 7, 83), [e2, id2] = cells(u + wx * .8, v + wy * .8, 7, 17, 84), body = fbm(u + wx * .3, v, 4, 6, 85, 6), grain = fbm(u, v, 40, 48, 88, 3), here = S(fbm(u, v, 3, 3, 87, 3), .42, .62);
    const deep = (1 - S(e, 0, .07)) * here, hair = (1 - S(e2, 0, .05)) * (1 - here) * .5, h = id * .3 + id2 * .13 + body * .5 + grain * .1 - deep * .3 - hair * .12;
    const lichen = S(fbm(u, v, 7, 7, 86, 4), .58, .7), t = (.27 + body * .42 + grain * .14) * (1 - deep * .5) * (1 - hair * .3) + id * .07 + id2 * .05;
    return [h, t * (1 + lichen * .1), t * (1 + lichen * .16), t * (1 - lichen * .08), .86];
  },
  snow(u, v) { const h = fbm(u, v, 3, 4, 91, 5) * .6 + fbm(u, v, 26, 26, 92, 2) * .06, t = .5 + (h - .32) * .14; return [h, t * .985, t, t * 1.02, .62]; },
};
const hashGrain = (u, v) => noise(u, v, 256, 256, 77);
const DEPTH = { gravel: 2.6, sand: 3.4, rock: 5.5, snow: 4 };

let cached = null;
export function groundLayers(N = 512) {
  if (cached?.colour.image.width === N) return cached;
  const names = Object.keys(LAYERS), colour = new Uint8Array(N * N * 4 * names.length), relief = new Uint8Array(N * N * 4 * names.length);
  names.forEach((name, layer) => {
    const at = layer * N * N * 4, albedo = new Float32Array(N * N * 3), height = new Float32Array(N * N), mean = [0, 0, 0]; let rough = .95;
    if (PAINTED[name]) {
      const [c, n] = painted(N, PAINTED[name], 5 + layer);
      for (let i = 0; i < N * N; i++) { for (let k = 0; k < 3; k++) albedo[i * 3 + k] = (c[i * 4 + k] / 255) ** 2.2; height[i] = Math.min(1, (c[i * 4] + c[i * 4 + 1]) / 300); relief[at + i * 4] = n[i * 4]; relief[at + i * 4 + 1] = 255 - n[i * 4 + 1]; relief[at + i * 4 + 2] = 255 * Math.min(1, .35 + height[i] * 1.1); relief[at + i * 4 + 3] = 235; }
    } else {
      const field = FIELDS[name], depth = DEPTH[name] * N / 512;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, [h, r, g, b, q] = field(x / N, y / N); height[i] = h; albedo.set([r, g, b], i * 3); rough = q; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const H = (a, b) => height[(b + N) % N * N + (a + N) % N], dx = (H(x - 1, y) - H(x + 1, y)) * depth * 3, dy = (H(x, y - 1) - H(x, y + 1)) * depth * 3, k = 1 / Math.hypot(dx, dy, 1), i = at + (y * N + x) * 4, around = (H(x - 5, y) + H(x + 5, y) + H(x, y - 5) + H(x, y + 5)) / 4;
        relief[i] = 127.5 + 127.5 * dx * k; relief[i + 1] = 127.5 + 127.5 * dy * k; relief[i + 2] = 255 * Math.min(1, Math.max(.3, 1 - (around - H(x, y)) * 2.6)); relief[i + 3] = 255 * rough;
      }
    }
    for (let i = 0; i < N * N * 3; i++) mean[i % 3] += albedo[i] / (N * N);
    const grey = (mean[0] + mean[1] + mean[2]) / 3;
    for (let i = 0; i < N * N; i++) { for (let k = 0; k < 3; k++) colour[at + i * 4 + k] = Math.min(255, 127.5 * (albedo[i * 3 + k] / (PAINTED[name] ? mean[k] : grey))); colour[at + i * 4 + 3] = 255 * Math.min(1, height[i]); }
  });
  const texture = (data) => { const t = new THREE.DataArrayTexture(data, N, N, names.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  cached = { colour: texture(colour), relief: texture(relief) };
  detailSurface('bank', cached.colour, cached.relief, null, .72, LAYERS.rock);
  detailSurface('bank', cached.colour, cached.relief, null, .33, LAYERS.gravel);
  return cached;
}

// [open ground, ground under growth] per realm, and how deep the relief is lit.
const { litter, turf, gravel, sand, rock, snow } = LAYERS;
export const REALM_SOIL = Object.freeze({
  volcanic: [rock, gravel, 1.1], glacial: [gravel, snow, .8], alpine: [gravel, turf, 1], coast: [sand, turf, .9], canyon: [sand, gravel, 1], cliffs: [gravel, turf, 1], forest: [litter, litter, 1],
  marsh: [turf, turf, 1], meadow: [turf, turf, 1], highland: [gravel, turf, 1], badlands: [sand, gravel, 1.1], crimson: [litter, turf, 1], terraces: [gravel, turf, 1], plateau: [sand, turf, 1], industrial: [gravel, turf, 1],
});

export const GROUND_GLSL = /* glsl */`
uniform highp sampler2DArray uSoilColour, uSoilRelief; uniform vec3 uSoil[SOILS]; uniform float uSoilSpan[6]; varying float vTurf;
vec3 groundLift = vec3(0.); float soilRough = 1., stillWater = 0., swardFar = 0.;
// One surface at p metres. Two offset copies trade places along a slow noise, so the repeat never lines up.
void soil(int layer, vec2 p, out vec4 c, out vec4 r) {
  vec2 uv = p / uSoilSpan[layer], dx = dFdx(uv), dy = dFdy(uv); float l = float(layer);
  #ifdef SOIL_PLAIN
    // One read, so the sheet itself is drawn out of square by a slow noise: no row of it lines up with the next.
    uv += (vec2(tvn(p * .17 + 3.), tvn(p * .17 + 40.)) - .5) * .9;
    c = texture(uSoilColour, vec3(uv, l)); r = texture(uSoilRelief, vec3(uv, l));
  #else
    float k = tvn(p * .43 + l * 7.) * 6., i = floor(k), f = k - i; vec2 a = sin(vec2(3., 7.) * i), b = sin(vec2(3., 7.) * (i + 1.));
    vec4 c0 = textureGrad(uSoilColour, vec3(uv + a, l), dx, dy), c1 = textureGrad(uSoilColour, vec3(uv + b, l), dx, dy);
    f = smoothstep(.25, .75, f + (c1.a - c0.a) * .35);
    c = mix(c0, c1, f); r = mix(textureGrad(uSoilRelief, vec3(uv + a, l), dx, dy), textureGrad(uSoilRelief, vec3(uv + b, l), dx, dy), f);
  #endif
}
${PATTERN_GLSL}${PRINT_GLSL}${SHADE_GLSL}
uniform vec3 uSunWorld;`;
/** Runs once colour is settled: multiplies in the surface under foot and leaves its slope for the normal. */
export const GROUND_COLOUR = /* glsl */`
{
  vec3 kindOf = uSoil[int(vBtRealm + .5)]; vec4 c, r, c2, r2; float far = length(vViewPosition);
  float road = clamp(max(trackAt(vWP.xz), vGroundMask.y * .6), 0., 1.), grown = smoothstep(.12, .6, vTurf + (n2 - .5) * .3) * (1. - road);
  // Ground painted green is turf even where no blade is planted; pebbles in that colour are green cobbles.
  grown = max(grown, smoothstep(.1, .3, (vColor.g - max(vColor.r, vColor.b)) / (vColor.g + .001)) * (1. - road));
  // A bank is seen from its side as well as from above, or its grass and gravel smear down it in streaks. Turned a quarter,
  // so that wind ripples run across a dune's face and not down it.
  vec3 face = pow(abs(normalize(vWN)), vec3(4.)); face.y *= 1.6; face /= face.x + face.y + face.z; bool bank = face.y < .88; vec2 side = face.x > face.z ? vWP.zy : vWP.xy; float lean = smoothstep(.12, .6, 1. - face.y);
  soil(int(kindOf.x), vWP.xz, c, r); if (bank) { soil(int(kindOf.x), side.yx, c2, r2); c = mix(c, c2, lean); r = mix(r, r2, lean); }
  if (kindOf.y != kindOf.x && grown > .01) { soil(int(kindOf.y), vWP.xz, c2, r2); if (bank) { vec4 c3, r3; soil(int(kindOf.y), side.yx, c3, r3); c2 = mix(c2, c3, lean); r2 = mix(r2, r3, lean); } float t = smoothstep(.35, .65, grown + (c2.a - c.a) * .3); c = mix(c, c2, t); r = mix(r, r2, t); }
  if (road > .2) { soil(2, vWP.xz * 1.35, c2, r2); float t = smoothstep(.2, .6, road + (c2.a - .4) * .3); c = mix(c, mix(vec4(.5, .5, .5, c2.a), c2, .55 - .42 * slabbed), t); r = mix(r, r2, t); }
  float snowy = max(uTF.x * smoothstep(.36, .6, min(vColor.r, vColor.b)) * (1. - road), sSnow);
  if (snowy > .01) { soil(5, vWP.xz, c2, r2); float t = smoothstep(.3, .7, snowy + (c2.a - c.a) * .3); c = mix(c, c2, t); r = mix(r, r2, t); }
  ${PATTERN_MAIN}
  vec2 slopeXZ = (r.xy * 2. - 1.); vec3 lift = vec3(slopeXZ.x, 0., slopeXZ.y) * (1. - .6 * slabbed) + vec3(slabLift.x, 0., slabLift.y) + vec3(pat.lean.x, 0., pat.lean.y);
  if (rk > .01) { // cliffs take the rock from the side they face
    vec3 an = pow(abs(normalize(vWN)), vec3(5.)); an /= an.x + an.y + an.z; vec4 cr = vec4(0.), rr = vec4(0.); vec3 lr = vec3(0.);
    if (an.x > .06) { soil(4, vWP.zy, c2, r2); cr += c2 * an.x; rr += r2 * an.x; lr += vec3(0., r2.y * 2. - 1., r2.x * 2. - 1.) * an.x; }
    if (an.z > .06) { soil(4, vWP.xy, c2, r2); cr += c2 * an.z; rr += r2 * an.z; lr += vec3(r2.x * 2. - 1., r2.y * 2. - 1., 0.) * an.z; }
    if (an.y > .06) { soil(4, vWP.xz, c2, r2); cr += c2 * an.y; rr += r2 * an.y; lr += vec3(r2.x * 2. - 1., 0., r2.y * 2. - 1.) * an.y; }
    #ifndef SOIL_PLAIN // the face as a whole: joints and stained bays three times the size, and beds that sag as they cross it
    vec4 slab = texture(uSoilColour, vec3(side / 16.1, 4.), 2.); float sag = vTrueY + (slab.a - .5) * 2.2 + 2.2 * sin(vWP.x * .031 + 1.) + 2. * sin(vWP.z * .027);
    cr.rgb *= clamp(slab.rgb * 2., .4, 1.7) * (1. + .16 * (sin(sag * .83) * .5 + sin(sag * 1.97 + 2.) * .3 + sin(sag * .21 + 4.) * .7)); rr.z *= mix(1., slab.a * 1.6, .35);
    #endif
    float t = smoothstep(.3, .7, rk + (cr.a - .5) * .3); c = mix(c, cr, t); r = mix(r, rr, t); lift = mix(lift, lr * 1.25, t);
  }
  // Between standing blades lies thatch in their shade, not a bright carpet of cut ones. Where the blades thin out it
  // comes back into the light, and tufts of light and shade drawn on the ground itself carry the field to the horizon.
  float sward = smoothstep(.15, .7, vTurf) * (1. - road) * (1. - snowy) * (1. - rk); c.rgb *= mix(vec3(1.), mix(ROOT_SHADE, vec3(1.), .3), shadeDepth(vTurf, far) * sward);
  { float wide_ = max(length(dFdx(vWP.xz)), length(dFdy(vWP.xz))), tufts = (n1 - .5) * (1. - smoothstep(.25, .7, wide_)) + (n2 - .5) * .8 * (1. - smoothstep(.05, .16, wide_));
    swardFar = sward * smoothstep(uGrassReach.x, uGrassReach.y, far); c.rgb *= mix(vec3(1.), vec3(1.) + tufts * vec3(.95, .8, .55), swardFar); }
  // The same surfaces at boulder scale keep hillsides from going flat once the pebbles have blurred away.
  #ifndef SOIL_PLAIN
  vec4 broad = texture(uSoilColour, vec3(vWP.xz / 31., rk > .5 ? 4. : 2.)); if (bank) broad = mix(broad, texture(uSoilColour, vec3(side / 31., rk > .5 ? 4. : 2.)), lean); float hill = smoothstep(14., 70., far); c.rgb *= mix(1., .55 + broad.g * .9, hill * .55 * (1. - snowy * .7));
  #endif
  diffuseColor.rgb *= clamp(c.rgb * 2., 0., 2.2) * mix(1., r.z, .55) * pat.tint;
  ${PRINT_MAIN}
  // Water between here and the light takes the reds first, then everything (peat in the marsh, clear sea elsewhere).
  float under = max(0., -vWP.y); if (under > 0.) diffuseColor.rgb *= exp(-under * 1.5 * (int(vBtRealm + .5) == 7 ? vec3(.5, .62, 1.1) : vec3(.42, .1, .07)));
  groundLift = lift * kindOf.z * (1. - smoothstep(60., 260., far)); soilRough = min(soilRough, mix(r.w, .1, pat.gloss));
}`;
