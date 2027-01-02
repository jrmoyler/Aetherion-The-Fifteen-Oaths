// The light and air under a roof. The open sky's own light is set each frame by atmosphere.js; indoors these values replace it,
// so no light is added and no shader is compiled again for going through a door.
import * as THREE from 'three';
const _c = new THREE.Color(), PLAIN = new THREE.Color('#efe9dd');
export const KEY_OFFSET = new THREE.Vector3(26, 120, 44);
export function indoors(D, { scene, sun, hemi, renderer }) {
  // The walls already carry their hall's colour; light of the same colour would leave only one hue to see by.
  hemi.color.set(D.hemi[0]).lerp(PLAIN, .45); hemi.groundColor.set(D.hemi[1]).lerp(PLAIN, .18); hemi.intensity = D.hemi[2] * 1.6;
  sun.color.set(D.key[0]).lerp(PLAIN, .4); sun.intensity = D.key[1] * 1.15;
  scene.environmentIntensity = .32;
  _c.set(D.fog); scene.fog?.color.copy(_c); if (scene.fog) scene.fog.density = .011;
  if (scene.background?.isColor) scene.background.copy(_c);
  // Eyes get used to dark stone: the darker a hall's walls, the more is made of its light.
  if (renderer) { _c.set(D.c.wall); renderer.toneMappingExposure = 1.25 + Math.min(.55, Math.max(0, .32 - (_c.r * .3 + _c.g * .6 + _c.b * .1)) * 2.4); }
}
