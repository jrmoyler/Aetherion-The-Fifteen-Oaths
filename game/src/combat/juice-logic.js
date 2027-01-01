// Pure combat-feel maths (no DOM, no three): combo timing, hit-stop / camera scaling and damage-number
// styling. Everything here is deterministic so it can be unit tested with `node --test`.

/** Element → readable accent colour for numbers, flashes and death bursts. */
export const ELEMENT_COLOR = {
  fire: '#ff9a4a', frost: '#bfeaff', storm: '#c9c2ff', water: '#8fe3ff', earth: '#e8c48e', wind: '#e8fbff', nature: '#b8f07a',
  poison: '#c8ff5a', light: '#fff0a8', cosmic: '#c4a8ff', shadow: '#b890ff', blood: '#ff6a78', arcane: '#ee9cff', time: '#ffd890', tech: '#8fe8ff',
};
export const elementColor = (element, fallback = '#ffe6c0') => ELEMENT_COLOR[element] ?? fallback;

export const COMBO_WINDOW_MS = 2500;
/** Combo tiers: the counter escalates its look at these hit counts. */
export const COMBO_TIERS = [
  { at: 2, name: 'combo', color: '#f2e6c8' },
  { at: 5, name: 'fierce', color: '#ffd27a' },
  { at: 10, name: 'savage', color: '#ff9a4a' },
  { at: 20, name: 'relentless', color: '#ff5a5a' },
  { at: 40, name: 'oathbound', color: '#e8a8ff' },
];
export function comboTier(count) {
  let tier = null, index = -1;
  COMBO_TIERS.forEach((t, i) => { if (count >= t.at) { tier = t; index = i; } });
  return tier ? { ...tier, index } : null;
}

/** Consecutive hits landed within `windowMs` of each other build a streak; a gap resets it. */
export class ComboTracker {
  constructor(windowMs = COMBO_WINDOW_MS) { this.windowMs = windowMs; this.count = 0; this.last = -Infinity; this.best = 0; }
  /** Register one landed hit at time `now` (ms). Returns the new count. */
  hit(now) {
    this.count = now - this.last <= this.windowMs ? this.count + 1 : 1;
    this.last = now; this.best = Math.max(this.best, this.count);
    return this.count;
  }
  /** True once the streak has lapsed (call every frame; resets the count). */
  expire(now) {
    if (this.count > 0 && now - this.last > this.windowMs) { this.count = 0; return true; }
    return false;
  }
  /** 1 → just hit, 0 → about to drop. */
  remaining(now) { return this.count > 0 ? Math.max(0, 1 - (now - this.last) / this.windowMs) : 0; }
  reset() { this.count = 0; this.last = -Infinity; }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * The three weights of your own strikes, read from the clip that is swinging: openers are light and quick, the third
 * blow and dashes are heavy, the last of a chain is the finisher. Stop, kick, sparks, number and sound all scale by it.
 */
export const STRIKE_TIERS = Object.freeze({
  light: { id: 'light', rank: 0, stop: 0, kick: 1, fov: 0, sparks: 5, number: 1, react: 0, vfx: 0.42 },
  heavy: { id: 'heavy', rank: 1, stop: 18, kick: 1.35, fov: 0.7, sparks: 11, number: 1.14, react: 0.15, vfx: 0.6 },
  finisher: { id: 'finisher', rank: 2, stop: 38, kick: 1.8, fov: 1.8, sparks: 20, number: 1.3, react: 0.35, vfx: 0.86 },
});
/** `last`: this strike closes its weapon's chain, whatever clip that is. */
export const strikeTier = (clip, last = false) => STRIKE_TIERS[last || /^(attack_4|heavy_slam)$/.test(clip ?? '') ? 'finisher' : /^(attack_3|dash_strike)$/.test(clip ?? '') ? 'heavy' : 'light'];

/** 0..1 weight of a hit: damage relative to the victim's max HP, with crits and kills pushed up. */
export function hitSeverity({ dmg = 0, mhp = 100, crit = false, kill = false } = {}) {
  if (!(dmg > 0)) return 0;
  const share = dmg / Math.max(1, mhp);
  let s = clamp(share / 0.35, 0, 1);
  if (crit) s = Math.max(s, 0.55) + 0.15;
  if (kill) s = Math.max(s, 0.85);
  return clamp(s, 0, 1);
}

/**
 * Presentation freeze for a heavy hit, in ms (0 = none). Light hits never stop, heavy / crit hits
 * land in 40..90 ms, killing blows take the full 90. DoT ticks never stop.
 */
export function hitStopMs({ dmg = 0, mhp = 100, crit = false, kill = false, dot = false, feel = null, tier = null } = {}) {
  if (dot || !(dmg > 0)) return 0;
  const s = hitSeverity({ dmg, mhp, crit, kill });
  // A weapon class brings its own weight (feel.hitStop, seconds): a maul stops on every blow, a dagger barely.
  // Within a chain the later blows hold longer, so three taps never feel like the same tap three times.
  const extra = tier?.stop ?? 0, weapon = (feel && feel.hitStop > 0) || extra ? Math.round(clamp((feel?.hitStop ?? 0.03) * 1000 + extra, 0, 130)) : 0;
  if (kill) return Math.max(90, weapon);
  if (!crit && s < 0.3) return weapon >= 40 ? weapon : 0;
  return Math.max(weapon, Math.round(clamp(40 + (s - 0.3) / 0.7 * 50, 40, 90)));
}

/** Camera response to a hit: `taken` hits shake, dealt hits kick (short directional punch). */
export function cameraFor({ dmg = 0, mhp = 100, crit = false, kill = false, taken = false, dot = false, feel = null, tier = null } = {}) {
  if (!(dmg > 0)) return { shake: 0, duration: 0, kick: 0, fov: 0 };
  const s = hitSeverity({ dmg, mhp, crit, kill });
  if (taken) return { shake: +(0.14 + s * 0.6).toFixed(3), duration: +(0.18 + s * 0.2).toFixed(3), kick: dot ? 0 : +(0.05 + s * 0.15).toFixed(3), fov: 0 };
  if (dot) return { shake: 0, duration: 0, kick: 0, fov: 0 };
  return {
    shake: +clamp(Math.max(crit || kill ? 0.12 + s * 0.22 : 0.04 + s * 0.08, clamp((feel?.shake ?? 0) * 0.5, 0, 0.4)) * (tier?.kick ?? 1), 0, 0.55).toFixed(3),
    duration: +(crit || kill || tier?.rank === 2 ? 0.2 : 0.12).toFixed(3),
    kick: +((0.04 + s * 0.16) * (tier?.kick ?? 1)).toFixed(3),
    fov: +Math.max(crit || kill ? 1.2 + s * 1.8 : 0, tier?.fov ?? 0).toFixed(2),
  };
}

/**
 * Damage-number style. Returns size/lifetime/motion for one floater.
 * `f` is a combat:floater payload: {kind, text, element, taken, own, dot, amount, mhp, combo}.
 */
export function floaterStyle(f = {}) {
  const kind = f.kind || 'damage';
  const crit = kind === 'crit';
  const amount = Number(f.amount ?? parseFloat(f.text)) || 0;
  const share = amount > 0 && f.mhp > 0 ? clamp(amount / f.mhp, 0, 1) : 0;
  const combo = Math.max(0, f.combo ?? 0);
  // A number is read in a glance: it pops, drifts up and is gone 0.6 s after the last blow it counts.
  let scale = 1, life = 0.6, rise = 46, arc = 14, pop = 1.35, color = '';
  switch (kind) {
    case 'crit': scale = 1.15; rise = 56; arc = 16; pop = 1.75; break;
    case 'kill': scale = 1.6; life = 1.2; rise = 70; arc = 0; pop = 2.1; break;
    case 'heal': scale = 0.95; rise = 50; arc = 8; pop = 1.25; break;
    case 'xp': scale = 0.9; life = 1.2; rise = 46; arc = 0; pop = 1.15; break;
    case 'status': scale = 0.85; life = 1.3; rise = 40; arc = 0; pop = 1.15; break; // words, not a number: time to read them
    case 'miss': scale = 0.85; rise = 34; arc = 10; pop = 1.1; break;
    default: break;
  }
  if (kind === 'damage' || crit) {
    scale *= (1 + share * 0.6 + Math.min(combo, 30) * 0.008) * (f.weight ?? 1);
    if (f.weight > 1) pop += (f.weight - 1) * 1.6;
    if (f.dot) { scale *= 0.72; rise *= 0.6; arc *= 0.4; pop = 1.05; }
    // Red is the critical you land. What you take is pale on a dark tag (ui/floaters.js), so the two never rest on hue alone.
    color = f.taken ? '#fff0dc' : crit ? '#ff4b36' : elementColor(f.element, '#ffe6c0');
    scale = Math.min(scale, f.taken ? 1.35 : 1.9);
  } else if (kind === 'heal') color = '#8cf08a';
  else if (kind === 'kill') color = '#fff2d0';
  // Numbers from fights that do not involve you stay small so your own read first.
  if (!f.taken && !f.own && (kind === 'damage' || crit)) scale *= 0.78;
  return { kind, scale: +scale.toFixed(3), life, rise: Math.round(rise), arc: Math.round(arc), pop, color };
}

/** Scale curve for a floater at progress k (0..1): snap in with overshoot, settle, then shrink as it fades. */
export function popScale(k, pop = 1.35) {
  if (k < 0.08) return 0.35 + (pop - 0.35) * (k / 0.08);
  if (k < 0.22) return pop + (1 - pop) * ((k - 0.08) / 0.14);
  if (k > 0.8) return 1 - (k - 0.8) / 0.2 * 0.25;
  return 1;
}

/** Screen-space arc offset (px) at progress k: rises fast, drifts sideways, then sags slightly. */
export function arcOffset(k, rise, arc, side) {
  const e = 1 - (1 - k) ** 3;
  const y = -rise * e + Math.max(0, k - 0.6) ** 2 * rise * 0.35;
  return { x: side * arc * Math.sqrt(k), y };
}

/** Low-HP warning: 0 above 35 %, rising to 1 at 0 HP. Beat period shortens as HP drops. */
export function lowHpPulse(hp, mhp) {
  if (!(mhp > 0) || !(hp > 0)) return { level: 0, period: 1 };
  const f = hp / mhp;
  if (f >= 0.35) return { level: 0, period: 1 };
  const level = clamp(1 - f / 0.35, 0, 1);
  return { level: +level.toFixed(3), period: +(1.1 - level * 0.5).toFixed(3) };
}
