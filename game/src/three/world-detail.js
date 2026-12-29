// Based on LumixEngine's camera LOD scaling and terrain grass quads.
// Three.js still culls each instance batch independently for the camera and shadow passes.
const DETAIL = {
  low: { cover: 65 },
  medium: { cover: 96 },
  high: { cover: 135 },
  ultra: { cover: 165 },
};
const COVER_CELL = 80;
const HYSTERESIS = 18;

function distanceSquared(x, z, minX, minZ, maxX, maxZ) {
  const dx = Math.max(minX - x, 0, x - maxX);
  const dz = Math.max(minZ - z, 0, z - maxZ);
  return dx * dx + dz * dz;
}

// At a grazing sun angle the far shadow volume can intersect nearly every
// loaded rock tile, including the ones behind the player. Keep the nearest
// edge in range, then retain it for another 18 metres on the way out.
export function rockShadows(x, z, bounds, active) {
  const radius = 112 + (active ? HYSTERESIS : 0);
  return distanceSquared(x, z, ...bounds) <= radius * radius;
}

export function detailRanges(tier, camera) {
  const { cover } = DETAIL[tier] ?? DETAIL.high;
  const fov = camera?.isPerspectiveCamera && camera.fov > 0 ? camera.fov : 60;
  // Lumix multiplies squared distance by (fov / 60)^2. Bound the linear
  // equivalent so temporary sprint/aim FOVs cannot empty or flood nearby cells.
  const scale = Math.max(.8, Math.min(1.25, 60 / fov));
  return { cover: cover * scale };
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
        cell.batch.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
        group.add(cell.batch); cell.batch.updateMatrixWorld(true);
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
  // `sampleCover` may be a generator: then it is done a few milliseconds per call, and -1 says that it is not finished.
  let update, work;
  return (x, z, range, budget = Infinity) => {
    if (!update) {
      if (distanceSquared(x, z, x0, z0, x0 + size, z0 + size) > range * range) return 0;
      work ??= sampleCover();
      let items = work;
      if (typeof work.next === 'function') {
        const end = performance.now() + budget; let step;
        do { step = work.next(); } while (!step.done && performance.now() < end);
        if (!step.done) return -1;
        items = step.value;
      }
      update = createCoverCells(group, items, buildCover); work = null;
    }
    return update(x, z, range);
  };
}
