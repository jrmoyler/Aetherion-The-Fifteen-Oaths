/**
 * Power budgets for the 115 combat mechanics.
 *
 * A mechanic is not a castable and is not scored as one. Each family has its
 * own ceiling, counterplay and stack rule against a castable: the duel grace
 * window means the two do not both pay their full stationary total on the
 * same beat. The stack is the cast plus a discounted mechanic follow-up.
 *
 * Pure. No three.js.
 */
import { ARCHMAGE_HP, BUDGETS } from './budgets.js';

export const FAMILY_BUDGET = Object.freeze({
  weave: Object.freeze({ role: 'zone', stationaryMax: 34, damageWindow: 4, minCooldown: 8, counterplay: 'break an anchor or step off the link' }),
  stance: Object.freeze({ role: 'defense', stationaryMax: 14, mitigate: 0.45, damageWindow: 6, minCooldown: 6, counterplay: 'wait the stance out or bait the release' }),
  counter: Object.freeze({ role: 'conditional', stationaryMax: 40, damageWindow: 0.8, minCooldown: 3, counterplay: 'feint the parry window; an empty swing deals nothing' }),
  worldshape: Object.freeze({ role: 'persistent', stationaryMax: 46, damageWindow: 5, minCooldown: 10, counterplay: 'leave the domain; the shape is the tell' }),
  convergence: Object.freeze({ role: 'ultimate', stationaryMax: 64, damageWindow: 2.5, minCooldown: 12, counterplay: 'interrupt the relay before the last beat' }),
  standard: Object.freeze({ role: 'strike', stationaryMax: 28, damageWindow: 1.2, minCooldown: 3, counterplay: 'sidestep the telegraph' })
});

/** Second hit in the same exchange is discounted. Grace already ate the simultaneous one. */
export const STACK_FACTOR = 0.45;

export function familyOf(entry) {
  const family = entry?.family ?? String(entry?.uid ?? '').split('/')[1] ?? 'standard';
  return FAMILY_BUDGET[family] ? family : 'standard';
}

export function mechanicBudget(entry) {
  const family = familyOf(entry);
  const band = FAMILY_BUDGET[family];
  const presetCd = Number(entry?.cooldown);
  const cooldown = Math.round(Math.max(Number.isFinite(presetCd) ? presetCd : band.minCooldown, band.minCooldown) * 100) / 100;
  const stationary = Math.min(band.stationaryMax, ARCHMAGE_HP - 1);
  return {
    uid: entry?.uid ?? null,
    family,
    role: band.role,
    stationaryDamage: stationary,
    competitiveDamage: Math.round(stationary * (BUDGETS[band.role]?.competitive ?? 0.4)),
    damageWindow: band.damageWindow,
    cooldown,
    counterplay: band.counterplay,
    unmet: band.role === 'conditional' ? 0 : undefined
  };
}

/** Cast stationary upper bound plus a mechanic follow-up. Must stay under an Archmage. */
export function stackedDamage(castStationary, mechanicStationary) {
  const cast = Math.max(0, Number(castStationary) || 0);
  const mechanic = Math.max(0, Number(mechanicStationary) || 0);
  return Math.round(cast + mechanic * STACK_FACTOR);
}

export function stackIsLegal(castStationary, mechanicStationary) {
  return stackedDamage(castStationary, mechanicStationary) < ARCHMAGE_HP;
}
