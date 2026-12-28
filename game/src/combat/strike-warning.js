import { combatFloor } from './surface.js';
// The simulation locks this sector in world coordinates when the creature plants its feet.
// Terrain samples keep the rim visible on banks and roads. A brighter fill sweeps out from the
// creature as the wind-up runs, so the moment the sweep reaches the rim is the moment the blow lands;
// the last 18 % flashes hot to say "now".
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, DoubleSide, AdditiveBlending, NormalBlending } from 'three';
// creature-client: `move` picks the shape (line for a charge or bolt, cone for a breath, ring for a nova, a growing
// shadow under a dive) and `wind` times it; strikes aimed at other players nearby are drawn too, dimmer.
// The move table loads with the world, not the title: until it has, only the sim's own sectors and zones are drawn.
let moves = null;
const loadMoves = () => import('../three/creature/strike.js').then((m) => { moves = m; }).catch(() => {});

const SEG = 24;
const PLAYER_RADIUS = .45; // shared/sim/index.js player collision radius

const edgeMaterial = () => new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false, toneMapped: false });
const fillMaterial = (shadow) => new MeshBasicMaterial({ color: shadow ? 0x05070a : 0xff5a1a, transparent: true, opacity: 0.16, side: DoubleSide, depthWrite: false, toneMapped: false, blending: shadow ? NormalBlending : AdditiveBlending });
/** One unseen mark of each kind for the loading screen to prepare: the first warning of a visit must not come late. */
export function warningSamples() {
  const group = new Group(); group.name = 'Warning samples'; group.visible = false;
  for (const material of [edgeMaterial(), fillMaterial(false), fillMaterial(true)]) {
    const geometry = new BufferGeometry(); geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(9), 3)); if (material.vertexColors) geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(9), 3)); geometry.setIndex([0, 1, 2]);
    group.add(new Mesh(geometry, material));
  }
  return group;
}

export function inDanger(w, position) {
  if (!position) return false;
  const dx = position.x - w.x, dz = position.z - w.z;
  const d = Math.hypot(dx, dz);
  if (w.inner > 0 && d < w.inner - PLAYER_RADIUS) return false; // the eye of a ring is safe
  if (w.line) { const s = Math.sin(w.heading), c = Math.cos(w.heading), along = dx * s + dz * c; return along >= -PLAYER_RADIUS && along <= w.reach + PLAYER_RADIUS && Math.abs(dx * c - dz * s) <= w.width / 2 + PLAYER_RADIUS; }
  if (d > w.reach) return false;
  // A body straddling the edge of a cone is hit, and so is one standing on its origin.
  return w.area || d < .6 || dx * Math.sin(w.heading) + dz * Math.cos(w.heading) >= d * Math.cos(Math.min(Math.PI, w.halfAngle + (w.cone ? PLAYER_RADIUS / d : 0)));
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
      const label = w.shadow ? 'Move: it is diving' : w.follow ? 'It is following you' : w.inner > 1.5 ? 'Get inside the ring' : w.area ? 'Leave the circle' : w.line ? 'Step out of the line' : 'Dodge sideways';
      if (text.data !== label) text.data = label;
      bar.style.transform = 'scaleX(' + Math.max(0, 1 - w.elapsed / w.duration) + ')';
    },
    dispose() { meter.remove(); },
  };
}

/**
 * The simulation's own geometry of a telegraphed cast (shared/sim/moves.js `teleOf`): what is painted is what is hit.
 * `aim` is the centre of a zone or ring and the origin of a cone or lane; `angle` is the half angle. Null if it sent none.
 */
export function simShape(e) {
  if (!e?.telegraph || !e.aim || !['zone', 'ring', 'cone', 'line'].includes(e.shape)) return null;
  const line = e.shape === 'line', cone = e.shape === 'cone';
  const cap = line ? (e.width ?? 2) / 2 : 0;   // the simulation's lane has round ends, half its width beyond each: the paint covers both
  return { x: e.aim.x - (e.dir?.x ?? 0) * cap, z: e.aim.z - (e.dir?.z ?? 1) * cap, heading: line || cone ? Math.atan2(e.dir?.x ?? 0, e.dir?.z ?? 1) : 0, line, area: !line && !cone,
    halfAngle: cone ? Math.min(Math.PI, e.angle ?? Math.PI) : Math.PI, width: line ? e.width ?? 2 : 0, inner: e.shape === 'ring' ? e.inner ?? 0 : 0, cone,
    reach: (line ? e.length ?? e.radius : e.radius) + (line ? cap * 2 : PLAYER_RADIUS), duration: e.wind ?? e.castTime };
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
  if (!moves) loadMoves();
  const meter = dangerMeter();
  const offPause = ctx.bus?.on?.('game:paused', ({ paused }) => {
    if (paused) meter?.update(null);
  });
  let displayed = null;
  // Colour-blind palettes swap the telegraph colour (ui/connect/palette.js); repaint what is on the ground when they do.
  const tint = () => { const n = ctx.palette?.telegraph ?? 0xff5a1a, r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, m = Math.max(r, g, b, .01); return [r / m, g / m, b / m]; };
  const paint = (w) => { const [r, g, b] = tint(), c = w.mesh.geometry.attributes.color, k = w.shadow ? .12 : 1; for (let i = 0; i < c.count; i++) { const v = w.bright[i] * k; c.setXYZ(i, v * r, v * g, v * b); } c.needsUpdate = true; if (!w.shadow) w.fill.material.color.setRGB(r, g, b); };
  const offPalette = ctx.bus?.on?.('palette:changed', () => { for (const w of active.values()) paint(w); });
  // A point of the shape: column i of SEG, at fraction f of its reach.
  const point = (w, i, f, out) => {
    if (w.line) { const s = Math.sin(w.heading), c = Math.cos(w.heading), a = (i / SEG * 2 - 1) * w.width / 2, d = w.reach * f; out[0] = w.x + s * d + c * a; out[1] = w.z + c * d - s * a; return out; }
    const angle = w.heading - w.halfAngle + 2 * w.halfAngle * i / SEG, r = w.inner > 0 ? w.inner + (w.reach - w.inner) * f : w.reach * f; out[0] = w.x + r * Math.sin(angle); out[1] = w.z + r * Math.cos(angle); return out;
  };
  const xy = [0, 0];
  // Strikes the combat module does not announce: other players' peril nearby, and the moves with their own shapes.
  const offEvents = ctx.bus?.on?.('net:ev', (ev) => {
    const e = ev?.e ?? ev;
    if (e?.type === 'boss' && (e.op === 'reset' || e.op === 'down')) { clear(e.id); return; }   // a broken cast sends `interrupt`, which combat/index.js clears on
    if (e?.type !== 'cast' || e.src == null) return;
    const me = ctx.actors?.player, mine = e.target != null && (e.target === me?.id || e.target === ctx.net?.id || e.target === 'self');
    if ((e.strike && mine) || (e.telegraph && e.shape === 'zone')) return;   // combat/index.js shows these
    if (!e.strike && typeof e.move !== 'string') return;
    const src = ctx.actors?.get?.(e.src); if (src && src.kind !== 'mob') return;
    show(e, !mine && !!e.strike && typeof e.move !== 'string');
  });
  // Use walkable ground on bridges and plazas rather than burying the cue below the deck.
  const floor = (x, z, y) => combatFloor(ctx.world,x,z,y) ?? groundY(x, z, y);
  // One creature can have several marks down at once (a volley, a spiral): each instance is its own warning,
  // and clearing the creature clears them all.
  function clear(id) {
    for (const [key, w] of active) if (w.src === id && key !== id) drop(key);
    drop(id);
  }
  function drop(id) {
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
  function show(event, bystander = false, started = null) {
    const sim = simShape(event);
    let area = !!event.telegraph && event.shape === 'zone';
    let { x, z } = (area ? event.aim : event.strike) ?? {};
    let halfAngle = area ? Math.PI : event.strike?.halfAngle;
    let reach = area ? event.radius + PLAYER_RADIUS : event.strike?.reach;
    let heading = area ? 0 : Math.atan2(event.dir?.x, event.dir?.z);
    let y0 = event.aim?.y ?? 0, duration = event.castTime, line = false, shadow = false, cone = false, width = 0, inner = 0;
    if (sim) {
      ({ x, z, heading, halfAngle, reach, duration, line, area, cone, width, inner } = sim);
      shadow = area && (event.as ?? event.move) === 'dive';
    } else if (typeof event.move === 'string' && moves) {
      const a = ctx.actors?.get?.(event.src), move = moves.moveOf(event, a?.creature?.archetype);
      const t = moves.telegraphOf(event, move, a ? { x: a.position.x, z: a.position.z, y: a.position.y, ry: a.root?.rotation?.y ?? 0 } : null);
      if (!t) return;
      ({ x, z, heading, halfAngle, width } = t); reach = t.reach + (t.shape === 'ring' || t.shape === 'shadow' ? PLAYER_RADIUS : 0); duration = t.duration; y0 = t.y;
      area = t.shape === 'ring' || t.shape === 'shadow'; line = t.shape === 'line'; shadow = t.shape === 'shadow';
    }
    if (![x, z, halfAngle, reach, heading, y0, duration].every(Number.isFinite) || reach <= 0 || duration <= 0) return;
    // Multiple meteors may be winding up simultaneously with no source actor.
    const id = event.src == null ? Symbol('impact') : event.n > 1 ? `${event.src}:${event.i ?? 0}` : event.src;
    if (event.src != null && !(event.n > 1)) clear(event.src); else drop(id);
    const pos = ctx.actors?.player?.position;
    if (pos && Math.hypot(pos.x - x, pos.z - z) > reach + 50) return;
    if (active.size >= 24) drop(active.keys().next().value);
    const positions = [], colors = [], indices = [], bright = [];
    const baseY = floor(x, z, y0), shape = { x, z, heading, halfAngle, reach, line, width, inner };
    const dim = bystander ? .5 : 1;
    for (let i = 0; i <= SEG; i++) {
      for (const [f, brightness] of [[0, 0.24], [0.92, 0.36], [1, 1]]) {
        point(shape, i, f, xy);
        const px = xy[0], pz = xy[1];
        positions.push(px, (f || line || inner ? floor(px, pz, y0) : baseY) + 0.10, pz);
        bright.push(brightness * dim); colors.push(0, 0, 0);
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
    const mesh = new Mesh(geometry, edgeMaterial());
    mesh.name = shadow ? 'dive-windup' : line ? 'line-windup' : area ? 'area-windup' : 'claw-windup'; mesh.renderOrder = 3;
    // Sweep fill: a fan (apex + SEG+1 edge vertices) re-laid on the terrain as it grows.
    // A ring's fill is a band between its eye and the advancing front, so the eye stays visibly clear.
    const fillPos = new Float32Array((inner > 0 ? (SEG + 1) * 2 : SEG + 2) * 3), fillIdx = [];
    fillPos[0] = x; fillPos[1] = baseY + 0.12; fillPos[2] = z;
    for (let i = 0; i < SEG; i++) if (inner > 0) { const a = i * 2; fillIdx.push(a, a + 1, a + 3, a, a + 3, a + 2); } else fillIdx.push(0, i + 1, i + 2);
    const fillGeometry = new BufferGeometry();
    fillGeometry.setAttribute('position', new Float32BufferAttribute(fillPos, 3));
    fillGeometry.setIndex(fillIdx);
    const fill = new Mesh(fillGeometry, fillMaterial(shadow));
    fill.name = area ? 'area-windup-fill' : 'claw-windup-fill'; fill.renderOrder = 4; fill.frustumCulled = false;
    mesh.add(fill);
    ctx.scene.add(mesh);
    const warning = { mesh, fill, area, line, cone, shadow, width, bright, bystander, inner, src: event.src, follow: event.follow ?? null, event, movedAt: 0, start: started ?? ctx.gameplayNow?.(), elapsed: 0, duration, x, z, y0, heading, halfAngle, reach, lastSweep: -1 };
    active.set(id, warning); paint(warning);
    layFill(warning, 0.04);
  }
  function layFill(w, sweep) {
    const p = w.fill.geometry.attributes.position, f = Math.max(0.04, sweep);
    if (w.inner > 0) {
      for (let i = 0; i <= SEG; i++) for (let k = 0; k < 2; k++) { point(w, i, k ? f : 0, xy); p.setXYZ(i * 2 + k, xy[0], floor(xy[0], xy[1], w.y0) + 0.12, xy[1]); }
      p.needsUpdate = true; w.lastSweep = sweep; return;
    }
    for (let i = 0; i <= SEG; i++) {
      // A line's fan runs from its near corners along the advancing front, so the fill is the lane itself.
      point(w, i, w.line && (i === 0 || i === SEG) ? 0 : f, xy);
      p.setXYZ(i + 1, xy[0], floor(xy[0], xy[1], w.y0) + 0.12, xy[1]);
    }
    p.needsUpdate = true; w.lastSweep = sweep;
  }
  function update(dt) {
    let soonest = null; const stale = [];
    const player = ctx.actors?.player;
    const now = ctx.gameplayNow?.();
    for (const [id, warning] of active) {
      warning.elapsed = Number.isFinite(now) && Number.isFinite(warning.start)
        ? (now - warning.start) / 1000 : warning.elapsed + dt;
      const fraction = warning.elapsed / Math.max(0.05, warning.duration);
      if (fraction >= 1) { drop(id); continue; }
      // A following mark walks with its target until the simulation locks it (it then sends the cast again, `locked`).
      if (warning.follow != null && warning.elapsed - warning.movedAt > .1) {
        const t = warning.follow === player?.id ? player : ctx.actors?.get?.(warning.follow), at = t?.position;
        if (at && Math.hypot(at.x - warning.x, at.z - warning.z) > .15) { stale.push([warning, at]); }
      }
      if (player?.alive && inDanger(warning, player.position) &&
          (!soonest || warning.duration - warning.elapsed < soonest.duration - soonest.elapsed)) soonest = warning;
      const phase = warningPhase(fraction);
      warning.mesh.material.opacity = phase.opacity;
      warning.fill.material.opacity = (warning.shadow ? .25 + .55 * fraction : ctx.actors?.orbit?.reducedMotion ? .16 + .34 * fraction : phase.fill) * (warning.bystander ? .5 : 1) * (warning.shadow ? 1 : Math.max(.3, Math.min(1, 5 / warning.reach)));   // a breath that covers the arena tints the ground, it does not flood it
      if (phase.urgent > 0 && !warning.shadow) { const [r, g, b] = tint(); warning.fill.material.color.setRGB(r, Math.min(1, g + 0.5 * phase.urgent), Math.min(1, b + 0.4 * phase.urgent)); }
      // re-lay the fan only when it grew visibly (cheap on phones)
      if (phase.sweep - warning.lastSweep > 0.03 || (phase.sweep > 0.99 && warning.lastSweep < 0.99)) layFill(warning, phase.sweep);
    }
    for (const [w, at] of stale) {
      const elapsed = w.elapsed; show({ ...w.event, aim: { x: at.x, y: at.y, z: at.z } }, w.bystander, w.start ?? null);
      for (const next of active.values()) if (next.event.src === w.event.src && next.event.i === w.event.i) { next.elapsed = next.movedAt = elapsed; if (soonest === w) soonest = next; }
    }
    displayed = soonest;
    meter?.update(soonest);
    return soonest;
  }
  function dispose() {
    offPause?.(); offPalette?.(); offEvents?.();
    for (const id of [...active.keys()]) drop(id);
    meter?.dispose();
  }
  return { show, update, clear, dispose };
}
