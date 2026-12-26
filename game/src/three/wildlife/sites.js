// Turns a placed site into the starting conditions of one animaJS wildlife world: who stands where, what there
// is to eat and where to hide, and the handful of numbers that move the library's garden-scale behaviour to the
// scale of an open world (raptors that circle at thirty metres instead of two). Deterministic: the same site on
// the same tier always starts the same way. No Three.js here.
import { animalSpecies } from 'animajs';
import { wildlifeProfiles } from 'animajs/wildlife';
import { animalActivity } from 'animajs/ecology';
import { COMMUNITIES, castFor } from './habitats.js';
import { rng, walkableAt } from './placement.js';

/** The world keeps one month: every animal of the catalogue is in season in June. */
export const MONTH = 6;
export const SUNRISE = 6, SUNSET = 18;

const FAST_FLYERS = new Set(['swift', 'house-martin', 'barn-swallow']);
const SEABIRDS = new Set(['black-headed-gull', 'common-tern', 'cormorant']);

/** Game-scale flight for one species, or null when the library's own numbers are right. */
export function flightProfile(key) {
  const p = wildlifeProfiles[key], pack = animalSpecies[key]?.pack;
  if (!p?.air) return null;
  if (pack === 'raptors') {
    if (!p.aloft) return { air: 7, speed: 4.5, dash: 9 };                                     // owls quarter low
    return { air: key === 'peregrine' ? 42 : key === 'kestrel' ? 9 : key === 'sparrowhawk' ? 12 : 30, speed: 6.5, dash: 15, vision: Math.max(p.vision, 45) };
  }
  if (FAST_FLYERS.has(key)) return { air: key === 'barn-swallow' ? 5 : 11, speed: 8, dash: 12 };
  if (SEABIRDS.has(key)) return { air: 13, speed: 6, dash: 10 };
  if (key === 'common-pipistrelle') return { air: 4.5, speed: 4.5, dash: 7 };
  if (animalSpecies[key].kind === 'bird' && !p.water && !p.aloft) return { air: 3 };          // perching birds flush to branch height
  return null;
}

/** How a species may move over the ground, for the walkable test. */
export function footing(key) {
  const p = wildlifeProfiles[key];
  return { swims: !!p?.water, submerged: !!p?.submerged, flies: !!p?.aloft };
}

// Food, cover and resting places by kind of ground: [kind, count, distance from the centre as a share of r, height, cover, radius].
const PATCHES = {
  land: [['grass', 5, .5, 0, .2, 5], ['thicket', 2, .9, 0, .9, 4], ['woodland', 1, .95, 0, .9, 6], ['burrow', 3, .4, 0, .9, .6], ['stone', 2, .45, 0, .8, 1], ['litter', 2, .3, 0, .6, 2], ['soil', 2, .3, 0, .5, 2], ['flower', 6, .5, .45, .3, .5], ['seed', 2, .35, 0, .3, 1.5], ['fruit', 1, .4, 0, .3, 1.5], ['leaf', 2, .4, .5, .5, 1], ['wood', 1, .5, 0, .8, 1], ['cavity', 1, .7, 2.5, .9, .5], ['ridge', 1, .8, 0, .7, 4], ['nest', 1, .6, 0, .9, 1], ['hedge', 2, .7, 0, .85, 3]],
  shore: [['reed', 4, .55, 0, .85, 2.5], ['water', 2, .5, 0, .3, 6], ['grass', 3, .5, 0, .3, 3], ['soil', 2, .3, 0, .5, 2], ['lodge', 1, .5, 0, .9, 2], ['leaf', 2, .4, .4, .5, 1], ['burrow', 2, .4, 0, .9, .6], ['litter', 1, .3, 0, .6, 2], ['nest', 1, .6, 0, .9, 1], ['hedge', 1, .8, 0, .85, 3]],
  water: [['water', 3, .5, 0, .3, 8], ['reed', 4, .8, 0, .85, 3], ['nest', 1, .7, 0, .9, 1]],
  deep: [['water', 2, .4, 0, .4, 6], ['reed', 3, .8, 0, .9, 2.5]],
  edge: [['grass', 5, .5, 0, .2, 5], ['hay', 2, .25, 0, .3, 2], ['grain', 2, .3, 0, .3, 1.5], ['barn', 1, .85, 0, .9, 4], ['shade', 2, .6, 0, .7, 3], ['shelter', 1, .8, 0, .9, 3], ['mud', 1, .4, 0, .2, 2], ['sand', 1, .45, 0, .2, 2.5], ['dust', 1, .35, 0, .2, 1.2], ['bowl', 1, .2, 0, .2, .4], ['burrow', 1, .5, 0, .9, .6], ['water', 1, .6, 0, .3, 4], ['reed', 1, .7, 0, .8, 2], ['seed', 2, .3, 0, .3, 1.5], ['porch', 1, .8, 0, .9, 2], ['hedge', 2, .9, 0, .85, 3], ['nest', 1, .7, 0, .9, 1], ['stone', 1, .5, 0, .8, 1]],
  city: [['porch', 2, .6, 0, .9, 2], ['shelter', 2, .8, 0, .9, 2], ['grain', 2, .3, 0, .3, 1.5], ['seed', 2, .4, 0, .3, 1.5], ['bowl', 2, .3, 0, .2, .4], ['stone', 2, .5, 0, .8, 1], ['shade', 1, .5, 0, .7, 2], ['fruit', 1, .4, 0, .3, 1], ['hedge', 1, .7, 0, .85, 2], ['cavity', 1, .7, 2.5, .9, .5]],
};

/**
 * Starting conditions for one site on one tier.
 * `env` is the placement environment (see placement.js); `trees(site)` optionally returns real trunk positions
 * [{x, z}] in world metres so that birds perch where a tree stands.
 * Returns { options, cast, species, packs, animals }.
 */
export function buildSite(site, tier, env, { hour = 13, weather = 'sun', trees = null } = {}) {
  const community = COMMUNITIES[site.community], random = rng(site.seed), r = site.r;
  const cast = castFor(site.community, { maxSpecies: tier.species, density: tier.density, maxAnimals: tier.perSite });
  const species = cast.map((member) => member.key), packs = [...new Set(species.map((key) => animalSpecies[key].pack))];
  const ok = (x, z, flags) => Math.abs(x) < r - 1 && Math.abs(z) < r - 1 && walkableAt(site, site.x + x, site.z + z, env, flags);
  /** A walkable point about `distance` from (ox, oz), or null. */
  const spot = (ox, oz, distance, flags, tries = 10) => {
    for (let i = 0; i < tries; i++) {
      const a = random() * Math.PI * 2, d = distance * (.35 + .65 * random()) * (1 - i / (tries * 2));
      const x = ox + d * Math.cos(a), z = oz + d * Math.sin(a);
      if (ok(x, z, flags)) return { x, z };
    }
    return ok(ox, oz, flags) ? { x: ox, z: oz } : null;
  };

  const animals = [], population = {}, profiles = {}, firstOf = new Map(), leaders = new Map();
  let serial = 0;
  for (const member of cast) {
    const p = wildlifeProfiles[member.key], flags = footing(member.key), flight = flightProfile(member.key);
    if (flight) profiles[member.key] = flight;
    const air = flight?.air ?? p.air ?? 0;
    // A kind keeps together: its members scatter around one point of the site, each kind around its own.
    const home = member.leader ? null : spot(0, 0, r * (flags.flies ? .6 : .45), flags, 14);
    for (let i = 0; i < member.count; i++) {
      let at, leader = null;
      if (member.leader) {
        const adults = leaders.get(member.leader) ?? [];
        if (!adults.length) break;
        leader = adults[i % adults.length];
        at = spot(leader.x, leader.z, 2.2, flags, 6);
      } else if (home) at = spot(home.x, home.z, Math.min(r * .3, 2 + Math.sqrt(member.count) * (p.social ? 2.2 : 3.5)), flags);
      if (!at) continue;
      const id = `${member.key}#${serial++}`;
      const animal = { id, key: member.key, x: at.x, z: at.z, heading: random() * Math.PI * 2, hunger: .2 + .6 * random(), energy: .75 + .2 * random(), restFor: random() * 3 };
      if (p.aloft) animal.y = air * (.75 + .25 * random());
      if (leader) { animal.leader = leader.id; animal.age = .55 + .25 * random(); animal.hunger = .2; }
      else {
        if (!leaders.has(member.key)) leaders.set(member.key, []);
        leaders.get(member.key).push(animal);
        population[member.key] = (population[member.key] ?? 0) + 1;
      }
      if (!firstOf.has(member.key)) firstOf.set(member.key, id);
      animals.push(animal);
    }
  }

  const patches = [];
  for (const [kind, count, share, y, cover, radius] of PATCHES[site.ground] ?? PATCHES.land) {
    const wet = kind === 'water' || kind === 'reed' || kind === 'lodge';
    for (let i = 0; i < count; i++) {
      const at = spot(0, 0, r * share, wet && site.ground !== 'edge' && site.ground !== 'land' ? { swims: true } : {}, 6);
      if (at) patches.push({ id: `${kind}${i}`, kind, x: at.x, z: at.z, y, cover, radius });
    }
  }
  // Perches: real trunks where the world has them; birds without a tree nearby take to the hedges above.
  const trunks = (trees?.(site) ?? []).slice(0, 8);
  trunks.forEach((tree, i) => {
    const x = tree.x - site.x, z = tree.z - site.z;
    if (Math.abs(x) < r && Math.abs(z) < r) patches.push({ id: `tree${i}`, kind: i % 2 ? 'branch' : 'tree', x, z, y: 3.6 + 1.8 * random(), cover: .9, radius: 1.5 });
  });
  if (community.where === 'city') patches.push({ id: 'roof', kind: 'roof', x: 0, z: 0, y: 0, cover: .9, radius: 2 });

  const options = {
    seed: site.seed, limit: Math.max(1, animals.length), near: 28, far: 80, calm: site.ground === 'edge' || site.ground === 'city' ? .75 : .55, spread: 2,
    needRate: .4, immigration: 45, bounds: { minX: -r, maxX: r, minZ: -r, maxZ: r },
    site: siteConditions(site, hour, weather), animals, patches, population, profiles,
    walkable: (x, z, subject) => walkableAt(site, site.x + x, site.z + z, env, footing(subject.key)),
  };
  return { options, cast, species, packs, animals: animals.length };
}

/**
 * The hour a site's animals are told. animaJS keeps deer, hares and their like under cover through the middle of
 * the day and of the night, as in life; a world walked through at noon would look empty. So a community whose cast
 * is mostly lying up is told the nearest twilight instead, and grazes: by day the morning's, by night the evening's.
 */
export function siteHour(site, hour, weather) {
  const lib = COMMUNITIES[site.community].lib, wet = site.ground !== 'land' && site.ground !== 'edge' && site.ground !== 'city';
  const keys = castFor(site.community).map((member) => member.key);
  const about = (h) => keys.reduce((n, key) => n + (animalActivity(key, { biome: lib, month: MONTH, hour: h, sunrise: SUNRISE, sunset: SUNSET, weather, nearWater: wet, flowers: true }).active ? 1 : 0), 0);
  const day = hour > SUNRISE && hour < SUNSET, twilight = day ? (hour < 12 ? SUNRISE + .7 : SUNSET - .7) : (hour >= SUNSET ? SUNSET + .6 : SUNRISE - .6);
  return about(twilight) > about(hour) ? twilight : hour;
}

/** The animaJS site record for a placed site at an hour and in a weather. */
export function siteConditions(site, hour, weather) {
  const wet = site.ground === 'shore' || site.ground === 'water' || site.ground === 'deep';
  hour = siteHour(site, hour, weather);
  return { biome: COMMUNITIES[site.community].lib, month: MONTH, hour, sunrise: SUNRISE, sunset: SUNSET, weather, nearWater: wet, flowers: true, artificialLight: false };
}

/** Game weather → the three states animaJS knows. */
export function libraryWeather(weather) {
  const kind = weather?.kind ?? 'clear', amount = weather?.intensity ?? 0;
  if ((kind === 'rain' || kind === 'storm') && amount > .15) return 'rain';
  if (kind === 'clear' || amount < .2) return 'sun';
  return 'cloud';
}

/** Packs and animal count a site needs on a tier, without building it (for choosing which sites to wake). */
export function siteDemand(site, tier) {
  const cast = castFor(site.community, { maxSpecies: tier.species, density: tier.density, maxAnimals: tier.perSite });
  return { animals: cast.reduce((sum, member) => sum + member.count, 0), packs: [...new Set(cast.map((member) => animalSpecies[member.key].pack))], species: cast.map((member) => member.key) };
}
