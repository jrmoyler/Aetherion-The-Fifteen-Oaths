// A monument arrives as dozens of loose blocks, each its own draw call. Blocks of one stone that never move become one
// piece here; what moves by its vertices (pennants), hangs in the air (sprites) or is already instanced stays as it is.
import { BufferAttribute, Matrix4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const look = (m) => m.map || m.normalMap || m.vertexColors ? m.uuid : `${m.type}|${m.color?.getHexString()}|${m.roughness}|${m.metalness}|${m.side}|${m.emissive?.getHexString()}`;
const still = (node) => node.isMesh && !node.isInstancedMesh && !node.isSkinnedMesh && node.visible && !Array.isArray(node.material) && !node.material.transparent
  && !Object.hasOwn(node.material, 'onBeforeCompile') && !Object.keys(node.geometry.morphAttributes).length && !node.children.length && !node.userData.moves;

/** Merge the still blocks under `root`, by look. New geometry is pushed to `own`; returns how many draws were saved. */
export function bake(root, own) {
  root.updateMatrixWorld(true);
  const sets = new Map(), inverse = new Matrix4().copy(root.matrixWorld).invert(), at = new Matrix4(); let saved = 0;
  root.traverse((node) => { if (node === root || !still(node)) return; const key = `${look(node.material)}|${Object.keys(node.geometry.attributes).sort()}`; if (!sets.has(key)) sets.set(key, []); sets.get(key).push(node); });
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const parts = list.map((node) => {
      const g = node.geometry.clone().applyMatrix4(at.multiplyMatrices(inverse, node.matrixWorld)); g.userData = {};
      if (!g.index) g.setIndex(new BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1));
      if (at.determinant() < 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; }
      return g;
    });
    const geometry = mergeGeometries(parts); for (const g of parts) g.dispose();
    if (!geometry) continue;
    const [first] = list, mesh = first.clone(false); mesh.geometry = geometry; mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1);
    mesh.castShadow = list.some((n) => n.castShadow); mesh.receiveShadow = list.some((n) => n.receiveShadow); mesh.name ||= 'baked';
    for (const node of list) { node.removeFromParent(); node.geometry.dispose(); }
    root.add(mesh); own.push(geometry); saved += list.length - 1;
  }
  return saved;
}
