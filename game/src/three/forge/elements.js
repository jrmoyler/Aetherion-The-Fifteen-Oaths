// What each of the fifteen Oath elements does to a weapon's shape. Pure data and small functions (no three.js).
// A kind builder (kinds.js) reads one of these and cuts its blade, turns its fittings and hangs its ornaments
// accordingly, so a fire blade and a frost blade differ in silhouette before any shader runs.
//
// edge(t, side): width multiplier of a blade edge at t (0 guard .. 1 tip), side -1 | +1
// bend(t): how far the centre line leans, in blade widths
// taper(t): overall width 0..1;  section: 'ridge' | 'fuller' | 'single' (one cutting edge)
// glow: 'edge' | 'core' | 'all' where the glow mask sits on a blade
// blade/trim/haft/wrap: [hex, metalness, roughness]
// guard: bar | horns | shards | fork | crescent | block | wings | thorns | hooks | sun | orbit | fangs | drops | rune | gear | fins
// ornaments: what hangs around the head or guard (kinds.js `ornament`)
// fx: shell budget at LOD 1 { sheath (m wide, 0 none), motes, arcs, glyphs }
const sin = Math.sin, abs = Math.abs;
const zig = (t, n) => abs(((t * n) % 1) - .5) * 2; // 0..1 triangle wave
const S = (o) => Object.freeze(o);
export const ELEMENT_STYLE = Object.freeze({
  fire: S({ edge: (t, s) => 1 + .2 * sin(t * 24 + s * 1.9) * (1 - t * .4), bend: (t) => .09 * sin(t * 8.5), taper: (t) => (1 - t ** 2.2) * (.9 + .1 * sin(t * 12)), section: 'ridge', glow: 'edge',
    blade: ['#3b2f2c', .95, .42], trim: ['#b0702a', 1, .34], haft: ['#2a1c18', .1, .7], wrap: ['#5a1f14', 0, .8], guard: 'horns', ornaments: ['embers'], fx: { sheath: .11, motes: 14, arcs: 0, glyphs: 0 } }),
  frost: S({ edge: (t, s) => 1 + .28 * (zig(t + (s > 0 ? .11 : 0), 5) - .4), bend: () => 0, taper: (t) => 1 - t ** 1.5, section: 'fuller', glow: 'core',
    blade: ['#bfe3f5', .2, .12], trim: ['#8fa9bd', 1, .28], haft: ['#d7e6ee', .3, .35], wrap: ['#3f5a78', 0, .75], guard: 'shards', ornaments: ['crystals'], fx: { sheath: .07, motes: 10, arcs: 0, glyphs: 0 } }),
  storm: S({ edge: (t, s) => 1 + .14 * (zig(t, 7) > .5 ? 1 : -.4), bend: (t) => .05 * (zig(t, 3.5) - .5), taper: (t) => 1 - t ** 4 * .75, section: 'ridge', glow: 'edge', tip: 'fork',
    blade: ['#8f97ad', 1, .22], trim: ['#5a4fb0', 1, .3], haft: ['#2c2f44', .6, .4], wrap: ['#20233a', 0, .7], guard: 'fork', ornaments: ['prongs'], fx: { sheath: .06, motes: 6, arcs: 3, glyphs: 0 } }),
  water: S({ edge: (t, s) => 1 + .16 * sin(t * 13 + (s > 0 ? 0 : 3.14)), bend: (t) => .16 * sin(t * 6.5), taper: (t) => 1 - t ** 2.6, section: 'fuller', glow: 'all',
    blade: ['#2a8fa6', .35, .06], trim: ['#c9d9d6', 1, .2], haft: ['#1d5368', .3, .3], wrap: ['#123c4c', 0, .6], guard: 'crescent', ornaments: ['drops'], fx: { sheath: .09, motes: 8, arcs: 0, glyphs: 0 } }),
  earth: S({ edge: (t, s) => 1 + .12 * Math.round(sin(t * 17 + s) * 1.4), bend: () => 0, taper: (t) => 1 - t ** 5 * .8, section: 'ridge', glow: 'core', thick: 1.7,
    blade: ['#6b5a48', .15, .85], trim: ['#a37a3e', .9, .5], haft: ['#4a3b2c', 0, .9], wrap: ['#2f261d', 0, .9], guard: 'block', ornaments: ['rocks', 'crystals'], fx: { sheath: 0, motes: 6, arcs: 0, glyphs: 0 } }),
  wind: S({ edge: (t, s) => (s > 0 ? 1 : .35) * (1 + .1 * sin(t * 30)), bend: (t) => .5 * t * t, taper: (t) => 1 - t ** 1.7, section: 'single', glow: 'edge', thick: .7,
    blade: ['#d5efe6', .85, .16], trim: ['#7fb5a3', 1, .26], haft: ['#e9efe6', .1, .5], wrap: ['#4f8a7a', 0, .7], guard: 'wings', ornaments: ['feathers'], fx: { sheath: .1, motes: 10, arcs: 0, glyphs: 0 } }),
  nature: S({ edge: (t, s) => 1 + .34 * sin(Math.min(1, t * 1.15) * 3.14) + .05 * sin(t * 40 + s), bend: (t) => .06 * sin(t * 5), taper: (t) => (1 - t ** 3) * .8, section: 'ridge', glow: 'core',
    blade: ['#6f7a3a', .1, .6], trim: ['#8a6a35', .3, .6], haft: ['#5b4226', 0, .85], wrap: ['#3d5a2a', 0, .8], guard: 'thorns', ornaments: ['vine', 'leaves'], fx: { sheath: 0, motes: 8, arcs: 0, glyphs: 0 } }),
  poison: S({ edge: (t, s) => 1 + (s > 0 ? .3 * (1 - zig(t, 6)) ** 2 : .08), bend: (t) => -.1 * sin(t * 3.1), taper: (t) => 1 - t ** 2.4, section: 'fuller', glow: 'core',
    blade: ['#5d6b3a', .8, .5], trim: ['#3a4a22', .9, .45], haft: ['#22281a', .2, .7], wrap: ['#4a2a4a', 0, .8], guard: 'hooks', ornaments: ['vial', 'drops'], fx: { sheath: .07, motes: 8, arcs: 0, glyphs: 0 } }),
  light: S({ edge: () => 1, bend: () => 0, taper: (t) => 1 - t ** 6, section: 'fuller', glow: 'all',
    blade: ['#fff1cc', .6, .1], trim: ['#e0b24a', 1, .18], haft: ['#f2ead6', .3, .3], wrap: ['#f5f0e6', 0, .55], guard: 'sun', ornaments: ['halo', 'rays'], fx: { sheath: .12, motes: 10, arcs: 0, glyphs: 0 } }),
  cosmic: S({ edge: (t, s) => (s > 0 ? 1.25 : .55), bend: (t) => .7 * sin(t * 1.6) ** 2 * .6, taper: (t) => 1 - t ** 2, section: 'ridge', glow: 'all',
    blade: ['#1a1638', .4, .14], trim: ['#8f78e0', 1, .25], haft: ['#15122a', .5, .3], wrap: ['#2a2260', 0, .6], guard: 'orbit', ornaments: ['orbs', 'ring'], fx: { sheath: .08, motes: 12, arcs: 0, glyphs: 0 } }),
  shadow: S({ edge: (t, s) => 1 + .3 * (zig(t + (s > 0 ? 0 : .5), 4) ** 3), bend: (t) => .04 * sin(t * 11), taper: (t) => 1 - t ** 1.3, section: 'ridge', glow: 'all', tip: 'split',
    blade: ['#0d0a14', .2, .6], trim: ['#3b2a5c', .9, .4], haft: ['#0a0810', .2, .6], wrap: ['#1a1226', 0, .85], guard: 'fangs', ornaments: ['spikes'], fx: { sheath: .1, motes: 10, arcs: 0, glyphs: 0 } }),
  blood: S({ edge: (t, s) => (s > 0 ? 1 + .22 * (1 - zig(t, 5)) : .5), bend: (t) => .55 * t * t * sin(t * 2.2), taper: (t) => 1 - t ** 2, section: 'single', glow: 'edge',
    blade: ['#5a0f18', .7, .14], trim: ['#2a0a0e', 1, .3], haft: ['#1c0a0c', .3, .5], wrap: ['#3a0d12', 0, .7], guard: 'drops', ornaments: ['drops'], fx: { sheath: .06, motes: 8, arcs: 0, glyphs: 0 } }),
  arcane: S({ edge: (t) => 1 + .08 * sin(t * 9), bend: () => 0, taper: (t) => 1 - t ** 3.5, section: 'fuller', glow: 'core',
    blade: ['#7a5aa8', .8, .2], trim: ['#c9a4e8', 1, .22], haft: ['#3a2a5a', .4, .35], wrap: ['#241a3a', 0, .7], guard: 'rune', ornaments: ['rings', 'prism'], fx: { sheath: .06, motes: 8, arcs: 0, glyphs: 6 } }),
  time: S({ edge: (t) => (t > .78 ? 1 + 1.6 * (1 - abs((t - .86) / .08)) * (t < .94 ? 1 : 0) : .55), bend: () => 0, taper: (t) => 1 - t ** 8, section: 'ridge', glow: 'core',
    blade: ['#b8975a', 1, .25], trim: ['#d9b56a', 1, .2], haft: ['#5a4226', .6, .4], wrap: ['#3a2c1c', 0, .75], guard: 'gear', ornaments: ['gears'], fx: { sheath: 0, motes: 8, arcs: 0, glyphs: 4 } }),
  tech: S({ edge: (t, s) => 1 + .1 * (zig(t, 4) > .55 ? 1 : 0) * s, bend: () => 0, taper: (t) => (t > .9 ? (1 - t) * 10 : 1) * .9, section: 'fuller', glow: 'core',
    blade: ['#9aa7b0', 1, .28], trim: ['#2f3a44', 1, .35], haft: ['#2a3138', .9, .4], wrap: ['#161b20', 0, .6], guard: 'fins', ornaments: ['cells'], fx: { sheath: .05, motes: 6, arcs: 2, glyphs: 0 } }),
});
export const styleOf = (element) => ELEMENT_STYLE[element] ?? ELEMENT_STYLE.arcane;
