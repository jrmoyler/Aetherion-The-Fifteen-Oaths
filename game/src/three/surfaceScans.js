// Bake the shipped Poly Haven scans into the existing surface atlases. Keep the
// oath's pigment, mortar courses and joints. There is no extra GPU sampler, draw
// or startup gate. A missing map leaves the painted tile completely intact.
const scans = new Map();
const base = (import.meta.env?.BASE_URL ?? './') + 'assets/estates/';
const byte = x => Math.max(0, Math.min(255, Math.round(x)));

async function readScan(name, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, -1, 0, size); // DataTextures start in the lower left.
  // Decode one channel at a time, especially on memory-limited iOS devices.
  async function pixels(channel) {
    const image = new Image();
    image.src = base + name + '-' + channel + '.webp';
    await image.decode();
    g.drawImage(image, 0, 0, size, size);
    return g.getImageData(0, 0, size, size).data;
  }
  try {
    return packScan(await pixels('base'), await pixels('normal'), await pixels('arm'));
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// Store relative luminance with occlusion, signed tangent detail and roughness
// in four bytes per pixel. Average out the scan's original colour cast.
export function packScan(base, normal, arm) {
  const packed = new Uint8Array(base.length);
  let sum = 0;
  for (let i = 0; i < base.length; i += 4) {
    packed[i] = (base[i] + 2 * base[i + 1] + base[i + 2]) * .25;
    sum += packed[i];
    packed[i + 1] = normal[i];
    packed[i + 2] = normal[i + 1];
    packed[i + 3] = arm[i + 1];
  }
  const gain = 128 * base.length / (4 * Math.max(1, sum));
  for (let i = 0; i < base.length; i += 4)
    packed[i] = byte(packed[i] * gain * (.5 + .5 * arm[i] / 255));
  return packed;
}

export function bakeScan(scan, colour, normal, rough, weight, offset = 0) {
  // Terrain packs XY, AO, roughness. Architecture uses full XYZ + a separate map.
  for (let i = 0, j = offset; i < scan.length; i += 4, j += 4) {
    const tint = 1 + weight * (scan[i] / 128 - 1);
    for (let c = 0; c < 3; c++) colour[j + c] = byte(colour[j + c] * tint);
    const x = normal[j] - 127.5 + weight * (scan[i + 1] - 128);
    const y = normal[j + 1] - 127.5 + weight * (scan[i + 2] - 128);
    const z = rough ? normal[j + 2] - 127.5 : 0;
    const k = 127.5 / Math.max(rough ? 1 : 127.5, Math.sqrt(x*x + y*y + z*z));
    normal[j] = byte(127.5 + k*x);
    normal[j + 1] = byte(127.5 + k*y);
    if (rough) {
      normal[j + 2] = byte(127.5 + k*z);
      rough[j] = rough[j + 1] = rough[j + 2] = byte(rough[j + 1] * (1 - weight) + scan[i + 3] * weight);
    } else {
      normal[j + 3] = byte(normal[j + 3] * (1 - weight) + scan[i + 3] * weight);
    }
  }
}

export function detailSurface(name, colour, normal, rough, weight, layer = 0) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  const size = colour.image.width;
  const key = name + size;
  if (!scans.has(key)) scans.set(key, readScan(name, size).catch(() => null));
  scans.get(key).then(scan => {
    if (!scan) return;
    bakeScan(scan, colour.image.data, normal.image.data, rough?.image.data, weight, layer * scan.length);
    colour.needsUpdate = normal.needsUpdate = true;
    if (rough) rough.needsUpdate = true;
  });
}
