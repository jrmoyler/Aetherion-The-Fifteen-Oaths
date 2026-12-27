// Who draws what: wraps a live renderer and books every draw call, with its triangles, to a pass and a subsystem.
// Self-contained (no imports), because qa/perf.mjs also injects it into the built game.
export function installLedger(renderer, viewCamera) {
  const raw = renderer.renderBufferDirect, info = renderer.info; let book = null;
  const NAMES = [[/^forest-far/, 'trees far'], [/^forest-/, 'trees'], [/^Grass/, 'grass'], [/ground cover|Flora \(ground/, 'ground cover'], [/^Biome /, 'ground details'], [/boulders/, 'boulders'], [/Outcrops/, 'outcrops'],
    [/^Terrain|continent/, 'terrain'], [/Sea|Marsh pool/, 'water'], [/oath-\d\d sanctuary|Sanctuar|architecture/i, 'sanctuary'], [/estate/i, 'estates'], [/ward/i, 'wards'], [/road|district/i, 'road districts']];
  const owner = (object) => {
    const path = []; for (let o = object; o?.parent; o = o.parent) path.push(o.name || o.userData?.kind || '');
    if (object.material?.name) path.unshift(object.material.name);
    for (const [test, name] of NAMES) if (path.some((p) => test.test(p))) return name;
    const named = path.filter(Boolean); return `other:${named.at(-1) === 'Scene' || !named.length ? named[0] ?? object.type : named.at(-1)}/${object.name || object.geometry?.name || object.type}`.slice(0, 60);
  };
  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    const calls = info.render.calls, triangles = info.render.triangles;
    raw.call(renderer, camera, scene, geometry, material, object, group);
    if (!book || info.render.calls === calls) return;
    const pass = material.isMeshDepthMaterial || material.isMeshDistanceMaterial ? (camera.right > 100 ? 'shadow far' : 'shadow near') : camera === viewCamera() ? 'main' : object.parent === null || !object.parent ? 'post' : 'other view';
    const key = `${pass}|${pass === 'post' ? 'screen passes' : owner(object)}`, row = book[key] ??= { calls: 0, triangles: 0 };
    row.calls += info.render.calls - calls; row.triangles += info.render.triangles - triangles;
  };
  return { start() { book = {}; }, stop() { const done = book; book = null; return done; } };
}
/** Bytes of every texture and buffer reachable from a scene, as the GPU holds them. */
export function memoryOf(scene) {
  const textures = new Set(), geometries = new Set(); let texture = 0, buffer = 0;
  const held = new Set();   // levels of detail share their vertices: count an array once
  const image = (t) => { if (!t?.isTexture || textures.has(t)) return; textures.add(t); const i = t.image ?? t.source?.data ?? {}, w = i.width ?? 0, h = i.height ?? 0, d = i.depth ?? 1;
    const each = t.isCompressedTexture ? (t.mipmaps ?? []).reduce((s, m) => s + (m.data?.byteLength ?? 0), 0) : w * h * d * (t.type === 1016 ? 8 : t.type === 1015 ? 16 : 4) * (t.generateMipmaps ? 1.333 : 1); texture += each; };
  scene.traverse((o) => {
    if (o.geometry && !geometries.has(o.geometry)) { geometries.add(o.geometry); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) if (a?.array && !held.has(a.array)) { held.add(a.array); buffer += a.array.byteLength; } }
    if (o.instanceMatrix) buffer += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0);
    for (const m of [].concat(o.material ?? [])) { for (const v of Object.values(m)) image(v); for (const u of Object.values(m.uniforms ?? {})) image(u?.value); }
  });
  image(scene.environment); image(scene.background);
  return { textureMB: +(texture / 1048576).toFixed(1), textures: textures.size, bufferMB: +(buffer / 1048576).toFixed(1), geometries: geometries.size };
}
