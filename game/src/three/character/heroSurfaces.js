// Companion masks for the painted, single-texture hero rigs. Keep the GLBs
// immutable and give every live body its own material and weather response.
import { DataTexture, TextureLoader } from 'three';
import { smoothPortrait } from './portraitNormals.js';
import { fitPortrait } from './portrait.js';
import { scatterSkin } from './heroSkin.js';
import { withRelief } from './heroRelief.js';
import { probeRim, withRim } from '../char-material-rim.js';

// Matches the author's dry factor. Binding it up front prevents a second
// shader compile when a streamed map arrives in the middle of a camera pan.
const dry = new DataTexture(new Uint8Array([255, 209, 0, 255]), 1, 1);
dry.needsUpdate = true;
const loader = new TextureLoader();
const live = new Map();

function assign(material, map) {
  material.aoMap = material.roughnessMap = material.metalnessMap = map;
}

/** Share one picture between every hero that wears it. `take(map)` binds it, and is given null when the material goes. */
function request(url, material, load, take = map => assign(material, map ?? dry)) {
  let entry = live.get(url);
  if (!entry) {
    entry = { users: new Map() };
    live.set(url, entry);
    entry.ready = Promise.resolve().then(() => load(url)).then(texture => {
      if (!entry.users.size) { texture.dispose(); return false; }
      texture.flipY = false;
      entry.texture = texture;
      for (const bind of entry.users.values()) bind(texture);
      return true;
    }, () => {
      // Old offline caches can contain only the GLB. Keep the painted hero
      // and its dry factor, and allow a future spawn to try the map again.
      if (live.get(url) === entry) live.delete(url);
      return false;
    });
  }
  entry.users.set(material, take);
  if (entry.texture) take(entry.texture);
  material.addEventListener('dispose', function release() {
    material.removeEventListener('dispose', release);
    entry.users.delete(material);
    take(null);
    if (entry.users.size) return;
    if (live.get(url) === entry) live.delete(url);
    entry.texture?.dispose();
  });
  return entry.ready;
}

// Wicking darkens the hem more than the chest. Use rest height so the
// tide mark follows the garment through rolls, steps and upper-body casts.
export function weatherCloth(m, wet = { value: 0 }) {
  const prior = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prior.call(m, shader, renderer);
    shader.uniforms.costumeRain = wet;
    shader.vertexShader = 'varying float restHeight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nrestHeight = position.y;');
    shader.fragmentShader = 'varying float restHeight; uniform float costumeRain;\n' + shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float boot = 1.-smoothstep(.09,.39,restHeight);
        float film = clamp(costumeRain*(.51+.31*boot+.15*metalnessFactor),0.,1.);
        diffuseColor.rgb *= 1.-film*.22*(1.-metalnessFactor);
        roughnessFactor = mix(roughnessFactor,min(.23,roughnessFactor),film);
        // A wet highlight breaks first along the metal embroidery and fittings.
        float burnish = smoothstep(.48, .9, metalnessFactor);
        roughnessFactor = mix(roughnessFactor, max(.16, roughnessFactor * .74), burnish);`);
  };
  m.customProgramCacheKey = () => key() + '|wicking';
  m.needsUpdate = true;
}

// Phones stream only their own 512² mask and, for exposed faces, the shared atlas; the relief map is for everyone else.
// Nearby remote heroes opt in after visibility and animation budgets are known.
export function fitHeroSurfaces(body, url, wet, local, compact, load = path => loader.loadAsync(path)) {
  const match = url.match(/\/characters\/(oath-\d{2}-(?:ninja|sorcerer))\.glb$/);
  if (!match) return;
  const mesh = body.meshes.find(m => m.isSkinnedMesh && m.material.name === match[1]);
  const m = mesh?.material;
  if (!m?.map || m.aoMap || m.roughnessMap || m.metalnessMap || m.normalMap) return;
  mesh.geometry = smoothPortrait(mesh.geometry);
  probeRim(mesh);
  withRim(m);
  weatherCloth(m, wet);
  if (compact && !local) return;
  const loadPortrait = fitPortrait(m, match[1], body.animator);
  const relief = compact ? null : withRelief(m);
  if (!compact) scatterSkin(mesh, Boolean(loadPortrait));
  assign(m, dry);
  m.roughness = m.metalness = 1;
  m.aoMapIntensity = .76;
  const path = suffix => url.replace(match[0], '/characters/surfaces/' + match[1] + suffix + '.webp');
  body.loadSurface = () => {
    body.loadSurface = null;
    body.surfaceReady = Promise.all([request(path(''), m, load), loadPortrait?.(), relief && request(path('-normal'), m, load, relief)]).then(([surface]) => surface);
  };
  if (local) body.loadSurface();
}
