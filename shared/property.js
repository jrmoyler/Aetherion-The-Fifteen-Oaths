// Street property of the fifteen towns: what stands about where people live and trade, what it takes to break it and to
// mend it. Pure data. Where each piece stands: property-spots.js (measured against the built towns by tools/world/town-property.mjs).
// Rules: shared/sim/property.js. Shapes: game/src/three/openworld/property.js.
import { PROPERTY_SPOTS } from './property-spots.js';

/**
 * blows   how much of a beating it takes (a basic strike is a little under one, a heavy technique two to four)
 * r       footprint in metres: what a strike must cover, and the clear floor it was given
 * mat     what it is made of: decides which elements bite and what flies off it
 * weight  how much its loss matters to the town (1 a small thing, 3 a livelihood or a shrine)
 * mend    what one round of repair costs; coins do as well
 */
export const PROPERTY = {
  jars: { blows: 1.6, r: .8, mat: 'clay', weight: 1, mend: { stone: 1 } },
  baskets: { blows: 1.5, r: .8, mat: 'wood', weight: 1, mend: { timber: 1 } },
  crates: { blows: 2.4, r: .9, mat: 'wood', weight: 1, mend: { timber: 1 } },
  stall: { blows: 4, r: 1.6, mat: 'wood', weight: 3, mend: { timber: 2 } },
  cart: { blows: 3.6, r: 1.5, mat: 'wood', weight: 2, mend: { timber: 2 } },
  lantern: { blows: 2.4, r: .55, mat: 'metal', weight: 1.5, mend: { stone: 1 } },
  fence: { blows: 2.2, r: 1.3, mat: 'wood', weight: 1, mend: { timber: 1 } },
  rack: { blows: 2, r: 1.2, mat: 'wood', weight: 1, mend: { timber: 1 } },
  banner: { blows: 1.8, r: .6, mat: 'cloth', weight: 1, mend: { timber: 1 } },
  planter: { blows: 2.8, r: .85, mat: 'stone', weight: 1, mend: { stone: 1 } },
  shrine: { blows: 4, r: .85, mat: 'stone', weight: 3, mend: { stone: 2 } },
};
/** Coins that stand in for the materials of one round of repair. */
export const MEND_COINS = 6;
export const STAGES = ['whole', 'cracked', 'broken'];

/** How hard each element bites on each material; anything not named is 1. */
const BITE = {
  clay: { frost: 1.5, earth: 1.3, wind: 1.2, fire: .6 },
  wood: { fire: 1.5, storm: 1.2, poison: 1.2, water: .8 },
  cloth: { fire: 1.7, wind: 1.3, blood: 1.2, frost: .7 },
  metal: { storm: 1.6, tech: 1.3, poison: 1.3, fire: .8 },
  stone: { earth: 1.5, cosmic: 1.3, frost: 1.2, fire: .7, wind: .7 },
};
export const bite = (mat, element) => BITE[mat]?.[element] ?? 1;

/** What each town sets out, most telling first: [kind, how many, what its people call it]. */
export const TOWN_STOCK = {
  'oath-01': [['jars', 4, "potter's jars"], ['stall', 1, "tile seller's stall"], ['rack', 3, 'firecloth rack'], ['crates', 3, 'charcoal crates'], ['cart', 2, 'clinker cart'], ['lantern', 2, 'kiln lantern'], ['shrine', 1, 'first ember shrine'], ['planter', 1, 'ash trough']],
  'oath-02': [['crates', 4, 'folio crates'], ['rack', 3, 'felt drying rack'], ['lantern', 3, 'rime lantern'], ['stall', 1, "bookbinder's stall"], ['cart', 1, "archivist's sledge cart"], ['jars', 2, 'ink jars'], ['banner', 2, 'reading-day banner'], ['shrine', 1, 'quiet shrine']],
  'oath-03': [['lantern', 4, 'relay lantern'], ['crates', 3, 'coil crates'], ['stall', 1, "copper seller's stall"], ['cart', 2, 'wire cart'], ['jars', 3, 'insulator jars'], ['banner', 2, 'storm banner'], ['fence', 2, 'relay fence'], ['shrine', 1, 'grounding shrine']],
  'oath-04': [['baskets', 4, 'catch baskets'], ['rack', 3, 'net rack'], ['stall', 1, "shell seller's stall"], ['jars', 3, 'water jars'], ['crates', 2, 'salt crates'], ['cart', 1, "fishwife's cart"], ['planter', 2, 'reed trough'], ['shrine', 1, 'tide shrine']],
  'oath-05': [['planter', 3, 'stone trough'], ['jars', 3, 'sandstone jars'], ['cart', 2, 'quarry cart'], ['stall', 1, "gem cutter's stall"], ['crates', 3, 'amethyst crates'], ['shrine', 2, 'singing cairn'], ['lantern', 2, 'canyon lantern'], ['fence', 1, 'goat fence']],
  'oath-06': [['fence', 3, 'bamboo screen'], ['banner', 4, 'wind banner'], ['rack', 2, "flute maker's rack"], ['baskets', 3, 'reed baskets'], ['stall', 1, "reed cutter's stall"], ['cart', 1, 'bamboo cart'], ['planter', 2, 'reed planter'], ['shrine', 1, 'listening shrine']],
  'oath-07': [['planter', 4, 'graft bed'], ['fence', 3, 'living trellis'], ['baskets', 4, 'seed baskets'], ['stall', 1, "grower's stall"], ['cart', 1, 'mulch cart'], ['rack', 2, 'herb rack'], ['jars', 2, 'sap jars'], ['shrine', 1, 'root shrine']],
  'oath-08': [['jars', 4, "apothecary's jars"], ['crates', 3, 'sealed crates'], ['stall', 1, "tincture seller's stall"], ['rack', 3, 'leaf rack'], ['lantern', 2, 'marsh lantern'], ['planter', 2, 'nightshade bed'], ['cart', 1, "bottler's cart"], ['shrine', 1, "taster's shrine"]],
  'oath-09': [['stall', 2, "baker's stall"], ['planter', 3, 'lily planter'], ['banner', 3, 'dawn banner'], ['baskets', 3, 'bread baskets'], ['cart', 1, "miller's cart"], ['lantern', 3, 'vigil lantern'], ['jars', 1, 'oil jars'], ['shrine', 1, 'wayside sun']],
  'oath-10': [['lantern', 4, 'orbit lantern'], ['crates', 3, 'instrument crates'], ['stall', 1, "lens grinder's stall"], ['banner', 2, 'star banner'], ['cart', 1, 'meteor cart'], ['planter', 2, 'heather planter'], ['rack', 2, 'wool rack'], ['shrine', 1, 'tide-stone shrine']],
  'oath-11': [['banner', 3, 'moth-eaten banner'], ['crates', 4, 'unclaimed crates'], ['lantern', 3, 'shuttered lantern'], ['stall', 1, "whisperer's stall"], ['cart', 2, 'covered cart'], ['jars', 2, 'ash jars'], ['fence', 1, 'court railing'], ['shrine', 1, 'shrine to the absent']],
  'oath-12': [['jars', 4, 'vow jars'], ['banner', 3, 'covenant banner'], ['rack', 3, "tanner's rack"], ['stall', 1, "leather seller's stall"], ['lantern', 2, 'red lantern'], ['cart', 1, "vintner's cart"], ['crates', 2, 'glass crates'], ['shrine', 1, 'blood-oath shrine']],
  'oath-13': [['banner', 3, 'playbill banner'], ['stall', 2, "mask seller's stall"], ['crates', 3, 'prop crates'], ['fence', 2, 'folding screen'], ['lantern', 3, 'stage lantern'], ['cart', 1, "players' cart"], ['planter', 2, 'paper-flower planter'], ['shrine', 1, "prompter's shrine"]],
  'oath-14': [['crates', 4, 'gear crates'], ['cart', 2, "courier's cart"], ['lantern', 3, 'hour lantern'], ['stall', 1, "clockmaker's stall"], ['jars', 2, 'sand jars'], ['banner', 2, 'milepost banner'], ['planter', 2, 'sundial planter'], ['shrine', 1, 'noon shrine']],
  'oath-15': [['crates', 5, 'bearing crates'], ['cart', 2, 'rail cart'], ['lantern', 3, 'work lantern'], ['stall', 1, "fitter's stall"], ['rack', 2, 'tool rack'], ['jars', 2, 'grease jars'], ['fence', 2, 'yard barrier'], ['shrine', 1, "makers' shrine"]],
};
export const nameOf = (oath, sub) => TOWN_STOCK[oath]?.find((s) => s[0] === sub)?.[2] ?? sub;

/** Every piece of one town: {id, sub, oath, name, x, y, z, ry}. */
export function propertyOf(oath) {
  const flat = PROPERTY_SPOTS[oath] ?? [], out = [];
  for (let i = 0; i < flat.length; i += 5) {
    const sub = flat[i];
    out.push({ id: `prop-${oath.slice(5)}-${i / 5}`, sub, oath, name: nameOf(oath, sub), x: flat[i + 1], y: flat[i + 2], z: flat[i + 3], ry: flat[i + 4] });
  }
  return out;
}
