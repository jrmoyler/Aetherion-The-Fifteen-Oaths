// Oath Mastery: the permanent progression track bought with Weave Shards (earned in Fracture Rifts).
// Pure data + pure helpers; the sim applies the bonuses in items.computeStats (hp, damage, armor, crit,
// cooldown) and index.kill (heal on kill). Persisted with the character as `mastery:{shards, perks}`.
//
// Beside the ranks each tier holds one choice between two perks that change how the hero fights: how techniques and plain
// attacks answer each other, how techniques reward killing or variety, and when the Oath's own rule counts double
// (shared/sim/identity.js plays them). One of a pair is held at a time; changing to the other later costs nothing.
//
// Tree: three tiers. A tier unlocks once enough ranks have been bought in total (TIER_GATE), so the
// first purchases are always survivability/damage basics and the specialised perks come later.
// Costs escalate per rank so the full tree is a long-term goal (~25 rift clears), the first rank a
// short one (one clear buys it).

export const PERKS = [
  { id: 'vigor', tier: 1, name: 'Unbroken Vigor', text: '+4% maximum health per rank.', max: 5, stat: 'hpPct', per: 0.04 },
  { id: 'edge', tier: 1, name: 'Oathsworn Edge', text: '+4% damage per rank.', max: 5, stat: 'dmgPct', per: 0.04 },
  { id: 'bulwark', tier: 1, name: 'Ward-Stone Bulwark', text: '+6% armor per rank.', max: 5, stat: 'armorPct', per: 0.06 },
  { id: 'focus', tier: 2, name: 'Quickened Focus', text: '-3% ability cooldowns per rank.', max: 5, stat: 'cdr', per: 0.03 },
  { id: 'sight', tier: 2, name: 'Fracture Sight', text: '+2% critical strike chance per rank.', max: 5, stat: 'crit', per: 0.02 },
  { id: 'binder', tier: 2, name: 'Shardbinder', text: '+15% Weave Shards from rifts per rank.', max: 3, stat: 'shardPct', per: 0.15 },
  { id: 'hunger', tier: 3, name: 'Weave Hunger', text: 'Killing an enemy restores 3% maximum health per rank.', max: 3, stat: 'killHeal', per: 0.03 },
  { id: 'riftborn', tier: 3, name: 'Riftborn', text: '+5% damage and +5% maximum health per rank.', max: 2, stat: 'both', per: 0.05 },
];
PERKS.push(
  { id: 'answer', tier: 1, pick: 'I', name: 'Answering Cut', text: 'After every technique your next plain attack strikes twice. Go technique, attack, technique.', max: 1, stat: 'move', per: 1 },
  { id: 'slipstream', tier: 1, pick: 'I', name: 'Slipstream', text: 'The first technique within three seconds of a dodge costs no mana and comes back a quarter sooner.', max: 1, stat: 'move', per: 1 },
  { id: 'threefold', tier: 2, pick: 'II', name: 'Threefold Proof', text: 'Strike one foe with three different techniques and it takes 15% more from everyone for six seconds.', max: 1, stat: 'move', per: 1 },
  { id: 'clean', tier: 2, pick: 'II', name: 'Clean Finish', text: 'A technique that fells its foe is ready again at once. This can happen every eight seconds.', max: 1, stat: 'move', per: 1 },
  { id: 'spoken', tier: 3, pick: 'III', name: 'The Oath Spoken', text: 'For eight seconds after you unleash your ultimate, your Oath’s own rule counts double.', max: 1, stat: 'move', per: 1 },
  { id: 'unbroken', tier: 3, pick: 'III', name: 'The Oath Unbroken', text: 'Strike a foe down and your Oath’s own rule counts double for four seconds. Keep them falling.', max: 1, stat: 'move', per: 1 },
);
export const PERK_BY_ID = Object.fromEntries(PERKS.map((p) => [p.id, p]));
/** Ranks bought in total that unlock each tier. */
export const TIER_GATE = { 1: 0, 2: 5, 3: 12 };
/** Shard price of rank r+1 (r = current rank). */
const COSTS = [2, 4, 6, 9, 13];
export const perkCost = (perk, rank) => (rank >= perk.max ? null : COSTS[Math.min(rank, COSTS.length - 1)] + (perk.tier - 1) * 2);
export const MAX_SHARDS = 100000;

export function emptyMastery() { return { shards: 0, perks: {} }; }

/** Sanitise a saved mastery blob (old saves have none: default to empty). */
export function restoreMastery(saved) {
  const m = emptyMastery();
  if (!saved || typeof saved !== 'object') return m;
  m.shards = Number.isInteger(saved.shards) ? Math.max(0, Math.min(MAX_SHARDS, saved.shards)) : 0;
  if (saved.perks && typeof saved.perks === 'object') {
    for (const [id, r] of Object.entries(saved.perks)) {
      const perk = PERK_BY_ID[id];
      if (perk && Number.isInteger(r) && r > 0 && !heldOther(m, perk)) m.perks[id] = Math.min(perk.max, r);
    }
  }
  return m;
}

export const ranksSpent = (m) => Object.values(m?.perks ?? {}).reduce((s, r) => s + r, 0);

/** The other perk of this one's pair, when that is the one held. */
export const heldOther = (m, perk) => (perk?.pick ? PERKS.find((o) => o.pick === perk.pick && o !== perk && m?.perks?.[o.id]) ?? null : null);

/** Aggregate bonuses: {hpPct, dmgPct, armorPct, cdr, crit, shardPct, killHeal}. */
export function masteryBonuses(m) {
  const b = { hpPct: 0, dmgPct: 0, armorPct: 0, cdr: 0, crit: 0, shardPct: 0, killHeal: 0 };
  if (!m?.perks) return b;
  for (const [id, r] of Object.entries(m.perks)) {
    const perk = PERK_BY_ID[id];
    if (!perk || !r) continue;
    if (perk.stat === 'move') continue;
    if (perk.stat === 'both') { b.hpPct += perk.per * r; b.dmgPct += perk.per * r; } else b[perk.stat] += perk.per * r;
  }
  b.cdr = Math.min(0.3, b.cdr);
  return b;
}

/** Validate a purchase. Returns {ok:true, cost} or {ok:false, reason:'unknown'|'max'|'locked'|'shards'}. */
export function checkPurchase(m, perkId) {
  const perk = PERK_BY_ID[perkId];
  if (!perk) return { ok: false, reason: 'unknown' };
  const rank = m.perks[perkId] ?? 0;
  if (!rank && heldOther(m, perk)) return { ok: true, cost: 0, change: true };
  const cost = perkCost(perk, rank);
  if (cost == null) return { ok: false, reason: 'max' };
  if (ranksSpent(m) < TIER_GATE[perk.tier]) return { ok: false, reason: 'locked' };
  if (m.shards < cost) return { ok: false, reason: 'shards', cost };
  return { ok: true, cost };
}

/** Apply a validated purchase in place. Returns the new rank or null. */
export function buyPerk(m, perkId) {
  const c = checkPurchase(m, perkId);
  if (!c.ok) return null;
  m.shards -= c.cost;
  if (c.change) delete m.perks[heldOther(m, PERK_BY_ID[perkId]).id];
  m.perks[perkId] = (m.perks[perkId] ?? 0) + 1;
  return m.perks[perkId];
}

/** Public view for the 'mastery' event / PlayerState.mastery. */
export const masteryView = (m) => ({ shards: m.shards, perks: { ...m.perks } });
