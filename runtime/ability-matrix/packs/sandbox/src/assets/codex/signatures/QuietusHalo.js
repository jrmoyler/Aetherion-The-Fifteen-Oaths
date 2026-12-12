import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RigBuilder } from '../RigKit.js';
import { createQuietusHaloHeroGeometry as createShutter } from '../QuietusHaloGeometry.js';

export function createQuietusHaloHeroGeometry() {
  const shutter = createShutter();
  const b = new RigBuilder('quietus.eyelids');
  // Above the flat shutter, six curved eyelids turn down toward its pupil.
  // Their open spaces expose the targets even when the shutter closes.
  b.ring(6, 0.83, (i) => {
    b.part({ axis: [1, 0, 0], swing: -0.84, stage: 1, delay: i * 0.035, edge: 0.62 });
    const sections = [
      [0.16, 0.06, 0.0],
      [0.13, 0.55, -0.035],
      [0.10, 0.90, -0.17],
      [0.045, 1.10, -0.37],
      [0.012, 1.13, -0.50]
    ];
    const ribs = sections.map(([halfWidth, h, z]) => [
      [-halfWidth, h, z], [0, h, z + halfWidth * 0.55],
      [halfWidth, h, z], [0, h, z - halfWidth * 0.36]
    ]);
    b.loft(ribs, { capA: true, capB: true });
  });
  const eyelids = b.build();
  const iris = mergeGeometries([shutter, eyelids]);
  iris.name = shutter.name;
  iris.userData = {
    ...shutter.userData,
    parts: shutter.userData.parts + eyelids.userData.parts,
    triangles: shutter.userData.triangles + eyelids.userData.triangles
  };
  shutter.dispose();
  eyelids.dispose();
  return iris;
}
