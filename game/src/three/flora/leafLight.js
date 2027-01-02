// Light that comes through a leaf instead of off it: brightest looking up at the sun, still glowing on the shaded side of a
// lit plant, yellower than the leaf itself, gone in the shade. Trees, ground cover, courtyard shrubs and festoons share it.
import { ShaderChunk } from 'three';

// `uTransmit`: [how much light a leaf lets through, how yellow it comes out]. `LEAF_THICK` (0..1) is set by whoever knows
// where the veins run. What comes through is held well below the bloom threshold: a leaf is lit, it is not a lamp.
export const LEAF_GLOW = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  { vec3 toSun = directionalLights[0].direction; float facing = dot(normal, toSun);
    float glow = pow(saturate(dot(normalize(vViewPosition), -toSun) * .5 + .5), 5.) * .75 + saturate(.35 - facing * .65) * .5;
    #ifdef LEAF_THICK
      glow *= 1. - .6 * LEAF_THICK;
    #endif
    vec3 thin = diffuseColor.rgb * mix(vec3(1.), vec3(1.25, 1.15, .32), uTransmit.y);
    reflectedLight.directDiffuse += min(vec3(.95), directionalLights[0].color * keyShadow * glow * thin * RECIPROCAL_PI * uTransmit.x); }
  #endif`;
/**
 * The same light through a whole crown. Against a low sun a tree is not evenly bright: light comes through its edge, where
 * it has met a few leaves, and not through its middle, where it has met a hundred. The crown's own normal (which every
 * leaf and every far card carries) says how much crown lies between a leaf and the sun: none where it turns toward the
 * sun or stands square to it, all of it where it turns away. So each mass of leaves gets a lime rim and keeps a dark heart.
 *   LEAF_TIP    0 at the twig .. 1 at the tip, for who can tell      LEAF_THICK  ribs, as above
 * A crown stands in its own shadow when it stands against the sun, so the shadow map is asked from `uClear` metres
 * nearer the sun: hills and other trees still dim it, its own leaves do not.
 */
export const CROWN_PARS = /* glsl */`
  uniform vec2 uTransmit, uClear;
  float openSun() {
    #if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 )
      if (!receiveShadow) return 1.;
      vec4 at = vDirectionalShadowCoord[NUM_DIR_LIGHT_SHADOWS - 1]; vec3 q = at.xyz / at.w; q.z -= uClear.x / uClear.y; vec2 rim = abs(q.xy - .5);
      if (max(rim.x, rim.y) > .49 || q.z > 1.) return 1.;
      #ifdef SHADOWMAP_TYPE_PCF
        return texture(directionalShadowMap[NUM_DIR_LIGHT_SHADOWS - 1], q);
      #else
        return step(q.z, textureLod(directionalShadowMap[NUM_DIR_LIGHT_SHADOWS - 1], q.xy, 0.).r);
      #endif
    #else
      return 1.;
    #endif
  }`;
export const CROWN_GLOW = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  { vec3 toSun = directionalLights[0].direction; float facing = dot(normal, toSun), most = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
    float back = pow(saturate(dot(normalize(vViewPosition), -toSun)), 4.), thin = exp(-4.2 * saturate(-facing - .08));
    #ifdef LEAF_TIP
      thin *= mix(.5, 1.2, LEAF_TIP);
    #endif
    #ifdef LEAF_THICK
      thin *= 1. - .55 * LEAF_THICK;
    #endif
    // Leaves painted dark lie deep in the crown, next to the wood.
    thin *= smoothstep(.006, .07, most) * mix(.35, 1., openSun());
    #ifdef USE_SHADOWMAP
      // Past the shadow maps everything counts as lit, so this floor stays low: higher, a far tree line is one flat yellow wall.
      thin = mix(thin, max(thin, .22), keyShadow);
    #endif
    float low = 1. - smoothstep(.3, .8, dot(toSun, viewMatrix[1].xyz));
    vec3 hue = diffuseColor.rgb / max(most, .02) * mix(vec3(1.), vec3(1.02, 1.1, .28), uTransmit.y);
    vec3 glow = hue * back * mix(.45, 1., low) * .48 + diffuseColor.rgb * mix(vec3(1.), vec3(1.25, 1.15, .32), uTransmit.y) * saturate(.35 - facing * .65) * .5;
    reflectedLight.directDiffuse += min(vec3(.85), directionalLights[0].color * thin * glow * RECIPROCAL_PI * uTransmit.x); }
  #endif`;
// Painted leaves: the sheet already shows the ribs, as paler lines in a darker blade. Ribs are thick, so they stay dark
// where the blade between them lights up. Only worth asking where a leaf covers a good few pixels.
export const PAINTED_VEINS = /* glsl */`
  float leafThick = 0.;
  #ifdef USE_MAP
  { vec2 leafStep = fwidth(vMapUv) * 1.5; float clear = 1. - smoothstep(.002, .008, max(leafStep.x, leafStep.y));
    if (clear > .01) { vec2 o = vec2(.0035); vec3 w = vec3(.3, .6, .1); float here = dot(textureLod(map, vMapUv, 0.).rgb, w), round = .25 * (dot(textureLod(map, vMapUv + o, 0.).rgb, w) + dot(textureLod(map, vMapUv - o, 0.).rgb, w) + dot(textureLod(map, vMapUv + vec2(o.x, -o.y), 0.).rgb, w) + dot(textureLod(map, vMapUv + vec2(-o.x, o.y), 0.).rgb, w));
      leafThick = clear * smoothstep(.01, .22, (here - round) / max(round, .02)); } }
  #endif
  #define LEAF_THICK leafThick`;

const LEVEL = ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');
/** Let light through a plain leaf material, whatever else its shader does. `through`, `yellow`: see above. `veins`: a GLSL
 * expression for how thick the leaf is at a pixel. `level`: light the leaf by the side it was shaped with, not the side seen. */
export function translucent(material, { through = .8, yellow = .55, veins = null, level = false, pars = '' } = {}) {
  const prior = material.onBeforeCompile, named = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => prior.toString();
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer); shader.uniforms.uTransmit = { value: [through, yellow] };
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec2 uTransmit;\n${pars}${veins ? `#define LEAF_THICK (${veins})` : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LEAF_GLOW}`);
    if (level) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', LEVEL);
  };
  material.customProgramCacheKey = () => `${named.call(material)}|through${veins ? '-v' : ''}${level ? '-l' : ''}`;
  return material;
}
