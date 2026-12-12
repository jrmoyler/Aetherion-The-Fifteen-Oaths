// Based on LumixEngine's camera LOD scaling and terrain grass quads.
// Three.js still culls each instance batch independently for the camera and shadow passes.
const DETAIL = {
  low: { trees: 95, cover: 65 },
  medium: { trees: 120, cover: 96 },
  high: { trees: 150, cover: 135 },
  ultra: { trees: 170, cover: 165 },
};
const COVER_CELL = 80;
const HYSTERESIS = 18;

function distanceSquared(x, z, minX, minZ, maxX, maxZ) {
  const dx = Math.max(minX - x, 0, x - maxX);
  const dz = Math.max(minZ - z, 0, z - maxZ);
  return dx * dx + dz * dz;
}

export function detailRanges(tier, camera) {
  const { trees, cover } = DETAIL[tier] ?? DETAIL.high;
  const fov = camera?.isPerspectiveCamera && camera.fov > 0 ? camera.fov : 60;
  // Lumix multiplies squared distance by (fov / 60)^2. Bound the linear
  // equivalent so temporary sprint/aim FOVs cannot empty or flood nearby cells.
  const scale = Math.max(.8, Math.min(1.25, 60 / fov));
  return { trees: trees * scale, cover: cover * scale };
}

export function updateTreeDetail(tile, x, z, range) {
  const { near, far, bounds } = tile;
  const limit = range + (near.visible ? HYSTERESIS : 0);
  near.visible = distanceSquared(x, z, ...bounds) <= limit * limit;
  far.visible = !near.visible;
}

export function createCoverCells(group, items, buildCover) {
  const cells = new Map();
  for (const item of items) {
    const x = Math.floor(item.x / COVER_CELL) * COVER_CELL;
    const z = Math.floor(item.z / COVER_CELL) * COVER_CELL;
    const key = `${x},${z}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = { bounds: [x, z, x + COVER_CELL, z + COVER_CELL], items: [], batch: null };
      cells.set(key, cell);
    }
    cell.items.push(item);
  }
  return (x, z, range) => {
    let visible = 0;
    for (const cell of cells.values()) {
      const limit = range + (cell.batch?.visible ? HYSTERESIS : 0);
      const inRange = distanceSquared(x, z, ...cell.bounds) <= limit * limit;
      if (inRange && !cell.batch) {
        cell.batch = buildCover(cell.items);
        cell.items = null;
        group.add(cell.batch);
      }
      if (cell.batch) cell.batch.visible = inRange;
      if (inRange) visible++;
    }
    return visible;
  };
}

// A resident tile can be hundreds of metres outside the cover radius. Defer
// sampling all candidates until at least one of its cells could be visible.
export function createDeferredCover(x0, z0, size, group, sampleCover, buildCover) {
  let update;
  return (x, z, range) => {
    if (!update) {
      if (distanceSquared(x, z, x0, z0, x0 + size, z0 + size) > range * range) return 0;
      update = createCoverCells(group, sampleCover(), buildCover);
    }
    return update(x, z, range);
  };
}
