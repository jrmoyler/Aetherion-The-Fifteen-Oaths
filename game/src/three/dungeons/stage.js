// The building kit of an indoor place: the joiner's kit of the open world with a frame to stand things in and the light of the
// hall's own lamps laid into every piece as it is made. Lamps cost nothing at run time this way, on any device.
import * as THREE from 'three';
import { Kit, openWorldMaterials } from '../openworld/kit.js';
import { surfaceMaps } from '../architecture/surfaces.js';

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _c = [0, 0, 0];
/** lamps: [{x, y, z, r, c: THREE.Color, k}] in the hall's metres; `amb` is the share of light that is everywhere. */
export function lampLight(lamps, amb) {
  return (p, n, out = _c) => {
    let r = amb.r, g = amb.g, b = amb.b;
    for (const l of lamps) {
      const dx = l.x - p.x, dy = l.y - p.y, dz = l.z - p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.r * l.r * 9) continue;
      const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d), q = 1 + d2 / (l.r * l.r) * 1.5, k = l.k * (.3 + .7 * face) / (q * q); // falls off fast, so that lamps make pools and do not add up to one even light
      r += l.c.r * k; g += l.c.g * k; b += l.c.b * k;
    }
    out[0] = Math.min(2.1, r); out[1] = Math.min(2.1, g); out[2] = Math.min(2.1, b); return out;
  };
}
export class Stage extends Kit {
  constructor(seed, detail, light) { super(seed, detail); this.light = light; this.frame = new THREE.Matrix4(); this.still = true; }
  /** Everything added from here on stands at (x, y, z), turned by ry. */
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.frame.compose(_p.set(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s)); return this; }
  add(key, geometry, o) {
    super.add(key, geometry, o);
    const list = this.parts.get(key), g = list[list.length - 1], pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
    if (key !== 'glow' && this.light) for (let i = 0; i < pos.count; i++) {
      _p.fromBufferAttribute(pos, i).applyMatrix4(this.frame); _n.fromBufferAttribute(nor, i).transformDirection(this.frame);
      const c = this.light(_p, _n); col.setXYZ(i, col.getX(i) * c[0], col.getY(i) * c[1], col.getZ(i) * c[2]);
    }
    if (this.still) g.applyMatrix4(this.frame);
    return this;
  }
  /** A flat or bent surface, lit at every metre. at(u, v) -> [x, y, z]; it faces V x U. */
  face(key, at, w, h, o = {}) { return this.sheet(at, w, h, { key, nu: Math.max(1, w / (o.cell ?? 1.3)), nv: Math.max(1, h / (o.cell ?? 1.3)), ...o }); }
  /** A bent pipe through points. */
  pipe(key, points, r, o = {}) {
    const curve = points.length === 2 ? new THREE.LineCurve3(new THREE.Vector3(...points[0]), new THREE.Vector3(...points[1])) : new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', o.ease ?? .15), len = curve.getLength();
    const g = new THREE.TubeGeometry(curve, points.length === 2 ? 1 : Math.max(4, Math.round(len * 2.4 * this.detail)), r, o.seg ?? (this.detail > .7 ? 10 : 6)), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * Math.PI * 2 * r);
    return this.add(key, g, o);
  }
  hoop(key, r, t, o = {}) { const g = new THREE.TorusGeometry(r, t, o.seg ?? 6, o.turns ?? (this.detail > .7 ? 28 : 16), o.arc ?? Math.PI * 2); return this.add(key, g, o); }
  /** A toothed wheel lying in the xy plane. */
  gear(key, r, teeth, t, o = {}) {
    const s = new THREE.Shape(); for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2, q = i % 4 < 2 ? r : r * .86; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
    if (r > .2) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * r * .5, Math.sin(a) * r * .5, r * .19, 0, Math.PI * 2, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: this.detail > .7 && r > .3, bevelThickness: t * .15, bevelSize: t * .15, bevelSegments: 1, curveSegments: this.detail > .7 && r > .6 ? 7 : 3 }); g.translate(0, 0, -t / 2);
    return this.add(key, g, o);
  }
  /** A flat cut shape, `t` thick. */
  cut(key, pts, t, o = {}) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: t, bevelEnabled: this.detail > .7, bevelThickness: Math.min(.02, t * .2), bevelSize: Math.min(.02, t * .2), bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -t / 2); return this.add(key, g, o); }
  /** One mesh for each material, under a group. */
  meshes(materials, { shadows = true, name = 'Hall' } = {}) {
    const group = new THREE.Group(); group.name = name;
    for (const { key, geometry } of this.build()) {
      const m = new THREE.Mesh(geometry, materials.get(key)), flat = key === 'glow' || key === 'contact' || key === 'wall' || key === 'floor' || key === 'ceil';
      m.castShadow = shadows && !flat; m.receiveShadow = key !== 'glow'; m.name = `${name}:${key}`; group.add(m);
    }
    this.parts.clear(); return group;
  }
}
/** The kit's finishes, and the four this realm is built of. */
export function hallMaterials(dress, low) {
  const base = openWorldMaterials({ low, bare: true }), made = new Map(), size = low ? 256 : 512;
  const build = ([family, variant, rough = 1]) => {
    const s = surfaceMaps(family, variant, size), t = (x) => { const c = x.clone(); c.repeat.set(1 / s.tile, 1 / s.tile); c.needsUpdate = true; return c; };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: family === 'metal' ? .55 : 0, map: t(s.map), normalMap: t(s.normalMap), roughnessMap: t(s.roughnessMap) }); m.normalScale.setScalar((s.normalScale ?? 1) * (family === 'metal' ? .35 : 1)); return m; // a beaten metal at full depth sparkles from across a room
  };
  return {
    get(key) { const d = dress[key] ?? (key === 'rock' ? ['cliff', '', 1] : null); if (!Array.isArray(d)) return base.get(key); if (!made.has(key)) { const m = build(d); m.name = `hall-${key}`; made.set(key, m); } return made.get(key); },
    dispose() { base.dispose(); for (const m of made.values()) { m.map.dispose(); m.normalMap.dispose(); m.roughnessMap.dispose(); m.dispose(); } made.clear(); },
  };
}
