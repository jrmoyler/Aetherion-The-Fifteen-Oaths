// Which animaJS animals live where in Aetherion.
//
// A *community* is a small cast that belongs together on one kind of ground (a red deer family, the birds of a
// hedge, the cats of a town). It names the animaJS habitat it is simulated as (`lib`), the ground it needs
// (`where`), when it is about (`hours`) and how far it roams (`r`, metres). A *realm* lists the communities it
// holds for each kind of ground. Placement, streaming and budgets read these tables; nothing here imports Three.js.
//
// Pure data. The tests check every pack and every species of the animaJS catalogue against it.

/** Kinds of ground a site can stand on. */
export const GROUNDS = Object.freeze(['land', 'shore', 'water', 'deep', 'edge', 'city']);

/**
 * Cast entries are `key`, `key*count` or `key*count<leader` (young that follow the first adult of that key).
 * The order is the priority: lower quality tiers keep the first species and thin the counts.
 */
const C = (lib, where, r, cast, extra = {}) => Object.freeze({ lib, where, r, hours: 'any', cast: Object.freeze(cast), ...extra });

export const COMMUNITIES = Object.freeze({
  // ---- wild herds -------------------------------------------------------------------------------------------
  redDeer: C('woodland', 'land', 44, ['red-hind*3', 'red-deer-calf*2<red-hind', 'red-deer']),
  roeDeer: C('woodland', 'land', 36, ['roe-doe*2', 'roe-fawn<roe-doe', 'roe-deer']),
  fallowDeer: C('woodland', 'land', 40, ['fallow-doe*3', 'fallow-deer', 'sika-deer*2']),
  boars: C('woodland', 'land', 34, ['wild-sow*2', 'boar-piglet*3<wild-sow', 'wild-boar']),
  bison: C('meadow', 'land', 46, ['european-bison*4']),
  elk: C('woodland', 'land', 44, ['eurasian-elk*2']),
  reindeer: C('alpine', 'land', 46, ['reindeer*6']),
  alpineHerd: C('alpine', 'land', 40, ['chamois*3', 'alpine-ibex*3', 'alpine-marmot*3'], { steep: true }),
  mouflon: C('alpine', 'land', 40, ['mouflon*5'], { steep: true }),
  // ---- small ground life ------------------------------------------------------------------------------------
  hares: C('meadow', 'land', 28, ['brown-hare*2', 'leveret*2<brown-hare', 'wild-rabbit*3', 'rabbit-kit*2<wild-rabbit']),
  steppeBurrows: C('meadow', 'land', 22, ['european-ground-squirrel*4', 'european-hamster*2', 'common-vole*2']),
  snowHares: C('alpine', 'land', 30, ['mountain-hare*3', 'rock-ptarmigan*4', 'stoat', 'alpine-salamander*2'], { steep: true }),
  woodFloor: C('woodland', 'land', 20, ['red-squirrel*3', 'common-shrew*2', 'slow-worm', 'fire-salamander*2', 'roman-snail*2', 'red-slug*2', 'european-mole', 'earthworm*3']),
  fieldSmall: C('meadow', 'land', 18, ['common-vole*4', 'least-weasel', 'european-mole', 'common-shrew', 'earthworm*3']),
  basking: C('meadow', 'land', 16, ['sand-lizard*3', 'adder', 'smooth-snake', 'slow-worm'], { hours: 'day', steep: true }),
  // ---- predators and hunting pairs --------------------------------------------------------------------------
  wolves: C('woodland', 'land', 52, ['wolf*3']),
  bear: C('woodland', 'land', 40, ['brown-bear']),
  lynx: C('woodland', 'land', 38, ['lynx', 'roe-doe*2'], { steep: true }),
  foxHunt: C('meadow', 'land', 30, ['red-fox', 'common-vole*4', 'wild-rabbit*2']),
  kestrelHunt: C('meadow', 'land', 34, ['kestrel', 'common-vole*5']),
  nightProwl: C('woodland', 'land', 34, ['badger*2', 'pine-marten', 'polecat', 'raccoon-dog', 'wildcat', 'wood-mouse*3', 'edible-dormouse'], { hours: 'night' }),
  jackals: C('meadow', 'land', 44, ['golden-jackal*2', 'raccoon-dog'], { hours: 'night' }),
  // ---- birds ------------------------------------------------------------------------------------------------
  hedgeBirds: C('hedgerow', 'land', 22, ['blackbird*2', 'robin', 'great-tit*2', 'blue-tit*2', 'chaffinch*2', 'wren', 'goldfinch*3'], { hours: 'day' }),
  treetops: C('woodland', 'land', 26, ['wood-pigeon*3', 'jay*2', 'great-spotted-woodpecker', 'green-woodpecker', 'song-thrush', 'nuthatch', 'bullfinch*2', 'cuckoo'], { hours: 'day' }),
  fieldBirds: C('meadow', 'land', 30, ['starling*6', 'skylark*2', 'pheasant', 'pheasant-hen*2', 'yellowhammer*2', 'linnet*3', 'tree-sparrow*3', 'white-wagtail', 'barn-swallow*3'], { hours: 'day' }),
  partridges: C('meadow', 'land', 26, ['grey-partridge*5', 'common-quail*3', 'collared-dove*2'], { hours: 'day' }),
  forestGrouse: C('woodland', 'land', 30, ['capercaillie*2', 'black-grouse*3', 'hazel-grouse*2'], { hours: 'day' }),
  raptors: C('meadow', 'land', 90, ['buzzard*2', 'red-kite*2', 'kestrel'], { hours: 'day', sky: true, steep: true }),
  cliffRaptors: C('alpine', 'land', 90, ['peregrine*2', 'jackdaw*5', 'black-redstart*2'], { hours: 'day', sky: true, steep: true }),
  woodRaptors: C('woodland', 'land', 60, ['sparrowhawk', 'jay*2', 'wood-pigeon*3'], { hours: 'day', sky: true }),
  crows: C('town', 'land', 34, ['carrion-crow*3', 'magpie*2', 'jackdaw*3', 'collared-dove*2'], { hours: 'day' }),
  swifts: C('town', 'land', 60, ['swift*5', 'house-martin*4'], { hours: 'day', sky: true, steep: true }),
  // ---- water ------------------------------------------------------------------------------------------------
  waterfowl: C('pond', 'water', 26, ['mallard*4', 'mute-swan*2', 'coot*2', 'tufted-duck*3', 'great-crested-grebe', 'moorhen*2']),
  geese: C('pond', 'water', 30, ['greylag-goose*4', 'canada-goose*3', 'mallard*2']),
  waders: C('pond', 'shore', 26, ['grey-heron', 'great-egret*2', 'white-stork*2', 'crane*2', 'kingfisher'], { hours: 'day' }),
  gulls: C('pond', 'shore', 60, ['black-headed-gull*6', 'common-tern*3', 'cormorant*2'], { hours: 'day', sky: true, steep: true }),
  fish: C('pond', 'deep', 14, ['roach*10', 'stickleback*8']),
  riverbank: C('river', 'shore', 24, ['eurasian-beaver*2', 'coypu*2', 'muskrat*2', 'water-vole*3']),
  otters: C('river', 'shore', 26, ['otter*2', 'roach*6']),
  pondLife: C('pond', 'shore', 12, ['common-frog*3', 'marsh-frog*2', 'tree-frog*2', 'grass-snake', 'dragonfly*2', 'damselfly*2', 'pond-skater*3']),
  // ---- insects the simulation knows -------------------------------------------------------------------------
  flowerMeadow: C('meadow', 'land', 9, ['peacock*2', 'small-tortoiseshell*2', 'brimstone', 'red-admiral', 'small-white*2', 'common-blue*2', 'meadow-brown*2', 'old-world-swallowtail', 'marbled-white', 'orange-tip', 'comma', 'bumblebee*2', 'honeybee*3'], { hours: 'day', micro: true }),
  flowerVisitors: C('garden', 'land', 8, ['hoverfly*2', 'hawk-moth', 'red-mason-bee*2', 'rose-chafer', 'ladybird*2', 'great-green', 'speckled-wood*2'], { hours: 'day', micro: true }),
  woodInsects: C('hedgerow', 'land', 8, ['european-hornet*2', 'firebug*4', 'garden-ant*5', 'speckled-wood*2', 'european-stag'], { micro: true }),
  // ---- night shift ------------------------------------------------------------------------------------------
  bats: C('meadow', 'land', 30, ['common-pipistrelle*5', 'common-midge*6', 'common-mosquito*5'], { hours: 'night', sky: true, steep: true }),
  glowWorms: C('hedgerow', 'land', 12, ['lesser-glow-worm*7', 'glow-worm*5', 'hedgehog', 'earwig*2', 'common-earwig*2'], { hours: 'night' }),
  owls: C('woodland', 'land', 50, ['tawny-owl', 'eagle-owl', 'wood-mouse*4', 'hedgehog'], { hours: 'night', sky: true, steep: true }),
  barnOwl: C('farmland', 'edge', 44, ['barn-owl', 'common-vole*4', 'house-mouse*2', 'stone-marten'], { hours: 'night', sky: true }),
  // ---- farms at the edge of a sanctuary city ---------------------------------------------------------------
  dairyHerd: C('farmland', 'edge', 30, ['cow*2', 'calf<cow', 'simmental-cow*2', 'simmental-calf<simmental-cow', 'brown-swiss', 'jersey', 'bull']),
  beefHerd: C('farmland', 'edge', 30, ['highland-cow*2', 'highland-calf<highland-cow', 'angus*2', 'galloway', 'limousin']),
  buffalo: C('farmland', 'edge', 28, ['water-buffalo*3', 'buffalo-calf<water-buffalo']),
  sheepFlock: C('farmland', 'edge', 28, ['sheep*3', 'lamb*2<sheep', 'merino*2', 'ram', 'heath-sheep', 'blackhead-sheep', 'shorn-sheep', 'border-collie']),
  goats: C('farmland', 'edge', 24, ['goat*2', 'goat-kid*2<goat', 'billy-goat', 'alpine-goat*2', 'boer-goat', 'pygmy-goat*2']),
  camelids: C('farmland', 'edge', 26, ['alpaca*3', 'alpaca-cria<alpaca', 'llama*2', 'llama-cria<llama']),
  paddock: C('farmland', 'edge', 32, ['horse', 'foal<horse', 'grey-horse', 'haflinger', 'friesian', 'pony', 'pony-foal<pony']),
  carters: C('farmland', 'edge', 20, ['draft-horse', 'mule', 'donkey', 'donkey-foal<donkey'], { road: true, harness: Object.freeze({ 'draft-horse': 'shafts', mule: 'halter', donkey: 'bridle' }) }),
  pigs: C('farmland', 'edge', 18, ['pig', 'piglet*3<pig', 'saddleback-pig', 'mangalica', 'vietnamese-pig', 'miniature-pig']),
  poultryYard: C('farmland', 'edge', 16, ['hen*3', 'chick*4<hen', 'rooster', 'turkey-hen', 'turkey-poult*2<turkey-hen', 'turkey', 'guinea-fowl', 'guinea-keet*2<guinea-fowl', 'domestic-quail*2'], { hours: 'day' }),
  peafowl: C('farmland', 'edge', 20, ['indian-peacock', 'peahen*2', 'domestic-pigeon*4'], { hours: 'day' }),
  farmPond: C('farmland', 'edge', 18, ['domestic-duck*2', 'duckling*3<domestic-duck', 'domestic-goose', 'gosling*2<domestic-goose', 'domestic-drake', 'runner-duck*2', 'muscovy-duck'], { hours: 'day' }),
  rabbitry: C('farmland', 'edge', 12, ['domestic-rabbit', 'domestic-rabbit-kit*2<domestic-rabbit', 'lop-rabbit', 'german-giant', 'dwarf-rabbit*2', 'guinea-pig*2']),
  farmDogs: C('farmland', 'edge', 24, ['farm-dog', 'puppy<farm-dog', 'bernese-mountain-dog', 'shepherd-dog', 'farm-terrier']),
  // ---- inside the walls -------------------------------------------------------------------------------------
  cityCats: C('town', 'city', 30, ['domestic-cat', 'kitten*2<domestic-cat', 'black-cat', 'calico-cat', 'white-cat']),
  cityFineCats: C('town', 'city', 28, ['persian-cat', 'persian-kitten<persian-cat', 'siamese-cat', 'siamese-kitten<siamese-cat', 'norwegian-forest-cat', 'norwegian-forest-kitten<norwegian-forest-cat']),
  cityDogs: C('town', 'city', 34, ['labrador', 'dachshund', 'airedale-terrier', 'pomeranian', 'chow-chow']),
  cityBirds: C('town', 'city', 36, ['feral-pigeon*6', 'house-sparrow*5', 'domestic-pigeon*3', 'collared-dove*2', 'black-redstart'], { hours: 'day' }),
  cityWalls: C('town', 'city', 24, ['wall-lizard*3', 'house-fly*3', 'jackdaw*2'], { hours: 'day' }),
  cityVermin: C('town', 'city', 26, ['brown-rat*3', 'black-rat*2', 'house-mouse*3', 'cockroach*4', 'raccoon', 'stone-marten'], { hours: 'night' }),
});

/**
 * Insects animaJS can pose but does not simulate (53 of them). They are placed beside the camera with the
 * seekable samplers, a few at a time. `rig` says what the sampler needs: `ground`, `water` (an open surface),
 * `perch` (a stem or leaf above the ground) or `flower` (a bloom to visit, with a place to rest).
 */
export const MICRO = Object.freeze({
  temperate: Object.freeze({ ground: ['ground-beetle', 'ant', 'cricket', 'weevil', 'rove-beetle', 'burying-beetle', 'click-beetle'], perch: ['flower-chafer', 'checkered-beetle', 'leaf-beetle', 'tortoise-beetle', 'shining-chafer', 'lacewing', 'caddisfly'], flower: ['swallowtail', 'robber-fly', 'crane-fly'] }),
  woodland: Object.freeze({ ground: ['stag-beetle', 'longhorn-beetle', 'dung-beetle', 'mole-cricket', 'rhinoceros-beetle'], perch: ['cicada', 'jewel-beetle', 'stick-insect', 'net-winged-beetle', 'blister-beetle', 'silk-moth', 'mantidfly'], flower: ['ichneumon-wasp', 'hornet'] }),
  wetland: Object.freeze({ ground: ['katydid', 'treehopper', 'firefly'], perch: ['dobsonfly', 'assassin-bug', 'caddisfly'], flower: ['mosquito', 'crane-fly'], water: ['water-strider', 'whirligig-beetle', 'diving-beetle', 'water-scavenger'] }),
  arid: Object.freeze({ ground: ['darkling-beetle', 'tiger-beetle', 'bombardier-beetle', 'hister-beetle', 'locust', 'termite-soldier'], perch: ['mantis', 'assassin-bug', 'cicada'], flower: ['robber-fly'] }),
  exotic: Object.freeze({ ground: ['hercules-beetle', 'goliath-beetle', 'firefly', 'locust'], perch: ['orchid-mantis', 'mantis', 'stick-insect', 'jewel-beetle'], flower: ['monarch-butterfly', 'dead-leaf-butterfly', 'swallowtail'] }),
});

/**
 * The fifteen realms. `density` is the chance that a spot holds a site at all (harsh realms are sparse), and each
 * list is drawn from evenly. A community can be listed twice to make it commoner.
 */
const R = (density, micro, grounds) => Object.freeze({ density, micro, ...Object.fromEntries(GROUNDS.map((g) => [g, Object.freeze(grounds[g] ?? [])])) });
const CITY = ['cityCats', 'cityBirds', 'cityDogs', 'cityBirds', 'cityWalls', 'cityVermin'];

export const REALM_HABITATS = Object.freeze({
  volcanic: R(.3, 'arid', { land: ['basking', 'cliffRaptors', 'bats', 'crows', 'jackals'], shore: ['gulls'], edge: ['carters', 'goats', 'barnOwl'], city: ['cityCats', 'cityBirds', 'cityWalls', 'cityVermin', 'cityDogs'] }),
  glacial: R(.34, 'arid', { land: ['reindeer', 'snowHares', 'wolves', 'cliffRaptors', 'reindeer', 'owls'], shore: ['gulls'], water: ['geese'], deep: ['fish'], edge: ['farmDogs', 'goats', 'beefHerd'], city: ['cityFineCats', 'cityDogs', 'cityBirds', 'cityVermin'] }),
  alpine: R(.45, 'temperate', { land: ['alpineHerd', 'mouflon', 'snowHares', 'cliffRaptors', 'bear', 'lynx', 'alpineHerd', 'forestGrouse', 'owls'], shore: ['waders'], water: ['waterfowl'], deep: ['fish'], edge: ['goats', 'beefHerd', 'sheepFlock', 'farmDogs'], city: CITY }),
  coast: R(.55, 'wetland', { land: ['hares', 'fieldBirds', 'foxHunt', 'flowerMeadow', 'raptors', 'partridges', 'bats', 'swifts'], shore: ['gulls', 'waders', 'pondLife', 'gulls', 'otters'], water: ['waterfowl', 'geese'], deep: ['fish'], edge: ['poultryYard', 'farmPond', 'sheepFlock', 'paddock', 'barnOwl'], city: CITY }),
  canyon: R(.34, 'arid', { land: ['basking', 'mouflon', 'cliffRaptors', 'kestrelHunt', 'jackals', 'steppeBurrows', 'bats'], shore: ['riverbank', 'waders'], water: ['waterfowl'], deep: ['fish'], edge: ['goats', 'carters', 'camelids'], city: CITY }),
  cliffs: R(.5, 'temperate', { land: ['cliffRaptors', 'hares', 'fieldBirds', 'kestrelHunt', 'partridges', 'crows', 'flowerVisitors', 'bats'], shore: ['gulls', 'gulls', 'waders'], water: ['waterfowl', 'geese'], deep: ['fish'], edge: ['sheepFlock', 'paddock', 'goats', 'farmDogs', 'barnOwl'], city: CITY }),
  forest: R(.7, 'woodland', { land: ['redDeer', 'roeDeer', 'fallowDeer', 'boars', 'wolves', 'bear', 'lynx', 'woodFloor', 'treetops', 'hedgeBirds', 'forestGrouse', 'woodRaptors', 'nightProwl', 'woodInsects', 'bison', 'elk', 'owls', 'glowWorms'], shore: ['riverbank', 'pondLife', 'otters'], water: ['waterfowl'], deep: ['fish'], edge: ['pigs', 'farmDogs', 'paddock', 'rabbitry', 'barnOwl'], city: CITY }),
  marsh: R(.65, 'wetland', { land: ['boars', 'elk', 'pondLife', 'hedgeBirds', 'glowWorms', 'bats', 'roeDeer', 'woodFloor'], shore: ['waders', 'riverbank', 'pondLife', 'otters', 'waders'], water: ['waterfowl', 'geese'], deep: ['fish'], edge: ['buffalo', 'farmPond', 'pigs', 'barnOwl'], city: CITY }),
  meadow: R(.7, 'temperate', { land: ['hares', 'fieldBirds', 'flowerMeadow', 'foxHunt', 'kestrelHunt', 'raptors', 'roeDeer', 'fieldSmall', 'partridges', 'flowerVisitors', 'hedgeBirds', 'glowWorms', 'bats', 'steppeBurrows'], shore: ['waders', 'pondLife', 'riverbank'], water: ['waterfowl', 'geese'], deep: ['fish'], edge: ['dairyHerd', 'sheepFlock', 'paddock', 'poultryYard', 'pigs', 'rabbitry', 'farmPond', 'goats', 'farmDogs', 'barnOwl', 'carters'], city: CITY }),
  highland: R(.5, 'temperate', { land: ['redDeer', 'wolves', 'bear', 'forestGrouse', 'snowHares', 'raptors', 'owls', 'treetops', 'lynx', 'woodFloor'], shore: ['riverbank', 'waders'], water: ['geese'], deep: ['fish'], edge: ['beefHerd', 'sheepFlock', 'paddock', 'farmDogs'], city: CITY }),
  badlands: R(.3, 'arid', { land: ['basking', 'jackals', 'raptors', 'steppeBurrows', 'crows', 'bats'], shore: ['waders'], edge: ['carters', 'goats', 'camelids'], city: ['cityCats', 'cityBirds', 'cityWalls', 'cityVermin', 'cityDogs'] }),
  crimson: R(.6, 'exotic', { land: ['fallowDeer', 'hedgeBirds', 'flowerMeadow', 'woodInsects', 'flowerVisitors', 'treetops', 'glowWorms', 'foxHunt', 'woodRaptors'], shore: ['waders', 'pondLife'], water: ['waterfowl'], deep: ['fish'], edge: ['peafowl', 'rabbitry', 'paddock', 'poultryYard', 'farmPond'], city: ['cityFineCats', 'cityBirds', 'cityDogs', 'cityBirds', 'cityWalls', 'cityVermin'] }),
  terraces: R(.6, 'exotic', { land: ['flowerMeadow', 'fieldBirds', 'hares', 'partridges', 'flowerVisitors', 'kestrelHunt', 'bats', 'swifts'], shore: ['waders', 'pondLife', 'waders'], water: ['waterfowl', 'geese'], deep: ['fish'], edge: ['buffalo', 'goats', 'camelids', 'poultryYard', 'pigs', 'farmPond', 'peafowl', 'carters'], city: CITY }),
  plateau: R(.45, 'arid', { land: ['bison', 'steppeBurrows', 'raptors', 'basking', 'jackals', 'partridges', 'hares', 'kestrelHunt'], shore: ['waders'], water: ['geese'], deep: ['fish'], edge: ['camelids', 'paddock', 'beefHerd', 'goats'], city: CITY }),
  industrial: R(.32, 'temperate', { land: ['crows', 'foxHunt', 'bats', 'swifts', 'crows'], shore: ['gulls'], edge: ['carters', 'farmDogs', 'barnOwl', 'carters'], city: ['cityDogs', 'cityCats', 'cityBirds', 'cityVermin', 'cityVermin', 'cityBirds'] }),
});

/** `key*count<leader` → { key, count, leader }. */
export function parseCast(entry) {
  const [head, leader = null] = entry.split('<');
  const [key, count = '1'] = head.split('*');
  return { key, count: Number(count), leader };
}

/** Species of a community, in priority order. */
export const communitySpecies = (id) => COMMUNITIES[id].cast.map((entry) => parseCast(entry).key);

/** Every community a realm can hold, on any ground. */
export function realmCommunities(biome) {
  const realm = REALM_HABITATS[biome];
  return realm ? [...new Set(GROUNDS.flatMap((ground) => realm[ground]))] : [];
}

/** Species keys of a realm's near-camera insects. */
export function realmMicro(biome) {
  const set = MICRO[REALM_HABITATS[biome]?.micro];
  return set ? [...new Set(Object.values(set).flat())] : [];
}

/** What the sampler of a near-camera insect needs, from the realm's own table. */
export function microRig(biome, key) {
  const set = MICRO[REALM_HABITATS[biome]?.micro] ?? {};
  return Object.keys(set).find((rig) => set[rig].includes(key)) ?? null;
}

/** Every species the tables place somewhere: by a community in a realm, or beside the camera. */
export function placedSpecies() {
  const placed = new Map();
  const note = (key, where) => { if (!placed.has(key)) placed.set(key, new Set()); placed.get(key).add(where); };
  for (const biome of Object.keys(REALM_HABITATS)) {
    for (const id of realmCommunities(biome)) for (const key of communitySpecies(id)) note(key, biome);
    for (const key of realmMicro(biome)) note(key, biome);
  }
  return placed;
}

/**
 * The cast of a community on a quality tier: at most `maxSpecies` kinds, counts scaled by `density` (never below
 * one of a kind that is kept, and young never outnumber what their tier allows).
 */
export function castFor(id, { maxSpecies = 99, density = 1, maxAnimals = 99 } = {}) {
  const out = [];
  let total = 0;
  for (const entry of COMMUNITIES[id].cast) {
    if (out.length >= maxSpecies || total >= maxAnimals) break;
    const { key, count, leader } = parseCast(entry);
    if (leader && !out.some((member) => member.key === leader)) continue;
    const n = Math.min(maxAnimals - total, Math.max(1, Math.round(count * density)));
    out.push({ key, count: n, leader });
    total += n;
  }
  return out;
}
