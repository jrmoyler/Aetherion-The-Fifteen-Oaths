// Spatial cells follow LumixEngine's coarse culling buckets. A trunk registers
// in each cell its footprint touches so queries across cell edges stay exact.
const CELL_SIZE = 24;
const cellAt = (value) => Math.floor(value / CELL_SIZE);
const cellKey = (x, z) => `${x},${z}`;

export function createTrunkGrid() {
  const cells = new Map();

  function add(trunks) {
    const touched = [];
    for (const trunk of trunks) {
      const [x, z, radius] = trunk;
      for (let cz = cellAt(z - radius); cz <= cellAt(z + radius); cz++) {
        for (let cx = cellAt(x - radius); cx <= cellAt(x + radius); cx++) {
          const key = cellKey(cx, cz);
          let bucket = cells.get(key);
          if (!bucket) {
            bucket = new Set();
            cells.set(key, bucket);
          }
          bucket.add(trunk);
          touched.push([key, trunk]);
        }
      }
    }
    return () => {
      for (const [key, trunk] of touched) {
        const bucket = cells.get(key);
        if (bucket?.delete(trunk) && !bucket.size) cells.delete(key);
      }
    };
  }

  function candidates(minX, minZ, maxX, maxZ) {
    const found = new Set();
    const x0 = cellAt(minX), x1 = cellAt(maxX), z0 = cellAt(minZ), z1 = cellAt(maxZ);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > cells.size) {
      for (const [key, bucket] of cells) {
        const [x, z] = key.split(',').map(Number);
        if (x >= x0 && x <= x1 && z >= z0 && z <= z1) {
          for (const trunk of bucket) found.add(trunk);
        }
      }
      return found;
    }
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const bucket = cells.get(cellKey(x, z));
        if (bucket) for (const trunk of bucket) found.add(trunk);
      }
    }
    return found;
  }

  // A trunk may carry a fourth number: the height (world y) its crown reaches. A body whose feet are
  // above it passes over; without one the trunk is as tall as the sky, as before.
  const over = (trunk, y) => y != null && trunk[3] != null && y >= trunk[3];

  function resolve(pos, radius = .45, y = null) {
    let moved = false;
    // Refresh the broad phase after a push so a neighboring trunk can still
    // be found. Bound the work when overlapping trunks physically trap a body.
    for (let pass = 0; pass < 4; pass++) {
      const nearby = candidates(pos.x - radius, pos.z - radius, pos.x + radius, pos.z + radius);
      let pushed = false;
      for (const trunk of nearby) {
        if (over(trunk, y)) continue;
        const [x, z, trunkRadius] = trunk;
        const dx = pos.x - x, dz = pos.z - z, min = radius + trunkRadius;
        const distanceSquared = dx * dx + dz * dz;
        if (distanceSquared >= min * min) continue;
        const distance = Math.sqrt(distanceSquared);
        const out = min + .002;
        pos.x = x + (distance > 1e-4 ? dx / distance : 1) * out;
        pos.z = z + (distance > 1e-4 ? dz / distance : 0) * out;
        pushed = true;
      }
      if (!pushed) break;
      moved = true;
    }
    return moved;
  }

  function hit(ax, az, bx, bz, pad = .25, y = null) {
    const dx = bx - ax, dz = bz - az, lengthSquared = dx * dx + dz * dz;
    if (lengthSquared < 1e-6) return 1;
    let best = 1;
    const nearby = candidates(Math.min(ax, bx) - pad, Math.min(az, bz) - pad,
      Math.max(ax, bx) + pad, Math.max(az, bz) + pad);
    for (const trunk of nearby) {
      if (over(trunk, y)) continue;
      const [x, z, radius] = trunk;
      const fx = ax - x, fz = az - z, expanded = radius + pad;
      const c = fx * fx + fz * fz - expanded * expanded;
      if (c <= 0) continue; // Movement resolves trunks the camera ray starts inside.
      const b = fx * dx + fz * dz;
      const discriminant = b * b - lengthSquared * c;
      if (discriminant < 0) continue;
      const entry = (-b - Math.sqrt(discriminant)) / lengthSquared;
      if (entry > 0 && entry < best) best = entry;
    }
    return best;
  }

  return { add, hit, resolve };
}
