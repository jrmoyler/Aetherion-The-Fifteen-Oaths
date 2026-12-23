// Folds and wrinkles in cloth.
//
// Costume cloth is built smooth. Real cloth is not: it rucks into rings where a joint bends it (elbow, knee,
// armpit, the top of a boot), it is drawn into pleats where a belt cinches it, and it falls in long soft folds
// toward a hem. After a costume is built, every vertex of woven cloth or soft leather is given
//
//   fd = (metres along its limb or up the trunk, direction around that axis as cos / sin, how loose it is)
//   ff = (how strongly it rucks into rings, how strongly it falls into pleats)
//
// and the fragment program turns those into relief (through the same bump path as the weave) and a little
// shading in the valleys. Skin, hair, metal, ceramic, glass and the other hard kinds get zeros and are untouched.
import { BufferAttribute, Vector3 } from 'three';
import { clamp, smooth } from './kernel.js';
import { foldHeights, foldTexture, foldTiles, GRADIENT, PERIOD, sampleFold } from './fold-chart.js';

const bump = (x, x0, w) => Math.exp(-(((x - x0) / w) ** 2));
const SOFT = new Map([[0, 1], [2, .42]]);   // shader kind -> how readily it folds: woven cloth, leather

/**
 * Depth of a fold in metres: x = long folds, y = rucks. `loose` is 0 for cloth on the skin, 1 for 4 cm of room.
 * Written twice, here and in FOLD_FRAGMENT: the displaced outline and the lit surface must agree.
 */
const DEPTH = { long: [.0085, .015], ruck: [.009, .007], hang: .026 };
/** Times the chart repeats around: a limb once, the trunk twice, a skirt three times. */
const REPEAT = { limb: 1, trunk: 2, hang: 3 };
export function foldHeight(tiles, u, along, loose, ring, pleat, hang) {
  const room = clamp(loose, 0, 1), k = 1 - .65 * clamp(ring, 0, 1);
  return sampleFold(tiles.long, u, along) * pleat * k * (hang ? DEPTH.hang : DEPTH.long[0] + DEPTH.long[1] * room)
    + sampleFold(tiles.ruck, u, along) * ring * (DEPTH.ruck[0] + DEPTH.ruck[1] * room);
}

const DRAPES = /^(capelet|(\w[.:])?(cape|cloak|mantle|shawl|poncho|scapular)\w*)$/i;

export function foldAttributes(bag, form) {
  const { J, arm, leg, trunk } = form, n = bag.count, P = bag.position, fd = new Float32Array(n * 4), ff = new Float32Array(n * 2), Y = trunk.Y;
  const drape = { out: new Float32Array(n * 3), rho: new Float32Array(n), k: new Float32Array(n), ring: new Float32Array(n), pleat: new Float32Array(n) };
  const bone = (name) => bag.index[name], group = new Map();
  for (const side of ['L', 'R']) { for (const b of ['upperarm', 'forearm', 'hand']) group.set(bone(`${b}.${side}`), 'arm'); for (const b of ['thigh', 'shin']) group.set(bone(`${b}.${side}`), 'leg'); for (const b of ['foot', 'toe']) group.set(bone(`${b}.${side}`), 'foot'); group.set(bone(`shoulder.${side}`), 'trunk'); }
  for (const b of ['hips', 'spine', 'spine1', 'spine2']) group.set(bone(b), 'trunk');
  const lefts = new Set([bone('thigh.L'), bone('shin.L')]);
  const p = new Vector3(), c = new Vector3(), d = new Vector3();
  const onChain = (chain) => {
    // Nearest point on the two-bone chain: metres along it, and the direction around it in the chain's frame.
    let best = Infinity, t = 0;
    for (let s = 0; s < 2; s++) { const a = chain.points[s], b = chain.points[s + 1], ab = d.subVectors(b, a), h = clamp(c.subVectors(p, a).dot(ab) / ab.lengthSq(), s ? 0 : -.3, s ? 1.15 : 1), dist = c.copy(a).addScaledVector(ab, h).distanceTo(p); if (dist < best) { best = dist; t = s + h; } }
    const { X, Z, along } = chain.frame(clamp(t, 0, 2)), centre = chain.centre(clamp(t, -.2, 2.2)), r = d.subVectors(p, centre), x = r.dot(X), z = r.dot(Z), len = Math.hypot(x, z) || 1;
    return { t, m: chain.metres(t), cos: z / len, sin: x / len, len, along, out: Z.clone().multiplyScalar(z / len).addScaledVector(X, x / len), loose: clamp((len - chain.radius(clamp(t, -.2, 2.2)) - .004) / .04, 0, 1.5) };
  };
  let folded = 0;
  for (let i = 0; i < n; i++) {
    const cloth = SOFT.get(bag.sm[i * 3 + 2]) ?? 0;
    // Piping, gilt edges and lacing are sewn to their garment: they ride its folds without creasing themselves.
    const sewn = bag.sm[i * 3 + 2] !== 0 && !bag.sewn[i] && (bag.hang[i] > 0 || (bag.pieceCloth.has(bag.owner[i]) && bag.sm[i * 3 + 2] !== 4)), soft = cloth;
    if (!cloth && !sewn) continue;
    const share = { arm: 0, leg: 0, trunk: 0, foot: 0 };
    for (let k = 0; k < 4; k++) { const g = group.get(bag.skinIndex[i * 4 + k]); if (g) share[g] += bag.skinWeight[i * 4 + k]; }
    // Mirrored onto the left side. A leg says which side it is: full trousers cross the midline between the thighs, and
    // judged by place alone the cloth there took the other leg's folds and tore into stripes.
    let sx = P[i * 3] < 0 ? -1 : 1;
    if (share.leg >= .5 && bag.hang[i] <= 0) { let left = 0; for (let k = 0; k < 4; k++) if (lefts.has(bag.skinIndex[i * 4 + k])) left += bag.skinWeight[i * 4 + k]; sx = left >= share.leg / 2 ? 1 : -1; }
    p.set(P[i * 3] * sx, P[i * 3 + 1], P[i * 3 + 2]);
    let along = 0, cos = 1, sin = 0, loose = 0, ring = 0, pleat = 0, frame = null, hold = 1;
    const drapes = DRAPES.test(bag.partOf[bag.owner[i]] ?? '') && bag.hang[i] <= 0;
    if (bag.hang[i] > 0) {
      // Hanging cloth: long folds that deepen toward the hem, a few drag lines under the belt.
      const zc = form.spineZ(Y.hip), len = Math.hypot(p.x, p.z - zc) || 1, fall = smooth(Y.hip, Y.hip * .35, p.y);
      along = p.y; cos = (p.z - zc) / len; sin = p.x / len; loose = 1; pleat = .4 + .6 * fall; ring = 0; frame = { len, along: UP, out: new Vector3(sin, 0, cos) }; hold = smooth(Y.belt, Y.hip - .06, p.y);
    } else if (drapes) {
      // A cape, a cowl or a mantle is one cloth laid over both shoulders, whatever bones carry it.
      const zc = form.spineZ(clamp(p.y, Y.chest, Y.neck)), len = Math.hypot(p.x, p.z - zc) || 1;
      along = p.y; cos = (p.z - zc) / len; sin = p.x / len; loose = 1; frame = { len, along: UP, out: new Vector3(sin * .9, .3, cos * .9).normalize() };
      pleat = .3 + .7 * smooth(Y.shoulder, Y.chest, p.y); hold = .75;
    } else if (share.arm >= .5) {
      const q = frame = onChain(arm), elbow = arm.seg[0].length; hold = smooth(.5, .85, share.arm); along = q.m; cos = q.cos; sin = q.sin; loose = q.loose;
      // Rings at the elbow (deepest inside the bend), at the armpit, and where a sleeve is stopped at the wrist.
      ring = .95 * bump(q.m, elbow, .075) * (.75 + .25 * -q.cos) + .5 * bump(q.m, .03, .07) + .45 * bump(q.t, 1.92, .1) * smooth(.15, .6, loose);
      pleat = .42 + .5 * smooth(.2, 1, loose);
    } else if (share.leg >= .5) {
      const q = frame = onChain(leg), knee = leg.seg[0].length; hold = smooth(.5, .85, share.leg); along = q.m; cos = q.cos; sin = q.sin; loose = q.loose;
      // Rings behind and around the knee, drag lines from the crotch, cloth stacked above the boot or the gather.
      ring = .9 * bump(q.m, knee, .09) * (.7 + .3 * -q.cos) + .5 * bump(q.m, .04, .1) + .5 * bump(q.t, 1.75, .16) * smooth(.1, .6, loose);
      pleat = .45 + .5 * smooth(.25, 1.1, loose);
    } else if (share.trunk + share.arm + share.leg >= .5) {
      const y = p.y, zc = form.spineZ(clamp(y, Y.crotch, Y.neck)), len = Math.hypot(p.x, p.z - zc) || 1;
      along = y; cos = (p.z - zc) / len; sin = p.x / len; frame = { len, along: UP, out: new Vector3(sin, 0, cos) }; hold = smooth(.5, .85, share.trunk) * smooth(Y.shoulder + .01, Y.armpit - .02, y) * smooth(Y.crotch, Y.crotch + .05, y) * (.15 + .85 * smooth(.03, .06, Math.abs(y - Y.belt)));
      loose = clamp((len - trunk.rho(clamp(y, Y.crotch, Y.neck), Math.atan2(p.x, p.z - zc)) - .004) / .04, 0, 1.5);
      // Pleats drawn into the belt from above and below, cross-wise rucks at the waist and under the arm.
      pleat = .8 * bump(y, Y.belt + .02, .075) + .34 + .5 * smooth(.2, 1, loose);
      ring = .55 * bump(y, Y.waist, .05) * (.4 + .6 * Math.abs(sin)) + .5 * bump(y, Y.armpit, .05) * smooth(.5, .95, Math.abs(sin)) + .3 * bump(y, Y.crotch + .03, .05);
    } else continue;
    fd[i * 4] = along; fd[i * 4 + 1] = cos; fd[i * 4 + 2] = sin * sx; fd[i * 4 + 3] = clamp(loose, 0, 1.5) + 2 * (bag.hang[i] > 0 ? REPEAT.hang : frame.along === UP ? REPEAT.trunk : REPEAT.limb);
    ff[i * 2] = clamp(ring, 0, 1.2) * soft * hold; ff[i * 2 + 1] = clamp(pleat, 0, 1.2) * soft * hold; folded++;
    drape.out.set([frame.out.x * sx, frame.out.y, frame.out.z], i * 3);
    drape.rho[i] = frame.len; drape.k[i] = hold * (bag.sm[i * 3 + 2] === 0 || sewn ? 1 : 0); drape.ring[i] = clamp(ring, 0, 1.2); drape.pleat[i] = clamp(pleat, 0, 1.2);
  }
  return { fd, ff, folded, drape };
}

/**
 * Stand the cloth out along its folds, so they break the outline and shadow one another. Every layer of a garment
 * (face, lining, piping) reads the same chart at the same place, so they move together. Normals are left alone:
 * the fragment program lights the folds from the same chart, per pixel.
 */
export function drapeCloth(bag, { fd, drape }, strength = 1) {
  const P = bag.position, tiles = foldTiles(), lift = new Float32Array(bag.count); let moved = 0;
  for (let i = 0; i < bag.count; i++) {
    const k = drape.k[i] * strength; if (k < .01) continue;
    const code = fd[i * 4 + 3], repeat = Math.floor(code / 2), loose = code - repeat * 2, hang = bag.hang[i] > 0;
    const h = foldHeight(tiles, Math.atan2(fd[i * 4 + 2], fd[i * 4 + 1]) / TAU * repeat, fd[i * 4], loose, drape.ring[i], drape.pleat[i], hang) * k;
    // Cloth may stand away from the body freely but only sinks as far as the room there is under it.
    lift[i] = h < 0 && !hang ? Math.max(h, -Math.max(0, loose * .04 - .002)) : h;
  }
  layer(bag, drape.out, lift);
  for (let i = 0; i < bag.count; i++) if (lift[i]) { for (let a = 0; a < 3; a++) P[i * 3 + a] += drape.out[i * 3 + a] * lift[i]; moved++; }
  return moved;
}

/**
 * Keep the layers of an outfit in order: a shirt cannot rise through the vest buckled over it, and a coat cannot sink
 * into the robe under it. Each side of a gap may use a little under half of it.
 */
function layer(bag, out, lift) {
  const P = bag.position, CELL = .03, REACH = .036, cells = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  for (let i = 0; i < bag.count; i++) {
    const id = key(Math.floor(P[i * 3] / CELL), Math.floor(P[i * 3 + 1] / CELL), Math.floor(P[i * 3 + 2] / CELL));
    const cell = cells.get(id); if (cell) cell.push(i); else cells.set(id, [i]);
  }
  for (let i = 0; i < bag.count; i++) {
    if (Math.abs(lift[i]) < .0008) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ox = out[i * 3], oy = out[i * 3 + 1], oz = out[i * 3 + 2], mine = bag.owner[i], up = lift[i] > 0;
    let gap = Infinity; const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) {
      const cell = cells.get(key(cx + a, cy + b, cz + d)); if (!cell) continue;
      for (const j of cell) {
        if (bag.owner[j] === mine) continue;
        const dx = P[j * 3] - x, dy = P[j * 3 + 1] - y, dz = P[j * 3 + 2] - z, s = (dx * ox + dy * oy + dz * oz) * (up ? 1 : -1);
        if (s < .0004 || s > REACH || s >= gap) continue;
        if (dx * dx + dy * dy + dz * dz - s * s < .00075) gap = s;
      }
    }
    if (gap < Infinity) lift[i] = up ? Math.min(lift[i], gap * .42) : Math.max(lift[i], -gap * .42);
  }
}
const UP = new Vector3(0, 1, 0), TAU = Math.PI * 2;

export function setFoldAttributes(geometry, done) {
  geometry.setAttribute('fd', new BufferAttribute(done.fd, 4)); geometry.setAttribute('ff', new BufferAttribute(done.ff, 2));
}

export const FOLD_VERTEX_PARS = /* glsl */`
attribute vec4 fd;
attribute vec2 ff;
varying vec4 vFd;
varying vec2 vFf;
`;
export const FOLD_VERTEX = /* glsl */`vFd = fd; vFf = ff;`;
export const FOLD_FRAGMENT_PARS = /* glsl */`
varying vec4 vFd;
varying vec2 vFf;
uniform sampler2D foldGradient, foldHeightMap;
float fdValley = 0.;
/** Bends the normal by a height whose screen derivatives are already known (metres per pixel). */
vec3 fdBend(vec3 position, vec3 normal, vec2 dH) {
  vec3 sx = dFdx(position), sy = dFdy(position), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  return normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
}
vec2 fdSlope = vec2(0.);
`;

/** Runs after the per-kind detail: finds the slope of the folds in screen space and shades their valleys. */
export const FOLD_FRAGMENT = /* glsl */`
  if (vFf.x + vFf.y > .02) {
    float repeat = floor(vFd.w * .5 + .001), room = clamp(vFd.w - repeat * 2., 0., 1.), ring = vFf.x, hang = step(2.5, repeat);
    float r2 = max(1e-4, dot(vFd.yz, vFd.yz)), turn = repeat / 6.2831853;
    // The angle jumps at the back seam, so its derivative comes from the direction it was made from.
    vec2 uv = vec2(atan(vFd.z, vFd.y) * turn, vFd.x / ${PERIOD.toFixed(3)});
    vec2 dx = vec2((vFd.y * dFdx(vFd.z) - vFd.z * dFdx(vFd.y)) / r2 * turn, dFdx(vFd.x) / ${PERIOD.toFixed(3)});
    vec2 dy = vec2((vFd.y * dFdy(vFd.z) - vFd.z * dFdy(vFd.y)) / r2 * turn, dFdy(vFd.x) / ${PERIOD.toFixed(3)});
    vec4 g = (textureGrad(foldGradient, uv, dx, dy) * 2. - 1.) * ${GRADIENT.toFixed(1)};
    vec2 h = textureGrad(foldHeightMap, uv, dx, dy).rg - .3;
    float longDepth = vFf.y * (1. - .65 * clamp(ring, 0., 1.)) * mix(${DEPTH.long[0]} + ${DEPTH.long[1]} * room, ${DEPTH.hang}, hang);
    float ruckDepth = ring * (${DEPTH.ruck[0]} + ${DEPTH.ruck[1]} * room);
    vec2 slope = g.rg * longDepth + g.ba * ruckDepth;
    fdSlope = vec2(dot(slope, dx), dot(slope, dy));
    float rise = h.x * longDepth + h.y * ruckDepth;
    fdValley = clamp(-rise * 210., 0., 1.);
    // Little light reaches the bottom of a fold; its crest is rubbed a touch paler.
    diffuseColor.rgb *= 1. - fdValley * .3 + clamp(rise * 40., 0., 1.) * .12;
  }
`;
export const FOLD_NORMAL = /* glsl */`if (dot(fdSlope, fdSlope) > 0.) normal = fdBend(-vViewPosition, normal, fdSlope);`;
export const foldUniforms = () => ({ foldGradient: { value: foldTexture() }, foldHeightMap: { value: foldHeights() } });
