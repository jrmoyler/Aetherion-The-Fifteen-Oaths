// The simulation locks this sector in world coordinates when the creature plants its feet.
// Terrain samples keep the rim visible on banks and roads.
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, DoubleSide } from 'three';

export function createStrikeWarnings(ctx, groundY) {
  const active = new Map();
  function clear(id) {
    const warning = active.get(id);
    if (!warning) return;
    warning.mesh.removeFromParent();
    warning.mesh.geometry.dispose();
    warning.mesh.material.dispose();
    active.delete(id);
  }
  function show(event) {
    clear(event.src);
    const { x, z, halfAngle, reach } = event.strike;
    const heading = Math.atan2(event.dir.x, event.dir.z);
    const positions = [], colors = [], indices = [];
    for (let i = 0; i <= 24; i++) {
      const angle = heading - halfAngle + 2 * halfAngle * i / 24;
      for (const [radius, brightness] of [[0, 0.24], [reach * 0.92, 0.36], [reach, 1]]) {
        const px = x + radius * Math.sin(angle), pz = z + radius * Math.cos(angle);
        positions.push(px, groundY(px, pz, event.aim?.y ?? 0) + 0.10, pz);
        colors.push(brightness, brightness * 0.37, brightness * 0.08);
      }
      if (i < 24) {
        const j = i * 3;
        indices.push(j, j+1, j+4, j+1, j+2, j+5, j+1, j+5, j+4);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const mesh = new Mesh(geometry, new MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false, toneMapped: false,
    }));
    mesh.name = 'claw-windup'; mesh.renderOrder = 3;
    ctx.scene.add(mesh);
    active.set(event.src, { mesh, elapsed: 0, duration: event.castTime });
  }
  function update(dt) {
    for (const [id, warning] of active) {
      warning.elapsed += dt;
      const fraction = warning.elapsed / warning.duration;
      if (fraction >= 1) clear(id);
      else warning.mesh.material.opacity = 0.55 + 0.42 * fraction * fraction;
    }
  }
  ctx.scene.onDisposeObservable?.addOnce(() => { for (const id of active.keys()) clear(id); });
  return { show, update, clear };
}
