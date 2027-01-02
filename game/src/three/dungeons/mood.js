// The light and air under a roof. The open sky's own light is set each frame by atmosphere.js; indoors these values replace it,
// so no light is added and no shader is compiled again for going through a door.
import * as THREE from 'three';
const _c = new THREE.Color(), PLAIN = new THREE.Color('#f4efe6'), DUSK = new THREE.Color('#14151a');
export const KEY_OFFSET = new THREE.Vector3(26, 120, 44);
export function indoors(D, { scene, sun, hemi, renderer }) {
  // Stone and wood keep their own colours: the light is near white, a little cool from above and warm from below, and the hue of a
  // hall is left to its lamps, its tile and its cloth.
  hemi.color.set(D.hemi[0]).lerp(PLAIN, .8); hemi.groundColor.set('#6a6158'); hemi.intensity = 1.05;
  sun.color.set(D.key[0]).lerp(PLAIN, .8); sun.intensity = 1.6;
  scene.environmentIntensity = .32;
  _c.set(D.fog).lerp(DUSK, .5); scene.fog?.color.copy(_c); if (scene.fog) scene.fog.density = .011;
  if (scene.background?.isColor) scene.background.copy(_c);
  if (renderer) renderer.toneMappingExposure = 1.3 * (D.tone ?? 1);
}
