import { blastFor } from './juice-logic.js';
import { combatFloor } from './surface.js';
import { OATH_BY_ID } from '../../../shared/oaths.js';
// The simulation locks this sector in world coordinates when the creature plants its feet.
// Terrain samples keep the rim visible on banks and roads. A brighter fill sweeps out from the
// creature as the wind-up runs, so the moment the sweep reaches the rim is the moment the blow lands;
// the last 18 % flashes hot to say "now".
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, ShaderMaterial, DoubleSide } from 'three';
// creature-client: `move` picks the shape (line for a charge or bolt, cone for a breath, ring for a nova, a growing
// shadow under a dive) and `wind` times it; strikes aimed at other players nearby are drawn too, dimmer.
// The move table loads with the world, not the title: until it has, only the sim's own sectors and zones are drawn.
let moves = null;
const loadMoves = () => import('../three/creature/strike.js').then((m) => { moves = m; }).catch(() => {});

const PLAYER_RADIUS = .45; // shared/sim/index.js player collision radius

// The mark is paint on the ground: a soft-edged band of the same width in metres all the way round, whatever the shape,
// slanted hazard strokes inside it, and a tint that runs out from the creature. `edge` is the distance to the rim in metres.
const VS = /* glsl */`
  attribute vec3 color;
  attribute float edge;
  uniform float uLift;
  varying vec3 vColor, vAt;
  varying vec2 vUv;
  varying float vEdge;
  void main() {
    vColor = color; vUv = uv; vEdge = edge; vAt = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0.0, uLift, 0.0), 1.0);
  }`;

const HEAD = /* glsl */`
  uniform vec3 uColor;
  uniform float uOpacity, uTime, uSweep, uUrgent, uInner, uShadow, uMotion;
  varying vec3 vColor, vAt;
  varying vec2 vUv;
  varying float vEdge;`;

const PERIM_FS = /* glsl */`${HEAD}
  void main() {
    float f = clamp(vUv.y, 0.0, 1.0), soft = smoothstep(0.0, 0.34, vEdge);
    if (uShadow > 0.5) {
      float rim = 1.0 - smoothstep(0.1, 0.7, vEdge);
      gl_FragColor = vec4(mix(vec3(0.02, 0.025, 0.035), vec3(0.08, 0.07, 0.09), rim), clamp((0.32 + 0.55 * rim) * uOpacity * soft, 0.0, 1.0));
      return;
    }
    float band = soft * (1.0 - smoothstep(0.3, 0.62, vEdge));
    float glow = soft * (1.0 - smoothstep(0.1, 1.5, vEdge));
    float wave = 0.5 + 0.5 * sin((vAt.x + vAt.z) * 5.2 - uTime * 3.0 * uMotion);
    float strokes = smoothstep(0.55, 0.8, wave) * (1.0 - smoothstep(0.4, 1.9, vEdge));
    // The eye of a ring is safe: its rim is pale, not hot.
    float eye = uInner * band * (1.0 - smoothstep(0.35, 0.6, f));
    float front = (1.0 - smoothstep(0.0, 0.05, abs(f - uSweep))) * smoothstep(0.02, 0.1, uSweep);
    float now = uUrgent * mix(0.85, 0.6 + 0.4 * cos(uTime * 22.0), uMotion);
    // The palette is screen colour: taken as light it came out cream in the daylight grade.
    vec3 ink = pow(uColor, vec3(2.2)), hot = ink * 1.25 + vec3(0.3, 0.2, 0.1);
    vec3 col = pow(vColor, vec3(2.2)) * (0.45 + 0.4 * band);
    col = mix(col, hot, clamp(band * (0.1 + 0.8 * now) + front * 0.35, 0.0, 1.0));
    col = mix(col, vec3(0.95, 1.1, 1.25), eye * 0.7);
    float a = 0.1 + 0.2 * glow + 0.24 * strokes + 0.85 * band + 0.22 * front;
    gl_FragColor = vec4(min(col, vec3(2.0)), clamp(a * soft * uOpacity, 0.0, 1.0));
  }`;

const FILL_FS = /* glsl */`${HEAD}
  void main() {
    float f = clamp(vUv.y, 0.0, 1.0), soft = smoothstep(0.0, 0.3, vEdge), swept = 1.0 - smoothstep(0.0, 0.05, f - uSweep);
    if (uShadow > 0.5) {
      float core = 1.0 - smoothstep(0.75, 1.0, f / max(uSweep, 0.04));
      gl_FragColor = vec4(min(vec3(0.02, 0.028, 0.04), vec3(2.0)), clamp((0.55 + 0.45 * core) * uOpacity * soft * swept, 0.0, 1.0));
      return;
    }
    // A tint that thickens towards its front; grass and paving stay readable through it, and nothing in it turns white.
    float front = smoothstep(0.0, 1.0, f / max(uSweep, 0.04));
    gl_FragColor = vec4(min(pow(uColor, vec3(2.2)) * (0.45 + 0.3 * front), vec3(2.0)), clamp((0.14 + 0.5 * front * front) * uOpacity * soft * swept, 0.0, 1.0));
  }`;

function attachOpacityProxy(mat, initialOpacity) {
  mat.uniforms.uOpacity.value = initialOpacity;
  Object.defineProperty(mat, 'opacity', {
    get() { return this.uniforms.uOpacity.value; },
    set(v) { this.uniforms.uOpacity.value = v; },
    enumerable: true,
    configurable: true,
  });
  mat.color = mat.uniforms.uColor.value;
  return mat;
}

function createPerimeterMaterial(shadow, inner) {
  const mat = new ShaderMaterial({
    name: 'StrikeWarningPerimeter',
    uniforms: {
      uColor: { value: new Color(shadow ? 0x05070a : 0xff5a1a) },
      uOpacity: { value: 0.55 },
      uTime: { value: 0 },
      uSweep: { value: 0.04 },
      uUrgent: { value: 0 },
      uInner: { value: inner > 0 ? 1 : 0 },
      uShadow: { value: shadow ? 1 : 0 },
      uMotion: { value: 1 },
      uLift: { value: 0 },
    },
    vertexShader: VS,
    fragmentShader: PERIM_FS,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,   // the drawn hill is coarser than the height it was made from
    toneMapped: false,
  });
  return attachOpacityProxy(mat, 0.55);
}

function createFillMaterial(shadow, inner) {
  const mat = new ShaderMaterial({
    name: 'StrikeWarningFill',
    uniforms: {
      uColor: { value: new Color(shadow ? 0x05070a : 0xff5a1a) },
      uOpacity: { value: 0.16 },
      uTime: { value: 0 },
      uSweep: { value: 0.04 },
      uUrgent: { value: 0 },
      uInner: { value: inner > 0 ? 1 : 0 },
      uShadow: { value: shadow ? 1 : 0 },
      uMotion: { value: 1 },
      uLift: { value: .02 },
    },
    vertexShader: VS,
    fragmentShader: FILL_FS,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,   // the drawn hill is coarser than the height it was made from
    toneMapped: false,
  });
  return attachOpacityProxy(mat, 0.16);
}

/** One unseen mark of each kind for the loading screen to prepare: the first warning of a visit must not come late. */
export function warningSamples() {
  const group = new Group(); group.name = 'Warning samples'; group.visible = false;
  for (const material of [createPerimeterMaterial(false, 0), createFillMaterial(false, 0), createFillMaterial(true, 0)]) {
    const geometry = new BufferGeometry(); for (const [name, size] of [['position', 3], ['color', 3], ['uv', 2], ['edge', 1]]) geometry.setAttribute(name, new Float32BufferAttribute(new Float32Array(3 * size), size)); geometry.setIndex([0, 1, 2]);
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
  const paint = (w) => {
    const [r, g, b] = tint(), c = w.mesh.geometry.attributes.color, k = w.shadow ? .12 : 1;
    for (let i = 0; i < c.count; i++) { const v = w.bright[i] * k; c.setXYZ(i, v * r, v * g, v * b); }
    c.needsUpdate = true;
    if (!w.shadow) {
      w.mesh.material.color.setRGB(r, g, b);
      w.fill.material.color.setRGB(r, g, b);
    }
  };
  const offPalette = ctx.bus?.on?.('palette:changed', () => { for (const w of active.values()) paint(w); });
  // A point of the shape: `u` across it (0..1), `f` of its reach; the third number is how far inside the rim it lies, in metres.
  const point = (w, u, f, out) => {
    if (w.line) { const s = Math.sin(w.heading), c = Math.cos(w.heading), a = (u * 2 - 1) * w.width / 2, d = w.reach * f; out[0] = w.x + s * d + c * a; out[1] = w.z + c * d - s * a; out[2] = Math.min(w.width / 2 - Math.abs(a), d, w.reach - d); return out; }
    const angle = w.heading - w.halfAngle + 2 * w.halfAngle * u, r = w.inner > 0 ? w.inner + (w.reach - w.inner) * f : w.reach * f; out[0] = w.x + r * Math.sin(angle); out[1] = w.z + r * Math.cos(angle);
    out[2] = w.reach - r; if (w.inner > 0) out[2] = Math.min(out[2], r - w.inner);
    if (w.halfAngle < Math.PI - .01) out[2] = Math.min(out[2], r * Math.sin(Math.min(Math.PI / 2, 2 * w.halfAngle * Math.min(u, 1 - u))));
    return out;
  };
  const xy = [0, 0, 0];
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
    warning.fill.material.dispose();
    if (displayed === warning) { displayed = null; meter?.update(null); }
    active.delete(id);
  }
  /** The blow a mark warned of has fallen: tear the ground up in the creature's own element, and shake those near it. */
  function land(w) {
    if (!w.area && !w.line && !w.cone) return;   // an ordinary claw has its own swing to show
    const src = ctx.actors?.get?.(w.src), p = ctx.actors?.player?.position, y = floor(w.x, w.z, w.y0), element = w.event.element ?? src?.element ?? OATH_BY_ID[src?.creature?.oath ?? src?.oath]?.element ?? 'earth';
    ctx.vfx?.erupt?.(element, { x: w.x, y: Number.isFinite(y) ? y : w.y0, z: w.z, heading: w.heading, reach: w.reach - (w.area ? PLAYER_RADIUS : 0), halfAngle: w.halfAngle, line: w.line, area: w.area, width: w.width, inner: w.inner });
    const far = p ? Math.hypot(p.x - w.x, p.z - w.z) : Infinity, b = blastFor(w.reach, far), kind = w.event.as ?? w.event.move ?? '';
    const at = Number.isFinite(y) ? y : w.y0, dx = far > .1 && far < Infinity ? (p.x - w.x) / far : 0, dz = far > .1 && far < Infinity ? (p.z - w.z) / far : 0, heavy = w.area && w.reach > 2.5;
    if (b.shake > .02) ctx.bus?.emit?.('camera:shake', { strength: b.shake, duration: b.duration });
    if (b.push > .02 && heavy && (dx || dz)) ctx.bus?.emit?.('camera:kick', { strength: b.push * .5, fov: 0, dir: { x: dx, z: dz }, dx, dz, push: b.push });
    if (b.lens > .15 && heavy) ctx.bus?.emit?.('lens:focus', { strength: b.lens, ms: 200 });
    if (b.near > 0) ctx.bus?.emit?.('hit:landed', { x: w.x, y: at, z: w.z, dx, dz, tier: heavy ? 'finisher' : 'heavy', crit: false, big: heavy });
    // Only what comes down on the ground breaks it: a breath or a spoken doom leaves no hole.
    if (w.area && b.near > 0 && (w.event.src == null || /slam|dive|burrow|charge/.test(kind))) ctx.bus?.emit?.('ground:stamp', { x: w.x, z: w.z, yaw: w.heading, kind: 'crater', size: Math.min(3, .7 + w.reach * .32), depth: Math.min(.22, .05 + w.reach * .018) });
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
    const shape = { x, z, heading, halfAngle, reach, line, width, inner };
    const dim = bystander ? .5 : 1;
    // Laid on the ground every half metre or so: a few long triangles cut through a hillside and stood out of it as a plank.
    const step = ctx.quality?.name === 'low' ? 1.1 : .6, steps = (length, least, most) => Math.max(least, Math.min(most, Math.ceil(length / step)));
    const cols = line ? steps(width, 4, 20) : steps(2 * halfAngle * reach, 24, 72), rows = steps(reach - inner, 4, 32), count = (cols + 1) * (rows + 1);
    const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), uvs = new Float32Array(count * 2), edges = new Float32Array(count), bright = new Float32Array(count).fill(dim), indices = [];
    for (let i = 0, n = 0; i <= cols; i++) for (let k = 0; k <= rows; k++, n++) {
      point(shape, i / cols, k / rows, xy);
      positions[n * 3] = xy[0]; positions[n * 3 + 1] = (!k && !line && !inner && i ? positions[1] - .10 : floor(xy[0], xy[1], y0)) + .10; positions[n * 3 + 2] = xy[1];
      uvs[n * 2] = i / cols; uvs[n * 2 + 1] = k / rows; edges[n] = Math.max(0, xy[2]);
      if (i < cols && k < rows) indices.push(n, n + 1, n + rows + 2, n, n + rows + 2, n + rows + 1);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('edge', new Float32BufferAttribute(edges, 1));
    geometry.setIndex(indices);
    const mesh = new Mesh(geometry, createPerimeterMaterial(shadow, inner));
    mesh.name = shadow ? 'dive-windup' : line ? 'line-windup' : area ? 'area-windup' : 'claw-windup'; mesh.renderOrder = 3;
    // The sweep is the same ground, shown as far as it has come.
    const fill = new Mesh(geometry, createFillMaterial(shadow, inner));
    fill.name = area ? 'area-windup-fill' : 'claw-windup-fill'; fill.renderOrder = 4;
    mesh.add(fill);
    ctx.scene.add(mesh);
    const motion = ctx.actors?.orbit?.reducedMotion ? 0 : 1;
    mesh.material.uniforms.uMotion.value = motion;
    fill.material.uniforms.uMotion.value = motion;
    const warning = { mesh, fill, area, line, cone, shadow, width, bright, bystander, inner, src: event.src, follow: event.follow ?? null, event, movedAt: 0, start: started ?? ctx.gameplayNow?.(), elapsed: 0, duration, x, z, y0, heading, halfAngle, reach };
    active.set(id, warning); paint(warning);
  }
  function update(dt) {
    let soonest = null; const stale = [];
    const player = ctx.actors?.player;
    const now = ctx.gameplayNow?.();
    const calm = !!ctx.actors?.orbit?.reducedMotion;
    const motion = calm ? 0 : 1;
    for (const [id, warning] of active) {
      warning.elapsed = Number.isFinite(now) && Number.isFinite(warning.start)
        ? (now - warning.start) / 1000 : warning.elapsed + dt;
      const fraction = warning.elapsed / Math.max(0.05, warning.duration);
      if (fraction >= 1) { if (warning.elapsed - warning.duration < .5) land(warning); drop(id); continue; }
      // A following mark walks with its target until the simulation locks it (it then sends the cast again, `locked`).
      if (warning.follow != null && warning.elapsed - warning.movedAt > .1) {
        const t = warning.follow === player?.id ? player : ctx.actors?.get?.(warning.follow), at = t?.position;
        if (at && Math.hypot(at.x - warning.x, at.z - warning.z) > .15) { stale.push([warning, at]); }
      }
      if (player?.alive && inDanger(warning, player.position) &&
          (!soonest || warning.duration - warning.elapsed < soonest.duration - soonest.elapsed)) soonest = warning;
      const phase = warningPhase(fraction);
      warning.mesh.material.opacity = phase.opacity;
      warning.fill.material.opacity = (warning.shadow ? .25 + .55 * fraction : calm ? .16 + .34 * fraction : phase.fill) * (warning.bystander ? .5 : 1) * (warning.shadow ? 1 : Math.max(.3, Math.min(1, 5 / warning.reach)));   // a breath that covers the arena tints the ground, it does not flood it
      const pu = warning.mesh.material.uniforms, fu = warning.fill.material.uniforms;
      pu.uTime.value = fu.uTime.value = warning.elapsed;
      pu.uSweep.value = fu.uSweep.value = phase.sweep;
      pu.uUrgent.value = fu.uUrgent.value = phase.urgent;
      pu.uMotion.value = fu.uMotion.value = motion;
      if (phase.urgent > 0 && !warning.shadow) { const [r, g, b] = tint(); warning.fill.material.color.setRGB(r, Math.min(1, g + 0.5 * phase.urgent), Math.min(1, b + 0.4 * phase.urgent)); }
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
