// Spends triangles where they can be seen. Settlements and sanctuaries are built from richly modelled parts, and most of
// them stand far away: each part is drawn at the coarsest level whose error stays under a pixel or two, parts smaller
// than a few pixels are left out, and shadow maps get the level their texels can resolve.
//
// Levels are made once in a worker (leanMesh.js). Until they arrive everything is drawn as authored.
import { figures } from './figures.js';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, Sphere, Vector3 } from 'three';

// reach: metres at which one metre of error becomes acceptable (a pixel at 1080p is about 1/935 of the distance);
// speck: metres at which a part of one metre's radius is left out.
const TIERS = { low: { reach: 210, speck: 260 }, medium: { reach: 380, speck: 520 }, high: { reach: 640, speck: 950 }, ultra: { reach: 1000, speck: 1400 } };
const PLAIN = /cloth|banner|foliage|leaves|liquid|flame|shade|halo|water|hem|damask/;   // moves by its vertices, or is made of loose cards
const HEAVY = 3500, WORTH = 2200;
// Bodies: the error allowed in metres, and the distance that earns it. Within arm's reach of the lens they stay as made.
const BODY_ERRORS = [.006, .016, .045], BODY_REACH = 620, BODY_CLOSE = 7;

/** For the buffers of a geometry nobody will read or send across again (`userData.fleeting`): the graphics card's copy is enough. */
export function forget() { this.array = null; }

export function createLean(quality, { reduce } = {}) {
  const tier = TIERS[quality?.name] ?? TIERS.medium, entries = new Set(), known = new WeakMap(), waiting = new Map(), eye = new Vector3(), at = new Vector3(), m = new Matrix4();
  let worker = null, resting = 0, serial = 0, turn = 0, disposed = false;
  function ask(job) {
    if (reduce) return Promise.resolve(reduce(job));
    if (typeof Worker === 'undefined') return Promise.reject(new Error('no worker'));
    worker ??= Object.assign(new Worker(new URL('./leanWorker.js', import.meta.url), { type: 'module', name: 'aetherion-lean' }), {
      onmessage: ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.err) w?.reject(new Error(data.err)); else w?.resolve(data.r); rest(); },
      onerror: () => { for (const w of waiting.values()) w.reject(new Error('worker failed')); waiting.clear(); },
    });
    return new Promise((resolve, reject) => { const id = ++serial; waiting.set(id, { resolve, reject }); worker.postMessage({ id, job }, [job.position.buffer, job.normal.buffer, job.index.buffer]); });
  }
  // What a worker once needed it never gives back while it lives. The next town starts a new one.
  function rest() { clearTimeout(resting); if (!waiting.size) resting = setTimeout(() => { if (waiting.size) return; worker?.terminate(); worker = null; }, 4000); resting.unref?.(); }
  const flat = (attribute) => { if (!attribute.isInterleavedBufferAttribute && attribute.array instanceof Float32Array) return attribute.array.slice(); const out = new Float32Array(attribute.count * 3); for (let i = 0; i < attribute.count; i++) { out[i * 3] = attribute.getX(i); out[i * 3 + 1] = attribute.getY(i); out[i * 3 + 2] = attribute.getZ(i); } return out; };
  /** The levels of a geometry: [{ sphere, index: BufferAttribute, ranges: [[start, count]], errors }]. */
  function levels(geometry, errors, cell = 0) {
    if (!known.has(geometry)) known.set(geometry, ask({ position: flat(geometry.attributes.position), normal: flat(geometry.attributes.normal), index: Uint32Array.from(geometry.index.array), errors, cell }).then((parts) => parts.map((p) => {
      const all = new Uint32Array(p.levels.reduce((s, l) => s + l.length, 0)), ranges = []; let from = 0; for (const l of p.levels) { all.set(l, from); ranges.push([from, l.length]); from += l.length; }
      return { sphere: p.sphere, errors: p.errors, ranges, index: new BufferAttribute(geometry.attributes.position.count > 65535 ? all : Uint16Array.from(all), 1) };
    })));
    return known.get(geometry);
  }
  /** A geometry of its own over shared buffers, because each user draws another range of the index. */
  function view(geometry, part) { const g = new BufferGeometry(); for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a); g.setIndex(part.index); g.boundingSphere = new Sphere(new Vector3(...part.sphere), part.sphere[3]); g.name = geometry.name; g.setDrawRange(...part.ranges[0]); return g; }
  const coarsest = (errors, allowed) => { let l = 0; while (l < errors.length - 1 && errors[l + 1] <= allowed) l++; return l; };
  /** Shadow maps draw the level their texels resolve, and only the instances (nearest first) that can reach the map. */
  function shadows(mesh, part, state) {
    let count = 0, start = 0, length = 0;
    mesh.onBeforeShadow = (_r, _o, _c, light) => {
      const g = mesh.geometry, half = light.right, level = Math.max(state.level, coarsest(part.errors, half * .001 / state.scale)); start = g.drawRange.start; length = g.drawRange.count; g.setDrawRange(...part.ranges[level]);
      if (mesh.isInstancedMesh && state.away) { count = mesh.count; const edge = half * 2 + 12; let n = count; while (n > 0 && state.away[n - 1] > edge) n--; mesh.count = n; }
    };
    mesh.onAfterShadow = () => { mesh.geometry.setDrawRange(start, length); if (mesh.isInstancedMesh && state.away) mesh.count = count; };
  }
  /** Bodies share a handful of views of one model, one to a level: whoever walks away changes to a coarser one. */
  const wardrobe = new WeakMap(), whole = new WeakMap();
  function dressed(geometry) {
    let set = wardrobe.get(geometry); if (set) return set;
    wardrobe.set(geometry, set = { views: null, errors: [0], ranges: null });
    if (!geometry.index || geometry.index.count < 3000 || !geometry.attributes.normal || Object.keys(geometry.morphAttributes).length) return set;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere(); const size = Math.max(.5, geometry.boundingSphere.radius);
    levels(geometry, BODY_ERRORS.map((e) => e * size)).then(([part]) => {
      if (disposed) return; set.errors = part.errors; set.ranges = part.ranges;
      set.views = part.ranges.map((range) => { const g = view(geometry, part); g.setDrawRange(...range); g.boundingBox = geometry.boundingBox; g.userData = geometry.userData; whole.set(g, geometry); return g; });
      const gone = () => { geometry.removeEventListener('dispose', gone); wardrobe.delete(geometry); for (const g of set.views) g.dispose(); }; geometry.addEventListener('dispose', gone);
    }).catch(() => {});
    return set;
  }
  const spot = new Vector3();
  function figure(mesh) {
    const own = whole.get(mesh.geometry) ?? mesh.geometry, set = dressed(own); if (!set.views) return;
    mesh.getWorldPosition(spot); const scale = mesh.matrixWorld.getMaxScaleOnAxis() || 1, d = spot.distanceTo(eye) - own.boundingSphere.radius * scale;
    let level = d < BODY_CLOSE ? 0 : coarsest(set.errors, d / BODY_REACH / scale); const now = set.views.indexOf(mesh.geometry);
    if (now > level && coarsest(set.errors, d * 1.12 / BODY_REACH / scale) >= now) level = now;   // no flutter at the line
    if (now !== level) mesh.geometry = set.views[level];
    if (mesh.userData.leanShadow) return; mesh.userData.leanShadow = true; let start = 0, count = 0;
    mesh.onBeforeShadow = (_r, _o, _c, light) => { const g = mesh.geometry, s = wardrobe.get(whole.get(g)); start = g.drawRange.start; count = g.drawRange.count; if (s?.ranges) g.setDrawRange(...s.ranges[Math.max(s.views.indexOf(g), coarsest(s.errors, light.right * .0006 / scale))]); };
    mesh.onAfterShadow = () => mesh.geometry.setDrawRange(start, count);
  }
  const eligible = (mesh) => mesh.isMesh && mesh.geometry?.index && mesh.geometry.attributes.normal && !Array.isArray(mesh.material) && !mesh.material.transparent && !mesh.material.userData.leaf && !PLAIN.test(`${mesh.name}|${mesh.material.name}`);

  /** The owner disposes what its mesh holds, so on release the mesh holds its own geometry again; the view is ours to free. */
  function lend(mesh, g, entry) { const own = mesh.geometry; mesh.geometry = g; entry.back.push(() => { if (mesh.geometry === g) mesh.geometry = own; delete mesh.onBeforeShadow; delete mesh.onAfterShadow; }); }

  function instanced(mesh, entry) {
    const geometry = mesh.geometry, still = mesh.instanceMatrix.usage !== DynamicDrawUsage; if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const radius = geometry.boundingSphere.radius, total = mesh.count, length = (geometry.index ?? geometry.attributes.position).count, facets = length / 3, simple = !eligible(mesh) || facets < 24;
    if (!still && (simple || facets * total < HEAVY)) return;
    // Where everything stands, once: the parts of a building do not move.
    const matrices = mesh.instanceMatrix.array.slice(), colours = mesh.instanceColor?.array.slice(), places = new Float32Array(total * 4); let widest = 0;
    mesh.updateWorldMatrix(true, false);
    for (let i = 0; i < total; i++) { m.fromArray(matrices, i * 16); at.copy(geometry.boundingSphere.center).applyMatrix4(m); const s = m.getMaxScaleOnAxis(); widest = Math.max(widest, s); places.set([at.x, at.y, at.z, s], i * 4); }
    const local = new Vector3(), inverse = mesh.matrixWorld.clone().invert(), away = new Float32Array(total), order = Array.from({ length: total }, (_, i) => i);
    const whole = { errors: [0], ranges: [[0, length]] }; let part = whole, pools = [{ mesh, state: { level: 0, scale: widest, away: null } }];
    entry.deals.push(() => {
      local.copy(eye).applyMatrix4(inverse); let shown = 0, nearest = Infinity;
      for (let i = 0; i < total; i++) { const r = radius * places[i * 4 + 3], d = Math.max(0, Math.hypot(places[i * 4] - local.x, places[i * 4 + 1] - local.y, places[i * 4 + 2] - local.z) - r); away[i] = d > r * tier.speck * entry.keep ? Infinity : d; if (d < nearest) nearest = d; if (away[i] < Infinity) shown++; }
      entry.near = Math.min(entry.near, nearest);
      if (!still) { const s = pools[0].state; s.level = coarsest(part.errors, nearest / tier.reach / widest); if (part !== whole) mesh.geometry.setDrawRange(...part.ranges[s.level]); return; }
      order.sort((a, b) => away[a] - away[b]);
      // Deal nearest first; a level that would save little joins the finer one before it and spares a draw call.
      const wanted = part.errors.map(() => 0), light = facets * total < HEAVY;
      for (let n = 0; n < shown; n++) { const i = order[n]; wanted[light ? 0 : coarsest(part.errors, away[i] / tier.reach * entry.slack / places[i * 4 + 3])]++; }
      if (light) { wanted[0] = 0; wanted[coarsest(part.errors, nearest / tier.reach * entry.slack / widest)] = shown; }
      for (let l = 0; l < wanted.length - 1; l++) if (wanted[l]) for (let k = l + 1; k < wanted.length; k++) if (wanted[k] && wanted[k] * (part.ranges[l][1] - part.ranges[k][1]) / 3 < WORTH) { wanted[l] += wanted[k]; wanted[k] = 0; }
      let n = 0, used = 0;
      for (let l = 0; l < wanted.length; l++) {
        if (!wanted[l]) continue; const pool = pools[used] ??= sibling(), target = pool.mesh, list = pool.state.away ??= new Float32Array(total); used++;
        const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
        for (let k = 0; k < wanted[l]; k++, n++) { const i = order[n]; list[k] = away[i]; target.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), k * 16); if (colours) target.instanceColor.array.set(colours.subarray(i * 3, i * 3 + 3), k * 3); const r = radius * places[i * 4 + 3]; for (let a = 0; a < 3; a++) { low[a] = Math.min(low[a], places[i * 4 + a] - r); high[a] = Math.max(high[a], places[i * 4 + a] + r); } }
        target.count = wanted[l]; if (target !== mesh) target.visible = true; pool.state.level = l; if (part !== whole) target.geometry.setDrawRange(...part.ranges[l]);
        for (const [attribute, size] of [[target.instanceMatrix, 16], [target.instanceColor, 3]]) if (attribute) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, wanted[l] * size); attribute.needsUpdate = true; }
        target.boundingSphere ??= new Sphere(); target.boundingSphere.center.set((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2); target.boundingSphere.radius = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2;
      }
      // The first pool is the mesh its owner knows: it keeps its place, and its visibility is the owner's.
      if (!used) mesh.count = 0; for (let k = Math.max(1, used); k < pools.length; k++) pools[k].mesh.visible = false;
    });
    function sibling() {
      const twin = new InstancedMesh(view(mesh.geometry, part), mesh.material, total); twin.name = mesh.name; if (colours) twin.instanceColor = mesh.instanceColor.clone(); twin.castShadow = mesh.castShadow; twin.receiveShadow = mesh.receiveShadow; twin.renderOrder = mesh.renderOrder; twin.matrixAutoUpdate = false; mesh.add(twin); twin.updateMatrixWorld(true);
      const pool = { mesh: twin, state: { level: 0, scale: widest, away: null } }; shadows(twin, part, pool.state); entry.own.push(twin.geometry, twin); return pool;
    }
    if (simple) { if (still && mesh.castShadow) shadows(mesh, whole, pools[0].state); return; }
    levels(geometry, [.012, .04, .13].map((e) => e * radius)).then(([p]) => { if (entry.gone) return; part = p; lend(mesh, view(geometry, p), entry); entry.own.push(mesh.geometry); shadows(mesh, p, pools[0].state); entry.stale = true; }).catch(() => {});
  }

  function merged(mesh, entry) {
    const geometry = mesh.geometry, cliff = /cliff/.test(`${mesh.name}|${mesh.material.name}`); if (!eligible(mesh) || geometry.index.count < 1500) return;
    levels(geometry, cliff ? [.3, .9, 2.4] : [.05, .2, .8], cliff ? 150 : 0).then((parts) => {
      if (entry.gone) return; const single = parts.length === 1;
      if (geometry.userData.fleeting) for (const part of parts) part.index.onUpload(forget);
      for (const part of parts) {
        const g = view(geometry, part), piece = single ? mesh : new Mesh(g, mesh.material), state = { level: 0, scale: 1, away: null }; entry.own.push(g);
        if (single) lend(mesh, g, entry); else { piece.name = mesh.name; piece.castShadow = mesh.castShadow; piece.receiveShadow = mesh.receiveShadow; piece.matrixAutoUpdate = false; mesh.add(piece); }
        const centre = new Vector3(...part.sphere).applyMatrix4(mesh.matrixWorld); shadows(piece, part, state);
        entry.deals.push(() => { const d = Math.max(0, centre.distanceTo(eye) - part.sphere[3]); entry.near = Math.min(entry.near, d); state.level = coarsest(part.errors, d / tier.reach); g.setDrawRange(...part.ranges[state.level]); });
      }
      // Its pieces are drawn in its place; hiding the mesh itself would hide them too.
      if (!single) mesh.layers.disableAll(); mesh.updateMatrixWorld(true); entry.stale = true;
    }).catch(() => {});
  }

  /**
   * Take over the meshes of a finished group. Returns a release function; the group's owner still disposes the meshes.
   * keep: how much sooner than a building part these are left out, for slight things such as ferns.
   * slack: how much more error rough things such as crags may show than dressed stone.
   */
  function add(meshes, { keep = 1, slack = 1 } = {}) {
    const entry = { keep, slack, deals: [], own: [], back: [], at: new Vector3(1e9, 0, 0), near: 0, stale: true, gone: false, next: 0 };
    // What is dealt by distance stands still, so its matrix need not be composed again every frame.
    for (const mesh of meshes) if (mesh.isMesh && !PLAIN.test(mesh.name)) { mesh.updateMatrix(); mesh.matrixAutoUpdate = false; }
    for (const mesh of [...meshes]) if (mesh.isInstancedMesh) instanced(mesh, entry); else if (mesh.isMesh) { mesh.updateWorldMatrix(true, false); merged(mesh, entry); }
    entries.add(entry); return () => { entry.gone = true; entries.delete(entry); for (const give of entry.back) give(); for (const item of entry.own) item.dispose(); };
  }
  /** Once a frame. Whoever moved far enough for it to matter is dealt again, a little each frame. */
  function update(position) {
    if (!position || disposed) return; eye.copy(position); const until = performance.now() + 1.2;
    if (turn++ % 6 === 0 && tier !== TIERS.low) for (const mesh of figures) figure(mesh);
    for (const entry of entries) {
      if (!entry.next && !entry.stale && entry.at.distanceTo(eye) < Math.max(3, entry.near * .06)) continue;
      if (!entry.next) { entry.stale = false; entry.near = Infinity; entry.at.copy(eye); }
      while (entry.next < entry.deals.length) { entry.deals[entry.next++](); if (performance.now() > until && entry.next < entry.deals.length) return; }
      entry.next = 0;
    }
  }
  return { add, update, get pending() { return waiting.size; }, dispose() { disposed = true; clearTimeout(resting); worker?.terminate(); waiting.clear(); for (const entry of entries) entry.gone = true; entries.clear(); } };
}
