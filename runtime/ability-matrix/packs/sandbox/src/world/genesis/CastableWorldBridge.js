/**
 * Project Genesis — Castable & UCSM World State Bridge.
 *
 * Pure JS, zero Three.js/DOM dependencies.
 *
 * Connects EVERY existing castable across all packs (native, 7 vendored packs,
 * Matrix Expansion, Elemental Atelier, Ability Atlas, and Mechanics) into the
 * `ElementalWorldEngine` through `CombatStateManager.onEvent(...)` WITHOUT
 * altering a single public ability UID.
 *
 * Also computes per-castable environmental footprint profiles and optionally
 * relays bounded environmental feedback (catalysts & escalations) back into
 * UCSM tagged with `['world-state', 'biome-surface']` to guarantee loop freedom.
 */
import { isElement } from '../../combat/ucsm/ontology.js';
import { elementOf, ELEMENT_OF } from '../../config/elements.js';
import { INTERACTIONS_BY_ELEMENT } from './interactions.js';

const LOOP_TAGS = new Set(['world-state', 'biome-surface']);

/**
 * Derive an environmental world-state profile for any existing castable UID
 * without mutating its public ID or preset definition.
 */
export function castableWorldProfile(uid, meta = null) {
  const element = (meta?.element && isElement(meta.element) ? meta.element : null) ?? elementOf(uid);
  if (!element) return null;
  const cast = meta?.cast ?? 'line';
  const radius =
    cast === 'zone'
      ? Math.max(1.5, Number.isFinite(meta?.zoneRadius) ? meta.zoneRadius : 3.2)
      : cast === 'summon'
      ? 2.2
      : 1.4;
  const interactions = INTERACTIONS_BY_ELEMENT[element] ?? [];
  return Object.freeze({
    uid,
    element,
    cast,
    footprintKind: cast === 'line' ? 'capsule' : 'disc',
    defaultRadius: radius,
    interactions: Object.freeze(interactions.map((i) => i.id))
  });
}

/** Return world-state profiles for every castable in `ELEMENT_OF` (preserving all public UIDs). */
export function allCastableWorldProfiles() {
  const out = [];
  for (const uid of Object.keys(ELEMENT_OF)) {
    const profile = castableWorldProfile(uid);
    if (profile) out.push(profile);
  }
  return out;
}

export class CastableWorldBridge {
  /**
   * @param {object} options
   * @param {import('./ElementalWorldEngine.js').ElementalWorldEngine} options.engine
   * @param {import('../../combat/ucsm/CombatStateManager.js').CombatStateManager} options.manager
   * @param {boolean} [options.enabled=true]
   * @param {boolean} [options.emitFeedback=true]
   * @param {number} [options.maxFeedbackPerTick=4]
   */
  constructor({ engine, manager, enabled = true, emitFeedback = true, maxFeedbackPerTick = 4 } = {}) {
    if (!engine) throw new Error('CastableWorldBridge requires an ElementalWorldEngine');
    if (!manager || typeof manager.onEvent !== 'function') {
      throw new Error('CastableWorldBridge requires a CombatStateManager with onEvent()');
    }
    this.engine = engine;
    this.manager = manager;
    this.enabled = enabled;
    this.emitFeedback = emitFeedback;
    this.maxFeedbackPerTick = Math.max(0, Math.floor(maxFeedbackPerTick));
    this.stats = {
      observedEvents: 0,
      ingestedImpacts: 0,
      skippedLoopbacks: 0,
      feedbackEmitted: 0,
      castablesSeen: new Set()
    };

    this._detach = this.manager.onEvent((event) => this._onCombatEvent(event));
  }

  _isLoopback(event) {
    if (!event || event.reaction) return true;
    if (event.tags?.some((t) => LOOP_TAGS.has(t))) return true;
    if (event.depth && event.depth > 1) return true;
    return false;
  }

  _onCombatEvent(event) {
    if (!this.enabled) return;
    this.stats.observedEvents++;

    if (this._isLoopback(event)) {
      this.stats.skippedLoopbacks++;
      return;
    }

    const element = isElement(event.element) ? event.element : elementOf(event.abilityUid);
    if (!element) return;

    if (event.abilityUid) this.stats.castablesSeen.add(event.abilityUid);

    if (event.type === 'terrain-impact' || event.type === 'spawn') {
      this.engine.enqueue({
        eventId: `ucsm:${event.eventId}`,
        element,
        position: event.position ?? [0, 0, 0],
        shape: event.shape ?? null,
        radius: event.shape?.r ?? 2.6,
        intensity: event.intensity ?? 1,
        ownerId: event.ownerId ?? 'environment',
        abilityUid: event.abilityUid,
        castId: event.castId,
        kind: event.type,
        tags: event.tags ?? []
      });
      this.stats.ingestedImpacts++;
      return;
    }

    if (event.type === 'hit') {
      // Hits imprint the ground under struck bodies so close-range & line casts leave state trails.
      const pos = event.position ?? [0, 0, 0];
      this.engine.enqueue({
        eventId: `ucsm-hit:${event.eventId}`,
        element,
        position: pos,
        radius: 1.6,
        intensity: Math.min(1.5, (event.intensity ?? 1) * 0.75),
        ownerId: event.ownerId ?? 'environment',
        abilityUid: event.abilityUid,
        castId: event.castId,
        kind: 'hit-imprint',
        tags: event.tags ?? []
      });
      this.stats.ingestedImpacts++;
      return;
    }

    if (event.type === 'cast-start' && event.mechanic && event.mechanic !== 'standard') {
      // Mechanic activations (worldshape, stance, weave, counter, convergence) seed a light origin imprint.
      this.engine.enqueue({
        eventId: `ucsm-cast:${event.eventId}`,
        element,
        position: event.position ?? [0, 0, 0],
        radius: 1.8,
        intensity: 0.45,
        ownerId: event.ownerId ?? 'environment',
        abilityUid: event.abilityUid,
        castId: event.castId,
        kind: 'cast-imprint',
        tags: event.tags ?? []
      });
      this.stats.ingestedImpacts++;
    }
  }

  /**
   * Step the world engine and optionally relay bounded environmental catalyst /
   * escalation cues back into UCSM as loop-safe `world-state` terrain impacts.
   */
  step(dt) {
    if (!this.enabled) return [];
    this.engine.step(dt);
    return this.flushFeedback();
  }

  /** Advance one deterministic tick and flush environmental feedback. */
  advance() {
    if (!this.enabled) return [];
    this.engine.advance();
    return this.flushFeedback();
  }

  flushFeedback() {
    const events = this.engine.drain();
    if (!this.emitFeedback || this.maxFeedbackPerTick <= 0 || events.length === 0) return [];
    const emitted = [];
    for (const item of events) {
      if (emitted.length >= this.maxFeedbackPerTick) break;
      for (const fb of item.feedback ?? []) {
        if (emitted.length >= this.maxFeedbackPerTick) break;
        const radius = Math.max(1.2, (item.radius ?? this.engine.cellSize) * (fb.feedback.radiusScale ?? 1));
        const ucsmEvent = {
          eventId: `genesis-fb:${item.eventId}:${fb.interactionId}`,
          type: 'terrain-impact',
          actorId: 'environment',
          ownerId: item.ownerId ?? 'environment',
          teamId: 'neutral',
          abilityUid: item.abilityUid ?? `environment/${fb.interactionId}`,
          castId: item.castId ?? item.eventId,
          element: fb.feedback.element ?? item.element,
          mechanic: 'worldshape',
          position: item.position,
          intensity: Math.min(2, fb.feedback.intensityScale ?? 0.85),
          shape: { kind: 'disc', x: item.position[0], z: item.position[2], r: radius },
          targetIds: [],
          tags: [fb.feedback.tag ?? 'world-state', 'world-state', 'biome-surface']
        };
        this.manager.submit(ucsmEvent);
        emitted.push(ucsmEvent);
        this.stats.feedbackEmitted++;
      }
    }
    return emitted;
  }

  summary() {
    return {
      enabled: this.enabled,
      emitFeedback: this.emitFeedback,
      observedEvents: this.stats.observedEvents,
      ingestedImpacts: this.stats.ingestedImpacts,
      skippedLoopbacks: this.stats.skippedLoopbacks,
      feedbackEmitted: this.stats.feedbackEmitted,
      uniqueCastablesSeen: this.stats.castablesSeen.size
    };
  }

  dispose() {
    this._detach?.();
    this._detach = null;
  }
}
