// What quests may ask to be brought. Ids are those of shared/crafting.js MATERIALS; server/test/saga.test.js compares them.
const RAW = { 2: 'Cold Salts', 3: 'Conductive Mineral', 4: 'Marine Fiber', 6: 'Sail Reed', 7: 'Seed Stock', 8: 'Reagent Precursors', 9: 'Sun-worked Blanks',
  10: 'Precision Blanks', 13: 'Glass Blanks', 14: 'Gear Blanks', 15: 'Rated Bearings' };
export const GOODS = {
  timber: 'Timber', fibre: 'Fibre', herb: 'Herbs', stone: 'Stone', ore: 'Ore', hide: 'Hide', bone: 'Bone',
  leather: 'Leather', ingot: 'Ingot', 'dried-meat': 'Dried Meat', broth: 'Herb Broth', stew: 'Hunter\'s Stew', salve: 'Field Salve',
  ...Object.fromEntries(Object.entries(RAW).map(([n, name]) => [`raw-${n}`, name])),
};
