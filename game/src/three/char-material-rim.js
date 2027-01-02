// Character separation light (a kicker/rim term shared by every hero material).
//
// Characters must separate from the realm behind them in every REALM_MOOD, day and night, without a glowing
// outline. Instead of a real extra light (which would add a light to every program in the scene and re-render
// the whole world), each character material adds one view-space kicker: a Fresnel band, biased to the side
// opposite the key light and slightly from above, coloured by the key light by day and by the sky at night.
// The uniforms are shared module objects, so all materials read the same values; the probe below refreshes
// them once per rendered frame from the scene's own key and hemisphere lights, which atmosphere.js already
// tints per realm mood.
import { Color, ShaderChunk, Vector3, Vector4 } from 'three';
import { rimParams } from './char-material-model.js';
import { AIR } from './aerial.js';

export const RIM_UNIFORMS = {
  cmRimColor: { value: new Color(.16, .18, .22) },
  cmRimDir: { value: new Vector3(.6, .45, -.66).normalize() },
  cmKeyDir: { value: new Vector3(-.5, .7, .5).normalize() },
  cmRimPower: { value: 2.8 },
};

/** About a head's breadth in the key light's shadow depth: closer blockers are the body itself (character/heroSkin.js). */
export const SELF_SHADE = { value: .001 };

/** GLSL, inserted after <lights_fragment_end>. Adds to directDiffuse so it is shadow-free and tone-mapped. */
export const RIM_PARS = /* glsl */`
uniform vec3 cmRimColor; uniform vec3 cmRimDir; uniform vec3 cmKeyDir; uniform float cmRimPower;
`;
export const RIM_GLSL = /* glsl */`
{
  vec3 rv = normalize(vViewPosition);
  float rimEdge = 1. - clamp(dot(normal, rv), 0., 1.);
  float fres = pow(rimEdge, cmRimPower);
  float side = clamp(dot(normal, cmRimDir) * .55 + .45, 0., 1.);
  float up = clamp(normal.y * .5 + .65, 0., 1.);
  // Soft sky bounce preserves dark cloth under a backlit key.
  float darkCloth = 1. - smoothstep(.015, .15, dot(diffuseColor.rgb, vec3(.21,.72,.07)));
  vec3 fill = max(cmRimColor, vec3(.22,.23,.26));
  reflectedLight.indirectDiffuse += fill * (.035 + .24 * diffuseColor.rgb + .022 * darkCloth) * up;
  // The player looks at their hero's back, which the key seldom reaches: ground light opens up that side only.
  float away = 1. - smoothstep(-.7, .25, dot(normal, cmKeyDir));
  // Dark cloth gains the most, so a black coat reads without white linen glowing.
  reflectedLight.indirectDiffuse += fill * away * diffuseColor.rgb * (.7 + .5 / sqrt(max(dot(diffuseColor.rgb, vec3(.21,.72,.07)), .008)));
  reflectedLight.directDiffuse += cmRimColor * fres * side * up * (diffuseColor.rgb * .9 + .26 + darkCloth * .2);
  // Crisp anime silhouette kicker: tighter pigment-preserving specular Fresnel band on key-opposite upper edges.
  float rimKicker = smoothstep(.58, .92, rimEdge) * side * up * clamp(1. - roughnessFactor, .12, 1.);
  vec3 rimTint = mix(cmRimColor, cmRimColor * (diffuseColor.rgb * 1.65 + .35), .55);
  reflectedLight.directSpecular += min(rimTint * rimKicker * .46, vec3(.48));
  // Soft-clamp total rim-lit radiance strictly < 1.85 (bloom threshold is 1.9).
  vec3 rimTotal = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
                + reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  float rimPeak = max(rimTotal.r, max(rimTotal.g, rimTotal.b));
  if (rimPeak > 1.4) {
    float rimEx = rimPeak - 1.4;
    float rimSc = (1.4 + (rimEx * .43) / (rimEx + .43)) / rimPeak;
    reflectedLight.directDiffuse *= rimSc; reflectedLight.indirectDiffuse *= rimSc;
    reflectedLight.directSpecular *= rimSc; reflectedLight.indirectSpecular *= rimSc;
  }
}
`;

/**
 * A lamp or a spell held at arm's length throws hundreds of times the sun's light on the sleeve beside it, and a white robe
 * became one flat shape in the colour of the spell. What point and spot lights give a body is bent toward a ceiling, a
 * little under the noon sun: it still glows on the side of the flame, and its folds and its own colour stay.
 */
export const LOCAL_LIGHT = .55;
const NEAR_LIGHTS = /* glsl */`
{
  vec3 took = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(.04)); float most = max(took.r, max(took.g, took.b)), shine = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
  if (most > 1e-4) reflectedLight.directDiffuse *= ${LOCAL_LIGHT} * (1. - exp(-most / ${LOCAL_LIGHT})) / most;
  if (shine > 1e-4) reflectedLight.directSpecular *= .7 * (1. - exp(-shine / .7)) / shine;
}
`;
/** three's lighting loop with the ceiling between the local lights and the sun (read late: world-lights.js patches it). */
export function gentleLights(chunk = ShaderChunk.lights_fragment_begin) {
  const at = [chunk.indexOf('float keyShadow'), chunk.indexOf('#if ( NUM_DIR_LIGHTS')].filter((i) => i > 0);
  return at.length ? chunk.slice(0, Math.min(...at)) + NEAR_LIGHTS + chunk.slice(Math.min(...at)) : chunk;
}

/**
 * An enemy is never a hole in the dark: while there is a fight (fight-clarity.js raises w), its outline carries a pale
 * light of its own, more the darker its coat and the darker the hour. It is part of the body's own shader: every tier.
 */
export const FOE_RIM = { cmFoeRim: { value: new Vector4(.74, .82, 1, 0) } };
const FOE_GLSL = /* glsl */`
if (cmFoeRim.w > .003) {
  float edge = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), coat = 1. - smoothstep(.015, .2, dot(diffuseColor.rgb, vec3(.21, .72, .07)));
  reflectedLight.directDiffuse += cmFoeRim.rgb * cmFoeRim.w * (smoothstep(.5, 1., edge) + .02) * (.16 + .84 * coat);
}
`;
const outlined = new WeakSet();
export function withFoeRim(material) {
  if (!material?.isMeshStandardMaterial || material.name === 'glow' || outlined.has(material)) return material;
  outlined.add(material);
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer); if (shader.fragmentShader.includes('cmFoeRim;')) return; Object.assign(shader.uniforms, FOE_RIM);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 cmFoeRim;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FOE_GLSL}`);
  };
  material.customProgramCacheKey = () => `${key()}|foe1`; material.needsUpdate = true;
  return material;
}

const installed = new WeakSet();
/** Adds the rim term to a material (idempotent, chains any existing onBeforeCompile). */
export function withRim(material) {
  if (!material || installed.has(material)) return material;
  installed.add(material);
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    if (shader.fragmentShader.includes('cmRimColor;')) return;
    Object.assign(shader.uniforms, RIM_UNIFORMS);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RIM_PARS}`)
      .replace('#include <lights_fragment_begin>', gentleLights())
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${RIM_GLSL}`);
  };
  material.customProgramCacheKey = () => `${key ? key() : ''}|rim5`;
  material.userData.cmRim = true;
  material.needsUpdate = true;
  return material;
}

// --------------------------------------------------------------------------------------- per-frame probe
let lastFrame = -1, lastScene = null, key = null, hemi = null, lookups = 0;
const lv = new Vector3(), tmp = new Vector3();
function findLights(scene) {
  key = null; hemi = null; let best = -1;
  scene.traverseVisible((o) => {
    if (o.isDirectionalLight) { const score = o.intensity * (o.castShadow ? 4 : 1); if (score > best) { best = score; key = o; } }
    else if (o.isHemisphereLight && !hemi) hemi = o;
  });
}
/** Refresh the shared rim uniforms for this frame. Cheap: one light lookup per scene, a few vector ops. */
export function updateRim(renderer, scene, camera) {
  const frame = renderer?.info?.render?.frame ?? 0;
  if (frame === lastFrame && scene === lastScene) return;
  lastFrame = frame;
  if (scene !== lastScene || !key?.parent || (++lookups % 240) === 0) { lastScene = scene; findLights(scene); }
  if (!camera) return;
  let keyY = .5, keyIntensity = 0, keyColor = [1, 1, 1];
  if (key) {
    const lens = key.shadow?.camera; if (lens) SELF_SHADE.value = .32 / (lens.far - lens.near);
    key.getWorldPosition(lv); key.target.getWorldPosition(tmp); lv.sub(tmp).normalize();
    keyY = lv.y; keyIntensity = key.intensity; keyColor = [key.color.r, key.color.g, key.color.b];
    // Kicker in view space: opposite the key across the screen, from slightly above and behind the subject.
    lv.transformDirection(camera.matrixWorldInverse);
    RIM_UNIFORMS.cmKeyDir.value.copy(lv);
    RIM_UNIFORMS.cmRimDir.value.set(-lv.x || .6, .45, -.55).normalize();
  }
  const r = rimParams({
    keyY, keyIntensity, keyColor,
    skyColor: hemi ? [hemi.color.r, hemi.color.g, hemi.color.b] : [.6, .7, .9],
    hemiIntensity: hemi?.intensity ?? .6,
  });
  // By day a body's edge takes the realm's warm colour at its purest: the one accent the land does not have.
  const k = .3 * AIR.daylight, top = Math.max(...r.color) * k;
  RIM_UNIFORMS.cmRimColor.value.setRGB(...r.color.map((c, i) => c * (1 - k) + AIR.accent[i] * top));
  RIM_UNIFORMS.cmRimPower.value = r.power;
}

/** Attach the probe to one mesh per character (chains any existing onBeforeRender). */
export function probeRim(mesh) {
  if (!mesh || mesh.userData.cmRimProbe) return mesh;
  mesh.userData.cmRimProbe = true;
  const prev = mesh.onBeforeRender;
  mesh.onBeforeRender = function (renderer, scene, camera, ...rest) {
    updateRim(renderer, scene, camera);
    return prev.call(this, renderer, scene, camera, ...rest);
  };
  return mesh;
}
