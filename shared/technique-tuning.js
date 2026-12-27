// What a technique costs and does, wherever it sits on the bar. The number belongs to the technique, not to the key it
// is bound to: a short cut comes back quickly and hits lightly, a slow spell is dear and hits hard. The generator writes
// the thirty default bars with these numbers, and a technique swapped in by the player is priced by the same rules.

/** Hand-set recharge (s) and wind-up (s) for the techniques of the thirty default bars. */
const SET = {
  // Fire
  'linear/meteor': [5, .2], 'codex/solarlash': [7, .2], 'linear-ext/firePortal': [14, .3], 'linear-ext/fire': [18, .2],
  'linear-ext/pyre': [9, .4], 'matrix-atelier/chimneycoil': [5.5, .25], 'handcast/phoenix': [14, .45], 'linear-extended/ward': [20, .65],
  // Frost
  'linear/ice': [4.5, .15], 'codex/avalanche': [8, .25], 'codex/whiteout': [6, .2], 'matrix-atelier/iceauger': [12, .35],
  'handcast/glacial': [5, .3], 'codex/permafrost': [9, .4], 'vfx-shots/cryo': [13, .3], 'linear/glacier': [19, .7],
  // Storm
  'collective/chain': [5, .15], 'atlas/relay': [7, .2], 'codex/balllightning': [10, .3], 'linear-ext/boost': [16, .15],
  'linear-ext/electrical': [6, .35], 'matrix-atelier/stormstitch': [8, .3], 'linear/snare': [13, .45], 'vfx-shots-2/tempest': [17, .6],
  // Water
  'codex/riptide': [6, .2], 'codex/glasstide': [8, .2], 'codex/pearltempest': [10, .25], 'vfx-shots/mercury': [15, .4],
  'codex/maelstrom': [7, .4], 'matrix-atelier/nautiluswake': [8, .3], 'codex/brine': [12, .45], 'linear-extended/ink': [18, .6],
  // Earth
  'linear-ext/earth': [7, .3], 'collective/dune': [9, .3], 'matrix-new/obsidianwall': [12, .35], 'linear-extended/quake': [17, .45],
  'codex/facetvolley': [6, .25], 'matrix-new/geode': [8, .45], 'codex/basalt': [11, .45], 'matrix-new/crystallineheart': [15, .45],
  // Wind
  'codex/zephyr': [4, .1], 'matrix-new/gale': [5.5, .15], 'collective/sonic': [7.5, .2], 'codex/shearwall': [10, .25],
  'codex/sirennote': [5, .25], 'codex/downburst': [7, .4], 'codex/crosscut': [10, .3], 'codex/vortexbell': [13, .45],
  // Nature
  'codex/seedstorm': [7, .2], 'codex/thornvolley': [9, .25], 'collective/spore': [12, .4], 'linear-ext/portal': [16, .3],
  'codex/pollen': [5, .35], 'matrix-atelier/samara-return': [7, .3], 'codex/bloomcrown': [11, .45], 'linear-extended/growth': [18, .6],
  // Poison
  'linear-extended/venom': [8, .15], 'codex/miasma': [10, .2], 'codex/bilelance': [13, .25], 'codex/noxioushalo': [17, .4],
  'codex/plague': [6, .4], 'matrix-atelier/gall-retort': [8, .3], 'codex/acidchoir': [12, .45], 'codex/sporecoffin': [15, .45],
  // Light
  'codex/noonblade': [5, .15], 'codex/haloguillotine': [7, .2], 'casting/chains': [11, .35], 'codex/seraph': [15, .4],
  'linear/beam': [6, .45], 'collective/prism': [9, .45], 'codex/photonwell': [13, .45], 'linear-extended/rend': [20, .7],
  // Cosmic
  'codex/pulsar': [5, .2], 'codex/redshift': [7, .2], 'codex/cometharpoon': [10, .25], 'casting/wolf': [15, .4],
  'codex/nebula': [7, .4], 'codex/masslance': [9, .35], 'codex/darkwell': [14, .45], 'linear-extended/astral': [21, .7],
  // Shadow
  'handcast/voidslash': [6, .15], 'matrix-new/voidstep': [9, .1], 'codex/nightfall': [12, .25], 'matrix-new/umbra': [16, .35],
  'codex/eclipseneedle': [5, .25], 'codex/wraiths': [8, .4], 'codex/shadepuppet': [12, .45], 'codex/voidbloom': [17, .6],
  // Blood
  'codex/arterial': [5, .15], 'codex/heartstake': [8, .2], 'codex/sanguine': [11, .3], 'codex/clotarmor': [15, .4],
  'handcast/flux': [5, .3], 'codex/hemorrhage': [8, .45], 'codex/baptism': [12, .45], 'matrix-new/bloodroot': [19, .65],
  // Arcane
  'matrix-new/aetherblade': [5, .15], 'codex/doppel': [8, .2], 'codex/glyphs': [11, .25], 'linear-ext/magic': [18, .2],
  'codex/leywhip': [4.5, .25], 'atlas/echoes': [7, .4], 'codex/runemeteor': [10, .45], 'linear-extended/cascade': [15, .45],
  // Time
  'collective/blink': [9, .1], 'codex/pendulum': [12, .25], 'codex/secondself': [16, .3], 'atlas/parallax': [20, .1],
  'atlas/recall': [6, .25], 'atlas/stillpoint': [9, .4], 'codex/hourglass': [13, .45], 'codex/stasisbell': [17, .55],
  // Tech
  'atlas/chakram': [4.5, .15], 'codex/gimbal': [6, .2], 'vfx-shots-2/blades': [8.5, .25], 'linear-extended/cyber': [11, .25],
  'collective/aegis': [7, .4], 'atlas/polarity': [10, .45], 'atlas/reversal': [14, .45], 'handcast/drone': [22, .3],
};
/** The signature (R) of each default bar: recharge and wind-up. Anything else set in that place takes [45, 0.9]. */
const SIGNATURE = {
  'collective/swarm': [36, .7], 'casting/dragon': [52, 1.1], 'handcast/frost': [38, .7], 'codex/calving': [50, 1.1],
  'linear/thunder': [32, .6], 'casting/gyro': [54, 1], 'casting/shark': [40, .8], 'linear-ext/kraken': [48, 1],
  'codex/keystone': [46, .9], 'casting/amethyst': [44, 1], 'collective/tempest': [30, .6], 'codex/overtone': [42, .9],
  'casting/reliquary': [44, .8], 'vfx-shots-2/sakura': [48, 1], 'handcast/toxic': [40, .7], 'codex/vitriol': [46, 1],
  'casting/lance': [42, .9], 'matrix-new/starfall': [55, 1.2], 'collective/graviton': [38, .8], 'casting/tome': [56, 1.2],
  'codex/umbral': [34, .6], 'handcast/shard': [46, 1], 'collective/crimson': [36, .7], 'vfx-shots-2/eclipse': [50, 1.1],
  'matrix-new/mirage': [40, .7], 'vfx-shots-2/paper': [48, 1], 'collective/chrono': [50, .7], 'codex/chronowell': [44, 1],
  'codex/railgun': [35, .8], 'codex/orbital': [52, 1.1],
};

const half = (n) => Math.round(n * 2) / 2;
/** The place of a borrowed cast (the Eteru catalogue) is priced by the key: [recharge, mana, power]. */
export const SLOT_BUDGET = Object.freeze([[6, 12, 32], [9, 18, 40], [13, 24, 52], [18, 30, 64], [45, 45, 95]].map(([cooldown, mana, damage]) => Object.freeze({ cooldown, mana, damage })));

/** Reach costs power: what covers more ground hits each body for less. */
const spread = (a) => {
  if (a.shape === 'zone') return a.radius <= 2.4 ? 1 : a.radius <= 3.4 ? .93 : a.radius <= 4.4 ? .88 : a.radius <= 5 ? .84 : .8;
  return a.range >= 24 ? .94 : 1;
};

/**
 * Recharge, mana, power and wind-up of `ability`. `signature`: it sits in the fifth place. `power`: the hero's own scale,
 * so what an Oath earns through its rule is not paid twice.
 */
export function tuneTechnique(ability, signature = false, power = 1) {
  const a = ability, still = a.shape === 'self', area = a.shape === 'zone' || a.shape === 'summon';
  let [cooldown, castTime] = (signature ? SIGNATURE : SET)[a.id] ?? [];
  if (!cooldown) {
    cooldown = signature ? 45 : still ? 16 : a.shape === 'summon' ? 18
      : half(5 + Math.min(4, a.sourceCooldown ?? 3) * 1.1 + (a.shape === 'zone' ? Math.min(6, a.radius) * 1.1 : 0) + (a.family ? 1.5 : 0));
    castTime = signature ? .9 : area ? .45 : .25;
  }
  const mana = signature ? cooldown : 2.35 * cooldown ** .88 * (still ? .8 : 1);
  const damage = (signature ? 4.5 : 7.6) * cooldown ** .8 * spread(a) * (1 + (castTime - (signature ? .9 : .25)) * .4) * power;
  return { cooldown, mana: Math.round(mana), damage: still ? 0 : Math.round(damage), castTime };
}
