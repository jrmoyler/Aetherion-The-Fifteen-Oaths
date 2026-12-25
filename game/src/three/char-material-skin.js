// Tier finishing for the procedural head: skin, eyes, hair cards and face gear.
//
// Skin uses a two-lobe specular, the usual real-time skin model: the base physical lobe (broad, ~.6 rough)
// plus a faint sharp clear-coat lobe for the oily epidermis, both shadowed by three's own light loop. Pores and
// creases (negative rest-space height `csH` from surface.js) act as cavity occlusion on both lobes. The wrap /
// subsurface tint already lives in head.js (SSS_GLSL); here the tier decides which lobes compile.
// Eyes get a wet catch-light that does not depend on the sun facing the camera, and a Fresnel tear film.
import { tierOf } from './char-material-model.js';
import { withRim } from './char-material-rim.js';

/** Skin lobe settings per tier (pure; tested). */
export function skinLobes(quality = 'high') {
  const t = tierOf(quality);
  return {
    sheen: t.sheen ? null : 0,                 // null keeps the profile's own (peach-fuzz) sheen
    clearcoat: t.clearcoat ? .18 : 0,          // the oily second lobe
    clearcoatRoughness: .3,
    cavity: t.physical ? .55 : .35,
  };
}

function patch(material, tag, pars, hooks) {
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (pars) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${pars}`);
    for (const [chunk, glsl] of hooks) shader.fragmentShader = shader.fragmentShader.replace(chunk, `${chunk}\n${glsl}`);
  };
  material.customProgramCacheKey = () => `${key ? key() : ''}|${tag}`;
  material.needsUpdate = true;
  return material;
}

/** Skin material (a per-actor clone of head.js skinMaterial). */
export function finishSkin(material, quality = 'high') {
  const L = skinLobes(quality);
  if (L.sheen === 0 && 'sheen' in material) material.sheen = 0;
  if ('clearcoat' in material) { material.clearcoat = L.clearcoat; material.clearcoatRoughness = L.clearcoatRoughness; }
  patch(material, `skin-lobes:${L.clearcoat ? 'cc' : 'b'}`, `float cmCav = 0.;`, [
    // csH is the surface.js height: pores and wrinkles are negative.
    ['#include <normal_fragment_maps>', `cmCav = clamp(-csH * 1.6, 0., 1.) * ${L.cavity.toFixed(2)};`],
    ['#include <lights_physical_fragment>', `material.specularColor *= 1. - cmCav * .6;
      #ifdef USE_CLEARCOAT
        material.clearcoat *= 1. - cmCav;
      #endif`],
    ['#include <lights_fragment_end>', 'reflectedLight.indirectSpecular *= 1. - cmCav * .5;'],
  ]);
  return withRim(material);
}

/** Eye material: wet catch-light and tear-film Fresnel. */
export function finishEye(material, quality = 'high') {
  const t = tierOf(quality);
  if (!t.clearcoat && 'clearcoat' in material) material.clearcoat = 0;
  patch(material, 'eye-wet-2', null, [
    ['#include <lights_fragment_end>', `{
      vec3 ev = normalize(vViewPosition), en = normalize(vNormal);
      vec3 rr = reflect(-ev, en);
      // A narrow, pixel-filtered catchlight. Reduce its energy as the
      // cornea shrinks so the pupil does not flash white at a distance.
      float ca = dot(rr, normalize(vec3(-.3, .115, .95)));
      float width = clamp(fwidth(ca), .002, .15);
      float catchL = smoothstep(.994 - width, .994 + width, ca)
                     * (.68 * min(1., .012 / width));
      float film = pow(1. - clamp(dot(en, ev), 0., 1.), 4.);
      reflectedLight.directSpecular += (vec3(.74, .72, .67) + cmRimColor * .2) * catchL + vec3(.012, .013, .015) * film;
    }`],
  ]);
  return withRim(material);
}

/** Hair, face gear and other head materials: drop lobes the tier lacks, add the rim. */
export function finishHeadPart(material, quality = 'high') {
  const t = tierOf(quality);
  if (!t.sheen && material.sheen) material.sheen = 0;
  if (!t.clearcoat && material.clearcoat) material.clearcoat = 0;
  return withRim(material);
}
