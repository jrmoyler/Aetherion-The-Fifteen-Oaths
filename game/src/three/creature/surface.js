// Surfaces for built anatomy, drawn in the shader: no textures, one program per kit mesh.
//
// Each vertex of a kit says what it is made of (`aLoc.w`, a KIND) and where it sits on its own piece (`aLoc.xyz`: x -1..1
// across, y 0..1 from base to tip, z -1..1 through). From that, and from bind space so nothing swims while the rig moves,
// the fragment shader works out grain, wear on the edges, engraving, print, veins and the energy that runs in lit parts.
//
// The life of a boss (charge of a wind-up, heat of a phase, arrival and death) is a handful of uniforms shared by its
// body skin (bossSkin.js) and its kit, so the whole creature lights, burns in and comes apart as one thing.
import { Color, Vector3 } from 'three';

export const KIND = Object.freeze({ horn: 0, iron: 1, brass: 2, stone: 3, ice: 4, paper: 5, bark: 6, membrane: 7, energy: 8, liquid: 9, gilt: 10, porcelain: 11, cloth: 12, leather: 13, leaf: 14, bone: 15, nothing: 16, scale: 17, chitin: 18 });

/** How a body arrives and leaves. The number is the order in which the pieces of it go (see `lifeCut`). */
export const CUT = Object.freeze({ rise: 0, sink: 1, core: 2, chunks: 3 });

/** Uniforms one creature shares across its materials. Plain creatures keep the defaults for ever. */
export function lifeUniforms(glow = '#ffffff', edge = glow) {
  return { uStrikePulse: { value: 0 }, uStrikeGain: { value: 1 }, uCharge: { value: 0 }, uHeat: { value: 0 }, uFlash: { value: 0 }, uLife: { value: 1 }, uCut: { value: 0 }, uFoot: { value: new Vector3() }, uTall: { value: 3 }, uVein: { value: new Color(glow) }, uBurn: { value: new Color(edge) }, uClock: { value: 0 }, uCalm: { value: 0 }, uForm: { value: new Vector3(1, 1, 1) }, uWell: { value: new Vector3() } };
}

export const NOISE = /* glsl */`
float kHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float kNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(kHash(i), kHash(i + vec3(1., 0., 0.)), f.x), mix(kHash(i + vec3(0., 1., 0.)), kHash(i + vec3(1., 1., 0.)), f.x), f.y),
    mix(mix(kHash(i + vec3(0., 0., 1.)), kHash(i + vec3(1., 0., 1.)), f.x), mix(kHash(i + vec3(0., 1., 1.)), kHash(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
float kRidge(vec3 p, float sharp) { return pow(1. - abs(2. * kNoise(p) - 1.), sharp); }
vec3 kBump(vec3 pos, vec3 n, float h) { vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g); }
float kLine(float d, float w) { float a = fwidth(d) + 1e-5; return 1. - smoothstep(w - a, w + a, d); }
// One invented letter per cell of uv: a stem, a bar and a slanted stroke chosen by the cell's own number.
float kGlyph(vec2 uv, float seed) {
  vec2 c = floor(uv), f = fract(uv) - .5; float px = max(fwidth(uv.x), fwidth(uv.y)); if (px > .6) return .1;
  float a = kHash(vec3(c, seed)), b = kHash(vec3(c.yx, seed + 3.1)), w = .045 + px * .2, m = 0.;
  float box = step(abs(f.x), .36) * step(abs(f.y), .4);
  m = max(m, 1. - smoothstep(w, w + px, abs(f.x - (a - .5) * .5)));
  if (b > .3) m = max(m, 1. - smoothstep(w, w + px, abs(f.y - (b - .6) * .7)));
  if (a > .4) m = max(m, 1. - smoothstep(w, w + px, abs(f.x + f.y * (b > .5 ? 1. : -1.)) * .7));
  if (a < .35) m = max(m, 1. - smoothstep(w, w + px, abs(length(f) - .27)));
  return m * box * mix(1., .16, smoothstep(.12, .5, px)); }
`;

export const LIFE_PARS = /* glsl */`
float kPale(vec3 c) { return 1. - .82 * smoothstep(.22, .62, dot(c, vec3(.3, .6, .1))); }
uniform float uStrikePulse, uStrikeGain, uCharge, uHeat, uFlash, uLife, uCut, uTall, uClock, uCalm; uniform vec3 uFoot, uVein, uBurn;
varying vec3 vLifeW;`;
export const LIFE_VERTEX = /* glsl */`
vLifeW = (modelMatrix * vec4(transformed, 1.)).xyz;`;
/** Project from the world position, drawn in toward uWell by uForm (1 = as posed): how a dying boss is crushed, folded or drained. */
export const liveProject = (vertex) => vertex.replace('#include <common>', '#include <common>\nuniform vec3 uForm, uWell;')
  .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(uWell + (vLifeW - uWell) * uForm, 1.);\ngl_Position = projectionMatrix * mvPosition;');
// Where a point stands in the order of leaving, 0 first. uLife falls from 1 to 0 as the creature goes.
export const LIFE_FRAGMENT = /* glsl */`
float lifeCut() {
  vec3 q = (vLifeW - uFoot) / max(uTall, .1); float h = clamp(q.y, 0., 1.3), n = kNoise(vLifeW * 2.6 / max(uTall * .16, .3)) * .7 + kNoise(vLifeW * 7. / max(uTall * .16, .3)) * .3;
  float o = uCut < .5 ? h * .8 : uCut < 1.5 ? (1.3 - h) * .7 : uCut < 2.5 ? 1. - clamp(length(vec3(q.x, q.y - .5, q.z)) * 1.1, 0., 1.) : kHash(floor(q * 9.) + 3.) * .95;
  return o * .78 + n * .22; }
`;
export const LIFE_CUT = /* glsl */`
float lifeEdge = 0.;
if (uLife < .999) { float gone = (1. - uLife) * 1.12 - .06, at = lifeCut(); if (at < gone) discard; lifeEdge = 1. - smoothstep(0., .075, at - gone); lifeEdge *= smoothstep(0., .04, gone); }`;

const KIT_PARS = /* glsl */`
varying vec4 vLoc; varying vec3 vBind; flat varying float vSeed; uniform float uGrain; uniform vec3 uKitGlow;
${NOISE}`;
/** After <metalnessmap_fragment>: albedo, roughness, metal and height, from the kind of the piece. */
const KIT_SURFACE = /* glsl */`
float kitH = 0., kitLit = 0., kitRim = 0.; vec3 kitTint = uKitGlow;
{
  int kind = int(vLoc.w + .5); if (kind == 9) kitTint = diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, .05)); vec3 p = vBind * uGrain; float t = clamp(vLoc.y, 0., 1.); vec3 base = diffuseColor.rgb;
  float soft = kNoise(p * 3.1 + vSeed), grain = kNoise(p * 21.);
  // Edges: where the smooth normal turns quickly the piece is thin and gets knocked. Flat faces measure zero.
  float turn = length(fwidth(vNormal)) / max(length(fwidth(vViewPosition)), 1e-4);
  float edge = smoothstep(12., 60., turn * uKitSpan) * smoothstep(.25, .6, grain * .55 + soft * .5);
#ifdef KIT_LOW
  base *= kind == 16 ? 0. : .78 + .4 * soft;
  metalnessFactor = kind == 1 || kind == 2 || kind == 10 ? .85 : 0.;
  roughnessFactor = kind == 4 || kind == 9 || kind == 11 || kind == 18 ? .16
    : kind == 1 || kind == 2 || kind == 10 ? .34
    : kind == 7 || kind == 8 || kind == 15 || kind == 17 ? .42
    : kind == 3 || kind == 6 || kind == 12 ? .88 : .70;
  if (kind == 5) base *= 1. - .5 * step(.55, fract(vLoc.y * 9.)) * step(abs(vLoc.x), .7);
#else
  if (kind == 1) {          // forged iron: hammer marks, brushed grain, bright worn edges, rust, engraved runic trim bevels
    float ham = kNoise(p * 9.), brush = kNoise(p * vec3(90., 9., 90.)), rust = smoothstep(.56, .8, soft * .6 + ham * .5) * (1. - edge);
    base *= .62 + .55 * ham + .16 * brush; base = mix(base, vec3(.16, .07, .03) * (.6 + grain), rust * .55);
    base = mix(base, vec3(.62, .6, .57), edge * .8); metalnessFactor = mix(.92, .25, rust * .8); roughnessFactor = clamp(.36 + .22 * brush - .16 * edge + .35 * rust, .16, .9);
    float seam = kLine(abs(abs(vLoc.x) - .7), .025) * step(.12, t) * step(t, .86);
    float rune = kGlyph(vec2(vLoc.x * 5. + 32., t * 14.), vSeed + 2.3) * step(.18, t) * step(t, .82) * step(abs(vLoc.x), .58);
    float trim = max(seam, rune * .85);
    kitH = ham * .55 + brush * .05 - trim; base *= 1. - .55 * trim;
    kitLit = trim * (.10 + .52 * uHeat + 1.05 * uCharge + .78 * uStrikePulse * uStrikeGain);
  } else if (kind == 2) {   // brass and copper: polished high points, verdigris in the hollows, a turned line
    float ver = smoothstep(.5, .78, soft * .7 + grain * .35) * (1. - edge); float turnL = sin(t * 60.) * .5 + .5;
    base *= .8 + .35 * grain; base = mix(base, vec3(.07, .24, .2) * (.7 + .6 * grain), ver * .6); base = mix(base, base * 1.7 + .04, edge * .8);
    metalnessFactor = 1. - ver * .75; roughnessFactor = clamp(.22 + .4 * ver + .12 * grain, .12, .9); kitH = grain * .16 - ver * .2 + turnL * .06;
  } else if (kind == 10) {  // gilt and engraved: a border, a field of script or scrollwork, light in the cut
    float rim = smoothstep(.74, .78, abs(vLoc.x)) + (1. - smoothstep(.05, .08, t)) + smoothstep(.9, .94, t);
    float scroll = kLine(abs(sin(vLoc.x * 7. + sin(t * 15. + vSeed) * 1.6) * .5), .055) * .8, word = kGlyph(vec2(vLoc.x * 7. + 50., t * 24.), vSeed) * .55;
    float cut = (1. - clamp(rim, 0., 1.)) * (abs(vLoc.x) < .34 ? word : scroll);
    base *= .72 + .45 * soft + .2 * grain; base = mix(base, base * .28, cut); base = mix(base, base * 1.5 + .06, max(edge, clamp(rim, 0., 1.) * .4));
    metalnessFactor = .95; roughnessFactor = clamp(.24 + .2 * soft + .3 * cut, .14, .7); kitH = -cut * .3 + rim * .3; kitLit = cut * (.22 + .5 * uHeat + 1.2 * uCharge);
  } else if (kind == 3) {   // stone: chisel planes, grit, pale chipped edge, mineral veins, chiseled runic trim bevels
    float grit = kNoise(p * 46.), vein = kRidge(p * 7. + soft * 1.5 + vSeed, 34.);
    float border = kLine(abs(abs(vLoc.x) - .74), .028) * step(.14, t) * step(t, .86);
    float rune = kGlyph(vec2(vLoc.x * 4.5 + 18., t * 12.), vSeed + 5.7) * step(.18, t) * step(t, .82) * step(abs(vLoc.x), .6);
    float carve = max(vein, max(border * .75, rune * .85));
    base *= .52 + .54 * soft + .38 * grit; base = mix(base, base * 1.85 + .04, edge * .82);
    base = mix(base, base * .42, max(border, rune) * .5); base = mix(base, uKitGlow * .62, vein * .44);
    roughnessFactor = clamp(.90 - .24 * edge, .45, 1.); metalnessFactor = 0.;
    kitH = soft * .65 + grit * .34 - vein * .55 - max(border, rune) * .45;
    kitLit = carve * (.10 + .52 * uHeat + 1.05 * uCharge + .76 * uStrikePulse * uStrikeGain);
  } else if (kind == 4) {   // ice and crystal: deep refractive glacial heart, crisp rim, glowing fracture planes
    float frac = kRidge(p * vec3(5., 3., 5.) + vSeed, 16.), deep = kNoise(p * 2. + normalize(vViewPosition) * 1.5);
    base = mix(base * vec3(.24, .54, .78) * (.55 + .55 * deep), base * 1.24 + .08, t * .52 + .32 * frac); roughnessFactor = .04 + .16 * grain * (1. - t); metalnessFactor = 0.;
    kitH = frac * .42; kitRim = 1.35; kitLit = (1. - t) * (1. - t) * .36 + frac * .34 + t * .08 + uHeat * .14 + uCharge * .6 * (1. - t * .6);
  } else if (kind == 5) {   // paper: laid fibre, foxed edges, lines of script, a rubric, an illuminated corner
    float fibre = kNoise(p * vec3(60., 14., 60.)), side = abs(vLoc.x), marg = (1. - smoothstep(.78, .82, side)) * step(.1, t) * step(t, .9);
    vec2 uv = vec2(vLoc.x * 7. + 50., t * 15.) * (1. + 2. * step(1.5, vLoc.z)); float word = kGlyph(uv, vSeed) * step(.16, kHash(vec3(floor(uv * vec2(.5, 1.)), vSeed))), red = step(.82, kHash(vec3(floor(uv.y), vSeed, 2.)));
    float foxed = smoothstep(.62, 1.02, max(side, abs(t - .5) * 2.) + soft * .2);
    base *= .86 + .2 * fibre; base = mix(base, base * vec3(.62, .45, .28), foxed * .75);
    vec3 ink = mix(vec3(.03, .026, .035), uKitGlow * .45, red); base = mix(base, ink, word * marg * .88);
    base = mix(base, uKitGlow * .4, kLine(abs(max(side * .92, abs(t - .5) * 2.) - .8), .012) * .7);
    roughnessFactor = .84; metalnessFactor = 0.; kitH = fibre * .08; kitLit = word * marg * (red * .3 + uHeat * .5 + uCharge * 1.1);
  } else if (kind == 6) {   // bark: deep furrows along the limb, corky plates, moss on top
    float fur = kRidge(vec3(p.x * 9., p.y * 2.2, p.z * 9.) + soft, 5.), cork = kNoise(p * vec3(30., 9., 30.));
    base *= mix(.6 + .7 * cork, .22, fur); base = mix(base, vec3(.07, .12, .03) * (.6 + cork), smoothstep(.55, .85, soft) * .5); base = mix(base, base * 1.6, edge * .5);
    roughnessFactor = .93; metalnessFactor = 0.; kitH = cork * .5 - fur; kitLit = fur * (.03 + .4 * uHeat + 1. * uCharge) * smoothstep(.4, .9, soft + .2);
  } else if (kind == 7) {   // fin and wing: rays with a thin web between, light through the web, a ragged bright margin
    float ray = abs(fract(vLoc.x * 3.5 + .5) - .5) * 2., rib = smoothstep(.72, .95, ray), web = kNoise(vec3(vLoc.x * 9., t * 16., vSeed));
    base = mix(base * (.75 + .5 * web), base * .35, rib * .8); base = mix(base, uKitGlow * .7, smoothstep(.7, 1., t) * .45);
    roughnessFactor = .34 + .2 * web; metalnessFactor = 0.; kitH = rib * .5 + web * .1; kitRim = .5; kitLit = (smoothstep(.55, 1., t) * .22 + kLine(abs(web - .5), .03) * .2) * (.5 + uHeat + 1.8 * uCharge);
  } else if (kind == 9) {   // a flask: thick rim, a level of lit liquor with bubbles going up, dark glass over it
    float level = .7 + .035 * sin(vBind.x * 22. + uClock * 2.4) , wet = 1. - smoothstep(level - .02, level + .02, t);
    vec3 b = vec3(vLoc.x * 7., t * 9. - uClock * .8, vSeed + floor(vLoc.z * 3.)); float bub = smoothstep(.83, .9, kNoise(b)) * wet;
    base = mix(vec3(.05, .07, .06) + base * .12, base * (.2 + .5 * soft), wet); roughnessFactor = .06; metalnessFactor = 0.; kitRim = 1.;
    kitLit = wet * (.05 + .22 * soft * soft + .4 * bub + .3 * kLine(abs(t - level), .02) + .25 * uHeat + .8 * uCharge) + .04;
  } else if (kind == 11) {  // porcelain: a cool glaze, painted in at the hollows, mended with gold
    float crack = kRidge(p * 3.4 + vSeed, 26.);
    base *= .92 + .12 * soft; base = mix(base, vec3(.62, .4, .12), smoothstep(.3, .7, crack)); metalnessFactor = smoothstep(.3, .7, crack) * .9; roughnessFactor = .16 + .2 * grain * .5;
    kitH = -crack * .4; kitRim = .35; kitLit = crack * (.05 + .6 * uHeat + 1.3 * uCharge);
  } else if (kind == 12) {  // cloth: weave, a woven border, wear toward the hem
    float weave = sin(vBind.x * 900.) * sin(vBind.y * 900.), bord = kLine(abs(abs(vLoc.x) - .8), .05) + kLine(abs(t - .9), .02);
    base *= (.72 + .4 * soft) * mix(1., .55, t * t) * (1. + .05 * weave); base = mix(base, uKitGlow * .5, clamp(bord, 0., 1.) * .8); roughnessFactor = .9; metalnessFactor = 0.; kitH = soft * .3;
    float w = kGlyph(vec2(vLoc.x * 5. + 50., t * 24.), vSeed) * step(abs(vLoc.x), .4) * step(.14, t) * step(t, .84); base = mix(base, uKitGlow * .3, w * .3); kitLit = w * (.03 + .3 * uHeat + .35 * uCharge);
  } else if (kind == 13) {  // tooled leather: pebbled, darker in the creases, a gilt fillet
    float peb = kNoise(p * 60.), fil = kLine(abs(max(abs(vLoc.x), abs(t - .5) * 2.) - .82), .02);
    base *= .6 + .35 * peb + .3 * soft; base = mix(base, vec3(.6, .42, .16), fil); metalnessFactor = fil * .9; roughnessFactor = mix(.62, .3, fil); kitH = peb * .2 - fil * .3; base = mix(base, base * 1.6, edge * .6);
  } else if (kind == 14) {  // leaf: midrib, side veins, sun through the blade
    float rib = kLine(abs(vLoc.x), .05), sv = kLine(abs(fract(t * 6. - abs(vLoc.x) * .9) - .5) * .3, .02) * .6;
    base *= .7 + .5 * soft; base = mix(base, base * 1.8 + .02, max(rib, sv) * .6); base = mix(base, base * vec3(1.5, .8, .4), smoothstep(.75, 1., t + soft * .3) * .5); roughnessFactor = .55; metalnessFactor = 0.; kitH = rib * .3; kitLit = max(rib, sv) * (.02 + .3 * uHeat + uCharge * .9);
  } else if (kind == 15) {  // bone and ivory: pores, yellowed roots, hairlines
    float pore = smoothstep(.62, .8, kNoise(p * 70.)), hair = kRidge(p * vec3(12., 2., 12.), 20.);
    base *= mix(.5, 1.05, smoothstep(0., .5, t)) * (.86 + .2 * soft) * (1. - .35 * pore - .4 * hair); roughnessFactor = .46 + .2 * pore; metalnessFactor = 0.; kitH = -pore * .1 - hair * .2;
  } else if (kind == 17) {  // scale: overlapping domed scutes + subtle thin-film iridescence
    vec2 sp = vec2(vLoc.x * 4.5 + p.x * 6., t * 9.5 + p.y * 5.);
    float row = floor(sp.y), odd = mod(row, 2.);
    vec2 cell = vec2(fract(sp.x + odd * .5) - .5, fract(sp.y) - .35);
    float d = length(cell * vec2(1.15, .92));
    float scute = 1. - smoothstep(.32, .56, d), seam = smoothstep(.36, .54, d);
    float id = kHash(vec3(floor(sp.x + odd * .5), row, vSeed));
    float nvS = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
    vec3 irid = .55 + .45 * cos(6.2832 * (nvS * 1.15 + id * .2 + vec3(0., .33, .67)));
    base *= (.66 + .48 * scute) * (.86 + .28 * id) * (1. - .38 * seam) * (.85 + .25 * soft);
    base = mix(base, base * (.8 + .75 * irid), (1. - nvS) * .36 * scute);
    roughnessFactor = clamp(.24 + .32 * seam + .14 * grain, .14, .78); metalnessFactor = .08 * scute;
    kitH = scute * .52 - seam * .45 + grain * .08; kitRim = .42;
    kitLit = seam * (.04 + .38 * uHeat + .85 * uCharge);
  } else if (kind == 18) {  // chitin: lacquered sutures + micro-pits + glossy carapace sheen
    float sut = kRidge(p * 6.5 + soft * .9 + vSeed, 24.);
    float pit = smoothstep(.66, .86, kNoise(p * 58. + vSeed * 3.));
    float nvC = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.);
    vec3 film = .62 + .38 * cos(6.2832 * (nvC * 1.35 + vec3(.08, .36, .68)));
    base *= (.78 + .32 * soft) * (1. - .52 * sut) * (1. - .28 * pit);
    base = mix(base, base * 1.55 + .03, edge * .55);
    base = mix(base, base * (.85 + .55 * film), (1. - nvC) * .28 * (1. - sut));
    roughnessFactor = clamp(.15 + .42 * sut + .28 * pit + .08 * grain, .10, .82); metalnessFactor = .12 * (1. - sut);
    kitH = .24 - sut * .68 - pit * .26 + grain * .05; kitRim = .55;
    kitLit = sut * (.04 + .42 * uHeat + .9 * uCharge);
  } else if (kind == 0) {   // horn: growth rings, fibre along the length, a polished tip, light in the root on a boss that burns
    float ring = sin(t * 46. + soft * 4.) * .5 + .5, fib = kNoise(p * vec3(50., 7., 50.));
    base *= .55 + .4 * fib + .25 * ring * (1. - t); base = mix(base, base * 1.5 + .02, edge * .5); roughnessFactor = mix(.66, .26, t) + .1 * ring; metalnessFactor = 0.; kitH = ring * .35 * (1. - t) + fib * .15; kitLit = smoothstep(.75, 1., t) * (.05 + .35 * uHeat + 1. * uCharge);
  } else if (kind == 16) {  // nothing at all: no light comes back from it
    base = vec3(0.); roughnessFactor = 1.; metalnessFactor = 0.; kitRim = .35;
  } else {                  // energy: currents climbing the piece, a hot heart and a bright skin
    float flow = kNoise(vec3(p.x * 3.5, p.y * 3.5 - uClock * 1.3, p.z * 3.5) + vSeed), fil = kRidge(vec3(p.x * 6., p.y * 6. - uClock * 2.1, p.z * 6.), 7.);
    base *= .3 + .3 * flow; roughnessFactor = .3; metalnessFactor = 0.; kitLit = .34 + .34 * flow + .5 * fil; kitRim = 1.;
  }
#endif
  diffuseColor.rgb = base;
}`;
const KIT_NORMAL = /* glsl */`
normal = kBump(-vViewPosition, normal, kitH * .02 * uKitSpan);`;
const KIT_EMIT = /* glsl */`
{
  float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), fres = pow(1. - nv, 2.4);
  // Broad lit parts keep their form: the element's deep colour in the troughs, its hot colour in the currents and rim.
  vec3 deep = pow(uKitGlow, vec3(2.6)) * .5 + uKitGlow * .04, hot = mix(uKitGlow, vec3(1.), .3 * clamp(kitLit - .6, 0., 1.));
#ifdef KIT_GLOW
  totalEmissiveRadiance = mix(deep, hot, smoothstep(.36, 1.05, kitLit + fres * .3)) * max(max(totalEmissiveRadiance.r, totalEmissiveRadiance.g), totalEmissiveRadiance.b) * 1.35;
#else
  if (int(vLoc.w + .5) == 8) totalEmissiveRadiance += mix(deep, hot, smoothstep(.36, 1.05, kitLit + fres * .3)) * (1.1 + .5 * uHeat + .7 * uCharge);
  else totalEmissiveRadiance += kitTint * kPale(diffuseColor.rgb) * min(1.5, kitLit * 1.25 + kitRim * fres * (.28 + .5 * uCharge) + uFlash * fres * .8);
  // A band runs up each plate and catches its bevel at contact. Use the raw
  // strike clock here, because danger-scaled light can saturate well before a hit.
  if (uStrikePulse > 0.) {
    float crest = clamp(vLoc.y, 0., 1.);
    float wave = 1. - smoothstep(.035, .19, abs(crest - uStrikePulse));
    float raised = smoothstep(.65, 1., uStrikePulse) * fres;
    totalEmissiveRadiance += hot * kPale(diffuseColor.rgb) * uStrikePulse * uStrikeGain * (.45 * wave + .48 * raised);
  }
#endif
  if (lifeEdge > 0.) totalEmissiveRadiance = mix(totalEmissiveRadiance, uBurn * 1.8, lifeEdge);
  totalEmissiveRadiance = min(totalEmissiveRadiance, vec3(1.82));
}`;

/** Patch a kit material. `glow`: the lit mesh; `low`: the thrifty program. */
export function patchSurface(shader, uniforms, { glow = false, low = false } = {}) {
  Object.assign(shader.uniforms, uniforms);
  const defines = (glow ? '#define KIT_GLOW\n' : '') + (low ? '#define KIT_LOW\n' : '');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aLoc; varying vec4 vLoc; varying vec3 vBind; flat varying float vSeed; varying vec3 vLifeW;')
    .replace('#include <skinning_vertex>', `#include <skinning_vertex>\nvLoc = aLoc; vBind = position; vSeed = fract(dot(aPivot + aSpin.xyz * .37, vec3(12.9898, 78.233, 37.719))) * 19.;${LIFE_VERTEX}`);
  shader.vertexShader = liveProject(shader.vertexShader);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `${defines}#include <common>\nuniform float uKitSpan;\n${KIT_PARS}${LIFE_PARS}${LIFE_FRAGMENT}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${LIFE_CUT}`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${KIT_SURFACE}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${low ? '' : KIT_NORMAL}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${KIT_EMIT}`);
}

/** Veils: light you see the boss through. aLoc.w picks the weave: 0 hex-field, 1 script, 2 ripples round a hole, 3 light from a doorway, 4 fire, 5 rising embers. */
export function patchVeil(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aLoc; varying vec4 vLoc; varying vec3 vBind; flat varying float vSeed; varying vec3 vLifeW; varying vec3 vVn; varying vec3 vVv;')
    .replace('#include <skinning_vertex>', `#include <skinning_vertex>\nvLoc = aLoc; vBind = position; vSeed = fract(dot(aPivot, vec3(12.9898, 78.233, 37.719))) * 19.;${LIFE_VERTEX}
      vec3 vn = kitTurn(normal, aSpin.xyz, kitAngle());
      #ifdef USE_SKINNING
        vn = (skinMatrix * vec4(vn, 0.)).xyz;
      #endif
      vVn = normalize(mat3(modelViewMatrix) * vn);`)
    .replace('#include <project_vertex>', '#include <project_vertex>\nvVv = -mvPosition.xyz;');
  shader.vertexShader = liveProject(shader.vertexShader);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vVn; varying vec3 vVv; uniform float uKitSpan;\n${KIT_PARS}${LIFE_PARS}${LIFE_FRAGMENT}
float kHex(vec2 p, out vec2 id) { const vec2 s = vec2(1., 1.7320508); vec4 h = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5; vec4 o = vec4(p - h.xy * s, p - (h.zw + .5) * s); bool a = dot(o.xy, o.xy) < dot(o.zw, o.zw); vec2 q = a ? o.xy : o.zw; id = a ? h.xy : h.zw + 9.; q = abs(q); return .5 - max(dot(q, s * .5), q.x); }`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${LIFE_CUT}`)
    .replace('#include <opaque_fragment>', `
{
  int kind = int(vLoc.w + .5); float nv = abs(dot(normalize(vVn), normalize(vVv))), fres = pow(1. - nv, 2.2), a = 0., side = abs(vLoc.x), t = vLoc.y; vec3 c = uKitGlow; vec3 deep = uKitGlow * uKitGlow;
  if (kind == 0) {
    vec2 id; float d = kHex(vec2(vLoc.x * 4.6, vLoc.y * 8.), id), aa = fwidth(d) + .004, line = 1. - smoothstep(.035, .035 + aa, d), n = kHash(vec3(id, vSeed));
    float wave = 1. - smoothstep(0., .12, abs(fract(t * .7 - uClock * .33 + vSeed * .1) - .5) - .02), rim = smoothstep(.86, .97, max(side, abs(t - .5) * 2.));
    float cell = smoothstep(.72, 1., n) * (.5 + .5 * sin(uClock * (1. + 2. * n) + n * 40.)); a = .05 + .5 * line * (.45 + wave) + .2 * cell + .75 * rim + .4 * fres + wave * .09 + uCharge * (.3 * line + .12);
    c = mix(deep, uKitGlow, clamp(line + rim, 0., 1.));
  } else if (kind == 1) {
    float w = kGlyph(vec2(vLoc.x * 6. + 50., t * 20. - uClock * .7), vSeed) * step(.25, kHash(vec3(floor(t * 20. - uClock * .7), floor(vLoc.x * 1.5), vSeed))), rim = smoothstep(.9, .98, max(side, abs(t - .5) * 2.)); a = .05 + w * .5 + rim * .4 + fres * .2 + uCharge * .25 * w;
  } else if (kind == 2) {
    // An accretion disc: x is the angle, y runs from the inner edge outward. Bright on the side that comes at you.
    float ang = atan(vLoc.x, vLoc.z), r = t, swirl = kNoise(vec3(cos(ang + r * 4. - uClock * 1.8) * 4., sin(ang + r * 4. - uClock * 1.8) * 4., r * 9.)); float band = kNoise(vec3(r * 22., ang * .3, 2.));
    a = smoothstep(0., .06, r) * pow(1. - r, 1.3) * (.3 + 1.5 * swirl * band) * (1. + .8 * sin(ang)) + (1. - smoothstep(0., .1, r)) * .95 * smoothstep(0., .02, r); a *= 1.05 + .7 * uCharge; c = mix(deep, mix(uKitGlow, vec3(1.), .55), pow(1. - r, 3.));
  } else if (kind == 4) {
    // Fire: a tongue whose edge is eaten by noise that climbs. White at the root, the element's colour, then its dark.
    float n = kNoise(vec3(vLoc.x * 2.2 + vSeed, t * 3.2 - uClock * 2.6, vSeed)) * .65 + kNoise(vec3(vLoc.x * 5., t * 7. - uClock * 4.4, vSeed + 5.)) * .35;
    float body = 1. - smoothstep(.0, 1., side * (1. + 1.1 * t) + (n - .42) * 1.25 * smoothstep(0., .5, t)), cutt = body - t * t * 1.05; a = smoothstep(.02, .3, cutt) * smoothstep(0., .05, t) * smoothstep(.15, .5, nv + .15) * (.3 + .4 * smoothstep(.25, .7, n)) * (1. - .55 * t);
    c = mix(deep * uKitGlow * .8, deep, smoothstep(.08, .4, cutt)); c = mix(c, uKitGlow, smoothstep(.45, .9, cutt) * .75);
  } else if (kind == 5) {
    // Rising embers, ash sparks and frost-motes on a lightweight crossed ribbon ring; respects uCalm.
    float speed = mix(1., .12, uCalm), drift = uClock * speed;
    float acc = 0., core = 0.;
    for (int l = 0; l < 2; l++) {
      float fl = float(l), scX = 5.5 + fl * 4.5, scY = 7. + fl * 5.;
      float sway = sin(t * (3.5 + fl * 2.) + drift * (1.2 + fl * .4) + vSeed + fl * 4.) * (.22 - fl * .06);
      vec2 gv = vec2((vLoc.x + sway) * scX, t * scY - drift * (1.45 + fl * .75) + vSeed * 3.1 + fl * 7.);
      vec2 id = floor(gv), f = fract(gv) - .5;
      float h1 = kHash(vec3(id, vSeed + fl * 11.)), h2 = kHash(vec3(id.yx, vSeed + 5.7 + fl * 13.));
      vec2 off = vec2(h1 - .5, h2 - .5) * .56;
      float rad = length((f - off) * vec2(1., .72));
      float show = step(.58 + fl * .08, h1);
      float twk = .55 + .45 * sin(drift * (3.5 + h2 * 5.) + h1 * 40.);
      float sz = mix(.09, .18, h2);
      float mote = (1. - smoothstep(sz * .35, sz, rad)) * show * twk;
      acc += mote * (1. - fl * .25);
      core += (1. - smoothstep(sz * .1, sz * .48, rad)) * show * twk;
    }
    float env = smoothstep(0., .14, t) * (1. - smoothstep(.76, 1., t)) * (1. - smoothstep(.74, 1., side));
    a = clamp(acc * env * (.78 + .35 * uHeat + .45 * uCharge) * mix(1., .38, uCalm), 0., 1.);
    c = mix(deep, mix(uKitGlow, vec3(1., .95, .86), clamp(core * .75, 0., .75)), clamp(acc, 0., 1.));
  } else {
    float n = kNoise(vec3(vLoc.x * 3., t * 3. - uClock * .4, uClock * .2)), beam = kNoise(vec3(vLoc.x * 9., 3., uClock * .25)); a = (1. - side * .7) * (.34 + .5 * n + .35 * beam) * (1. - .45 * t); c = mix(deep, uKitGlow, n);
  }
  a = clamp(a, 0., 1.) * (1. - lifeEdge * .3); outgoingLight = min(c * 1.25, vec3(1.8)); diffuseColor.a = a * opacity;
}
#include <opaque_fragment>`);
}
export const VEIL = Object.freeze({ hex: 0, script: 1, disc: 2, door: 3, flame: 4, embers: 5 });
