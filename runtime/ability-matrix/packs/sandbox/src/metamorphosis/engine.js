/**
 * Project Metamorphosis — Universal Ability Mutation Engine.
 *
 * Pure JS, no three.js or DOM. Fixed tick (30 Hz, matching UCSM, Genesis and
 * Catalyst). Owns active ability instances, their phenotypes, lineage and the
 * mutation schedule. It never writes world state, reactions or damage
 * directly: those leave through the outbox and the ports.
 *
 * Tick pipeline (documented in WORLD-REACTION-INTEGRATION.md):
 *   1  reverts due          reversible mutations restore their channels
 *   2  age                  lifetime advances; `expiring` fires 6 ticks before the end
 *   3  kinematics           movement, homing, orbit, range end
 *   4  broad phase          spatial hash of footprints
 *   5  observations         sparse world sampling (cell change or every 10 ticks);
 *                           Catalyst records received last tick
 *   6  contacts             new overlaps only (continuous overlap is remembered)
 *   7  hits                 lineage-bounded damage/heal against combat targets
 *   8  mutations            triggers sorted, eligibility, priority, claims, budget
 *   9  delayed mutations    due charges execute or are interrupted
 *  10  aftermath            world deposits for trails
 *  11  termination          expiry, depletion, overload, impact
 *  12  outbox               hits → UCSM, deposits → Genesis, contacts → Catalyst
 */
import { MICRO, MILLI, REFUSALS, SNAPSHOT_VERSION, TRIGGERS } from './schema.js';
import { compare, hashOf, nextRandom, normalize2, rotate, snap } from './determinism.js';
import { createInstance, dominantElement, footprintOf, isLive } from './instance.js';
import { DEFAULT_LIMITS, LineageLedger } from './lineage.js';
import { MUTATION_GRAPH } from './graph.js';
import { FAMILY_DEFINITIONS } from './families.js';
import { conditionRefusal } from './conditions.js';
import { SpatialHash } from './spatial.js';
import { shapesOverlap, shapeContains } from '../combat/ucsm/CombatStateManager.js';
import { resolvePair, TIER } from '../combat/ucsm/reactions.js';

const EXPIRING_WINDOW = 6;
const SAMPLE_EVERY = 10;
const HISTORY = 20;
const TRIGGER_ORDER = Object.fromEntries(TRIGGERS.map((t, i) => [t, i]));
const DT = 1 / 30;
const STRUCTURAL = new Set(['bifurcation', 'fusion']);
/** Genesis accepts normalized adjustments on these channels only. */
const GENESIS_CHANNELS = new Set(['temperature', 'moisture', 'charge', 'integrity', 'contamination', 'saturation']);
const GENESIS_CHANNEL = { conductivity: 'charge', stability: 'integrity' };

const nullPorts = {
  world: { sample: () => null, deposit: () => null, cellSize: 1 },
  reactions: { submit: () => null },
  combat: { targets: () => [], positionOf: () => null, hit: () => null },
  lineOfSight: () => true,
  authorize: () => true
};

export class MutationEngine {
  /**
   * @param {object} o
   * @param {(uid: string) => object|null} o.genomeOf
   * @param {object} [o.ports] world / reactions / combat / lineOfSight
   */
  /**
   * @param {'all'|'mutated'} [o.authority] 'all' (headless: every instance is
   *   authoritative) or 'mutated' (live arena: an instance emits hits, deposits
   *   and blocks only once it or its lineage has mutated; until then the
   *   vendored cast stays authoritative and nothing changes).
   */
  constructor({ genomeOf, graph = MUTATION_GRAPH, ports = {}, limits = {}, seed = 1, authority = 'all' } = {}) {
    if (typeof genomeOf !== 'function') throw new TypeError('MutationEngine needs genomeOf(uid)');
    this.genomeOf = genomeOf;
    this.graph = graph;
    this.ports = { ...nullPorts, ...ports, world: { ...nullPorts.world, ...ports.world }, reactions: { ...nullPorts.reactions, ...ports.reactions }, combat: { ...nullPorts.combat, ...ports.combat } };
    for (const key of Object.keys(limits)) if (!(key in DEFAULT_LIMITS)) throw new Error('Unknown mutation limit ' + key);
    this.limits = Object.freeze({ ...DEFAULT_LIMITS, ...limits });
    this.seed = seed >>> 0;
    if (!['all', 'mutated'].includes(authority)) throw new Error('authority must be all or mutated');
    this.authority = authority;
    this.enabled = true;
    this.reset();
  }

  reset() {
    this.tick = 0;
    this.sequence = 0;
    this.accumulator = 0;
    this.instances = new Map();
    this.ledger = new LineageLedger(this.limits);
    this.loadouts = new Map();
    this.contacts = new Set();
    this.hitWindows = new Map();
    this.pending = [];
    this.inbox = [];
    this.causal = new Map();
    this.cancelled = new Set();
    this._lastRefusal = new Map();
    this.external = [];
    this.seenReactions = new Map();
    this.stats = { spawned: 0, mutations: 0, refusals: {}, outcomes: {}, hits: 0, kills: 0, reactionsSubmitted: 0, deposits: 0, candidatePairs: 0, peakInstances: 0, peakDepth: 0, lastTickEvents: 0, terminated: {} };
    this.log = [];
    this.outbox = { hits: [], deposits: [], reactions: [], presentation: [] };
    this.hash = new SpatialHash(2);
    this.metrics = { lastStepMs: 0, steps: 0, totalMs: 0, maxStepMs: 0 };
  }

  /* ------------------------------------------------------------------ */
  /* inputs                                                              */
  /* ------------------------------------------------------------------ */

  /** Arm signature modifiers for every compatible new instance of an owner. */
  arm(ownerId, modifierIds) {
    const ids = [...new Set(modifierIds)].filter(id => this.graph.lookup(id)).sort();
    this.loadouts.set(ownerId, ids);
    return ids;
  }

  /** Which armed modifiers can ride on this genome. Static check only. */
  modifiersFor(genome, ownerId, extra = []) {
    const ids = [...new Set([...(this.loadouts.get(ownerId) ?? []), ...extra])].sort();
    return ids.filter(id => {
      const def = this.graph.lookup(id);
      if (!def) return false;
      const s = this.graph.staticEligibility(def, genome).status;
      return s === 'supported' || s === 'conditional';
    });
  }

  /**
   * A cast became active. Mirrors a UCSM cast-start/spawn; id is derived from
   * the castId so the same cast never spawns twice.
   */
  spawn({ uid, castId, ownerId = 'caster', teamId = 'player', position = [0, 0, 0], direction = [0, 1], targetId = null, modifiers = [], state = 'active', range = null }) {
    const genome = this.genomeOf(uid);
    if (!genome) return this._refuse(null, REFUSALS.UNSUPPORTED_CHANNEL, `no genome for ${uid}`);
    if (genome.runtime === 'pack-only') return this._refuse(null, REFUSALS.LOCKED, `${uid} is pack-only`);
    const id = 'm:' + (castId ?? `${this.tick}:${this.sequence}`);
    this.sequence++;
    if (this.instances.has(id) || this.cancelled.has(id)) return this._refuse(null, REFUSALS.DUPLICATE, `${id} already spawned`);
    if (this._liveCount() >= this.limits.maxInstances) return this._refuse(null, REFUSALS.MAX_DESCENDANTS, 'instance budget');
    const inst = createInstance(genome, { id, castId: castId ?? id, casterId: ownerId, ownerId, teamId, tick: this.tick, position, direction, targetId, state });
    inst.modifiers = this.modifiersFor(genome, ownerId, modifiers);
    // An aimed cast flies to where it was aimed, not always to the genome's maximum range.
    // Set only when given, so instances spawned without it (and their hashes) are unchanged.
    if (Number.isFinite(range) && range > 0) inst.range = Math.min(genome.base.range, Math.round(range * 1000) / 1000);
    // A caster's mutation resistance (Character/Arsenal Forge profile) protects its casts.
    const casterResistance = this.casterResistance?.get(ownerId);
    if (casterResistance !== undefined) inst.phenotype.energetic.resistance = Math.max(inst.phenotype.energetic.resistance, casterResistance);
    this.instances.set(id, inst);
    this.ledger.addRoot(inst, this.tick);
    this.stats.spawned++;
    this._present('spawn', inst, {});
    return id;
  }

  /** Attach one modifier to a live instance (Lab, scripted encounters). */
  attach(instanceId, modifierId) {
    const inst = this.instances.get(instanceId);
    const def = this.graph.lookup(modifierId);
    if (!inst || !def) return false;
    const status = this.graph.staticEligibility(def, this.genomeOf(inst.genomeUid)).status;
    if (status !== 'supported' && status !== 'conditional') return false;
    inst.modifiers = [...new Set([...inst.modifiers, modifierId])].sort();
    return true;
  }

  /** Cancel a cast: every live instance of it and its pending charges end. Never resurrected. */
  cancel(castId, reason = 'cancelled') {
    let n = 0;
    for (const inst of this._sorted()) {
      if (inst.castId !== castId || !isLive(inst)) continue;
      this._terminate(inst, reason);
      this.cancelled.add(inst.id);
      n++;
    }
    const before = this.pending.length;
    this.pending = this.pending.filter(p => this.instances.get(p.subjectId)?.castId !== castId && this.instances.get(p.carrierId)?.castId !== castId);
    for (let i = this.pending.length; i < before; i++) this._outcome({ id: 'pending' }, null, { status: 'interrupted', reason: reason });
    return n;
  }

  /** Cancel every live instance of an owner (UCSM interrupt). */
  interruptOwner(ownerId) {
    const casts = new Set(this._sorted().filter(i => isLive(i) && i.control.ownerId === ownerId).map(i => i.castId));
    let n = 0;
    for (const c of [...casts].sort()) n += this.cancel(c, 'interrupted');
    return n;
  }

  suppress(instanceId, ticks) {
    const inst = this.instances.get(instanceId);
    if (!inst || !isLive(inst)) return false;
    inst.control.suppressedUntil = Math.max(inst.control.suppressedUntil, this.tick + ticks);
    this._present('suppress', inst, { until: inst.control.suppressedUntil });
    return true;
  }

  /**
   * UCSM committed one of our hits. A kill is credited once per target per
   * lineage root, whatever number of descendants struck it.
   */
  confirmHit({ instanceId, targetId, killed }) {
    if (!killed) return false;
    const inst = this.instances.get(instanceId);
    if (!inst || !this.ledger.node(instanceId)) return false;
    if (!this.ledger.creditKill(instanceId, targetId, inst.control.ownerId)) return false;
    inst.accounting.kills++;
    this.stats.kills++;
    return true;
  }

  // A pack still owns this cast. Debit confirmed damage once and retain the
  // impact for mutation evaluation, without submitting another combat hit.
  observePackHit({castId, ownerId, abilityUid, targetId, amount}) {
    const inst = this.instances.get('m:' + castId);
    if (!inst || !isLive(inst) || this.isAuthoritative(inst) || inst.abilityUid !== abilityUid ||
        inst.control.ownerId !== ownerId || !Number.isFinite(amount) || amount <= 0 ||
        !inst.modifiers.some(id => this.graph.lookup(id)?.when.trigger === 'impact')) return;
    const damage = Math.round(amount * MICRO);
    this.ledger.spendDamage(inst.id, damage);
    inst.accounting.damageDealt += damage;
    inst.accounting.hits++;
    const targets = inst.packImpacts ??= [];
    if (!targets.includes(targetId)) targets.push(targetId);
    this.hitWindows.set(inst.lineage.rootId + '|' + targetId, this.tick + 1 + this.limits.lineageHitTicks);
  }

  /** A Catalyst record (committed reaction) is an observation for next tick. */
  observeReaction(record) {
    const def = record.resolution?.definition;
    if (!record.resolution?.consequence?.activated || !def) return;
    // The same committed record is observed once, however often it is offered.
    if (this.seenReactions.has(record.eventId)) { this._count(REFUSALS.DUPLICATE); return; }
    this.seenReactions.set(record.eventId, this.tick + 120);
    const depth = this.causal.get(record.rootId) ?? this.causal.get(record.eventId) ?? 0;
    this.inbox.push({
      eventId: record.eventId, rootId: record.rootId, tick: record.tick, reactionId: def.id, family: def.family, element: def.element,
      products: (record.resolution.products ?? []).map(p => p.element).sort(), intensity: record.resolution.consequence.productIntensity ?? record.intensity ?? 1,
      position: record.position ? [snap(record.position[0]), 0, snap(record.position[2])] : null, causalDepth: depth
    });
  }

  /* ------------------------------------------------------------------ */
  /* clock                                                               */
  /* ------------------------------------------------------------------ */

  advance(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > 10) throw new RangeError('advance accepts 0–10 seconds');
    this.accumulator += seconds * 30;
    let n = Math.floor(this.accumulator + 1e-9);
    this.accumulator = Math.max(0, this.accumulator - n);
    let steps = 0;
    // A long hitch runs at most 8 steps; the rest of the backlog is dropped.
    while (n-- > 0 && steps < 8) { this.step(); steps++; }
    return steps;
  }

  step() {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.tick++;
    this._events = 0;
    this._reactionsThisTick = 0;
    this._depositsThisTick = 0;
    this._claimed = new Set();
    this._mutatedThisTick = new Set();
    if (!this.enabled) { this.inbox = []; return this.outbox; }

    this._reverts();
    const triggers = [];
    for (const inst of this._sorted()) if (isLive(inst)) this._age(inst, triggers);
    this._territoryShots?.clear();
    this._flightTargets=null;
    for (const inst of this._sorted()) if (isLive(inst)) this._move(inst, triggers);
    this._broadPhase();
    this._observe(triggers);
    this._contacts(triggers);
    for (const inst of this._sorted()) {
      if (!inst.packImpacts || !isLive(inst)) continue;
      for (const targetId of inst.packImpacts) {
        if (!triggers.some(t => t.inst === inst && t.ctx.impact?.targetId === targetId))
          triggers.push({inst, trigger:'impact', ctx:{impact:{kind:'target', targetId}}});
      }
      delete inst.packImpacts;
    }
    this._hits(triggers);
    this._mutate(triggers);
    this._delayed();
    this._aftermath();
    this._terminations();
    this.stats.peakInstances = Math.max(this.stats.peakInstances, this._liveCount());
    this.stats.lastTickEvents = this._events;
    if (t0) {
      const ms = performance.now() - t0;
      this.metrics.lastStepMs = ms; this.metrics.steps++; this.metrics.totalMs += ms; this.metrics.maxStepMs = Math.max(this.metrics.maxStepMs, ms);
    }
    return this.outbox;
  }

  /** Hand the outbox over and clear it. */
  drain() {
    const out = this.outbox;
    this.outbox = { hits: [], deposits: [], reactions: [], presentation: [] };
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* pipeline stages                                                     */
  /* ------------------------------------------------------------------ */

  _reverts() {
    for (const inst of this._sorted()) {
      const reverts = inst.mutations.reverts;
      if (!reverts?.length) continue;
      const due = reverts.filter(r => r.dueTick <= this.tick);
      if (!due.length) continue;
      inst.mutations.reverts = reverts.filter(r => r.dueTick > this.tick);
      if (!isLive(inst)) continue;
      for (const r of due) {
        const p = inst.phenotype, s = r.state;
        if (s.elemental) p.elemental.composition = s.elemental.composition;
        if (s.effectStatuses) p.effect.statuses = s.effectStatuses;
        if (s.spatial) p.spatial = s.spatial;
        if (s.effectDamage !== undefined) p.effect.damage = s.effectDamage;
        if (s.kineticSpeed !== undefined) p.kinetic.speed = s.kineticSpeed;
        if (s.controlPhase) inst.control.phase = s.controlPhase;
        this._present('revert', inst, { mutationId: r.mutationId });
        this._log(inst, r.mutationId, { status: 'success', detail: 'reverted', persistence: 'reversible' });
      }
    }
  }

  _age(inst, triggers) {
    const t = inst.phenotype.temporal;
    t.ageTicks++;
    const remaining = this._remainingTicks(inst);
    if (inst.state === 'active' && remaining <= EXPIRING_WINDOW && !inst.expiringFired) {
      inst.state = 'expiring';
      inst.expiringFired = true;
      triggers.push({ inst, trigger: 'expiring', ctx: {} });
    } else if (inst.state === 'expiring' && remaining > EXPIRING_WINDOW) {
      inst.state = 'active';
      inst.expiringFired = false;
    }
    triggers.push({ inst, trigger: 'tick', ctx: {} });
  }

  /** Ticks left before the instance ends: lifetime, or flight range for travelling deliveries. */
  _remainingTicks(inst) {
    const ph = inst.phenotype;
    let left = ph.temporal.lifeTicks - ph.temporal.ageTicks;
    if (['projectile', 'pulse'].includes(ph.delivery) && ph.kinetic.speed > 0 && ph.kinetic.curve !== 'orbit' && !inst.rangeEnded) {
      const range = inst.range ?? this.genomeOf(inst.genomeUid).base.range;
      left = Math.min(left, Math.ceil(Math.max(0, range - inst.travelled) / (ph.kinetic.speed * DT)));
    }
    return left;
  }

  _territorial(inst,point=inst.position,previous=inst.history?.at(-1)) {
    return this.territory?.at(point,inst.control.ownerId,inst.control.teamId,
      dominantElement(inst.phenotype.elemental.composition),previous);
  }

  // Clip before the contact phase. A barrier beyond the first eligible body
  // cannot intercept a shot that has already landed. The original capsule
  // proves contact before millimetre snapping can move the tip off a tangent.
  _clipFlight(inst,flight) {
    const ph=inst.phenotype;
    if(ph.effect.damage<=0 && ph.effect.heal<=0) return flight;
    const fp=footprintOf(inst);
    if(fp.kind!=='disc') return flight;
    const [ax,,az]=inst.position, [bx,,bz]=flight.position;
    const dx=bx-ax, dz=bz-az, length=Math.hypot(dx,dz);
    const healing=ph.targeting.allegiance==='allied';
    const targets=this._flightTargets ??= (this.ports.combat.targets() ?? []).slice().sort((a,b)=>compare(a.id,b.id));
    let first=Infinity;
    for(const t of targets) {
      if(!t.alive || (t.teamId===inst.control.teamId)!==healing || t.invulnerable ||
        t.tags?.includes('invulnerable') || t.tags?.includes('immune:'+dominantElement(ph.elemental.composition)) ||
        (this.hitWindows.get(inst.lineage.rootId+'|'+t.id)??-1)>this.tick) continue;
      const r=fp.r+(t.radius??.45);
      if(!shapeContains({kind:'capsule',ax,az,bx,bz,r},t.position[0],t.position[2])) continue;
      const x=t.position[0]-ax, z=t.position[2]-az;
      const perpendicular=length ? (dx*z-dz*x)/length : 0;
      const entry=length ? Math.max(0,(x*dx+z*dz)/length-Math.sqrt(Math.max(0,r*r-perpendicular**2))) : 0;
      if(entry>=first) continue;
      first=entry;
      flight.target=t.id;
    }
    if(flight.target!=null) {
      const f=length ? Math.min(first/length,1) : 0;
      flight.position=[snap(ax+dx*f),0,snap(az+dz*f)];
      flight.end=false;
    }
    return flight;
  }

  // Territory impulses can move a projectile into a second volume. Re-evaluate
  // every corrected segment, always from the original kinetic state. Probes
  // are read-only: only the final segment spends range or produces contacts.
  _territoryFlight(inst,step) {
    const ph=inst.phenotype, k=ph.kinetic, before=inst.position;
    const left=Math.max(0,(inst.range ?? this.genomeOf(inst.genomeUid).base.range)-inst.travelled);
    const sway=k.curve==='helix' ? Math.cos(ph.temporal.ageTicks*(k.curveRate || .3))*.12 : 0;
    function proposal(dir,forward) {
      const dx=dir[0]*forward-dir[1]*sway, dz=dir[1]*forward+dir[0]*sway;
      const distance=Math.hypot(dx,dz), end=distance>=left;
      const scale=end && distance>0 ? left/distance : 1;
      return {dir,forward,end,position:[snap(before[0]+dx*scale),0,snap(before[2]+dz*scale)]};
    }
    let probe=proposal(k.dir,step), prefix, crossing;
    for(let pass=0;pass<4;pass++) {
      const laws=this._territorial(inst,probe.position,before);
      const g=laws.gravityVector;
      const turn=(laws.projectileSteering??0)+(g ? (k.dir[0]*g[2]-k.dir[1]*g[0])/Math.max(1,k.speed) : 0);
      const multiplier=Math.min(2,(laws.projectileVelocity??1)*(laws.localTime??1));
      if(!pass && !turn && multiplier===1) return null;
      const dir=turn ? rotate(k.dir,turn*DT) : k.dir;
      const next=this._clipFlight(inst,proposal(dir,step*multiplier));
      if(pass>0 && probe.dir===k.dir && turn && probe.forward<=step && multiplier>=1)
        crossing={probe,dir};
      if(next.position[0]===probe.position[0] && next.position[2]===probe.position[2]) return next;
      // If a distant slow field drops out of a shortened sweep, avoid a
      // boost/slow cycle. Only a previously probed prefix whose actual laws
      // authorize both its heading and at least its speed can be retained.
      if(pass>0 && probe.dir[0]===dir[0] && probe.dir[1]===dir[1] && probe.forward<=next.forward &&
        (!prefix || probe.forward>prefix.forward)) prefix=probe;
      probe=next;
    }
    // Steering can make a narrow field disappear from its own corrected
    // sweep. Advance to the first sampled entry on the checked approach and
    // turn there, carrying no unused distance or extra impulse into next tick.
    // Twelve bisections resolve a <=2.12 unit approach to the 1 mm lattice.
    if(!prefix && crossing) {
      const approach=crossing.probe, end=approach.position;
      let low=0, high=1, position=end, dir=crossing.dir;
      for(let i=0;i<12;i++) {
        const mid=(low+high)/2;
        const p=end.map((v,j)=>snap(before[j]+(v-before[j])*mid));
        if(p[0]===before[0] && p[2]===before[2]) { low=mid; continue; }
        const laws=this._territorial(inst,p,before);
        const g=laws.gravityVector;
        const turn=(laws.projectileSteering??0)+(g ? (k.dir[0]*g[2]-k.dir[1]*g[0])/Math.max(1,k.speed) : 0);
        if(turn && (laws.projectileVelocity??1)*(laws.localTime??1)>=1) {
          high=mid;
          position=p;
          dir=rotate(k.dir,turn*DT);
        } else low=mid;
      }
      const complete=position[0]===end[0] && position[2]===end[2];
      return {position,dir,end:complete && approach.end,target:complete?approach.target:null};
    }
    this._refuse(inst,'territory-sweep-limit',prefix?'conservative prefix':'held for one tick');
    return prefix ?? {dir:k.dir,position:before,end:false};
  }

  _move(inst, triggers) {
    const ph = inst.phenotype, k = ph.kinetic;
    const before = inst.position;
    (inst.history ??= []).push([...before]);
    if (inst.history.length > HISTORY) inst.history.shift();
    // A live shadow samples the pack's front before mutation selection.
    // Only the current owner moves it. No vendored position is read after a transfer.
    const front = !this.isAuthoritative(inst) && this.ports.shadowFront?.(inst);
    if (front) {
      inst.position = front.position.map(snap);
      inst.travelled = snap(Math.hypot(inst.position[0] - inst.origin[0], inst.position[2] - inst.origin[2]));
      if (front.impact) {
        inst.rangeEnded = front.impact.kind === 'range-end';
        if (inst.rangeEnded) inst.impactPending = 'range-end';
        triggers.push({ inst, trigger: 'impact', ctx: { impact: front.impact } });
      }
      return;
    }
    if (ph.delivery === 'aura') {
      const owner = this.ports.combat.positionOf(inst.control.ownerId);
      if (owner) inst.position = [snap(owner[0]), 0, snap(owner[2])];
      return;
    }
    if (k.speed <= 0 && k.curve !== 'orbit') return;
    if (ph.targeting.mode === 'homing' && ph.targeting.targetId) {
      const target = this._target(ph.targeting.targetId);
      const sight = this.territory && this._territorial(inst);
      const visible = !sight || !target || (sight.visibility===undefined && sight.targetAcquisition===undefined) ||
        Math.hypot(target.position[0]-before[0],target.position[2]-before[2]) <= 18*(sight.visibility??1)*(sight.targetAcquisition??1);
      if (!visible || !target || !target.alive || (ph.temporal.ageTicks % 10 === 0 && !this.ports.lineOfSight(inst.position, target.position))) {
        ph.targeting.targetId = null; ph.targeting.mode = 'aimed';
      } else {
        const want = normalize2(target.position[0] - inst.position[0], target.position[2] - inst.position[2]);
        const cross = k.dir[0] * want[1] - k.dir[1] * want[0];
        const dot = k.dir[0] * want[0] + k.dir[1] * want[1];
        const angle = Math.atan2(cross, dot);
        k.dir = rotate(k.dir, Math.max(-ph.targeting.turnRate, Math.min(ph.targeting.turnRate, angle)));
      }
    }
    k.speed = snap(Math.max(0, Math.min(60, k.speed + k.accel * DT)));
    const step = k.speed * DT;
    const flight=this.territory && this.isAuthoritative(inst) && ph.delivery==='projectile' && k.curve!=='orbit'
      ? this._territoryFlight(inst,step) : null;
    let [x, , z] = inst.position;
    if (flight) {
      k.dir=flight.dir;
      x=flight.position[0];
      z=flight.position[2];
      // One transient footprint per corrected shot. No snapshot or lineage
      // changes are needed for this within-step collision cache.
      (this._territoryShots ??= new Map()).set(inst.id,flight.target);
    } else if (k.curve === 'orbit') {
      const anchor = (k.orbitAnchor === 'owner' && this.ports.combat.positionOf(inst.control.ownerId)) || inst.origin;
      const a = Math.atan2(z - anchor[2], x - anchor[0]) + (k.curveRate || 0.2);
      const r = 2.6;
      x = anchor[0] + Math.cos(a) * r; z = anchor[2] + Math.sin(a) * r;
    } else {
      x += k.dir[0] * step; z += k.dir[1] * step;
      if (k.curve === 'helix') {
        const sway = Math.cos(ph.temporal.ageTicks * (k.curveRate || 0.3)) * 0.12;
        x += -k.dir[1] * sway; z += k.dir[0] * sway;
      }
    }
    inst.position = [snap(x), 0, snap(z)];
    inst.travelled = snap(inst.travelled + Math.hypot(inst.position[0] - before[0], inst.position[2] - before[2]));
    const genome = this.genomeOf(inst.genomeUid);
    if (flight?.end) inst.travelled=inst.range ?? genome.base.range;
    if (flight?.target==null && !inst.rangeEnded && ['projectile', 'pulse'].includes(ph.delivery) && k.curve !== 'orbit' && inst.travelled >= (inst.range ?? genome.base.range)) {
      inst.rangeEnded = true;
      inst.impactPending = 'range-end';
      triggers.push({ inst, trigger: 'impact', ctx: { impact: { kind: 'range-end', targetId: null } } });
    }
  }

  _broadPhase() {
    this.hash.clear();
    // Footprints are computed once per tick and reused by the narrow phase.
    this._footprints = new Map();
    for (const inst of this._sorted()) {
      if (!isLive(inst)) continue;
      let fp = footprintOf(inst);
      if (this._territoryShots?.has(inst.id) && fp.kind==='disc') {
        const [ax,,az]=inst.history.at(-1);
        fp={kind:'capsule',ax,az,bx:fp.x,bz:fp.z,r:fp.r};
      }
      this._footprints.set(inst.id, fp);
      this.hash.insert(inst.id, fp);
    }
  }

  _observe(triggers) {
    const cs = this.ports.world.cellSize || 1;
    for (const inst of this._sorted()) {
      if (!isLive(inst)) continue;
      const [x, , z] = inst.position;
      const cell = Math.floor(x / cs) + ':' + Math.floor(z / cs);
      if (cell !== inst.cell || inst.phenotype.temporal.ageTicks % SAMPLE_EVERY === 0) {
        inst.cell = cell;
        inst.world = this.ports.world.sample(x, z);
        if (inst.world) triggers.push({ inst, trigger: 'environment', ctx: {} });
      }
    }
    const inbox = this.inbox.sort((a, b) => compare(a.eventId, b.eventId));
    this.inbox = [];
    for (const rec of inbox) {
      if (!rec.position) continue;
      const depth = rec.causalDepth;
      for (const id of this.hash.near(rec.position[0], rec.position[2], 3)) {
        const inst = this.instances.get(id);
        if (!isLive(inst)) continue;
        if (Math.hypot(inst.position[0] - rec.position[0], inst.position[2] - rec.position[2]) > 3 + inst.phenotype.spatial.radius) continue;
        if (depth >= this.limits.maxCausalDepth) { this._count(REFUSALS.CAUSAL_DEPTH); continue; }
        triggers.push({ inst, trigger: 'reaction', ctx: { reaction: rec } });
      }
    }
  }

  _contacts(triggers) {
    const now = new Set();
    this.hash.forEachPair((a, b) => {
      this.stats.candidatePairs++;
      const A = this.instances.get(a), B = this.instances.get(b);
      if (!isLive(A) || !isLive(B)) return;
      if (A.control.phase === 'ethereal' || B.control.phase === 'ethereal') return;
      if (A.lineage.rootId === B.lineage.rootId && A.lineage.roots.length === 1 && B.lineage.roots.length === 1) return;
      const key = a + '|' + b;
      // continuous overlap: still in contact, but mutation fires only on entry
      if (!shapesOverlap(this._footprints.get(a), this._footprints.get(b))) return;
      now.add(key);
      if (this.contacts.has(key)) return;
      const relation = A.control.teamId === B.control.teamId ? 'ally' : 'enemy';
      // Barrier physics: a blocking construct stops hostile projectiles and pays for it.
      if (relation === 'enemy') for (const [wall, shot] of [[A, B], [B, A]]) {
        if (wall.phenotype.effect.blocks && this.isAuthoritative(wall) && ['projectile', 'pulse'].includes(shot.phenotype.delivery)) {
          // The stopped shot's outcome is now decided here: its cast hands over authority.
          this._transfer(shot);
          const cost = Math.min(wall.phenotype.energetic.energy, Math.floor(shot.phenotype.energetic.energy * 0.3) + MICRO * 0.1);
          wall.phenotype.energetic.energy -= cost;
          this._terminate(shot, 'blocked');
          this._present('block', wall, { other: shot.id });
        }
      }
      triggers.push({ inst: A, trigger: 'contact', ctx: { other: B, relation } });
      triggers.push({ inst: B, trigger: 'contact', ctx: { other: A, relation } });
    });
    // Contacts an authoritative collision system reported (Combat Dynamics contract).
    for (const c of this.external.splice(0).sort((p, q) => compare(p.eventId, q.eventId))) {
      const A = this.instances.get(c.a), B = this.instances.get(c.b);
      if (!isLive(A) || !isLive(B) || now.has([c.a, c.b].sort().join('|'))) continue;
      triggers.push({ inst: A, trigger: 'contact', ctx: { other: B, relation: c.relation } });
      triggers.push({ inst: B, trigger: 'contact', ctx: { other: A, relation: c.relation } });
    }
    this.contacts = now;
  }

  /** Does this instance own its combat output (see `authority`)? */
  isAuthoritative(inst) {
    return this.authority === 'all' || inst.mutations.count > 0 || inst.lineage.generation > 0 || !!this.ledger.root(inst.lineage.rootId)?.transferred;
  }

  /** Hand a cast's outcome to this engine (live arena: the host retires the vendored cast). */
  _transfer(inst) {
    const rootRec = this.ledger.root(inst.lineage.rootId);
    if (!rootRec || rootRec.transferred) return;
    rootRec.transferred = this.tick;
    this._present('transfer', inst, { castId: inst.castId });
  }

  /** Queue an accepted external contact (see contracts.collisionContact) for the next step. */
  injectContact(contact) {
    if (!contact?.accepted) return false;
    if (this.external.some(c => c.eventId === contact.eventId)) return false;
    this.external.push({ eventId: contact.eventId, a: contact.a, b: contact.b, relation: contact.relation });
    return true;
  }

  _hits(triggers) {
    const targets = this._flightTargets ?? (this.ports.combat.targets() ?? []).slice().sort((a, b) => compare(a.id, b.id));
    this._flightTargets=null;
    if (!targets.length) return;
    for (const inst of this._sorted()) {
      if (!isLive(inst)) continue;
      const ph = inst.phenotype;
      if (!this.isAuthoritative(inst)) continue;
      if (ph.effect.damage <= 0 && ph.effect.heal <= 0) continue;
      const cadence = ph.delivery === 'projectile' ? 1 : ph.effect.pulseEvery || 6;
      if (ph.delivery !== 'projectile' && ph.temporal.ageTicks % cadence !== 0) continue;
      const swept=this._territoryShots?.has(inst.id);
      const shape = swept ? this._footprints.get(inst.id) : footprintOf(inst);
      const clipped=swept ? this._territoryShots.get(inst.id) : null;
      const healing = ph.targeting.allegiance === 'allied';
      for (const t of targets) {
        if (!t.alive || (clipped!=null ? t.id!==clipped :
          !shapeContains({ ...shape, r: shape.r + (t.radius ?? 0.45) }, t.position[0], t.position[2]))) continue;
        const ally = t.teamId === inst.control.teamId;
        if (healing ? !ally : ally) continue;
        // Combat protections are never bypassed by any phase or mutation.
        if (t.invulnerable || t.tags?.includes('invulnerable') || t.tags?.includes('immune:' + dominantElement(ph.elemental.composition))) {
          this._count(REFUSALS.PROTECTED);
          continue;
        }
        const windowKey = inst.lineage.rootId + '|' + t.id;
        if ((this.hitWindows.get(windowKey) ?? -1) > this.tick) { this._count('lineage-hit-window'); continue; }
        const scale = ph.delivery === 'projectile' ? 1 : ['field', 'construct', 'aura'].includes(ph.delivery) ? 0.25 : 0.4;
        const speedBonus = ph.effect.damagePerSpeed ? 1 + Math.min(1, ph.kinetic.speed * ph.effect.damagePerSpeed) : 1;
        const requested = healing ? 0 : Math.round(ph.effect.damage * scale * (ph.energetic.potency / MILLI) * speedBonus);
        const damage = healing ? 0 : this.ledger.spendDamage(inst.id, requested);
        const heal = Math.round(ph.effect.heal * scale);
        if (damage <= 0 && heal <= 0) { this._count(REFUSALS.LINEAGE_BUDGET); continue; }
        this.hitWindows.set(windowKey, this.tick + this.limits.lineageHitTicks);
        const root = this.ledger.root(inst.lineage.rootId);
        const hit = {
          eventId: `metamorphosis/${this.tick}/${inst.id}/${t.id}`, tick: this.tick, instanceId: inst.id, rootId: inst.lineage.rootId,
          castId: inst.castId, abilityUid: root?.abilityUid ?? inst.abilityUid, ownerId: inst.control.ownerId, originalOwnerId: inst.control.casterId,
          teamId: inst.control.teamId, element: dominantElement(ph.elemental.composition), targetId: t.id, position: [...t.position],
          sourcePosition: [...(swept ? inst.history.at(-1) : inst.position)], damage, heal, statuses: [...ph.effect.statuses], displacement: ph.effect.displacement ?? 0,
          generation: inst.lineage.generation, mutated: inst.mutations.count > 0
        };
        inst.accounting.hits++;
        inst.accounting.damageDealt += damage;
        inst.accounting.healDealt += heal;
        this.stats.hits++;
        this.outbox.hits.push(hit);
        this.ports.combat.hit(hit);
        triggers.push({ inst, trigger: 'impact', ctx: { impact: { kind: 'target', targetId: t.id } } });
        if (ph.delivery === 'projectile') { inst.impactPending = 'target'; break; }
      }
    }
  }

  _mutate(triggers) {
    triggers.sort((a, b) => (TRIGGER_ORDER[a.trigger] - TRIGGER_ORDER[b.trigger]) || compare(a.inst.id, b.inst.id) || compare(a.ctx.other?.id ?? '', b.ctx.other?.id ?? '') || compare(a.ctx.reaction?.eventId ?? '', b.ctx.reaction?.eventId ?? ''));
    // Contact triggers for a carrier are adjacent. Reuse the static filter
    // only, and re-evaluate every dynamic condition in the same order.
    let previousModifiers, previousTrigger, defs;
    // Once the event budget is spent, deterministic definitions can only
    // produce diagnostic refusals. Report one saturation per exhausted batch
    // instead of testing every impossible pair. Chance-bearing graphs must
    // consume their original RNG sequence even when the budget is spent.
    const canShortCircuit = this.graph.definitions?.every(d => d.when.chance === undefined);
    for (const { inst: carrier, trigger, ctx } of triggers) {
      if (canShortCircuit && this._events >= this.limits.maxMutationEventsPerTick) {
        this._count(REFUSALS.EVENT_BUDGET);
        break;
      }
      if (!isLive(carrier) || !carrier.modifiers?.length) continue;
      if (carrier.modifiers !== previousModifiers || trigger !== previousTrigger) {
        previousModifiers = carrier.modifiers;
        previousTrigger = trigger;
        defs = this.graph.forTrigger(trigger).filter(d => carrier.modifiers.includes(d.id));
      }
      for (const def of defs) {
        const subject = def.subject === 'other' ? ctx.other : carrier;
        if (!subject || !isLive(subject)) continue;
        const context = {
          tick: this.tick, trigger, world: subject.world ?? carrier.world ?? null, self: carrier, mutationId: def.id,
          other: def.subject === 'other' ? carrier : ctx.other, relation: ctx.relation,
          impact: ctx.impact, reaction: ctx.reaction, combat: ctx.combat
        };
        const outcome = this._attempt(def, carrier, subject, context);
        if (outcome.status === 'success' || outcome.status === 'partial' || outcome.status === 'delayed') break;
      }
    }
  }

  _attempt(def, carrier, subject, ctx) {
    const refusal = this._eligible(def, carrier, subject, ctx);
    if (refusal) {
      const status = refusal === REFUSALS.SUPPRESSED ? 'suppressed' : 'ineligible';
      // Refusals are re-evaluated every tick: always counted, logged only when
      // the reason for this (instance, modifier) pair changes.
      const key = subject.id + '|' + def.id;
      if (this._lastRefusal.get(key) === refusal) { this._count(refusal); this.stats.outcomes[status] = (this.stats.outcomes[status] ?? 0) + 1; return { status, reason: refusal }; }
      this._lastRefusal.set(key, refusal);
      return this._outcome(subject, def, { status, reason: refusal });
    }
    if (this._events >= this.limits.maxMutationEventsPerTick) return this._outcome(subject, def, { status: 'ineligible', reason: REFUSALS.EVENT_BUDGET });
    this._events++;
    const book = subject.mutations;
    book.applied[def.id] = (book.applied[def.id] ?? 0) + 1;
    book.cooldowns[def.id] = this.tick + def.cooldownTicks;
    if (def.delayTicks) {
      this._pay(subject, def);
      this.pending.push({ defId: def.id, carrierId: carrier.id, subjectId: subject.id, scheduledTick: this.tick, dueTick: this.tick + def.delayTicks,
        ctx: { relation: ctx.relation ?? null, otherId: ctx.other?.id ?? null, impact: ctx.impact ?? null, reaction: ctx.reaction ?? null } });
      this.pending.sort((a, b) => a.dueTick - b.dueTick || compare(a.subjectId, b.subjectId) || compare(a.defId, b.defId));
      this._present('charge', subject, { mutationId: def.id, ticks: def.delayTicks, motif: def.visual.motif });
      return this._outcome(subject, def, { status: 'delayed', detail: `charging ${def.delayTicks} ticks` });
    }
    return this._execute(def, carrier, subject, ctx, true);
  }

  _eligible(def, carrier, subject, ctx) {
    if (!['active', 'expiring'].includes(subject.state)) return REFUSALS.LIFECYCLE;
    if (this._claimed.has(subject.id) || (ctx.other && this._claimed.has(ctx.other.id) && STRUCTURAL.has(def.family))) return REFUSALS.DUPLICATE;
    if (this.territory && this._territorial(subject).mutationEligibility===false) return REFUSALS.SUPPRESSED;
    if (subject.control.suppressedUntil >= this.tick || carrier.control.suppressedUntil >= this.tick) return REFUSALS.SUPPRESSED;
    const genome = this.genomeOf(subject.genomeUid);
    const deliveries = def.subject === 'other' ? (def.subjectDeliveries ?? def.deliveries) : def.deliveries;
    if (!deliveries.includes(subject.phenotype.delivery)) return REFUSALS.UNSUPPORTED_DELIVERY;
    for (const c of def.channels) if (!genome.channels[c]) return REFUSALS.UNSUPPORTED_CHANNEL;
    const book = subject.mutations;
    if ((book.applied[def.id] ?? 0) >= def.maxApplications) return REFUSALS.MAX_APPLICATIONS;
    if ((book.cooldowns[def.id] ?? -1) > this.tick) return REFUSALS.COOLDOWN;
    if (book.count >= this.limits.maxMutationsPerInstance) return REFUSALS.MAX_MUTATIONS;
    if (def.family === 'ascension' && this.ledger.root(subject.lineage.rootId)?.ascended) return REFUSALS.MAX_APPLICATIONS;
    const cond = conditionRefusal(def.when, carrier, ctx, def.subject === 'other' ? subject : ctx.other);
    if (cond) return cond;
    if (subject.phenotype.energetic.energy < Math.round(def.cost.energy * MICRO)) return REFUSALS.RESOURCES;
    if (subject.phenotype.energetic.stability < this._stabilityCost(subject,def)) return REFUSALS.STABILITY;
    if (def.subject === 'other') {
      // Hostile transformations meet a deterministic threshold: a subject whose
      // mutation resistance reaches the modifier's power is untouched. Allied
      // blessings are never resisted.
      const power = def.params.power ?? 700;
      if (ctx.relation !== 'ally' && subject.phenotype.energetic.resistance >= power) return REFUSALS.RESISTED;
    }
    if (def.when.chance !== undefined && this._rand(carrier) > def.when.chance) return REFUSALS.CHANCE;
    return null;
  }

  _stabilityCost(subject,def) {
    return Math.round(def.cost.stability * MILLI / (this._territorial(subject)?.mutationStability??1));
  }

  _pay(subject, def) {
    const e = subject.phenotype.energetic;
    const energy = Math.min(e.energy, Math.round(def.cost.energy * MICRO));
    e.energy -= energy;
    e.stability = Math.max(0, e.stability - this._stabilityCost(subject,def));
    this.ledger.creditConsumption(subject.id, energy);
    return energy;
  }

  _execute(def, carrier, subject, ctx, pay) {
    const family = FAMILY_DEFINITIONS[def.family];
    const paid = pay ? this._pay(subject, def) : 0;
    const result = family.apply(this._api(def), subject, def.params, ctx);
    if (result.status !== 'success' && result.status !== 'partial') {
      // Refund a cost paid for a transformation that could not happen.
      subject.phenotype.energetic.energy += paid;
      subject.mutations.applied[def.id] = Math.max(0, (subject.mutations.applied[def.id] ?? 1) - 1);
      return this._outcome(subject, def, result.status === 'none' ? { status: 'none', detail: result.detail } : { status: 'ineligible', reason: result.reason, detail: result.detail });
    }
    subject.mutations.count++;
    this._transfer(subject);
    this._lastRefusal.delete(subject.id + '|' + def.id);
    this._mutatedThisTick.add(subject.id);
    if (STRUCTURAL.has(def.family) || result.children?.length) { this._claimed.add(subject.id); if (ctx.other) this._claimed.add(ctx.other.id); }
    if (def.family === 'ascension') { const root = this.ledger.root(subject.lineage.rootId); if (root) root.ascended = true; }
    if (def.aftermath) subject.phenotype.effect.trail = { ...def.aftermath, every: def.aftermath.every ?? 4 };
    subject.history = subject.history ?? [];
    subject.mutations.history.push({ tick: this.tick, mutationId: def.id, family: def.family, status: result.status, persistence: result.persistence, detail: result.detail, carrierId: carrier.id });
    if (subject.mutations.history.length > 24) subject.mutations.history.shift();
    this.stats.mutations++;
    this.stats.peakDepth = Math.max(this.stats.peakDepth, ...[subject, ...(result.children ?? []).map(id => this.instances.get(id))].filter(Boolean).map(i => i.lineage.generation));
    if (def.emitsReaction) this._emitReaction(subject, ctx);
    this._present('mutate', subject, { mutationId: def.id, family: def.family, motif: def.visual.motif, children: result.children ?? [], persistence: result.persistence });
    return this._outcome(subject, def, result);
  }

  _delayed() {
    const due = this.pending.filter(p => p.dueTick <= this.tick);
    if (!due.length) return;
    this.pending = this.pending.filter(p => p.dueTick > this.tick);
    for (const p of due) {
      const def = this.graph.lookup(p.defId);
      const subject = this.instances.get(p.subjectId), carrier = this.instances.get(p.carrierId) ?? subject;
      if (!isLive(subject) || !def) { this._count('interrupted'); continue; }
      // Interrupted evolution: suppression at any point during the charge fizzles it.
      if (subject.control.suppressedUntil >= p.scheduledTick || this._territorial(subject)?.mutationEligibility===false) {
        subject.phenotype.energetic.energy += Math.floor(Math.round(def.cost.energy * MICRO) / 2);
        this._outcome(subject, def, { status: 'interrupted', reason: REFUSALS.SUPPRESSED, detail: 'charge interrupted; half the cost refunded' });
        this._present('fizzle', subject, { mutationId: def.id });
        continue;
      }
      const other = p.ctx.otherId ? this.instances.get(p.ctx.otherId) : null;
      this._execute(def, carrier, subject, { tick: this.tick, trigger: def.when.trigger, world: subject.world ?? null, self: carrier, other, relation: p.ctx.relation, impact: p.ctx.impact, reaction: p.ctx.reaction, mutationId: def.id }, false);
    }
  }

  _aftermath() {
    for (const inst of this._sorted()) {
      const trail = inst.phenotype.effect.trail;
      if (!isLive(inst) || !trail || inst.phenotype.temporal.ageTicks % trail.every !== 0) continue;
      this._deposit(inst, { channel: trail.channel, delta: trail.delta });
    }
  }

  _terminations() {
    for (const inst of this._sorted()) {
      if (!isLive(inst)) continue;
      const ph = inst.phenotype;
      let reason = null;
      if (ph.energetic.energy <= 0) reason = 'depleted';
      else if (ph.energetic.stability <= 0) reason = 'overload';
      else if (inst.impactPending && !this._mutatedThisTick.has(inst.id) && ['projectile', 'pulse'].includes(ph.delivery) && ph.kinetic.curve !== 'orbit') reason = inst.impactPending === 'target' ? 'impact' : 'range-end';
      else if (ph.temporal.ageTicks >= ph.temporal.lifeTicks) reason = 'expired';
      inst.impactPending = null;
      if (reason) this._terminate(inst, reason);
    }
    // Terminated instances live one tick for presentation, then are removed.
    for (const inst of this._sorted()) if (!isLive(inst) && inst.endedTick < this.tick) this.instances.delete(inst.id);
    if (this._lastRefusal.size > 512) for (const k of [...this._lastRefusal.keys()]) if (!this.instances.has(k.split('|')[0])) this._lastRefusal.delete(k);
    this.ledger.prune(new Set([...this.instances.keys()]));
    for (const [k, until] of this.hitWindows) if (until <= this.tick) this.hitWindows.delete(k);
    for (const [k, until] of this.seenReactions) if (until <= this.tick) this.seenReactions.delete(k);
    if (this.causal.size > 512) for (const k of [...this.causal.keys()].sort().slice(0, this.causal.size - 512)) this.causal.delete(k);
  }

  /* ------------------------------------------------------------------ */
  /* services exposed to families                                        */
  /* ------------------------------------------------------------------ */

  _api(def) {
    const engine = this;
    return {
      tick: this.tick,
      headroom: inst => engine._headroom(inst),
      /**
       * Energy a node descending from all of `parents` may hold once the parents
       * end: a multi-root node counts in full against every root it belongs to,
       * so the tightest root decides.
       */
      mergedCeiling: parents => {
        const ids = new Set(parents.map(p => p.id));
        let ceiling = Infinity;
        for (const rootId of new Set(parents.flatMap(p => p.lineage.roots))) {
          const rec = engine.ledger.root(rootId);
          if (!rec) continue;
          let others = 0;
          for (const i of engine.instances.values()) if (isLive(i) && !ids.has(i.id) && i.lineage.roots.includes(rootId)) others += i.phenotype.energetic.energy;
          ceiling = Math.min(ceiling, rec.energyCap - others);
        }
        return Math.max(0, ceiling === Infinity ? 0 : ceiling);
      },
      creditAbsorb: (inst, amount) => engine.ledger.creditAbsorption(inst.id, amount),
      creditConsumption: (inst, amount) => engine.ledger.creditConsumption(inst.id, amount),
      terminate: (inst, reason) => engine._terminate(inst, reason),
      deposit: (inst, adj) => engine._deposit(inst, adj),
      suppress: (inst, ticks) => engine.suppress(inst.id, ticks),
      morph: (inst, kind, detail) => { inst.presentation.morph = { kind, tick: engine.tick, detail: structuredClone(detail ?? {}), mutationId: def.id, motif: def.visual.motif }; },
      scheduleRevert: (inst, ticks, state) => { (inst.mutations.reverts ??= []).push({ dueTick: engine.tick + ticks, state: structuredClone(state), mutationId: def.id }); },
      spawnChild: (parents, configure, meta) => engine._spawnChild(parents, configure, meta, def),
      incompatible: (a, b) => resolvePair(dominantElement(a.phenotype.elemental.composition), dominantElement(b.phenotype.elemental.composition)).tier === TIER.INCOMPATIBLE,
      acquire: (inst, radius) => engine._acquire(inst, radius),
      conductiveDirections: (inst, count) => engine._conductive(inst, count),
      transferOwnership: (inst, ownerId, teamId, causeId) => {
        engine.ledger.recordOwnership(inst.id, inst.control.ownerId, ownerId, engine.tick, causeId);
        inst.control.ownerId = ownerId;
        inst.control.teamId = teamId;
      }
    };
  }

  _headroom(inst) {
    return this.ledger.energyHeadroom(inst.id, rootId => {
      let total = 0;
      for (const i of this.instances.values()) if (isLive(i) && i.lineage.roots.includes(rootId)) total += i.phenotype.energetic.energy;
      return total;
    });
  }

  _spawnChild(parents, configure, meta, def) {
    const generation = Math.max(...parents.map(p => p.lineage.generation)) + 1;
    const refusal = this.ledger.admit(parents.map(p => p.id), generation);
    if (refusal) { this._count(refusal); return refusal; }
    if (this._liveCount() >= this.limits.maxInstances) { this._count(REFUSALS.MAX_DESCENDANTS); return REFUSALS.MAX_DESCENDANTS; }
    const primary = parents[0];
    const n = (primary.childCount = (primary.childCount ?? 0) + 1);
    const id = parents.length > 1 ? 'f:' + hashOf([parents.map(p => p.id).sort(), this.tick]) : `${primary.id}.${n}`;
    if (this.instances.has(id)) return REFUSALS.DUPLICATE;
    const child = structuredClone(primary);
    child.id = id;
    child.bornTick = this.tick;
    child.state = 'active';
    child.mutations = { count: 0, applied: {}, cooldowns: {}, history: [], pending: [] };
    child.accounting = { damageDealt: 0, healDealt: 0, hits: 0, kills: 0 };
    child.rng = nextRandom(primary.rng ^ n)[1];
    child.history = [];
    child.childCount = 0;
    child.rangeEnded = primary.rangeEnded;
    child.impactPending = null;
    child.origin = [...primary.position];
    // Children never refresh the cast's cooldown or carry its scheduled reverts.
    delete child.mutations.reverts;
    configure(child);
    child.modifiers = [...new Set(parents.flatMap(p => p.modifiers))].filter(mid => this.graph.lookup(mid)?.inherit !== false && mid !== def.id).sort();
    this.ledger.addChild(child, parents.map(p => p.id), this.tick);
    this.instances.set(id, child);
    this._present('spawn', child, { parents: parents.map(p => p.id), morph: meta?.morph ?? 'child', index: meta?.index ?? 0 });
    return child;
  }

  _acquire(inst, radius) {
    let best = null, bestD = Infinity;
    for (const t of (this.ports.combat.targets() ?? []).slice().sort((a, b) => compare(a.id, b.id))) {
      if (!t.alive || t.teamId === inst.control.teamId || t.invulnerable) continue;
      const d = Math.hypot(t.position[0] - inst.position[0], t.position[2] - inst.position[2]);
      if (d > radius || d >= bestD) continue;
      if (!this.ports.lineOfSight(inst.position, t.position)) continue;
      best = t; bestD = d;
    }
    return best;
  }

  _conductive(inst, count) {
    const cs = this.ports.world.cellSize || 1;
    const options = [];
    for (let i = 0; i < 8; i++) {
      const dir = rotate(inst.phenotype.kinetic.dir, (i - 3.5) * (Math.PI / 4) * 0.5);
      const sample = this.ports.world.sample(inst.position[0] + dir[0] * cs * 1.5, inst.position[2] + dir[1] * cs * 1.5);
      const c = sample?.parameters?.conductivity ?? 0;
      if (c >= 0.3) options.push({ dir, c, i });
    }
    options.sort((a, b) => b.c - a.c || a.i - b.i);
    return options.slice(0, count).sort((a, b) => a.i - b.i).map(o => o.dir);
  }

  _deposit(inst, { channel, delta, element }) {
    channel = GENESIS_CHANNEL[channel] ?? channel;
    if (!GENESIS_CHANNELS.has(channel) || !Number.isFinite(delta)) { this._count(REFUSALS.UNSUPPORTED_CHANNEL); return null; }
    if (this._depositsThisTick >= this.limits.depositsPerTick) { this._count(REFUSALS.EVENT_BUDGET); return null; }
    this._depositsThisTick++;
    this.stats.deposits++;
    const dep = {
      eventId: `metamorphosis/deposit/${this.tick}/${inst.id}/${this._depositsThisTick}`, element: element ?? dominantElement(inst.phenotype.elemental.composition),
      position: [...inst.position], radius: Math.max(0.6, Math.min(3, inst.phenotype.spatial.radius)), intensity: 0.6,
      ownerId: inst.control.ownerId, castId: inst.castId, abilityUid: inst.abilityUid, kind: 'reaction-product',
      adjustment: { channel, delta: Math.max(-1, Math.min(1, delta)) }, tags: ['metamorphosis', 'world-state']
    };
    this.outbox.deposits.push(dep);
    return this.ports.world.deposit(dep);
  }

  _emitReaction(inst, ctx) {
    const depth = (ctx.reaction?.causalDepth ?? 0) + 1;
    if (depth >= this.limits.maxCausalDepth + 1) { this._count(REFUSALS.CAUSAL_DEPTH); return; }
    if (this._reactionsThisTick >= this.limits.reactionsPerTick) { this._count(REFUSALS.EVENT_BUDGET); return; }
    // The resident is what lies in the cell; on bare ground, the reaction that fed it.
    const resident = inst.world?.element ?? ctx.reaction?.element ?? null;
    const incoming = dominantElement(inst.phenotype.elemental.composition);
    if (!resident || !incoming) return;
    this._reactionsThisTick++;
    const eventId = `metamorphosis/${this.tick}/${inst.id}/r${this._reactionsThisTick}`;
    const input = { eventId, sourceId: inst.control.ownerId, castId: inst.castId, regionId: 'cell/' + (inst.world.regionId ?? inst.cell), targetId: 'cell/' + (inst.world.regionId ?? inst.cell),
      position: [...inst.position], elements: [{ element: resident }, { element: incoming, intensity: 1 }],
      context: { targetKind: 'projectile', parameters: { ...(inst.world.parameters ?? {}) } }, scope: 'environmental',
      attribution: { ownerId: inst.control.ownerId, teamId: inst.control.teamId, abilityUid: inst.abilityUid, castId: inst.castId, originEventId: eventId, mechanic: 'standard', type: 'metamorphosis', targetIds: [] } };
    this.causal.set(eventId, depth);
    this.stats.reactionsSubmitted++;
    this.outbox.reactions.push(input);
    this.ports.reactions.submit(input);
  }

  _terminate(inst, reason) {
    if (!isLive(inst)) return;
    inst.state = 'terminated';
    inst.endedTick = this.tick;
    inst.termination = reason;
    this.ledger.terminate(inst.id, reason, this.tick);
    for (const p of this.pending.filter(q => q.subjectId === inst.id)) {
      this._outcome(inst, this.graph.lookup(p.defId), { status: 'interrupted', reason: REFUSALS.LIFECYCLE, detail: `charge lost: instance ${reason}` });
    }
    this.pending = this.pending.filter(p => p.subjectId !== inst.id);
    this.stats.terminated[reason] = (this.stats.terminated[reason] ?? 0) + 1;
    this._present('terminate', inst, { reason });
  }

  _target(id) {
    return (this.ports.combat.targets() ?? []).find(t => t.id === id) ?? null;
  }

  _rand(inst) {
    const [v, next] = nextRandom(inst.rng);
    inst.rng = next;
    return v;
  }

  _outcome(subject, def, outcome) {
    this.stats.outcomes[outcome.status] = (this.stats.outcomes[outcome.status] ?? 0) + 1;
    if (outcome.reason) this._count(outcome.reason);
    if (def && subject?.id) this._log(subject, def.id, outcome);
    return outcome;
  }

  _log(subject, mutationId, outcome) {
    this.log.push({ tick: this.tick, instanceId: subject.id, mutationId, status: outcome.status, reason: outcome.reason ?? null, detail: outcome.detail ?? '', persistence: outcome.persistence ?? null });
    if (this.log.length > 256) this.log.shift();
  }

  _count(reason) {
    this.stats.refusals[reason] = (this.stats.refusals[reason] ?? 0) + 1;
  }

  _refuse(subject, reason, detail) {
    this._count(reason);
    this.log.push({ tick: this.tick, instanceId: subject?.id ?? null, mutationId: null, status: 'ineligible', reason, detail, persistence: null });
    if (this.log.length > 256) this.log.shift();
    return null;
  }

  _present(kind, inst, detail) {
    this.outbox.presentation.push({ kind, tick: this.tick, id: inst.id, detail });
    if (this.outbox.presentation.length > 512) this.outbox.presentation.shift();
  }

  _sorted() {
    return [...this.instances.values()].sort((a, b) => compare(a.id, b.id));
  }

  _liveCount() {
    let n = 0;
    for (const i of this.instances.values()) if (isLive(i)) n++;
    return n;
  }

  /* ------------------------------------------------------------------ */
  /* inspection, snapshot, hashing                                       */
  /* ------------------------------------------------------------------ */

  // Bounded presentation query. Only the current step owns this cache.
  *correctedFlights() {
    if (!this._territoryShots) return;
    let count=0;
    for (const id of this._territoryShots.keys()) {
      const shot=this.instances.get(id);
      if (!shot || !isLive(shot) || shot.phenotype.delivery!=='projectile' || !this.isAuthoritative(shot)) continue;
      yield shot;
      if (++count===8) break;
    }
  }

  live() {
    return this._sorted().filter(isLive);
  }

  lineageOf(instanceId) {
    const inst = this.instances.get(instanceId);
    const rootId = inst?.lineage.rootId ?? instanceId;
    return this.ledger.graph(rootId);
  }

  snapshot() {
    return structuredClone({
      version: SNAPSHOT_VERSION, seed: this.seed, limits: this.limits, tick: this.tick, sequence: this.sequence, accumulator: this.accumulator,
      instances: this._sorted(), ledger: this.ledger.snapshot(), loadouts: [...this.loadouts].sort(), contacts: [...this.contacts].sort(),
      hitWindows: [...this.hitWindows].sort(), pending: this.pending, inbox: this.inbox, external: this.external, seenReactions: [...this.seenReactions].sort(), causal: [...this.causal].sort(), cancelled: [...this.cancelled].sort(),
      casterResistance: [...(this.casterResistance ?? [])].sort(), lastRefusal: [...this._lastRefusal].sort(), stats: this.stats
    });
  }

  restore(snap) {
    if (snap?.version !== SNAPSHOT_VERSION || snap.seed !== this.seed || hashOf(snap.limits) !== hashOf(this.limits)) throw new Error('Incompatible metamorphosis snapshot');
    const s = structuredClone(snap);
    this.tick = s.tick; this.sequence = s.sequence; this.accumulator = s.accumulator;
    this.instances = new Map(s.instances.map(i => [i.id, i]));
    this.ledger = new LineageLedger(this.limits);
    this.ledger.restore(s.ledger);
    this.loadouts = new Map(s.loadouts);
    this.contacts = new Set(s.contacts);
    this.hitWindows = new Map(s.hitWindows);
    this.pending = s.pending; this.inbox = s.inbox; this.external = s.external ?? [];
    this._lastRefusal = new Map(s.lastRefusal ?? []);
    this.seenReactions = new Map(s.seenReactions ?? []);
    this.casterResistance = new Map(s.casterResistance ?? []);
    this.causal = new Map(s.causal);
    this.cancelled = new Set(s.cancelled);
    this.stats = s.stats;
    this.outbox = { hits: [], deposits: [], reactions: [], presentation: [] };
    return this;
  }

  /** Authoritative state only: presentation bindings and counters are excluded. */
  stateHash() {
    const snap = this.snapshot();
    delete snap.accumulator;
    delete snap.stats;
    delete snap.lastRefusal;
    for (const i of snap.instances) delete i.presentation;
    return hashOf(snap);
  }
}
