// What an Oath's signature is made of. Two programs for all of it: SOLID finishes every opaque piece as its own stuff
// (molten crust, cracked ice, wet blood, brushed brass), AIR draws the thin half: the wake, the swept sheet, the spray.
//
// Everything is worked out from where on the piece a pixel lies, so there are no textures. Lit by the real sun, with a
// sky to reflect, a dark edge in the element's own colour and a highlight; the inner light is an extra, never the
// thing that makes it readable. Pieces do not fade away: each element comes apart in its own way (`undo`).
import { DoubleSide, NormalBlending, ShaderMaterial } from 'three';
import { fxPalette, linear } from './fx-palette.js';

/** Per-vertex material numbers. OWN is whatever the element itself is made of. */
export const STUFF = Object.freeze({ own: -1, crust: 0, flame: 1, ice: 2, plasma: 3, water: 4, stone: 5, feather: 6, leaf: 7, bark: 8, venom: 9, glass: 10, prism: 11, stars: 12, shade: 13, blood: 14, script: 15, brass: 16, tech: 17, hot: 18 });

// element: [hot, own colour, deep, rim, ink, stuff]. Deeper than the glows are: a pale solid is lost on snow, and a
// tone map turns bright orange into cream.
const PAINTS = {
  fire: ['#ffae1f', '#f0480a', '#3a140c', '#a81503', '#3a0903', 1], frost: ['#d9f4ff', '#4aa9e6', '#174a94', '#9be2ff', '#0c3270', 2],
  storm: ['#efeaff', '#5a48f5', '#3520b4', '#a99bff', '#180a62', 3], water: ['#d8fbf6', '#0b7f9e', '#042f56', '#4ccfd4', '#042c4e', 4],
  earth: ['#e8921c', '#8a6644', '#43342a', '#c9a67c', '#25170d', 5], wind: ['#e2fff0', '#2b9a7c', '#0c4f40', '#8fe6c2', '#0a4034', 6],
  nature: ['#f4cf3c', '#4a9a2a', '#1f4a1a', '#a9dc50', '#10300d', 7], poison: ['#dcff3c', '#74ad16', '#2b4608', '#c0ec48', '#1c2e05', 9],
  light: ['#ffd552', '#ef9410', '#8f4406', '#ffc84a', '#6e3a05', 11], cosmic: ['#f0bcff', '#6538d8', '#120a3a', '#ab82ff', '#0f0736', 12],
  shadow: ['#cc8cff', '#43256a', '#130b20', '#8a54c8', '#0a0513', 13], blood: ['#ff5a4c', '#b80d26', '#460410', '#f43c48', '#2c020b', 14],
  arcane: ['#ff9df4', '#8a2cba', '#260a3c', '#cf6cf0', '#250839', 15], time: ['#ffe28c', '#b57f28', '#4c3211', '#efc768', '#2e1c07', 16],
  tech: ['#8efaff', '#10a9ba', '#22303b', '#50e6ec', '#0b161e', 17],
};
const KINDS = Object.keys(PAINTS), LIKE = { holy: 'light', crystal: 'frost', illusion: 'arcane', void: 'shadow', gravity: 'cosmic', motion: 'wind', sound: 'wind', force: 'earth' };
const CACHE = new Map();
/** Solid colours of a school (hot core, own colour, stone, rim, ink), what it is made of and how it comes apart. */
export function paintOf(key) {
  let c = CACHE.get(key);
  if (!c) {
    const like = PAINTS[key] ? key : LIKE[key] ?? 'arcane', own = PAINTS[key]?.map((v, i) => i < 5 ? linear(v) : v);
    if (own) c = { core: own[0], mid: own[1], dark: own[2], rim: own[3], ink: own[4] };
    else { const p = fxPalette(key), mid = linear(p.mid), rim = linear(p.rim), core = linear(p.core); c = { core, mid: mid.map((v, i) => (v + rim[i]) * .5), dark: rim.map((v) => v * .4), rim: mid, ink: rim.map((v) => v * .13 + .002) }; }
    CACHE.set(key, c = { ...c, stuff: PAINTS[like][5], kind: KINDS.indexOf(like) });
  }
  return c;
}

export const VERT = /* glsl */`
attribute vec3 foot, drift; attribute vec4 data, skin; attribute float tone;
uniform float uAge, uClock, uSpread, uShot, uInk, uFall; uniform vec3 uLife;
varying vec3 vView, vPos, vNorm, vRay; varying vec4 vSkin, vLife; varying float vInk;
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  float age = uAge - data.x, up = clamp(age / uLife.x, 0., 1.), gone = clamp((age - uLife.x - uLife.y) / uLife.z, 0., 1.);
  float r = up - 1., grow = up <= 0. ? 0. : 1. + r * r * (1.9 * r + .9);   // a little past full, then settles
  grow *= 1. - .3 * gone * gone;
  vInk = float(gl_InstanceID);                                               // the second copy is the dark edge behind the first
  vec3 n = normal, p = foot + (position - foot) * grow + n * uInk * vInk * step(.02, grow) * min(1., grow);
  p += drift * (uShot > .5 ? uSpread : 1. - pow(1. - clamp(age / (uLife.x + uLife.y + uLife.z), 0., 1.), 2.2));
  p.y -= uFall * gone * gone * (.4 + .6 * fract(skin.w * 7.3));
  if (data.y > 500.) { mat2 m = turn((data.y - 1000.) * uClock); p.xz = m * p.xz; n.xz = m * n.xz; }        // wheels about its own upright
  else if (data.y != 0.) { mat2 m = turn(data.y * uClock); p.xy = m * p.xy; n.xy = m * n.xy; }               // turns about the line of flight
  p.x += sin(uClock * 17. - skin.z * 5.) * data.z * .6; p.y += sin(uClock * 21. - skin.z * 6. + 1.) * data.z * .5;
  vec4 v = modelViewMatrix * vec4(p, 1.); vView = v.xyz; vNorm = normalMatrix * n; vPos = position; vSkin = skin;
  vRay = normalize(v.xyz * mat3(modelViewMatrix));                           // the line of sight, in the piece's own axes
  vLife = vec4(tone, gone, exp(-max(0., age - uLife.x * .5) * 16.) * step(uShot, .5), data.w);
  gl_Position = projectionMatrix * v;
  if (grow < .02) gl_Position = vec4(2., 2., 2., 1.);
}`;

const COMMON = /* glsl */`
uniform vec3 uCore, uMid, uDark, uRim, uInkColor, uSun; uniform float uGain, uClock, uDay; uniform int uKind, uStuff;
varying vec3 vView, vPos, vNorm, vRay; varying vec4 vSkin, vLife; varying float vInk;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
#ifdef FINE
float fbm(vec3 p) { return n3(p) * .52 + n3(p * 2.3 + 7.) * .3 + n3(p * 5.3 + 3.) * .18; }
#else
float fbm(vec3 p) { return n3(p) * .64 + n3(p * 2.7 + 7.) * .36; }
#endif
/** Beads hung in a lattice: distance to the nearest over its size, below 1 inside one. */
float bead(vec3 p, float r) { vec3 i = floor(p); float d = h3(i); return length(fract(p) - .5 - (vec3(h3(i + 7.), h3(i + 13.), h3(i + 29.)) - .5) * .5) / (r * (.35 + .65 * d)); }
float vein(vec3 p, float w) { return 1. - smoothstep(0., w, abs(n3(p) - .5 + (n3(p * 3.1 + 5.) - .5) * .22)); }
/** One letter of a script nobody reads any more, in each unit cell. */
float glyph(vec2 u) { vec2 i = floor(u), f = fract(u) - .5; float a = h3(vec3(i, 3.)), b = h3(vec3(i, 9.)), w = min(.13, .045 + fwidth(u.y) * .4);
  float d = max(abs(f.x - .16 * (a - .5)), abs(f.y) - .34); d = min(d, max(abs(f.y - .3 * sign(b - .5)), abs(f.x) - .24));
  d = min(d, a > .4 ? abs(length(f - vec2(0., (b - .5) * .3)) - .17) : max(abs(f.x + f.y * (b > .5 ? 1. : -1.)), abs(f.x) - .22)); return 1. - smoothstep(w * .55, w * 1.5, d); }
vec3 spectrum(float x) { return clamp(.5 + .5 * cos(6.2832 * (x + vec3(0., .33, .67))), 0., 1.); }
/** The order in which a thing of this element comes apart, 0 first and 1 last. */
float undo(vec3 p) {
  float s = vSkin.w * 3.;
  if (uKind == 1 || uKind == 4) return h3(floor(p * 6. + n3(p * 3.) * 1.6)) * .7 + n3(p * 9.) * .3;                    // splits into chips
  if (uKind == 2) return h3(floor(p * 7.) + floor(uClock * 24.));                                                       // stutters out
  if (uKind == 3 || uKind == 7 || uKind == 11) return smoothstep(.22, .74, fbm(p * vec3(6., 2., 6.) + s));              // runs into strings
  if (uKind == 5) return smoothstep(.15, .85, n3(vec3(vLife.w * 3., vSkin.y * 7., s)));                                  // combed to threads
  if (uKind == 8) return clamp(n3(p * 16.) * .5 + .5 - vLife.w * .4, 0., 1.);                                           // to motes, tip first
  if (uKind == 12) return h3(floor(vec3(p.xy * 9., s)));                                                                 // letter by letter
  if (uKind == 13) return fract(atan(p.x, p.y - 1.3) * .159 + 1.) * .9 + .05;                                           // swept off by a hand
  if (uKind == 14) return h3(floor(p * 11.)) * .6 + floor(fract(p.z * 1.3) * 5.) * .08;                                 // cell by cell
  return smoothstep(.2, .78, fbm(p * 4.2 + s));                                                                          // burns through
}
`;
const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SOLID = COMMON + /* glsl */`
void main() {
  float t = vLife.w, x = vSkin.y, fade = vLife.y * 1.12, tone = vLife.x, left = 1.;
  if (fade > 0.) { left = undo(vPos) - fade; if (left < 0.) discard; }
  int stuff = vSkin.x < -.5 ? uStuff : int(vSkin.x + .5);
  if (vInk > .5) { if (gl_FrontFacing || stuff == 1 || stuff == 13) discard; gl_FragColor = vec4(uInkColor, 1.); } else {
  vec3 V = -normalize(vView), F = normalize(cross(dFdx(vView), dFdy(vView))); if (dot(F, V) < 0.) F = -F;
  vec3 N = normalize(vNorm); if (dot(N, F) < 0.) N = -N;
  vec3 p = vPos + vSkin.w * 3., up = normalize(viewMatrix[1].xyz), L = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
  vec3 base = tone > 0. ? mix(uMid, uCore, smoothstep(0., 1., tone)) : mix(uMid, uDark, min(1., -tone));
  vec3 col = base, ember = uCore; float nv0 = max(0., dot(N, V)), h = 0., deep = .02, gloss = 24., shine = .12, mirror = 0., metal = 0., glow = 0., crisp = 0., edge = .5, wrap = .25;
  // Seen into: where the line of sight would be a hand's breadth under the skin.
  vec3 q = p + vRay * .13, q2 = p + vRay * .3;
  if (stuff == 0) {        // clinker: a black skin over a fire that still moves
    float n = fbm(p * 7.), v = vein(p * 4.2 + vec3(0., 0., uClock * .35), .11), w = vein(p * 9. - uClock * .2, .13) * .5; v = max(v, w); crisp = .55; h = n - v * 1.6; deep = .05;
    col = mix(uDark * .3, uDark * 1.5, n); glow = v * (1.1 + .4 * sin(uClock * 7. + p.z * 9.)); ember = mix(uMid * 1.2, uCore * 1.3, v * v); shine = .18; edge = .2;
  } else if (stuff == 1) { // a tongue of flame: white root, orange body, a red lip that tears
    float n = fbm(vec3(p.xy * 5., p.z * 5. + t * 3.) - vec3(0., uClock * 5., 0.)), f = t * 1.05 + (n - .5) * .75 - tone * .28 + (1. - nv0) * .4; if (f > 1.12 && t > .4) discard;
    col = mix(uCore * 1.15, uMid, smoothstep(.12, .55, f)); col = mix(col, uRim, smoothstep(.5, .85, f)); col = mix(col, uDark * .8, smoothstep(.86, 1.1, f)); ember = col; glow = .78; col *= .3; shine = 0.; edge = 0.; h = n; deep = .03;
  } else if (stuff == 2) { // ice: milk inside, planes of fracture, bright where it is thin
    float milk = fbm(q * 3.4), split = max(vein(q * vec3(5., 2.2, 5.), .05), vein(q2 * vec3(3., 6., 2.4) + 9., .045)), rime = smoothstep(.6, .82, fbm(p * 15.)); crisp = 1.; h = milk * .3 + rime * .25;
    col = mix(uDark, uMid, smoothstep(.2, .75, milk + tone * .3)); col = mix(col, uCore, clamp(split * .75 + rime * .3 + tone * .22, 0., .95)); ember = uRim; glow = .1 + .25 * split; gloss = 120.; shine = 1.; mirror = .42; edge = .62;
  } else if (stuff == 3) { // plasma: braided strands, white at the heart, a violet sheath that holds its line on snow
    float b = sin(t * 46. - uClock * 34. + x * 5.) * .5 + sin(t * 29. + uClock * 26. - x * 4.) * .5, k = nv0 + b * .2 + (n3(p * 16. + uClock * 9.) - .5) * .3;
    col = mix(uDark, uMid, smoothstep(.04, .34, k)); col = mix(col, uCore, smoothstep(.5, .78, k + tone * .16)); ember = col; glow = .95; col *= .12; shine = 0.; edge = 0.;
  } else if (stuff == 4) { // living water: deep, webbed with light, foam on its lip
    vec3 w = q * 5.5 + vec3(0., 0., uClock * 2.4); float a = fbm(w * .7), web = pow(1. - abs(n3(w + a * 2.) * 2. - 1.), 7.), lip = smoothstep(.55, .8, fbm(p * 11. + uClock) * .55 + smoothstep(.35, 1., abs(x)) * .25 + max(0., tone) * .52); h = a * 1.2 + lip * .5; deep = .045;
    col = mix(uDark, uMid, smoothstep(.2, .8, a + tone * .35)); col += uRim * web * .55; col = mix(col, uCore, lip); ember = uRim; glow = .1 + web * .2; gloss = 90.; shine = .95 * (1. - lip * .7); mirror = .5 * (1. - lip); edge = .5;
  } else if (stuff == 5) { // worked stone: bedded, pitted, cracked, a seam of something warm in the cracks
    float bed = n3(vec3(p.x * 1.6, p.y * 9. + fbm(p * 2.4) * 3., p.z * 1.6)), g = fbm(p * 13.), c = vein(p * 2.7 + 4., .05); crisp = .8; h = g * .7 + bed * .6 - c * 1.5; deep = .035;
    col = base * (.45 + .5 * g + .5 * bed) * (1. - .7 * c); if (tone < -.6) col = mix(col, vec3(.2, .18, .16) * (.45 + .5 * g + .5 * bed), .88); glow = c * smoothstep(.45, .65, n3(p * 1.4 + 9.)) * 1.1 * step(-.6, tone); shine = .1; gloss = 12.; edge = .3;
  } else if (stuff == 6) { // a cut of wind, feathered: one bright shaft, barbs combed back from it
    float barb = sin((t * 74. - abs(x) * 9.) + n3(vec3(t * 9., x * 2., vSkin.w)) * 3.), ax = abs(x); if (ax > .62 + .5 * n3(vec3(t * 26., 3., vSkin.w * 5.)) && uKind == 5) discard;
    col = mix(uDark, uMid, .55 + .3 * barb + tone * .3); col = mix(col, uCore, max((1. - smoothstep(.03, .14, ax)) * .8, smoothstep(.5, .95, tone) * .7)); col = mix(col, base * .5, smoothstep(.6, 1., ax) * .6); h = barb * .4; deep = .012; shine = .3; gloss = 30.; mirror = .12; edge = .35; glow = .06; wrap = .5;
  } else if (stuff == 7) { // a leaf: ribbed, thin enough for the sun to come through
    float ax = abs(x), rib = 1. - smoothstep(.02, .1, ax), side = 1. - smoothstep(.06, .2, abs(fract(t * 6.5 - ax * .9) - .5)), sp = n3(p * 9.); h = -rib - side * .7; deep = .014;
    col = base * (.55 + .7 * sp); col = mix(col, uRim, max(rib, side * .5) * .7); col = mix(col, uDark, smoothstep(.75, 1., ax) * .5); ember = mix(uRim, base, .4); glow = pow(max(0., dot(-L, V)) * .5 + .5, 2.) * .25; shine = .4; gloss = 36.; edge = .3; wrap = .6;
  } else if (stuff == 8) { // bark: furrowed along its length, mossed over
    float f = smoothstep(.3, .66, n3(vec3(t * 9., x * 5., p.x * 9.)) * .6 + n3(p * 14.) * .4), m = smoothstep(.55, .75, fbm(p * 4. + 5.)); h = f * 1.3; deep = .04; col = mix(vec3(.05, .028, .014), vec3(.3, .19, .1), f); col = mix(col, uMid * .55, m * .7); shine = .05; edge = .4;
  } else if (stuff == 9) { // venom: thick, slow, with gas coming up through it
    float b = bead(q * 7. + vec3(0., -uClock * .8, 0.), .42), c = bead(q2 * 4.5 + vec3(3., -uClock * .5, 0.), .42), s = fbm(p * 3. + uClock * .4); h = s + (1. - smoothstep(.6, 1., b)) * .5; deep = .03;
    col = mix(uDark, uMid, smoothstep(.25, .75, s + tone * .3)); col = mix(col, uDark * .6, (1. - smoothstep(.9, 1.25, c)) * .5); col = mix(col, uCore, smoothstep(.55, .95, b) * (1. - smoothstep(.95, 1.08, b)) * .85 + clamp(tone, 0., .5) * .5); col = mix(col, vec3(.8, .76, .52) * (.75 + .4 * s), smoothstep(.5, .85, tone)); ember = uCore; glow = .1; gloss = 80.; shine = 1.; mirror = .22; edge = .6;
  } else if (stuff == 10) { // blown glass, half full: what is in it swings, bubbles and shows through
    float level = .06 + .05 * sin(uClock * 9. + p.x * 5.), full = 1. - smoothstep(level - .015, level + .015, vPos.y), b = bead(q * 8. + vec3(0., -uClock * 1.4, 0.), .44), s = fbm(q * 3.5 + uClock * .6);
    vec3 brew = mix(uDark, uMid, smoothstep(.2, .7, s)) + uCore * (smoothstep(.5, .9, b) * (1. - smoothstep(.9, 1.05, b))) * .8; col = mix(mix(vec3(.5, .62, .5), uDark, pow(1. - nv0, 1.4) * .9), brew, full); col = mix(col, uCore, smoothstep(.03, 0., abs(vPos.y - level)) * .8); ember = uMid; glow = full * .25; gloss = 200.; shine = 1.4; mirror = .5; edge = .7;
  } else if (stuff == 11) { // cut light: gold in the body, the whole spectrum along the facets
    float k = dot(F, normalize(V + up * .4)), bands = fract(t * 2. + k * 1.4 + p.x * .6); crisp = 1.; vec3 s = spectrum(k * 1.7 + t * 1.3 + vSkin.w); col = mix(uMid, uCore, smoothstep(.5, .95, k) * .8 + max(0., tone) * .3); col = mix(col, uDark, smoothstep(.55, .1, k) * .75); col = mix(col, s * uCore * 1.2, .4 * smoothstep(.95, .3, k)); ember = mix(uCore, s, .35); glow = .12 + .3 * smoothstep(.8, .97, k) + .25 * step(.93, bands); gloss = 90.; shine = .7; mirror = .16; edge = .75;
  } else if (stuff == 12) { // a window onto the night: near stars slide over far ones
    float neb = fbm(q2 * 2.6 + uClock * .1), dust = fbm(q * 5. - uClock * .12), s1 = bead(q * 11., .13), s2 = bead(q2 * 17., .16), tw = .6 + .4 * sin(uClock * 6. + p.x * 40.);
    col = mix(uDark * .35, uMid * .75, smoothstep(.42, .78, neb)); col = mix(col, vec3(.5, .1, .42), smoothstep(.52, .8, dust) * .55); col = mix(col, base, smoothstep(.1, .9, abs(tone)) * .4); float s = max(1. - smoothstep(.55, 1., s1), (1. - smoothstep(.5, 1., s2)) * .7) * tw; ember = mix(uCore, vec3(1.), .5); glow = s * 1.5; col += uRim * pow(1. - nv0, 2.6) * .9; gloss = 50.; shine = .35; edge = .25;
  } else if (stuff == 13) { // shade: no surface at all at its edge, only smoke pulling off it
    float n = fbm(p * 5. - vec3(0., uClock * 1.6, uClock * -1.2)); if (nv0 + n * .75 < .42 + t * .12) discard;
    col = mix(uDark * .4, uMid * .75, smoothstep(.4, .8, n + tone * .35)); col = mix(col, uRim, smoothstep(.62, .5, nv0 + n * .6) * .75); col = mix(col, uCore, smoothstep(.55, 1., tone) * .7); h = n; deep = .012; shine = .1; gloss = 18.; edge = 0.; ember = uRim; glow = .08;
  } else if (stuff == 14) { // fresh blood: thick and dark, red where it is thin, very wet
    float s = fbm(p * vec3(4., 4., 2.4) + vec3(0., 0., uClock * .8)), clot = smoothstep(.58, .8, fbm(p * 8.)); h = s * 1.4; deep = .045; col = mix(uDark, uMid, smoothstep(.25, .7, s + tone * .4 + (1. - nv0) * .3)); col = mix(col, uDark * .5, clot * .6); ember = uRim; glow = pow(1. - nv0, 3.) * .3; gloss = 150.; shine = 1.5; mirror = .3; edge = .35;
  } else if (stuff == 15) { // lacquer cut with script, lit from inside the cut
    vec2 u = vec2(x * 1.45 + .5, t * 5.); float g = glyph(u), pulse = .6 + .5 * sin(uClock * 5. - t * 8.); crisp = .75; h = -g * 1.2; deep = .012; col = mix(uDark * .55, base, .25 + .55 * smoothstep(-.4, .9, tone)) * (.8 + .35 * fbm(p * 6.)); ember = uCore; glow = g * (.65 + .55 * pulse); col = mix(col, uCore, g * .4); gloss = 70.; shine = .5; mirror = .12; edge = .4;
  } else if (stuff == 16) { // drawn brass: brushed one way, blackened in the corners, blued where it was heated
    float br = mix(n3(vec3(t * 90., x * 3., p.z * 9.)), .5, smoothstep(.2, .6, fwidth(t * 90.))), wear = fbm(p * 5.), tarn = smoothstep(.52, .75, fbm(p * 3. + 8.)); crisp = .45; h = br * .12 + wear * .3; deep = .012; col = base * (.65 + .35 * br + .35 * wear); col = mix(col, uDark * .8, tarn * .55); metal = 1.; mirror = .62 - tarn * .3; gloss = 44.; shine = .9; edge = .45; if (tone > .85) { ember = uCore; glow = .3; }
  } else if (stuff == 17) { // machined plate: panel lines, bare worn corners, light running in the seams
    vec2 u = vec2(t * 6., x * 1.5 + .5), d = abs(fract(u) - .5); float seam = 1. - smoothstep(.0, .05, .5 - max(d.x, d.y)), run = smoothstep(.55, 1., sin(t * 11. - uClock * 16. + vSkin.w * 9.)), wear = fbm(p * 8.); crisp = .85; h = -seam; deep = .015;
    col = mix(vec3(.05, .075, .1), vec3(.3, .37, .42), .25 + .6 * smoothstep(-1., 1., tone) * wear + .15 * h3(vec3(floor(u), vSkin.w))); col = mix(col, uMid * .7, step(.3, tone) * .6); ember = uCore; glow = seam * (.45 + run) + step(.8, tone) * .4; metal = .8; mirror = .4; gloss = 60.; shine = .8; edge = .4;
  } else {                  // the heart of a thing: solid light
    float s = n3(p * 9. + uClock * 3.); col = base; ember = base; glow = .55 + .35 * s; shine = .4; gloss = 40.; edge = .7;
  }
  N = normalize(mix(N, F, crisp));
  // Relief from the height above; gone before it is finer than a pixel, so nothing shimmers far away.
  vec3 sx = dFdx(vView), sy = dFdy(vView), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1), clear = 1. - smoothstep(.015, .07, length(fwidth(vPos)));
  N = normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * deep * clear + 1e-9 * V);
  float nl = dot(N, L), nv = clamp(dot(N, V), 0., 1.), fr = pow(1. - nv, 4.); vec3 R = reflect(-V, N); float sky = dot(R, up);
  vec3 sun = vec3(1.32, 1.2, 1.02) * uDay, air = mix(vec3(.27, .24, .21), vec3(.46, .55, .68), dot(N, up) * .5 + .5) * (.45 + .55 * uDay);
  vec3 lit = col * (air + sun * clamp((nl + wrap) / (1. + wrap), 0., 1.));
  // A ground, a horizon and a sky to mirror: enough for wet, polished and frozen things to say so.
  vec3 env = mix(vec3(.2, .17, .15), mix(vec3(.95, .97, 1.), vec3(.3, .48, .78), smoothstep(.05, .8, sky)), smoothstep(-.06, .06, sky)) * (.4 + .6 * uDay);
  lit = mix(lit, env * mix(vec3(1.), col * 2.4, metal), mirror * mix(mix(.25, .85, metal), 1., fr));
  lit += sun * shine * pow(max(0., dot(N, normalize(L + V))), gloss) * mix(vec3(1.), col * 2. + .2, metal);
  lit += uRim * .22 * pow(1. - nv, 2.2) * smoothstep(-.2, .5, dot(N, up)) * step(.01, edge);
  // The dark edge a body needs against snow, in the element's own ink.
  lit = mix(lit, uInkColor, edge * smoothstep(.66, .97, 1. - nv));
  lit += ember * glow + uCore * vLife.z * .3;                                // the front of a stroke is hottest as it passes
  if (fade > 0.) lit = mix(lit, uKind == 1 || uKind == 3 || uKind == 5 ? uCore : uKind == 4 || uKind == 10 ? uDark * .5 : uCore * 1.2, smoothstep(.1, .0, left) * .85);
  gl_FragColor = vec4(min(lit * uGain, vec3(1.9)), 1.); }` + END;

// The thin half. tone is how much of it there is here (0..1), t runs along it, x across it (-1..1).
const AIR = COMMON + /* glsl */`
void main() {
  float d = clamp(vLife.x, 0., 1.) * (1. - vLife.y), t = vLife.w, x = vSkin.y, ax = abs(x), s = vSkin.w * 9., c = uClock, a = 0.; vec3 col = uMid;
  float rim = 1. - smoothstep(.72, 1., ax); d *= rim;
  if (uKind == 0) { float n = fbm(vec3(t * 6. + c * -5., x * 1.9, s + c * .8)), f = n + d * .85 - .82 - ax * ax * .2; a = smoothstep(0., .1, f); col = mix(uRim * .8, uMid, smoothstep(.03, .2, f)); col = mix(col, uCore * 1.1, smoothstep(.22, .42, f)); a *= .92; }
  else if (uKind == 1) { float n = fbm(vec3(t * 7., x * 3., s) + vec3(0., 0., c * .5)), k = vein(vec3(t * 9., x * 3.5, s), .06); a = d * (smoothstep(.3, .75, n) * .55 + k * .7); col = mix(uMid, uCore, smoothstep(.45, .7, n) * .6 + k * .5); }
  else if (uKind == 2) { float j = floor(c * 26.), l = 0.; for (int i = 0; i < 3; i++) { float y = (n3(vec3(t * (9. + float(i) * 6.), j, s + float(i) * 5.)) - .5) * 2.1 * (.5 + .5 * d); l = max(l, 1. - smoothstep(.0, .16 - float(i) * .035, abs(x - y))); } a = smoothstep(.0, .5, l) * smoothstep(.0, .25, d) + d * .09; col = mix(uDark, uMid, smoothstep(.1, .5, l)); col = mix(col, uCore, smoothstep(.6, .85, l)); }
  else if (uKind == 3) { float w = fbm(vec3(t * 5. - c * 2.5, x * 2.2, s)), web = pow(1. - abs(n3(vec3(t * 14. - c * 4., x * 5., s)) * 2. - 1.), 6.), foam = smoothstep(.6, .78, w * .6 + ax * .35 + (1. - d) * .12), hole = smoothstep(.0, .16, w + d * .9 - .62 - ax * ax * ax * .32); a = hole * (.78 + .2 * foam); col = mix(uDark, uMid, .1 + w * 1.1) + uRim * web * .32; col = mix(col, uCore, foam * .85); }
  else if (uKind == 4) { float n = fbm(vec3(t * 4. - c * .6, x * 2.4, s)); a = smoothstep(.0, .4, n * 1.3 + d * .8 - .95) * .85; col = mix(uDark * 1.2, uRim * .75, smoothstep(.35, .75, n)); }
  else if (uKind == 5) { float n = n3(vec3(t * 2.2 - c * 5., x * 10., s)), m = n3(vec3(t * 4. - c * 7., x * 21., s + 4.)); a = smoothstep(.52, .72, n * .7 + m * .3 + d * .22) * d; col = mix(uDark, uMid, smoothstep(.5, .7, n)); col = mix(col, uCore, smoothstep(.62, .78, m)); }
  else if (uKind == 6) { vec2 u = vec2(t * 9. + c * .7, x * 2.4 + s), i = floor(u), f = fract(u) - .5; float h = h3(vec3(i, 1.)), g = h * 6.28 + c; f = mat2(cos(g), sin(g), -sin(g), cos(g)) * f; float leaf = 1. - smoothstep(.75, 1., length(vec2(f.x * 2.6, f.y * 5.5 / max(.2, 1. - f.x * 1.2)))); a = leaf * step(.35, h) * smoothstep(.05, .4, d) + d * .13; col = mix(uDark, mix(uMid, uRim, h), .3 + leaf * .7); col = mix(col, uCore, step(.88, h) * leaf); }
  else if (uKind == 7) { float w = fbm(vec3(t * 5. - c, x * 2.4, s)), b = bead(vec3(t * 9. - c * .6, x * 3., s), .46), k = w + d * .8 - .72; a = smoothstep(0., .07, k) * .86; col = mix(uDark, uMid, smoothstep(.0, .3, k)); col = mix(col, uCore, smoothstep(.6, .92, b) * (1. - smoothstep(.92, 1.1, b)) * .9); a = max(a * (b < .7 ? .55 : 1.), 0.); }
  else if (uKind == 8) { float r = n3(vec3(x * 7., s, c * .6)), k = .35 + .65 * smoothstep(.35, .75, r); a = d * k * .85; col = mix(uMid, spectrum(x * .45 + t * .4 + .1) * vec3(1., .85, .75), .38); col = mix(col, uCore, smoothstep(.68, .85, r) * .8); }
  else if (uKind == 9) { float n = fbm(vec3(t * 4. - c * .9, x * 2., s)), st = 1. - smoothstep(.4, 1., bead(vec3(t * 20., x * 7., s), .22)); a = smoothstep(.0, .3, n + d - .8) * .93; col = mix(uDark, uMid, smoothstep(.45, .75, n)); col = mix(col, vec3(.55, .1, .45), smoothstep(.6, .8, n) * .5); col = mix(col, uCore * 1.4, st); }
  else if (uKind == 10) { float n = fbm(vec3(t * 5. - c * 1.8, x * 2.2, s + c * .5)), k = n + d * .95 - .86; a = smoothstep(0., .16, k) * .94; col = mix(uRim * .7, uDark * .7, smoothstep(.0, .14, k)); }
  else if (uKind == 11) { float n = n3(vec3(t * 2.4 - c * 1.2, x * 6., s)) * .65 + n3(vec3(t * 7., x * 14., s)) * .35, k = n + d * .75 - .72; a = smoothstep(0., .06, k) * .95; col = mix(uDark, uMid, smoothstep(0., .25, k)); col = mix(col, uCore, (1. - smoothstep(.0, .02, abs(k - .2))) * .5); }
  else if (uKind == 12) { float g = glyph(vec2(t * 11., x * 1.5)), line = 1. - smoothstep(.02, .07, abs(ax - .78)); a = d * (.22 + max(g, line) * .95); col = mix(uDark, uMid, .4); col = mix(col, uCore, g * .55); col = mix(col, uMid, line); }
  else if (uKind == 13) { float f = abs(fract(t * 24.) - .5), big = step(.5, 1. - abs(fract(t * 6.) - .5) * 2.2), tick = 1. - smoothstep(.06, .14, f); tick *= step(ax, .35 + big * .4); float line = 1. - smoothstep(.03, .08, abs(ax - .82)); a = d * (.2 + max(tick, line) * .9); col = mix(uMid, uDark, .35); col = mix(col, uRim, tick * .7); }
  else { vec2 u = vec2(t * 13., x * 3.); float o = step(.5, fract(floor(u.y) * .5)) * .5; vec2 f = abs(fract(vec2(u.x + o, u.y)) - .5); float cell = 1. - smoothstep(.33, .42, max(f.x, f.y)), on = h3(vec3(floor(vec2(u.x + o, u.y)), floor(c * 14.))); a = d * (cell * step(.38, on + d * .4) * .75 + .14); col = mix(uDark, uMid, .35 + on * .75); col = mix(col, uCore, step(.86, on) * cell); }
  col = mix(col, uCore, vLife.z * .35); a = clamp(a, 0., 1.) * uGain; if (a < .015) discard;
  // Thin edges go to the dark of the element, not to white: that is what keeps a sheet visible on snow.
  col = mix(uInkColor * 1.6 + uMid * .25, col, smoothstep(.0, .35, a)) * (.62 + .38 * uDay);
  gl_FragColor = vec4(min(col * 1.12, vec3(1.8)), a);` + END;

/** The two materials of one unit. `solid` draws its geometry twice: the body, then the ink behind it. */
export function surfaces(uniforms, fine) {
  const defines = fine ? { FINE: 1 } : {}, base = { vertexShader: VERT, defines, uniforms, blending: NormalBlending };
  return { solid: new ShaderMaterial({ ...base, fragmentShader: SOLID, side: DoubleSide }), air: new ShaderMaterial({ ...base, fragmentShader: AIR, side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true }) };
}
