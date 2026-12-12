/**
 * Role scenarios. Same seed, same budgets, different questions.
 *
 * Stationary: the target never leaves the volume. This is an upper bound.
 * Competitive: that upper bound times the role's movement factor.
 * Defense: incoming damage against the mitigate budget.
 * Support: a wounded ally, scored as heal rather than damage.
 * Summon: damage across the summon's window, not until recall.
 * Conditional: 0 until the condition is primed, then the primed budget.
 *
 * Pure. No three.js.
 */
import { ARCHMAGE_HP, BUDGETS, competitiveDamage, damageAfterBlows } from './budgets.js';

const r2 = (n) => Math.round(n * 100) / 100;

export function scenarioFor(governance) {
  const role = governance?.role ?? 'strike';
  const band = BUDGETS[role] ?? BUDGETS.strike;
  const stationary = governance?.stationaryDamage ?? 0;
  const raw = governance?.rawStationaryDamage ?? stationary;
  const competitive = governance?.competitiveDamage ?? competitiveDamage(role, stationary);
  const out = {
    role,
    stationary: {
      question: 'What does one cast do to a target that stands still inside it?',
      damage: stationary,
      rawDamage: raw,
      killsArchmage: stationary >= ARCHMAGE_HP,
      note: 'Upper bound. Not a duel result.'
    },
    competitive: {
      question: 'What does the same cast do to a target that dodges, steps out, or is only clipped?',
      damage: competitive,
      factor: band.competitive,
      killsArchmage: competitive >= ARCHMAGE_HP,
      note: 'Expectation from the role factor. Not a second stationary measurement.'
    }
  };
  if (role === 'defense') {
    const incoming = 64;
    const mitigate = governance?.mitigate ?? band.mitigate ?? 0;
    out.defense = {
      question: 'An incoming blow of 64 against the guard.',
      incoming,
      mitigated: Math.min(incoming, mitigate),
      taken: Math.max(0, incoming - mitigate),
      damageDealt: stationary
    };
  }
  if (role === 'support') {
    out.support = {
      question: 'An ally at 40% health inside the cast.',
      heal: governance?.heal ?? band.heal ?? 0,
      shield: governance?.mitigate ?? 0,
      damageDealt: stationary
    };
  }
  if (role === 'summon') {
    out.summon = {
      question: 'Damage across the summon window, with fire held. Recall does not extend it.',
      window: band.damageWindow,
      damage: stationary,
      unboundedRaw: raw
    };
  }
  if (role === 'conditional') {
    const primed = governance?.primed ?? {};
    out.conditional = {
      question: primed.scenario ?? 'The condition is met.',
      unmetDamage: 0,
      primedStationary: primed.stationaryWhenPrimed ?? 0,
      primedCompetitive: primed.competitiveWhenPrimed ?? 0
    };
  }
  if (role === 'persistent' || role === 'zone') {
    out.persistence = {
      question: 'Blows after the damage window deal nothing. The visual may still be on screen.',
      window: band.damageWindow,
      damageIfYouStay: stationary,
      damageIfYouLeave: damageAfterBlows(role, 1),
      rawIfTheCapWereTheBudget: raw
    };
  }
  return out;
}

/** One row for the report. */
export function scenarioRow(uid, governance) {
  const s = scenarioFor(governance);
  return {
    uid,
    role: s.role,
    stationary: s.stationary.damage,
    competitive: s.competitive.damage,
    raw: s.stationary.rawDamage,
    extra: r2(
      s.defense?.mitigated
      ?? s.support?.heal
      ?? s.conditional?.primedStationary
      ?? s.summon?.window
      ?? s.persistence?.damageIfYouLeave
      ?? 0
    )
  };
}
