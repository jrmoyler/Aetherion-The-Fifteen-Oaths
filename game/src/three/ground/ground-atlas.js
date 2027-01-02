// The ground around the player as textures: height, growth and colour, 1.25 m per texel, wrapped every eight tiles.
// Terrain tiles write themselves in as they are built; grass stands on it and water reads its own depth from it.
import * as THREE from 'three';
export const ATLAS = Object.freeze({ size: 1024, texel: 1.25, tile: 160 });
const N = ATLAS.size, PER = 128;

export function createGroundAtlas() {
  // r: ground height in metres, g: how thickly it is grown (0..1) plus the height of that growth in decimetres * 2.
  const height = new Float32Array(N * N * 2).fill(-60), colour = new Uint8Array(N * N * 4);
  const make = (data, format, type) => { const t = new THREE.DataTexture(data, N, N, format, type); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const tHeight = make(height, THREE.RGFormat, THREE.FloatType), tColour = make(colour, THREE.RGBAFormat, THREE.UnsignedByteType); tColour.magFilter = tColour.minFilter = THREE.LinearFilter;
  let whole = true; const version = { value: 0 };
  const coarse = { value: null }, coarseSpan = { value: 5800 };
  return {
    uniforms: { uGroundHeight: { value: tHeight }, uGroundColour: { value: tColour }, uGroundFar: coarse, uGroundFarSpan: coarseSpan },
    version,
    /** Write one tile. `res` quads per side; arrays are indexed row by row, z then x, as PlaneGeometry lays them out. */
    write(ix, iz, res, heights, growth, blades, colours) {
      const step = PER / res, row0 = ((iz * PER) % N + N) % N, col0 = ((ix * PER) % N + N) % N, w = res + 1;
      for (let j = 0; j < PER; j++) for (let i = 0; i < PER; i++) {
        const u = i / step, v = j / step, a = Math.floor(u), b = Math.floor(v), fx = u - a, fz = v - b, at = b * w + a;
        const lerp = (list, stride, k) => { const p = list[at * stride + k]; if (!fx && !fz) return p; const q = list[(at + 1) * stride + k] ?? p, r = list[(at + w) * stride + k] ?? p, s = list[(at + w + 1) * stride + k] ?? p; return (p * (1 - fx) + q * fx) * (1 - fz) + (r * (1 - fx) + s * fx) * fz; };
        const o = (row0 + j) * N + col0 + i;
        height[o * 2] = lerp(heights, 1, 0); height[o * 2 + 1] = Math.min(.99, lerp(growth, 1, 0)) + Math.floor(lerp(blades, 1, 0) * 20);
        for (let k = 0; k < 3; k++) colour[o * 4 + k] = 255 * Math.sqrt(Math.max(0, Math.min(1, lerp(colours, 3, k)))); colour[o * 4 + 3] = 255 * Math.min(1, lerp(growth, 1, 0));
      }
      if (!whole) for (let j = 0; j < PER; j++) { const at = ((row0 + j) * N + col0); tHeight.addUpdateRange(at * 4, PER * 4); /* three counts four to a texel here, whatever the format */ tColour.addUpdateRange(at * 4, PER * 4); }
      tHeight.needsUpdate = tColour.needsUpdate = true; version.value++;
      tHeight.onUpdate = () => { whole = false; };
    },
    /** The coarse continent, for water beyond the resident tiles. */
    setFar(heights, res, span) {
      const t = new THREE.DataTexture(new Float32Array(heights), res + 1, res + 1, THREE.RedFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; coarse.value = t; coarseSpan.value = span;
    },
    heightAt(x, z) { const i = Math.floor(x / ATLAS.texel), j = Math.floor(z / ATLAS.texel); return height[((j % N + N) % N * N + (i % N + N) % N) * 2]; },
    dispose() { tHeight.dispose(); tColour.dispose(); coarse.value?.dispose(); },
  };
}

/** Ground height exactly as the terrain triangles draw it, so nothing standing on it floats or sinks. */
export const ATLAS_GLSL = /* glsl */`
uniform highp sampler2D uGroundHeight, uGroundColour;
vec2 atlasTexel(ivec2 p) { return texelFetch(uGroundHeight, p & ${N - 1}, 0).rg; }
vec2 atlasSlope; // of the ground last asked for, eased across the seams of its triangles
vec3 atlasGround(vec2 xz) { // height, growth, blade height
  vec2 p = xz / ${ATLAS.texel}, f = fract(p); ivec2 i = ivec2(floor(p));
  vec2 b = atlasTexel(i + ivec2(0, 1)), d = atlasTexel(i + ivec2(1, 0)); float h;
  vec2 a = atlasTexel(i); float c = atlasTexel(i + 1).r; atlasSlope = vec2(mix(d.r - a.r, c - b.r, f.y), mix(b.r - a.r, c - d.r, f.x)) / ${ATLAS.texel};
  if (f.x + f.y < 1.) h = a.r + f.x * (d.r - a.r) + f.y * (b.r - a.r);
  else h = c + (1. - f.x) * (b.r - c) + (1. - f.y) * (d.r - c);
  return vec3(h, fract(a.g), floor(a.g) * .05);
}
vec3 atlasColour(vec2 xz) { vec3 c = texture2D(uGroundColour, xz / ${(ATLAS.texel * N).toFixed(1)} + ${(.5 / N).toFixed(7)}).rgb; return c * c; }`;
