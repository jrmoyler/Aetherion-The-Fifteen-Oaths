// The pack: forty places that never stop a hero. When loot finds it full, plain pieces nobody would wear are broken
// down on the spot into coin, ingots and leather; a better piece than the one worn is never touched, nor anything rare
// or epic until the hero has outgrown it. Whatever still will not fit is paid for, so no drop is lost without a word.
import { MATERIALS } from '../crafting.js';
import { RARITIES } from './data.js';

export const BAG_SIZE = 40;
/** Places a clearing leaves free, so that the next few finds are quiet. */
export const BAG_FREE = 8;
const RANK = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
const worn = (i) => (i?.stats?.power || 0) * 2 + (i?.stats?.hp || 0) + (i?.stats?.armor || 0) * 2 + ((i?.stats?.crit || 0) + (i?.stats?.haste || 0)) * 3;

/** 0: keep it. 1: plain and no better than what is worn. 2: rare, outgrown by three levels. 3: epic, outgrown by six. */
export function spare(p, it) {
  if (it.kind !== 'gear' || it.sold === false) return 0;
  const on = p.equipment[it.slot];
  if (!on || worn(it) > worn(on)) return 0;
  if (RANK[it.rarity] <= 1) return 1;
  if (RANK[it.rarity] === 2) return it.lvl <= p.lvl - 3 ? 2 : 0;
  return RANK[it.rarity] === 3 && it.lvl <= p.lvl - 6 ? 3 : 0;
}

/** Break spare gear down until BAG_FREE places are open. Returns how many pieces went. */
export function makeRoom(S, p) {
  if (p.trade || p.inventory.length < BAG_SIZE) return 0;
  const pile = p.inventory.map((it) => ({ it, tier: spare(p, it) })).filter((x) => x.tier)
    .sort((a, b) => a.tier - b.tier || (a.it.value ?? 1) - (b.it.value ?? 1)).slice(0, BAG_FREE);
  if (!pile.length) return 0;
  const gone = new Set(pile.map((x) => x.it));
  let gold = 0, metal = 0;
  for (const it of gone) { gold += it.value ?? 1; if (it.slot === 'weapon' || it.slot === 'offhand') metal++; }
  p.inventory = p.inventory.filter((it) => !gone.has(it));
  p.gold += gold;
  const got = { ingot: Math.ceil(metal / 2), leather: Math.ceil((gone.size - metal) / 4) };
  if (p.wilds?.materials) for (const [k, n] of Object.entries(got)) if (n && MATERIALS[k]) p.wilds.materials[k] = Math.min(999, (p.wilds.materials[k] ?? 0) + n);
  const parts = Object.entries(got).filter(([k, n]) => n && p.wilds?.materials && MATERIALS[k]).map(([k, n]) => `${n} ${MATERIALS[k].name}`);
  S.sysTo(p, `Your pack was full: ${gone.size} outgrown piece${gone.size > 1 ? 's' : ''} broken down for ${[`${gold} gold`, ...parts].join(', ')}.`);
  p.youDirty = true; p.saveDirty = true;
  return gone.size;
}

/** What a find is worth in coin when there is truly no place for it. */
export function payFor(p, it) {
  const gold = (it.value ?? 1) * (it.qty ?? 1);
  p.gold += gold;
  return gold;
}
