// Building blocks for everything the open world stands on the ground: a small joiner's kit that shapes logs, planks, cloth,
// cord and stone with UVs in metres, so they wear the same surface maps as the cities (architecture/surfaces.js), the same
// rock as the cliffs (ground/boulders.js) and the same leaves as the fields. Everything is drawn instanced.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceMaps } from '../architecture/surfaces.js';
import { boulderMaterial } from '../ground/boulders.js';
import { translucent } from '../flora/leafLight.js';
import { weathered } from '../weathering.js';

const TAU = Math.PI * 2;
export const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const hashId = (id) => { let n = 2166136261; for (const c of String(id)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
const rgb = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));

/** Collects shaped pieces by material, then hands back one merged geometry per material. */
export class Kit {
  constructor(seed = 1, detail = 1) { this.rnd = seeded(seed); this.detail = detail; this.parts = new Map(); }
  get segs() { return this.detail > .7 ? 12 : 8; }
  /** o: {at:[x,y,z], rot:[x,y,z], scale:number|[x,y,z], color, shade(x,y,z)->factor} */
  add(key, geometry, o = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    const n = g.attributes.position.count, tint = rgb(o.color ?? '#ffffff'), base = g.attributes.color, color = new Float32Array(n * 3), p = g.attributes.position;
    for (let i = 0; i < n; i++) {
      const k = o.shade?.(p.getX(i), p.getY(i), p.getZ(i)) ?? 1;
      color[i * 3] = (base ? base.getX(i) : 1) * tint.r * k; color[i * 3 + 1] = (base ? base.getY(i) : 1) * tint.g * k; color[i * 3 + 2] = (base ? base.getZ(i) : 1) * tint.b * k;
    }
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', p.clone());
    const normal = new Float32Array(n * 3); for (let i = 0; i < n; i++) { normal[i * 3] = g.attributes.normal.getX(i); normal[i * 3 + 1] = g.attributes.normal.getY(i); normal[i * 3 + 2] = g.attributes.normal.getZ(i); }
    clean.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    clean.setAttribute('color', new THREE.BufferAttribute(color, 3));
    clean.setAttribute('uv', g.attributes.uv ? g.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const s = o.scale ?? 1, [rx, ry, rz] = o.rot ?? [0, 0, 0];
    clean.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(o.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(clean);
    if (g !== geometry) g.dispose();
    return this;
  }
  build() {
    return [...this.parts].map(([key, list]) => {
      const geometry = mergeGeometries(list, false); for (const g of list) g.dispose();
      geometry.computeBoundingSphere(); geometry.computeBoundingBox();
      return { key, geometry };
    });
  }

  // ---------- shapes, all standing on y = 0 and growing along +y unless laid down
  /** A round of wood that is not quite round: `bark` outside, pale rings at the ends. */
  log(o = {}) {
    const { r = .16, r2 = r * .88, len = 1.4, color = '#8a6c4c', cut = '#c9a878', knots = 2, warp = .04 } = o, seg = this.segs, rows = Math.max(2, Math.round(len * 3 * this.detail)), rnd = this.rnd, ph = rnd() * 9;
    const g = new THREE.CylinderGeometry(1, 1, 1, seg, rows, true), p = g.attributes.position, uv = g.attributes.uv;
    const centre = (t) => [Math.sin(t * 2.4 + ph) * warp * len, Math.cos(t * 1.9 + ph) * warp * len * .6];
    for (let i = 0; i < p.count; i++) {
      const a = uv.getX(i) * TAU, t = p.getY(i) + .5, rad = (r + (r2 - r) * t) * (1 + .07 * Math.sin(a * 3 + ph) + .05 * Math.sin(a * 5 - t * 9 + ph)), [cx, cz] = centre(t);
      p.setXYZ(i, Math.cos(a) * rad + cx, t * len, Math.sin(a) * rad + cz); uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(TAU * r / .5)) * .5, t * len);
    }
    g.computeVertexNormals(); this.#closeSeam(g, seg, rows);
    const place = (key, geo, extra = {}) => this.add(key, geo, { ...o, ...extra });
    place('bark', g, { color });
    for (const [t, rad, down] of [[0, r, true], [1, r2, false]]) {
      if (o.open === (down ? 'foot' : 'top')) continue;
      const [cx, cz] = centre(t), disc = new THREE.CircleGeometry(rad * .97, seg); disc.rotateX(down ? Math.PI / 2 : -Math.PI / 2); disc.translate(cx, t * len, cz);
      // Growth rings: the heart is darker than the sapwood.
      place('wood', disc, { color: cut, shade: (x, y, z) => .62 + .5 * Math.min(1, Math.hypot(x - cx, z - cz) / rad) });
    }
    for (let i = 0; i < knots; i++) {
      const t = .2 + rnd() * .6, a = rnd() * TAU, [cx, cz] = centre(t), stub = new THREE.CylinderGeometry(r * .16, r * .3, r * 1.1, 6, 1);
      stub.translate(0, r * .5, 0); stub.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), .5, Math.sin(a)).normalize()));
      stub.translate(cx + Math.cos(a) * r * .7, t * len, cz + Math.sin(a) * r * .7); place('bark', stub, { color });
    }
    return this;
  }
  #closeSeam(g, seg, rows) { // the first and last columns are one edge
    const n = g.attributes.normal; for (let y = 0; y <= rows; y++) { const a = y * (seg + 1), b = a + seg, x = n.getX(a) + n.getX(b), v = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, v, z) || 1; n.setXYZ(a, x / l, v / l, z / l); n.setXYZ(b, x / l, v / l, z / l); }
  }
  /** A wedge split from a round: bark on its back, pale faces inside. */
  billet(o = {}) {
    const { r = .13, len = .5, color = '#8a6c4c', cut = '#cfae7e' } = o, half = .55 + this.rnd() * .2, seg = 5, P = [], back = [];
    const arc = Array.from({ length: seg + 1 }, (_, i) => { const a = -half + 2 * half * i / seg; return [Math.sin(a) * r, Math.cos(a) * r]; });
    for (let i = 0; i < seg; i++) { const [a, b] = [arc[i], arc[i + 1]]; back.push(a[0], 0, a[1], b[0], 0, b[1], b[0], len, b[1], a[0], 0, a[1], b[0], len, b[1], a[0], len, a[1]); }
    for (const e of [arc[0], arc[seg]]) { const s = e === arc[0] ? 1 : -1, q = [[0, 0, 0], [e[0], 0, e[1]], [e[0], len, e[1]], [0, len, 0]], order = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of order) P.push(...q[i]); }
    for (const [y, s] of [[0, 1], [len, -1]]) for (let i = 0; i < seg; i++) { const t = [[0, y, 0], [arc[i][0], y, arc[i][1]], [arc[i + 1][0], y, arc[i + 1][1]]]; for (const k of s > 0 ? [0, 2, 1] : [0, 1, 2]) P.push(...t[k]); }
    const face = flat(P), rind = flat(back);
    return this.add('wood', face, { ...o, color: cut }).add('bark', rind, { ...o, color });
  }
  /** A hewn board, lying along +x, its top at y = h. */
  plank(o = {}) {
    const { len = 1.2, w = .2, h = .04, color = '#a98456', warp = .012 } = o, g = new THREE.BoxGeometry(len, h, w, Math.max(2, Math.round(len * 3)), 1, 1), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal, ph = this.rnd() * 9, off = this.rnd() * 3;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      uv.setXY(i, nx > .5 ? z : ny > .5 ? z + off : y + off, nx > .5 ? y : x + off);
      p.setXYZ(i, x, y + h / 2 + Math.sin(x * 2.2 + ph) * warp, z * (1 + .05 * Math.sin(x * 5 + ph)));
    }
    return this.add('wood', g, { ...o, color });
  }
  /** A pole between two points. */
  pole(a, b, r = .035, o = {}) { return this.strut('bark', a, b, r, { color: '#9a7a55', ...o }); }
  strut(key, a, b, r, o = {}) {
    const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from), len = dir.length(), seg = o.seg ?? (this.detail > .7 ? 8 : 6), g = new THREE.CylinderGeometry((o.r2 ?? r * .86), r, len, seg, Math.max(1, Math.round(len * 2)), false), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * r, uv.getY(i) * len);
    g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); g.translate(from.x, from.y, from.z);
    return this.add(key, g, o);
  }
  /** Turns of cord around a joint. */
  lash(at, r = .06, o = {}) { const g = new THREE.TorusGeometry(r, .013, 5, 12); for (let i = 0; i < 3; i++) this.add('cloth', g, { at: [at[0], at[1] + (i - 1) * .024, at[2]], rot: [Math.PI / 2 + (i - 1) * .16, i * .7, 0], color: '#a8935f', ...o }); g.dispose(); return this; }
  cord(a, b, sag = .05, o = {}) {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...mid), new THREE.Vector3(...b));
    return this.add('cloth', new THREE.TubeGeometry(curve, 8, o.r ?? .011, 4), { color: '#a8935f', ...o });
  }
  /** Cloth, hide or thatch over a surface at(u, v) -> [x, y, z]; w and h are its size in metres for the weave. */
  sheet(at, w, h, o = {}) {
    const nu = Math.max(3, Math.round((o.nu ?? 10) * this.detail)), nv = Math.max(3, Math.round((o.nv ?? 8) * this.detail)), P = [], U = [], I = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...at(i / nu, j / nv)); U.push(i / nu * w, j / nv * h); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    return this.add(o.key ?? 'cloth', g, o);
  }
  /** Turned work: [[radius, height], ...] from foot to lip. */
  turned(key, profile, o = {}) {
    const seg = o.seg ?? (this.detail > .7 ? 20 : 12), g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), p = g.attributes.position, uv = g.attributes.uv, r0 = Math.max(...profile.map((q) => q[0]));
    for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * TAU * r0, p.getY(i));
    return this.add(key, g, o);
  }
  block(key, size, o = {}) {
    const g = new THREE.BoxGeometry(...size, 2, 1, 2), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal, rnd = this.rnd, knock = o.knock ?? 0, seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      if (Math.abs(n.getY(i)) > .5) uv.setXY(i, x, z); else if (Math.abs(n.getX(i)) > .5) uv.setXY(i, z, y); else uv.setXY(i, x, y);
      if (knock) { if (!seen.has(k)) seen.set(k, [0, 1, 2].map(() => (rnd() - .5) * knock)); const d = seen.get(k); p.setXYZ(i, x + d[0], y + d[1], z + d[2]); }
    }
    if (knock) g.computeVertexNormals();
    return this.add(key, g, { ...o, at: [(o.at?.[0] ?? 0), (o.at?.[1] ?? 0) + size[1] / 2, (o.at?.[2] ?? 0)] });
  }
  /** A faceted shard standing on its foot. */
  shard(key, r, len, o = {}) {
    const sides = 6, g = new THREE.CylinderGeometry(r * .82, r, len * .72, sides, 1, true).toNonIndexed(), tip = new THREE.ConeGeometry(r * .82, len * .28, sides, 1, true).toNonIndexed();
    g.translate(0, len * .36, 0); tip.translate(0, len * .86, 0);
    const both = mergeGeometries([g, tip], false); g.dispose(); tip.dispose(); both.computeVertexNormals();
    return this.add(key, both, { ...o, shade: (x, y) => .6 + .55 * y / len });
  }
}
function flat(P) {
  const g = new THREE.BufferGeometry(), U = []; for (let i = 0; i < P.length; i += 3) U.push(P[i] + P[i + 2], P[i + 1]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}

/** What stands out in the weather and shows it. Rock has its own; fruit, crystals and leaves are renewed every year. */
const WORN = new Set(['bark', 'wood', 'cloth', 'ashlar', 'metal', 'timber', 'glaze', 'ore']);
/** One material per finish, shared by every object of the open world. `time` drives the leaves, reduced motion stills them. */
export function openWorldMaterials({ low = false, bare = false, time = { value: 0 }, wind = { value: 1 } } = {}) {
  const made = new Map(), size = low ? 256 : 512, canPaint = typeof document !== 'undefined';
  const surfaced = (family, variant, o) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o });
    if (!canPaint) return m;
    const s = surfaceMaps(family, variant, size), scaled = (t) => { const c = t.clone(); c.repeat.set(1 / s.tile, 1 / s.tile); c.needsUpdate = true; return c; };
    m.map = scaled(s.map); m.normalMap = scaled(s.normalMap); m.roughnessMap = scaled(s.roughnessMap); m.normalScale.setScalar(s.normalScale ?? 1);
    return m;
  };
  const make = {
    bark: () => surfaced('bark', '', { side: THREE.DoubleSide }), wood: () => surfaced('wood', ''), cloth: () => surfaced('cloth', '', { side: THREE.DoubleSide }),
    ashlar: () => surfaced('ashlar', 'basalt'), metal: () => surfaced('metal', '', { metalness: .8 }),
    ore: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .82, flatShading: true }),
    crystal: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .05, flatShading: true, emissive: '#ffffff', emissiveIntensity: .1 }),
    glow: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }),
    contact: () => {
      const N = 64, data = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const d = Math.hypot(i % N - 31.5, Math.floor(i / N) - 31.5) / 31.5, a = Math.max(0, 1 - d); data.set([255, 255, 255, 255 * a * a * (3 - 2 * a)], i * 4); }
      const map = new THREE.DataTexture(data, N, N); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
      return new THREE.MeshBasicMaterial({ color: '#05070a', map, transparent: true, opacity: low ? .75 : .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    },
    // Grain without board joints, for posts and slats too slender for the plank sheet: v runs along the piece.
    timber: () => {
      const N = 128, data = new Uint8Array(N * N * 4), rnd = seeded(77), line = Array.from({ length: N }, () => rnd()), at = (i) => line[((i % N) + N) % N];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = x + 3 * Math.sin(y / N * TAU) + 1.5 * Math.sin(y / N * TAU * 3 + 1), i = Math.floor(w), f = w - i, g = at(i) * (1 - f) + at(i + 1) * f, l = 168 + 74 * g + 13 * Math.sin((w * 8 / N) * TAU); data.set([l, l, l, 255], (y * N + x) * 4); }
      const map = new THREE.DataTexture(data, N, N); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, .8); map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, map });
    },
    glaze: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), // fired clay, lacquer, fruit
    soil: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    leaf: () => translucent(sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 }), time, wind)),
    rock: () => boulderMaterial(low, 'none'), rockMoss: () => boulderMaterial(low, 'moss'), rockSnow: () => boulderMaterial(low, 'snow'),
  };
  return {
    get(key) { if (!made.has(key)) { const m = !bare && WORN.has(key) ? weathered(make[key]()) : make[key](); m.name = `openworld-${key}`; made.set(key, m); } return made.get(key); },
    dispose() { for (const m of made.values()) { for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose(); m.dispose(); } made.clear(); },
  };
}
function sway(material, time, wind) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.owTime = time; shader.uniforms.owWind = wind;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float owTime, owWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = owTime * 1.7 - dot(instanceMatrix[3].xz, vec2(.23, .12)); transformed.xz += vec2(sin(ph), cos(ph * .8 + position.x)) * .045 * owWind * max(0., position.y) * max(0., position.y); }
      #endif`);
    // A leaf is lit from above whichever side the eye is on.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  material.customProgramCacheKey = () => 'openworld-leaf';
  return material;
}

/** Instanced drawing of models that come and go. A model is [{key, geometry}]; an entry is one placed copy of it. */
export class InstancePool {
  constructor(parent, materials, { shadows = true } = {}) { this.parent = parent; this.materials = materials; this.shadows = shadows; this.models = new Map(); this.entries = new Map(); }
  define(name, build) { let m = this.models.get(name); if (!m) { m = { parts: build().map((p) => ({ ...p, mesh: null, cap: 0 })), ids: new Set(), dirty: false }; this.models.set(name, m); } return m; }
  /** tint: {materialKey: THREE.Color}. Placing an id again moves it, or changes its model. */
  place(id, name, build, matrix, tint = null) {
    const was = this.entries.get(id); if (was && was.name !== name) this.remove(id);
    const model = this.define(name, build); model.ids.add(id); model.dirty = true; this.entries.set(id, { name, matrix, tint });
  }
  remove(id) { const e = this.entries.get(id); if (!e) return; const m = this.models.get(e.name); m.ids.delete(id); m.dirty = true; this.entries.delete(id); }
  flush() {
    for (const [name, model] of this.models) {
      if (!model.dirty) continue;
      model.dirty = false;
      const ids = [...model.ids];
      for (const part of model.parts) {
        if (!ids.length) { if (part.mesh) part.mesh.visible = false; continue; }
        if (part.cap < ids.length) {
          part.mesh?.removeFromParent(); part.mesh?.dispose();
          part.cap = Math.max(4, ids.length * 2);
          const mesh = part.mesh = new THREE.InstancedMesh(part.geometry, this.materials.get(part.key), part.cap);
          mesh.name = `OpenWorld:${name}:${part.key}`; const flat = part.key === 'glow' || part.key === 'contact'; mesh.castShadow = this.shadows && !flat; mesh.receiveShadow = !flat; if (part.key === 'contact') mesh.renderOrder = 1;
          mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.parent.add(mesh);
        }
        const mesh = part.mesh; mesh.visible = true; mesh.count = ids.length;
        ids.forEach((id, i) => { const e = this.entries.get(id); mesh.setMatrixAt(i, e.matrix); mesh.setColorAt(i, e.tint?.[part.key] ?? WHITE); });
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.computeBoundingSphere(); mesh.computeBoundingBox?.();
      }
    }
  }
  get stats() { let draws = 0, triangles = 0; for (const m of this.models.values()) for (const p of m.parts) if (p.mesh?.visible) { draws++; triangles += p.geometry.attributes.position.count / 3 * p.mesh.count; } return { draws, triangles, instances: this.entries.size }; }
  dispose() { for (const m of this.models.values()) for (const p of m.parts) { p.mesh?.removeFromParent(); p.mesh?.dispose(); p.geometry.dispose(); } this.models.clear(); this.entries.clear(); }
}
const WHITE = new THREE.Color(1, 1, 1);
