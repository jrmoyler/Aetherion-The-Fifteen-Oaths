// Biome Triad's flora in Aetherion's realms.
//
// Each realm grows the species of the Biome Triad world it corresponds to (oaks and beeches in the forest, bald
// cypress in the marsh, spruce on the ice, acacia and baobab on the plateau). The trees themselves are grown by
// flora/tree-forms.js and stood in the world by flora/forest.js; this module decides what grows where.
import * as THREE from 'three';
import { bladeClump, papyrusClump, fernPlant, boulderGeo, lin } from './biome-flora.generated.js';
import { BIOME_WORLDS } from './biome-worlds.generated.js';
import { REALM_WORLD } from './realmAir.js';
import { createForest } from './flora/forest.js';
import { translucent } from './flora/leafLight.js';
import { boulderMaterial } from './ground/boulders.js';
import { UNDERSTORY, plantGeometry, vegetationMotion } from './realmVegetation.js';

// Realm biome -> [species, share, height in metres a typical specimen stands in play].
// Biome Triad's trees are life-size (a 39 m beech); these heights keep the third-person camera under the crowns.
export const REALM_SPECIES = Object.freeze({
  forest: [['forestOak', 4, 17], ['forestBeech', 3, 19], ['forestElder', 2, 21], ['shrub', 2, 5]],
  meadow: [['vilOak', 4, 14], ['vilApple', 3, 6.5], ['vilPoplar', 2, 18], ['vilWillow', 2, 10]],
  marsh: [['marshCypress', 4, 17], ['marshWillow', 3, 10.5], ['marshAlder', 3, 8.5]],
  glacial: [['taigaSpruce', 4, 15], ['taigaSpruceTall', 2, 19], ['taigaKrumm', 3, 5.5]],
  alpine: [['alpineFir', 4, 18], ['alpineLarch', 3, 17], ['alpinePine', 2, 12], ['alpineDwarf', 3, 4]],
  highland: [['taigaSpruce', 4, 13], ['taigaSpruceTall', 2, 16], ['taigaKrumm', 3, 4.6]],
  coast: [['coconut', 4, 12], ['island', 3, 11], ['datePalm', 2, 11]],
  cliffs: [['vilOak', 3, 14], ['forestBeech', 2, 18], ['vilPoplar', 2, 17], ['shrub', 2, 5]],
  canyon: [['canyonCotton', 3, 13], ['canyonJuniper', 4, 5.5], ['canyonPinyon', 3, 7.5]],
  badlands: [['savAcacia', 3, 9], ['savBush', 4, 3.4], ['canyonJuniper', 3, 5]],
  plateau: [['savAcacia', 4, 10], ['savBaobab', 2, 14], ['savFever', 2, 13], ['savBush', 3, 3.4]],
  volcanic: [['canyonJuniper', 3, 5], ['savBush', 3, 3], ['canyonPinyon', 2, 7]],
  crimson: [['blossom', 5, 10], ['cypress', 3, 15], ['shrub', 2, 4.5]],
  terraces: [['blossom', 3, 10], ['vilApple', 3, 6.5], ['cypress', 3, 15]],
  industrial: [['vilPoplar', 3, 17], ['shrub', 3, 4.5]],
});
// Leaf tint per realm, multiplied over the species' own colours (white leaves the species as authored).
const REALM_TINT = { crimson: 0xd98a86, volcanic: 0xa79a84, glacial: 0xdfe8ee, badlands: 0xc9bf9a, industrial: 0xb9bdb0 };
// A red cast over dark green is black. These turn wine and garnet instead: the tint lifts the red it asks for.
const LEAF = { crimson: { shrub: [3.4, 1.05, 1.3], cypress: [3, 1.1, 1.5] } };

// Ground cover per realm, built with Biome Triad's own clump, fern and broadleaf builders. Blade recipes follow the
// worlds' (sedge, seagrass, dune oats, barley, dry tuft). Each entry: [kind, options, share]; `density` is the share
// of candidate spots that grow something.
const blade = (colA, colB, h, extra = {}) => ['blade', { blades: 9, seg: 3, h, w: .035, spread: .3, bend: .8, colA: lin(...colA), colB: lin(...colB), ...extra }, 1];
const SEDGE = blade([.09, .16, .04], [.4, .47, .15], [.5, 1.3], { blades: 14 }), SEAGRASS = blade([.05, .2, .1], [.3, .6, .25], [.6, 1.3], { blades: 10 });
const OATS = blade([.3, .36, .14], [.74, .72, .42], [.5, 1]), BARLEY = blade([.1, .2, .05], [.42, .58, .14], [.55, .8], { blades: 7, seg: 2, spread: .22, bend: .35, ear: .12, earCol: lin(.5, .58, .2) });
const TUFT = blade([.3, .26, .14], [.66, .56, .32], [.25, .6], { blades: 8, spread: .2, bend: .7 }), MEADOW = blade([.1, .22, .06], [.36, .56, .16], [.35, .8], { blades: 12 });
const FROST = blade([.34, .38, .34], [.72, .78, .74], [.2, .45], { blades: 7, spread: .2, bend: .6 });
const ROSE = blade([.3, .1, .1], [.72, .34, .3], [.3, .7], { blades: 11 });
const tussock = (...recipe) => ['tussock', ...blade(...recipe).slice(1)];
const DRY = tussock([.36, .27, .14], [.68, .56, .32], [.22, .62], { blades: 38, spread: .13, bend: .95, w: .011 }), CHAR = tussock([.06, .05, .04], [.3, .26, .2], [.18, .44], { blades: 26, spread: .12, bend: .9, w: .011 });
// Bare country: its few plants are dense dry tussocks, and its rocks carry no moss.
const ARID = new Set(['canyon', 'badlands', 'volcanic', 'plateau', 'crimson', 'industrial']), TUSSOCK = new Set(['canyon', 'badlands', 'volcanic', 'glacial']);
// Reeds stand in the shallows (index 2 of the marsh, placed by the shore and never by the dice).
export const REED = 2; const REEDS = [...blade([.12, .17, .05], [.5, .5, .2], [1.1, 2.5], { blades: 24, seg: 4, spread: .42, bend: .22, w: .017, ear: .19, earW: .011, earCol: lin(.27, .19, .11) }).slice(0, 2), 0];
const FERN = ['fern', {}, .5], PAPYRUS = ['papyrus', {}, .5];
export const REALM_COVER = Object.freeze({
  forest: { density: 1, kinds: [SEDGE, FERN] }, meadow: { density: 1, kinds: [MEADOW, BARLEY] }, marsh: { density: 1, kinds: [SEDGE, PAPYRUS, REEDS] },
  coast: { density: .8, kinds: [SEAGRASS, OATS] }, cliffs: { density: .9, kinds: [MEADOW, OATS, FERN] }, glacial: { density: .12, kinds: [DRY] },
  alpine: { density: .55, kinds: [TUFT, MEADOW] }, highland: { density: .6, kinds: [TUFT, FROST] }, canyon: { density: .4, kinds: [DRY] },
  badlands: { density: .3, kinds: [DRY] }, plateau: { density: .7, kinds: [OATS, TUFT] }, volcanic: { density: .18, kinds: [CHAR] },
  crimson: { density: .8, kinds: [ROSE, TUFT] }, terraces: { density: .8, kinds: [BARLEY, MEADOW] }, industrial: { density: .25, kinds: [TUFT] },
});
/** Bedrock colour of a realm's Biome Triad world, as a THREE.Color (falls back to neutral grey stone). */
export function realmRock(biome) {
  const rock = BIOME_WORLDS[REALM_WORLD[biome]]?.rock ?? [.47, .48, .43];
  return new THREE.Color().setRGB(rock[0], rock[1], rock[2], THREE.SRGBColorSpace);
}

export function createRealmFlora(ctx, wind) {
  const quality = ctx.quality?.name ?? 'high';
  const low = quality === 'low', medium = quality === 'medium';
  const white = new THREE.Color(1, 1, 1), motion = vegetationMotion(wind), { sway } = motion;
  const forest = createForest(ctx, motion);

  // Ground cover and boulders: one geometry per recipe, built on first use.
  const coverMaterial = translucent(sway(new THREE.MeshStandardMaterial({ name: 'flora-cover', vertexColors: true, side: THREE.DoubleSide, roughness: .85, metalness: 0 }), null, 1, 'grass'), { through: .85, yellow: .6 });
  const rocks = new Map(), rockMaterial = (biome) => { const cover = biome === 'glacial' || biome === 'highland' ? 'snow' : ARID.has(biome) ? 'none' : 'moss'; if (!rocks.has(cover)) rocks.set(cover, boulderMaterial(low, cover)); return rocks.get(cover); };
  const coverCache = new Map(), boulderShapes = [];
  function coverGeometry(biome, index) {
    const key = index === 'herb' ? UNDERSTORY[biome] : `${biome}:${index}`;
    if (coverCache.has(key)) return coverCache.get(key);
    if (index === 'herb') {
      const geometry = plantGeometry(key);
      coverCache.set(key, geometry);
      return geometry;
    }
    const [kind, options] = REALM_COVER[biome].kinds[index], seed = 700 + index * 31 + biome.length * 7;
    // Without multisampling a stem thinner than a pixel breaks into dots: fewer pixels, stouter reeds.
    const thick = (low || medium) && options.w < .02 ? { w: options.w * 2.2 } : null;
    const lowOptions = low && (kind === 'blade' || kind === 'tussock') ? { ...options, blades: Math.ceil(options.blades * .6), seg: 2, ...thick } : { ...options, ...thick };
    const geometry = kind === 'blade' || kind === 'tussock' ? bladeClump({ ...lowOptions, seed }) : kind === 'fern' ? fernPlant(seed, options) : papyrusClump(seed);
    coverCache.set(key, geometry); return geometry;
  }
  function boulder(index) { return boulderShapes[index] ??= boulderGeo(41 + index * 17, low ? 2 : medium ? 3 : 4); }

  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  function instances(geometry, material, list, scaleOf, shadow, shaded = shadow) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    for (let i = 0; i < list.length; i++) {
      const item = list[i], [sx, sy, sz] = scaleOf(item);
      dummy.position.set(item.x, item.y, item.z); dummy.rotation.set(0, item.turn, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, item.colour);
    }
    mesh.castShadow = shadow; mesh.receiveShadow = shaded; mesh.computeBoundingSphere();
    return mesh;
  }

  return {
    /** Wind around `target`; `eye` is where the camera is, which decides how much of each tree is drawn. */
    update(target, reduced, camera, lights) { motion.update(target, reduced); forest.view(camera?.position ?? target, camera, lights); },
    /** Stand one tile's trees: a list of { key, x, y, z, height, turn, colour }, height in metres. */
    plant: (plants) => forest.plant(plants),
    /** Grow the species these plants need, a step at a time (yield* it before `plant`). */
    prepare: (plants) => forest.prepare(new Set(plants.map((plant) => plant.key))),
    /** Choose a species for a realm from a 0..1 roll. Returns { key, height } or null when the realm grows nothing. */
    choose(biome, roll) {
      const list = REALM_SPECIES[biome]; if (!list) return null;
      let total = 0; for (const entry of list) total += entry[1];
      let at = roll * total;
      for (const entry of list) { at -= entry[1]; if (at <= 0) return { key: entry[0], height: entry[2] }; }
      return { key: list[0][0], height: list[0][2] };
    },
    tint(biome, shade, key) { const own = LEAF[biome]?.[key]; return (own ? tint.setRGB(...own) : tint.set(REALM_TINT[biome] ?? 0xffffff)).multiplyScalar(shade).clone(); },
    /** Pick a ground-cover recipe for a realm from two 0..1 rolls; null where the realm leaves the spot bare. */
    chooseCover(biome, roll, pick) {
      const cover = REALM_COVER[biome]; if (!cover || roll > cover.density) return null;
      if (TUSSOCK.has(biome)) return pick < .22 ? 'herb' : 0;
      if (pick < .22 && UNDERSTORY[biome]) return 'herb';
      pick = (pick - .22) / .78;
      let total = 0; for (const kind of cover.kinds) total += kind[2];
      let at = pick * total;
      // Blades are the ground's own business now (ground/grass.js); only plants with a shape of their own stand here.
      for (let i = 0; i < cover.kinds.length; i++) { at -= cover.kinds[i][2]; if (at <= 0) return cover.kinds[i][0] === 'blade' ? null : i; }
      return null;
    },
    // Bound triangles per stand. A single detailed poppy needs about the
    // same geometry as six flax stems, even at WeedsJS's lowest LOD.
    standSize(biome, roll) {
      const triangles = coverGeometry(biome, 'herb').index.count / 3;
      const budget = low ? 200 : medium ? 345 : 580;
      const desired = low ? 1 + Math.floor(2*roll) : medium ? 2 + Math.floor(2*roll) : 3 + Math.floor(3*roll);
      return Math.min(desired, Math.max(1, Math.floor(budget / triangles)));
    },
    /** One tile's ground cover from a list of { biome, index, x, y, z, scale, turn }. */
    cover(items) {
      const group = new THREE.Group(), byRecipe = new Map(); group.name = 'Flora (ground cover)';
      for (const item of items) { const key = `${item.biome}:${item.index}`; if (!byRecipe.has(key)) byRecipe.set(key, []); item.colour ??= white; byRecipe.get(key).push(item); }
      for (const list of byRecipe.values()) group.add(instances(coverGeometry(list[0].biome, list[0].index), coverMaterial, list, (item) => [item.scale, item.scale, item.scale], false, !!ctx.quality?.shadows));
      return group;
    },
    /** One tile's boulders from a list of { biome, x, y, z, sx, sy, sz, turn, shade }, tinted to the realm's bedrock. */
    boulders(items) {
      const group = new THREE.Group(), byShape = new Map(); group.name = 'Flora (boulders)';
      // Each tile breaks its rock one way, so a tile costs one draw; the next tile over breaks it another.
      const cut = items.length ? Math.floor(Math.abs(items[0].x) + Math.abs(items[0].z)) % 3 : 0;
      for (const item of items) { const shape = `${cut}:${item.biome}`; item.colour = realmRock(item.biome).multiplyScalar(1.7 * item.shade); if (!byShape.has(shape)) byShape.set(shape, []); byShape.get(shape).push(item); }
      for (const [shape, list] of byShape) group.add(instances(boulder(parseInt(shape)), rockMaterial(list[0].biome), list, (item) => [item.sx, item.sy, item.sz], !low));
      return group;
    },
    stats: () => forest.stats(),
    restore: () => forest.restore(),
    dispose() {
      forest.dispose(); for (const geometry of coverCache.values()) geometry.dispose(); for (const geometry of boulderShapes) geometry?.dispose(); coverMaterial.dispose(); for (const material of rocks.values()) material.dispose();
    },
  };
}
