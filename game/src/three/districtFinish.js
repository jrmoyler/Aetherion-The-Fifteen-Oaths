// What the road districts are made of. The models (tools/blender/districts.py) name the stuff of every part, carry its
// colour and the shade of its corners in the vertices, and lay their UVs in metres with V along the grain. Here each stuff
// gets its surface: grain worked out in the shader, or the scanned brick and roof tiles the settlements use.
import { DoubleSide, FrontSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2 } from 'three';
import { grained } from './stuff.js';
import { translucent } from './flora/leafLight.js';
import { weathered } from './weathering.js';

// grain: [features per metre, depth in metres, mottling]
const STUFF = {
  stone: { grain: [5.5, .02, .5] }, bone: { grain: [9, .004, .24] }, glass: { grain: [1.6, .012, .3] }, skin: { grain: [6, .012, .5] }, velvet: { grain: [26, .004, .34] }, pearl: { grain: [2.2, .004, .16], sheen: true },
  metal: { grain: [9, .0014, .16] }, iron: { grain: [12, .002, .2] }, paper: { grain: [22, .0014, .14] }, water: { grain: [3.2, .03, .2] },
  wood: { grain: [34, .004, .5], fibre: 16, uv: true }, paint: { grain: [30, .0022, .2], fibre: 12, uv: true }, bark: { grain: [15, .02, .75], fibre: 5, uv: true }, cloth: { grain: [46, .0016, .2], fibre: 1.6, uv: true },
};
const OUTDOORS = new Set(['stone', 'bone', 'metal', 'iron', 'wood', 'paint', 'bark', 'cloth']);
/** One stuff on its own, for scenery made in code: vertex colours and UVs in metres, like the districts'. */
export const stuffOf = (name) => { const [metalness, roughness] = { metal: [.9, .38], iron: [.75, .55], cloth: [0, .92], wood: [0, .8], stone: [0, .9], paper: [0, .85] }[name];
  return weathered(grained(new MeshStandardMaterial({ name, vertexColors: true, metalness, roughness, side: DoubleSide }), STUFF[name])); };
const SCANS = { brick: { name: 'castle_brick_01', tile: 2.6, mean: [.26, .2013, .1264] }, tile: { name: 'grey_roof_tiles', tile: 2.2, mean: [.1259, .1133, .0786] } };
const base = (import.meta.env?.BASE_URL ?? './') + 'districts/surfaces/';

function scanned(m, { name, tile, mean }, low) {
  const loader = new TextureLoader(), maps = {}, keep = low ? { map: 'diff' } : { map: 'diff', normalMap: 'nor_gl', roughnessMap: 'arm' }; let gone = false;
  m.onBeforeCompile = (shader) => {
    // Only the light and dark of the scan: the hue is the district's own.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      diffuseColor.rgb *= mix(vec3(1.), texture2D(map, vMapUv).rgb / vec3(${mean.map((v) => v.toFixed(4))}), vec3(.85));
    #endif`);
  };
  m.customProgramCacheKey = () => `district-${name}`; m.normalScale = new Vector2(.9, .9);
  m.addEventListener('dispose', () => { gone = true; for (const t of Object.values(maps)) t.dispose(); });
  return Promise.all(Object.entries(keep).map(([slot, channel]) => loader.loadAsync(`${base}${name}_${channel}.webp`).then((t) => {
    if (gone) { t.dispose(); return; } maps[slot] = t; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.setScalar(1 / tile); t.anisotropy = low ? 2 : 4; if (slot === 'map') t.colorSpace = SRGBColorSpace;
  }))).then(() => { Object.assign(m, maps); m.needsUpdate = true; }).catch(() => { /* the painted colour stands on its own */ });
}

/** Dress a district's materials. Resolves once any scans have arrived. */
export function finishDistrict(root, { low = false } = {}) {
  const seen = new Set(), wait = [];
  root.traverse((mesh) => {
    const m = mesh.isMesh && mesh.material; if (!m) return;
    if (m.name === 'leaves' && low && mesh.geometry.index) mesh.geometry.setDrawRange(0, Math.ceil(mesh.geometry.index.count / 12) * 6);   // sprays are dealt limb by limb; half a crown, thinned from the last limbs, still reads as one
    if (seen.has(m)) return; seen.add(m);
    if (m.name.startsWith('Sculpt')) { m.roughness = Math.max(m.roughness, .6); m.metalness = Math.min(m.metalness, .4); return; }
    m.side = m.name === 'stone' || m.name === 'brick' ? FrontSide : DoubleSide;
    if (m.name === 'Candlelight') {
      // Lit from within, in the colour of its own glass.
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .25 + 1.6 * vColor.rgb;'); }; m.customProgramCacheKey = () => 'district-light';
    } else if (m.name === 'leaves') {
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal * sign(objectNormal.y + .001) + vec3(0., .55, 0.));');
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .9 + .28 * smoothstep(0., .9, vLeaf.y) - .3 * (1. - smoothstep(.015, .05, abs(vLeaf.x - .5)));').replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;').replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', '')
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .06;');
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = fract(uv);');
      }; m.customProgramCacheKey = () => 'district-leaves';
      // Midrib and side veins stay dark where the blade between them lets the sun through.
      translucent(m, { through: .9, yellow: .7, veins: 'max(1. - smoothstep(.015, .07, abs(vLeaf.x - .5)), .6 * (1. - smoothstep(.06, .2, abs(fract(vLeaf.y * 6. + abs(vLeaf.x - .5) * 3.) - .5))))' });
    } else if (SCANS[m.name]) { wait.push(scanned(m, SCANS[m.name], low)); weathered(m); }
    else if (STUFF[m.name]) { grained(m, STUFF[m.name]); if (OUTDOORS.has(m.name)) weathered(m); }
  });
  return Promise.all(wait);
}
