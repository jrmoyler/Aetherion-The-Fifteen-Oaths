// Geometry kit for code-built weapons: every part of a weapon is appended to one buffer (one draw call) with a
// colour, a metalness, a roughness, a glow mask and an optional vertex animation, in metres.
// Ideas for the profiles (ridged blades, bevelled plates, lathed fittings, wrapped grips) come from this repo's own
// hematite-arsenal geometry and from actor-weapons.js; nothing is imported from runtime/.
import {
  BufferGeometry, Float32BufferAttribute, Matrix4, Vector3, Quaternion, Euler, Color, Shape, Vector2,
  CylinderGeometry, LatheGeometry, ExtrudeGeometry, TubeGeometry, OctahedronGeometry, TorusGeometry, SphereGeometry,
  BoxGeometry, ConeGeometry, DodecahedronGeometry, CatmullRomCurve3,
} from 'three';

const _v = new Vector3(), _n = new Vector3(), _m = new Matrix4(), _nm = new Matrix4();
/** Deterministic stream for ornament placement: a weapon looks the same every time it is built. */
export function seeded(text) {
  let s = 2166136261;
  for (let i = 0; i < text.length; i++) s = Math.imul(s ^ text.charCodeAt(i), 16777619);
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const xf = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
/** Animation code for the surface shader: kind 1 orbit, 2 bob, 3 spin about Z, 4 flutter; speed in -4..4 rad/s. */
export const animCode = (kind, speed = 1) => kind + Math.min(.999, Math.max(0, (speed + 4) / 8));

export class WeaponMesh {
  constructor() { this.position = []; this.normal = []; this.color = []; this.surf = []; this.anim = []; this.index = []; this.count = 0; }
  /**
   * Append a geometry. `surface`: { color, metal, rough, glow } where glow is a number or (x, y, z) => number in
   * weapon space; `anim`: [pivotX, pivotY, pivotZ, code]. The source geometry is disposed.
   */
  add(geometry, matrix, surface, anim = null) {
    const pos = geometry.getAttribute('position'), nor = geometry.getAttribute('normal'), idx = geometry.getIndex();
    const color = surface.color.isColor ? surface.color : new Color(surface.color), glow = surface.glow ?? 0;
    _m.copy(matrix ?? _nm.identity()); const normalMatrix = new Matrix4().copy(_m).invert().transpose();
    const flip = _m.determinant() < 0, start = this.count;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
      _n.fromBufferAttribute(nor, i).transformDirection(normalMatrix);
      this.position.push(_v.x, _v.y, _v.z); this.normal.push(_n.x, _n.y, _n.z);
      this.color.push(color.r, color.g, color.b);
      this.surf.push(surface.metal ?? 0, surface.rough ?? .5, typeof glow === 'function' ? glow(_v.x, _v.y, _v.z) : glow, 0);
      if (anim) this.anim.push(anim[0], anim[1], anim[2], anim[3]); else this.anim.push(0, 0, 0, 0);
    }
    const n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const a = start + (idx ? idx.getX(i) : i), b = start + (idx ? idx.getX(i + 1) : i + 1), c = start + (idx ? idx.getX(i + 2) : i + 2);
      if (flip) this.index.push(a, c, b); else this.index.push(a, b, c);
    }
    this.count += pos.count;
    geometry.dispose();
    return this;
  }
  get triangles() { return this.index.length / 3; }
  /** `along(x, y, z)` → 0 at the grip, 1 at the tip: the shaders run pulses and glints along it. */
  build(along) {
    for (let i = 0; i < this.count; i++) this.surf[i * 4 + 3] = Math.max(0, Math.min(1, along(this.position[i * 3], this.position[i * 3 + 1], this.position[i * 3 + 2])));
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    g.setAttribute('aSurf', new Float32BufferAttribute(this.surf, 4));
    g.setAttribute('aAnim', new Float32BufferAttribute(this.anim, 4));
    g.setIndex(this.index);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------------------------------------ parts
/**
 * A ridged blade standing on +Y from y = 0, flat-faceted across and smooth along.
 * @param o.length metres; o.width full width at the base; o.thick spine thickness; o.segments rows along
 * @param o.edge (t, side) => width multiplier for the left (-1) and right (+1) edge; o.bend (t) => centre offset (m)
 * @param o.taper (t) => 0..1 overall width; o.fuller true for a channel between two ridges, 'flat' for the lighter one that swords flying in numbers carry
 * Returns the geometry and `tip` [x, y].
 */
const smooth01 = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

export function bladeGeometry({ length, width, thick, segments = 24, edge = () => 1, bend = () => 0, taper = (t) => 1 - t ** 3, fuller = false, single = false }) {
  const rows = [], concaveFuller = fuller && fuller !== 'flat' && segments >= 16;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, w = width * .5 * Math.max(.0001, taper(t)), cx = bend(t), th = thick * .5 * Math.max(.04, Math.min(1, taper(t) * 1.6));
    const left = cx - w * (single ? .28 : edge(t, -1)), right = cx + w * edge(t, 1), y = t * length;
    // cross-section, counter-clockwise seen from the tip: left edge, back ridge(s), right edge, front ridge(s)
    if (concaveFuller) {
      // Recessed fuller channel between twin ridges, fading cleanly into a solid ricasso (t <= 0.08) and diamond point (t >= 0.72).
      const groove = smooth01(.08, .14, t) * (1 - smooth01(.64, .72, t));
      const trough = th * (1 - .52 * groove);
      const rwL = Math.min(w * .3, Math.max(1e-4, (cx - left) * .68));
      const rwR = Math.min(w * .3, Math.max(1e-4, (right - cx) * .68));
      rows.push([
        [left, y, 0], [cx - rwL, y, -th], [cx, y, -trough], [cx + rwR, y, -th],
        [right, y, 0], [cx + rwR, y, th], [cx, y, trough], [cx - rwL, y, th],
      ]);
    } else if (fuller) {
      rows.push([[left, y, 0], [cx - w * .3, y, -th], [cx + w * .3, y, -th], [right, y, 0], [cx + w * .3, y, th], [cx - w * .3, y, th]]);
    } else {
      rows.push([[left, y, 0], [cx + (single ? -w * .2 : 0), y, -th], [right, y, 0], [cx + (single ? -w * .2 : 0), y, th]]);
    }
  }
  const ring = rows[0].length, position = [], index = [];
  // one strip of vertices per facet so normals stay crisp across a ridge
  for (let f = 0; f < ring; f++) {
    const base = position.length / 3;
    for (let i = 0; i <= segments; i++) { position.push(...rows[i][f], ...rows[i][(f + 1) % ring]); }
    for (let i = 0; i < segments; i++) { const a = base + i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new BufferGeometry();
  // Faces must look outward whatever the profile does: measure the enclosed volume and turn them if it is negative.
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    volume += position[a] * (position[b + 1] * position[c + 2] - position[b + 2] * position[c + 1])
      + position[a + 1] * (position[b + 2] * position[c] - position[b] * position[c + 2])
      + position[a + 2] * (position[b] * position[c + 1] - position[b + 1] * position[c]);
  }
  if (volume < 0) for (let i = 0; i < index.length; i += 3) { const k = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = k; }
  g.setAttribute('position', new Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals();
  const last = rows[segments];
  return { geometry: g, tip: [(last[0][0] + last[ring / 2][0]) / 2, length], triangles: index.length / 3 };
}
/** Glow mask for a blade: 1 on the cutting edges, `core` on the ridge. `half(y)` is the half-width at y. */
export const edgeGlow = (width, core = .12, cx = () => 0) => (x, y, z) => { const d = Math.abs(x - cx(y)) / Math.max(1e-4, width * .5); return core + (1 - core) * Math.min(1, d * d * (Math.abs(z) < 1e-4 ? 1.2 : .9)); };

export const cyl = (r0, r1, h, seg = 10, open = false) => new CylinderGeometry(r1, r0, h, seg, 1, open);
/** A turned fitting from [radius, y] pairs. */
export const lathe = (profile, seg = 12) => new LatheGeometry(profile.map(([r, y]) => new Vector2(Math.max(0, r), y)), seg);
/** A flat plate cut from a 2D outline (XY) with a bevelled rim, centred on z = 0. */
export function plate(points, depth, bevel = depth * .35, curveSegments = 6) {
  const shape = new Shape(); points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y))); shape.closePath();
  const g = new ExtrudeGeometry(shape, { depth: Math.max(.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1, curveSegments });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}
export const tube = (points, radius, seg = 16, radial = 6) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), seg, radius, radial, false);
export const shard = (r = 1) => new OctahedronGeometry(r, 0);
export const ball = (r, w = 10, h = 8) => new SphereGeometry(r, w, h);
export const ringOf = (r, tubeR, radial = 6, seg = 20) => new TorusGeometry(r, tubeR, radial, seg);
export const box = (x, y, z) => new BoxGeometry(x, y, z);
export const cone = (r, h, seg = 8) => new ConeGeometry(r, h, seg);
export const rock = (r) => new DodecahedronGeometry(r, 0);
/** A toothed wheel in the XY plane. */
export function gear(radius, teeth = 10, depth = .014, hole = .3) {
  const pts = [], n = teeth * 4;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = radius * ((i % 4) < 2 ? 1 : .8); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const shape = new Shape(); pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y))); shape.closePath();
  const inner = new Shape(); inner.absarc(0, 0, radius * hole, 0, Math.PI * 2, true); shape.holes.push(inner);
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -depth / 2);
  return g;
}
/** A grip wrapped in a spiral binding: the core and the raised wrap, as two geometries. */
export function wrappedGrip(length, radius, turns = 7, seg = 8) {
  const pts = [], n = turns * 8;
  for (let i = 0; i <= n; i++) { const a = i / 8 * Math.PI * 2, y = -length / 2 + length * i / n; pts.push([Math.cos(a) * radius, y, Math.sin(a) * radius]); }
  return { core: cyl(radius * .92, radius * .92, length, seg), wrap: tube(pts, radius * .16, n, 4) };
}
