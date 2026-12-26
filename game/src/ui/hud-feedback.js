// Pure helpers for HUD progression feedback (no DOM): rarity tiers, level-up gains,
// quest transitions, bar deltas, con colours, loading tips. Unit-tested in hud-feedback.test.mjs.

/** Collapse the item rarity ladder onto the four presentation tiers. */
const TIER = { common: 'common', uncommon: 'common', rare: 'rare', epic: 'epic', legendary: 'legendary', relic: 'legendary' };
export const rarityTier = (r) => TIER[String(r || 'common').toLowerCase()] || 'common';

/** "+18 health · +8 mana" → [{ value:'+18', label:'Health' }, …]; always ends with the restore line. */
export function levelGains(sub) {
  const out = [];
  for (const part of String(sub || '').split('·')) {
    const m = part.trim().match(/^([+-]?\d+(?:\.\d+)?%?)\s+(.+)$/);
    if (m) out.push({ value: m[1].startsWith('+') || m[1].startsWith('-') ? m[1] : `+${m[1]}`, label: m[2].trim().replace(/^./, (c) => c.toUpperCase()) });
  }
  return out;
}

/**
 * What changed between two snapshots of a quest.
 * → 'new' | 'done' | 'chapterDone' | 'step' | 'progress' | null
 */
export function questTransition(prev, next) {
  if (!next) return null;
  if (!prev) return next.done ? (next.chapter && next.storyStep === next.storyTotal ? 'chapterDone' : 'done') : 'new';
  if (next.done && !prev.done) return next.chapter && next.storyStep === next.storyTotal ? 'chapterDone' : 'done';
  if (next.chapter && (prev.storyStep !== next.storyStep || prev.chapter !== next.chapter)) return 'step';
  if ((Number(next.progress) || 0) > (Number(prev.progress) || 0)) return 'progress';
  return null;
}

/** Fraction change of a resource bar worth celebrating: 'gain' | 'loss' | null. Regen ticks stay quiet. */
export function barDelta(prev, next, { gain = 0.04, loss = 0.002 } = {}) {
  if (!Number.isFinite(prev) || !Number.isFinite(next)) return null;
  const d = next - prev;
  if (d >= gain) return 'gain';
  if (d <= -loss) return 'loss';
  return null;
}

/** Relative difficulty of a target by level: 'trivial' | 'even' | 'tough' | 'deadly'. */
export function conTier(playerLevel, targetLevel) {
  const p = Number(playerLevel), t = Number(targetLevel);
  if (!Number.isFinite(p) || !Number.isFinite(t)) return 'even';
  const d = t - p;
  if (d >= 3) return 'deadly';
  if (d >= 1) return 'tough';
  if (d <= -3) return 'trivial';
  return 'even';
}

/** Compact "+N XP" string; merges bursts so fast kills read as one tick. */
export const xpLabel = (n) => `+${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US')} XP`;

/** Loading-screen tips that teach controls and the point of the game. */
export const LOADING_TIPS = {
  kbm: [
    'WASD moves · Shift sprints · hold the right mouse button to turn the camera.',
    'Tab picks a target. Press 1 for your basic strike, 2–5 for techniques , R for your signature and U for your charged Oath Ultimate.',
    'C dodges through danger. A well-timed dodge beats a thicker health bar.',
    'Follow the gold marker on the compass and minimap — it always points to your next objective.',
    'Q drinks a Restorative Draught, X a Focus Ether. Keep a few on your belt.',
    'Attune each sanctuary shrine you find to unlock fast travel from the world map (M).',
    'Every level adds health and mana. Fight foes near your level for the richest experience.',
    'Rarer spoils glow brighter: Rare blue, Epic violet, Legendary amber. Equip them from the Character window (I).',
    'Violet diamonds on the minimap mark open rifts. Seal them for the realm and its rewards.',
    'The Journal (J) holds your current chapter, its objective and a reminder of the controls.',
  ],
  touch: [
    'Left stick moves. Drag anywhere on the world to look around.',
    'Tap Target to pick a foe, then Attack. Hold Attack for repeated strikes.',
    'Tap Dodge to evade. A well-timed dodge beats a thicker health bar.',
    'Follow the gold marker on the minimap — it always points to your next objective.',
    'Your potions sit beside your techniques. Tap one when the red runs low.',
    'Attune each sanctuary shrine you find to unlock fast travel from the world map.',
    'Every level adds health and mana. Fight foes near your level for the richest experience.',
    'Rarer spoils glow brighter: Rare blue, Epic violet, Legendary amber.',
    'Violet diamonds on the minimap mark open rifts. Seal them for the realm and its rewards.',
  ],
};
export const tipAt = (device, i) => { const list = LOADING_TIPS[device] || LOADING_TIPS.kbm; return list[((i % list.length) + list.length) % list.length]; };

/** Keep only rifts with finite coordinates; tolerate undefined / non-arrays. */
export function riftMarkers(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.z))
    .map((r) => ({ id: r.id, x: r.x, z: r.z, tier: Math.max(1, Math.min(5, Math.round(Number(r.tier) || 1))), active: r.active !== false }));
}
