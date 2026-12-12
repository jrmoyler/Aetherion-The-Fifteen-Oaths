import { Group } from 'three';

export function createPracticeProp(v, at, device = false) {
  if (!v?.mesh) return null;
  const root = new Group();
  root.name = device ? 'practice-construct' : 'practice-target';
  v.mesh('base', 'iron', root, 0, 0.12, 0, 0.52, 0.9, 0.52);
  v.mesh('shaft', 'bronze', root, 0, 0.61, 0, 0.83, 0.84, 0.83);
  for (const side of [-1, 1]) {
    const plate = v.mesh('box', 'steel', root, side * 0.21, 1.01, 0, 0.22, 0.48, 0.19);
    plate.rotation.z = -side * 0.19;
  }
  v.mesh('shard', device ? 'storm' : 'gold', root, 0, 1.25, 0, 0.21, 0.31, 0.13);
  root.position.fromArray(at);
  v.scene.add(root);
  return root;
}
