// Fighting-move vocabulary: which clip an ability plays, the basic-attack combo chain, the presentation
// lunge on melee strikes, and per-transition crossfade times. Pure data + functions (no three.js), so the
// rules are unit-tested in anim.test.mjs. Clips that are missing on a model fall back down a chain that
// always ends on a clip every shipped hero has (attack_1 / cast_release / hit / idle).

/** Fallback chains: first clip present on the model wins. */
export const CLIP_FALLBACK = Object.freeze({
  attack_4: ['attack_4', 'attack_3', 'attack_1'],
  heavy_slam: ['heavy_slam', 'cast_aoe', 'attack_3', 'attack_1'],
  cast_projectile: ['cast_projectile', 'cast_release', 'attack_1'],
  cast_buff: ['cast_buff', 'cast_release', 'cast_aoe', 'idle_combat'],
  dash_strike: ['dash_strike', 'attack_3', 'attack_1'],
  hit_heavy: ['hit_heavy', 'stagger', 'hit'],
  stagger: ['stagger', 'hit_heavy', 'hit'],
  victory: ['victory', 'emote_bow', 'idle_combat', 'idle'],
  cast_aoe: ['cast_aoe', 'cast_release', 'attack_1'],
  cast_release: ['cast_release', 'attack_1'],
  cast_channel: ['cast_channel', 'cast_release', 'idle_combat'],
  emote: ['emote_bow', 'idle'],
  dead: ['death'],
  attack: ['attack', 'attack_1'],
  hit: ['hit'],
});

/** First available clip name for `name` (case-insensitive), or null. `has(name)` tests the model. */
export function resolveClip(name, has) {
  if (!name) return null;
  const key = String(name).toLowerCase();
  const chain = CLIP_FALLBACK[key] ?? [key, key.replace(/_\d+$/, '_1')];
  for (const n of chain) if (has(n)) return n;
  // Creatures ship a single 'attack': every strike resolves to it.
  if (/^(attack|heavy_slam|dash_strike)/.test(key) && has('attack')) return 'attack';
  if (/^cast_/.test(key) && has('attack') && !has('cast_release')) return 'attack';
  return null;
}

// ------------------------------------------------------------------ combo chain
export const COMBO = Object.freeze({
  /** Extra seconds after the previous strike's recovery (or the basic cooldown) that still continue the chain. */
  grace: 0.55,
  /** Minimum spacing used when the previous clip is shorter than the class's basic cooldown. */
  minSpacing: 0.75,
});

/** Basic-attack chain attack_1 → 2 → 3 (→ 4 when the model has the finisher), reset outside the window. */
export class ComboTracker {
  constructor() { this.step = 0; this.lastAt = -Infinity; this.lastDur = 0; }
  /** Next strike step (1-based) at time `now` (s). `maxStep` 3 or 4; `dur(step)` clip duration lookup. */
  next(now, maxStep = 3, dur = () => 0.6) {
    const window = Math.max(this.lastDur, COMBO.minSpacing) + COMBO.grace;
    const chained = this.step > 0 && this.step < maxStep && now - this.lastAt <= window;
    this.step = chained ? this.step + 1 : 1;
    this.lastAt = now; this.lastDur = dur(this.step) || 0.6;
    return this.step;
  }
  reset() { this.step = 0; this.lastAt = -Infinity; }
  /** True while a following strike would still continue the chain. */
  open(now) { return this.step > 0 && now - this.lastAt <= Math.max(this.lastDur, COMBO.minSpacing) + COMBO.grace; }
}

// ------------------------------------------------------------------ ability → move
const GAP_CLOSER = /\b(blink|dash|charge|rush|leap|lunge|pounce|vault|step|stride|surge)\b|voidstep|shearstep|parallax/i;
const HEAVY_NAME = /\b(quake|slam|smash|stomp|crush|hammer|meteor|cataclysm|rift|avalanche|tremor|fall|impact|monolith|earthbreaker|sunder)\b/i;
const HEAVY_SCHOOL = new Set(['earth', 'force', 'gravity', 'crystal']);

/**
 * Move category for an ability (catalog shape/school/kind/name), independent of what the model has:
 * 'combo' | 'projectile' | 'buff' | 'dash' | 'heavy' | 'aoe' | 'bolt'.
 */
export function moveCategory(ab, cls = 'ninja', ultimate = false) {
  if (!ab) return 'combo';
  const shape = ab.shape, text = `${ab.name ?? ''} ${ab.id ?? ''}`;
  if (ab.kind === 'basic') return shape === 'melee' ? 'combo' : 'projectile';
  if (shape === 'self' || shape === 'summon' || ab.kind === 'buff') return 'buff';
  if (shape === 'melee') return 'combo';
  if (shape === 'line') {
    if (GAP_CLOSER.test(text) || (ab.school === 'motion' && cls === 'ninja')) return 'dash';
    return 'projectile';
  }
  if (shape === 'projectile') return 'projectile';
  // zone
  if (ultimate || HEAVY_SCHOOL.has(ab.school) || HEAVY_NAME.test(text) || (ab.radius ?? 0) >= 4.5) return 'heavy';
  return cls === 'ninja' && (ab.range ?? 99) <= 6 ? 'heavy' : 'aoe';
}

const CATEGORY_CLIP = { projectile: 'cast_projectile', buff: 'cast_buff', dash: 'dash_strike', heavy: 'heavy_slam', aoe: 'cast_aoe', bolt: 'cast_release' };

/**
 * Release clip for an ability. Ninjas swing heavy zones as a slam; sorcerers channel heavy zones into cast_aoe
 * unless the model carries heavy_slam and the ability is an ultimate or earth/force school.
 * `combo` supplies the chain step for basic melee.
 */
export function selectMove(ab, { cls = 'ninja', ultimate = false, has = () => true, comboStep = 1 } = {}) {
  const cat = moveCategory(ab, cls, ultimate);
  let want;
  // A weapon class's basic attack plays its own chain (shared/weapon-classes.js clips); attack_4 is its finisher.
  if (ab?.kind === 'basic' && Array.isArray(ab.clips) && ab.clips.length) want = ab.clips[(Math.max(1, comboStep) - 1) % ab.clips.length];
  else if (cat === 'combo') want = `attack_${Math.max(1, Math.min(4, comboStep))}`;
  else if (cat === 'heavy' && cls === 'sorcerer' && !(ultimate || HEAVY_SCHOOL.has(ab?.school))) want = 'cast_aoe';
  else want = CATEGORY_CLIP[cat];
  return { category: cat, clip: resolveClip(want, has) ?? resolveClip('attack_1', has) ?? want, wanted: want };
}

/** Moves that may be interrupted by an ordinary hit (no: strikes keep their swing, hits go additive). */
export const isStrike = name => /^(attack|heavy_slam|dash_strike)/.test(name ?? '');
export const isCast = name => /^cast_/.test(name ?? '');
export const isCombatMove = name => isStrike(name) || isCast(name);

// ------------------------------------------------------------------ lunge (presentation root offset)
// Forward distance (m) reached at the strike's contact, then eased back to zero by the end of the clip, so the
// authoritative sim position is always reconciled without a pop.
export const LUNGE = Object.freeze({
  attack_1: 0.22, attack_2: 0.28, attack_3: 0.38, attack_4: 0.55, heavy_slam: 0.34, dash_strike: 1.35, attack: 0.3,
});

/** Lunge distance multiplier 0..1 at time t for a strike whose contact is at `contact` and length `dur`. */
export function lungeCurve(t, contact = 0.2, dur = 0.6) {
  if (!(t >= 0) || t >= dur) return 0;
  const c = Math.max(0.02, Math.min(contact, dur * 0.8));
  if (t < c) { const u = t / c; return 1 - (1 - u) ** 3; } // fast ease-out drive into the blow
  const hold = Math.min(0.08, (dur - c) * 0.25);
  if (t < c + hold) return 1;
  const u = (t - c - hold) / Math.max(1e-3, dur - c - hold);
  return 0.5 + 0.5 * Math.cos(u * Math.PI); // smooth settle back onto the sim position
}

/** Lunge distance clamped so the striker never overlaps its target (gap = centre distance, reach = stop short). */
export function lungeDistance(clip, gap = Infinity, reach = 1.05) {
  const base = LUNGE[clip] ?? 0;
  if (!Number.isFinite(gap)) return base;
  return Math.max(0, Math.min(base, gap - reach));
}

// ------------------------------------------------------------------ crossfade tuning
// Seconds to crossfade between base-layer sources (loco blend, jump, fall, land, dodge, swim, dead, pose) and the
// action layer. Specific pairs first, then the target's default.
const PAIR = {
  'loco>jump': 0.06, 'jump>fall': 0.16, 'fall>land': 0.04, 'jump>land': 0.05, 'land>loco': 0.22,
  'loco>dodge': 0.05, 'dodge>loco': 0.2, 'fall>loco': 0.1, 'swim>loco': 0.3, 'loco>swim': 0.3,
  'dead>loco': 0.4, 'pose>loco': 0.35, 'loco>pose': 0.3,
};
const TO = { loco: 0.18, jump: 0.08, fall: 0.15, land: 0.05, dodge: 0.06, swim: 0.3, dead: 0.12, pose: 0.3 };
export function blendTime(from, to) {
  return PAIR[`${from}>${to}`] ?? TO[to] ?? 0.15;
}
/**
 * Action-layer fade in / out per move. Strikes snap in and rise out of their crouch over about a quarter second (the ease hides both ends), casts ease,
 * reactions are fast. A new move or a step cuts into the way out at once, so a long one costs no response.
 */
export function actionFade(name) {
  if (isStrike(name)) return { in: 0.05, out: 0.36 };
  if (name === 'cast_channel') return { in: 0.12, out: 0.12 };
  if (isCast(name)) return { in: 0.07, out: 0.3 };
  if (/^(hit|stagger)/.test(name)) return { in: 0.03, out: 0.14 };
  if (name === 'victory' || name === 'emote_bow' || name === 'sit') return { in: 0.25, out: 0.35 };
  return { in: 0.1, out: 0.2 };
}
