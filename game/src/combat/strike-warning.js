// The simulation locks this sector in world coordinates when the creature plants its feet.
// Terrain samples keep the rim visible on banks and roads. A brighter fill sweeps out from the
// creature as the wind-up runs, so the moment the sweep reaches the rim is the moment the blow lands;
// the last 18 % flashes hot to say "now".
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, DoubleSide, AdditiveBlending } from 'three';

const SEG = 24;

/** Fill radius fraction and rim intensity for wind-up progress `f` (0..1). Pure, tested. */
export function warningPhase(f) {
  const u = Math.max(0, Math.min(1, f));
  const sweep = 1 - (1 - u) ** 1.6;           // fast start, eases into the rim
  const urgent = u > 0.82 ? (u - 0.82) / 0.18 : 0;
  const pulse = urgent > 0 ? 0.5 + 0.5 * Math.cos(urgent * Math.PI * 6) : 0;
  return { sweep, urgent, opacity: 0.55 + 0.42 * u * u, fill: 0.16 + 0.34 * u + 0.4 * pulse * urgent };
}

export function createStrikeWarnings(ctx, groundY) {
  const active = new Map();
  function clear(id) {
    const warning = active.get(id);
    if (!warning) return;
    warning.mesh.removeFromParent();
    warning.mesh.geometry.dispose();
    warning.mesh.material.dispose();
    warning.fill.geometry.dispose();
    warning.fill.material.dispose();
    active.delete(id);
  }
  function show(event) {
    clear(event.src);
    const { x, z, halfAngle, reach } = event.strike;
    const heading = Math.atan2(event.dir.x, event.dir.z);
    const y0 = event.aim?.y ?? 0;
    const positions = [], colors = [], indices = [];
    for (let i = 0; i <= SEG; i++) {
      const angle = heading - halfAngle + 2 * halfAngle * i / SEG;
      for (const [radius, brightness] of [[0, 0.24], [reach * 0.92, 0.36], [reach, 1]]) {
        const px = x + radius * Math.sin(angle), pz = z + radius * Math.cos(angle);
        positions.push(px, groundY(px, pz, y0) + 0.10, pz);
        colors.push(brightness, brightness * 0.37, brightness * 0.08);
      }
      if (i < SEG) {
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
    // Sweep fill: a fan (apex + SEG+1 edge vertices) re-laid on the terrain as it grows.
    const fillPos = new Float32Array((SEG + 2) * 3), fillIdx = [];
    fillPos[0] = x; fillPos[1] = groundY(x, z, y0) + 0.12; fillPos[2] = z;
    for (let i = 0; i < SEG; i++) fillIdx.push(0, i + 1, i + 2);
    const fillGeometry = new BufferGeometry();
    fillGeometry.setAttribute('position', new Float32BufferAttribute(fillPos, 3));
    fillGeometry.setIndex(fillIdx);
    const fill = new Mesh(fillGeometry, new MeshBasicMaterial({
      color: 0xff5a1a, transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
    }));
    fill.name = 'claw-windup-fill'; fill.renderOrder = 4; fill.frustumCulled = false;
    mesh.add(fill);
    ctx.scene.add(mesh);
    const warning = { mesh, fill, elapsed: 0, duration: event.castTime, x, z, y0, heading, halfAngle, reach, lastSweep: -1 };
    active.set(event.src, warning);
    layFill(warning, 0.04);
  }
  function layFill(w, sweep) {
    const p = w.fill.geometry.attributes.position, r = w.reach * Math.max(0.04, sweep);
    for (let i = 0; i <= SEG; i++) {
      const angle = w.heading - w.halfAngle + 2 * w.halfAngle * i / SEG;
      const px = w.x + r * Math.sin(angle), pz = w.z + r * Math.cos(angle);
      p.setXYZ(i + 1, px, groundY(px, pz, w.y0) + 0.12, pz);
    }
    p.needsUpdate = true; w.lastSweep = sweep;
  }
  function update(dt) {
    for (const [id, warning] of active) {
      warning.elapsed += dt;
      const fraction = warning.elapsed / Math.max(0.05, warning.duration);
      if (fraction >= 1) { clear(id); continue; }
      const phase = warningPhase(fraction);
      warning.mesh.material.opacity = phase.opacity;
      warning.fill.material.opacity = phase.fill;
      if (phase.urgent > 0) warning.fill.material.color.setRGB(1, 0.35 + 0.5 * phase.urgent, 0.1 + 0.4 * phase.urgent);
      // re-lay the fan only when it grew visibly (cheap on phones)
      if (phase.sweep - warning.lastSweep > 0.03 || (phase.sweep > 0.99 && warning.lastSweep < 0.99)) layFill(warning, phase.sweep);
    }
  }
  function dispose() { for (const id of [...active.keys()]) clear(id); }
  return { show, update, clear, dispose };
}
