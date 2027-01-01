// Survival tables: what the wilds give, what hands can make of it, and what a camp is built from.
// Pure data, shared by the simulation (sim/wilds.js, sim/camp.js) and the client. Names follow the canon economy
// (AETHERION_CANON/14_LIFE_SKILLS_AND_ECONOMY): each realm's raw input and the export it is refined into.
import { OATHS } from './oaths.js';
import { WILDLIFE } from './creatures.js';
import { RESOURCES } from './sim/data.js';

export const MATERIAL_CAP = 999;
const cap = (s) => s.replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());

// Short names for the canon local_raw_input of each realm's production recipe, in Oath order.
const RAW = ['Recoverable Metal Stock', 'Cold Salts', 'Conductive Mineral', 'Marine Fiber', 'Tuned Crystal', 'Sail Reed', 'Seed Stock',
  'Reagent Precursors', 'Sun-worked Blanks', 'Precision Blanks', 'Archival Sheets', 'Ritual Pigment', 'Glass Blanks', 'Gear Blanks', 'Rated Bearings'];
// Where that raw input is found: the name of the realm's signature node.
const VEIN = ['Slag Seam', 'Salt Bloom', 'Conductor Lode', 'Tideworn Wrack', 'Singing Crystal', 'Sail Reed Stand', 'Seed Bed',
  'Reagent Bloom', 'Sunstruck Lode', 'Star-iron Scatter', 'Paper Birch', 'Pigment Clay', 'Glass Sand', 'Broken Clockbed', 'Bearing Scrap'];
const FLAVOUR = { // [timber, fibre, herb, stone, ore] per realm
  'oath-01': ['Charred Ironwood', 'Firegrass', 'Emberwort', 'Basalt Outcrop', 'Iron Clinker'],
  'oath-02': ['Frost Pine', 'Snow Flax', 'Rimeleaf', 'Glacial Boulder', 'Cold Iron'],
  'oath-03': ['Lightning-split Pine', 'Wire Grass', 'Thunder Sage', 'Slate Shelf', 'Copper Vein'],
  'oath-04': ['Driftwood', 'Marram Grass', 'Sea Fennel', 'Shellstone', 'Bog Brass'],
  'oath-05': ['Canyon Juniper', 'Yucca', 'Rock Rose', 'Sandstone Block', 'Ochre Iron'],
  'oath-06': ['Dry Bamboo', 'Tall Reed', 'Whistlemint', 'Wind-cut Stone', 'Bell Metal'],
  'oath-07': ['Windfall Oak', 'Moss Fiber', 'Heal-all', 'Mossed Stone', 'Root-bound Iron'],
  'oath-08': ['Bog Alder', 'Rush', 'Bitterleaf', 'Peat Stone', 'Pitted Brass'],
  'oath-09': ['Orchard Deadfall', 'Meadow Flax', 'Dawnpetal', 'Marble Rubble', 'Pale Iron'],
  'oath-10': ['Highland Larch', 'Heather', 'Starwort', 'Granite Tor', 'Meteor Iron'],
  'oath-11': ['Black Thorn', 'Ash Grass', 'Nightshelter', 'Fallen Court Stone', 'Dark Iron'],
  'oath-12': ['Red Cedar', 'Briar Bast', 'Staunchwort', 'Red Shale', 'Bloodstone Iron'],
  'oath-13': ['Painted Maple', 'Silk Grass', 'Glasswort', 'Terrace Stone', 'Mirror Tin'],
  'oath-14': ['Plateau Ash', 'Broomcorn', 'Slow Thyme', 'Layered Stone', 'Clock Brass'],
  'oath-15': ['Salvaged Timber', 'Cable Hemp', 'Railside Yarrow', 'Quarry Rubble', 'Scrap Steel'],
};
const KIND_ORDER = ['timber', 'fibre', 'herb', 'stone', 'ore'];

/**
 * MATERIALS[id] = {name, kind, text, oath?, boon?, minutes?}. Everything here lives in the player's pouch, apart from the 40
 * inventory slots. kind: raw | refined | food | supply | kit. `food` and `supply` are used with {t:'wilds', op:'eat', kind}.
 */
export const MATERIALS = {
  timber: { name: 'Timber', kind: 'raw', text: 'Fallen or standing wood, cut to carry.' },
  fibre: { name: 'Fibre', kind: 'raw', text: 'Grass and bast for cord, cloth and thatch.' },
  herb: { name: 'Herbs', kind: 'raw', text: 'Leaves for the pot and the wound.' },
  stone: { name: 'Stone', kind: 'raw', text: 'Blocks for a hearth or a footing.' },
  ore: { name: 'Ore', kind: 'raw', text: 'Metal still asleep in the rock.' },
  meat: { name: 'Raw Meat', kind: 'raw', text: 'Best cooked. Better shared.' },
  hide: { name: 'Hide', kind: 'raw', text: 'Scraped and folded, waiting for the rack.' },
  bone: { name: 'Bone', kind: 'raw', text: 'Needles, toggles, handles, stock.' },
  leather: { name: 'Leather', kind: 'refined', text: 'Hide the wind has finished with.' },
  ingot: { name: 'Ingot', kind: 'refined', text: 'Ore that has been through the fire once.' },
  'forage-mix': { name: 'Forager\'s Handful', kind: 'food', text: 'Leaves and seeds, eaten walking.', boon: { mp: 0.05 }, minutes: 6 },
  roast: { name: 'Campfire Roast', kind: 'food', text: 'Salt, smoke and patience.', boon: { hp: 0.06 }, minutes: 10 },
  'dried-meat': { name: 'Dried Meat', kind: 'food', text: 'Keeps for a long road.', boon: { armor: 0.06 }, minutes: 15 },
  broth: { name: 'Herb Broth', kind: 'food', text: 'Clears the head.', boon: { mp: 0.12 }, minutes: 12 },
  stew: { name: 'Hunter\'s Stew', kind: 'food', text: 'Nothing wasted.', boon: { hp: 0.08, power: 0.04 }, minutes: 15 },
  feast: { name: 'Fifteen-Hearth Feast', kind: 'food', text: 'A dish from every road you have walked.', boon: { hp: 0.1, mp: 0.1, power: 0.05, armor: 0.05 }, minutes: 25 },
  salve: { name: 'Field Salve', kind: 'supply', text: 'Closes a wound and cools what burns in it.', heal: 0.2, cleanse: true },
  'whet-kit': { name: 'Whetting Kit', kind: 'supply', text: 'An edge for the day ahead.', boon: { power: 0.05 }, minutes: 15 },
  'seed-bundle': { name: 'Replanting Bundle', kind: 'kit', text: 'Set it where a place has been picked bare, and the place comes back.' },
  'camp-kit': { name: 'Camp Kit', kind: 'kit', text: 'Canvas, cord and stakes. Enough to call a patch of ground yours for the night.' },
};
for (const o of OATHS) {
  MATERIALS[`raw-${o.index}`] = { name: RAW[o.index - 1], kind: 'raw', oath: o.id, text: `Gathered in the lands of the ${o.name.replace(/^The /, '')}.` };
  // Same key as the material items creatures drop (sim/items.js makeMaterial): those in the inventory count too.
  MATERIALS[`res-${o.index}`] = { name: cap(RESOURCES[o.index - 1]), kind: 'refined', oath: o.id, text: `What the ${o.name.replace(/^The /, '')} sends to its neighbours.` };
}

/** Resource nodes. `gives` is the yield of one working; `raw` stands for the realm's own raw-N. */
export const NODE_KINDS = {
  timber: { label: 'Timber', gives: { timber: 2 }, verb: 'You cut and stack', perRealm: 7, starter: 2 },
  fibre: { label: 'Fibre', gives: { fibre: 2 }, verb: 'You strip and bundle', perRealm: 6, starter: 2 },
  herb: { label: 'Herbs', gives: { herb: 2 }, verb: 'You pick, leaving the root,', perRealm: 6, starter: 1 },
  stone: { label: 'Stone', gives: { stone: 2 }, verb: 'You split and gather', perRealm: 5, starter: 1 },
  ore: { label: 'Ore', gives: { ore: 2 }, verb: 'You break loose', perRealm: 6, starter: 0 },
  vein: { label: 'Realm stock', gives: { raw: 2 }, verb: 'You take, carefully,', perRealm: 4, starter: 0 },
};
/** Workings before a node is spent; stage is 'full', then 'worked', then 'spent'. */
export const NODE_USES = 3;
export const nodeName = (kind, oath) => (kind === 'vein' ? VEIN[OATHS.findIndex((o) => o.id === oath)] : FLAVOUR[oath][KIND_ORDER.indexOf(kind)]);
export const nodeGives = (kind, oath) => Object.fromEntries(Object.entries(NODE_KINDS[kind].gives).map(([m, n]) => [m === 'raw' ? `raw-${OATHS.find((o) => o.id === oath).index}` : m, n]));

/** What a dressed carcass yields, by body. Hostile beasts of these bodies leave one too; only wildlife counts toward a quota. */
export const CARCASS = {
  stag: { meat: 3, hide: 2, bone: 1 }, boar: { meat: 3, hide: 1, bone: 2 }, raptor: { meat: 2, hide: 1, bone: 1 },
  hound: { meat: 1, hide: 2, bone: 1 }, serpent: { meat: 2, hide: 1 }, spider: { meat: 1, bone: 2 }, drake: { meat: 3, hide: 2, bone: 3 },
};
/** Animals one hunter may take from a realm before it is overhunting; one is forgiven every QUOTA_RECOVER_MS of play. */
export const QUOTA = 8;
export const QUOTA_RECOVER_MS = 180000;

/** GAME_ANIMALS[id] = {name, archetype, oath, temper: 'skittish'|'stubborn', gives}. */
export const GAME_ANIMALS = Object.fromEntries(WILDLIFE.map((c) => [c.id, { name: c.name, archetype: c.archetype, oath: c.oath, temper: c.temper, gives: CARCASS[c.archetype] }]));

/**
 * RECIPES[id] = {name, station: null|'fire'|'rack'|'bench'|'foundry', skill, xp, in:{material: n}, out, oath?, text}.
 * out: {mat:{id:n}} | {item: CONSUMABLES key, n} | {gear:{slot, rarity}} | {temper:1}. `oath` means the foundry must stand in that realm.
 * station null is made by hand, anywhere. skill is the crafting level required.
 */
export const RECIPES = {
  'camp-kit': { name: 'Camp Kit', station: null, skill: 1, xp: 12, in: { timber: 4, fibre: 4 }, out: { mat: { 'camp-kit': 1 } } },
  'forage-mix': { name: 'Forager\'s Handful', station: null, skill: 1, xp: 3, in: { herb: 1 }, out: { mat: { 'forage-mix': 1 } } },
  salve: { name: 'Field Salve', station: null, skill: 1, xp: 5, in: { herb: 2, fibre: 1 }, out: { mat: { salve: 1 } } },
  'seed-bundle': { name: 'Replanting Bundle', station: null, skill: 1, xp: 5, in: { herb: 1, fibre: 2 }, out: { mat: { 'seed-bundle': 1 } } },
  roast: { name: 'Campfire Roast', station: 'fire', skill: 1, xp: 5, in: { meat: 1, timber: 1 }, out: { mat: { roast: 1 } } },
  broth: { name: 'Herb Broth', station: 'fire', skill: 1, xp: 6, in: { herb: 2, bone: 1 }, out: { mat: { broth: 1 } } },
  draught: { name: 'Restorative Draught', station: 'fire', skill: 2, xp: 8, in: { herb: 3 }, out: { item: 'potion', n: 1 } },
  ether: { name: 'Focus Ether', station: 'fire', skill: 2, xp: 8, in: { herb: 2, bone: 1 }, out: { item: 'ether', n: 1 } },
  stew: { name: 'Hunter\'s Stew', station: 'fire', skill: 3, xp: 12, in: { meat: 2, herb: 2, bone: 1 }, out: { mat: { stew: 1 } } },
  feast: { name: 'Fifteen-Hearth Feast', station: 'fire', skill: 6, xp: 30, in: { stew: 1, roast: 1, 'dried-meat': 1, 'forage-mix': 2 }, out: { mat: { feast: 2 } } },
  'dried-meat': { name: 'Dried Meat', station: 'rack', skill: 1, xp: 5, in: { meat: 1 }, out: { mat: { 'dried-meat': 1 } } },
  leather: { name: 'Leather', station: 'rack', skill: 1, xp: 6, in: { hide: 2 }, out: { mat: { leather: 1 } } },
  'whet-kit': { name: 'Whetting Kit', station: 'bench', skill: 2, xp: 8, in: { stone: 1, ore: 1, hide: 1 }, out: { mat: { 'whet-kit': 1 } } },
  ingot: { name: 'Ingot', station: 'foundry', skill: 1, xp: 8, in: { ore: 2, timber: 1 }, out: { mat: { ingot: 1 } } },
  temper: { name: 'Mend and Temper Weapon', station: 'foundry', skill: 3, xp: 25, in: { ingot: 3, leather: 1, 'whet-kit': 1 }, out: { temper: 1 } },
};
for (const [slot, name, leather, fibre] of [['head', 'Field Hood', 2, 2], ['hands', 'Field Wraps', 2, 1], ['chest', 'Field Coat', 4, 3], ['legs', 'Field Leggings', 3, 2], ['feet', 'Field Boots', 2, 2]]) {
  RECIPES[`field-${slot}`] = { name, station: 'bench', skill: 2, xp: 18, in: { leather, fibre, bone: 1 }, out: { gear: { slot, rarity: 'uncommon' } } };
}
// Each canon production recipe: the realm's raw stock and two neighbours' exports. The fallback uses more local stock and labour
// for less, so no realm's foundry ever waits on another's.
const IMPORTS = [[5, 2], [1, 3], [5, 6], [7, 8], [1, 8], [3, 9], [4, 8], [4, 5], [5, 12], [6, 13], [13, 15], [8, 9], [10, 14], [13, 15], [11, 14]];
for (const o of OATHS) {
  const i = o.index, res = MATERIALS[`res-${i}`].name, [a, b] = IMPORTS[i - 1];
  RECIPES[`refine-${i}`] = { name: res, station: 'foundry', oath: o.id, skill: 2, xp: 14, in: { [`raw-${i}`]: 3, timber: 2 }, out: { mat: { [`res-${i}`]: 1 } } };
  RECIPES[`trade-${i}`] = { name: `${res}, by the Full Measure`, station: 'foundry', oath: o.id, skill: 4, xp: 30, in: { [`raw-${i}`]: 2, [`res-${a}`]: 1, [`res-${b}`]: 1 }, out: { mat: { [`res-${i}`]: 4 } } };
  RECIPES[`attuned-trinket-${i}`] = { name: `${o.name} Charm`, station: 'foundry', oath: o.id, skill: 3, xp: 40, in: { [`res-${i}`]: 2, bone: 2, leather: 1 }, out: { gear: { slot: 'trinket', rarity: 'rare' } } };
  RECIPES[`attuned-weapon-${i}`] = { name: `${o.name} Arm`, station: 'foundry', oath: o.id, skill: 4, xp: 60, in: { [`res-${i}`]: 3, ingot: 4, leather: 2 }, out: { gear: { slot: 'weapon', rarity: 'rare' } } };
}

/**
 * STRUCTURES[kind] = {name, cost, needs:[kinds], station?, lvl?, text}. 'camp' is placed; the rest are upgrades to a camp, in any order
 * their `needs` allow. In the foundry's cost `raw` stands for the stock of the realm it is raised in.
 */
export const STRUCTURES = {
  camp: { name: 'Camp', cost: { 'camp-kit': 1 }, needs: [], text: 'A bedroll, a line of canvas, and your things where you left them.' },
  fire: { name: 'Fire Ring', cost: { timber: 3, stone: 3 }, needs: [], station: 'fire', text: 'Cook, and rest the longer for it.' },
  shelter: { name: 'Shelter', cost: { timber: 6, fibre: 5, hide: 2 }, needs: ['fire'], text: 'Rest here outlasts the weather.' },
  rack: { name: 'Drying Rack', cost: { timber: 4, fibre: 3 }, needs: ['fire'], station: 'rack', text: 'Hide becomes leather. Meat keeps.' },
  bench: { name: 'Workbench', cost: { timber: 6, stone: 3, bone: 2 }, needs: ['shelter'], station: 'bench', text: 'Coats, boots, a true edge.' },
  foundry: { name: 'Foundry', cost: { stone: 10, ore: 6, leather: 2, raw: 4 }, needs: ['rack', 'bench'], station: 'foundry', text: 'Takes the element of the realm it stands in.' },
  // Opened by level (shared/unlocks.js). `lvl` is asked when one is raised and never when a camp is loaded.
  banner: { name: 'Oath Banner', cost: { timber: 2, fibre: 4 }, needs: [], lvl: 4, text: 'Your colours over your own ground.' },
  lanterns: { name: 'Lantern Posts', cost: { timber: 4, stone: 2, fibre: 1 }, needs: ['fire'], lvl: 5, text: 'Three lamps, so the camp can be seen from the road.' },
  garden: { name: 'Herb Bed', cost: { stone: 4, fibre: 2, herb: 2 }, needs: ['shelter'], lvl: 6, text: 'Rest here to pick what has come up.' },
  trophy: { name: 'Trophy Post', cost: { timber: 4, bone: 3, leather: 1 }, needs: ['bench'], lvl: 10, text: 'A mark for every lair emptied and every watch kept.' },
};
export const structureCost = (kind, oath) => Object.fromEntries(Object.entries(STRUCTURES[kind].cost).map(([m, n]) => [m === 'raw' ? `raw-${OATHS.find((o) => o.id === oath).index}` : m, n]));
export const CAMP_MAX = 3;
export const STORAGE_MAX = 600;
/** Distance (m) within which a camp's stations, bedroll and store are at hand. */
export const CAMP_REACH = 12;

export const SKILL_MAX = 10;
export const skillLevel = (xp) => Math.min(SKILL_MAX, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 20)));
export const skillXpFor = (level) => 20 * (level - 1) ** 2;
/** Resolve a recipe id to whether a crafter of this level knows it. */
export const knownRecipes = (level) => Object.keys(RECIPES).filter((id) => RECIPES[id].skill <= level);
