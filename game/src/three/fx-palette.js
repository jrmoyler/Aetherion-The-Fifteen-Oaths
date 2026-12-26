// Single colour + behaviour palette for the action-FX layer (trails, charge-ups, impacts, projectiles,
// status bodies). Pure data and maths: no three.js, so it is unit tested with `node --test`.
//
// Keys are Ability Matrix schools (23). The fifteen Oath forces (`element`) share their names with
// fifteen of those schools, so either field resolves here. Colours are authored in sRGB hex and handed
// to shaders as linear RGB through `linear()` / `hdr()`, which keep every emissive core under the
// bloom-input ceiling (postprocessing.js caps bloom input at 2.4) so a stack of cores never whites out.

/** Highest linear channel value any single FX layer may emit (kept below the 2.4 bloom cap). */
export const FX_HDR_CEILING = 2.0;

// decal: ground mark left by a medium+ impact. debris: what flies off. sigil: [sides, runes] of the
// windup glyph. haze: heavy hits on high tier add heat shimmer instead of a pressure ring.
const P = (core, mid, rim, smoke, decal, debris, sides, runes, extra = {}) => ({ core, mid, rim, smoke, decal, debris, sigil: [sides, runes], ...extra });
export const FX_PALETTE = Object.freeze({
  fire:     P('#fff0c2', '#ff8a2a', '#c2300c', '#3a2a22', 'scorch', 'ember',   3, 9,  { haze: true, light: '#ff8a3a' }),
  frost:    P('#f2fdff', '#8fe0ff', '#2f7fd6', '#d4ecf6', 'frost',  'shard',   6, 12, { light: '#9fdcff' }),
  storm:    P('#f4f6ff', '#9aa6ff', '#5a3cff', '#2a2a44', 'scorch', 'spark',   5, 10, { light: '#a8b0ff', jitter: true }),
  water:    P('#e6fffb', '#3fd0e0', '#1468a8', '#a8d8e8', 'wet',    'droplet', 8, 8,  { light: '#5fd8e8' }),
  earth:    P('#fff0c8', '#d7a25e', '#6b4a2a', '#7a6650', 'crack',  'rock',    4, 8,  { light: '#e0b070' }),
  wind:     P('#f4fff9', '#b8f0da', '#4fa890', '#c8e8dc', 'swirl',  'mote',    7, 14, { light: '#c8f0e0' }),
  nature:   P('#f2ffc8', '#86d655', '#2f7a32', '#5a6a3a', 'moss',   'leaf',    5, 10, { light: '#a0e070' }),
  poison:   P('#f0ffb8', '#a8e03a', '#4f7a12', '#5d7a2a', 'acid',   'bubble',  6, 9,  { light: '#b0e040' }),
  light:    P('#fffbe8', '#ffd77a', '#d18a2a', '#e8d8b0', 'glyph',  'mote',    8, 16, { light: '#ffe090' }),
  holy:     P('#fffdf0', '#ffe9a8', '#e0b050', '#f0e6c8', 'glyph',  'mote',   12, 12, { light: '#fff0b0' }),
  cosmic:   P('#efe6ff', '#9a72f4', '#3a2a9a', '#1c1630', 'void',   'mote',    7, 7,  { light: '#a080ff' }),
  gravity:  P('#e4dcff', '#7a62d8', '#2a1f6a', '#2a2440', 'crack',  'rock',    4, 6,  { light: '#8a70e0', implode: true }),
  shadow:   P('#e6d4ff', '#8a64c0', '#2a1840', '#1a1424', 'void',   'mote',    5, 7,  { light: '#9a70d0', implode: true }),
  void:     P('#f0e0ff', '#6a3aa8', '#12081e', '#0e0a16', 'void',   'mote',    3, 6,  { light: '#8a50d0', implode: true }),
  blood:    P('#ffd2c8', '#e0384e', '#6a0e1e', '#2a0a10', 'blood',  'droplet', 6, 6,  { light: '#ff4a5a' }),
  arcane:   P('#fbe8ff', '#d080f0', '#6a2a9a', '#2a1a3a', 'glyph',  'mote',    6, 12, { light: '#d890ff' }),
  illusion: P('#fff0fb', '#f0a0e0', '#6a4ac0', '#3a2a4a', 'glyph',  'mote',    7, 11, { light: '#f0a8f0' }),
  time:     P('#fff6dc', '#e8c278', '#8a6a2a', '#4a3e2a', 'glyph',  'mote',   12, 12, { light: '#f0d080' }),
  tech:     P('#e8ffff', '#4fe6ea', '#1a7a9a', '#20303a', 'scorch', 'spark',   4, 16, { light: '#60f0f0' }),
  crystal:  P('#fff0ff', '#d28cff', '#6a3ab0', '#3a2a4a', 'frost',  'shard',   6, 6,  { light: '#d898ff' }),
  sound:    P('#fff8ec', '#f0c890', '#a85a3a', '#4a3a2a', 'swirl',  'mote',    9, 18, { light: '#f0d0a0' }),
  motion:   P('#f4fbff', '#a6d8ff', '#3a6aa0', '#c0d8e8', 'swirl',  'mote',    5, 15, { light: '#b0e0ff' }),
  force:    P('#fff4e8', '#ff9a5a', '#a8402a', '#4a3028', 'crack',  'rock',    4, 8,  { light: '#ffa070' }),
});
export const FX_KEYS = Object.freeze(Object.keys(FX_PALETTE));

/** Shader branch index of each ground decal family (see fx-materials.js). */
export const DECAL_VARIANT = Object.freeze({ scorch: 0, frost: 1, wet: 2, crack: 3, glyph: 4, moss: 5, acid: 6, blood: 7, void: 8, swirl: 9 });
/** How each school tears its ribbon (fx-trail.js `torn`); the eight schools beyond the fifteen borrow the nearest. */
export const RIBBON_STYLE = Object.freeze({ fire: 1, frost: 2, storm: 3, water: 4, earth: 5, wind: 6, nature: 7, poison: 8, light: 9, cosmic: 10, shadow: 11, blood: 12, arcane: 13, time: 14, tech: 15,
  holy: 9, crystal: 2, illusion: 13, void: 11, gravity: 10, motion: 6, sound: 6, force: 5 });
/** Point-sprite silhouette per debris family (see fx-materials.js point shader). */
export const DEBRIS_SHAPE = Object.freeze({ ember: 0, mote: 0, spark: 0, droplet: 1, shard: 2, rock: 3, leaf: 4, bubble: 5 });
// Ballistics per debris family: gravity (m/s², +down), linear drag (1/s), launch speed scale, buoyancy.
export const DEBRIS_MOTION = Object.freeze({
  ember:   { gravity: -1.2, drag: 1.6, speed: 0.8, flicker: 1 },
  mote:    { gravity: -0.6, drag: 2.2, speed: 0.6, flicker: 0.5 },
  spark:   { gravity: 6, drag: 1.2, speed: 1.2, flicker: 1 },
  droplet: { gravity: 9.8, drag: 0.6, speed: 0.9, flicker: 0 },
  shard:   { gravity: 9.8, drag: 0.4, speed: 1, flicker: 0.3 },
  rock:    { gravity: 12, drag: 0.3, speed: 0.85, flicker: 0 },
  leaf:    { gravity: 1.4, drag: 2.6, speed: 0.7, flicker: 0 },
  bubble:  { gravity: -1.6, drag: 2.4, speed: 0.4, flicker: 0 },
});

/** Resolve the palette key for an ability / hit: its matrix school first, then its Oath force. */
export function fxKey(school, element) {
  if (school && FX_PALETTE[school]) return school;
  if (element && FX_PALETTE[element]) return element;
  return 'arcane';
}
export const fxPalette = (key) => FX_PALETTE[key] ?? FX_PALETTE.arcane;

/** '#rrggbb' -> linear-light [r,g,b] (sRGB EOTF), the space three.js shader uniforms work in. */
export function linear(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
  return c.map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
}

/** Linear colour scaled by `intensity`, then scaled down (hue kept) so no channel exceeds `ceiling`. */
export function hdr(hex, intensity = 1, ceiling = FX_HDR_CEILING) {
  const c = linear(hex).map(v => v * intensity);
  const peak = Math.max(...c);
  return peak > ceiling ? c.map(v => v * ceiling / peak) : c;
}

// --- quality tiers -----------------------------------------------------------------------------
// particles: multiplier on every emitter; lights: may borrow from the shared point-light pool;
// decals: ground marks kept at once; distortion: screen-space pressure/haze on heavy hits;
// trailSub: max spline subdivisions per trail span (more = smoother arcs at low frame rates).
export const FX_TIERS = Object.freeze({
  low:    { name: 'low', particles: 0.35, lights: false, maxLights: 0, decals: 8, distortion: false, trailSub: 4, sparks: 64, glow: 160, soft: 48, statusShells: false },
  medium: { name: 'medium', particles: 0.65, lights: true, maxLights: 2, decals: 20, distortion: false, trailSub: 8, sparks: 160, glow: 380, soft: 96, statusShells: true },
  high:   { name: 'high', particles: 1, lights: true, maxLights: 2, decals: 32, distortion: true, trailSub: 10, sparks: 256, glow: 640, soft: 160, statusShells: true },
});
/** Tier from ctx.quality (its name, or a particles fraction when only that is known). */
export function fxTier(quality) {
  const name = quality?.name;
  if (name === 'ultra') return FX_TIERS.high;
  if (FX_TIERS[name]) return FX_TIERS[name];
  const p = quality?.particles;
  if (Number.isFinite(p)) return p < 0.5 ? FX_TIERS.low : p < 0.85 ? FX_TIERS.medium : FX_TIERS.high;
  return FX_TIERS.high;
}

// --- impact grading ----------------------------------------------------------------------------
/**
 * Impact weight from the combat strength argument (0.35 DoT, 0.35–0.65 normal, 1 crit, 1.15 element
 * reaction) and the optional juice severity (0..1). Returns the layer budget for one hit.
 */
export function impactLevel(strength = 0.65, { crit = false, dot = false, severity = null, kill = false } = {}) {
  if (dot) return { level: 'tick', scale: 0.45, flash: false, ring: false, decal: false, light: false, distort: false, sparks: 0, debris: 3 };
  let s = Number.isFinite(strength) ? strength : 0.65;
  if (Number.isFinite(severity)) s = Math.max(s, 0.3 + severity * 0.9);
  if (crit) s = Math.max(s, 1);
  if (kill) s = Math.max(s, 1.15);
  if (s >= 0.95) return { level: 'heavy', scale: Math.min(1.9, 1.35 + (s - 0.95) * 1.2), flash: true, ring: true, decal: true, light: true, distort: true, sparks: 26, debris: 18 };
  if (s >= 0.5) return { level: 'medium', scale: 1, flash: true, ring: true, decal: true, light: true, distort: false, sparks: 14, debris: 10 };
  return { level: 'light', scale: 0.7, flash: true, ring: false, decal: false, light: false, distort: false, sparks: 6, debris: 4 };
}

/** Emitter count for a tier: never zero when the base is non-zero, so low still reads. */
export const tierCount = (base, tier) => (base > 0 ? Math.max(1, Math.round(base * tier.particles)) : 0);

// --- status bodies -----------------------------------------------------------------------------
// key: palette key. emit: particle behaviour around the body. shell: fresnel body overlay.
// ring: glyph under the feet. arcs: crackling lightning. rate: particles/s at tier 1.
export const STATUS_FX = Object.freeze({
  burning:   { key: 'fire', emit: 'flame', rate: 34, shell: 'heat', ring: false },
  chilled:   { key: 'frost', emit: 'snow', rate: 14, shell: 'ice', ring: true },
  frozen:    { key: 'frost', emit: 'snow', rate: 10, shell: 'ice', ring: true },
  shocked:   { key: 'storm', emit: 'spark', rate: 18, shell: null, ring: false, arcs: true },
  soaked:    { key: 'water', emit: 'drip', rate: 14, shell: 'wet', ring: false },
  rooted:    { key: 'nature', emit: 'leaf', rate: 8, shell: null, ring: true },
  poisoned:  { key: 'poison', emit: 'bubble', rate: 14, shell: 'miasma', ring: false },
  gravity:   { key: 'gravity', emit: 'implode', rate: 16, shell: null, ring: true },
  cursed:    { key: 'shadow', emit: 'wisp', rate: 14, shell: 'miasma', ring: true },
  bleeding:  { key: 'blood', emit: 'drip', rate: 12, shell: null, ring: false },
  hexed:     { key: 'arcane', emit: 'orbit', rate: 12, shell: null, ring: true },
  slowed:    { key: 'time', emit: 'orbit', rate: 8, shell: null, ring: true },
  sundered:  { key: 'earth', emit: 'chip', rate: 8, shell: null, ring: false },
  shielded:  { key: 'holy', emit: 'orbit', rate: 6, shell: 'shield', ring: false },
  haste:     { key: 'wind', emit: 'streak', rate: 14, shell: null, ring: false },
  blessed:   { key: 'light', emit: 'rise', rate: 10, shell: null, ring: false },
  empowered: { key: 'tech', emit: 'rise', rate: 12, shell: 'glow', ring: false },
});
export const statusFx = (kind) => STATUS_FX[kind] ?? { key: 'arcane', emit: 'orbit', rate: 10, shell: null, ring: false };
