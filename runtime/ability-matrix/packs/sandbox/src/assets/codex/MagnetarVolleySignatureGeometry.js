import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three';

/**
 * Magnetar Volley's own solids, authored in code (cast-local; the generated
 * `MagnetarVolleyGeometry.js` is pinned by the rig tests and is not touched).
 *
 *   - the **core**: a dense crusted star — an icosphere carrier pushed out
 *     into plates and pressed into fracture valleys (`aCrack` 1 along the
 *     valleys, where the shader lets the magenta through). Unit radius.
 *   - the **flares**: the paired polar jets in one geometry, two flared
 *     lathes back to back along ±Y from y = ±0.12 to ±1, mouth radius 1
 *     (scaled per instance by length and width). `uv.y` runs 0 at the core
 *     to 1 at the mouth; `uv.x` round.
 *   - the **field**: dipole field lines r = L sin²θ round the Y axis, at
 *     two shells and six azimuths, as thin tubes; `uv.x` runs along each
 *     line (for light flowing along it), `aShell` says which shell. Unit
 *     reach (the outer shell's equator at r = 1).
 *   - the **arc**: a ribbon strip of `ARC_SEGS` segments; `aX` 0..1 along
 *     the flight and `aSide` ±1 across it. The vertex shader bends it onto
 *     each seed's arc.
 */

export const ARC_SEGS = 40;

function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth value noise on the unit sphere, enough to plate the crust. */
function lump(x, y, z, f) {
  let v = 0;
  let a = 0.5;
  for (let o = 0; o < 3; o++) {
    const px = x * f;
    const py = y * f;
    const pz = z * f;
    v += a * (Math.sin(px * 1.7 + py * 2.3) * Math.cos(py * 1.1 - pz * 2.9) * Math.sin(pz * 1.9 + px * 0.7));
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}

export function createMagnetarCoreGeometry() {
  const base = new IcosahedronGeometry(1, 4);
  const pos = base.getAttribute('position');
  const crack = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    const nx = x / l;
    const ny = y / l;
    const nz = z / l;
    const n = lump(nx, ny, nz, 2.4);
    // Fracture valleys where the plate noise crosses zero.
    const valley = Math.max(0, 1 - Math.abs(n) / 0.09);
    const plate = 0.03 * Math.sign(n) * Math.min(1, Math.abs(n) * 6) + 0.012 * (hash(Math.round(nx * 4), Math.round(ny * 4), Math.round(nz * 4)) - 0.5);
    const r = 1 + plate - 0.06 * valley;
    pos.setXYZ(i, nx * r, ny * r, nz * r);
    crack[i] = valley;
  }
  base.setAttribute('aCrack', new Float32BufferAttribute(crack, 1));
  base.computeVertexNormals();
  base.computeBoundingSphere();
  return base;
}

export function createMagnetarJetGeometry() {
  const rings = 18;
  const sides = 16;
  const pos = [];
  const uv = [];
  const index = [];
  for (let jet = 0; jet < 2; jet++) {
    const sign = jet === 0 ? 1 : -1;
    const start = pos.length / 3;
    for (let r = 0; r < rings; r++) {
      const v = r / (rings - 1);
      const y = sign * (0.12 + 0.88 * v);
      // Narrow throat at the core, flaring to the mouth.
      const rad = 0.08 + 0.92 * Math.pow(v, 0.75) * (0.85 + 0.15 * Math.sin(v * Math.PI));
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
        uv.push(k / sides, v);
      }
    }
    for (let r = 0; r < rings - 1; r++) {
      for (let k = 0; k < sides; k++) {
        const a = start + r * (sides + 1) + k;
        const b = a + 1;
        const c = a + sides + 1;
        const d = c + 1;
        if (sign > 0) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createMagnetarFieldGeometry() {
  const pos = [];
  const nor = [];
  const uv = [];
  const shellAttr = [];
  const index = [];
  const segs = 48;
  const sides = 6;
  const shells = [0.62, 1];
  const azimuths = 6;
  const tube = 1; // radius is applied in the shader (uThick), the normal carries the offset direction
  for (let s = 0; s < shells.length; s++) {
    const L = shells[s];
    for (let a = 0; a < azimuths; a++) {
      const phi = (a / azimuths) * Math.PI * 2 + s * 0.5;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const start = pos.length / 3;
      const pt = (t) => {
        const th = 0.32 + (Math.PI - 0.64) * t;
        const r = L * Math.sin(th) * Math.sin(th);
        return [r * Math.sin(th) * cp, r * Math.cos(th), r * Math.sin(th) * sp];
      };
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = pt(t);
        const p0 = pt(Math.max(0, t - 0.01));
        const p1 = pt(Math.min(1, t + 0.01));
        let tx = p1[0] - p0[0];
        let ty = p1[1] - p0[1];
        let tz = p1[2] - p0[2];
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl;
        ty /= tl;
        tz /= tl;
        // Frame: the azimuthal direction is always square to a meridian line.
        const bx = -sp;
        const by = 0;
        const bz = cp;
        const nx = ty * bz - tz * by;
        const ny = tz * bx - tx * bz;
        const nz = tx * by - ty * bx;
        for (let k = 0; k < sides; k++) {
          const ang = (k / sides) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const ox = nx * ca + bx * sa;
          const oy = ny * ca + by * sa;
          const oz = nz * ca + bz * sa;
          pos.push(p[0], p[1], p[2]);
          nor.push(ox * tube, oy * tube, oz * tube);
          uv.push(t, k / sides);
          shellAttr.push(s);
        }
      }
      for (let i = 0; i < segs; i++) {
        for (let k = 0; k < sides; k++) {
          const a0 = start + i * sides + k;
          const b0 = start + i * sides + ((k + 1) % sides);
          const c0 = a0 + sides;
          const d0 = b0 + sides;
          index.push(a0, c0, b0, b0, c0, d0);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('aShell', new Float32BufferAttribute(shellAttr, 1));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createMagnetarArcGeometry() {
  const x = [];
  const side = [];
  const pos = [];
  const index = [];
  for (let i = 0; i <= ARC_SEGS; i++) {
    for (let k = 0; k < 2; k++) {
      x.push(i / ARC_SEGS);
      side.push(k === 0 ? -1 : 1);
      pos.push(0, 0, 0);
    }
  }
  for (let i = 0; i < ARC_SEGS; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aX', new Float32BufferAttribute(x, 1));
  geometry.setAttribute('aSide', new Float32BufferAttribute(side, 1));
  geometry.setIndex(index);
  return geometry;
}
