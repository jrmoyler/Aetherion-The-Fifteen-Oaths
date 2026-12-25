/**
 * Rebuild the Matrix catalog from Eteru-ThreeJS-VFX v2026.12.17.
 * Run node scripts/eteru-catalog.mjs /path/to/Eteru-ThreeJS-VFX [--check]
 * after installing the source project's dependencies. Generated descriptions,
 * identities and facets derive from SunneV's Apache-2.0 licensed catalog.
 * The Matrix element refinements, targeting, cooldowns and ranges are local.
 */
import { tune } from './eteru-balance.mjs';
import { strict as assert } from 'node:assert';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ELEMENT_GROUPS } from '../packs/sandbox/src/config/elements.js';

const revision = '3b8ed653adbe334631e3e8b8bbf98122016b8641';
const checkout = resolve(process.argv[2] || '../Eteru-ThreeJS-VFX');
const source = pathToFileURL(checkout + '/');
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' }).trim();
if (git('rev-parse', 'HEAD') !== revision || git('status', '--porcelain')) {
  throw Error(`Expected a clean SunneV/Eteru-ThreeJS-VFX checkout at ${revision}`);
}
const { byId, categories, keyOfId } = await import(new URL('src/catalog/collection.js', source));
const { facetsOf } = await import(new URL('src/catalog/taxonomy.js', source));
const lock = JSON.parse(await readFile(new URL('ids.lock.json', source), 'utf8'));
const elements = new Set(ELEMENT_GROUPS.map(({ id }) => id));
const schoolMap = {
  Earth: 'earth', Water: 'water', Ice: 'frost', Nature: 'nature', Fire: 'fire',
  Blood: 'blood', Poison: 'poison', Air: 'wind', Shadow: 'shadow', Metal: 'force',
  Lightning: 'storm', Light: 'light', Cosmos: 'cosmic', Arcane: 'arcane',
};

const span = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
function overrides(groups) {
  const bySourceId = new Map();
  for (const [value, ids] of Object.entries(groups)) {
    for (const id of ids) {
      assert(byId.has(id) && !bySourceId.has(id), 'Unknown or repeated override for #' + id);
      bySourceId.set(id, value);
    }
  }
  return bySourceId;
}

// Use public IDs for reviewed exceptions. Words alone are ambiguous. "Glass
// Thaw" is water, "Diamond Dust" is snow, and "Abyssal Trident" is oceanic.
// Preserve the original school on every entry, even when refining its element.
// Resolve mixed effects by the action or material delivered at contact.
// Keep explicit elemental variants, e.g. the quartz edge of a heavy clash.
// Metal blades and strikes use Force, machinery uses Tech, raw ore uses Earth.
const refinements = overrides({
  tech: [209,214,230,231,234,240,353,366,374,378,379,382,393,394,523,894,2728,2784,2899,3032,
    3045,3049,3227,3244,3249,3252,3253,3256,3258,3259,3327,3375,3377,3385,3623,3624,3625,3629,
    3630,3647,3739,3749,3754,3757,3763,3766,3785,3789,3795,4016,4036,4065,4265,4278,4448,4518,
    4538,4550,4648,4649,4650,4668,4826],
  earth: [137,585,2943,3319,3352,3543,3924,3927,4077,4078,4492],
  water: [183,192,648,837,...span(1791,1800),3236,3750,3806,3861,4120,4216,4219,4344,4347,4434,
    4890],
  force: [253,257,264,265,268,295,297,321,324,337,388,397,673,674,675,683,832,834,887,2879,
    3006,3015,3023,3029,3037,3050,3083,3340,3504,4020,4031,4032,4033,4040,4052,4173,4175,4179,
    4662,4663,4848,4850,4851,4852,4854],
  crystal: [
    ...Array.from({length:16}, (_, i) => 1984 + 10*i), // Heavy Clashes · Quartz
    120,219,225,226,345,561,589,597,689,2715,2733,2769,2893,3223,3284,3345,3452,3455,3733,3854,
    3912,3971,3987,4163,4509,4755,4840,4847,4849,4853,4856,4857],
  gravity: [200,659,660,661,795,965,2819,3184,3204,3254,3305,3393,3431,3501,3505,3507,3508,
    3550,3561,3596,3600,4003,4018,...span(4021,4024),4027,4028,4054,4056,4080,4091,4131,4134,
    4137,4140,4385,...span(4617,4620),4676,4726,4727,4730,4778,4834,4875,4877,4878],
  holy: [274,284,639,701,...span(703,706),...span(708,718),720,721,722,726,727,728,
    ...span(731,734),737,738,739,...span(741,744),...span(746,750),805,847,870,918,932,940,954,
    959,1685,2581,2605,2761,2780,2828,2876,2891,3163,3168,3199,3281,3283,3286,3288,3974,4231,
    4235,4239,4240,4264,4269,4524,4529,4561,4586,4588,4589,4869,4874,4926],
  illusion: [
    ...Array.from({length:8}, (_, i) => 2506 + 10*i), // Spatial Rifts · Illusion
    87,680,681,691,696,768,825,826,827,838,891,909,912,926,2852,3332,3461,3464,3491,3517,3536,
    3772,3979,4006,4041,4042,4079,4081,4082,4086,4089,4095,4253,4480,4534,4742,4751],
  motion: [3,27,28,29,32,34,42,47,50,134,851,886,888,896,914,916,936,942,992,
    ...span(3011,3014),3017,3018,3020,3021,3024,3028,3036,3322,3378,3726,3730,3871,4311,4312,
    4315,4316,4317,4358],
  sound: [248,249,365,516,546,690,780,839,913,966,2718,2812,2856,2946,2973,3115,3126,3161,3165,
    3167,3257,3323,3457,3481,3565,3910,4254,4327,4428],
  time: [...span(667,672),848,898,964,...span(2721,2726),2729,2730,2830,2874,2888,3099,3108,
    3149,3181,3185,3251,...span(3291,3295),3299,3339,3364,3384,3473,3482,3484,3485,3515,3563,
    3567,3657,3869,3998,4296,4389,4397,4513,...span(4731,4735),4814],
  void: [753,763,764,784,786,800,864,892,960,2260,2522,2572,2737,2815,2894,3116,3137,3437,3587,
    3591,4059,4135,4408,4443,4525,4580,4616,4741,4752,4759],
  cosmic: [350,685,3092,3158,3182,3203,3205,3208,3260,3435,3492,3555,3579,3863,3864,3889,3973,
    4000,4030,4132,4201,4284,4288,4300,4388,4414,4553,4611,4612,4615,4627,4629,4630,4677,4721,
    4722,4728,4729,4746,4748,4753,4756,4758,4760,4762,4775,4821,4824,4876,4897,4904,4912,4922,
    4923],
  fire: [3219,3759,3813,3818,3820,4202,4203,4206,4292,4297,4298,4331,4747,4819,4846,4863,
    4903,4913],
  frost: [115,4226,4229],
  light: [395,2754,2799,3214,3405,3771,3792,3799,4533,4656,4658,4906,4927],
  nature: [2915,2916,3390,3449,4237,4258,4374,4377,4380,4427,4508,4515,4523],
  shadow: [4105,4108,4154,4156,4157,4198,4257],
  storm: [3250,3829,4026,4272,4275,4279,4468,4505,4667,4827,4844,4916,4917],
  poison: [947],
  wind: [123,148,2952,2955,2956,2958,3022,3506,4073,4530],
  arcane: [3342,4337,4672,4673,4864,4865,4866],
});

// Each group of five uses the same launch and source school. At collision
// the rendered payload takes over. Rows follow the public variant order.
const clashOutcomes = [
  ['water', 'frost', 'storm', 'water', 'water'],     // waves
  ['frost', 'water', 'storm', 'crystal', 'crystal'], // ice and magma
  ['storm', 'crystal', 'wind', 'storm', 'earth'],    // lightning and basalt
  ['frost', 'storm', 'frost', 'frost', 'crystal'],   // polar winds
  ['water', 'storm', 'fire', 'wind', 'light'],       // crossing blades
  ['water', 'crystal', 'storm', 'fire', 'nature'],   // vines
  ['water', 'crystal', 'wind', 'light', 'light'],    // refracted light
  ['water', 'storm', 'wind', 'cosmic', 'gravity'],   // orbital streams
].flat();

function elementOf(effect, facets) {
  if (effect.kind === 'conflux') {
    assert.equal(effect.id, 4681 + effect.variant);
    return clashOutcomes[effect.variant];
  }
  if (refinements.has(effect.id)) return refinements.get(effect.id);
  if (facets.element === 'Metal' && effect.kind === 'plumes') return 'tech';
  return schoolMap[facets.element];
}

// Eteru roles describe the VFX. Combat roles follow the depicted action.
// Eteru classifies a telekinetic push as a water-flow environment.
// "Poisoned" and "Rooted" are support auras that go on a hostile target.
const gameplayRoles = overrides({
  // Weapon preparation, parries and scenery splashes belong to the bearer
  // or the field, even if their underlying renderer uses an impact or hit.
  feedback: [287,288,293,394,877,893,950],
  environment: [100,154,160,162,164,167,174,177,178,182,183,184,188,196,197,246,430,497,518,541],
  attack: [231,233,320,336,404,405,412,417,420,428,431,444,446,453,459,460,462,466,467,475,476,
    489,491,492,498,499,500,509,516,529,543,548,551,552,557,560,572,573,574,583,
    588,595,597,603,604,606,607,612,615,616,619,620,622,630,635,637,642,644,659,674,
    684,690,712,722,741,754,766,780,795,955,960,
    // Cataclysms use an orbital impact, including Gates and Hourglass.
    ...span(1513,1524),...span(1573,1584),...span(1633,1644),...span(1693,1704),...span(1717,1728),
    // Relic weapons and the bow, talon and judgment sequences from Celestial Wings.
    2706,2715,2717,2718,2733,2736,2737,2742,2743,2744,2746,2748,2749,2750,
    3102,3107,...span(3111,3119),3131,3132,3137,3138,3139,3149,...span(3155,3158),
    ...span(3171,3177),3179,3180,3181,3184,3188,3189,3191,3192,3194,3195,3197,3198,
    // Arcane Summons with falling projectiles, seismic waves or explosive finales.
    3201,3202,3203,3204,3205,3207,3208,3210,3211,3213,3215,3216,3218,3221,3224,3226,
    3227,3229,3233,3235,3237,3241,3242,3244,3248,3249,3250,3251,3252,3253,3255,3257,
    3258,3259,3262,3264,3266,3267,3269,3273,3279,3280,3295,3299,
    // Grimoire volleys, Ritual impacts and Astral Arsenal weapons.
    3409,...span(3411,3420),3428,3434,3435,3440,3452,3453,3455,3456,3459,3462,3464,
    3469,3470,3474,3477,3480,3487,3488,3492,3499,
    ...span(4201,4210),4212,4214,4216,4221,4222,4224,4225,4229,4230,4245,4256,
    4261,4262,4265,4271,4273,4274,4275,4276,4279,4280,4287,...span(4289,4300),
    4426,4433,4547,4905,4906,4925],
  debuff: [232,425,427,455,457,465,482,508,524,532,545,559,562,564,570,576,581,590,
    605,624,626,627,631,634,636,673,678,687,692,695,715,728,760,761,767,770,
    772,777,779,781,789,791,798,887,...span(901,915),...span(922,927),929,930,931,938,
    944,947,948,
    // Shackles, weapon snares and damaging curses should never heal the caster.
    ...span(1609,1620),2702,2707,2710,2723,2724,3133,3135,3140,3160,3190,3212,3225,
    3247,3265,3271,3275,3276,3437,4249,4251,4252,4253,4254,4255,4257,4258,4259,
    4417,4443,4457,4467,4480,4491,4492,4881,4883],
  movement: [618,794,3104,3105,3106,3141,3142,3145,3146,3147,3148,3150,3260,3292,4213,4226],
  support: [282,283,285,286,395,435,436,447,469,577,711,713,716,732,738,745,756,757,758,869,870,
    871,872,873,874,875,876,897,898,899,4092,4797],
  defense: [316,317,337,349,610,676,2855,3002,3004,3120,3121,3122,3124,3125,3130,
    3163,3164,3170,3178,3256,3402,3404,3406,3408,3410,3491,3548,3597,3643,3646,
    4013,4052,4263,4270,4334],
});

function roleOf(effect, facets) {
  if (gameplayRoles.has(effect.id)) return gameplayRoles.get(effect.id);
  if (effect.kind === 'curse' && facets.role === 'support') return 'debuff';
  return facets.role;
}

const directed = new Set(['slash','beam','projectile','volley','trail']);
const directedExceptions = new Set([404,405,418,420,460,462,489,491,499,543,557,
  573,603,612,616,635,637,674,741,754,764,961,963,2706,2733,2743,2744,2749,3116,3117,3172,3253,3412,3414,3416,3440,4433,4547]);
const groundExceptions = new Set([82,409,410,411,443,662,665,701,717,731,748,953,
  954,959,964,4927]);
const round = value => Math.round(value * 100) / 100;

function targeting(effect, { type, scale }, role, ultimate) {
  const size = { small: 0, medium: 1, epic: 2 }[scale];
  const line = (directed.has(type) || directedExceptions.has(effect.id))
    && !groundExceptions.has(effect.id) && !['bolide','judgment','cataclysm'].includes(effect.kind);
  // Ambient Fingertip Sparks belongs to the casting hand.
  const cast = effect.id === 536 ? 'self' : role === 'attack' ? (line ? 'line' : 'zone')
    : ['environment','ambient','debuff'].includes(role) ? 'zone' : 'self';
  const reach = cast === 'self' ? 0 : cast === 'zone' ? 16 + size * 2
    : type === 'slash' ? 8 + size * 2 : 18 + size * 3;
  return {
    cast,
    castAnim: { self:'cast1', zone:'cast2', line:'cast3' }[cast],
    range: reach,
    minRange: cast === 'self' ? 0 : 0.6,
    zoneRadius: cast === 'zone' ? round(2.2 + size * 0.8 + (ultimate ? 1 : 0)) : null,
  };
}

function entry([id, { key }]) {
  const effect = byId.get(Number(id));
  assert.equal(keyOfId(effect.id), key);
  const facets = facetsOf(effect);
  const { type, scale, playback } = facets;
  const role = roleOf(effect, facets);
  const element = elementOf(effect, facets);
  assert(elements.has(element), 'Unknown element for #' + id);
  // The original "Ultimates, bosses & loot" shelf changes from finishers to
  // boss cues at #966. Keep the latter (and loot pickups) out of Ultimates.
  const ultimate = (effect.id >= 951 && effect.id <= 965) || facets.tags.includes('ultimate');
  const row = {
    uid: 'eteru/' + id, pack: 'eteru', id, kind: 'ability', label: effect.short, hint: effect.name,
    element, accent: effect.colors[1], category: categories[effect.cat], school: facets.element,
    type, role, ...(role !== facets.role && {sourceRole: facets.role}), scale, playback,
    duration: round(effect.duration), ultimate, sourceKind: effect.kind, sourceKey: key,
    ...targeting(effect, facets, role, ultimate), status: 'live',
  };
  return { ...row, ...tune(row, effect) };
}

const abilities = Object.entries(lock).map(entry);
assert.equal(abilities.length, 4930);
assert.equal(byId.size, abilities.length);
const output = new URL('../presets/eteru/catalog.json', import.meta.url);
const json = [
  '{',
  '  "format": "collective-eteru-catalog@1",',
  '  "revision": "' + revision + '",',
  '  "abilities": [',
  abilities.map(item => '    ' + JSON.stringify(item)).join(',\n'),
  '  ]',
  '}',
  '',
].join('\n');
if (process.argv.includes('--check')) {
  assert((await readFile(output, 'utf8')) === json, 'Regenerate the Eteru catalog');
} else {
  await writeFile(output, json);
}
for (const key of ['element', 'role', 'cast', 'ultimate']) {
  const groups = Object.groupBy(abilities, item => item[key]);
  console.log(key, Object.fromEntries(Object.entries(groups).map(([k, rows]) => [k, rows.length])));
}
