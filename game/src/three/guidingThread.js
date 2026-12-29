import { Color, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { sliver } from './sliver.js';

// One draw call for a short, ground-following trail. Stop at walls and ledges:
// the thread suggests a heading, it cannot promise a path through architecture.
export function createGuidingThread(ctx) {
  const count = 12;
  const mesh = new InstancedMesh(sliver('z'), new MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
  }), count);
  mesh.name = 'The guiding thread';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const pose = new Object3D(), gold = new Color(0xffbe53), ivory = new Color(0xfff6d8), tint = new Color();
  let elapsed = 0, lastX, lastZ, goalX, goalZ;

  function update(start, goal, distance, phase, dt, combat) {
    mesh.visible = !combat && distance > 8;
    if (!mesh.visible) return;
    mesh.material.opacity = Math.min(.94, (distance - 8) / 3);
    elapsed += dt;
    const dx = (goal.x - start.x) / distance, dz = (goal.z - start.z) / distance;
    if (goalX !== goal.x || goalZ !== goal.z ||
        (elapsed >= .08 && Math.hypot(lastX - start.x, lastZ - start.z) > .08)) {
      elapsed = 0;
      lastX = start.x; lastZ = start.z; goalX = goal.x; goalZ = goal.z;
      let x = lastX, z = lastZ, y = start.y;
      const yaw = Math.atan2(dx, dz);
      mesh.count = 0;
      for (let i = 0; i < count; i++) {
        const d = 1.8 + i * 1.22;
        if (d > distance - 1.5) break;
        const nx = lastX + d * dx, nz = lastZ + d * dz;
        const floor = ctx.world.groundAt(nx, nz, y);
        if (Math.abs(floor - y) > .85 || ctx.collision.blocked(x, z, nx, nz, y + .55)) break;
        pose.position.set(nx, floor + .14, nz);
        pose.rotation.set(-Math.atan2(floor - y, i ? 1.22 : d), yaw, 0, 'YXZ');
        pose.scale.set(.085, .055, i % 3 === 0 ? .32 : .17);
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count++, pose.matrix);
        x = nx; y = floor; z = nz;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < mesh.count; i++) {
      const pulse = Math.pow(.5 + .5 * Math.cos(phase * 4 - i * .7), 3);
      mesh.setColorAt(i, tint.copy(gold).lerp(ivory, pulse));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { mesh, update, dispose() {
    mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose();
  } };
}
