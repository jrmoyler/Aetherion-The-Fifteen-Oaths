// Places Biome Triad's ground shader and water under Aetherion's realms.
//
// biome-ground.generated.js holds the source code untouched: terrainMaterial(d), makeWater(...) and, per world, the
// `detail` settings and the colour and kind functions its terrain was built with. This file is the thin part:
//   - one terrain material for the whole continent, with the per-world settings looked up per triangle by realm,
//   - each realm's vertices coloured by its world's colour function, run against Aetherion's own heights and slopes,
//   - Aetherion's road, plaza and lava masks and its surface-state layer wired into that shader,
//   - the sea and the marsh pool made by makeWater with the look of the realm the player stands in.
import * as THREE from 'three';
import { BIOME_RELIEF, BIOME_RELIEF_SPAN, BIOMES, SEA_LEVEL, MARSH_LEVEL, MARSH_RADIUS, waterLevelAt, heightAt } from '@shared/terrain.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { WORLD_GROUND, RELIEF_WINDOW, terrainMaterial as biomeTerrainMaterial, WIND, VU, SURF_GLSL } from './biome-ground.generated.js';
import { REALM_WORLD } from './realmAir.js';
import { surfaceUniforms } from './surfaceState.js';
import { createWaterBody } from './ground/water.js';
import { patternOf } from './ground/pattern.js';
import { fieldGlow, growthUniforms } from './ground/shade.js';
import { groundLayers, GROUND_GLSL, GROUND_COLOUR, REALM_SOIL, SPAN } from './ground/ground-layers.js';

/** Realm biomes in a fixed order: the index is what each terrain vertex carries to pick its world's shader settings. */
export const REALM_ORDER = Object.freeze(Object.keys(REALM_WORLD));
const REALM_INDEX = Object.freeze(Object.fromEntries(REALM_ORDER.map((biome, index) => [biome, index])));
const DEFAULTS = { rock: [0.42, 0.38, 0.34], rockLo: 0.3, bump: 14, ripple: 0, wet: 0.5, foam: 0, caustic: 0, rows: 0, grain: 1, snow: 0, glow: 0, glowCol: [1.0, 0.32, 0.06], strata: 1, band: [0, 0] };
// Worlds that keep no open water of their own borrow the water of the world closest in climate.
const WATER_FALLBACK = { volcano: 'arctic', taiga: 'arctic', alpine: 'arctic', canyon: 'egypt', haven: 'ruins' };
const MARSH_CENTRE = OATH_BY_ID['oath-08'].center;

/** The ground of a realm: its Biome Triad world, that world's shader settings, and whether its colour function is used. */
export function realmGround(biome) {
  const world = REALM_WORLD[biome], ground = WORLD_GROUND[world];
  if (!ground) return null;
  const window = RELIEF_WINDOW[biome];
  // The colour function reads world positions, so it is only run where the realm's landforms came from the same world.
  const painted = Boolean(ground.paint) && window?.[0] === world;
  return { biome, world, index: REALM_INDEX[biome], detail: { ...DEFAULTS, ...ground.detail }, painted, window: painted ? window : null };
}
/** The look of a realm's open water: { color, distortion, scale, alpha } from its world's largest makeWater call. */
export function realmWaterLook(biome) {
  const world = REALM_WORLD[biome], own = WORLD_GROUND[world]?.waters ?? [];
  const list = own.some((w) => w.size >= 100) ? own : WORLD_GROUND[WATER_FALLBACK[world]]?.waters ?? own;
  const pick = [...list].sort((a, b) => b.size - a.size)[0];
  return pick ? { color: pick.color, distortion: pick.distortion ?? 2.5, scale: pick.scale ?? 3, alpha: pick.alpha ?? 1, world: own.includes(pick) ? world : WATER_FALLBACK[world] } : null;
}

// --- vertex colour ---------------------------------------------------------------------------------------
const painters = new Map(), broken = new Set();
function painterOf(world) {
  if (!painters.has(world)) {
    let made = null;
    try { made = WORLD_GROUND[world].paint(); } catch (error) { console.warn(`[ground] ${world} colour code did not start`, error); }
    painters.set(world, made);
  }
  return painters.get(world);
}
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Water level under a point: the marsh pool stands above the sea. */
export { waterLevelAt };
const grounds = Object.fromEntries(REALM_ORDER.map((biome) => [biome, realmGround(biome)]));
/**
 * Colours one terrain vertex with its world's colour function.
 * `region` is regionAt(x, z); `h` the ground height; `up` the y of the ground normal; `lava` Aetherion's lava mask.
 * Returns { index, kind } for the vertex attributes, with `painted` false when the caller must colour it itself.
 */
export function paintGround(colour, region, x, z, h, up, lava = 0, out = { index: 0, kind: 0, painted: false }) {
  const ground = grounds[region.biome];
  out.index = ground?.index ?? 0; out.kind = 0; out.painted = false;
  // Molten channels are Aetherion's: the crust beside them takes the source's glowing-crack look (kind 1.2 .. 2).
  if (lava > .02) out.kind = 1.2 + .8 * Math.max(0, Math.min(1, lava) - .7) / .3;
  if (!ground?.painted || broken.has(ground.world)) return out;
  const paint = painterOf(ground.world);
  if (!paint) { broken.add(ground.world); return out; }
  const [, wx, wz, span] = ground.window, scale = span / BIOME_RELIEF_SPAN, relief = BIOME_RELIEF[region.biome], shape = BIOMES[region.biome];
  const sx = wx + (x - region.center[0]) * scale, sz = wz + (z - region.center[1]) * scale;
  // Height the colour code sees: metres above the local water at the shore, rising to the height the same landform
  // has in the source world where that world is taller (its snow lines, strata and ice sit where it drew them).
  const above = h - waterLevelAt(x, z), source = relief.sourceMedian + (h - shape.base) / shape.amp * relief.reach;
  const y = above <= 0 ? above : above + smooth(above, 3, 14) * Math.max(0, source - above);
  try {
    paint.color(colour, sx, y, sz, up);
    // Crop rows (1) and ice (3) come from the world; its own lava lobes (between 1.2 and 2.5) are not Aetherion's lava.
    const kind = paint.kind ? Number(paint.kind(sx, y, sz, up)) || 0 : 0;
    if (kind > 2.5 || (kind > .5 && kind < 1.2)) out.kind = Math.max(out.kind, kind);
    out.painted = Number.isFinite(colour.r + colour.g + colour.b);
    // The source draws its cream sandstone as thin beds in tall walls. On the long banks here the same bed covers a whole
    // slope and reads as snow in the desert: past a mid tone it turns to the sand it weathers into.
    if (region.biome === 'canyon') { const pale = smooth((colour.r + colour.g + colour.b) / 3, .24, .5) * .72; colour.r += (.5 - colour.r) * pale; colour.g += (.285 - colour.g) * pale; colour.b += (.15 - colour.b) * pale; }
  } catch (error) { broken.add(ground.world); console.warn(`[ground] ${ground.world} colour code failed`, error); }
  return out;
}

// --- the ground shader -----------------------------------------------------------------------------------
const N = REALM_ORDER.length;
// Aetherion's surface-state window (wet, snow or ice, scorch, burn) answered through the source's surfAt().
const SURFACE_BRIDGE = `
uniform sampler2D uSurfaceMap; uniform vec4 uSurfaceRect, uSurfaceAmbient;
void surfAt(vec3 wp, out vec4 A, out vec4 B){
  vec2 uv = (wp.xz - uSurfaceRect.xy)*uSurfaceRect.zw; vec4 s = uSurfaceAmbient;
  if (uSurfaceRect.z > 0.0 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0)
    s = texture2D(uSurfaceMap, uv + (vec2(tvn(wp.xz*0.9), tvn(wp.zx*0.9 + 7.0)) - 0.5)*uSurfaceRect.zw*2.4);
  A = vec4(s.r, s.g, 0.0, s.b); B = vec4(s.a, 0.0, 0.0, 0.0);
}
`;
// Where a realm's crags (ground/cliff.js) are cut from a stone of their own, its cliffs and stacks are the same stone.
const CLIFFS = { coast: { rock: [.74, .71, .64], rows: 0, strata: .35 } };
const PER_REALM = `
varying vec3 vGroundMask; varying float vTrueY; flat varying float vBtRealm;
// The road's worn edge: paving in the middle, trodden earth beside it, and grass biting in from the verge.
float trackAt(vec2 at) { float ragged = sin(at.x * .83 + sin(at.y * .61) * 1.9) * .026 + sin(at.y * 1.9 + at.x * 1.3) * .014 + sin(at.x * 4.7 - at.y * 3.9) * .008; return smoothstep(.62, .83, vGroundMask.x + ragged); }
uniform vec4 uBtRock[${N}], uBtTD[${N}]; uniform vec3 uBtTE[${N}], uBtTF[${N}], uBtGlow[${N}]; uniform vec2 uBtTB[${N}];
#define uRock uBtRock[int(vBtRealm + 0.5)]
#define uTD uBtTD[int(vBtRealm + 0.5)]
#define uTE uBtTE[int(vBtRealm + 0.5)]
#define uTF uBtTF[int(vBtRealm + 0.5)]
#define uTB uBtTB[int(vBtRealm + 0.5)]
#define uGlowC uBtGlow[int(vBtRealm + 0.5)]
`;
/**
 * The continent's terrain material: Biome Triad's terrainMaterial with its settings chosen per realm.
 * Geometry must carry `color`, `kind` (float), `btRealm` (float, from paintGround) and `terrainMask` (road, plaza, lava).
 * On low quality the source's detail-normal block is left out (it is a dozen noise lookups per pixel).
 */
export function realmTerrainMaterial(quality = 'high') {
  const material = biomeTerrainMaterial({}), source = material.onBeforeCompile, low = quality === 'low';
  const rock = [], td = [], te = [], tf = [], tb = [], glow = [], colour = new THREE.Color();
  for (const biome of REALM_ORDER) {
    const d = { ...(grounds[biome]?.detail ?? DEFAULTS), ...CLIFFS[biome] };
    colour.setRGB(d.rock[0], d.rock[1], d.rock[2], THREE.SRGBColorSpace);
    rock.push(new THREE.Vector4(colour.r, colour.g, colour.b, d.rockLo)); td.push(new THREE.Vector4(d.bump * .4, d.ripple * .12, d.wet, d.rows)); // the noise relief only undulates; ground-layers.js carries the grain
    te.push(new THREE.Vector3(0, d.caustic, d.grain)); tf.push(new THREE.Vector3(d.snow, d.glow, d.strata));
    tb.push(new THREE.Vector2(d.band[0] ? Math.PI * 2 / d.band[0] : 0, d.band[1])); glow.push(new THREE.Vector3(...d.glowCol));
  }
  const layers = typeof document === 'undefined' ? null : groundLayers(low ? 256 : 512); if (layers) material.map = null;
  const uniforms = { uSoilColour: { value: layers?.colour ?? null }, uSoilRelief: { value: layers?.relief ?? null }, uSoilSpan: { value: SPAN }, uSunWorld: VU.uSunDir, uGroundHabit: { value: REALM_ORDER.map((biome) => new THREE.Vector2(...patternOf(biome))) }, uSoil: { value: REALM_ORDER.map((biome) => new THREE.Vector3(...REALM_SOIL[biome])) }, uBtRock: { value: rock }, uBtTD: { value: td }, uBtTE: { value: te }, uBtTF: { value: tf }, uBtTB: { value: tb }, uBtGlow: { value: glow },
    uBtPool: { value: new THREE.Vector4(MARSH_CENTRE[0], MARSH_CENTRE[1], MARSH_RADIUS, MARSH_LEVEL - SEA_LEVEL) } };
  material.onBeforeCompile = (shader) => {
    if (low) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '');
    source(shader);
    Object.assign(shader.uniforms, surfaceUniforms, growthUniforms, uniforms);
    // Shore effects (wet band, foam, caustics) are written against water at y = 0: the pool's level is taken off inside it.
    shader.vertexShader = 'attribute float turf; varying float vTurf; attribute vec3 terrainMask; attribute float btRealm; varying vec3 vGroundMask; varying float vTrueY; flat varying float vBtRealm; uniform vec4 uBtPool;\n'
      + shader.vertexShader.replace('#include <project_vertex>', `vTurf = turf; vGroundMask = terrainMask; vBtRealm = btRealm; vTrueY = vWP.y;
        vWP.y -= uBtPool.w*step(distance(vWP.xz, uBtPool.xy), uBtPool.z);
        #include <project_vertex>`);
    let fragment = shader.fragmentShader;
    if (!fragment.includes(SURF_GLSL)) throw new Error('Biome Triad terrain shader changed: surface block not found');
    fragment = fragment.replace(SURF_GLSL, `${SURFACE_BRIDGE}\n#define SOILS ${N}\n${quality === 'high' || quality === 'ultra' ? '' : low ? '#define SOIL_PLAIN\n#define SOIL_LOW\n' : '#define SOIL_PLAIN\n'}${GROUND_GLSL}\nfloat lavaHeat = 0.0, lavaCrust = 0.0, lavaShine = 0.0, slabbed = 0.0; vec2 slabLift = vec2(0.0);\n`);
    // Noise read straight down from above hangs in curtains on a cliff; leaning it over makes it run across the face too.
    const read = 'float n3 = tfbm(twp*0.045), n1 = tvn(twp*1.1), n2 = tvn(twp*5.3 + 4.1), n4 = tvn(twp*23.0);';
    if (!fragment.includes(read)) throw new Error('Biome Triad terrain shader changed: noise block not found');
    fragment = fragment.replace(read, `vec2 tws = twp + vTrueY * vec2(.27, .23); ${read.replaceAll('twp', 'tws')}`).replace('vec2 q0 = twp, q1 = twp + vec2(e, 0.0), q2 = twp + vec2(0.0, e);', 'vec2 q0 = tws, q1 = tws + vec2(e, 0.0), q2 = tws + vec2(0.0, e);');
    // The source's ripples are one sine at one width; ground/pattern.js lays the wind's.
    fragment = fragment.replace('(1.0 - ice)*uTD.y', '0.0*uTD.y');
    // Ice glints are crystals, not coins: smaller cells, close by, and no brighter than snow in the sun can flash.
    fragment = fragment.replace('floor(vWP*24.0)', 'floor(vWP*110.0)').replace('step(0.988, hgl)', 'step(0.9955, hgl)').replace('smoothstep(4.0, 30.0, length(vViewPosition))) * smoothstep(0.0', 'smoothstep(2.0, 14.0, length(vViewPosition))) * smoothstep(0.0').replace('gl * uTF.x * 2.5', 'gl * uTF.x * .9');
    const firstLine = fragment.indexOf('\n') + 1;
    fragment = fragment.slice(0, firstLine) + PER_REALM + fragment.slice(firstLine);
    shader.fragmentShader = fragment
      .replace('#include <roughnessmap_fragment>', `
        { // Aetherion's roads and plazas stay legible: trodden earth over rock, strata and shore bands
          float road = clamp(max(trackAt(vWP.xz), vGroundMask.y*0.6), 0.0, 1.0);
          vec3 bed = vColor.rgb*(0.8 + 0.3*n1)*(0.92 + 0.16*n2)*(1.0 - 0.3*sWet);
          // Worn limestone courses survive where the road is still intact.
          // Use world metres, the existing erosion samples and a pixel footprint
          // so streams, distant tiles and the coarse underlay agree at seams.
          vec2 course = mat2(.8, -.6, .6, .8) * vWP.xz / vec2(.91, .52);
          vec2 footprint = fwidth(course);
          float detail = 1.0 - smoothstep(.12, .70, max(footprint.x, footprint.y));
          float paving = detail * smoothstep(.76, .97, road) * (1.0 - vGroundMask.y);
          if (paving > .001) {
            course += vec2(n1-.5, n2-.5)*.075;
            course.x += th21(vec2(floor(course.y), 13.0))*.74;
            float block = th21(floor(course));
            vec2 tile = fract(course)-.5;
            vec2 corner = max(abs(tile)-.39, 0.0);
            float edge = .11 - length(corner) - (n4-.5)*.046;
            float aa = clamp(max(footprint.x,footprint.y)*.46, .012, .18);
            float joint = 1.0 - smoothstep(.017-aa, .017+aa, edge);
            float bevel = (1.0 - smoothstep(.018, .078+aa, edge)) * (1.0-joint);
            float wear = smoothstep(.25, .59, n3*.54 + n1*.25 + block*.21);
            vec3 stone = mix(bed, vec3(dot(bed,vec3(.21,.72,.07))), .56);
            stone *= .69 + block*.39 + (n4-.5)*.24;
            stone *= 1.0 - joint*.65 + bevel*dot(tile,vec2(.49,-.58));
            stone *= mix(vec3(1.06, 1.0, .92), vec3(.93, .99, 1.05), th21(floor(course) + 5.0));
            slabbed = paving * wear; bed = mix(bed, stone, slabbed);
            // Worn edges turn away from the light, joints sink between them.
            slabLift = slabbed * bevel * (mat2(.8, .6, -.6, .8) * (sign(tile) * smoothstep(.3, .5, abs(tile)))) * .9;
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, bed, road*0.85*(1.0 - 0.8*sSnow)*(1.0 - sScar));
          // molten rock in Aetherion's lava channels, under the source's cracked crust
          // It lies in the bed of its channel; the banks are scorched, not molten.
          float bank = smoothstep(0.02, 0.6, vGroundMask.z), molten = smoothstep(0.78, 0.92, vGroundMask.z + (n2 - 0.5)*0.1);
          diffuseColor.rgb *= 1.0 - 0.45*bank;
          if (molten > 0.0) {
            vec2 q = twp*0.42 + vec2(tvn(twp*0.11), tvn(twp*0.11 + 7.0))*2.2 + uT.x*vec2(0.012, 0.007), cell = floor(q); float f1 = 9.0, f2 = 9.0, id = 0.0;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = cell + vec2(i, j); float r = th21(g); vec2 d = g + vec2(r, th21(g + 19.7)) - q; float l = dot(d, d); if (l < f1) { f2 = f1; f1 = l; id = r; } else if (l < f2) f2 = l; }
            float seam = sqrt(f2) - sqrt(f1), core = smoothstep(0.88, 1.0, vGroundMask.z), far = smoothstep(60.0, 260.0, length(vViewPosition));
            float open = smoothstep(0.2 + 0.16*core, 0.02, seam) + 0.8*step(0.8, id)*core*smoothstep(0.5, 0.2, seam + n1*0.3);
            lavaHeat = molten * mix(clamp(open, 0.0, 1.2), 0.42, far*0.7); lavaCrust = molten;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.017, 0.016)*(0.7 + 0.6*n2), molten);
          }
          lavaShine = (1.0 - molten)*bank*(0.6 + 0.4*n3); }
        ${GROUND_COLOUR}
        #include <roughnessmap_fragment>`)
      .replace('#include <lights_physical_fragment>', `normal = normalize(mix(normal + mat3(viewMatrix) * groundLift * .85, mat3(viewMatrix) * normalize(vWN), stillWater * .92)); roughnessFactor = min(roughnessFactor, soilRough);
        #include <lights_physical_fragment>
        material.specularF90 = mix(material.specularF90, .3, .8);`)
      // The sun in a puddle dazzles, but it stays under what the bloom takes for a lamp.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        ${fieldGlow('swardFar * .6')}
        reflectedLight.directSpecular /= 1. + max(max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g), reflectedLight.directSpecular.b)/1.1;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Seams run from red at their edge to yellow in the open; the plates between keep a dull heat, and the banks catch the light.
        totalEmissiveRadiance += mix(vec3(1.0, 0.1, 0.008), vec3(1.0, 0.42, 0.06), smoothstep(0.35, 1.0, lavaHeat))*lavaHeat*(2.1 + 0.4*sin(uT.x*0.6 + vWP.x*0.2)) + vec3(0.16, 0.014, 0.002)*lavaCrust + diffuseColor.rgb*vec3(3.2, 0.62, 0.1)*lavaShine;`);
  };
  material.customProgramCacheKey = () => `aetherion-biome-triad-ground-v7-${low ? 'low' : quality === 'medium' ? 'medium' : 'full'}`;
  material.userData.groundUniforms = uniforms;
  // The ground is the lowest layer of all: everything laid on it (architecture/kit.js `plaza`) wins at any distance.
  material.polygonOffset = true; material.polygonOffsetFactor = 1.5; material.polygonOffsetUnits = 12;
  return material;
}

// --- water -----------------------------------------------------------------------------------------------
/**
 * Sea and marsh pool with Biome Triad's water. The sea takes the look of the realm the viewer stands in.
 * Reflections (three.js Water, a second render of the scene) run on high quality only, and only while open water is
 * within reach of the viewer; low and medium use the source's own cheap path (scrolling normal map, no extra pass).
 */
// Waves only break where there is a sea to raise them; a tarn just laps at its bank.
const SURF = { coast: 1, cliffs: 1, industrial: .5 };
export function createRealmWater(ctx, { atlas = null, hidden = [] } = {}) {
  const group = new THREE.Group(); group.name = 'Realm water';
  const colour = (v = 0) => ({ value: new THREE.Color(v, v, v) });
  const shared = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunColour: colour(1), uZenith: colour(.4), uHorizon: colour(.6), uFog: colour(.6), uFogDensity: { value: .0018 } };
  const hide = () => [group, ...hidden];
  const sea = createWaterBody(ctx, { pool: false, level: SEA_LEVEL, atlas, shared, hide }), pool = createWaterBody(ctx, { pool: true, level: MARSH_LEVEL, atlas, shared, hide });
  group.add(sea.mesh, pool.mesh); ctx.scene.add(group);
  // The sea's look follows the viewer from realm to realm.
  const coast = realmWaterLook('coast'), looks = Object.fromEntries(REALM_ORDER.map((biome) => [biome, realmWaterLook(biome) ?? coast]));
  const current = { color: new THREE.Color(coast.color), distortion: coast.distortion, surf: 1 }; let settled = false; const target = new THREE.Color(), marshColour = new THREE.Color(realmWaterLook('marsh').color);
  let probe = 0, seaNear = true, poolNear = false;
  function openWaterNear(x, z) {
    if (heightAt(x, z) < SEA_LEVEL && waterLevelAt(x, z) === SEA_LEVEL) return true;
    for (const radius of [30, 90, 180, 300, 480]) for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + radius, px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius;
      if (heightAt(px, pz) < SEA_LEVEL && waterLevelAt(px, pz) === SEA_LEVEL) return true;
    }
    return false;
  }
  function update(dt, biome, viewer) {
    const look = looks[biome] ?? coast, k = settled ? 1 - Math.exp(-dt * 1.2) : 1; settled = true;
    current.color.lerp(target.set(look.color), k); current.distortion += (look.distortion - current.distortion) * k;
    current.surf += ((SURF[biome] ?? 0) - current.surf) * k;
    shared.uTime.value = ctx.clock?.time ?? shared.uTime.value + dt;
    const { sun, hemi } = ctx.render ?? {}, fog = ctx.scene.fog;
    if (sun) { shared.uSun.value.copy(sun.position).sub(sun.target?.position ?? group.position).normalize(); shared.uSunColour.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); }
    if (fog) { shared.uFog.value.copy(fog.color); shared.uHorizon.value.copy(fog.color); shared.uFogDensity.value = fog.density ?? .0018; }
    if (hemi) shared.uZenith.value.copy(hemi.color).multiplyScalar(hemi.intensity * .42);
    if (sea.material.uniforms) { sea.material.uniforms.uDeep.value.copy(current.color).multiplyScalar(.8); sea.material.uniforms.uSurf.value = current.surf; sea.material.uniforms.uChop.value = .05 + .014 * current.distortion; pool.material.uniforms.uDeep.value.copy(marshColour).multiplyScalar(1.6); }
    if (!viewer) return;
    if ((probe -= dt) <= 0) { probe = .5; poolNear = Math.hypot(viewer.x - MARSH_CENTRE[0], viewer.z - MARSH_CENTRE[1]) < MARSH_RADIUS + 300; seaNear = openWaterNear(viewer.x, viewer.z); }
    // A sheet that nobody can see still costs a reflection of the whole scene. Out of reach, neither is drawn close up;
    // near the marsh only the pool keeps its mirror.
    pool.mesh.visible = poolNear; sea.mesh.visible = seaNear || (ctx.camera?.position.y ?? 0) > 60;
    const eye = ctx.camera?.position ?? viewer; sea.place(eye.x, eye.z); pool.place(eye.x, eye.z);
  }
  function dispose() { ctx.scene.remove(group); sea.dispose(); pool.dispose(); }
  return { group, sea, pool, update, dispose, stats: () => ({ reflective: Boolean((sea.mirror && sea.mesh.visible) || (pool.mirror && pool.mesh.visible)), look: { ...current, color: current.color.getHexString() } }) };
}

const sunView = new THREE.Vector3(), ORIGIN = new THREE.Vector3();
/** Per-frame uniforms of the ground shader: time for foam, caustics and embers; the sun for snow glints. */
export function updateRealmGround(ctx, time) {
  WIND.value.x = time;
  const sun = ctx.render?.sun, camera = ctx.camera;
  if (!sun || !camera) return;
  sunView.copy(sun.position).sub(sun.target?.position ?? ORIGIN).normalize();
  VU.uSunDir.value.copy(sunView); VU.uSunView.value.copy(sunView).transformDirection(camera.matrixWorldInverse);
  VU.uSunCol.value.copy(sun.color).multiplyScalar(Math.min(1, sun.intensity / 2.5));
}
export const REALM_GROUNDS = grounds;
