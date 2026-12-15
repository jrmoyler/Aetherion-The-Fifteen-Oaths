import { combatFloor } from './surface.js';
// The simulation locks this sector in world coordinates when the creature plants its feet.
// Terrain samples keep the rim visible on banks and roads. A brighter fill sweeps out from the
// creature as the wind-up runs, so the moment the sweep reaches the rim is the moment the blow lands;
// the last 18 % flashes hot to say "now".
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, DoubleSide, AdditiveBlending } from 'three';

const SEG = 24;
const PLAYER_RADIUS = .45; // shared/sim/index.js player collision radius

export function inDanger(w, position) {
  if (!position) return false;
  const dx = position.x - w.x, dz = position.z - w.z;
  const d = Math.hypot(dx, dz);
  return d <= w.reach && (w.area || dx * Math.sin(w.heading) + dz * Math.cos(w.heading) >= d * Math.cos(w.halfAngle));
}

function dangerMeter() {
  if (typeof document === 'undefined') return null;
  const meter = document.createElement('div'), bar = document.createElement('div');
  meter.className = 'ae-combat-danger';
  meter.style.cssText = 'position:fixed;top:37%;left:50%;transform:translateX(-50%);pointer-events:none;z-index:14;padding:5px 12px;white-space:nowrap;background:#1b0f12ed;color:#fff3df;font:700 12px/1.3 var(--sans,system-ui);letter-spacing:.06em;border:1px solid #ff946b';
  bar.style.cssText = 'position:absolute;inset:auto 0 -3px;height:3px;background:#ff9168;transform-origin:left';
  const text = document.createTextNode('');
  meter.append(text, bar); meter.hidden = true;
  document.body.append(meter);
  return {
    update(w) {
      if (meter.hidden !== !w) meter.hidden = !w;
      if (!w) return;
      const label = w.area ? 'Leave the circle' : 'Dodge sideways';
      if (text.data !== label) text.data = label;
      bar.style.transform = 'scaleX(' + Math.max(0, 1 - w.elapsed / w.duration) + ')';
    },
    dispose() { meter.remove(); },
  };
}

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
  const meter = dangerMeter();
  const offPause = ctx.bus?.on?.('game:paused', ({ paused }) => {
    if (paused) meter?.update(null);
  });
  let displayed = null;
  // Use walkable ground on bridges and plazas rather than burying the cue below the deck.
  const floor = (x, z, y) => combatFloor(ctx.world,x,z,y) ?? groundY(x, z, y);
  function clear(id) {
    const warning = active.get(id);
    if (!warning) return;
    warning.mesh.removeFromParent();
    warning.mesh.geometry.dispose();
    warning.mesh.material.dispose();
    warning.fill.geometry.dispose();
    warning.fill.material.dispose();
    if (displayed === warning) { displayed = null; meter?.update(null); }
    active.delete(id);
  }
  function show(event) {
    const area = !!event.telegraph && event.shape === 'zone';
    const { x, z } = (area ? event.aim : event.strike) ?? {};
    const halfAngle = area ? Math.PI : event.strike?.halfAngle;
    const reach = area ? event.radius + PLAYER_RADIUS : event.strike?.reach;
    const heading = area ? 0 : Math.atan2(event.dir?.x, event.dir?.z);
    const y0 = event.aim?.y ?? 0;
    if (![x, z, halfAngle, reach, heading, y0, event.castTime].every(Number.isFinite) || reach <= 0 || event.castTime <= 0) return;
    // Multiple meteors may be winding up simultaneously with no source actor.
    const id = event.src ?? Symbol('impact');
    clear(id);
    const pos = ctx.actors?.player?.position;
    if (pos && Math.hypot(pos.x - x, pos.z - z) > reach + 50) return;
    if (active.size >= 24) clear(active.keys().next().value);
    const positions = [], colors = [], indices = [];
    const baseY = floor(x, z, y0);
    for (let i = 0; i <= SEG; i++) {
      const angle = heading - halfAngle + 2 * halfAngle * i / SEG;
      for (const [radius, brightness] of [[0, 0.24], [reach * 0.92, 0.36], [reach, 1]]) {
        const px = x + radius * Math.sin(angle), pz = z + radius * Math.cos(angle);
        positions.push(px, (radius ? floor(px, pz, y0) : baseY) + 0.10, pz);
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
    mesh.name = area ? 'area-windup' : 'claw-windup'; mesh.renderOrder = 3;
    // Sweep fill: a fan (apex + SEG+1 edge vertices) re-laid on the terrain as it grows.
    const fillPos = new Float32Array((SEG + 2) * 3), fillIdx = [];
    fillPos[0] = x; fillPos[1] = baseY + 0.12; fillPos[2] = z;
    for (let i = 0; i < SEG; i++) fillIdx.push(0, i + 1, i + 2);
    const fillGeometry = new BufferGeometry();
    fillGeometry.setAttribute('position', new Float32BufferAttribute(fillPos, 3));
    fillGeometry.setIndex(fillIdx);
    const fill = new Mesh(fillGeometry, new MeshBasicMaterial({
      color: 0xff5a1a, transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
    }));
    fill.name = area ? 'area-windup-fill' : 'claw-windup-fill'; fill.renderOrder = 4; fill.frustumCulled = false;
    mesh.add(fill);
    ctx.scene.add(mesh);
    const warning = { mesh, fill, area, start: ctx.gameplayNow?.(), elapsed: 0, duration: event.castTime, x, z, y0, heading, halfAngle, reach, lastSweep: -1 };
    active.set(id, warning);
    layFill(warning, 0.04);
  }
  function layFill(w, sweep) {
    const p = w.fill.geometry.attributes.position, r = w.reach * Math.max(0.04, sweep);
    for (let i = 0; i <= SEG; i++) {
      const angle = w.heading - w.halfAngle + 2 * w.halfAngle * i / SEG;
      const px = w.x + r * Math.sin(angle), pz = w.z + r * Math.cos(angle);
      p.setXYZ(i + 1, px, floor(px, pz, w.y0) + 0.12, pz);
    }
    p.needsUpdate = true; w.lastSweep = sweep;
  }
  function update(dt) {
    let soonest = null;
    const player = ctx.actors?.player;
    const now = ctx.gameplayNow?.();
    for (const [id, warning] of active) {
      warning.elapsed = Number.isFinite(now) && Number.isFinite(warning.start)
        ? (now - warning.start) / 1000 : warning.elapsed + dt;
      const fraction = warning.elapsed / Math.max(0.05, warning.duration);
      if (fraction >= 1) { clear(id); continue; }
      if (player?.alive && inDanger(warning, player.position) &&
          (!soonest || warning.duration - warning.elapsed < soonest.duration - soonest.elapsed)) soonest = warning;
      const phase = warningPhase(fraction);
      warning.mesh.material.opacity = phase.opacity;
      warning.fill.material.opacity = ctx.actors?.orbit?.reducedMotion ? .16 + .34 * fraction : phase.fill;
      if (phase.urgent > 0) warning.fill.material.color.setRGB(1, 0.35 + 0.5 * phase.urgent, 0.1 + 0.4 * phase.urgent);
      // re-lay the fan only when it grew visibly (cheap on phones)
      if (phase.sweep - warning.lastSweep > 0.03 || (phase.sweep > 0.99 && warning.lastSweep < 0.99)) layFill(warning, phase.sweep);
    }
    displayed = soonest;
    meter?.update(soonest);
    return soonest;
  }
  function dispose() {
    offPause?.();
    for (const id of [...active.keys()]) clear(id);
    meter?.dispose();
  }
  return { show, update, clear, dispose };
}
