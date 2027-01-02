// What people carry. Each prop is one small merged mesh in vertex colours, and says where the hands go; the arms are then
// solved onto it (person.js), so a crate is held by its sides on a tall body and a short one alike.
// Chest space: x to the person's left, y up from the breastbone, z forward, in metres on a 1.8 m body.
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Euler, Quaternion, SphereGeometry, SplineCurve, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { weathered } from '../weathering.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const wood = 0x7a5230, dark = 0x46301f, brass = 0xc0924a, linen = 0xc9b48a, crust = 0xc27f3b, paper = 0xd8c79e, lamp = [4.2, 2.5, .95];
const put = (g, colour, [x, y, z] = [0, 0, 0], [a, b, c] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1]) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(a, b, c)), new Vector3(sx, sy, sz)));
  const c3 = Array.isArray(colour) ? colour : new Color(colour).toArray(), data = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < data.length; i++) data[i] = c3[i % 3];
  g.setAttribute('color', new Float32BufferAttribute(data, 3)); return g;
};
const box = (w, h, d, r = .004) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), rod = (r, h, r2 = r, n = 14) => new CylinderGeometry(r2, r, h, n), ball = (r) => new SphereGeometry(r, 22, 16);
/** Turned or thrown: [radius, height] from the foot up. */
const turned = (rows, n = 28, smooth = 0) => { let line = rows.map(([r, h]) => new Vector2(Math.max(r, .0004), h)); if (smooth) line = new SplineCurve(line).getPoints(rows.length * smooth).map((v) => new Vector2(Math.max(v.x, .0004), v.y)); return new LatheGeometry(line, n); };
/** A bent rod through these points. */
const bent = (points, r, n = 10) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), points.length * 6, r, n, false);
const fruit = (r, tint, at, i) => [put(turned([[0, -.86], [.3, -.92], [.74, -.62], [1, -.05], [.9, .46], [.5, .8], [.16, .82], [0, .66]].map(([a, h]) => [a * r, h * r]), 22), tint, at, [.3 * Math.sin(i * 2.1), i, .3 * Math.cos(i * 3.3)]), put(rod(r * .05, r * .4, r * .03, 6), dark, [at[0], at[1] + r * .86, at[2]], [.3, 0, .2])];

const crate = () => { const parts = [put(box(.4, .016, .28), wood, [0, -.13, 0])];
  for (const z of [-.148, .148]) for (const y of [-.1, 0, .1]) parts.push(put(box(.45, .082, .014), [wood, 0x86603c, 0x6f4a2b][Math.round(y * 10) + 1], [0, y, z], [0, 0, .008 * Math.sin(y * 90 + z * 40)]));
  for (const x of [-.215, .215]) for (const y of [-.1, 0, .1]) parts.push(put(box(.014, .082, .28), [0x86603c, wood, 0x6f4a2b][Math.round(y * 10) + 1], [x, y, 0]));
  for (const x of [-.19, .19]) for (const z of [-.13, .13]) { parts.push(put(box(.034, .3, .024), dark, [x, 0, z])); for (const y of [-.1, 0, .1]) parts.push(put(ball(.0055), 0x3a3634, [x, y, z + Math.sign(z) * .026])); }
  [[-.13, .1, .05, 0x9c3d2e], [-.02, .11, -.06, 0xa8472f], [.1, .1, .06, 0x8f9a45], [.13, .11, -.05, 0xb8862f], [-.12, .1, -.07, 0x8a3428], [.01, .15, .03, 0xb0562f], [0, .08, .09, 0x9a8b3c]].forEach(([x, y, z, tint], i) => parts.push(...fruit(.06, tint, [x, y, z], i))); return parts; };
const lute = () => { const parts = [put(turned([[0, -.21], [.09, -.2], [.155, -.14], [.17, -.04], [.145, .07], [.085, .17], [.034, .235], [.026, .25]], 48, 5), wood, [0, 0, .05], [0, 0, 0], [1, 1, .72])]; const p = parts[0].attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > .055) p.setZ(i, .055); parts[0].computeVertexNormals();
  for (let i = -3; i <= 3; i++) { const a = i * .42; parts.push(put(bent([[Math.sin(a) * .03, .22, .045 - Math.cos(a) * .02], [Math.sin(a) * .155, .03, .05 - Math.cos(a) * .112], [Math.sin(a) * .165, -.06, .05 - Math.cos(a) * .12], [Math.sin(a) * .07, -.2, .045 - Math.cos(a) * .05]], .0022, 6), dark)); }
  parts.push(put(turned([[.046, 0], [.05, .002], [.05, .005], [.042, .005]], 32), dark, [0, .05, .054], [Math.PI / 2, 0, 0]), put(turned([[0, 0], [.04, .001]], 32), 0x1d1512, [0, .05, .0555], [Math.PI / 2, 0, 0]), put(box(.13, .014, .012), dark, [0, -.11, .062]), put(box(.044, .42, .02, .009), dark, [0, .4, .05]), put(box(.05, .13, .02, .006), wood, [0, .65, .02], [-.62, 0, 0]));
  for (let i = 0; i < 7; i++) parts.push(put(box(.046, .003, .003, .001), brass, [0, .27 + i * .045, .061])); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) parts.push(put(rod(.004, .05, .007, 8), dark, [s * .042, .615 + i * .032, .035 - i * .022], [0, 0, s * Math.PI / 2]));
  for (const x of [-.015, -.005, .005, .015]) parts.push(put(rod(.0011, .7, .0011, 5), linen, [x, .24, .0685])); return parts; };
const book = () => { const parts = []; for (const s of [-1, 1]) { parts.push(put(box(.172, .007, .236, .003), 0x5b2430, [s * .086, 0, 0], [0, 0, s * .18]));
    const leaves = new BoxGeometry(.158, .024, .216, 10, 1, 1), p = leaves.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) * s + .079) / .158; p.setY(i, p.getY(i) * (1 - .35 * t) + .014 * Math.sin(t * Math.PI * .9)); } leaves.computeVertexNormals(); parts.push(put(leaves, paper, [s * .081, .018, 0], [0, 0, s * .15]));
    for (let i = 0; i < 9; i++) parts.push(put(box(.1 - .02 * (i % 3 === 2), .0008, .003, .0003), 0x5c4a3a, [s * .08, .0465, -.075 + i * .018], [0, 0, s * .1])); for (const z of [-.112, .112]) parts.push(put(box(.026, .01, .02, .004), brass, [s * .164, 0.029, z], [0, 0, s * .18])); }
  parts.push(put(rod(.013, .236, .013, 14), 0x4a1c26, [0, -.004, 0], [Math.PI / 2, 0, 0]), put(box(.008, .001, .29, .0004), 0x9c3d2e, [.012, .034, .03])); return parts; };
const quill = () => { const pos = [], n = 14; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const w = (t) => .017 * Math.sin(Math.PI * Math.min(1, .1 + t * .92)) ** .6, y = (t) => .03 + t * .2, c = (t) => .03 * t * t, a = i / n, b = (i + 1) / n; const A = [c(a), y(a), 0], B = [c(b), y(b), 0], C = [c(b) + s * w(b), y(b) + .012, .004], D = [c(a) + s * w(a), y(a) + .012, .004]; for (const t of [[A, B, C], [A, C, D], [C, B, A], [D, C, A]]) for (const v of t) pos.push(...v); }
  const vane = new BufferGeometry(); vane.setAttribute('position', new Float32BufferAttribute(pos, 3)); vane.computeVertexNormals(); vane.setAttribute('uv', new Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return [put(vane, linen), put(bent([[0, -.02, 0], [0, .05, 0], [.012, .14, 0], [.03, .23, 0]], .0022, 6), 0xd8cdb4), put(rod(.0006, .02, .0022, 6), dark, [0, -.03, 0])]; };
const tray = () => { const parts = [put(box(.46, .014, .28), wood)]; for (const z of [-.14, .14]) parts.push(put(box(.48, .034, .014), dark, [0, .012, z])); for (const x of [-.233, .233]) { parts.push(put(box(.014, .034, .28), dark, [x, .012, 0]), put(bent([[x, .02, -.06], [x * 1.08, .045, -.04], [x * 1.08, .045, .04], [x, .02, .06]], .007, 8), dark)); }
  // Loaves: raised, slashed across the top and browned where they swell.
  [[-.14, -.05], [0, .04], [.14, -.04], [-.07, .07], [.1, .08], [-.17, .07], [.02, -.08]].forEach(([x, z], i) => { const g = new SphereGeometry(.058, 30, 20), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / .058, y = p.getY(k); let cut = 0; for (const c of [-.45, 0, .45]) cut = Math.max(cut, Math.exp(-(((u - c + p.getZ(k) * 5) / .08) ** 2))); p.setY(k, Math.max(y, -.03) - (y > 0 ? cut * .011 : 0)); } g.computeVertexNormals(); parts.push(put(g, i % 3 ? crust : 0xd49a55, [x, .034, z], [0, i * 1.1, 0], [1.35, .78, .88])); }); return parts; };
const staff = () => { const parts = [put(bent([[.004, -.875, 0], [-.006, -.4, .004], [.006, .1, -.004], [0, .5, .003], [0, .84, 0], [-.03, .95, 0], [-.012, 1.03, 0], [.05, 1.045, 0], [.09, .99, 0], [.078, .935, 0]], .0155, 12), wood), put(turned([[.0175, 0], [.02, .008], [.02, .06], [.012, .075]], 18), 0x57504a, [0, -.89, 0])];
  for (const y of [.2, .235, .27]) parts.push(put(turned([[.0165, 0], [.0195, .006], [.0195, .022], [.0165, .028]], 18), 0x6b3a2a, [0, y, 0])); const L = [.082, .8, 0]; parts.push(put(bent([[.08, .935, 0], [.083, .91, 0], [.082, .895, 0]], .0025, 6), brass), put(turned([[.001, .098], [.012, .09], [.044, .066], [.048, .058], [.036, .058]], 8), brass, L), put(turned([[.03, -.052], [.044, -.05], [.046, -.04], [.034, -.036]], 8), brass, L), put(turned([[.001, -.034], [.02, -.02], [.026, .01], [.014, .038], [.001, .055]], 16), lamp, L));
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; parts.push(put(rod(.0028, .1, .0028, 6), brass, [L[0] + Math.cos(a) * .038, L[1] + .01, L[2] + Math.sin(a) * .038])); } return parts; };
const broom = () => { const parts = [put(bent([[0, .72, 0], [.004, .3, .003], [-.003, -.1, 0], [0, -.52, 0]], .0135, 12), wood), put(turned([[.03, 0], [.045, .02], [.036, .07], [.02, .1]], 20), 0xa07c3a, [0, -.56, 0], [0, 0, 0], [1.3, 1, .8])]; for (const y of [-.535, -.51, -.485]) parts.push(put(new TorusGeometry(.036, .005, 8, 24), 0x8a3a34, [0, y, 0], [Math.PI / 2, 0, 0], [1.25, .8, 1]));
  for (let i = 0; i < 74; i++) { const a = i * 2.39996, r = Math.sqrt(i / 74), x = Math.cos(a) * r, z = Math.sin(a) * r, l = .3 + .05 * Math.sin(i * 7.3); parts.push(put(bent([[x * .036, -.52, z * .024], [x * .06, -.62, z * .034], [x * .125 + .01 * Math.sin(i * 5), -.53 - l, z * .06]], .0028, 4), [0xa8843f, 0xb8954c, 0x94723a][i % 3])); } return parts; };
const parcel = () => { const parts = [put(box(.26, .2, .16, .022), linen)]; for (const [w, h, d, x] of [[.264, .012, .164, 0], [.012, .204, .164, -.05], [.012, .204, .164, .06]]) parts.push(put(box(w, h, d, .005), 0x8f3a2c, [x, 0, 0])); for (const s of [-1, 1]) parts.push(put(bent([[.06, .102, 0], [.06 + s * .03, .125, .012], [.06 + s * .055, .118, .004], [.06 + s * .03, .106, -.008], [.06, .102, 0]], .004, 8), 0x8f3a2c)); parts.push(put(turned([[0, .006], [.014, .006], [.019, .003], [.02, 0]], 22), 0x6e1f24, [-.05, 0, .083], [Math.PI / 2, 0, 0])); return parts; };
/** A courier's back: the road staff slung one way, a capped document case the other, and the strap that holds them. */
const slung = () => { const parts = staff().map((g) => g.applyMatrix4(new Matrix4().compose(new Vector3(.02, -.1, -.235), new Quaternion().setFromEuler(new Euler(0, 0, -.62)), new Vector3(.86, .86, .86))));
  const at = [0, -.02, -.19], lean = [0, 0, .72], along = (d) => [at[0] - Math.sin(.72) * d, at[1] + Math.cos(.72) * d, at[2]];
  parts.push(put(turned([[.001, -.27], [.046, -.27], [.05, -.262], [.05, .262], [.046, .27], [.001, .27]], 26), 0x6a4128, at, lean));
  for (const [d, h, r, c] of [[-.25, .05, .054, 0x46301f], [.25, .06, .055, 0x46301f], [.215, .008, .057, brass], [-.222, .008, .056, brass], [-.1, .022, .0535, 0x3a281b], [.1, .022, .0535, 0x3a281b]]) parts.push(put(turned([[r - .004, -h / 2], [r, -h / 2 + .002], [r, h / 2 - .002], [r - .004, h / 2]], 26), c, along(d), lean));
  parts.push(put(new SphereGeometry(.054, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x46301f, along(.278), lean, [1, .45, 1]));
  parts.push(put(new TubeGeometry(new CatmullRomCurve3([[-.1, .1, -.17], [-.155, .185, -.06], [-.145, .17, .06], [-.06, .04, .165], [.06, -.12, .185], [.165, -.24, .09], [.18, -.27, -.05], [.1, -.14, -.17]].map((v) => new Vector3(...v)), true), 72, .014, 8, true), 0x46301f));
  return parts; };

/** at/turn: rest pose in chest space. R/L: grips in chest space. ground: the prop stands on the floor. */
export const PROPS = {
  porter: { make: crate, at: [0, -.16, .36], R: [-.23, -.2, .34], L: [.23, -.2, .34], sway: .012 },
  minstrel: { make: lute, at: [-.1, -.2, .23], turn: [.05, .1, -1.12], R: [-.1, -.2, .33], L: [.36, .02, .3], play: true },
  scribe: { make: book, at: [.07, -.1, .37], turn: [.6, 0, 0], L: [.09, -.17, .37], R: [-.02, -.02, .4], write: quill },
  baker: { make: tray, at: [0, -.17, .37], R: [-.24, -.2, .33], L: [.24, -.2, .33], sway: .008 },
  pilgrim: { make: staff, at: [-.33, -.12, .24], R: [-.33, -.06, .24], ground: .88 },
  sweeper: { make: broom, at: [-.02, -.28, .4], turn: [-.42, 0, .2], R: [-.12, .04, .24], L: [.05, -.22, .33], sweep: true },
  courier: { make: parcel, at: [.27, -.2, .13], turn: [0, -.3, 0], L: [.25, -.3, .2] },
};

/** What the two of the road with no desk carry on their backs, by role: worn on the breastbone's bone, hands free. */
export const PACKS = { wayfarer: slung };

const cache = new Map(); let material;
export function propGeometry(make) { if (!cache.has(make)) cache.set(make, mergeGeometries(make(), false)); return cache.get(make); }
/** Vertex colour alone looks like plastic: long grain, stains and worn high spots come from the object's own space. */
export function propMaterial(own = false) {
  if (material && !own) return material;
  const made = new MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .04 });
  made.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vProp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvProp = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vProp;
      float pHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float pNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(pHash(i), pHash(i + vec3(1,0,0)), f.x), mix(pHash(i + vec3(0,1,0)), pHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(pHash(i + vec3(0,0,1)), pHash(i + vec3(1,0,1)), f.x), mix(pHash(i + vec3(0,1,1)), pHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float lit = step(1.2, diffuseColor.r); float grain = pNoise(vProp * vec3(22., 150., 110.)), stain = pNoise(vProp * 13.);
        diffuseColor.rgb *= mix(.62 + .34 * grain + .3 * stain, 1., lit); }`);
  };
  made.customProgramCacheKey = () => 'town-prop-1';
  const worn = weathered(made, { held: true, amount: .7 });
  if (!own) material = worn;
  return worn;
}

/** Sling a role's pack on a body in its rest pose. It joins the body's meshes, so it fades and is disposed with them. */
export function carryPack(body, role) {
  const make = PACKS[role], spine = body.sockets.spine2 ?? body.sockets.spine1; if (!make || !spine) return null;
  const mesh = new Mesh(propGeometry(make), propMaterial(true)), k = body.height / 1.8;
  body.root.updateWorldMatrix(true, true);
  mesh.position.copy(body.root.worldToLocal(spine.getWorldPosition(new Vector3()))); mesh.scale.setScalar(k); mesh.receiveShadow = true; mesh.name = 'pack';
  body.root.add(mesh); mesh.updateWorldMatrix(true, false); spine.attach(mesh); body.meshes.push(mesh);
  return mesh;
}
