// Character separation light (a kicker/rim term shared by every hero material).
//
// Characters must separate from the realm behind them in every REALM_MOOD, day and night, without a glowing
// outline. Instead of a real extra light (which would add a light to every program in the scene and re-render
// the whole world), each character material adds one view-space kicker: a Fresnel band, biased to the side
// opposite the key light and slightly from above, coloured by the key light by day and by the sky at night.
// The uniforms are shared module objects, so all materials read the same values; the probe below refreshes
// them once per rendered frame from the scene's own key and hemisphere lights, which atmosphere.js already
// tints per realm mood.
import { Color, Vector3 } from 'three';
import { rimParams } from './char-material-model.js';

export const RIM_UNIFORMS = {
  cmRimColor: { value: new Color(.16, .18, .22) },
  cmRimDir: { value: new Vector3(.6, .45, -.66).normalize() },
  cmKeyDir: { value: new Vector3(-.5, .7, .5).normalize() },
  cmRimPower: { value: 2.8 },
};

/** GLSL, inserted after <lights_fragment_end>. Adds to directDiffuse so it is shadow-free and tone-mapped. */
export const RIM_PARS = /* glsl */`
uniform vec3 cmRimColor; uniform vec3 cmRimDir; uniform vec3 cmKeyDir; uniform float cmRimPower;
`;
export const RIM_GLSL = /* glsl */`
{
  vec3 rv = normalize(vViewPosition);
  float fres = pow(1. - clamp(dot(normal, rv), 0., 1.), cmRimPower);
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
}
`;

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
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${RIM_GLSL}`);
  };
  material.customProgramCacheKey = () => `${key ? key() : ''}|rim3`;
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
  RIM_UNIFORMS.cmRimColor.value.setRGB(r.color[0], r.color[1], r.color[2]);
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
