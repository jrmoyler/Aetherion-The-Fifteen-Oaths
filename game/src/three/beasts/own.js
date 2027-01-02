// The coat of a changed animal or a tending machine that fights (shared/own-bodies.js). Its file carries colour and finish in
// the vertices, like the beasts'; its body is then built, posed and lit by the same hands as every other creature.
import { beastSkin } from './skin.js';
import { CREATURE_BY_ID } from '../../../../shared/creatures.js';

export const OWN_FILE = /\/creatures\/altered\/([\w-]+)\.glb/;
/** Every body has its own copy of the coat (it flashes, fades and wets alone), and every copy keeps the coat's own shader. */
function coat(low) { const from = beastSkin(low), m = from.clone(); m.userData = {}; m.onBeforeCompile = from.onBeforeCompile; m.customProgramCacheKey = from.customProgramCacheKey; m.clone = () => coat(low); return m; }
export function dressOwn(gltf, url, low = false) {
  if (gltf.scene.userData.worn) return gltf; gltf.scene.userData.worn = true;
  const skin = coat(low), info = gltf.scene.userData.beast, creature = CREATURE_BY_ID[OWN_FILE.exec(url)?.[1]];
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) o.material = skin; });
  if (info && creature) creature.gait = [info.walk, info.run, .38]; // how far its own steps carry it, and when its blow lands
  return gltf;
}
export const isOwn = (body) => body.meshes.some((m) => m.material.name?.startsWith('beast'));
