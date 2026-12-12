/**
 * The Arch-Wizard's optional framework brain.
 *
 * Same body as the classic `DuelBrain` (movement, range keeping, strafing,
 * dodges, the telegraph and the aim all stay in DuelAI.js); only the *choice*
 * of what to cast changes. Instead of "least recently used cast in reach", it
 * asks the Ability Framework's utility AI (`framework/ai.js`) to score every
 * (ability, target) pair against the live duel state:
 *
 *  - the loadout compiled into CompiledAbilities (range, radius, cooldown,
 *    effects, element),
 *  - the distances to everyone it could hit,
 *  - the statuses the unified combat state has on them (so a `wet` player
 *    makes a storm cast a combo),
 *  - its own cooldowns (and mechanics vetoed while the combat state is off).
 *
 * `choose` returning null means "hold": the brain keeps moving and looks again
 * shortly, exactly as the classic brain does when nothing fits.
 *
 * Pure: no scene, no clock. `world()` supplies the units; the host decides
 * where they come from (SandboxFramework reads the combat manager and the
 * duel round).
 */
import { DuelBrain } from './DuelAI.js';
import { AbilityAI, DIFFICULTIES as AI_DIFFICULTIES } from '../../framework/ai.js';

export const BRAINS = Object.freeze(['classic', 'framework']);

export const BRAIN_LABEL = Object.freeze({ classic: 'Classic', framework: 'Framework AI' });

/**
 * Build the AbilityAI context for one decision.
 *
 * @param {object} o
 * @param {Array<object>} o.entries    duel loadout entries ({id, range, minRange, …})
 * @param {Map<string, object>} o.abilities  entry id → CompiledAbility
 * @param {object} o.self             {id, team, position:[x,y,z], health, maxHealth, statuses}
 * @param {Array<object>} o.enemies   same shape
 * @param {Array<object>} [o.allies]
 * @param {(id: string) => boolean} o.ready
 * @param {Map<string, number>} [o.cooldowns] seconds left per entry id
 * @param {number} [o.time]
 */
export function duelContext({ entries, abilities, self, enemies, allies = [], ready, cooldowns = new Map(), time = 0 }) {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const left = {};
  for (const entry of entries) {
    const remaining = cooldowns.get(entry.id) ?? 0;
    // Not ready for any reason (cooldown, or the host vetoes it) reads as cooling down.
    left[entry.id] = ready(entry.id) ? 0 : Math.max(remaining, 0.05);
  }
  const at = (p) => (Array.isArray(p) ? p : [p?.x ?? 0, 0, p?.z ?? 0]);
  const unit = (u, team) => ({
    id: u.id,
    kind: u.kind ?? 'humanoid',
    team: u.team ?? team,
    position: at(u.position),
    health: u.health ?? 100,
    maxHealth: u.maxHealth ?? 100,
    statuses: [...(u.statuses ?? [])],
    resources: { mana: 100, ...(u.resources ?? {}) },
    maxResources: { mana: 100, ...(u.maxResources ?? {}) },
    power: u.power
  });
  const me = unit(self, 'cpu');
  return {
    self: { ...me, cooldowns: left },
    allies: allies.map((u) => unit(u, me.team)),
    enemies: enemies.map((u) => unit(u, 'enemy')),
    abilities: entries.map((e) => abilities.get(e.id)).filter(Boolean),
    mode: 'realtime',
    time: Math.round(time * 1000) / 1000,
    // The classic reach rule's floor: a cast with a minimum range cannot be put at its feet.
    canCast: (abilityId, target) => {
      const entry = byId.get(abilityId);
      if (!entry) return { ok: false, reason: 'not in the loadout' };
      if (!target?.position || target.kind === 'self') return { ok: true };
      const d = Math.hypot(target.position[0] - me.position[0], target.position[2] - me.position[2]);
      const min = Math.max(0, (entry.minRange ?? 0) - 0.5);
      return d >= min ? { ok: true } : { ok: false, reason: `inside minimum range ${entry.minRange}` };
    }
  };
}

export class FrameworkDuelBrain extends DuelBrain {
  /**
   * @param {object} options  DuelBrain options plus:
   * @param {Map<string, object>} options.abilities entry id → CompiledAbility
   * @param {() => {self: object, enemies: object[], allies?: object[]}} options.world
   * @param {object} [options.ai] AbilityAI options (seed, profile, weights)
   */
  constructor({ abilities, world, ai = {}, ...options } = {}) {
    super(options);
    this.kind = 'framework';
    this.abilities = abilities ?? new Map();
    this.world = world ?? (() => ({ self: null, enemies: [] }));
    const difficulty = AI_DIFFICULTIES[this.difficulty?.id] ? this.difficulty.id : 'adept';
    this.ai = new AbilityAI({ seed: 1, profile: 'aggressive', difficulty, ...ai });
    /** The last decision: its ctx (for explain()) and what it chose. */
    this.lastCtx = null;
    this.lastChoice = null;
    this.decisions = 0;
  }

  /** Build the AbilityAI context for the current state. */
  context() {
    const w = this.world() ?? {};
    if (!w.self) return null;
    return duelContext({
      entries: this.loadout,
      abilities: this.abilities,
      self: w.self,
      enemies: w.enemies ?? [],
      allies: w.allies ?? [],
      ready: (id) => this.ready(id),
      cooldowns: this.cooldowns,
      time: this.clock
    });
  }

  pick() {
    const ctx = this.context();
    if (!ctx) return null;
    const choice = this.ai.choose(ctx);
    this.lastCtx = ctx;
    this.lastChoice = choice;
    this.decisions += 1;
    if (!choice) return null;
    return this.loadout.find((entry) => entry.id === choice.abilityId) ?? null;
  }

  /** Every scored (ability, target) row of the last decision, best first. */
  explain(limit = 12) {
    const ctx = this.lastCtx ?? this.context();
    if (!ctx) return [];
    return this.ai.explain(ctx).slice(0, limit).map((row) => ({
      abilityId: row.abilityId,
      target: row.target ? { kind: row.target.kind, id: row.target.id ?? null } : null,
      score: Math.round((row.score ?? 0) * 1000) / 1000,
      reasons: [...(row.reasons ?? [])]
    }));
  }
}
