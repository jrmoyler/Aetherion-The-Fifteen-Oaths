// Footing. animaJS asks a "surface" for a point and a tangent frame in local metres; these adapters answer from
// the game's own terrain, on the same lattice the terrain mesh is built on, so hooves meet the drawn ground.
// Heights are cached per lattice corner: the terrain function is far too dear to call for every toe every frame.
import { Vector3 } from 'three';

/** Lattice step of the nearest terrain tiles on each tier (160 m tile / terrainResolution). */
export const LATTICE = Object.freeze({ low: 4, medium: 2, high: 1.25, ultra: 1.25 });

/** Bilinear height field over `height(x, z)` with a bounded cache. */
export function createHeightField(height, step = 2, limit = 90000) {
  const cache = new Map();
  const corner = (ix, iz) => {
    const key = (ix + 1048576) * 2097152 + (iz + 1048576);
    let h = cache.get(key);
    if (h === undefined) { if (cache.size >= limit) cache.clear(); h = height(ix * step, iz * step); cache.set(key, h); }
    return h;
  };
  const field = {
    step,
    get size() { return cache.size; },
    clear() { cache.clear(); },
    at(x, z) {
      const gx = x / step, gz = z / step, ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
      const a = corner(ix, iz), b = corner(ix + 1, iz), c = corner(ix, iz + 1), d = corner(ix + 1, iz + 1);
      return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
    },
    /** Height and slope in one lookup: writes out.h, out.dx, out.dz. */
    sample(x, z, out) {
      const gx = x / step, gz = z / step, ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
      const a = corner(ix, iz), b = corner(ix + 1, iz), c = corner(ix, iz + 1), d = corner(ix + 1, iz + 1);
      out.h = (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
      out.dx = ((b - a) * (1 - fz) + (d - c) * fz) / step;
      out.dz = ((c - a) * (1 - fx) + (d - b) * fx) / step;
      return out;
    },
  };
  return field;
}

const S = { h: 0, dx: 0, dz: 0 };

/**
 * An animaJS surface whose local (x, z) are metres east and south of (cx, cz). `field` gives the height;
 * `lift(x, z, seconds)` adds a moving offset (waves). The frame's forward is world +X and across is world +Z,
 * tilted on to the slope.
 */
export function makeTerrainSurface(field, cx, cz, lift = null) {
  const frame = { position: new Vector3(cx, 0, cz), up: new Vector3(0, 1, 0), forward: new Vector3(1, 0, 0), across: new Vector3(0, 0, 1) };
  function point(x, z, t, out) {
    const wx = cx + x, wz = cz + z;
    return out.set(wx, field.at(wx, wz) + (lift ? lift(wx, wz, t) : 0), wz);
  }
  function sample(x, z, t, out) {
    const wx = cx + x, wz = cz + z;
    field.sample(wx, wz, S);
    out.position.set(wx, S.h + (lift ? lift(wx, wz, t) : 0), wz);
    // normal = (-dh/dx, 1, -dh/dz); forward = +X projected on the slope; across = forward × up
    const nl = 1 / Math.hypot(S.dx, 1, S.dz), nx = -S.dx * nl, ny = nl, nz = -S.dz * nl;
    out.up.set(nx, ny, nz);
    const fx = 1 - nx * nx, fy = -nx * ny, fz = -nx * nz, fl = 1 / Math.hypot(fx, fy, fz);
    out.forward.set(fx * fl, fy * fl, fz * fl);
    out.across.crossVectors(out.forward, out.up);
    return out;
  }
  return { point, sample, frame, center: null, radius: Infinity };
}

/** A level water surface with optional waves, in the same local metres. */
export function makeWaterSurface(level, cx, cz, wave = null) {
  const frame = { position: new Vector3(cx, 0, cz), up: new Vector3(0, 1, 0), forward: new Vector3(1, 0, 0), across: new Vector3(0, 0, 1) };
  const y = (wx, wz, t) => level(wx, wz) + (wave ? wave(wx, wz, t) : 0);
  function point(x, z, t, out) { return out.set(cx + x, y(cx + x, cz + z, t), cz + z); }
  function sample(x, z, t, out) {
    out.position.set(cx + x, y(cx + x, cz + z, t), cz + z);
    out.up.set(0, 1, 0); out.forward.set(1, 0, 0); out.across.set(0, 0, 1);
    return out;
  }
  return { point, sample, frame, center: null, radius: Infinity };
}
