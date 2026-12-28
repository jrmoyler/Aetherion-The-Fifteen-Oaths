import { Sphere, SkinnedMesh, Vector3 } from 'three';

// Three asks where a skinned figure ends by moving every one of its vertices by its bones, in the frame it first
// appears in: a crowd walking into view cost tens of milliseconds. The question is only whether to draw it, so one
// vertex in sixteen, with room to move, answers it as well, and once for all who share the mesh.
const known = new WeakMap(), at = new Vector3(), STEP = 16, ROOM = 1.3;

export function boundSkin(mesh) {
  const position = mesh.geometry.attributes.position, sphere = mesh.boundingSphere ??= new Sphere();
  const own = mesh.bindMode !== 'attached', cached = !own && known.get(mesh.geometry); if (cached) return sphere.copy(cached);
  const step = Math.max(1, Math.min(STEP, Math.floor(position.count / 400))); let n = 0;
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < position.count; i += step, n++) { mesh.getVertexPosition(i, at); min.min(at); max.max(at); }
  if (!n) return sphere.makeEmpty();
  min.add(max).multiplyScalar(.5); sphere.center.copy(min); sphere.radius = max.distanceTo(min) * ROOM;
  if (!own) known.set(mesh.geometry, sphere.clone());
  return sphere;
}
export function installSkinBounds() { SkinnedMesh.prototype.computeBoundingSphere = function () { boundSkin(this); }; }
