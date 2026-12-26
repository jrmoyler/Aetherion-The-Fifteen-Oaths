// The numbers behind prowess.js, apart from the simulation so the page can read them without loading it.
import { wildXp } from '../oaths.js';

export const POISE = Object.freeze({
  max: 100,
  basicPerSecond: 0.7,  // of the weapon's own cooldown, so a dagger and a great axe fill at one pace
  heavyPerSecond: 2.4,  // extra on every fourth basic strike in a row
  technique: 2.4,       // a technique that connects, once a cast
  reaction: 6, reactionMs: 1000,
  perfect: 20,          // a perfect dodge of its blow
  sidestep: 7,          // a blow stepped out of, or a tiring move that caught nobody
  counter: 14,          // the answering strike
  elite: 1.7,           // elites carry less poise than bosses
  party: 0.6,           // each extra hero asks for this much more
  tire: 0.25, tireMin: 0.45, // each break by the meter makes the next one harder, down to this share
  bossSec: 4, eliteSec: 3.5,
  lockMs: 6000,         // no poise is taken for this long after a break ends
  keep: 0.5,            // a signature break leaves half of what the meter held
  idleMs: 7000, drain: 5, // per second once nobody presses it
});

export const FINISHER = Object.freeze({
  wind: 0.5, reach: 3.6, protectMs: 900, tryMs: 200,
  bossShare: 0.045, eliteShare: 0.2, // of the creature's full health
  capSeconds: 14,                    // and never more than this many seconds of the hero's own basic attack
  heal: 0.08, charge: 8,
});

export const RANKS = Object.freeze(['D', 'C', 'B', 'A', 'S']);
export const STYLE = Object.freeze({
  at: Object.freeze([0, 18, 38, 60, 82]),   // where each rank begins, of 100
  ebb: Object.freeze([1, 1.6, 2.4, 3.2, 4]), // lost each second while holding it
  idleMs: 2500, idle: 7,
  fresh: 9, known: 5, same: 0.5, memory: 3,  // a technique not among the last three; among them; the last one again
  basicPerSecond: 1.2, heavy: 4,
  perfect: 15, sidestep: 6, counter: 9, reaction: 4, broke: 10, finisher: 16,
  hurt: 18, hurtShare: 0.4,                  // a blow taken costs the larger of the two
  clean: 0.5, cleanSeconds: 30,              // gains grow by up to half over thirty seconds untouched
});
/** Paid once for each boss felled, by grade. Gold is per creature level; XP is a share of what the kill itself paid. */
export const GRADE_REWARD = Object.freeze({ D: { gold: 0, xp: 0 }, C: { gold: 1, xp: 0.05 }, B: { gold: 2, xp: 0.1 }, A: { gold: 4, xp: 0.18 }, S: { gold: 7, xp: 0.3 } });
/** The answering strike after a perfect dodge or a sidestep hands back this much of every technique's wait. */
export const COUNTER_REFUND_MS = 1000;

export const rankIndex = (v) => { let i = 0; while (i + 1 < STYLE.at.length && v >= STYLE.at[i + 1]) i++; return i; };

/** The grade of a boss fight just won: the highest rank held for at least half of it, one better when untouched. */
export function gradeOf(at, noHit) {
  const total = at.reduce((a, b) => a + b, 0);
  let i = 0;
  if (total > 0) for (let k = 4, sum = 0; k > 0; k--) { sum += at[k]; if (sum * 2 >= total) { i = k; break; } }
  return RANKS[Math.min(4, i + (noHit ? 1 : 0))];
}
/** Called by records.js as a boss falls: the grade, and what it paid. */
export function gradeBoss(S, p, mob, noHit) {
  const o = p.prowess, f = o?.fights.get(mob.id);
  if (!f) return null;
  o.fights.delete(mob.id);
  const rank = gradeOf(f.at, noHit), r = GRADE_REWARD[rank];
  const paid = mob.lvl >= p.lvl - 7; // a hero far above the lair is not paid for showing off there
  const more = p.records?.diff === 'veteran' ? 1.5 : 1; // DIFFICULTY.veteran.reward (records.js reads this file, so not the reverse)
  const gold = paid ? Math.round(r.gold * mob.lvl * more) : 0;
  const xp = paid && r.xp ? Math.round((18 + 9 * mob.lvl) * 30 * r.xp * wildXp(p.lvl) * (mob.temp ? 0.5 : 1) / Math.max(1, mob.credit?.size ?? 1)) : 0;
  if (gold) p.gold += gold;
  if (xp) S.giveXp(p, xp);
  if (gold || xp) { p.youDirty = true; p.saveDirty = true; }
  return { rank, gold, xp };
}
