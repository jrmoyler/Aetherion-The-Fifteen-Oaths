// Subsurface scattering for the painted hero bodies.
//
// Their skin, cloth and metal share one texture, so skin is found twice over: the vertex says whether a head, an arm or a
// hand carries it, the pixel says whether it has the colour of flesh. The registered portrait knows its own face exactly.
// The light itself is the usual three-part approximation: wrapped diffuse past the terminator, a band of blood red along
// it, and light through thin parts (ears, nostrils, fingers) seen against the sun.
import { BufferAttribute } from 'three';
import { SELF_SHADE } from '../char-material-rim.js';

const HEAD = /^(head|neck|jaw)/, LIMB = /^(hand|thumb|finger|forearm|upperarm)/;
/** 0..1 per vertex: could this be skin, by the bones that move it? Heads fully, arms and hands a little less. */
export function skinReach(names, indices, weights) {
  const worth = names.map((n) => HEAD.test(n) ? 1 : LIMB.test(n) ? .85 : 0), out = new Uint8Array(indices.count);
  for (let i = 0; i < out.length; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) w += (worth[indices.getComponent(i, k)] ?? 0) * weights.getComponent(i, k);
    out[i] = Math.round(255 * Math.max(0, Math.min(1, (w - .25) / .5)));
  }
  return out;
}

/** How much of a pixel is skin, by its paint and by what carries it. Shared with heroRelief.js. */
const FLESH = /* glsl */`#define HERO_SKIN
varying float vHeroSkin;
float heroFlesh(vec3 paint) {
  // Flesh runs from red-brown to rose: red leads, blue trails, green lies between, and it is never vivid.
  vec3 tone = sqrt(max(paint, 0.));
  float hi = max(tone.r, max(tone.g, tone.b)), lo = min(tone.r, min(tone.g, tone.b)), sat = (hi - lo) / max(hi, .02);
  float hue = tone.r >= hi - .001 && tone.b <= tone.g + .03 ? (tone.g - lo) / max(hi - lo, .01) : 0.;
  return vHeroSkin * smoothstep(.16, .30, hue) * (1. - smoothstep(.74, .88, hue)) * smoothstep(.07, .17, sat) * (1. - smoothstep(.58, .74, sat)) * smoothstep(.12, .28, hi);
}
`;

const SCATTER = /* glsl */`
#if NUM_DIR_LIGHTS > 0
{
  float skin = heroFlesh(diffuseColor.rgb);
  #ifdef HERO_PORTRAIT
    skin = max(skin, skinWeight * (1. - cornea));
  #endif
  skin *= 1. - smoothstep(.1, .35, metalnessFactor);
  if (skin > .01) {
    vec3 toSun = directionalLights[0].direction, eye = normalize(vViewPosition);
    float nl = dot(normal, toSun), past = max(0., (nl + .5) / 1.5) - max(0., nl), band = (nl - .02) / .15;
    // A head shades its own far side. Ask again with a hand's breadth of leeway: only what stands clear of the body counts.
    float open = 1.;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      #ifdef SHADOW_PLANE
        shadowPlane = vec2(0.);
      #endif
      // Plain three.js, without the soft shadow patch, compiles this as well.
      if (receiveShadow) { open = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias - cmSelfShade, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]); }
    #endif
    // Thin parts have an edge towards the eye and the sun behind them.
    float thin = pow(1. - clamp(dot(normal, eye), 0., 1.), 2.) * vHeroSkin, through = pow(clamp(dot(-toSun, eye) * .6 + .4, 0., 1.), 3.);
    reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * RECIPROCAL_PI * open * skin * (
      vec3(1.5, .86, .66) * past * .5 + vec3(.9, .26, .15) * exp(-band * band) * .22 + vec3(2., .62, .36) * thin * through);
    // Skin does not take the sky's grey as it is: what enters it comes out warmer.
    reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.03, .99, .965), skin);
  }
}
#endif
`;

/** Give one hero's material its skin. Call after fitPortrait, which defines the exact face. */
export function scatterSkin(mesh, portrait = false) {
  const g = mesh.geometry, m = mesh.material, { skinIndex, skinWeight } = g.attributes;
  if (!skinIndex || !skinWeight || !mesh.skeleton) return false;
  if (!g.attributes.aHeroSkin) g.setAttribute('aHeroSkin', new BufferAttribute(skinReach(mesh.skeleton.bones.map((b) => b.name), skinIndex, skinWeight), 1, true));
  const prior = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prior.call(m, shader, renderer);
    shader.uniforms.cmSelfShade = SELF_SHADE;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aHeroSkin; varying float vHeroSkin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeroSkin = aHeroSkin;');
    shader.fragmentShader = `${portrait ? '#define HERO_PORTRAIT\n' : ''}${FLESH}uniform float cmSelfShade;\n${shader.fragmentShader
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SCATTER}`)}`;
  };
  m.customProgramCacheKey = () => `${key()}|hero-skin${portrait ? '-face' : ''}`;
  m.needsUpdate = true;
  return true;
}
