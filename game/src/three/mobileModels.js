// Mobile GLBs share the authored mesh, rig, animation clips and texture coordinates.
// Reduce only the decoded copies, before any character can upload them to WebGL.
export function textureLimit(url) {
  return /\/characters\/oath-\d+-\w+\.glb$|\/creatures\/bosses\//.test(url) ? 1024 : 512;
}

function resources(scene) {
  const geometries = new Set(), maps = new Set();
  scene.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    for (const mat of [node.material].flat()) {
      if (!mat) continue;
      for (const value of Object.values(mat)) if (value?.isTexture) maps.add(value);
    }
  });
  return { geometries, maps };
}

async function resizeImage(image, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return image;
  try { g.drawImage(image, 0, 0, width, height); }
  catch { canvas.width = canvas.height = 1; return image; }
  if (!globalThis.createImageBitmap) return canvas;
  try {
    const result = await createImageBitmap(canvas, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    canvas.width = canvas.height = 1;
    return result;
  } catch { return canvas; }
}

export async function fitMaps(maps, limit, resize = resizeImage) {
  // One image can back independent samplers, e.g. roughness and metalness.
  const sources = new Map();
  for (const map of maps) {
    const image = map.image;
    if (!image || image.data || !(Math.max(image.width, image.height) > limit)) continue;
    if (!sources.has(image)) sources.set(image, []);
    sources.get(image).push(map);
  }
  for (const [image, textures] of sources) {
    const ratio = limit / Math.max(image.width, image.height);
    const size = axis => Math.max(1, Math.round(axis * ratio));
    const scaled = await resize(image, size(image.width), size(image.height));
    if (scaled === image) continue;
    for (const texture of textures) { texture.image = scaled; texture.needsUpdate = true; }
    image.close?.();
  }
}

// Limit simultaneous decode peaks when a new group of actors enters interest.
// Keep in-flight requests coalesced. The idle cache holds only the last few rigs.
export function createModelQueue(capacity = 3) {
  const recent = new Map(), pending = new Map(), live = new Map();
  function cache(url, model) {
    recent.delete(url); recent.set(url, model);
    if (recent.size <= capacity) return;
    const [key, retired] = recent.entries().next().value;
    recent.delete(key);
    const { maps, geometries } = resources(retired.scene);
    for (const asset of [...maps, ...geometries]) asset.dispose();
  }
  let tail = Promise.resolve();
  return function acquire(url, load) {
    if (pending.has(url)) return pending.get(url);
    if (live.has(url)) return Promise.resolve(live.get(url));
    if (recent.has(url)) {
      const entry = recent.get(url);
      recent.delete(url); recent.set(url, entry);
      return Promise.resolve(entry);
    }
    const task = tail.then(async () => {
      const model = await load();
      await fitMaps(resources(model.scene).maps, textureLimit(url));
      // Cloned rigs still reference the GLB's geometry and maps. Evict only
      // idle entries, or walking between crowded zones can re-upload a live
      // hero every time a new creature appears.
      let users = 0;
      model.retainBody = () => {
        users++;
        if (recent.get(url) === model) recent.delete(url);
        live.set(url, model);
        let released = false;
        return () => {
          if (released) return;
          released = true;
          if (--users || live.get(url) !== model) return;
          live.delete(url);
          cache(url, model);
        };
      };
      cache(url, model);
      return model;
    }).finally(() => pending.delete(url));
    pending.set(url, task);
    tail = task.catch(() => {});
    return task;
  };
}
export const loadMobileModel = createModelQueue();
