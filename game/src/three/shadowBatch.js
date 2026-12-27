// Stone, joinery and metal have different finishes but share the same depth pass.
// Bake only rigid, opaque pieces in parent space. Moving and large objects retain
// their own culling and shadow LOD. The original meshes still own the colour pass.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, MeshBasicMaterial, Vector3, DynamicDrawUsage } from 'three';

export function shadowBatch(parent, meshes, maxVertices = 110000) {
  const eligible = meshes.filter(m => m.castShadow && m.visible && m.isMesh && !m.isSkinnedMesh &&
    m.geometry.index && !m.material.transparent && !m.material.alphaTest && !m.customDepthMaterial &&
    !m.morphTargetInfluences && !Array.isArray(m.material) && m.instanceMatrix?.usage !== DynamicDrawUsage &&
    !/banner|cloth|liquid|leaves|foliage|flame|water|verdure|silk/i.test(m.name));
  const size = m => m.geometry.attributes.position.count * (m.isInstancedMesh ? m.count : 1);
  eligible.sort((a,b) => size(a) - size(b));
  let vertices = 0, corners = 0;
  const keep = [];
  for (const m of eligible) {
    if (!size(m)) continue;
    if (size(m) > 48000 || vertices + size(m) > maxVertices) break;
    keep.push(m);
    vertices += size(m);
    corners += m.geometry.index.count * (m.isInstancedMesh ? m.count : 1);
  }
  if (keep.length < 3) return null;
  const positions = new Float32Array(vertices * 3);
  const triangles = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const point = new Vector3(), transform = new Matrix4();
  let offset = 0, cursor = 0;
  for (const m of keep) {
    const { index, attributes: { position } } = m.geometry;
    if (m.matrixAutoUpdate) m.updateMatrix();
    for (let i = 0; i < (m.isInstancedMesh ? m.count : 1); i++) {
      if (m.isInstancedMesh) { m.getMatrixAt(i, transform); transform.premultiply(m.matrix); }
      else transform.copy(m.matrix);
      for (let j = 0; j < position.count; j++) point.fromBufferAttribute(position, j).applyMatrix4(transform).toArray(positions, (offset + j) * 3);
      const flip = transform.determinant() < 0;
      for (let j = 0; j < index.count; j += 3) {
        triangles[cursor++] = offset + index.getX(j);
        triangles[cursor++] = offset + index.getX(j + (flip ? 2 : 1));
        triangles[cursor++] = offset + index.getX(j + (flip ? 1 : 2));
      }
      offset += position.count;
    }
    m.castShadow = false;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  geo.setIndex(new BufferAttribute(triangles, 1));
  geo.computeBoundingSphere();
  // No fragments or depth in the colour pass. Each cascade opens the range
  // for its own draw, then closes it before any reflection or camera draw.
  geo.setDrawRange(0, 0);
  const batch = new Mesh(geo, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  batch.name = 'Rigid shadow casters';
  batch.castShadow = true;
  batch.raycast = () => {};
  batch.onBeforeShadow = () => geo.setDrawRange(0, corners);
  batch.onAfterShadow = () => geo.setDrawRange(0, 0);
  parent.add(batch);
  return { batch, dispose() {
    batch.removeFromParent();
    for (const m of keep) m.castShadow = true;
    geo.dispose();
    batch.material.dispose();
  } };
}
