/**
 * Uniform spatial hash for broad-phase filtering. Rebuilt per tick from
 * footprint AABBs; pairs come out in stable (idA < idB) order so contact
 * processing is deterministic and never all-against-all.
 */
export class SpatialHash {
  constructor(cellSize = 2) {
    this.cellSize = cellSize;
    this.cells = new Map();
    this.boxes = new Map();
    this.ranges = new Map();
    this.candidateChecks = 0;
  }

  clear() {
    this.cells.clear();
    this.boxes.clear();
    this.ranges.clear();
  }

  static aabb(shape) {
    if (shape.kind === 'capsule') {
      return [Math.min(shape.ax, shape.bx) - shape.r, Math.min(shape.az, shape.bz) - shape.r, Math.max(shape.ax, shape.bx) + shape.r, Math.max(shape.az, shape.bz) + shape.r];
    }
    return [shape.x - shape.r, shape.z - shape.r, shape.x + shape.r, shape.z + shape.r];
  }

  insert(id, shape) {
    const box = SpatialHash.aabb(shape);
    const cs = this.cellSize;
    const x0 = Math.floor(box[0] / cs), z0 = Math.floor(box[1] / cs);
    // Huge shapes are clamped to 12×12 cells; they still overlap-test exactly in the narrow phase.
    const xe = Math.min(Math.floor(box[2] / cs), x0 + 11), ze = Math.min(Math.floor(box[3] / cs), z0 + 11);
    this.boxes.set(id, box);
    this.ranges.set(id, [x0, z0, xe, ze]);
    for (let x = x0; x <= xe; x++) for (let z = z0; z <= ze; z++) {
      const key = x * 73856093 ^ z * 19349663;
      let cell = this.cells.get(key);
      if (!cell) this.cells.set(key, (cell = { x, z, ids: [] }));
      cell.ids.push(id);
    }
  }

  /** Candidate ids near a point. */
  near(x, z, r) {
    const cs = this.cellSize;
    const out = new Set();
    for (let gx = Math.floor((x - r) / cs); gx <= Math.floor((x + r) / cs); gx++) {
      for (let gz = Math.floor((z - r) / cs); gz <= Math.floor((z + r) / cs); gz++) {
        for (const id of this.cells.get(gx * 73856093 ^ gz * 19349663)?.ids ?? []) out.add(id);
      }
    }
    return [...out].sort();
  }

  /**
   * Sweep the X axis once, pruning separated intervals before testing Z.
   * Record surviving pairs as bits in lexical ID order. This avoids sorting
   * thousands of pairs each tick or revisiting pairs spanning many cells.
   * Retain the original canonical-cell rule for replay compatibility.
   */
  forEachPair(visit) {
    const ids = [...this.boxes.keys()].sort();
    const n = ids.length;
    const stride = Math.ceil(n / 32);
    const rows = new Uint32Array(n * stride);
    const order = ids.map((id, i) => ({ i, box: this.boxes.get(id), range: this.ranges.get(id), id })).sort((a, b) => a.box[0] - b.box[0]);
    for (let i = 0; i < n; i++) {
      const a = order[i];
      for (let j = i + 1; j < n; j++) {
        const b = order[j];
        if (b.box[0] > a.box[2]) break;
        if (a.box[1] > b.box[3] || b.box[1] > a.box[3]) continue;
        const x = Math.max(a.range[0], b.range[0]), z = Math.max(a.range[1], b.range[1]);
        if (x <= Math.min(a.range[2], b.range[2]) && z <= Math.min(a.range[3], b.range[3])) {
          const cell = this.cells.get(x * 73856093 ^ z * 19349663);
          if (cell.x !== x || cell.z !== z) continue;
        } else if (!this._shareBucket(a, b)) continue;
        const lo = Math.min(a.i, b.i), hi = Math.max(a.i, b.i);
        rows[lo * stride + (hi >>> 5)] |= 1 << (hi & 31);
      }
    }
    for (let i = 0; i < n; i++) {
      for (let word = i >>> 5; word < stride; word++) {
        let bits = rows[i * stride + word];
        while (bits) {
          const bit = 31 - Math.clz32(bits & -bits);
          this.candidateChecks++;
          visit(ids[i], ids[word * 32 + bit]);
          bits &= bits - 1;
        }
      }
    }
  }

  // Rare clamped-giant case: baseline only considered pairs sharing a bucket.
  _shareBucket(a, b) {
    const [x0, z0, xe, ze] = a.range;
    for (let x = x0; x <= xe; x++) for (let z = z0; z <= ze; z++) {
      if (this.cells.get(x * 73856093 ^ z * 19349663).ids.includes(b.id)) return true;
    }
    return false;
  }

  pairs() {
    const out = [];
    this.forEachPair((a, b) => out.push([a, b]));
    return out;
  }
}
