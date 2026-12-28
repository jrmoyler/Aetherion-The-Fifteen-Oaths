// What the painted heroes feel like to the light: relief from their own normal map, and up close the thread, grain or
// pores of whatever each part is made of. The maps are baked by tools/characters/bake_surfaces.py.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, Vector2 } from 'three';

/** Until the real map arrives. Bound up front, so that its arrival compiles nothing. */
export const FLAT = new DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); FLAT.needsUpdate = true;

const SIZE = 128;
/** One small tile, made once: thread slopes in red and green, grain slopes in blue and alpha. It repeats without a seam. */
export function detailPixels(size = SIZE) {
  const weave = new Float32Array(size * size), grain = new Float32Array(size * size), wave = 2 * Math.PI / size;
  // Cells for leather and pores: distance to the nearest of a jittered lattice that wraps.
  const cells = 16, step = size / cells, spot = (i, j, k) => { const n = Math.sin(((i + cells) % cells) * 127.1 + ((j + cells) % cells) * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Plain weave: 16 threads each way, over and under in turn.
    const u = x * wave * 8, v = y * wave * 8, over = Math.sin(u) * Math.sin(v) > 0;
    weave[y * size + x] = (over ? Math.abs(Math.sin(u)) * (.6 + .4 * Math.abs(Math.sin(v))) : Math.abs(Math.sin(v)) * (.6 + .4 * Math.abs(Math.sin(u)))) + .12 * Math.sin((x * 3 + y) * wave) * Math.sin((y * 2 - x) * wave);
    let near = 9, next = 9; const cx = Math.floor(x / step), cy = Math.floor(y / step);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const d = Math.hypot(cx + i + spot(cx + i, cy + j, 0) - x / step, cy + j + spot(cx + i, cy + j, 1) - y / step); if (d < near) { next = near; near = d; } else if (d < next) next = d; }
    grain[y * size + x] = Math.min(1, (next - near) * 2.2);
  }
  const out = new Uint8Array(size * size * 4), at = (a, x, y) => a[((y + size) % size) * size + (x + size) % size], pack = (d) => Math.max(0, Math.min(255, Math.round(128 + d * 127)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) [weave, grain].forEach((a, k) => { const o = (y * size + x) * 4 + k * 2; out[o] = pack((at(a, x - 1, y) - at(a, x + 1, y)) * .5); out[o + 1] = pack((at(a, x, y - 1) - at(a, x, y + 1)) * .5); });
  return out;
}
let tile = null;
function detail() {
  if (tile) return tile;
  tile = new DataTexture(detailPixels(), SIZE, SIZE); tile.wrapS = tile.wrapT = RepeatWrapping; tile.magFilter = LinearFilter; tile.minFilter = LinearMipmapLinearFilter;
  tile.generateMipmaps = true; tile.anisotropy = 4; tile.colorSpace = NoColorSpace; tile.needsUpdate = true; return tile;
}

// The tile is laid on the resting body from its three sides, so no seam of the atlas cuts a thread. Its slopes are turned
// into view space by the rest position's own change across the screen, which follows every pose.
const DETAIL = /* glsl */`
#ifdef HERO_PORTRAIT
  normal = normalize(mix(normal, nonPerturbedNormal, skinWeight)); // the plate over the face is a photograph: its brows are not ridges
#endif
{
  vec3 px = dFdx(vRest), py = dFdy(vRest); float near = 1. - smoothstep(.0016, .0048, max(length(px), length(py)));
  if (near > .01) {
    vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition), face = cross(px, py); face /= max(length(face), 1e-12);
    vec3 side = pow(abs(face), vec3(6.)); side /= side.x + side.y + side.z;
    float metal = metalnessFactor, flesh = 0., hide = (1. - smoothstep(.6, .74, roughnessFactor)) * (1. - metal);
    #ifdef HERO_SKIN
      flesh = heroFlesh(diffuseColor.rgb);
    #endif
    // Threads 1.6 mm apart, leather creased every 5 mm, pores a fifth of that; hair, polished metal and glass keep their gloss.
    float smoothPart = (1. - smoothstep(.45, .53, roughnessFactor)) * (1. - flesh), scale = 40., amount = near * mix(.32, mix(.42, .16, flesh), hide) * (1. - .96 * max(smoothPart, metal));
    // Choosing thread or grain is a hard switch: a blend of two scales is neither.
    bool grain = hide > .5; if (grain) scale = flesh > .5 ? 60. : 13.;
    vec4 a = texture2D(heroDetail, vRest.zy * scale), b = texture2D(heroDetail, vRest.xz * scale), c = texture2D(heroDetail, vRest.xy * scale);
    vec2 sa = (grain ? a.ba : a.rg) - .502, sb = (grain ? b.ba : b.rg) - .502, sc = (grain ? c.ba : c.rg) - .502;
    vec3 slope = 2. * (vec3(0., sa.y, sa.x) * side.x + vec3(sb.x, 0., sb.y) * side.y + vec3(sc.x, sc.y, 0.) * side.z);
    // d(height)/d(screen), then the usual surface gradient.
    vec3 r1 = cross(vy, normal), r2 = cross(normal, vx); float det = dot(vx, r1);
    vec2 fall = vec2(dot(slope, px), dot(slope, py)); vec3 lean = sign(det) * (fall.x * r1 + fall.y * r2) / max(abs(det), 1e-12);
    normal = normalize(normal + lean * amount);
  }
}`;

// The painter shaded the metal. What a mirror needs is the metal's own colour, which is a good deal paler.
const LUSTRE = /* glsl */`
diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.9 + .035, vec3(.95)), clamp(metalnessFactor * 1.3, 0., 1.));
`;

/** Bind the relief to a hero material. Returns the function that takes the loaded map. */
export function withRelief(material) {
  material.normalMap = FLAT; material.normalScale = new Vector2(1, 1);
  const prior = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer); shader.uniforms.heroDetail = { value: detail() };
    shader.vertexShader = `varying vec3 vRest;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')}`;
    shader.fragmentShader = `varying vec3 vRest; uniform sampler2D heroDetail;\n${shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${LUSTRE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${DETAIL}`)}`;
  };
  material.customProgramCacheKey = () => `${key()}|hero-relief`; material.needsUpdate = true;
  return (map) => { material.normalMap = map ?? FLAT; };
}
