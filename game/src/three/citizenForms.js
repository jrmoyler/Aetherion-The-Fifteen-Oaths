// The townsfolk's wardrobe: unit-sized solids shared by the whole crowd (see citizensRig.js, which poses them).
// Every form fits the box -.5 .. .5 and is scaled to the wearer; tone baked into vertex colours (folds, hems,
// cheeks, lips) multiplies the instance's dye, so one geometry serves every complexion and coat.
import { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { faceParams, sculpt, sm, g2 } from './character/head.js';

const TAU = Math.PI * 2, bell = (x, w) => Math.exp(-((x / w) ** 2));

/** A surface swept round the y axis. at(phi, v) returns [x, y, z, tone]; phi 0 faces forward (+z). */
function wrap(nu, nv, at, { capTop = false, capBottom = false } = {}) {
  const pos = [], col = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z, t = 1] = at(i / nu * TAU, j / nv); pos.push(x, y, z); if (Array.isArray(t)) col.push(...t); else col.push(t, t, t); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const lid = (j, y, up) => { const c = pos.length / 3, row = j * (nu + 1); pos.push(0, y, 0); col.push(.7, .7, .7); for (let i = 0; i < nu; i++) idx.push(...(up ? [row + i, row + i + 1, c] : [row + i + 1, row + i, c])); };
  if (capBottom) lid(0, pos[1], false); if (capTop) lid(nv, pos[nv * (nu + 1) * 3 + 1], true);
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Close the seam at the back: both edges of the wrap share one normal.
  const n = g.attributes.normal, t = new Vector3(), u = new Vector3();
  for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; t.fromBufferAttribute(n, a).add(u.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, t.x, t.y, t.z); n.setXYZ(b, t.x, t.y, t.z); }
  return g;
}
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

/** Rib cage and shoulders: narrow at the waist, square across the chest, closing over the collarbones to the neck. */
export const torso = () => wrap(16, 9, (phi, v) => {
  const w = .36 + .14 * sm(0, .62, v) - .02 * bell(v - .3, .1), over = sm(.8, 1, v), r = w * (1 - .74 * over ** 1.8), s = Math.sin(phi), c = Math.cos(phi);
  const fold = .010 * Math.sin(phi * 5 + v * 9) * (1 - over) + .012 * Math.max(0, c) * bell(v - .14, .1) * Math.sin(phi * 14);
  const e = .82, depth = .92 + .1 * bell(v - .58, .25) * Math.max(0, c);
  return [spow(s, e) * (r + fold), v - .5 - .07 * over * Math.abs(s), spow(c, e) * (r * depth * (over ? 1 - .1 * over : 1) + fold), .84 + .18 * sm(0, .5, v) + 9 * fold - .22 * bell(Math.abs(s) - 1, .3) * bell(v - .5, .3)];
});

/** Coat skirt: pleats that deepen towards an uneven hem, with a turned edge. */
export const skirt = (pleats = 7) => wrap(pleats * 4, 4, (phi, v) => {
  const down = 1 - v, wave = Math.cos(phi * pleats + .7 * Math.sin(phi * 2)), r = .33 + .15 * down ** 1.15 + .028 * down * wave;
  return [Math.sin(phi) * r, v - .5 + .012 * down * Math.sin(phi * 3), Math.cos(phi) * r, .82 + .16 * v + .2 * down * wave * .8 - .12 * bell(down - 1, .05)];
});

/** A sleeve or trouser leg, thick end up: a soft taper with the creases cloth makes above a joint. */
export const limb = () => wrap(9, 7, (phi, v) => {
  const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - .86) / .14) ** 2)), r = (.34 + .15 * sm(0, .8, v)) * (.35 + .65 * end), crease = .022 * bell(v - .16, .13) * Math.sin(v * 70 + Math.sin(phi) * 1.4);
  return [Math.sin(phi) * (r + crease), v - .5, Math.cos(phi) * (r + crease), .86 + .14 * v + 6 * crease];
}, { capBottom: true });

/** Smooth ball: hats, buns, knots, fists. */
export const ball = (nu = 10, nv = 6) => wrap(nu, nv, (phi, v) => { const a = (v - .5) * Math.PI, r = .5 * Math.cos(a); return [Math.sin(phi) * r, .5 * Math.sin(a), Math.cos(phi) * r, .9 + .12 * v]; });

/** Straight-sided round: belts, brims, bindings. */
export const hoop = () => wrap(14, 3, (phi, v) => { const r = .5 * (v === 0 || v === 1 ? .93 : 1), y = [-.5, -.36, .36, .5][Math.round(v * 3)]; return [Math.sin(phi) * r, y, Math.cos(phi) * r]; }, { capTop: true, capBottom: true });

/** Shoe with a sole, a heel and a rounded toe, pointing forward. */
export const shoe = () => wrap(10, 5, (phi, v) => {
  const c = Math.cos(phi), s = Math.sin(phi), top = sm(.35, 1, v), front = Math.max(0, c), z = c > 0 ? .5 * (1 - .62 * top) : .36 - .02 * top;
  return [s * (.46 - .13 * top) * (1 - .14 * front), v - .5 - .3 * top * front * 0, c * z - .02, v < .2 ? .45 : .82 + .2 * v];
}, { capTop: true });

/** Mitten of a hand: palm, curled fingers as one mass with grooves between them, and the thumb's swelling. Wrist up. */
export const hand = () => wrap(9, 8, (phi, v) => {
  const down = 1 - v, s = Math.sin(phi), c = Math.cos(phi), open = Math.sin(Math.PI * Math.min(.93, .22 + down * .71)) ** .5, finger = sm(.5, .62, down) * (1 - sm(.92, 1, down));
  const w = (.27 + .2 * bell(down - .45, .3)) * open, groove = finger * .05 * Math.abs(Math.sin(c * 6.2)) ** 6, thumb = .16 * bell(down - .4, .16) * Math.max(0, c) ** 3;
  return [s * (w * .62 - groove), v - .5, c * (w + thumb) + .2 * sm(.5, 1, down) * .5, 1 - 3 * groove - .1 * finger];
}, { capTop: true });

const FACE = { m: { sheet: true, sex: 'm', age: .45, face: { jaw: .84, cheek: 1.1, nose: 1.1, brow: 1.15 } }, f: { sheet: true, sex: 'f', age: .3, face: { jaw: .7, cheek: 1.15, lip: 1.25 } } };
/** The heroes' own head sculpture at crowd density: sockets, nose, lips, jaw. Eyes are laid in by the rig. */
export function head(sex = 'm', nu = 30, nv = 24) {
  const P = faceParams(FACE[sex]), d = new Vector3();
  // Meridians crowd towards the face, where the features are.
  const turn = (phi) => phi - .52 * Math.sin(phi);
  return wrap(nu, nv, (phi, v) => {
    const a = (v - .5) * Math.PI, th = turn(phi), y = Math.sin(a); d.set(Math.sin(th) * Math.cos(a), y, Math.cos(th) * Math.cos(a));
    const p = sculpt(d, P), ax = Math.abs(p.x), front = sm(.02, .2, p.z);
    const socket = front * bell(Math.hypot((ax - .15) / 1.5, p.y + .005), .05), lip = front * g2(p.x / .085, (p.y + .3) / .034), brow = front * g2((ax - .16) / .085, (p.y - .072) / .015);
    const blush = front * g2((ax - .2) / .1, (p.y + .13) / .09), under = sm(-.34, -.5, p.y), seam = front * g2(p.x / .085, (p.y + .3) / .008);
    const k = (1 - .42 * socket) * (1 - .6 * brow) * (1 - .4 * under) * (1 - .45 * seam);
    return [p.x, p.y, p.z, [k * (1 + .05 * blush), k * (1 - .16 * blush - .32 * lip), k * (1 - .14 * blush - .3 * lip)]];
  });
}
/** Hair combed over the same skull: `length` below the ears, a hairline that leaves the face, strands in relief. */
export function hairCap(sex = 'm', length = 0, nu = 24, nv = 8) {
  const P = faceParams(FACE[sex]), d = new Vector3();
  return wrap(nu, nv, (phi, v) => {
    const c = Math.cos(phi), low = c > .5 ? .27 + .03 * Math.cos(phi * 5) : c > -.3 ? .285 - .33 * sm(.5, .1, c) : -.045 - .28 * sm(-.3, -.65, c), y = low + (.499 - low) * v, r = Math.sqrt(Math.max(0, 1 - (y * 2) ** 2));
    d.set(Math.sin(phi) * r, y * 2, c * r); const p = sculpt(d, P, { noFace: true }), strand = Math.sin(phi * 17 + Math.sin(phi * 5) * 2), off = 1.07 + .05 * sm(0, .25, v) + .008 * strand;
    const fall = length * sm(.35, 0, v) * sm(.35, -.1, c);
    return [p.x * off * (1 + .25 * fall), p.y * 1.03 - fall, p.z * off - .02 * fall, .82 + .2 * strand * (1 - v * .6) + .14 * v];
  });
}

/** Dyed cloth, skin and hide for instanced solids: vertex tone times dye, with a weave that keeps its size on any limb. */
export function crowdMaterial(kind = 'cloth') {
  const m = new MeshStandardMaterial({ roughness: { cloth: .93, skin: .62, hide: .7, metal: .38, hair: .66 }[kind], metalness: kind === 'metal' ? .85 : 0, vertexColors: true, side: kind === 'cloth' ? 2 : 0 });
  const grain = { cloth: 1, hide: .6, skin: .18, hair: .3, metal: .3 }[kind].toFixed(2);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n  vRest = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + fract(instanceColor * 7.3);\n#else\n  vRest = position;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest;
      float crHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float crNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(crHash(i), crHash(i + vec3(1, 0, 0)), f.x), mix(crHash(i + vec3(0, 1, 0)), crHash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(crHash(i + vec3(0, 0, 1)), crHash(i + vec3(1, 0, 1)), f.x), mix(crHash(i + vec3(0, 1, 1)), crHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float px = length(fwidth(vRest)), wear = crNoise(vRest * 9.) * .6 + crNoise(vRest * 27.) * .4;
        float weave = sin((vRest.x + vRest.z) * 900.) * sin(vRest.y * 900.) * smoothstep(.0035, .0012, px);
        diffuseColor.rgb *= 1. + ${grain} * ((wear - .5) * .5 + weave * .14);
        roughnessFactorOffset = (wear - .5) * .12; }`)
      .replace('void main() {', 'float roughnessFactorOffset = 0.;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor + roughnessFactorOffset, .05, 1.);');
  };
  m.customProgramCacheKey = () => `crowd-${kind}-1`;
  return m;
}
