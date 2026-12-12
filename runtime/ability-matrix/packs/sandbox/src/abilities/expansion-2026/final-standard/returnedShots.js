// Follow only intercepted projectiles. The last part of each captured shot's
// existing hold interval is its return flight; the tip reaches the attacker
// on the exact tick on which the combat rule resolves damage.
import { DynamicDrawUsage, InstancedMesh, LatheGeometry, MeshStandardMaterial, Object3D, Vector2, Vector3 } from 'three';
import { LAYER } from '../../../core/Layers.js';

const TRAIL = 6;
const place = new Object3D(), tip = new Vector3(), next = new Vector3();
const up = new Vector3(0, 1, 0);

function point(cast, shot, time, out) {
  const duration = shot.release - shot.start;
  const t = Math.min(1, Math.max(0, (time - shot.start) / duration));
  const dx = shot.x - cast.position.x, dz = shot.z - cast.position.z;
  const bearing = Math.atan2(dx, dz) + Math.PI * 2 * Math.min(t / .62, 1);
  const radius = cast.config.zoneRadius * .60;
  out.set(cast.position.x + radius * Math.sin(bearing),
    .85 + 1.14 * Math.sin(Math.PI * Math.min(t / .62, 1)),
    cast.position.z + radius * Math.cos(bearing));
  if (t > .62) {
    const returnT = (t - .62) / .38;
    out.x += (shot.x - out.x) * returnT;
    out.z += (shot.z - out.z) * returnT;
    out.y = .85 + .85 * Math.sin(Math.PI * returnT);
  }
  return out;
}

export function makeReturnedShots() {
  const dart = new LatheGeometry([
    new Vector2(0, -.55), new Vector2(.20, -.25), new Vector2(.29, -.08),
    new Vector2(.16, .19), new Vector2(0, .66),
  ], 6);
  const metal = new MeshStandardMaterial({
    color: '#ebd8ff', emissive: '#bb6aff', emissiveIntensity: 1.7, metalness: .37, roughness: .25, flatShading: true,
  });
  const mesh = new InstancedMesh(dart, metal, TRAIL * 4);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.layers.set(LAYER.WORLD);
  mesh.frustumCulled = false;
  mesh.name = 'Lagrange captured projectiles';
  mesh.count = 0;
  return mesh;
}

export function updateReturnedShots(mesh, cast, fade) {
  let count = 0;
  for (const shot of cast.captures) {
    for (let i = 0; i < TRAIL; i++) {
      if (count >= mesh.instanceMatrix.count) break;
      const sample = cast.impactTime - i * .026;
      if (sample < shot.start || sample > shot.release + .065) continue;
      point(cast, shot, sample, tip);
      point(cast, shot, sample + .007, next).sub(tip);
      if (next.lengthSq() < .00001) next.set(shot.x - cast.position.x, 0, shot.z - cast.position.z);
      place.position.copy(tip);
      place.quaternion.setFromUnitVectors(up, next.normalize());
      const size = (1 - i / TRAIL) * fade;
      place.scale.set(size, size * (i === 0 ? 1.25 : .72), size);
      place.updateMatrix();
      mesh.setMatrixAt(count++, place.matrix);
    }
  }
  mesh.count = count;
  mesh.visible = count > 0;
  if (count) mesh.instanceMatrix.needsUpdate = true;
}
