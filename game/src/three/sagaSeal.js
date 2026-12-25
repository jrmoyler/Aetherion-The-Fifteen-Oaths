import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Authored by tools/blender/saga_seal.py. The relief stays readable at night.
// Preserve the old pointer's visibility through scenery, layering back to front.
const layers = ['enamel', 'star', 'rings', 'rim', 'studs', 'letter', 'bar'];
export function createSagaSealModel(root) {
  root.name = 'Fifteen Oaths';
  const parts = layers.map(name => root.getObjectByName(name));
  const home = parts.map(mesh => mesh.position.clone());
  for (const [i, mesh] of parts.entries()) {
    mesh.renderOrder = 20 + i;
    const m = mesh.material;
    m.transparent = true;
    m.depthTest = m.depthWrite = m.toneMapped = false;
    m.emissive.setHex(m.name === 'Gilt' ? 0xceaa6a : m.name === 'Inlay' ? 0x37301f : 0x0c1323);
    m.color.setHex(m.name === 'Gilt' ? 0xeac17f : m.name === 'Inlay' ? 0x584830 : 0x0e1420);
  }
  root.userData.sculptRuntime = {
    parts,
    pick: hit => parts.find(mesh => mesh === hit.object),
    explode(amount) {
      parts.forEach((mesh, i) => {
        mesh.position.copy(home[i]).multiplyScalar(1 + amount);
        mesh.position.z += amount * i * .06;
      });
    },
  };
  return root;
}

export function loadSagaSeal() {
  return new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'assets/saga-seal.glb')
    .then(gltf => createSagaSealModel(gltf.scene));
}
