// The skin of the fifteen Oath bosses: what each body is made of, drawn over its family surface (creatureSkin.js).
// One branch per boss picked by a define, evaluated in bind space so nothing swims. Every skin has veins: `sLit` rises
// with the phase (uHeat) and floods during a wind-up (uCharge), which is how a strike announces itself on the body.
import { NOISE, LIFE_PARS, LIFE_VERTEX, LIFE_FRAGMENT, LIFE_CUT, liveProject } from './surface.js';

// In: p (bind metres / unit, about 2 tall), n (bind normal), h (0 foot .. 1 crown), nv (facing), slot 0 body 1 second 2 accent 3 lit, c (albedo so far).
// Out: c, rough, metal, sLit (veins), sRim, sH (height).
const SKINS = {
  // Cast iron over a fire: cooling plates, and the melt showing in the seams, hottest at the chest.
  'furnace-wyrm-vahl': `
    p *= 1.9; float big = kRidge(p * 1.9 + 3., 28.), fine = kRidge(p * 4.4 + big, 32.), crust = kNoise(p * 14.), slag = kNoise(p * 3.), belly = smoothstep(.3, -.6, n.y) * smoothstep(.8, .3, h);
    if (slot == 1) { float ember = smoothstep(.56, .84, kNoise(p * 4. + vec3(0., -uClock * .12, 0.))); c = mix(c * .58, vec3(.045, .02, .016), smoothstep(.35, .75, slag) * .75); sLit = ember * .26 + big * .34; sRim = .28; }
    else { c = mix(vec3(.03, .026, .028), vec3(.13, .105, .092), crust * .6 + slag * .4); rough = .28 + .42 * crust; metal = .68; float seam = max(big, fine * .75); sRim = .36; sLit = seam * (.58 + 1.35 * belly + .65 * uHeat); sH = crust * .7 + slag * .5 - seam * 1.6; }`,
  // Old glacier: dark blue in the depth, pale where it is thin, trapped air and fracture planes.
  'glacier-librarian': `
    float deep = kNoise(p * 2.2 + V * .5), plane_ = kRidge(p * vec3(3.4, 1.6, 3.4) + V * .25, 14.), air = smoothstep(.68, .85, kNoise(p * 24. + V * .8)), snow = smoothstep(.48, .85, n.y + .25 * kNoise(p * 9.));
    c = mix(vec3(.02, .16, .34), vec3(.38, .72, .92), pow(1. - nv, 1.35) * .85 + deep * .38); c += plane_ * .38 + air * .18; c = mix(c, vec3(.86, .93, .98), snow * .82);
    rough = mix(.05 + .14 * deep, .82, snow); metal = 0.; sRim = .95; sLit = (plane_ * .36 + (1. - nv) * .12) * (1. - snow) + uHeat * plane_ * .48; sH = snow * .55 + plane_ * .35;`,
  // Sheet copper that has stood in the rain: riveted plates, verdigris under every ledge, charge crawling the seams.
  'thunderhead-colossus': `
    vec3 g = abs(fract(p * vec3(2.4, 2., 2.4)) - .5); float seam = 1. - smoothstep(.0, .028, min(g.x, min(g.y, g.z)) ), riv = smoothstep(.05, .03, length(fract(p * 9.6) - .5) * .5) * step(min(g.x, g.y), .1);
    if (slot == 2) seam = riv = 0.; float ver = smoothstep(.46, .84, kNoise(p * 3.2) * .7 + kNoise(p * 11.) * .3 - n.y * .22 + .1), arc = kRidge(vec3(p.x * 4., p.y * 2.5 - uClock * .7, p.z * 4.), 20.);
    c = mix(vec3(.48, .22, .10) * (.72 + .5 * kNoise(p * 14.)), vec3(.10, .38, .31) * (.62 + .7 * kNoise(p * 20.)), ver); c *= 1. - .65 * seam; c = mix(c, vec3(.82, .50, .28), riv * .68);
    if (slot == 2) { c = mix(vec3(.62, .32, .14), c, ver * .75); arc *= .5; } rough = mix(.20, .78, ver); metal = mix(.96, .22, ver); sRim = .32; sH = -seam * 1.0 + riv * .95 + ver * .18; sLit = seam * (.22 + .6 * uHeat) + arc * (.22 + .8 * uHeat + 1.3 * uCharge);`,
  // Deep-water hide: black and wet, a pale throat, rows of photophores firing head to tail.
  'abyssal-maw': `
    float mott = kNoise(p * 4.), sheen = kNoise(p * 26.), belly = smoothstep(.1, -.6, n.y); vec2 q = vec2(atan(n.x, n.y) * 2.2, p.z * 7. + p.y * 7.);
    float spot = smoothstep(.2, .06, length(fract(q) - .5)) * step(.45, kHash(vec3(floor(q), 1.))), run = .5 + .5 * sin(q.y * .6 - uClock * 2.6);
    c = mix(vec3(.01, .028, .05), vec3(.04, .16, .22), mott); c = mix(c, vec3(.34, .28, .28) * (.7 + .4 * mott), belly * .75); if (slot == 1) c = mix(c, uVein * .38, .55);
    rough = .09 + .16 * sheen; metal = 0.; sRim = .75; sLit = spot * (.55 + 1.15 * run) * (1. - belly * .65) + uHeat * kRidge(p * 5., 14.) * .55; sH = sheen * .32 + spot * .65;`,
  // Sediment in bands, and amethyst wherever a block has split.
  'geode-titan': `
    float warp = kNoise(p * 1.7) * .9, band = fract(p.y * 5. + warp * 2.), layer = kNoise(vec3(1., floor(p.y * 5. + warp * 2.) * 7.3, 2.)), grit = kNoise(p * 40.);
    float split = smoothstep(.58, .66, kNoise(p * 2.4 + 9.)); float f = clamp(kRidge(p * vec3(6., 3., 6.) + n * 1.4, 6.) * .75 + kNoise(p * 4. + V * .8) * .48, 0., 1.), spark = smoothstep(.91, .96, kNoise(p * 30. + V * 6.));
    c = mix(vec3(.16, .13, .11), vec3(.48, .38, .30), layer) * (.58 + .62 * grit); c *= .62 + .38 * smoothstep(0., .12, band); c = mix(c, mix(vec3(.07, .016, .18), vec3(.54, .26, .92), f), split);
    if (slot == 2) c = mix(vec3(.07, .016, .19), vec3(.58, .28, .96), f); float gem = slot == 2 ? 1. : split; rough = mix(.92, .05 + .14 * f, gem); metal = 0.; sRim = gem * .85 + .18; sH = -smoothstep(.12, 0., band) * .95 + grit * .45 + gem * f * .95; sLit = gem * (.14 + spark * 1.15 + f * .35 * uHeat) + kRidge(p * 2.4 + 9., 18.) * .18;`,
  // Black lacquer with a score written on it: five lines, notes, a hem of red.
  'hollow-chorus': `
    float a = atan(p.x, p.z + .05), y = p.y * 5. + a * .55, sys = fract(y), stave = kLine(abs(fract(sys * 8.) - .5), .05) * step(sys, .62); vec2 q = vec2(a * 7., floor(sys * 16.));
    float note = smoothstep(.34, .22, length(vec2(fract(q.x) - .5, (fract(sys * 16.) - .5) * .5))) * step(.86, kHash(vec3(floor(q.x), q.y, floor(y)))) * step(sys, .6), fold = kNoise(vec3(a * 5., p.y * .7, 1.));
    c = vec3(.036, .026, .034) + .065 * fold; if (slot == 1) c = mix(vec3(.30, .028, .022), vec3(.58, .07, .04), fold); if (slot == 2) c = vec3(.82, .64, .38); float gild = max(stave * .65, note) * (slot == 2 ? 0. : 1.);
    c = mix(c, vec3(.85, .66, .34), gild); rough = mix(.26 + .28 * fold, .22, gild); metal = slot == 2 ? .94 : gild * .92; sRim = .38; sLit = gild * (.22 + .55 * uHeat + .45 * sin(y * 3. - uClock * 3.) * uHeat); sH = gild * .35 + fold * .65;`,
  // Bark of a dozen trees: graft scars bound round every limb, sap running gold in the furrows.
  'elder-graft-behemoth': `
    float kind_ = floor(p.y * 2.3 + kNoise(p * 1.4) * 1.3), who = kHash(vec3(kind_, 3., 8.)), scar = 1. - smoothstep(.0, .09, abs(fract(p.y * 2.3 + kNoise(p * 1.4) * 1.3) - .5) - .42);
    float fur = kRidge(vec3(p.x * 7., p.y * (1.2 + 2. * who), p.z * 7.) + who * 9., 4.), cork = kNoise(p * vec3(26., 7., 26.)), moss = smoothstep(.35, .8, n.y + .4 * kNoise(p * 6.) - .1);
    vec3 pale = mix(vec3(.24, .16, .10), vec3(.46, .40, .32), who); c = mix(pale * (.52 + .72 * cork), vec3(.042, .028, .018), fur); float seam = smoothstep(.93, 1., scar); c = mix(c, vec3(.36, .26, .14), seam * .58);
    c = mix(c, vec3(.12, .22, .045) * (.62 + kNoise(p * 40.)), moss * .85); if (slot == 1) c = mix(c, vec3(.14, .25, .06), .52); rough = .88; metal = 0.; sRim = .24; sH = cork * .55 - fur * 1.25 + moss * .65; sLit = fur * smoothstep(.42, .78, kNoise(vec3(p.x * 2., p.y * 2. - uClock * .2, p.z * 2.))) * (.28 + .9 * uHeat) * (1. - moss);`,
  // Smoked glass over liquor: it swirls inside the shell, amber at the bottom, green at the top.
  'mother-of-vials': `
    vec3 q = p + V * .22; float sw = kNoise(vec3(q.x * 3., q.y * 3. - uClock * .25, q.z * 3.) + kNoise(q * 2.)), bub = smoothstep(.8, .88, kNoise(vec3(q.x * 13., q.y * 13. - uClock * 1.1, q.z * 13.))), plate_ = kRidge(p * 3.2, 14.);
    vec3 liq = mix(vec3(.58, .25, .02), vec3(.28, .54, .04), smoothstep(.15, .6, h) * .6 + sw * .5); c = mix(vec3(.02, .026, .018), liq * .58, smoothstep(.32, .72, sw) * nv); if (slot == 2) c = vec3(.62, .42, .18) * (.72 + .5 * kNoise(p * 20.));
    rough = slot == 2 ? .24 : .04; metal = slot == 2 ? .94 : 0.; sRim = slot == 2 ? .25 : .85; sLit = slot == 2 ? 0. : nv * (smoothstep(.46, .78, sw) * .34 + bub * .72) + plate_ * .16 + uHeat * sw * nv * .48; sH = plate_ * -.55;`,
  // Porcelain broken and mended with gold, lit from inside.
  'seraph-last-light': `
    float cr = max(kRidge(p * 2.2 + 5., 26.), kRidge(p * 5. + 1., 34.) * .7), glaze = kNoise(p * 3.), fold = kNoise(vec3(atan(p.x, p.z) * 5., p.y * .8, 2.)), hem = kLine(abs(fract(p.y * 3.) - .5), .03);
    c = mix(vec3(.50, .44, .35), vec3(.74, .69, .60), glaze) * (.70 + .36 * fold); if (slot == 1) c *= vec3(.88, .82, .72); if (slot == 2) c = vec3(.88, .66, .26); float au = clamp(cr + hem * .55, 0., 1.); c = mix(c, vec3(.84, .58, .20), au);
    metal = slot == 2 ? .96 : au * .96; rough = mix(.12, .22, au); sRim = .34; sLit = cr * (.52 + .95 * uHeat) + (1. - nv) * .06; sH = -cr * .7 + fold * .38;`,
  // A hole in the scene with stars in it, and tomb-rock where the hole has not reached.
  'gravemass': `
    float rock = smoothstep(.42, .56, kNoise(p * 1.9 + 4.) + .16 * kNoise(p * 9.)), grit = kNoise(p * 30.), edge = smoothstep(.0, .5, rock) * (1. - smoothstep(.5, 1., rock));
    vec3 q = p * 3. + V * 1.4; float st = pow(kHash(floor(q * 11.)), 52.) * smoothstep(.5, .1, length(fract(q * 11.) - .5)), neb = kNoise(q * .9 + uClock * .03) * kNoise(q * 2.1);
    c = mix(vec3(.004, .002, .012), vec3(.18, .17, .22) * (.52 + .82 * grit), rock); if (slot == 2) c = mix(c, vec3(.28, .18, .52), .65); rough = mix(.38, .92, rock); metal = 0.; sRim = .95 * (1. - rock) + .16 * rock;
    sLit = (1. - rock) * (st * 3.0 + neb * (.30 + .42 * uHeat)) + edge * (.55 + .65 * uHeat); sH = rock * 1.45 + grit * .42 * rock;`,
  // Court black: velvet that swallows light, and the statute running down it in columns too small to read.
  'absent-magistrate': `
    float a = atan(p.x, p.z + .05), fold = kNoise(vec3(a * 5.5, p.y * .6, 3.)); vec2 q = vec2(a * 5. + 40., -p.y * 11. - uClock * .06); float col = step(.42, kHash(vec3(floor(q.x * .5), 1., 7.))), word = kGlyph(q, 2.) * col;
    c = vec3(.024, .018, .034) + vec3(.065, .048, .092) * pow(1. - nv, 1.35) + fold * .02; if (slot == 1) c = mix(vec3(.15, .014, .03), vec3(.28, .03, .06), fold); if (slot == 2) c = vec3(.68, .50, .22);
    rough = slot == 2 ? .24 : .92; metal = slot == 2 ? .96 : 0.; sRim = .48; sLit = slot == 2 ? 0. : word * (.22 + .65 * uHeat) * smoothstep(1., .45, h); sH = fold * .85;`,
  // Flayed for the vow: fibre laid along the limb, the old hide in rags, words cut into both.
  'crimson-rite': `
    p *= 1.6; float fib = kNoise(vec3(p.x * 34., p.y * 5., p.z * 8.)), strand = kRidge(vec3(p.x * 13., p.y * 2.5, p.z * 4.), 3.), hide = smoothstep(.5, .58, kNoise(p * 2.7 + 2.) + .1 * fib), rag = smoothstep(.44, .5, kNoise(p * 2.7 + 2.) + .1 * fib) * (1. - hide);
    vec2 q = vec2(p.z * 6. + p.x * 2.5 + 40., p.y * 3.4), f = fract(q) - .5; float tally = kHash(vec3(floor(q), 5.)), n3 = f.x * 5. + f.y * (tally > .75 ? 1.6 : -1.2), px = fwidth(n3) * .5; float cutt = smoothstep(.13 + px, .13 - px, abs(fract(n3) - .5) + .1 * smoothstep(.1, .4, abs(f.y))) * smoothstep(.4, .28, abs(f.y)) * step(abs(f.x), .4) * step(.5, tally) * (1. - .7 * smoothstep(.25, .6, px));
    if (slot == 1) { c = mix(vec3(.22, .016, .02), vec3(.52, .065, .06), kNoise(p * 4.)); sLit = kRidge(p * 4., 16.) * (.26 + .6 * uHeat); rough = .42; }
    else { c = mix(mix(vec3(.16, .01, .014), vec3(.50, .06, .05), strand * .7 + fib * .3), vec3(.065, .042, .048) * (.65 + .8 * fib), hide); c = mix(c, vec3(.60, .40, .32), rag * .65); rough = mix(.16 + .18 * fib, .68, hide); sLit = cutt * (.48 + .9 * uHeat) + strand * (1. - hide) * .08; sH = strand * .9 * (1. - hide) + hide * .95 - cutt * .7; }
    metal = 0.; sRim = .42;`,
  // One sheet of paper: creases where it was folded, printing that no longer lines up, ink soaking up from the hands and feet.
  'the-unfolded': `
    vec3 w = p * 3.1; float c1 = abs(fract(w.x + w.y * .58) - .5), c2 = abs(fract(w.x - w.y * .58 + w.z * .4) - .5), c3 = abs(fract(w.y * 1.16 + w.z * .3) - .5), cr = max(max(kLine(c1, .012), kLine(c2, .012)), kLine(c3, .012));
    float tone = kHash(vec3(floor(w.x + w.y * .58), floor(w.x - w.y * .58 + w.z * .4), floor(w.y * 1.16 + w.z * .3))), fibre = kNoise(p * vec3(50., 16., 50.)); vec2 q = vec2((p.x + p.z) * 9. + 40., p.y * 17.); float word = kGlyph(q, floor(tone * 5.)) * step(.45, tone);
    float soak = smoothstep(.34, .0, h + .16 * kNoise(p * 5.)); c = mix(vec3(.64, .58, .54), vec3(.92, .88, .80), tone) * (.88 + .16 * fibre); c = mix(c, vec3(.14, .05, .18), word * .75); c = mix(c, vec3(.08, .02, .12), soak); c = mix(c, vec3(1.), cr * .62 * (1. - soak));
    if (slot == 2) c = mix(c, uVein * .58, .55); rough = .78; metal = 0.; sRim = .32; sH = tone * .95 - cr * .45; sLit = cr * (.22 + .8 * uHeat) + soak * kRidge(p * 6., 12.) * .42;`,
  // Cloisonné: teal enamel cells in brass wire, minute marks, wear to the metal at the corners.
  'escapement-engine': `
    vec2 q = vec2(atan(p.x, p.z) * 3.2, p.y * 4.6), id = floor(q), f = fract(q) - .5; float pet = abs(length(f) - .3 - .06 * cos(atan(f.y, f.x) * 6.)), wire = max(kLine(pet, .016), kLine(.5 - max(abs(f.x), abs(f.y)), .022)), tick = kLine(abs(fract(q.y * 6.) - .5), .08) * step(.4, abs(f.x));
    float cel = kHash(vec3(id, 4.)), en = kNoise(p * 9.); c = mix(vec3(.014, .14, .17), vec3(.04, .34, .34), cel * .6 + en * .4); c = mix(c, vec3(.65, .07, .06), step(length(f), .2) * step(.6, cel)); wire = max(wire, tick);
    if (slot != 0) { c = vec3(.72, .50, .20) * (.68 + .5 * en); wire = 1.; } c = mix(c, slot == 0 ? vec3(.86, .62, .26) : c, wire); rough = mix(.08, .24, wire); metal = wire * .96; sH = wire * .75; sRim = .42; sLit = slot == 0 ? wire * (.12 + .55 * uHeat) : 0.;`,
  // Rolled plate: panel lines, bolts, hazard chevrons half worn away, and heat in the joints.
  'bulwark-prime': `
    vec3 g = abs(fract(p * vec3(1.9, 1.7, 1.9) + .13) - .5); float seam = 1. - smoothstep(.012, .03, min(g.x, min(g.y, g.z))), bolt_ = smoothstep(.09, .06, length(abs(g.xy) - vec2(.4))) + smoothstep(.09, .06, length(abs(g.zy) - vec2(.4)));
    float brush = kNoise(p * vec3(8., 60., 8.)), wear = smoothstep(.45, .7, kNoise(p * 5.) * .6 + kNoise(p * 19.) * .4), zone = step(.62, kHash(floor(p * vec3(1.9, 1.7, 1.9) + .13) + 4.)), chev = step(.5, fract((p.x + p.z) * 4.5 + abs(fract(p.y * 1.7) - .5) * 5.));
    vec3 steel = vec3(.22, .25, .28) * (.72 + .5 * brush), paint = mix(vec3(.06, .06, .07), vec3(.84, .38, .06), chev); c = mix(steel, paint, zone * (1. - wear)); if (slot == 2) c = mix(vec3(.60, .26, .05), steel, wear); c *= 1. - .72 * seam; c += clamp(bolt_, 0., 1.) * .10;
    rough = mix(.24 + .22 * brush, .58, zone * (1. - wear)); metal = mix(.94, .12, zone * (1. - wear)); sRim = .34; sH = -seam * 1.4 + clamp(bolt_, 0., 1.) * 1.1; sLit = seam * (.22 + .8 * uHeat);`,
};
export const SKINNED = Object.freeze(Object.keys(SKINS));
const SLOT = { body: 0, secondary: 1, accent: 2, glow: 3 };
const worn = new WeakMap();

/** Give every material of a boss's body its skin and the shared life uniforms. Safe to call again on the same body. */
export function skinBoss(meshes, id, life, { unit = 1, box = [0, 2], low = false } = {}) {
  for (const mesh of meshes) {
    const m = mesh.material; if (!m?.isMeshStandardMaterial || mesh.userData.kit) continue;
    const sculpt = m.name === 'sculpt', uniforms = { ...life, uSkinUnit: { value: 1 / unit }, uSkinBox: { value: [box[0], box[1]] }, uSlot: { value: SLOT[m.name] ?? 2 } };
    if (worn.has(m)) { Object.assign(worn.get(m), uniforms); m.needsUpdate = true; continue; }
    worn.set(m, uniforms);
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = (shader, renderer) => { prev?.call(m, shader, renderer); (sculpt ? patchSculpt : patchSkin)(shader, uniforms, id, low); };
    m.customProgramCacheKey = () => `${key ? key() : ''}|boss-${sculpt ? 'sculpt' : id}${low ? '-low' : ''}`;
    m.needsUpdate = true;
  }
}

// A sculpted boss brings its own colour, relief and a map of what glows: cracks, runes, eyes. That map is the vein here.
// It smoulders at rest, rises with the phase, and floods from the feet up during a wind-up.
export function patchSculpt(shader, uniforms) {
  if (shader.fragmentShader.includes('uSkinUnit')) return;
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = liveProject(shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSkinP; varying vec3 vSkinN; varying vec3 vLifeW;')
    .replace('#include <skinning_vertex>', `#include <skinning_vertex>\nvSkinP = position; vSkinN = normal;${LIFE_VERTEX}`));
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uSkinUnit; uniform vec2 uSkinBox; varying vec3 vSkinP; varying vec3 vSkinN;\n${NOISE}${LIFE_PARS}${LIFE_FRAGMENT}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${LIFE_CUT}`)
    .replace('#include <lights_physical_fragment>', `{
  float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), fr = pow(1. - nv, 3.), lit = max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));
  float h = clamp((vSkinP.y - uSkinBox.x) / max(uSkinBox.y - uSkinBox.x, .01), 0., 1.), climb = smoothstep(0., .25, uCharge * 1.3 - h * .3);
  float drift = .72 + .5 * kNoise(vSkinP * uSkinUnit * 5. - vec3(0., uClock * (.25 + .5 * uHeat), 0.));   // heat moves inside it
  totalEmissiveRadiance *= min(2.6, drift * (.85 + .75 * uHeat + 1.7 * climb * uCharge + 1.2 * uFlash));
  totalEmissiveRadiance += uVein * kPale(diffuseColor.rgb) * fr * min(.7, .08 + .12 * uHeat + .24 * uCharge + .6 * uFlash);
  if (lifeEdge > 0.) totalEmissiveRadiance = mix(totalEmissiveRadiance, uBurn * 1.8, lifeEdge);
}
#include <lights_physical_fragment>`);
}

export function patchSkin(shader, uniforms, id, low = false) {
  if (shader.fragmentShader.includes('uSkinUnit')) return;
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = liveProject(shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSkinP; varying vec3 vSkinN; varying vec3 vLifeW;')
    .replace('#include <skinning_vertex>', `#include <skinning_vertex>\nvSkinP = position; vSkinN = normal;${LIFE_VERTEX}`));
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uSkinUnit; uniform vec2 uSkinBox; uniform float uSlot; varying vec3 vSkinP; varying vec3 vSkinN;\n${NOISE}${LIFE_PARS}${LIFE_FRAGMENT}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${LIFE_CUT}`)
    .replace('#include <normal_fragment_begin>', `
float sLit = 0., sRim = 0., sH = 0.;
if (uSlot < 2.5) {
  int slot = int(uSlot + .5); vec3 p = vSkinP * uSkinUnit, n = normalize(vSkinN), V = normalize(vViewPosition), c = diffuseColor.rgb; float h = clamp((vSkinP.y - uSkinBox.x) / max(uSkinBox.y - uSkinBox.x, .01), 0., 1.);
  float nv = clamp(abs(dot(normalize(vNormal), V)), 0., 1.), rough = roughnessFactor, metal = metalnessFactor;
  {${SKINS[id]}
  }
  float shade = clamp(dot(diffuseColor.rgb, vec3(.3, .6, .1)) * 1.6 + .55, .55, 1.15); diffuseColor.rgb = c * shade; roughnessFactor = clamp(rough, .05, 1.); metalnessFactor = clamp(metal, 0., 1.);
}
#include <normal_fragment_begin>`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${low ? '' : 'normal = kBump(-vViewPosition, normal, sH * .022 / uSkinUnit * .5);'}`)
    .replace('#include <lights_physical_fragment>', `{
  float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), fr = pow(1. - nv, 2.6);
  // Charge climbs the veins from the feet, then holds: the body is lit just before it lands the blow.
  float climb = smoothstep(0., .25, uCharge * 1.3 - clamp((vSkinP.y - uSkinBox.x) / max(uSkinBox.y - uSkinBox.x, .01), 0., 1.) * .3), beat = .85 + .15 * sin(uClock * (2. + 5. * uHeat));
  // What is already pale in the sun does not glow as well, or a charging angel is a hole in the picture.
  totalEmissiveRadiance += uVein * kPale(diffuseColor.rgb) * min(1.5, sLit * beat * (1. + 2.4 * climb * uCharge) + sRim * fr * (.3 + .3 * uHeat) + fr * uCharge * .35 + uFlash * (fr * .9 + sLit));
  if (lifeEdge > 0.) totalEmissiveRadiance = mix(totalEmissiveRadiance, uBurn * 1.8, lifeEdge);
}
#include <lights_physical_fragment>`);
}
