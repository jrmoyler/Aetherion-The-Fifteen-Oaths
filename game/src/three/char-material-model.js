// Character material model: pure tables and functions (no WebGL, constructs in Node).
//
// Every character surface (sheet costume kinds, the baked garment atlas that still carries the held weapon and
// hands, forged arsenal armor and weapons, the procedural head) is resolved to one physical class. A class names
// a physically plausible parameter set (dielectric F0 ~ 4 %, metals rough .2-.5, cloth with sheen instead of a
// specular hotspot, lacquer as a clear coat over a coloured base) and the detail channel of the shared
// procedural detail texture (char-material-detail.js) that gives it micro relief.
//
// Tiers decide which lobes exist at all. Lobes are compiled per tier (one program per material family and
// tier), never per hero, so the permutation count stays at families x tiers.

/** Detail texture channels (RGBA of the shared tile). */
export const DETAIL_CHANNEL = Object.freeze({ none: -1, weave: 0, grain: 1, brushed: 2, hammered: 3 });

/**
 * Physical classes. roughness = [min, max] clamp applied after the authored value; detailScale = metres per
 * detail tile (one tile = 256 texels); edge = how strongly convex edges wear (metal brightens, coats chip).
 */
export const MATERIAL_CLASSES = Object.freeze({
  cloth:   { roughness: [.62, .98], metalness: 0,   specular: .3,  sheen: 1,   sheenRoughness: .62, clearcoat: 0,   clearcoatRoughness: .5, anisotropy: 0,   detail: 'weave',    detailScale: .045, detailStrength: 1,   edge: .15 },
  leather: { roughness: [.4, .82],  metalness: 0,   specular: .6,  sheen: .18, sheenRoughness: .45, clearcoat: .2,  clearcoatRoughness: .45, anisotropy: 0, detail: 'grain',    detailScale: .06,  detailStrength: .9,  edge: .55 },
  metal:   { roughness: [.16, .55], metalness: 1,   specular: 1,   sheen: 0,   sheenRoughness: .5,  clearcoat: 0,   clearcoatRoughness: .3, anisotropy: .45, detail: 'brushed',  detailScale: .12,  detailStrength: .7,  edge: 1 },
  forged:  { roughness: [.28, .72], metalness: .9,  specular: 1,   sheen: 0,   sheenRoughness: .5,  clearcoat: 0,   clearcoatRoughness: .3, anisotropy: .15, detail: 'hammered', detailScale: .09,  detailStrength: 1,   edge: .9 },
  lacquer: { roughness: [.32, .7],  metalness: 0,   specular: .5,  sheen: 0,   sheenRoughness: .5,  clearcoat: 1,   clearcoatRoughness: .07, anisotropy: 0, detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: .7 },
  ceramic: { roughness: [.22, .8],  metalness: 0,   specular: .5,  sheen: 0,   sheenRoughness: .5,  clearcoat: .8,  clearcoatRoughness: .1,  anisotropy: 0, detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: .6 },
  wood:    { roughness: [.4, .92],  metalness: 0,   specular: .4,  sheen: .08, sheenRoughness: .7,  clearcoat: .1,  clearcoatRoughness: .4, anisotropy: 0, detail: 'grain',    detailScale: .14,  detailStrength: .35, edge: .35 },
  skin:    { roughness: [.42, .78], metalness: 0,   specular: .5,  sheen: .1,  sheenRoughness: .6,  clearcoat: 0,   clearcoatRoughness: .5, anisotropy: 0,   detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: 0 },
  hair:    { roughness: [.45, .88], metalness: 0,   specular: .25, sheen: .2,  sheenRoughness: .5,  clearcoat: 0,   clearcoatRoughness: .5, anisotropy: 0,   detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: 0 },
  glass:   { roughness: [.04, .35], metalness: 0,   specular: 1,   sheen: 0,   sheenRoughness: .5,  clearcoat: .6,  clearcoatRoughness: .05, anisotropy: 0, detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: .2 },
  emissive:{ roughness: [.2, .6],   metalness: 0,   specular: .5,  sheen: 0,   sheenRoughness: .5,  clearcoat: .3,  clearcoatRoughness: .2, anisotropy: 0,   detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: 0 },
  hollow:  { roughness: [.8, 1],    metalness: 0,   specular: .2,  sheen: 0,   sheenRoughness: .5,  clearcoat: 0,   clearcoatRoughness: .5, anisotropy: 0,   detail: 'none',     detailScale: .1,   detailStrength: 0,   edge: 0 },
});
export const CLASS_NAMES = Object.freeze(Object.keys(MATERIAL_CLASSES));

/** Sheet costume `sm.z` kinds (sheets/material.js DETAIL) to physical classes. Index = kind. */
export const KIND_CLASS = Object.freeze([
  'cloth',   // 0 dyed twill
  'ceramic', // 1 fired ceramic (glazed porcelain plates)
  'leather', // 2 leather
  'forged',  // 3 oxidized iron
  'skin',    // 4 skin
  'hair',    // 5 hair locks
  'hollow',  // 6 vents and buckle insides
  'emissive',// 7 ember
  'metal',   // 8 polished brass, gold, bronze, steel
  'wood',    // 9 wood
  'wood',    // 10 bamboo
  'lacquer', // 11 enamel, porcelain glaze, lacquer
  'glass',   // 12 glass
  'glass',   // 13 ice, crystal
  'ceramic', // 14 nacre
]);

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Hue (0-1), saturation and value of an sRGB-ish triple in 0-1. */
export function hsv(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 1e-6) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h / 6, s: max > 1e-6 ? d / max : 0, v: max };
}

const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const step = (e, x) => (x < e ? 0 : 1);

/**
 * Soft class weights of one garment-atlas texel from its base colour (0-1, sRGB) and ORM sample: the JS twin
 * of GARMENT_CLASSIFY below, line for line (soft edges avoid hard seams across atlas islands).
 * @returns {{metal:number, lacquer:number, leather:number, skin:number, cloth:number}} summing to 1
 */
export function classifyWeights(color, orm) {
  const { h, s, v } = hsv(color.r, color.g, color.b), metal = orm.metalness ?? 0, rough = orm.roughness ?? 1;
  const wMetal = smooth(.4, .6, metal);
  const wLac = (1 - wMetal) * (1 - smooth(.37, .47, rough)) * step(.08, v);
  const warm = smooth(0, .03, h) * (1 - smooth(.11, .14, h));
  const rest = (1 - wMetal) * (1 - wLac);
  const wSkin = rest * warm * smooth(.18, .26, s) * (1 - smooth(.58, .66, s)) * smooth(.3, .4, v) * smooth(.36, .44, rough) * (1 - smooth(.71, .79, rough));
  const wLea = Math.max(0, (rest - wSkin) * warm * (1 - smooth(.4, .5, v)) * (1 - smooth(.74, .82, rough)));
  return { metal: wMetal, lacquer: wLac, leather: wLea, skin: wSkin, cloth: Math.max(0, 1 - wMetal - wLac - wLea - wSkin) };
}

/** Dominant class of one garment-atlas texel. @returns {'metal'|'lacquer'|'leather'|'skin'|'cloth'} */
export function classifyTexel(color, orm) {
  const w = classifyWeights(color, orm);
  return Object.keys(w).reduce((best, k) => (w[k] > w[best] ? k : best), 'cloth');
}

/** Same thresholds as classifyTexel, as weights in GLSL (soft edges avoid hard seams across atlas islands). */
export const GARMENT_CLASSIFY = /* glsl */`
  vec3 cmHsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));
    vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);}
  // x metal, y lacquer, z leather, w skin; cloth is what remains.
  vec4 cmClassify(vec3 base,float metal,float rough){
    vec3 c=cmHsv(base);
    float wMetal=smoothstep(.4,.6,metal);
    float wLac=(1.-wMetal)*(1.-smoothstep(.37,.47,rough))*step(.08,c.z);
    float warm=smoothstep(.0,.03,c.x)*(1.-smoothstep(.11,.14,c.x));
    float rest=(1.-wMetal)*(1.-wLac);
    float wSkin=rest*warm*smoothstep(.18,.26,c.y)*(1.-smoothstep(.58,.66,c.y))*smoothstep(.3,.4,c.z)*smoothstep(.36,.44,rough)*(1.-smoothstep(.71,.79,rough));
    float wLea=(rest-wSkin)*warm*(1.-smoothstep(.4,.5,c.z))*(1.-smoothstep(.74,.82,rough));
    return vec4(wMetal,wLac,max(wLea,0.),wSkin);
  }
`;

/** Rendering tiers. `physical` false = MeshStandard-equivalent path (no sheen/clearcoat defines). */
export const TIERS = Object.freeze({
  low:    { physical: false, sheen: false, clearcoat: false, detail: 'planar',    detailTaps: 1, edgeWear: false, rim: true, pulse: true,  sss: false },
  medium: { physical: true,  sheen: true,  clearcoat: true,  detail: 'triplanar', detailTaps: 3, edgeWear: true,  rim: true, pulse: true,  sss: true },
  high:   { physical: true,  sheen: true,  clearcoat: true,  detail: 'triplanar', detailTaps: 3, edgeWear: true,  rim: true, pulse: true,  sss: true },
  ultra:  { physical: true,  sheen: true,  clearcoat: true,  detail: 'triplanar', detailTaps: 3, edgeWear: true,  rim: true, pulse: true,  sss: true },
});
export const tierOf = (quality) => TIERS[quality] ?? TIERS.high;

/** Material parameters for one class at one tier, lobes the tier lacks set to zero. */
export function classParams(name, quality = 'high') {
  const c = MATERIAL_CLASSES[name] ?? MATERIAL_CLASSES.cloth, t = tierOf(quality);
  return {
    ...c,
    sheen: t.sheen ? c.sheen : 0,
    clearcoat: t.clearcoat ? c.clearcoat : 0,
    anisotropy: t.physical ? c.anisotropy : 0,
    detailChannel: t.detail === 'none' ? -1 : DETAIL_CHANNEL[c.detail],
    edge: t.edgeWear ? c.edge : 0,
  };
}

/**
 * Per-kind uniform table for the costume shader: two vec4 per kind, flattened.
 *   A = (sheen, clearcoat, clearcoatRoughness, detail channel)   B = (detail scale m, detail strength, edge, specular)
 */
export function kindTable(quality = 'high') {
  const A = new Float32Array(KIND_CLASS.length * 4), B = new Float32Array(KIND_CLASS.length * 4);
  KIND_CLASS.forEach((name, i) => {
    const p = classParams(name, quality);
    A.set([p.sheen, p.clearcoat, p.clearcoatRoughness, p.detailChannel], i * 4);
    B.set([p.detailScale, p.detailStrength, p.edge, p.specular], i * 4);
  });
  return { A, B, count: KIND_CLASS.length };
}

/**
 * Character separation light. Inputs are read from the scene's key (sun/moon) and hemisphere lights, which the
 * atmosphere already tints per realm mood, so the rim follows every REALM_MOOD by construction.
 * @param {{keyY:number, keyIntensity:number, keyColor:number[], skyColor:number[], hemiIntensity:number}} s
 * @returns {{color:number[], strength:number, power:number}} linear colour already multiplied by strength
 */
export function rimParams({ keyY = .5, keyIntensity = 2, keyColor = [1, 1, 1], skyColor = [.6, .7, .9], hemiIntensity = .6 } = {}) {
  // Daylight from the key's strength (sun up to ~3.3, the moon key ~.3, celestial-light.js) and its elevation:
  // the moon key also sits above the horizon, so elevation alone cannot tell night from day.
  const s = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const day = s(.45, 1.8, keyIntensity) * s(-.1, .12, keyY);
  // Ambient is what flattens a silhouette against the backdrop; the darker the scene, the more of a kicker the
  // hero needs to stay readable (but never a glow outline).
  const ambient = clamp01(hemiIntensity / .8);
  // Low sun (dusk, dawn) rakes the silhouette: a golden kicker reads strongly then.
  const low = day * (1 - s(.12, .45, keyY));
  const strength = .2 + (1 - day) * .95 + low * .45 + (1 - ambient) * .1;
  // Day: the sun's own colour wrapped around the silhouette. Night: cool sky/moon light.
  const keyN = Math.max(...keyColor, 1e-3), skyN = Math.max(...skyColor, 1e-3);
  const color = [0, 1, 2].map((i) => {
    const dayC = keyColor[i] / keyN, nightC = (skyColor[i] / skyN) * .6 + [.2, .27, .4][i];
    return (dayC * day + nightC * (1 - day)) * strength * (.8 + .4 * day * Math.min(1, keyIntensity / 3));
  });
  return { color, strength, power: 1.8 + day * (1 - low) * .9 };
}

/** Emissive inlay pulse: a slow breath at rest, a quicker swell while the actor is in combat (0..1 combat). */
export function inlayPulse(t, combat = 0) {
  const rest = .82 + .08 * Math.sin(t * 1.3);
  const fight = .95 + .45 * (.5 + .5 * Math.sin(t * 6.2)) ;
  return rest * (1 - combat) + fight * combat;
}
