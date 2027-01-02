// Covenant tables and pure rules: how the fifteen Oaths stand to one another, clan ranks, realm
// standing, attunement and the terms of a foreign lesson. No simulation state lives here, so the
// client may import it to explain a price or a refusal. Rules in play: shared/sim/covenant.js.
import { OATHS, OATH_BY_ID, OATH_BY_ELEMENT } from './oaths.js';
import { ABILITIES_BY_OATH, ABILITY_BY_ID } from './abilities.js';

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

// ---------- relations ----------
// Craft and canon, never morality: kin work the same material, opposed ones undo each other's work.
const KIN = [
  ['fire', 'earth'], ['fire', 'tech'], ['frost', 'water'], ['frost', 'time'], ['storm', 'wind'], ['storm', 'tech'],
  ['water', 'nature'], ['earth', 'nature'], ['wind', 'arcane'], ['nature', 'light'], ['poison', 'shadow'], ['poison', 'blood'],
  ['light', 'cosmic'], ['cosmic', 'time'], ['cosmic', 'arcane'], ['shadow', 'blood'], ['shadow', 'arcane'], ['time', 'tech'],
];
const OPPOSED = [
  ['fire', 'water'], ['fire', 'frost'], ['fire', 'nature'], ['frost', 'storm'], ['storm', 'earth'], ['earth', 'wind'],
  ['water', 'poison'], ['nature', 'poison'], ['nature', 'tech'], ['poison', 'light'], ['light', 'shadow'], ['light', 'blood'],
  ['wind', 'cosmic'], ['blood', 'tech'], ['blood', 'time'], ['arcane', 'tech'],
];
const PAIRS = new Map();
for (const [kind, list] of [['kin', KIN], ['opposed', OPPOSED]]) for (const [a, b] of list) {
  const x = OATH_BY_ELEMENT[a].id, y = OATH_BY_ELEMENT[b].id;
  PAIRS.set(`${x}|${y}`, kind); PAIRS.set(`${y}|${x}`, kind);
}
/** 'own' | 'kin' | 'neutral' | 'opposed' between two oath ids. */
export const relation = (own, other) => (own === other ? 'own' : PAIRS.get(`${own}|${other}`) ?? 'neutral');
/** Oath ids standing in `kind` to an oath. */
export const related = (oath, kind) => OATHS.filter((o) => relation(oath, o.id) === kind).map((o) => o.id);

// ---------- clan rank ----------
/** Lowest first; `index` is the position in this list. `low` ranks are the fall from grace, each with a way back. */
export const RANKS = [
  { id: 'oathbreaker', name: 'Oathbreaker', low: true, suspicion: 80, price: 1.5, hp: 0, power: 0, perk: 'Merchants and artisans of your clan turn you away.' },
  { id: 'suspect', name: 'Suspect', low: true, suspicion: 55, loyalty: 3, price: 1.3, hp: 0, power: 0, perk: 'The artisan will not touch your gear, and prices rise by a third.' },
  { id: 'questioned', name: 'Questioned', low: true, suspicion: 30, loyalty: 8, price: 1.15, hp: 0, power: 0, perk: 'Your clan charges you more, and watches.' },
  { id: 'initiate', name: 'Initiate', min: 0, price: 1, hp: 0, power: 0, perk: 'A place at the shrine and fair prices.' },
  { id: 'oathsworn', name: 'Oathsworn', min: 25, price: 0.95, hp: 0, power: 0, perk: 'Clan prices fall by 5%.' },
  { id: 'adept', name: 'Adept', min: 45, price: 0.92, hp: 0.02, power: 0, perk: 'Clan prices fall by 8%. +2% maximum health. You may ask for an accord.' },
  { id: 'steward', name: 'Steward', min: 65, price: 0.88, hp: 0.03, power: 0.02, perk: 'Clan prices fall by 12%. +3% maximum health, +2% damage.' },
  { id: 'exemplar', name: 'Exemplar', min: 88, price: 0.82, hp: 0.04, power: 0.04, perk: 'Clan prices fall by 18%. +4% maximum health, +4% damage.' },
].map((r, index) => ({ ...r, index }));
export const RANK_BY_ID = Object.fromEntries(RANKS.map((r) => [r.id, r]));
/** Rank for a loyalty (0..100) and suspicion (0..100). Suspicion outweighs any service. */
export function rankOf(loyalty, suspicion = 0) {
  for (const r of RANKS) if (r.low && (suspicion >= r.suspicion || (r.loyalty && loyalty < r.loyalty))) return r;
  let best = RANK_BY_ID.initiate;
  for (const r of RANKS) if (!r.low && loyalty >= r.min) best = r;
  return best;
}

// ---------- realm standing ----------
export const STANDING_TIERS = [
  { id: 'reviled', name: 'Reviled', min: -100, price: 1.5 },
  { id: 'distrusted', name: 'Distrusted', min: -60, price: 1.25 },
  { id: 'wary', name: 'Wary', min: -25, price: 1.1 },
  { id: 'stranger', name: 'Stranger', min: -10, price: 1 },
  { id: 'welcome', name: 'Welcome', min: 25, price: 0.95 },
  { id: 'honoured', name: 'Honoured', min: 50, price: 0.9 },
  { id: 'cherished', name: 'Cherished', min: 80, price: 0.85 },
].map((t, index) => ({ ...t, index }));
export function standingTier(value) {
  let best = STANDING_TIERS[0];
  for (const t of STANDING_TIERS) if (value >= t.min) best = t;
  return best;
}
/** Where an outsider begins. */
export const startStanding = (own, other) => ({ own: 0, kin: 10, neutral: 0, opposed: -10 })[relation(own, other)];
export const HIGH_STANDING = 50;

// ---------- attunement ----------
export const ATTUNE_TIERS = ['Unlearned', 'Acquainted', 'Practised', 'Versed', 'Mastered'];
const OWN_XP = [0, 150, 700, 2000, 4500];
const FOREIGN_XP = [0, 100, 400, 1100, 2400];
/** Practice that every level in your own Oath is worth. */
export const XP_PER_LEVEL = 40;
export function attuneTier(xp, own = false) {
  const t = own ? OWN_XP : FOREIGN_XP;
  let n = 0;
  while (n < 4 && xp >= t[n + 1]) n++;
  return n;
}
/** Practice needed for the next tier, or null at the deepest. */
export const nextTierXp = (tier, own = false) => (own ? OWN_XP : FOREIGN_XP)[tier + 1] ?? null;

// ---------- foreign techniques ----------
export const MAX_FOREIGN_SLOTS = 3;
export const MAX_LEARNED = 24;
/** How many of the five technique slots may hold foreign techniques. Your own element is the root that carries them. */
export const foreignSlotsFor = (ownTier, level) => (ownTier >= 3 && level >= 20 ? 3 : ownTier >= 2 && level >= 12 ? 2 : 1);

const HOME = new Map();
for (const [oath, list] of Object.entries(ABILITIES_BY_OATH)) for (const a of list) HOME.set(a.id, oath);
/** Oath that teaches a technique, or null. */
export const oathOfAbility = (id) => HOME.get(id) ?? null;
/** Two Oaths on a bar: the hero's own, and one that taught them. A bar that already mixed more keeps what it has, in any order. */
export const MAX_ACTIVE_OATHS = 2, TWO_OATHS = 'You can work two Oaths at a time: your own, and one that has taught you. Set down the other first.';
export function tooManyOaths(own, ids, now = []) {
  const from = (list) => new Set(list.map(oathOfAbility).filter((o) => o && o !== own));
  const next = from(ids), had = from(now);
  return next.size >= MAX_ACTIVE_OATHS && [...next].some((o) => !had.has(o));
}
// The techniques the realms guard most closely. A fixed list, not each hero's present signature: what a lesson costs, and what
// a saved hero has already been taught, must not move when a starting bar is rearranged.
const ULTIMATES = new Set((
  'handcast/frost handcast/glacial codex/balllightning linear/thunder linear-ext/firePortal casting/dragon collective/prism ' +
  'matrix-new/starfall casting/shark codex/maelstrom casting/amethyst linear-ext/earth collective/spore codex/pollen ' +
  'matrix-new/mirage matrix-new/aetherblade codex/plague codex/miasma handcast/monowheel atlas/reversal codex/nebula codex/arterial ' +
  'codex/hemorrhage matrix-new/umbra matrix-new/voidstep codex/downburst codex/zephyr atlas/stillpoint atlas/recall '
).trim().split(' '));

/** Depth of a technique: 1 first lessons, 2 trained, 3 deep, 4 the realm's ultimates. */
export function techniqueDepth(id) {
  const a = ABILITY_BY_ID[id];
  if (!a) return 0;
  if (ULTIMATES.has(id) || a.family === 'signature' || a.family === 'convergence') return 4;
  if (a.family === 'systemic' || a.family === 'worldshape') return 3;
  if (a.family) return 2;
  if (a.shape === 'zone') return a.radius >= 5 ? 3 : 2;
  return a.shape === 'summon' ? 2 : 1;
}

const TERMS = {
  kin: { level: [4, 8, 14, 24], gold: [80, 200, 450, 1200], standing: [0, 10, 25, 50] },
  neutral: { level: [6, 11, 17, 26], gold: [120, 300, 680, 1800], standing: [5, 20, 35, 60] },
  opposed: { level: [9, 15, 21, 28], gold: [200, 500, 1100, 3000], standing: [15, 30, 50, 70] },
};
const TIER_FOR_DEPTH = [0, 1, 2, 4];
/** Terms on which `own` may learn a technique (id or ability), or null when it is not foreign to them. */
export function learnRequirements(own, ability) {
  const id = typeof ability === 'string' ? ability : ability?.id;
  const oath = oathOfAbility(id);
  const terms = oath && OATH_BY_ID[own] && TERMS[relation(own, oath)];
  if (!terms) return null;
  const depth = techniqueDepth(id), i = depth - 1;
  // An ultimate asks for the deepest tier, and for high standing or an accord.
  return { id, oath, relation: relation(own, oath), depth, ultimate: depth === 4, tier: TIER_FOR_DEPTH[i], level: terms.level[i], gold: terms.gold[i], standing: terms.standing[i], accordInstead: depth === 4 };
}
/** Plain sentences naming every term not yet met. have = {level, gold, standing, tier, accord}. */
export function unmetTerms(req, have) {
  const o = OATH_BY_ID[req.oath], out = [];
  if (have.level < req.level) out.push(`You must be level ${req.level}.`);
  if (have.tier < req.tier) out.push(`Your ${o.elementLabel} must be ${ATTUNE_TIERS[req.tier]}; it is ${ATTUNE_TIERS[have.tier]}. Use what you have learned.`);
  if (have.standing < req.standing && !(req.accordInstead && have.accord)) out.push(`${o.name} must hold you at ${req.standing} standing${req.accordInstead ? ', or your clan must grant an accord' : ''}; you are at ${have.standing}.`);
  if (have.gold < req.gold) out.push(`The lesson costs ${req.gold} gold.`);
  return out;
}
/** Suspicion a lesson raises before any accord. */
export const lessonSuspicion = (rel, depth) => ({ kin: 1, neutral: 2 + depth, opposed: 6 + 2 * depth })[rel] ?? 0;

/** What the clan asks before it sanctions a second element. An accord with an opposed one softens suspicion, no more. */
export function accordTerms(own, oath) {
  const rel = relation(own, oath);
  if (rel === 'own' || !OATH_BY_ID[oath]) return null;
  return rel === 'opposed' ? { relation: rel, loyalty: RANK_BY_ID.steward.min, standing: 70, suspicion: 30, gold: 1500, loyaltyCost: 15 }
    : { relation: rel, loyalty: RANK_BY_ID.adept.min, standing: HIGH_STANDING, suspicion: 30, gold: rel === 'kin' ? 250 : 500, loyaltyCost: 0 };
}
export const MAX_ACCORDS = 3;
/** Share of suspicion that remains when an accord is in force. */
export const accordShare = (rel) => (rel === 'opposed' ? 0.35 : 0);

/** Highest suspicion that using foreign techniques alone can reach. learned = [{relation}], tiers = {relation: deepest tier}. */
export function suspicionCeiling(rel, count, tier, accord = false) {
  if (!count) return 0;
  const c = rel === 'opposed' ? 20 + 12 * count + 10 * tier : rel === 'neutral' ? 10 + 5 * count + 5 * tier : 10;
  return clampInt(accord ? c * accordShare(rel) : c, 0, 100);
}

/** Price multiplier for a clan rank (own realm) or a standing (elsewhere). */
export const priceFactor = ({ rank, standing }) => (rank ? rank.price : standingTier(standing).price);
/** Modest bonuses of a rank: fractions of maximum health and damage. */
export function rankPerks(loyalty, suspicion) { const r = rankOf(Math.round(loyalty), Math.round(suspicion)); return { hpPct: r.hp, dmgPct: r.power }; }
