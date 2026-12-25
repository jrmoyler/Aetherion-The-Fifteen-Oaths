// Layered drawings for the tiles of the open world: gathered stock, stations, ranks and verbs. Each layer is [substance, svg];
// icon-layers.mjs cuts it to a mask and paint_world.py gives it that substance, so nothing here is a colour or an outline.
import { SEALS } from './seal-marks.mjs';
const P = (d) => `<path d="${d}" fill="#fff"/>`, L = (d, w = 4) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const C = (x, y, r, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="#fff"/>`, R = (x, y, w, h, r = 2, a = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff" transform="rotate(${a} ${x + w / 2} ${y + h / 2})"/>`;
const ring = (x, y, r, w = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="${w}"/>`, at = (svg, x, y, s = 1, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${svg}</g>`;
const leaf = P('M0 0C-13 -10 -13 -28 0 -42C13 -28 13 -10 0 0Z'), flame = P('M50 82C28 82 26 60 36 48C38 56 43 57 44 50C45 36 50 28 58 18C57 34 72 42 73 58C74 73 64 82 50 82Z'), core = P('M51 82C40 82 38 70 44 62C47 66 50 62 52 52C60 60 64 66 62 73C60 79 56 82 51 82Z');
const logs = [['bark', R(18, 60, 64, 15, 7, -9) + R(16, 72, 66, 15, 7, 8)], ['wood', C(19, 73, 5, 7) + C(81, 60, 5, 7) + C(18, 75, 5, 7) + C(81, 84, 5, 7)]];
const bowl = [['clay', P('M14 48H86C86 72 70 86 50 86S14 72 14 48Z')], ['clay', C(50, 48, 37, 10)]], pick = [['wood', R(46, 24, 8, 66, 3, 38)], ['iron', P('M22 34C36 12 64 10 84 28C66 24 52 28 44 34L34 46Z')]];
const cog = P(Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, p = (r, o) => `${(50 + r * Math.cos(a + o)).toFixed(1)} ${(50 + r * Math.sin(a + o)).toFixed(1)}`; return `${i ? 'L' : 'M'}${p(29, -.17)}L${p(38, -.1)}L${p(38, .1)}L${p(29, .17)}`; }).join('') + 'Z');
const shield = 'M50 10L82 20V48C82 70 68 82 50 91C32 82 18 70 18 48V20Z', star = (x, y, r) => P(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; return `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('') + 'Z');
const laurel = Array.from({ length: 6 }, (_, i) => { const a = (112 + i * 24) * Math.PI / 180; return [at(leaf, 50 + 36 * Math.cos(a), 52 + 36 * Math.sin(a), .42, 112 + i * 24 + 150), at(leaf, 50 - 36 * Math.cos(a), 52 + 36 * Math.sin(a), .42, -(112 + i * 24 + 150))]; }).flat().join('');

export const WORLD_TILES = {
  material: {
    timber: [['bark', R(14, 58, 66, 17, 8, -6) + R(20, 72, 66, 17, 8, 5)], ['bark', R(16, 40, 64, 18, 9, 4)], ['wood', C(80, 51, 6, 9) + C(79, 63, 6, 8) + C(85, 84, 6, 8)]],
    fibre: [['straw', Array.from({ length: 9 }, (_, i) => L(`M${36 + i * 3.4} 90C${40 + i * 2} 62 ${30 + i * 5} 40 ${14 + i * 9} 14`, 4.5)).join('')], ['leather', R(33, 54, 34, 11, 5, -4)]],
    herb: [['bark', L('M50 90C50 66 48 46 52 20', 4)], ['leaf', at(leaf, 51, 30, .7) + at(leaf, 50, 50, .85, 58) + at(leaf, 50, 50, .85, -58) + at(leaf, 50, 72, 1, 66) + at(leaf, 50, 72, 1, -66)]],
    stone: [['stone', P('M10 78L18 52L42 44L58 58L56 82L30 88Z')], ['stone', P('M50 84L56 54L78 48L92 66L86 84L66 90Z')], ['stone', P('M30 48L40 22L62 18L76 36L70 52L48 58Z')]],
    ore: [['stone', P('M12 74L22 40L46 18L72 26L90 54L82 80L48 90Z')], ['gold', P('M34 44L46 36L52 48L42 56ZM60 40L72 44L70 54L60 52ZM44 66L58 62L62 74L48 78ZM24 62L32 60L34 68L27 71Z')]],
    meat: [['bone', L('M72 28L86 14', 8) + C(84, 11, 5) + C(90, 17, 5)], ['fat', P('M20 78C6 60 18 34 44 26C64 20 80 30 78 46C76 68 42 96 20 78Z')], ['meat', P('M26 72C16 58 26 40 46 33C62 28 72 36 70 46C67 62 40 84 26 72Z')], ['bone', C(44, 54, 8, 6)]],
    hide: [['fur', P('M22 14L36 24H64L78 14L82 30L74 42L78 66L90 80L74 84L58 78L50 90L42 78L26 84L10 80L22 66L26 42L18 30Z')]],
    bone: [['bone', L('M28 72L72 28', 12) + C(24, 66, 9) + C(34, 77, 9) + C(66, 23, 9) + C(77, 34, 9)]],
    leather: [['leather', R(20, 58, 62, 24, 11)], ['leather', R(18, 38, 62, 24, 11)], ['leather', R(22, 20, 60, 22, 10)], ['straw', L('M40 18V84M60 18V84', 4)]],
    ingot: [['iron', P('M8 84L18 62H46L56 84Z')], ['iron', P('M46 84L56 62H82L92 84Z')], ['iron', P('M26 58L36 36H64L74 58Z')]],
    crystal: [['crystal', P('M50 8L62 26V84H38V26Z')], ['crystal', P('M24 40L34 52V86H14V54ZM76 34L88 50V86H66V48Z')]],
    ember: [['coal', P('M12 74L24 56L44 58L52 70L46 86L22 88ZM50 80L56 60L78 56L90 72L82 88L60 90ZM32 54L44 36L64 38L70 54L56 62Z')], ['ember', P('M22 74L30 64L40 68L36 78ZM62 76L70 64L80 72L74 82ZM44 50L52 42L60 48L54 56Z')]],
    feather: [['cloth', P('M78 10C44 14 24 38 26 72L34 66C60 62 80 40 78 10Z')], ['bone', L('M18 90C32 62 52 36 74 16', 3)]],
    clay: [['clay', P('M12 80C10 58 26 42 46 44C54 26 80 30 84 50C96 64 90 84 74 86H28C18 86 13 84 12 80Z')]],
    resin: [['amber', P('M50 10C64 34 78 48 78 64A28 26 0 0 1 22 64C22 48 36 34 50 10Z')]],
    salt: [['salt', P('M14 82L24 60L42 66L44 84ZM40 80L46 50L68 46L76 70L66 86ZM70 84L78 62L90 70L88 86ZM28 58L36 36L54 36L52 54L42 60Z')]],
    water: [['water', P('M50 8C68 36 82 50 82 66A32 28 0 0 1 18 66C18 50 32 36 50 8Z')]],
    cloth: [['cloth', R(16, 56, 68, 26, 6)], ['cloth', R(18, 34, 64, 26, 6)], ['cloth', P('M22 18H78L82 36H18Z')]],
    seed: [['leather', P('M24 88C10 66 26 46 36 38H64C74 46 90 66 76 88Z')], ['straw', R(33, 32, 34, 8, 4)], ['seed', C(42, 24, 7, 5) + C(56, 20, 7, 5) + C(66, 28, 6, 4) + C(18, 88, 7, 5) + C(84, 90, 7, 5)]],
    scrap: [['iron', P('M12 70L34 50L52 64L40 84H20Z')], ['copper', P('M44 84L58 56L88 62L82 86Z')], ['iron', cog.replace('<path', '<path transform="translate(24 4) scale(.56)"')], ['dark', C(52, 32, 7)]],
    kelp: [['leaf', L('M34 92C22 70 48 56 34 34C28 24 34 14 40 8', 8) + L('M54 92C66 72 42 56 58 36C64 28 60 18 56 12', 8) + L('M72 92C62 76 80 64 74 46', 7)], ['amber', C(42, 44, 5) + C(63, 58, 5) + C(74, 40, 5)]],
    reed: [['straw', L('M30 92L26 22M42 92L42 12M54 92L56 18M66 92L72 28', 6)], ['bark', R(22, 14, 9, 24, 4, -3) + R(38, 6, 9, 24, 4) + R(52, 10, 9, 24, 4, 3) + R(68, 20, 9, 22, 4, 6)], ['leather', R(24, 64, 48, 9, 4)]],
    reagent: [['glass', P('M42 14H58V36L78 74C82 84 76 90 68 90H32C24 90 18 84 22 74L42 36Z')], ['venom', P('M34 58H66L75 76C78 83 74 87 68 87H32C26 87 22 83 25 76Z')], ['wood', R(39, 7, 22, 11, 3)]],
    disc: [['gold', C(50, 50, 38)], ['copper', ring(50, 50, 29, 4)], ['gold', star(50, 50, 22)]],
    blank: [['iron', C(38, 58, 28)], ['dark', C(38, 58, 8)], ['iron', C(66, 38, 24)], ['dark', C(66, 38, 7)]],
    paper: [['paper', R(20, 16, 54, 68, 2, -6)], ['paper', R(28, 18, 54, 68, 2, 5)], ['ink', L('M38 34L68 37M37 45L67 48M36 56L56 58', 3)], ['wax', C(64, 70, 8)]],
    pigment: [['clay', P('M16 58H84C82 78 68 88 50 88S18 78 16 58Z')], ['blood', P('M20 58C28 32 40 40 50 24C60 40 72 32 80 58Z')], ['wood', R(68, 8, 6, 52, 3, 28)]],
    glass: [['glass', R(16, 24, 44, 58, 3, -10)], ['glass', R(40, 20, 44, 58, 3, 9)]],
    gear: [['gold', cog], ['dark', C(50, 50, 13)], ['iron', ring(50, 50, 13, 4)]],
    bearing: [['iron', ring(50, 50, 33, 9)], ['copper', Array.from({ length: 8 }, (_, i) => C(50 + 22 * Math.cos(i * .785), 50 + 22 * Math.sin(i * .785), 6.5)).join('')], ['iron', ring(50, 50, 11, 7)]],
    'forage-mix': [['leaf', at(leaf, 40, 52, .9, -30) + at(leaf, 56, 50, .95, 14) + at(leaf, 66, 56, .8, 50)], ['blood', C(34, 46, 7) + C(47, 38, 7) + C(66, 44, 7)], ...bowl.slice(0, 1)],
    roast: [['bark', L('M10 78L88 26', 5)], ['roast', P('M22 74C14 56 32 38 52 34C70 30 82 42 74 54C64 72 34 90 22 74Z')], ['fat', L('M36 60L46 70M48 50L58 60M58 42L68 50', 3)]],
    'dried-meat': [['bark', L('M8 18H92', 6)], ['roast', P('M16 20H32L34 74L24 84L16 72ZM42 20H58L56 82L48 90L40 78ZM68 20H84L86 70L76 80L68 70Z')], ['straw', L('M24 14V26M50 14V26M76 14V26', 4)]],
    broth: [...bowl, ['venom', C(50, 48, 31, 7)], ['leaf', at(leaf, 42, 52, .4, 60) + at(leaf, 60, 50, .4, -50)], ['smoke', L('M38 32C32 24 44 20 38 10M58 32C52 24 64 20 58 10', 4)]],
    stew: [['iron', P('M16 42H84L78 78C76 86 70 90 62 90H38C30 90 24 86 22 78Z')], ['iron', C(50, 42, 36, 9)], ['roast', C(50, 42, 30, 6)], ['blood', C(38, 40, 6, 4) + C(60, 42, 7, 4)], ['iron', L('M18 40C18 4 82 4 82 40', 4)]],
    feast: [['wood', C(50, 72, 44, 16)], ['roast', P('M24 68C18 48 36 36 52 38C70 38 82 52 74 68Z')], ['blood', C(20, 68, 9) + C(82, 70, 8)], ['leaf', at(leaf, 30, 78, .5, -70) + at(leaf, 70, 78, .5, 70)], ['bone', L('M66 44L78 26', 6) + C(77, 22, 5) + C(83, 27, 5)]],
    salve: [['clay', P('M22 44H78L82 78C82 86 76 90 68 90H32C24 90 18 86 18 78Z')], ['fat', C(50, 42, 30, 9)], ['leaf', at(leaf, 50, 78, .8) + at(leaf, 50, 78, .6, 50) + at(leaf, 50, 78, .6, -50)]],
    'whet-kit': [['stone', P('M10 70L20 54H76L88 70L78 84H20Z')], ['iron', P('M22 48L78 8L84 18L36 54Z')], ['leather', R(14, 44, 20, 12, 5, -36)]],
    'seed-bundle': [['leather', P('M20 88C10 70 24 56 34 50H66C76 56 90 70 80 88Z')], ['straw', R(30, 45, 40, 8, 4)], ['bark', L('M50 46V24', 4)], ['leaf', at(leaf, 50, 30, .75, -48) + at(leaf, 50, 30, .75, 48)]],
    'camp-kit': [['cloth', R(12, 36, 76, 34, 16)], ['leather', R(26, 32, 9, 42, 3) + R(64, 32, 9, 42, 3)], ['wood', R(14, 72, 72, 8, 3, -3) + R(16, 80, 70, 8, 3, 3)]],
    ...Object.fromEntries(Object.entries(SEALS).map(([oath, mark]) => [`crate-${+oath.slice(5)}`, [['wood', R(12, 16, 76, 72, 3)], ['bark', R(12, 16, 76, 11, 2) + R(12, 77, 76, 11, 2) + R(12, 16, 11, 72, 2) + R(77, 16, 11, 72, 2)], [`accent:${oath}`, `<g transform="translate(27 29) scale(.46)" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${mark}</g>`]]])),
    parcel: [['cloth', P('M16 40L50 26L84 40V78L50 90L16 78Z')], ['straw', L('M50 26V90M16 58L50 70L84 58', 4)], ['wax', C(50, 58, 9)]],
  },
  station: {
    camp: [['cloth', P('M50 14L92 82H8Z')], ['dark', P('M50 34L66 82H36Z')], ['wood', L('M44 6L50 16M56 6L50 16', 4)], ['stone', C(14, 86, 8, 5) + C(86, 86, 8, 5)]],
    fire: [['stone', C(16, 84, 9, 7) + C(34, 90, 9, 6) + C(54, 91, 9, 6) + C(72, 89, 9, 6) + C(86, 82, 8, 7)], ...logs.slice(0, 1), ['flame', at(flame, 0, -8)], ['core', at(core, 0, -8)]],
    shelter: [['wood', L('M18 88V40M82 88V40M50 88V18', 6)], ['straw', P('M50 8L96 46L84 52L50 26L16 52L4 46Z')], ['fur', P('M22 48L48 28V84H22Z')], ['dark', P('M52 28L78 48V84H52Z')]],
    rack: [['wood', L('M20 92L30 12M80 92L70 12M16 22H84', 6)], ['leather', P('M32 26H48L50 70L40 78L30 68Z')], ['fur', P('M54 26H70L72 62L62 72L52 62Z')], ['straw', L('M36 20V30M44 20V30M58 20V30M66 20V30', 3)]],
    bench: [['wood', L('M22 58V92M78 58V92', 8)], ['wood', R(8, 48, 84, 13, 2)], ['iron', P('M20 38H44V28H20ZM36 24H48V42H36Z')], ['wood', R(12, 30, 14, 6, 2)], ['iron', P('M58 46L82 26L86 32L66 47Z')], ['wood', R(80, 20, 14, 7, 3, -40)]],
    foundry: [['stone', P('M18 90L26 34H74L82 90Z')], ['stone', P('M36 34L40 8H60L64 34Z')], ['dark', P('M34 88V66C34 50 66 50 66 66V88Z')], ['flame', at(flame, 21, 40, .56)], ['core', at(core, 21, 40, .56)], ['iron', R(22, 34, 56, 7, 2)]],
    storage: [['wood', P('M12 46H88V86H12Z')], ['wood', P('M12 46C12 24 30 18 50 18S88 24 88 46Z')], ['iron', R(22, 20, 8, 67, 1) + R(70, 20, 8, 67, 1) + R(12, 42, 76, 7, 1)], ['gold', R(42, 40, 16, 18, 3)], ['dark', C(50, 49, 3)]],
    shrine: [['stone', P('M10 90V80H90V90ZM20 80V72H80V80Z')], ['stone', P('M34 72L38 26L50 10L62 26L66 72Z')], ['gold', star(50, 44, 13)]],
  },
  rank: {
    oathbreaker: [['iron', P('M46 10L18 20V48C18 68 30 80 44 88L50 66L40 54L54 38Z')], ['iron', P('M58 12L82 20V48C82 68 72 78 60 87L62 68L54 56L66 40Z')], ['blood', L('M54 6L62 38L48 54L58 68L50 94', 4)]],
    suspect: [['bone', P('M8 50C24 26 76 26 92 50C76 74 24 74 8 50Z')], ['blood', C(50, 50, 17)], ['dark', C(50, 50, 8)], ['iron', L('M20 18L80 82', 5)]],
    questioned: [['bone', P('M8 50C24 26 76 26 92 50C76 74 24 74 8 50Z')], ['copper', C(50, 50, 17)], ['dark', C(50, 50, 8)]],
    initiate: [['iron', P(shield)], ['wood', P('M50 20L73 27V48C73 63 63 72 50 79C37 72 27 63 27 48V27Z')]],
    oathsworn: [['iron', P(shield)], ['cloth', P('M50 20L73 27V48C73 63 63 72 50 79C37 72 27 63 27 48V27Z')], ['iron', star(50, 48, 18)]],
    adept: [['copper', P(shield)], ['cloth', P('M50 20L73 27V48C73 63 63 72 50 79C37 72 27 63 27 48V27Z')], ['gold', star(50, 36, 12) + star(38, 56, 11) + star(62, 56, 11)]],
    steward: [['leaf', laurel], ['gold', at(P(shield), 18, 17, .64)], ['cloth', at(P(shield), 27, 27, .46)], ['iron', star(50, 48, 13)]],
    exemplar: [['gold', laurel], ['gold', P('M24 66L20 28L36 44L50 18L64 44L80 28L76 66Z')], ['copper', R(24, 66, 52, 9, 2)], ['crystal', C(50, 54, 7) + C(34, 58, 4) + C(66, 58, 4)]],
    'standing-low': [['stone', P('M18 90V36C18 12 82 12 82 36V90Z')], ['wood', P('M30 90V40C30 24 70 24 70 40V90Z')], ['iron', L('M28 50H72M28 74H72', 6)], ['iron', C(62, 62, 4)]],
    'standing-even': [['wood', R(46, 10, 9, 82, 3)], ['wood', P('M20 20H72L84 30L72 40H20Z')], ['wood', P('M80 48H30L18 57L30 66H80Z')]],
    'standing-high': [['stone', P('M14 90V34C14 8 86 8 86 34V90H72V38C72 24 28 24 28 38V90Z')], ['gold', P('M28 90V38C28 24 72 24 72 38V90Z')], ['core', P('M38 90V46C38 34 62 34 62 46V90Z')]],
    accord: [['paper', P('M22 12H76V74L70 82H22Z')], ['ink', L('M32 26H66M32 37H66M32 48H54', 3)], ['wax', C(64, 70, 13)], ['cloth', P('M56 80L52 96L62 90L68 97L72 80Z')]],
    trial: [['iron', P('M50 4L58 16V62H42V16Z')], ['gold', R(28, 60, 44, 8, 3)], ['leather', R(45, 66, 10, 18, 3)], ['gold', C(50, 89, 6)]],
    suspicion: [['iron', L('M34 26C34 4 66 4 66 26', 5)], ['iron', P('M26 26H74L66 36H34Z') + R(26, 82, 48, 9, 2)], ['core', R(35, 36, 30, 46, 2)], ['blood', at(P('M8 50C24 26 76 26 92 50C76 74 24 74 8 50Z'), 36, 45, .28)], ['iron', L('M33 36V82M67 36V82', 5)]],
  },
  verb: {
    hunting: [['wood', L('M30 8C76 18 88 60 74 92', 7)], ['straw', L('M30 8L74 92', 2.5)], ['bark', L('M14 72L78 34', 4)], ['iron', P('M74 24L94 24L84 42Z')], ['cloth', P('M8 68L20 60L24 68L14 80Z')]],
    gathering: [['iron', P('M78 14C96 40 80 74 44 76C66 66 76 44 60 22Z')], ['wood', R(18, 68, 34, 10, 4, -30)], ['leaf', at(leaf, 32, 48, .8, -20) + at(leaf, 38, 50, .8, 22)]],
    crafting: [['iron', P('M10 60H90L74 72H62V80H74V90H26V80H38V72H28C18 72 12 68 10 60Z')], ['wood', R(46, 26, 7, 44, 3, 54)], ['iron', R(18, 14, 34, 18, 3, -36)]],
    rest: [['gold', P('M66 12A34 34 0 1 0 86 60A28 28 0 0 1 66 12Z')], ['cloth', R(14, 74, 72, 14, 7)], ['cloth', C(22, 74, 11, 8)]],
    cook: [['wood', L('M18 92L38 20M82 92L62 20', 4)], ['iron', L('M36 24H64M50 24V42', 3)], ['iron', P('M30 44H70L66 66C64 72 36 72 34 66Z')], ['flame', at(flame, 26, 53, .5)], ['core', at(core, 26, 53, .5)]],
    trade: [['wood', R(47, 12, 6, 78, 2)], ['gold', L('M14 26H86', 5)], ['iron', L('M20 28L10 58M20 28L30 58M80 28L70 52M80 28L90 52', 2)], ['gold', P('M4 58H36C34 72 6 72 4 58ZM64 52H96C94 66 66 66 64 52Z')], ['gold', C(50, 90, 18, 5)]],
    build: [['wood', L('M14 90V46L50 14L86 46V90', 8)], ['wood', L('M14 60H86M32 90V60M68 90V60', 6)], ['iron', at(R(-3, -4, 6, 46, 2), 66, 44, .7, 40)], ['iron', at(R(-14, -10, 28, 14, 3), 66, 44, .8, 40)]],
    learn: [['leather', P('M6 28C22 20 38 22 50 32C62 22 78 20 94 28V80C78 74 62 76 50 86C38 76 22 74 6 80Z')], ['paper', P('M12 26C26 20 40 24 49 32V78C38 70 26 68 12 72ZM88 26C74 20 60 24 51 32V78C62 70 74 68 88 72Z')], ['ink', L('M20 38L40 43M20 48L40 53M60 43L80 38M60 53L80 48', 3)]],
    mine: pick, sneak: [['leather', P('M30 8H56L58 50L84 66C92 72 90 82 80 82H28Z')], ['bark', P('M26 82H86V90H26Z')], ['straw', L('M34 24H56M34 36H57', 3)]],
  },
};
// The nine touch controls, ivory and brass on nothing: leap, roll, lock, interact, map, bag, journal, settings, chat.
export const CONTROLS = {
  jump: [['ivory', P('M50 8L82 42H64V66H36V42H18Z')], ['brass', L('M20 78H80', 7)], ['steel', L('M32 92H68', 6)]],
  dodge: [['ivory', P('M26 24H50L52 50L78 58C88 62 88 74 78 74H26Z')], ['brass', R(24, 76, 60, 8, 2)], ['steel', L('M6 34H18M4 50H16M6 66H18', 6)]],
  lock: [['ivory', ring(50, 50, 30, 8)], ['brass', C(50, 50, 9)], ['brass', L('M50 6V26M50 74V94M6 50H26M74 50H94', 7)]],
  interact: [['ivory', ring(68, 30, 20, 10)], ['brass', L('M54 45L16 84', 10)], ['brass', L('M30 70L42 82M18 82L28 92', 8)]],
  map: [['ivory', P('M8 22L34 12L64 24L92 12V78L64 90L34 78L8 90Z')], ['steel', L('M34 14V76M64 26V88', 4)], ['brass', L('M18 66L42 44L56 58L80 32', 6)]],
  bag: [['steel', L('M36 30V20C36 8 64 8 64 20V30', 7)], ['ivory', P('M18 34H82L90 88H10Z')], ['brass', R(40, 46, 20, 20, 3)], ['steel', L('M14 56H40M60 56H86', 4)]],
  journal: [['ivory', P('M18 10H76C82 10 86 14 86 20V90H28C22 90 18 86 18 80Z')], ['steel', R(18, 10, 12, 80, 3)], ['brass', P('M54 10H72V52L63 42L54 52Z')]],
  settings: [['steel', L('M10 24H90M10 50H90M10 76H90', 7)], ['ivory', C(34, 24, 12) + C(38, 76, 12)], ['brass', C(66, 50, 12)]],
  chat: [['ivory', P('M8 16H92V68H48L28 88V68H8Z')], ['brass', L('M24 34H76', 7)], ['steel', L('M24 51H58', 7)]],
};
