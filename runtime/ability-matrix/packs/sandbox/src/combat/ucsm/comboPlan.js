import { resolvePair, TIER } from './reactions.js';
import { reactionForms } from './reactionChoreography.js';

/**
 * What a combination of elements should *look* like.
 *
 * Pure data and pure functions (no three.js), so the choice is testable in
 * node. The renderer is `effects/ComboSpectacle.js`; this file only decides.
 *
 * A combination is not drawn pair by pair (276 hand-made effects). Every
 * element has a **look** (a three-stop palette) and a **primary form**, and a
 * set of elements is composed from those:
 *
 *   vortex  a funnel of swirling matter: wind is the carrier. One
 *           element is the matter it lifts (earth → dust, water → mist …) and
 *           a second one *ignites* it (fire → a flame whirl, storm → a charged
 *           one, frost → a freezing one). This is the sequence in the
 *           reference footage: a dust tornado, an ignition at its foot, a fire
 *           tornado under a smoke canopy, a collapse that leaves a scorch.
 *   plume   billowing columns: steam, fumes, flame, blood mist.
 *   pool    a bubbling pool on the floor: lava, mud, acid, black water.
 *   bloom   solids grown from the ground: ice, crystal, thorns, stone.
 *   arcs    jagged discharges: lightning, tech.
 *   nova    sigil rings and a pillar: holy, arcane, time, void, force …
 *
 * Nothing here deals damage or changes what a reaction does; the manager owns
 * that. This is presentation only.
 */

export const FORMS = Object.freeze(['vortex', 'plume', 'pool', 'bloom', 'arcs', 'nova', 'parallel', 'refusal', 'sweep', 'fracture', 'implosion', 'orbit', 'ward', 'pulse', 'bind', 'echo', 'amplify']);
/** Which forms win when a pair would draw more than two. */
const COMBO_PRIORITY = ['arcs', 'pool', 'plume', 'bloom', 'sweep', 'nova'];

/** Which form an element draws when it stands on its own in a combination. */
export const PRIMARY_FORM = Object.freeze({
  wind: 'vortex', motion: 'sweep',
  fire: 'plume', water: 'plume', poison: 'plume', shadow: 'plume', blood: 'plume',
  frost: 'bloom', earth: 'bloom', crystal: 'bloom', nature: 'bloom',
  storm: 'arcs', tech: 'arcs',
  light: 'nova', holy: 'nova', cosmic: 'nova', gravity: 'nova', void: 'nova',
  arcane: 'nova', illusion: 'nova', time: 'nova', sound: 'nova', force: 'nova'
});

/**
 * A three-stop ramp per element: `dark` (shadowed / smoky), `mid` (the body
 * colour), `hot` (the brightest highlight), and `emissive`, how far past 1.0 the
 * bright end is pushed so bloom picks it up. Dust is `earth`; flame is `fire`.
 */
export const LOOK = Object.freeze({
  fire: { dark: '#2a0c04', mid: '#ff7a1c', hot: '#ffe08a', smoke: '#15100e', emissive: 2.6 },
  frost: { dark: '#6d93b3', mid: '#bde6ff', hot: '#f6fcff', smoke: '#9fb7c8', emissive: 0.7 },
  storm: { dark: '#16224a', mid: '#6f9bff', hot: '#f1f6ff', smoke: '#1d2540', emissive: 2.4 },
  water: { dark: '#4d6c80', mid: '#9ec4d8', hot: '#eaf7ff', smoke: '#cfdde6', emissive: 0.3 },
  earth: { dark: '#4b3b2c', mid: '#9a8164', hot: '#d9c19a', smoke: '#8a7357', emissive: 0.0 },
  crystal: { dark: '#5b4a8a', mid: '#c9a8ff', hot: '#f4eaff', smoke: '#9a86c9', emissive: 0.9 },
  wind: { dark: '#7d8a86', mid: '#bccbc6', hot: '#eef6f3', smoke: '#aab8b3', emissive: 0.0 },
  sound: { dark: '#7a8a5a', mid: '#d6f0a0', hot: '#fbffe8', smoke: '#b5c78a', emissive: 1.1 },
  nature: { dark: '#1f3a14', mid: '#5fbf46', hot: '#c8f58a', smoke: '#3d5a2a', emissive: 0.5 },
  poison: { dark: '#25380c', mid: '#8fd22e', hot: '#ddff7a', smoke: '#506d1c', emissive: 1.0 },
  light: { dark: '#a3792a', mid: '#ffd978', hot: '#fffbe6', smoke: '#e8cf8c', emissive: 2.0 },
  holy: { dark: '#b79b52', mid: '#ffe9a6', hot: '#ffffff', smoke: '#f2e3b3', emissive: 2.0 },
  cosmic: { dark: '#2a1a5a', mid: '#a07dff', hot: '#efe6ff', smoke: '#3a2a70', emissive: 1.6 },
  gravity: { dark: '#2b2622', mid: '#8f8479', hot: '#e4dacd', smoke: '#403a34', emissive: 0.2 },
  shadow: { dark: '#08060f', mid: '#4a3a99', hot: '#a99cff', smoke: '#0c0916', emissive: 0.8 },
  void: { dark: '#04030c', mid: '#3a30c8', hot: '#8c84ff', smoke: '#07061a', emissive: 1.0 },
  blood: { dark: '#3a0510', mid: '#d11a3c', hot: '#ff7d8e', smoke: '#2a060d', emissive: 1.2 },
  arcane: { dark: '#232a6e', mid: '#7c8cff', hot: '#e3e7ff', smoke: '#2c3480', emissive: 1.8 },
  illusion: { dark: '#6b2c5b', mid: '#ff8fd2', hot: '#ffe6f6', smoke: '#9a4a86', emissive: 1.3 },
  time: { dark: '#7a5a22', mid: '#ffc66e', hot: '#fff0cf', smoke: '#b58d4a', emissive: 1.4 },
  motion: { dark: '#8a4f34', mid: '#ffa070', hot: '#ffe2d0', smoke: '#b97a5c', emissive: 0.6 },
  tech: { dark: '#10464f', mid: '#4fe0f2', hot: '#e6feff', smoke: '#1b5560', emissive: 2.0 },
  force: { dark: '#8a6a44', mid: '#ffc88a', hot: '#fff0dc', smoke: '#b9976c', emissive: 1.2 }
});

/** What a vortex lifts, best match first. */
const BASE_ORDER = ['earth', 'water', 'nature', 'poison', 'crystal', 'shadow', 'blood', 'gravity'];
/** What sets a vortex alight (or charges, or freezes it), strongest first. */
const OVERLAY_ORDER = ['fire', 'storm', 'frost', 'poison', 'holy', 'light', 'shadow', 'blood', 'arcane', 'tech', 'void', 'cosmic', 'time', 'sound', 'illusion', 'force'];

const CARRIERS = ['wind'];

/** Elements that are on fire (read by the flame skins). */
export const HOT = Object.freeze(['fire']);

/**
 * Pick the forms and the roles for a set of elements.
 *
 * @param {string[]} elements  the elements in play (order does not matter)
 * @returns {{ forms: string[], carrier: string|null, base: string|null, overlay: string|null, mix: string[], hot: boolean, key: string }}
 */
export function planSpectacle(elements) {
  const set = [...new Set(elements.filter((e) => Object.hasOwn(LOOK, e)))].sort();
  const key = set.join('+');
  const has = (...es) => es.some((e) => set.includes(e));
  const hot = has('fire');
  const carrier = CARRIERS.find((c) => set.includes(c)) ?? null;
  const none = { carrier: null, base: null, overlay: null, mix: [], hot, key };
  if (set.length === 0) return { forms: [], ...none };
  if (set.length === 1 && elements.length > 1) {
    return { ...none, forms: [], tier: TIER.GENERIC, reaction: resolvePair(set[0], set[0]).name };
  }
  if (set.length === 1) return { forms: [PRIMARY_FORM[set[0]]], ...none };

  // Reserve the funnel for genuinely airborne fire or lofted earth.
  // Sequential previews can still ignite a dust column.
  if (set.length === 2) {
    const r = resolvePair(...set);
    const pair = { ...none, tier: r.tier, reaction: r.name };
    if (r.tier === TIER.INCOMPATIBLE) return { ...pair, forms: ['refusal'] };
    if (r.tier === TIER.GENERIC && key !== 'earth+wind') {
      return { ...pair, forms: ['parallel'] };
    }
    if (key !== 'earth+wind' && key !== 'fire+wind') {
      const partner = set.find(e => e !== 'arcane');
      return { ...pair, forms: reactionForms(r.name, PRIMARY_FORM[partner]) };
    }
    Object.assign(none, pair);
  }
  if (carrier && (has('earth') || (has('fire') && !has('water', 'frost')))) {
    const rest = set.filter((e) => e !== carrier);
    const energy = (e) => { const i = OVERLAY_ORDER.indexOf(e); return i < 0 ? 99 : i; };
    const base = BASE_ORDER.find((e) => rest.includes(e)) ?? carrier;
    const others = rest.filter((e) => e !== base);
    const overlay = [...others].filter(e => e !== 'fire' || !has('water', 'frost')).sort((x, y) => energy(x) - energy(y)).find((e) => energy(e) < 99) ?? null;
    const forms = ['vortex'];
    if (has('storm', 'tech')) forms.push('arcs');
    else if (has('frost', 'crystal')) forms.push('bloom');
    return { ...none, forms, carrier, base, overlay, mix: others.filter((e) => e !== overlay) };
  }

  // Everything else is drawn as what the pair would physically do.
  const form = (e) => {
    switch (e) {
      case 'motion': case 'wind': return 'sweep';
      case 'fire': return 'plume';
      case 'water': return has('fire') ? 'plume' : 'pool';
      case 'frost': return has('fire') ? 'plume' : 'bloom';
      case 'earth': return has('fire', 'water', 'poison', 'blood') ? 'pool' : 'bloom';
      case 'poison': case 'blood': return has('fire') ? 'plume' : 'pool';
      case 'shadow': return has('fire') ? 'plume' : has('water', 'earth', 'poison', 'blood') ? 'pool' : 'nova';
      case 'nature': case 'crystal': return 'bloom';
      case 'storm': case 'tech': return 'arcs';
      default: return 'nova';
    }
  };
  const forms = [];
  for (const e of set) { const f = form(e); if (!forms.includes(f)) forms.push(f); }
  forms.sort((x, y) => COMBO_PRIORITY.indexOf(x) - COMBO_PRIORITY.indexOf(y));
  return { forms: forms.slice(0, 2), ...none };
}

/** The element whose look a layer wears for a given role (falls back to earth, plain dust). */
export function lookOf(element) {
  return LIFTED[element] ?? LIFTED.earth;
}

/* Dark elements (shadow, void, blood …) vanish against a night arena, so the
 * colours particles are drawn with are lifted to a minimum brightness. The
 * `dark` ramp stop is left alone: it is the soot and the veins, and wants to be dark. */
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};
function lift(hex, min) {
  const l = luminance(hex);
  if (l >= min) return hex;
  const n = parseInt(hex.slice(1), 16);
  const k = (min - l) / Math.max(1e-3, 1 - l);
  const ch = (v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0');
  return `#${ch(n >> 16)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}
export const LIFTED = Object.freeze(Object.fromEntries(Object.entries(LOOK).map(([e, l]) => [e, Object.freeze({ ...l, mid: lift(l.mid, 0.3), smoke: lift(l.smoke, 0.3), hot: lift(l.hot, 0.5) })])));
export { luminance };

/**
 * What each element adds to ANY scene it is part of, whatever forms the pair
 * drew: a few particles of its own, so no element is ever absent from a
 * combination. `pool` is a particle pool, `dir` 'up' | 'down' | 'out' | 'in' | 'orbit',
 * `rate` per second at power 1, `size` in metres, `at` how high they start.
 */
export const ACCENT = Object.freeze({
  fire: { pool: 'ember', dir: 'up', rate: 26, size: 0.07, speed: 3.2, life: 1.5, at: 0.3 },
  frost: { pool: 'glow', dir: 'down', rate: 20, size: 0.09, speed: 0.5, life: 2.4, at: 2.6 },
  storm: { pool: 'ember', dir: 'out', rate: 24, size: 0.06, speed: 6, life: 0.45, at: 0.5 },
  water: { pool: 'glow', dir: 'down', rate: 18, size: 0.07, speed: 1.5, life: 1.2, at: 2.2 },
  earth: { pool: 'chip', dir: 'out', rate: 12, size: 0.12, speed: 3.4, life: 1.2, at: 0.2 },
  crystal: { pool: 'chip', dir: 'up', rate: 10, size: 0.1, speed: 4, life: 1.1, at: 0.2 },
  wind: { pool: 'dust', dir: 'orbit', rate: 22, size: 0.7, speed: 1.2, life: 1.6, at: 0.3 },
  sound: { pool: 'glow', dir: 'out', rate: 16, size: 0.16, speed: 3.6, life: 0.7, at: 0.8 },
  nature: { pool: 'glow', dir: 'up', rate: 16, size: 0.1, speed: 1.0, life: 2.4, at: 0.2 },
  poison: { pool: 'mist', dir: 'up', rate: 7, size: 1.1, speed: 0.7, life: 2.4, at: 0.2 },
  light: { pool: 'glow', dir: 'up', rate: 22, size: 0.11, speed: 1.6, life: 1.8, at: 0.2 },
  holy: { pool: 'glow', dir: 'up', rate: 20, size: 0.1, speed: 2.2, life: 2.0, at: 0.1 },
  cosmic: { pool: 'glow', dir: 'orbit', rate: 20, size: 0.08, speed: 1.4, life: 2.2, at: 1.4 },
  gravity: { pool: 'ember', dir: 'in', rate: 22, size: 0.07, speed: 3.0, life: 0.9, at: 0.4 },
  shadow: { pool: 'mist', dir: 'up', rate: 8, size: 1.2, speed: 0.8, life: 2.6, at: 0.2 },
  void: { pool: 'glow', dir: 'in', rate: 22, size: 0.09, speed: 2.6, life: 1.0, at: 0.8 },
  blood: { pool: 'chip', dir: 'out', rate: 10, size: 0.08, speed: 3.2, life: 1.0, at: 0.4 },
  arcane: { pool: 'glow', dir: 'orbit', rate: 22, size: 0.08, speed: 1.6, life: 1.8, at: 1.0 },
  illusion: { pool: 'glow', dir: 'orbit', rate: 18, size: 0.12, speed: 0.8, life: 2.2, at: 1.2 },
  time: { pool: 'glow', dir: 'down', rate: 16, size: 0.09, speed: 0.6, life: 2.6, at: 2.8 },
  motion: { pool: 'dust', dir: 'orbit', rate: 20, size: 0.6, speed: 1.4, life: 1.4, at: 0.3 },
  tech: { pool: 'ember', dir: 'out', rate: 24, size: 0.05, speed: 5, life: 0.5, at: 0.3 },
  force: { pool: 'glow', dir: 'out', rate: 18, size: 0.14, speed: 4, life: 0.6, at: 0.5 }
});

/**
 * How big and how long. Radius is the footprint (metres) of the reaction or of
 * the landings that met; intensity is the manager's (capped) multiplier.
 * Generic stacks (no reaction) are drawn smaller and shorter, so they read as
 * two effects mingling rather than a reaction.
 */
export function scaleOf({ radius, intensity = 1, tier = 3 }) {
  const reaction = tier <= 2;
  const r = Math.min(4.4, Math.max(1.3, (Number.isFinite(radius) ? radius : 2) * (reaction ? 1.05 : 0.85)));
  const power = Math.min(1.6, Math.max(0.6, Number.isFinite(intensity) ? intensity : 1)) * (reaction ? 1 : 0.8);
  return { radius: r, power, height: 2.3 * r + 1.4 };
}

/**
 * The vortex's timeline, a pure function of its age.
 *
 *   grow     0→1 over `build` s: the funnel rises and widens out of the ground
 *   front    where the flame has climbed (0 = at the foot, 1 = the top); −1 before ignition
 *   flash    the ignition flash at the foot, 1→0 in a fraction of a second
 *   fade     1→0 over the last `collapse` s, when the funnel thins and breaks up
 *   dieAt    when the funnel is gone; the scorch lingers `scorch` s after
 *
 * `igniteAt` is the age at which the overlay arrived (null if it never does).
 * A late ignition extends the life: the funnel always burns for `burn` s.
 */
export const VORTEX = Object.freeze({ build: 0.9, rise: 1.4, burn: 5.0, hold: 6.5, collapse: 1.8, scorch: 4.5, flash: 0.55 });

export function vortexState(age, igniteAt = null, t = VORTEX) {
  const grow = clamp01(age / t.build);
  const lit = igniteAt != null;
  const dieAt = Math.max(t.hold, lit ? igniteAt + t.burn : 0);
  const front = lit && age >= igniteAt + 0.12 ? Math.min(1.2, (age - igniteAt - 0.12) / t.rise * 1.2) : -1;
  const flash = lit ? clamp01(1 - (age - igniteAt) / t.flash) * (age >= igniteAt ? 1 : 0) : 0;
  const fade = 1 - clamp01((age - (dieAt - t.collapse)) / t.collapse);
  return { grow, front, flash, fade, dieAt, alive: age < dieAt + t.scorch, funnel: age < dieAt, collapsing: age > dieAt - t.collapse };
}

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

/**
 * Two footprints (a disc or a capsule, as the manager reports them) → the
 * circle where they meet: centre and a radius to draw at. Shapes are the
 * manager's `{kind:'disc',x,z,r}` / `{kind:'capsule',ax,az,bx,bz,r}`.
 */
export function footprintOf(shape) {
  if (!shape) return null;
  if (shape.kind === 'capsule' || shape.ax !== undefined) {
    return { x: (shape.ax + shape.bx) / 2, z: (shape.az + shape.bz) / 2, r: shape.r + Math.hypot(shape.bx - shape.ax, shape.bz - shape.az) / 2 };
  }
  return { x: shape.x, z: shape.z, r: shape.r };
}

export function meetingOf(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d >= a.r + b.r) return null;
  // The lens between two circles: centre on the line between them, weighted to the smaller one.
  const w = a.r / (a.r + b.r);
  return { x: a.x + dx * w, z: a.z + dz * w, r: Math.max(0.8, Math.min(a.r, b.r) * 1.1, (a.r + b.r - d) / 2) };
}
