// Physical finishing for character hard-surface and atlas materials: the baked garment atlas (which now carries
// the held weapon and any unreplaced costume), forged arsenal armor, and arsenal weapons slung on the back.
//
// All three go through one patch, withClassDetail(): rest-space detail from the shared tile, worn convex edges,
// per-class sheen/clearcoat, an element-tinted emissive inlay that breathes (and swells in combat) and the
// shared rim term. One program per (family, tier).
import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import { weathered } from './weathering.js';
import { classParams, tierOf, GARMENT_CLASSIFY, DETAIL_CHANNEL } from './char-material-model.js';
import { DETAIL_GLSL, bindDetail } from './char-material-detail.js';
import { withRim } from './char-material-rim.js';

const vec4 = (a) => `vec4(${a.map((v) => (+v).toFixed(4)).join(',')})`;
// Class constant (detail scale m, channel, strength, edge) and lobes (sheen, clearcoat, coat roughness, spec).
function classConst(name, quality) {
  const p = classParams(name, quality);
  return { detail: vec4([p.detailScale, p.detailChannel, p.detailStrength, p.edge]), lobes: vec4([p.sheen, p.clearcoat, p.clearcoatRoughness, p.specular]), p };
}

/**
 * @param material Standard or Physical material (mutated)
 * @param o.quality tier name; o.cls single physical class, or o.classify true for per-texel atlas classes
 * @param o.pulse shared `{ value }` uniform for emissive inlays; o.inlay element colour (Color) for the tint
 */
export function withClassDetail(material, { quality = 'high', cls = 'forged', classify = false, pulse = null, inlay = null } = {}) {
  const tier = tierOf(quality);
  const tex = bindDetail(material);
  const pulseU = pulse ?? { value: 1 }, inlayU = { value: new Color(inlay ?? '#ffffff') };
  material.userData.cmPulse = pulseU;
  const C = classify ? null : classConst(cls, quality);
  const K = classify ? Object.fromEntries(['metal', 'forged', 'lacquer', 'leather', 'skin', 'cloth'].map((n) => [n, classConst(n, quality)])) : null;
  // Weights: x metal, y lacquer, z leather, w skin (cloth = remainder). Single-class materials use a fixed set.
  const weights = classify
    ? `cmW = cmClassify(pow(max(diffuseColor.rgb, 0.), vec3(1. / 2.2)), metalnessFactor, roughnessFactor);`
    : `cmW = vec4(${['metal', 'forged'].includes(cls) ? 1 : 0}., ${['lacquer', 'ceramic'].includes(cls) ? 1 : 0}., ${cls === 'leather' ? 1 : 0}., 0.);`;
  // Per-texel class constants blend from the weights (rough metal reads as forged, glossy as polished).
  const blend = classify ? `
    float cmCloth = clamp(1. - cmW.x - cmW.y - cmW.z - cmW.w, 0., 1.);
    float cmRoughMetal = smoothstep(.38, .55, roughnessFactor);
    vec4 cmD = mix(${K.metal.detail}, ${K.forged.detail}, cmRoughMetal) * cmW.x + ${K.lacquer.detail} * cmW.y + ${K.leather.detail} * cmW.z + ${K.skin.detail} * cmW.w + ${K.cloth.detail} * cmCloth;
    cmL = ${K.metal.lobes} * cmW.x + ${K.lacquer.lobes} * cmW.y + ${K.leather.lobes} * cmW.z + ${K.skin.lobes} * cmW.w + ${K.cloth.lobes} * cmCloth;
    // channel cannot be blended: take the dominant class's
    float cmCh = cmW.x > .5 ? (cmRoughMetal > .5 ? ${DETAIL_CHANNEL.hammered}. : ${DETAIL_CHANNEL.brushed}.) : cmW.y > .5 ? -1. : cmW.z > .5 ? ${DETAIL_CHANNEL.grain}. : cmW.w > .5 ? -1. : ${DETAIL_CHANNEL.weave}.;
    // a roughness floor so cloth never reads as wet plastic
    roughnessFactor = mix(roughnessFactor, max(roughnessFactor, .58), cmCloth);`
    : `vec4 cmD = ${C.detail}; cmL = ${C.lobes}; float cmCh = cmD.y;`;
  const FRAG = /* glsl */`
  {
    ${weights}
    ${blend}
    // class contrast at distance: polished metal tighter, hide darker and satin, broad albedo breakup
    roughnessFactor = mix(roughnessFactor, roughnessFactor * .6, cmW.x);
    diffuseColor.rgb *= (1. - .2 * cmW.z) * (1. + (texture2D(cmDetailTex, vCmP.xy * .9 + vCmP.z * .37).g - .5) * .12);
    float h = cmCh > -.5 ? cmPick(cmDetail(vCmP, vCmN, cmD.x), cmCh) * cmD.z : 0.;
    cmH = h * cmD.x * (cmCh > 2.5 ? .006 : cmCh > 1.5 ? .0012 : .003);
    roughnessFactor = clamp(roughnessFactor + h * (cmCh > 1.5 ? .08 : .04), .05, 1.);
    diffuseColor.rgb *= 1. + h * .04;
  #if CM_EDGE
    float edge = cmEdge(normalize(vNormal), -vViewPosition) * cmD.w;
    float metalW = cmW.x;
    // Folded steel layers in bind space. Suppress the fine lines beyond the
    // resolving distance and leave bright, polished cutting edges clean.
    float foldPhase = 950. * (vCmP.x + .27 * vCmP.z) + 3. * sin(32. * vCmP.y + 8. * vCmP.z);
    float folds = sin(foldPhase) * (1. - smoothstep(.6, 2.9, fwidth(foldPhase)))
                * metalW * (1. - clamp(edge, 0., 1.));
    roughnessFactor += .073 * folds;
    diffuseColor.rgb *= 1. + .055 * folds;
    diffuseColor.rgb *= 1. + edge * .4 * metalW;
    roughnessFactor = clamp(roughnessFactor - edge * .2 * metalW + edge * .14 * (1. - metalW), .06, 1.);
    cmCoat = 1. - edge * .7;
  #endif
  }`;
  const LOBES = /* glsl */`
  material.specularColor *= mix(cmL.w, 1., metalnessFactor);
  #ifdef USE_SHEEN
    material.sheenColor = mix(vec3(.08), diffuseColor.rgb * 2.2 + .04, .7) * cmL.x;
  #endif
  #ifdef USE_CLEARCOAT
    material.clearcoat = saturate(cmL.y * cmCoat);
    material.clearcoatRoughness = min(max(cmL.z + geometryRoughness, .0525), 1.);
  #endif`;
  const defines = `#define CM_DETAIL_TAPS ${tier.detailTaps}\n#define CM_EDGE ${tier.edgeWear ? 1 : 0}\n`;
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    Object.assign(shader.uniforms, { cmDetailTex: { value: tex }, cmPulse: pulseU, cmInlay: inlayU });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCmP;\nvarying vec3 vCmN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCmP = position; vCmN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${defines}#include <common>\nvarying vec3 vCmP;\nvarying vec3 vCmN;\nuniform float cmPulse;\nuniform vec3 cmInlay;\nvec4 cmW = vec4(0.), cmL = vec4(0.);\nfloat cmH = 0., cmCoat = 1.;\n${DETAIL_GLSL}${classify ? GARMENT_CLASSIFY : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${FRAG}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = cmBump(-vViewPosition, normal, cmH);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${LOBES}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float lum = dot(totalEmissiveRadiance, vec3(.2126, .7152, .0722));
          totalEmissiveRadiance = mix(totalEmissiveRadiance, cmInlay * lum * 1.3, .35) * cmPulse * 1.6; }`);
  };
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|cmc:${classify ? 'atlas' : cls}:${tier.detailTaps}${tier.edgeWear ? 'e' : ''}`;
  material.needsUpdate = true;
  return withRim(material);
}

/** Physical (or, on low, standard) twin of a material, keeping its maps and factors. */
export function physicalTwin(source, quality, lobes = {}) {
  const tier = tierOf(quality);
  const m = tier.physical ? new MeshPhysicalMaterial() : new MeshStandardMaterial();
  for (const k of ['name', 'map', 'normalMap', 'normalMapType', 'normalScale', 'aoMap', 'aoMapIntensity', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'emissive', 'emissiveIntensity', 'side', 'vertexColors', 'color', 'roughness', 'metalness', 'transparent', 'opacity', 'alphaTest', 'envMapIntensity']) {
    if (source[k] !== undefined) m[k] = source[k]?.clone && !source[k].isTexture ? source[k].clone() : source[k];
  }
  if (tier.physical) {
    for (const k of ['anisotropy', 'anisotropyRotation', 'anisotropyMap', 'clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'specularIntensity', 'iridescence']) if (source[k] !== undefined && source[k] !== null) m[k] = source[k];
    if (source.sheenColor?.isColor) m.sheenColor.copy(source.sheenColor);
    // A sheen/clearcoat of 1 compiles the lobe; the class pass dials it per texel.
    if (tier.sheen && lobes.sheen) m.sheen = 1;
    if (tier.clearcoat && lobes.clearcoat) { m.clearcoat = 1; m.clearcoatRoughness = .15; }
    if (!tier.clearcoat) m.clearcoat = 0;
    if (!tier.sheen) m.sheen = 0;
  }
  return m;
}

/** Baked garment atlas (held weapon, hands, unreplaced costume): per-texel class from base colour + ORM. */
export function garmentMaterial(source, quality = 'high', { pulse = null, inlay = null } = {}) {
  const m = physicalTwin(source, quality, { sheen: true, clearcoat: true });
  if (m.normalScale) m.normalScale.multiplyScalar(.85);
  withClassDetail(m, { quality, classify: true, pulse, inlay });
  m.userData.garment = true;
  return m;
}

/** Forged arsenal armor surfaces (vertex coloured, two buckets: metal and matte). */
export function forgeMaterial(kind, roughness, quality = 'high', opts = {}) {
  const metal = kind === 'metal';
  const m = physicalTwin(new MeshStandardMaterial({ name: `arsenal-${kind}`, vertexColors: true, metalness: metal ? .88 : 0, roughness }), quality, { sheen: !metal });
  return weathered(withClassDetail(m, { quality, cls: metal ? (roughness > .42 ? 'forged' : 'metal') : 'leather', ...opts }), { held: true, amount: .5 });
}

// Arsenal weapon GLB materials are shared by every clone of the model; their upgrade is shared the same way.
const upgraded = new Map();
/** Shared upgraded twin of an arsenal weapon material (per source material and tier). Never dispose it per actor. */
export function arsenalWeaponMaterial(source, quality = 'high') {
  if (source.userData?.cmArsenal) return source;
  let byTier = upgraded.get(source);
  if (!byTier) upgraded.set(source, byTier = new Map());
  if (!byTier.has(quality)) {
    const metal = (source.metalness ?? 0) > .5;
    const m = physicalTwin(source, quality, { sheen: !metal });
    const cls = metal ? ((source.roughness ?? .5) > .42 ? 'forged' : 'metal') : (source.roughness ?? 1) < .4 ? 'lacquer' : 'leather';
    if (cls === 'lacquer' && tierOf(quality).clearcoat) { m.clearcoat = 1; m.clearcoatRoughness = .15; }
    weathered(withClassDetail(m, { quality, cls }), { held: true, amount: .5 });
    m.userData.cmArsenal = true;
    byTier.set(quality, m);
  }
  return byTier.get(quality);
}
