// Metric UV tiles for the socketed Blender sets and the sculpted body details.
// Shared with every instance. Actors only own the tint and material, like GLB maps.
import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace,
} from 'three';
import { withRim } from './char-material-rim.js';

const tiles = new Map();
const size = 128;
const tau = 2 * Math.PI;
const byte = v => Math.round(Math.min(1, Math.max(0, v)) * 255);

function texture(bytes, period, srgb = false) {
  const t = new DataTexture(bytes, size, size);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(1 / period, 1 / period);
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Opposing shuttle paths, chased lines, growth rings and mineral banding.
// The same signal drives reflectance, local slope and pigment in each finish.
function makeTile(kind) {
  const count = size * size;
  const height = new Float32Array(count);
  const albedo = new Uint8Array(count * 4), orm = new Uint8Array(count * 4), normal = new Uint8Array(count * 4);
  const cloth = kind === 'weave', jewel = kind === 'inlay', horn = kind === 'horn';
  let seed = 63983;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, offset = i * 4;
    const u = tau * x / size, v = tau * y / size;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = seed / 4294967296 - .5;
    const wave = Math.sin(2 * u + Math.sin(3 * v)) * Math.cos(2 * v + Math.sin(3 * u));
    let tone, rough, metal;
    if (cloth) {
      const twill = Math.cos(32 * u) * Math.cos(32 * v);
      const rib = Math.abs(Math.sin(2 * u) + Math.sin(2 * v));
      const braid = Math.exp(-90 * (rib - .28) ** 2) + .48 * Math.exp(-80 * (rib - .62) ** 2);
      height[i] = .12 * twill + .24 * braid + grain * .06;
      tone = .81 + braid * .17 + .06 * twill + .044 * wave;
      rough = .82 - .26 * braid + .07 * grain;
      metal = 0;
    } else if (kind === 'wood' || kind === 'rock') {
      const bark = kind === 'wood';
      const bed = bark ? 8 * u + Math.sin(v) + 2 * wave : 4 * v + u + 6 * wave;
      const seam = Math.pow(.5 + .5 * Math.cos(bed), 7);
      height[i] = .17 * wave - .3 * seam + .15 * grain;
      tone = .87 + .09 * wave - .19 * seam + .11 * grain;
      rough = .77 + .12 * seam + .12 * grain;
      metal = 0;
    } else if (horn) {
      // Laminae in keratin follow a slower undulating growth line.
      const rings = Math.sin(12 * v + 4 * wave + Math.sin(u));
      const ridge = Math.pow(.5 + .5 * rings, 5);
      height[i] = .12 * ridge + .033 * grain;
      tone = .88 + .09 * wave - .095 * ridge + .07 * grain;
      rough = .44 + .14 * ridge + .06 * grain;
      metal = 0;
    } else if (jewel) {
      const vein = Math.sin(4 * u + v + 3 * wave);
      height[i] = .05 * wave + .015 * vein;
      tone = .79 + .12 * vein + .08 * wave;
      rough = .17 + .06 * wave + .04 * grain;
      metal = .08;
    } else {
      const groove = Math.exp(-26 * Math.sin(4 * u + 3 * Math.sin(2 * v)) ** 2);
      const brushed = Math.cos(41 * v + Math.sin(5 * u));
      height[i] = -.11 * groove + .063 * grain + .032 * brushed;
      tone = .90 - .24 * groove + .065 * wave + .07 * grain;
      rough = .34 + .18 * groove + .09 * grain + .055 * brushed;
      metal = .82 - .33 * groove;
    }
    albedo[offset] = albedo[offset + 1] = albedo[offset + 2] = byte(tone);
    orm[offset] = byte(.78 + height[i] * .48);
    orm[offset + 1] = byte(rough);
    orm[offset + 2] = byte(metal);
    albedo[offset + 3] = orm[offset + 3] = 255;
  }
  const h = (x, y) => height[(y + size) % size * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const offset = (y * size + x) * 4;
    const dx = h(x - 1, y) - h(x + 1, y), dy = h(x, y - 1) - h(x, y + 1);
    const s = .5 / Math.hypot(dx, dy, 1);
    normal[offset] = byte(.5 + s * dx);
    normal[offset + 1] = byte(.5 + s * dy);
    normal[offset + 2] = byte(.5 + s);
    normal[offset + 3] = 255;
  }
  const period = { weave: .155, inlay: .069, horn: .246, wood: .54, rock: .91, ormolu: .124 }[kind];
  const packed = texture(orm, period);
  return {
    map: texture(albedo, period, true), normalMap: texture(normal, period),
    aoMap: packed, metalnessMap: packed, roughnessMap: packed,
  };
}

export function applyFinish(m, kind, color) {
  if (!color) return;
  m.color.copy(color);
  const key = kind === 'iron' ? 'ormolu' : kind === 'crystal' ? 'horn' : kind;
  if (!tiles.has(key)) tiles.set(key, makeTile(key));
  Object.assign(m, tiles.get(key));
  m.aoMapIntensity = .5;
  if (kind === 'iron') m.normalScale.setScalar(1.45);
  m.metalness = 1;
  m.roughness = kind === 'crystal' ? .61 : 1;
  if (kind === 'inlay') {
    m.emissiveMap = m.map;
    m.emissive.copy(color);
    // Small jewels: lit, but kept well below the bloom threshold so they read as stones, not lamps.
    m.emissiveIntensity = .5;
  }
  withRim(m);
}
