import { prepareFinale, commitFinaleContact, breakConvergenceRelay, isDeployedConstruct } from './ConvergenceFinale.js';
import { royalFinish } from './SovereignActions.js';
import { applyAdaptiveModule, advanceHeartbeats, finalReward } from './CounterFinale.js';
import { crossedWeave } from './WeaveTransit.js';
import { prepareFinalWeaveHit, finishFinalWeaveHit } from './WeaveFinal.js';
import { stepConvergence } from './ConvergenceWave.js';
import { updateWeaveNetworks, interceptWeavePaths } from './WeaveNetwork.js';
import { onSovereignBlock, onSovereignContact, stepSovereignForm } from './SovereignPassives.js';
import { alliedWindow, attachCounterMark, counterDamage, eligibleThreat, reflectedContact, resolveCounterMarks, rewardCounter } from './CounterWave.js';
import { domainHeight, crossedDuskGate, domainSuppressesAnchor, platformAt } from './WorldDomains.js';
import { expandedWorldshapes, expansionTerrainPulse, chamberEcho } from './WorldshapeExpansion.js';
import { FLOOD_SURFACE_HEIGHT, submergedDistance, worldshapeRidgeLayout } from './worldshapeVariants.js';
import { convergenceStrikeShapes } from './ConvergenceVariants.js';
import { shapeContains, shapesOverlap } from '../CombatStateManager.js';
import { MECHANIC_PRESETS as P, MECHANIC_VARIANTS, MECHANIC_BUDGET } from './presets.js';
import { resolvePair, TIER } from '../reactions.js';
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const disc = (p, r) => ({ kind: 'disc', x: p[0], z: p[2], r });
const segment = (a, b, r = 0) => ({ kind: 'capsule', ax: a[0], az: a[2], bx: b[0], bz: b[2], r });
const sorted = (map) => [...map.values()].sort((a, b) => a.id.localeCompare(b.id));
const snap = (n) => Math.round(n * 1000) / 1000;
// Tuple encoding prevents owners or targets containing ':' from colliding.
const weaveCooldownKey = (owner, target) => JSON.stringify([owner, target]);
const stanceCast = (a, id, position) => ({ id, family: a.family, uid: a.uid, ownerId: a.ownerId, direction: [...a.direction], position: [...position] });

/** Three anchors per owner; live topology is rebuilt every tick, never cached. */
export class WeavingManager {
  constructor(s) {
    this.s = s;
    this.anchors = s.m.anchors;
    this.links = [];
    this.hitCooldowns = new Map();
    this.floodCooldowns = new Map();
    this.floodCasts = new Map();
    /**
     * Sandbox rule (off by default, so encounters keep strict weaving): when
     * this returns true for an owner, that owner's own anchors give way to a
     * new one — another weave's anchors when the weave changes, one it would
     * stand on, the oldest when the limit is reached — so a weave cast is
     * never refused because of the caster's own earlier anchors.
     */
    this.yieldsOwn = () => false;
  }
  /** Own anchors that give way for `c` (empty when none may). */
  _yielding(c) {
    const out = new Set();
    if (!this.yieldsOwn(c.ownerId)) return out;
    const s = this.s, p = s.preset(c), uid = c.uid ?? P.weave.uid;
    const own = sorted(this.anchors).filter((a) => a.ownerId === c.ownerId).sort((a, b) => a.expiresTick - b.expiresTick);
    // Another weave's anchors, and one this new anchor would stand on, step aside.
    for (const a of own) if ((a.uid ?? P.weave.uid) !== uid || dist(a.position, c.position) < 1.5) out.add(a.id);
    const spare = own.filter((a) => !out.has(a.id));
    while (spare.length && (spare.length >= p.maxAnchors || this.anchors.size - out.size >= s.b.maxAnchors)) out.add(spare.shift().id);
    return out;
  }
  draftSpeed(x, z, team) {
    for (const link of this.links) {
      const preset = MECHANIC_VARIANTS[link.uid];
      if (preset?.behavior !== 'draft') continue;
      if (team !== undefined && this.s.m.entities.get(link.ownerId)?.teamId !== team) continue;
      if (shapeContains(link.shape, x, z)) return preset.draftSpeed;
    }
    return 1;
  }
  placement(c) {
    const s = this.s, p = s.preset(c);
    const yielding = this._yielding(c);
    const own = [...this.anchors.values()].filter((a) => a.ownerId === c.ownerId && !yielding.has(a.id));
    const links = [];
    let reason = null;
    if (Math.hypot(c.position[0], c.position[2]) > s.b.arenaRadius) reason = 'outside cast range';
    else if (own.length >= p.maxAnchors || this.anchors.size - yielding.size >= s.b.maxAnchors) reason = 'anchor limit';
    else if (own.some((a) => (a.uid ?? P.weave.uid) !== (c.uid ?? P.weave.uid))) reason = 'remove existing anchors before changing weave';
    else if (own.some((a) => dist(a.position, c.position) < 1.5)) reason = 'anchors too close';
    else if (own.length) {
      const withinReach = own.filter((a) => dist(a.position, c.position) <= p.maxLink);
      for (const a of withinReach)
        if (!s.worldshape.blocked(a.position, c.position)) links.push(a);
      if (!withinReach.length) reason = `link exceeds ${p.maxLink} m`;
      else if (!links.length) reason = 'link blocked by terrain';
    }
    return { links, reason };
  }
  activate(c) {
    const { reason } = this.placement(c);
    if (reason) return reason;
    for (const id of this._yielding(c)) {
      const old = this.anchors.get(id);
      if (old) this.breakAnchor(old, { shatter: false, cue: 'anchor-expire' });
    }
    const s = this.s, p = s.preset(c);
    const a = { ...c, id: c.id, health: p.anchorHealth, expiresTick: s.m.tick + s.t(p.life) };
    this.anchors.set(a.id, a);
    s.cue('anchor', a);
    return null;
  }
  beforeEvent(e) {
    if (e.type === 'hit' && e.tags.includes('projectile') && !e.tags.includes('uncounterable')) {
      const m = this.s.m;
      const origin = e.sourcePosition ?? m.entities.get(e.ownerId)?.position;
      if (origin) {
        const redirected = [];
        for (const id of e.targetIds) {
          const target = m.entities.get(id);
          const path = target && crossedWeave(this.links, origin, target.position);
          if (!path) { redirected.push(id); continue; }
          const radius = e.shape?.r ?? .9;
          const contact = sorted(m.entities).filter(body => body.alive && body.teamId !== e.teamId &&
            dist(path.endpoint,body.position)<=radius && !this.s.worldshape.blocked(path.kink,body.position))
            .sort((a,b)=>dist(path.endpoint,a.position)-dist(path.endpoint,b.position))[0];
          if (contact) redirected.push(contact.id);
          e.weaveRoutes ??= [];
          e.weaveRoutes.push({...path, target:id, recipient:contact?.id ?? null});
          this.s.cue('weave-burst',{id:e.eventId+':bend:'+id,family:'weave',uid:path.uid,
            ownerId:path.ownerId,position:path.kink,projectilePath:[origin,path.kink,path.endpoint]});
        }
        e.targetIds = [...new Set(redirected)];
      }
    }
    interceptWeavePaths(this.s, this.links, e);
    for (const link of this.links)
      for (const reservation of link.reservations)
        if (reservation.eventId === e.eventId) reservation.processed = true;
    if (!['hit', 'terrain-impact'].includes(e.type)) return;
    // Genesis relays a cast's terrain imprint as a neutral surface event.
    // Preserve the originating team for structure damage only, otherwise a
    // network's own pulses can destroy its anchors as the triangle closes.
    const sourceTeam = e.type === 'terrain-impact' && e.teamId === 'neutral' &&
      e.tags.includes('world-state') && e.tags.includes('biome-surface')
      ? this.s.m.entities.get(e.ownerId)?.teamId ?? e.teamId
      : e.teamId;
    for (const a of sorted(this.anchors)) {
      const owner = this.s.m.entities.get(a.ownerId);
      if (sourceTeam === owner?.teamId) continue;
      if ((e.shape && shapeContains(e.shape, a.position[0], a.position[2])) || e.targetIds.includes(a.id)) {
        this.s.m.commitStructureDamage(a, Math.min(2, Math.max(0, e.intensity)), {
          abilityUid: a.uid, element: e.element, ownerId: e.ownerId, castId: e.castId
        });
        if (a.health <= 0) this.breakAnchor(a);
      }
    }
  }
  *tectonicFields() {
    if (this.links.length < 3 || !this.links.some(link => link.uid === 'mechanics/weave/tectonic-triangulation')) return;
    const byOwner = new Map();
    for (const link of this.links) {
      if (link.uid !== 'mechanics/weave/tectonic-triangulation') continue;
      const group = byOwner.get(link.ownerId) ?? [];
      group.push(link);
      byOwner.set(link.ownerId, group);
    }
    for (const [ownerId, links] of byOwner) {
      if (links.length !== 3) continue;
      const nodes = [...new Set(links.flatMap(link => link.anchorIds))].map(id => this.anchors.get(id));
      if (nodes.length !== 3 || nodes.some(node => !node)) continue;
      const profile = this.s.preset(nodes[0]);
      const tick = this.s.m.tick;
      const formed = Math.max(...nodes.map(node => node.expiresTick)) - this.s.t(profile.life);
      const end = Math.min(...nodes.map(node => node.expiresTick));
      const lift = P.worldshape.height * Math.max(0,Math.min(1,(tick-formed)/this.s.t(profile.anticipation),(end-tick)/this.s.t(profile.recovery)));
      yield {id:'tectonic:'+nodes.map(node=>node.id).join('/'),ownerId,vertices:nodes.map(node=>node.position),lift};
    }
  }
  afterHit(event) {
    if (event.type !== 'hit') return;
    const s = this.s;
    if (event.abilityUid === 'mechanics/weave/cryostasis-mesh') {
      for (const id of event.targetIds) {
        const body = s.m.entities.get(id);
        const cold = body?.statuses.find(status => status.tag === 'chilled');
        if (!body?.alive || !cold) continue;
        // Other frost hits can refresh the same chilled ledger entry. Only a
        // second committed crossing from this network upgrades its exposure.
        const repeat = cold.meshOwner === event.ownerId && cold.meshExpires > s.m.tick;
        cold.meshOwner = event.ownerId;
        cold.meshExpires = s.m.tick + s.t(s.m.budget.exposure);
        if (!repeat) continue;
        const remaining = cold.meshExpires - s.m.tick;
        s.m._addStatus(body, 'frozen', event, remaining).meshExpires = cold.meshExpires;
        s.m._addStatus(body, 'brittle', event, remaining);
      }
    } else if (event.abilityUid === 'mechanics/weave/hydrostatic-labyrinth' && event.castId?.includes(':flood:')) {
      const lane=this.links.find(l=>l.ownerId===event.ownerId && l.uid===event.abilityUid);
      if (!lane) return;
      const {ax,az,bx,bz,r}=lane.shape, length=Math.hypot(bx-ax,bz-az);
      if (!length) return;
      for (const id of event.targetIds) {
        const body=s.m.entities.get(id);
        if (!body?.alive) continue;
        const from=body.position, to=[from[0]+r*(bx-ax)/length,from[1],from[2]+r*(bz-az)/length];
        if (s.worldshape.movementBlocked(from,to,.4)) continue;
        s.m.setPosition(id,...to);
        s.m.effects.push({kind:'weave-step',targetId:id,position:to});
      }
    } else if (event.abilityUid === 'mechanics/weave/neural-thunder-grid' && event.castId?.endsWith(':chain')) {
      const interrupted = s.pending.filter(cast => event.targetIds.includes(cast.ownerId));
      if (!interrupted.length) return;
      s.pending = s.pending.filter(cast => !interrupted.includes(cast));
      for (const cast of interrupted) s.result(cast, 'Interrupted by Neural Thunder Grid');
    }
  }
  breakAnchor(a, { shatter = true, cue = 'anchor-break' } = {}) {
    this.anchors.delete(a.id);
    // Links are rebuilt at tick start; invalidate affected ones now, not
    // on the next tick. Pending events from those links must not land
    // after the hostile strike that destroyed an endpoint.
    const broken = this.links.filter((link) => link.anchorIds.includes(a.id));
    this.links = this.links.filter((link) => !link.anchorIds.includes(a.id));
    for (const link of broken)
      for (const r of link.reservations)
        if (!r.processed)
          for (const target of r.targets) {
            const key = weaveCooldownKey(a.ownerId, target);
            if (this.hitCooldowns.get(key) === r.until) this.hitCooldowns.delete(key);
          }
    const casts = new Set(broken.flatMap((link) => link.castIds));
    const floodCast = this.floodCasts.get(a.ownerId);
    if (floodCast) {
      casts.add(floodCast);
      this.floodCasts.delete(a.ownerId);
      this.floodCooldowns.delete(a.ownerId);
    }
    if (casts.size) {
      this.s.m.cancelEvents((event) => event.ownerId === a.ownerId && casts.has(event.castId));
      this.s.m.cues = this.s.m.cues.filter((cue) => !(cue.kind === 'mechanic' && cue.ownerId === a.ownerId && casts.has(cue.id)));
    }
    this.s.cue(cue, a);
    const p = this.s.preset(a);
    if (shatter && p.behavior === 'shatter' && this.s.alive(a.ownerId)) {
      const c = { ...a, id: `${a.id}:shatter:${this.s.m.tick}` };
      this.s.area(c, disc(a.position, p.shatterRadius), p.shatterDamage);
      this.s.cue('weave-burst', { ...c, weaveEffect: 'shatter', radius: p.shatterRadius });
    }
  }
  update() {
    const s = this.s;
    for (const a of sorted(this.anchors))
      if (a.expiresTick <= s.m.tick || !s.alive(a.ownerId)) {
        this.anchors.delete(a.id);
        s.cue('anchor-expire', a);
      }
    this.links = [];
    this.floodCasts.clear();
    for (const [owner, until] of this.floodCooldowns) if (until <= s.m.tick) this.floodCooldowns.delete(owner);
    for (const [id, until] of this.hitCooldowns) if (until <= s.m.tick) this.hitCooldowns.delete(id);
    const all = sorted(this.anchors).filter(anchor => !domainSuppressesAnchor(s, anchor));
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i],
          b = all[j];
        const profile = s.preset(a);
        if (
          a.ownerId !== b.ownerId ||
          a.uid !== b.uid ||
          dist(a.position, b.position) > profile.maxLink ||
          s.worldshape.blocked(a.position, b.position)
        )
          continue;
        const shape = segment(a.position, b.position, profile.width);
        const c = { ...a, id: `${a.id}:${b.id}:${s.m.tick}` };
        const link = { id: `${a.id}:${b.id}`, ownerId: a.ownerId, uid: a.uid, shape,
          anchorIds: [a.id, b.id], castIds: [c.id, `${c.id}:chain`, `${c.id}:quake`], reservations: [] };
        this.links.push(link);
        if (profile.wave) continue;
        const eligible = (id) => !this.hitCooldowns.has(weaveCooldownKey(a.ownerId, id));
        const ids = s.targets(c, shape, true, { eligible });
        if (ids.length && s.emit(c, { type: 'hit', targetIds: ids, shape, damage: profile.damage })) {
          const until = s.m.tick + s.t(profile.pulse);
          for (const id of ids) this.hitCooldowns.set(weaveCooldownKey(a.ownerId, id), until);
          link.reservations.push({ eventId: `${c.id}:hit`, targets: ids, until, processed: false });
          if (profile.behavior === 'chain') {
            const origin = s.m.entities.get(ids[0]).position;
            const near = s.targets({ ...c, position: origin }, disc(origin, profile.chainRadius), false, { eligible })
              .slice(0, profile.chainTargets);
            if (near.length) {
              const chain = { ...c, id: `${c.id}:chain`, position: [...origin] };
              if (s.emit(chain, { type: 'hit', targetIds: near, shape: disc(origin, profile.chainRadius), damage: profile.chainDamage })) {
                const until = s.m.tick + s.t(profile.pulse);
                for (const id of near) this.hitCooldowns.set(weaveCooldownKey(a.ownerId, id), until);
                link.reservations.push({ eventId: `${chain.id}:hit`, targets: near, until, processed: false });
                s.cue('weave-burst', { ...chain, weaveEffect: 'chain', arcTargets: near.map((id) => [...s.m.entities.get(id).position]) });
              }
            }
          }
          if (profile.behavior === 'draft') s.cue('weave-burst', { ...c, position: [...s.m.entities.get(ids[0]).position], weaveEffect: 'draft', radius: profile.width, laneDirection: [shape.bx - shape.ax, shape.bz - shape.az] });
          if (profile.behavior === 'quake') {
            const origin = s.m.entities.get(ids[0]).position;
            const c2 = { ...c, id: `${c.id}:quake`, position: [...origin] };
            const others = s.targets(c2, disc(origin, profile.quakeRadius), false, { eligible });
            if (others.length && s.emit(c2, { type: 'hit', targetIds: others, shape: disc(origin, profile.quakeRadius), damage: profile.quakeDamage })) {
              for (const id of others) this.hitCooldowns.set(weaveCooldownKey(a.ownerId, id), until);
              link.reservations.push({ eventId: `${c2.id}:hit`, targets: others, until, processed: false });
            }
            s.cue('weave-burst', { ...c2, weaveEffect: 'quake', radius: profile.quakeRadius });
          }
        }
        if (s.m.tick % s.t(profile.pulse) === 0)
          s.emit(c, { type: 'terrain-impact', shape, durationTicks: s.t(profile.pulse) });
      }
    updateWeaveNetworks(s, all, this.links);
    // A complete, unobstructed triangle periodically floods its interior.
    const owners = new Set(all.filter((a) => s.preset(a).behavior === 'flood').map((a) => a.ownerId));
    for (const owner of owners) {
      const a = all.filter((x) => x.ownerId === owner && s.preset(x).behavior === 'flood');
      if (a.length !== 3 || this.links.filter((x) => x.ownerId === owner).length !== 3 || (this.floodCooldowns.get(owner) ?? 0) > s.m.tick) continue;
      const cross = (p, q, r) => (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]);
      if (Math.abs(cross(a[0].position, a[1].position, a[2].position)) < 0.1) continue;
      const center = [a.reduce((n, x) => n + x.position[0], 0) / 3, 0, a.reduce((n, x) => n + x.position[2], 0) / 3];
      const p = s.preset(a[0]), team = s.m.entities.get(owner)?.teamId;
      const ids = sorted(s.m.entities).filter((e) => {
        if (!e.alive || e.teamId === team || s.worldshape.blocked(center, e.position)) return false;
        const signs = a.map((v, i) => cross(v.position, a[(i + 1) % 3].position, e.position));
        return signs.every((x) => x >= 0) || signs.every((x) => x <= 0);
      }).slice(0, s.b.maxTargets).map((e) => e.id);
      if (ids.length) {
        const c = { ...a[0], id: `${a[0].id}:flood:${s.m.tick}`, position: center };
        if (s.emit(c, { type: 'hit', targetIds: ids, damage: p.floodDamage })) {
          this.floodCasts.set(owner, c.id);
          this.floodCooldowns.set(owner, s.m.tick + s.t(p.floodPulse));
          s.cue('weave-burst', { ...c, weaveEffect: 'flood', triangle: a.map((anchor) => [...anchor.position]) });
        }
      }
    }
  }
}

export class StanceManager {
  constructor(s) {
    this.s = s;
    this.active = s.m.activeStances;
  }
  activate(c) {
    if (this.active.has(c.ownerId)) return 'stance already active';
    this.active.set(c.ownerId, {
      ...c,
      bank: 0,
      attacks: 0,
      hits: 0, nextRetaliation: 0, quakeBank: 0,
      pendingBursts: 0, pendingArcs: [], pendingRetorts: [], pendingQuakes: 0, burstSequence: 0, quakeSequence: 0,
      expiresTick: this.s.m.tick + this.s.t(this.s.preset(c).life)
    });
    this.s.cue('stance', c);
    return null;
  }
  airStepHeight(ownerId) {
    const active = this.active.get(ownerId);
    if (!active?.airStepUntil) return 0;
    const remaining = Math.max(0, active.airStepUntil - this.s.m.tick);
    return remaining ? 0.88 * Math.sin(Math.PI * remaining / this.s.t(0.75)) : 0;
  }
  /** Shared with the pending-cast budget: no actor can grow retry storage unboundedly. */
  deferredCount() {
    let count = 0;
    for (const a of this.active.values())
      count += a.pendingBursts + a.pendingArcs.length + a.pendingRetorts.length + (a.crystalAmmo?.length ?? 0) + a.pendingQuakes;
    return count;
  }
  reserve(a, kind, c, targetId) {
    if (this.s.pending.length + this.deferredCount() >= this.s.b.maxPending) {
      this.s.cue('refused', { ...c, reason: 'stance proc budget' });
      return false;
    }
    if (kind === 'burst') a.pendingBursts++;
    else if (kind === 'quake') a.pendingQuakes++;
    else if (kind === 'arc') a.pendingArcs.push({ c, targetId });
    else if (kind === 'retort') a.pendingRetorts.push({ c, targetId });
    return true;
  }
  finish(ownerId, expectedUid) {
    this.lastFinishFailure = null;
    const a = this.active.get(ownerId);
    if (!a) { this.lastFinishFailure = 'no active stance'; return false; }
    if (expectedUid && expectedUid !== this.s.preset(a).uid) {
      this.lastFinishFailure = 'different stance active';
      return false;
    }
    const s = this.s,
      e = s.m.entities.get(ownerId);
    const p = s.preset(a), c = stanceCast(a, `${a.id}:finish`, e.position);
    const release = royalFinish(s, a, e);
    const shape = disc(c.position, release.radius), ids = s.targets(c, shape);
    // Captured projectiles retain their original target, and re-check range,
    // allegiance, life and cover when the wearer releases the stance.
    for (const shard of a.crystalAmmo ?? []) {
      const foe = s.m.entities.get(shard.targetId);
      if (!foe?.alive || foe.teamId === e.teamId || dist(e.position, foe.position) > 8 ||
          s.worldshape.blocked(e.position, foe.position)) continue;
      release.extra.push({cast: stanceCast(a, shard.id, e.position),
        event:{type:'hit',targetIds:[foe.id],damage:.35,tags:['crystalline-ammunition']}});
    }
    // Reserve both events before committing: a finisher must never lose its
    // damage or terrain while still consuming the active form.
    if (!s.canEmit(1 + Number(ids.length > 0) + release.extra.length)) {
      this.lastFinishFailure = 'event budget';
      return false;
    }
    for (const {cast, event} of release.extra) s.emit(cast, event);
    if (ids.length) s.emit(c, { type: 'hit', targetIds: ids, shape, element:release.element, damage: p.damage + a.bank + release.bonus });
    s.emit(c, {
      type: 'terrain-impact',
      shape,
      intensity: 1 + a.bank
    });
    this.active.delete(ownerId);
    s.cue('finisher', { ...c, visualRadius: release.radius, bankFraction: a.bank / p.bankCap, runes:a.runes, replayCount:release.extra.filter(item=>item.event.tags?.includes('bounded-replay')).length });
    return true;
  }
  modify(e) {
    const s = this.s,
      a = this.active.get(e.ownerId);
    if (a && e.type === 'cast-start' && e.mechanic === 'standard') {
      a.attacks++;
      // Every third existing cast adds a local force wave, rather than mutating its geometry.
      const p = s.preset(a);
      const interval = p.passive === 'tide' ? 2 : 3;
      if ((p.passive === 'ember' || p.passive === 'tide' || !p.passive) && a.attacks % interval === 0) {
        const c = stanceCast(a, `${a.id}:burst-reserve:${a.attacks}`, s.m.entities.get(a.ownerId).position);
        if (this.reserve(a, 'burst', c)) this.flush(a, 1);
      }
    }
    if (e.type === 'hit') {
      if (e.abilityUid === 'mechanics/stance/skybreaker-form' && e.mechanic === 'stance')
        e.hitForce = e.tags.includes('cyclone-juggle') ? { impulse:2.4,lift:8,spin:1.2 } : { impulse:7,lift:6,spin:2.5 };
      if (a && e.mechanic === 'standard') {
        e.intensity = Math.min(s.m.budget.maxIntensity, e.intensity * 1.25);
        onSovereignContact(s, a, e);
      }
      if (a && e.mechanic === 'standard' && s.preset(a).passive === 'chain' && e.targetIds.length &&
          (e.tags.includes('sandbox-kill') || e.tags.includes('sandbox-freeze'))) {
        a.hits++;
        if (a.hits % 2 === 0) {
          const first = s.m.entities.get(e.targetIds[0]);
          let other;
          let closest = Infinity;
          // Identifier order breaks equal-distance ties deterministically.
          if (first) for (const target of sorted(s.m.entities)) {
            if (!target.alive || target.teamId === e.teamId || e.targetIds.includes(target.id)) continue;
            const distance = dist(target.position, first.position);
            if (distance > 4 || distance >= closest || s.worldshape.blocked(first.position, target.position)) continue;
            closest = distance;
            other = target;
          }
          if (other) {
            const c = stanceCast(a, `${a.id}:arc:${e.eventId}`, first.position);
            if (this.reserve(a, 'arc', c, other.id)) this.flush(a, 1);
          }
        }
      }
      for (const id of e.targetIds) {
        const guard = this.active.get(id);
        if (guard && e.teamId !== s.m.entities.get(id)?.teamId && e.damage > 0) {
          const p = s.preset(guard);
          const incoming = e.damageByTarget?.[id] ?? e.damage;
          if (incoming <= 0) continue;
          const amount = incoming * p.reduction;
          guard.bank = Math.min(p.bankCap, guard.bank + amount);
          e.damageByTarget = { ...e.damageByTarget, [id]: incoming - amount };
          s.cue('block', stanceCast(guard, guard.id, s.m.entities.get(id).position));
          const source = s.m.entities.get(e.ownerId), target = s.m.entities.get(id);
          onSovereignBlock(s, guard, amount, target, e);
          if (p.passive === 'retaliate' && source?.alive && s.m.tick >= guard.nextRetaliation &&
              dist(source.position, target.position) <= 8 && !s.worldshape.blocked(target.position, source.position)) {
            const c = stanceCast(guard, `${guard.id}:retort:${e.eventId}`, target.position);
            if (e.tags?.includes('projectile')) {
              if (this.s.pending.length + this.deferredCount() < this.s.b.maxPending) {
                (guard.crystalAmmo ??= []).push({ id:c.id, targetId:source.id });
                guard.nextRetaliation = s.m.tick + s.t(1);
                s.cue('reversal', {...c, action:'capture-projectile', from:[...source.position]});
              }
            } else if (this.reserve(guard, 'retort', c, source.id)) {
              guard.nextRetaliation = s.m.tick + s.t(1);
              this.flush(guard, 1);
            }
          }
          if (p.passive === 'quakes') {
            guard.quakeBank += amount;
            let reserved = false;
            while (guard.quakeBank >= 0.4) {
              guard.quakeBank -= 0.4;
              const c = stanceCast(guard, `${guard.id}:quake-reserve:${e.eventId}`, target.position);
              reserved = this.reserve(guard, 'quake', c) || reserved;
            }
            if (reserved) this.flush(guard, 1);
          }
        }
      }
    }
  }
  /** Retry deferred procs in tick order; an exhausted budget never consumes them. */
  flush(a, limit) {
    const s = this.s, p = s.preset(a), owner = s.m.entities.get(a.ownerId);
    if (!owner?.alive) return;
    let attempted = 0;
    while (attempted++ < limit) {
      if (a.pendingBursts > 0) {
        const c = stanceCast(a, `${a.id}:combo:${a.burstSequence}`, owner.position);
        const shape = disc(c.position, p.passive === 'tide' ? 4 : 3);
        const ember = p.passive === 'ember';
        if (ember && !s.canEmit(1 + Number(s.targets(c, shape).length > 0))) break;
        if (!s.area(c, shape, ember ? 0.7 : 0.5)) break;
        if (ember) s.emit(c, {type:'terrain-impact',shape,tags:['ember-footprint']});
        a.pendingBursts--; a.burstSequence++; s.cue('finisher', { ...c, visualRadius: p.passive === 'tide' ? 4 : 3 });
      } else if (a.pendingArcs.length) {
        const { c, targetId } = a.pendingArcs[0], target = s.m.entities.get(targetId);
        if (!target?.alive || target.teamId === owner.teamId || dist(c.position, target.position) > 4 ||
            s.worldshape.blocked(c.position, target.position)) { a.pendingArcs.shift(); continue; }
        if (!s.emit(c, { type: 'hit', targetIds: [targetId], damage: 0.45, tags: ['stance-arc'] })) break;
        a.pendingArcs.shift(); s.cue('reversal', { ...c, from: [...target.position] });
      } else if (a.pendingRetorts.length) {
        const { c, targetId } = a.pendingRetorts[0], target = s.m.entities.get(targetId);
        if (!target?.alive || target.teamId === owner.teamId || dist(owner.position, target.position) > 8 ||
            s.worldshape.blocked(owner.position, target.position)) { a.pendingRetorts.shift(); continue; }
        c.position = [...owner.position];
        if (!s.emit(c, { type: 'hit', targetIds: [targetId], damage: 0.35, tags: ['stance-retort'] })) break;
        a.pendingRetorts.shift(); s.cue('reversal', { ...c, from: [...target.position] });
      } else if (p.passive === 'quakes' && a.pendingQuakes > 0) {
        const c = stanceCast(a, `${a.id}:quake:${a.quakeSequence}`, owner.position);
        const shape = disc(c.position,3.5);
        if (!s.canEmit(1 + Number(s.targets(c,shape).length > 0))) break;
        if (!s.area(c, shape, 0.5)) break;
        s.emit(c, {type:'terrain-impact',shape,tags:['titan-uplift']});
        a.pendingQuakes--; a.quakeSequence++; s.cue('finisher', { ...c, visualRadius: 3.5 });
      } else break;
    }
  }
  update() {
    const s = this.s;
    for (const r of s.m.regions.values()) {
      if (!r.emberOccupants || r.expiresTick <= s.m.tick || !s.alive(r.ownerId)) continue;
      const position = [r.shape.x, 0, r.shape.z];
      const c = {family:'stance',uid:r.sourceUid,ownerId:r.ownerId,id:r.id+':detonate',
        position,direction:[0,0,1]};
      const inside = s.targets(c, r.shape);
      const entrants = inside.filter(id => !r.emberOccupants.has(id));
      if (entrants.length) {
        if (!s.emit(c, {type:'hit',targetIds:entrants,damage:.7,shape:r.shape,tags:['ember-detonation']})) continue;
        s.m.regions.delete(r.id);
        s.cue('finisher', {...c,visualRadius:r.shape.r});
      } else r.emberOccupants = new Set(inside);
    }
    for (const [id, a] of this.active) {
      const state = s.actor(id);
      state.energy = Math.max(0, state.energy - s.preset(a).drain / s.m.budget.tickRate);
      if (!s.alive(id) || a.expiresTick <= s.m.tick || state.energy <= 0) this.active.delete(id);
      else {
        stepSovereignForm(s, a, s.m.entities.get(id));
        this.flush(a, s.b.commandsPerTick);
      }
    }
  }
}

export class CounterManager {
  constructor(s) {
    this.s = s;
    this.windows = s.m.counterWindows;
    this.adaptations = new Map();
    this.heartbeats = new Map();
    this.ridges = new Map();
    this.frostGrips = new Map();
  }
  activate(c) {
    const s = this.s,
      p = s.preset(c);
    this.windows.set(c.ownerId, {
      ...c,
      perfectUntil: s.m.tick + s.t(p.perfect),
      expiresTick: s.m.tick + s.t(p.perfect + p.partial)
    });
    s.cue('counter', c);
    return null;
  }
  intercept(e) {
    if (e.type !== 'hit' || e.tags.includes('uncounterable') || e.tags.includes('counter-return')) return;
    const grip=this.frostGrips.get(e.ownerId);
    if(grip && e.tags.includes('melee')){
      // A second limb contact cannot pass through before the riposte fractures
      // the restraint. Projectiles already in flight and other actors survive.
      e.targetIds=[];
      grip.prevented++;
      return;
    }
    const s = this.s;
    e.targetIds = e.targetIds.filter((id) => {
      const target = s.m.entities.get(id),
        w = this.windows.get(id) ?? alliedWindow(s, this.windows, target),
        source = s.m.entities.get(e.ownerId);
      if (
        !w ||
        !source?.alive || !target?.alive ||
        source.teamId === target?.teamId ||
        dist(source.position, target.position) > s.preset(w).range ||
        !eligibleThreat(s.preset(w), target, source, e)
      )
        return true;
      this.windows.delete(w.ownerId);
      const p = s.preset(w);
      if (s.m.tick >= w.perfectUntil) {
        e.damageByTarget = {
          ...e.damageByTarget,
          [id]: (e.damageByTarget?.[id] ?? e.damage ?? 0) * p.reduction
        };
        e.intensityByTarget = { ...e.intensityByTarget, [id]: e.intensity * p.reduction };
        s.cue('partial', { ...w, position: [...target.position] });
        return true;
      }
      const c = { ...w, id: `${w.id}:return`, position: [...source.position] };
      const reflected = p.uid === 'mechanics/counter/facet-reprisal' && e.tags.includes('projectile');
      const recipient = reflected ? reflectedContact(s,target,source,e,p.range) : source;
      const backdraft = p.uid === 'mechanics/counter/backdraft-reprisal';
      const burst = [...source.position];
      if (backdraft) {
        // Blow the fire disc past the attacker along the guard-to-contact axis.
        // Its near rim meets the source, which already receives the primary hit.
        const dx=burst[0]-target.position[0], dz=burst[2]-target.position[2];
        const length=Math.hypot(dx,dz);
        if(length>.001){burst[0]+=dx/length*p.footprint;burst[2]+=dz/length*p.footprint;}
      }
      const splashShape = backdraft ? disc(burst,p.footprint) : p.splash ? disc(c.position, p.splash) : null;
      const nearby = splashShape ? s.targets(c, splashShape).filter(other => other !== source.id) : [];
      const damage = counterDamage(p, target, e);
      const required = 1 + Number(!!nearby.length) + Number(!!p.footprint);
      if (!s.canEmit(required)) {
        s.cue('refused', { ...w, reason: 'event budget' });
        return true;
      }
      let outcome = finalReward(p, target, source, e, s, w.direction);
      if(p.uid==='mechanics/counter/shatterpoint-reversal' && e.tags.includes('melee')){
        outcome={rule:'shatterpoint',recipient:source.id,ownerId:target.id,castId:c.id,prevented:0,fractured:false,expires:s.m.tick+s.t(p.perfect)};
        this.frostGrips.set(source.id,outcome);
      }
      if(p.uid==='mechanics/counter/faultline-retort' && e.tags.includes('heavy')){
        // The ridge erupts beyond contact. Do not spawn a collider around a body.
        const dx=source.position[0]-target.position[0],dz=source.position[2]-target.position[2];
        const length=Math.hypot(dx,dz)||1, radius=P.worldshape.ridgeRadius;
        const at=[source.position[0]+dx/length*p.splash,0,source.position[2]+dz/length*p.splash];
        if(Math.hypot(at[0],at[2])+radius<s.b.arenaRadius &&
          ![...s.m.entities.values()].some(body=>body.alive && dist(at,body.position)<=radius+.4)){
          this.ridges.set(c.id,{id:c.id,uid:p.uid,ownerId:target.id,position:at,
            shape:disc(at,radius),direction:[dx/length,0,dz/length],expires:s.m.tick+s.t(p.recovery)});
        }
      }
      if (outcome) c.position = [...source.position];
      if (reflected && recipient) c.position = [...recipient.position];
      if (recipient && !s.emit(c, { type: 'hit', targetIds: [recipient.id], tags: reflected ? ['counter-return','projectile','reflected'] : ['counter-return'], sourcePosition: target.position,
        element: p.counterEffect === 'arcane' ? e.element : p.element, damage })) {
        s.cue('refused', { ...w, reason: 'event budget' });
        return true;
      }
      if (nearby.length) s.emit({ ...c, id: `${c.id}:splash` }, { type: 'hit', targetIds: nearby, shape: splashShape, tags: ['counter-return'], damage: backdraft ? damage : p.splashDamage });
      if (p.footprint) s.emit({ ...c, id: `${c.id}:footprint` }, { type: 'terrain-impact', shape: disc(backdraft ? burst : c.position, p.footprint), durationTicks: s.t(2) });
      rewardCounter(p, target, source, s);
      if (p.shield) {
        const before = target.shields;
        target.shields = Math.max(before, Math.min(1, before + p.shield));
        if (p.uid === 'mechanics/counter/facet-reprisal') {
          c.facetReturn = { defenderId: target.id, recipientId: recipient?.id ?? null,
            shieldBefore: before, restored: target.shields - before };
        }
      }
      s.cue('reversal', { ...c, from: [...target.position], ...(outcome ? { counterOutcome: outcome } : {}) });
      return false;
    });
    resolveCounterMarks(s, e);
    applyAdaptiveModule(s, e);
  }
  update() {
    advanceHeartbeats(this.s);
    for(const [id,grip] of this.frostGrips) if(grip.expires<=this.s.m.tick || !this.s.alive(id))this.frostGrips.delete(id);
    for(const [id,ridge] of this.ridges) if(ridge.expires<=this.s.m.tick || !this.s.alive(ridge.ownerId))this.ridges.delete(id);
    for (const [id, sample] of this.adaptations)
      if (sample.until <= this.s.m.tick || !this.s.alive(id)) this.adaptations.delete(id);
    for (const [id, w] of this.windows)
      if (!this.s.alive(id) || w.expiresTick <= this.s.m.tick) {
        this.windows.delete(id);
        if (this.s.alive(id)) {
          this.s.cue('whiff', { ...w, position: [...this.s.m.entities.get(id).position] });
          const actor = this.s.actor(id);
          actor.recoveryUntil = Math.max(actor.recoveryUntil, this.s.m.tick + this.s.t(this.s.preset(w).recovery));
        }
      }
  }
}

/** Combat-local ridges + walkable ramp patch. Queries are shared by movement, LOS and AI. */
export class WorldshapeManager {
  constructor(s) {
    this.s = s;
    this.regions = new Map();
    /**
     * Sandbox rule (off by default, so encounters keep strict terrain): when
     * this returns true for an owner, that owner's own standing terrain gives
     * way to its next shape — the oldest when the budget is full, any that
     * overlaps the new footprint — so a terrain cast always rises.
     */
    this.yieldsOwn = () => false;
  }
  /** Own regions that would have to give way for `c` to rise (empty when none may). */
  _yielding(c) {
    if (!this.yieldsOwn(c.ownerId)) return new Set();
    const s = this.s, p = s.preset(c), own = [...this.regions.values()].filter((r) => r.ownerId === c.ownerId);
    const out = new Set(own.filter((r) => dist(r.position, c.position) < p.radius + s.preset(r).radius).map((r) => r.id));
    const spare = own.filter((r) => !out.has(r.id)).sort((a, b) => a.formedTick - b.formedTick);
    while (spare.length && this.regions.size - out.size >= s.b.maxWorldshapes) out.add(spare.shift().id);
    return out;
  }
  /** Retire one region now, exactly as its natural expiry does. */
  retire(id) {
    const r = this.regions.get(id);
    if (!r) return false;
    this.regions.delete(id);
    this.s.m.regions.delete(`rg:${r.id}:terrain-impact`);
    this.s.cue('terrain-expire', r);
    return true;
  }
  placement(c) {
    const s = this.s, p = s.preset(c);
    const yielding = this._yielding(c);
    if (this.regions.size - yielding.size >= s.b.maxWorldshapes) return { reason: 'terrain budget' };
    if (Math.hypot(c.position[0], c.position[2]) + p.radius > s.b.arenaRadius)
      return { reason: 'terrain outside arena' };
    for (const region of this.regions.values()) {
      if (yielding.has(region.id)) continue;
      if (dist(region.position, c.position) < p.radius + s.preset(region).radius)
        return { reason: 'terrain overlap' };
    }
    const [dx, , dz] = c.direction;
    const ridges = worldshapeRidgeLayout(p).map(([right, forward, radius]) =>
      disc([c.position[0] + dz * right + dx * forward, 0, c.position[2] - dx * right + dz * forward], radius));
    for (const e of s.m.entities.values()) {
      if (e.alive && ridges.some(r => Math.hypot(r.x - e.position[0], r.z - e.position[2]) <= r.r + 0.55))
        return { reason: 'terrain would trap an actor' };
    }
    return { ridges };
  }
  activate(c) {
    const s = this.s, p = s.preset(c);
    const { reason, ridges } = this.placement(c);
    if (reason) return reason;
    for (const id of this._yielding(c)) this.retire(id);
    const r = { ...c, ridges, formedTick: s.m.tick, expiresTick: s.m.tick + s.t(p.life), nextPulse: s.m.tick + s.t(p.pulse ?? p.life) };
    if (!s.emit(c, { type: 'terrain-impact', shape: disc(c.position, p.radius), durationTicks: s.t(p.life) })) return 'event budget';
    this.regions.set(r.id, r);
    s.cue('worldshape', r);
    return null;
  }
  *solidRidges() {
    for (const field of this.regions.values()) yield* field.ridges;
    for (const ridge of this.s.counter.ridges.values()) yield ridge.shape;
  }
  blocked(a, b, radius = 0, { allowEgress = false } = {}) {
    for(const r of this.solidRidges()) {
      // A ground effect originating within solid terrain may radiate outward;
      // other ridges along the path still block it. Movement and ordinary
      // projectile queries retain the default, strict collision policy.
      if (allowEgress && shapeContains(r, a[0], a[2])) continue;
      if(shapesOverlap(r, segment(a, b, radius)))return true;
    }
    return false;
  }
  /** An embedded body may leave a collider, but cannot move further into it. */
  movementBlocked(a, b, radius = 0) {
    for(const r of this.solidRidges()) {
      if (!shapesOverlap(r, segment(a, b, radius))) continue;
      const ax = a[0] - r.x, az = a[2] - r.z;
      const bx = b[0] - r.x, bz = b[2] - r.z;
      const startSq = ax * ax + az * az, endSq = bx * bx + bz * bz;
      const inside = startSq <= (r.r + radius) ** 2 + 1e-9;
      const movingOut = ax * (b[0] - a[0]) + az * (b[2] - a[2]) >= 0 && endSq > startSq;
      if(!(inside && movingOut))return true;
    }
    return false;
  }
  // Resolve a drill projectile against the fracture it actually crosses.
  // Refraction changes its endpoint, so both the visible flight and the impact miss.
  refractProjectile(from, to) {
    const dx = to[0] - from[0], dz = to[2] - from[2], length = Math.hypot(dx, dz);
    if (!length) return to;
    for (const r of this.regions.values()) {
      const spec = this.s.preset(r);
      if (spec.element !== 'cosmic') continue;
      const inside = submergedDistance(from, to[0], to[2], r.position, spec.radius);
      if (inside <= 0) continue;
      const bend = Math.min(2.3, inside * .65);
      return [to[0] + dz / length * bend, to[1], to[2] - dx / length * bend];
    }
    return to;
  }
  /** Teleports may cross cover, but may not finish embedded in it. */
  resolveAbilityMovement(from, to, radius = 0.4) {
    const occupied = (p) => sorted(this.regions).some((w) => w.ridges.some((r) =>
      Math.hypot(p[0] - r.x, p[2] - r.z) < r.r + radius));
    if (!occupied(to)) {
      if (occupied(from) && this.movementBlocked(from, to, radius)) return [...from];
      return [...to];
    }
    return occupied(from) && !this.movementBlocked(from, to, radius) ? [...to] : [...from];
  }
  move(from, to, radius = 0.4, previousTick = this.s.m.tick - 1) {
    // Swept segments prevent high-speed dashes tunnelling through cover.
    const out = [...to];
    if (this.movementBlocked(from, to, radius)) {
      const x = [to[0], to[1], from[2]],
        z = [from[0], to[1], to[2]];
      if (!this.movementBlocked(from, x, radius)) out.splice(0, 3, ...x);
      else if (!this.movementBlocked(from, z, radius)) out.splice(0, 3, ...z);
      else out.splice(0, 3, ...from);
    }
    // Only the submerged part of the swept path contributes to drift,
    // including dashes that enter and leave the water during one step.
    const endpointX = out[0], endpointZ = out[2];
    for (const r of this.regions.values()) {
      const p = this.s.preset(r);
      if (p.style === 'the-endless-dusk') {
        const destination = crossedDuskGate(r, from, out);
        if (destination && !this.movementBlocked(destination,destination,radius)) {
          out.splice(0,3,...destination);
          this.s.cue('terrain-pulse',{...r,domainBeat:'traverse',domainTargets:[],domainFocus:[[...from],destination]});
        }
      }
      if (p.style === 'kinetic-landscape') {
        const rate = this.s.m.budget.tickRate, age = (this.s.m.tick-r.formedTick)/rate;
        const previousAge = Math.max(0,(previousTick-r.formedTick)/rate);
        if (previousAge < age && domainHeight(r,p,from,previousAge)>0) {
          const travel = platformAt(age)-platformAt(previousAge);
          const carried = [out[0]+r.direction[0]*travel,out[1],out[2]+r.direction[2]*travel];
          if (!this.movementBlocked(out,carried,radius)) out.splice(0,3,...carried);
        }
      }
      // Heated air rises in the center and draws a moving body toward the
      // fissure. Integrate only the distance walked through the live plume.
      if (p.style === 'scorched') {
        const plumeRadius = p.radius * 0.6;
        const travel = submergedDistance(from, endpointX, endpointZ, r.position, plumeRadius);
        const dx = r.position[0] - out[0], dz = r.position[2] - out[2];
        const distance = Math.hypot(dx, dz);
        if (travel > 0 && distance > 0.001 && distance < plumeRadius) {
          const draft = Math.min(distance, travel * 0.35 * (1 - distance / plumeRadius));
          const pulled = [out[0] + dx * draft / distance, out[1], out[2] + dz * draft / distance];
          if (!this.movementBlocked(out, pulled, radius)) out.splice(0, 3, ...pulled);
        }
      }
      if (!p.current) continue;
      const drift = submergedDistance(from, endpointX, endpointZ, r.position, p.radius) * p.current;
      if (!drift) continue;
      const pushed = [out[0] + r.direction[0] * drift, out[1], out[2] + r.direction[2] * drift];
      if (!this.movementBlocked(out, pushed, radius)) out.splice(0, 3, ...pushed);
    }
    out[1] = this.heightAt(out);
    return out;
  }
  /** Fraction of a joint's diameter under a live Floodplain's waterline. */
  buoyancyAt(x, y, z, radius) {
    if (y - radius >= FLOOD_SURFACE_HEIGHT) return 0;
    for (const region of this.regions.values()) {
      const spec = this.s.preset(region);
      if (spec.style !== 'floodplain') continue;
      if ((x - region.position[0]) ** 2 + (z - region.position[2]) ** 2 > spec.radius ** 2) continue;
      return Math.min(1, (FLOOD_SURFACE_HEIGHT - y + radius) / (2 * radius));
    }
    return 0;
  }
  /** Ice changes steering and braking only while the mover is on its shelf. */
  tractionAt(position) {
    for (const region of this.regions.values()) {
      const spec = this.s.preset(region);
      if (spec.style === 'glacier' && dist(position, region.position) < spec.radius) return 0.5;
    }
    return 1;
  }
  heightAt(p) {
    let h = 0;
    for (const field of this.s.weave.tectonicFields()) {
      const [a,b,c] = field.vertices;
      const det = (b[2]-c[2])*(a[0]-c[0]) + (c[0]-b[0])*(a[2]-c[2]);
      if (Math.abs(det)<.001) continue;
      const u = ((b[2]-c[2])*(p[0]-c[0])+(c[0]-b[0])*(p[2]-c[2]))/det;
      const v = ((c[2]-a[2])*(p[0]-c[0])+(a[0]-c[0])*(p[2]-c[2]))/det;
      h = Math.max(h, 3*Math.min(u,v,1-u-v)*field.lift);
    }
    for (const field of this.s.m.regions.values()) {
      if (field.tag !== 'titan-uplift' || field.expiresTick <= this.s.m.tick) continue;
      const distance = Math.hypot(p[0]-field.shape.x,p[2]-field.shape.z);
      h = Math.max(h, P.worldshape.height * Math.max(0,1-distance/field.shape.r));
    }
    for(const ridge of this.s.counter.ridges.values())
      h=Math.max(h,P.worldshape.height*Math.max(0,1-dist(p,ridge.position)/ridge.shape.r));
    for (const r of this.regions.values()) {
      const spec = this.s.preset(r);
      if (spec.domain) h = Math.max(h, domainHeight(r, spec, p, (this.s.m.tick-r.formedTick)/this.s.m.budget.tickRate));
      h = Math.max(h, spec.height * Math.max(0, 1 - dist(p, r.position) / spec.radius));
    }
    return h;
  }
  update() {
    for (const [id, r] of this.regions)
      if (r.expiresTick <= this.s.m.tick || !this.s.alive(r.ownerId)) {
        this.retire(id);
      } else {
        const p = this.s.preset(r);
        if (p.pulse && this.s.m.tick >= r.nextPulse) {
          const c = { ...r, id: `${r.id}:pulse:${this.s.m.tick}` };
          // Keep the pulse due if the event budget is exhausted. A visual
          // impact must not advertise damage that could not be queued.
          // A field pulse rises from the local ground under each actor.
          // Its ridges screen line attacks, including shots fired across it.
          const accepted = expandedWorldshapes.has(p.style)
            ? expansionTerrainPulse(this.s, r, p, c)
            : this.s.area(c, disc(r.position, p.radius), p.damage, { groundPulse: true });
          if (accepted) {
            this.s.cue('terrain-pulse', c);
            r.nextPulse = this.s.m.tick + this.s.t(p.pulse);
          }
        }
      }
  }
}

export class ConvergenceManager {
  constructor(s) {
    this.s = s;
    this.responses = new Map();
  }
  update() {
    for (const [id, cast] of this.responses)
      if (!stepConvergence(this.s,cast,this.s.m.tick)) this.responses.delete(id);
  }
  ingredients(p, position, tick = this.s.m.tick) {
    const manager = this.s.m;
    const shape = disc(position, p.radius);
    // Reservations live on accepted impact events. Interrupting one returns
    // its ingredients immediately, without a second lifecycle to clean up.
    const claimed = new Set(manager.queue.flatMap(event => event.consumeRegions));
    return sorted(manager.regions)
      .filter(r => r.expiresTick > tick && !claimed.has(r.id) && r.element !== p.element &&
        !(p.element === 'void' && isDeployedConstruct(r)) &&
        shapesOverlap(shape, r.shape) && resolvePair(r.element, p.element).tier <= TIER.RULE)
      .slice(0, p.maxIngredients);
  }
  activate(c) {
    const s = this.s, p = s.preset(c), shape = disc(c.position, p.radius);
    const ingredients = this.ingredients(p, c.position);
    if (!ingredients.length) return 'needs a compatible active region';
    const seen = new Set();
    const strikes = convergenceStrikeShapes(p, c).map((strike) => {
      const targetIds = s.targets(c, strike, false, { allowEgress: true }).filter((id) => {
        if (seen.has(id) || seen.size >= s.b.maxTargets) return false;
        seen.add(id); return true;
      });
      return { shape: strike, targetIds };
    }).filter((strike) => strike.targetIds.length);
    const needed = 1 + strikes.length;
    if (s.used + needed > s.b.eventsPerTick || s.m.queue.length + needed > s.m.budget.maxQueue)
      return 'event budget';
    // Resolve through UCSM itself: reactions keep their normal caps/diminishing/ownership.
    // Consume only the selected spatial ingredients after this event has resolved.
    if (
      !s.emit(c, {
        type: 'terrain-impact',
        shape,
        intensity: Math.min(s.m.budget.maxIntensity, 1 + ingredients.length * 0.25),
        consumeRegions: ingredients.map((r) => r.id)
      })
    )
      return 'event budget';
    strikes.forEach((strike, i) => s.emit({ ...c, id: `${c.id}:strike:${i}` }, { type: 'hit', castId: c.id, targetIds: strike.targetIds, damage: p.damage, shape: strike.shape }));
    if (p.localShapes && p.element !== 'light') this.responses.set(c.ownerId,{
      command:c, preset:p, ingredient:ingredients[0].element, started:s.m.tick, next:0,
      ...prepareFinale(s,c,ingredients,seen), shapes:convergenceStrikeShapes(p,c)
    });
    s.cue('convergence', {
      ...c,
      ingredients: ingredients.map((r) => ({ id: r.id, element: r.element, ownerId: r.ownerId }))
    });
    return null;
  }
}

/** Fixed-tick orchestration. No renderer, wall clock, randomness, or hidden timers. */
export class MechanicSystems {
  constructor(manager, budget = {}) {
    this.m = manager;
    this.b = { ...MECHANIC_BUDGET, ...budget };
    this.commands = [];
    this.pending = [];
    this.actors = new Map();
    this.sequence = 0;
    this.used = 0;
    this.results = [];
    this.seen = new Set();
    this.seenOrder = [];
    this.weave = new WeavingManager(this);
    this.stance = new StanceManager(this);
    this.counter = new CounterManager(this);
    this.worldshape = new WorldshapeManager(this);
    this.convergence = new ConvergenceManager(this);
    manager.mechanics = this;
  }
  t(seconds) {
    return this.m.ticksFor(seconds);
  }
  alive(id) {
    return !!this.m.entities.get(id)?.alive;
  }
  actor(id) {
    if (!this.actors.has(id)) this.actors.set(id, { energy: this.b.energy, cooldowns: {}, recoveryUntil: 0 });
    return this.actors.get(id);
  }
  preset(c) { return MECHANIC_VARIANTS[c.uid] ?? P[c.family]; }
  command({ family, uid, ownerId = 'caster', position, direction = [0, 0, 1], action = 'cast', commandId }) {
    if (!Object.hasOwn(P, family)) return { ok: false, reason: 'unimplemented mechanic' };
    if (uid && uid !== P[family].uid && MECHANIC_VARIANTS[uid]?.family !== family)
      return { ok: false, reason: 'unknown mechanic variant' };
    if (!this.alive(ownerId)) return { ok: false, reason: 'unknown or dead owner' };
    if (!this.actors.has(ownerId) && this.actors.size >= this.b.maxActors)
      return { ok: false, reason: 'actor budget' };
    position = position ?? this.m.entities.get(ownerId).position;
    if (
      !Array.isArray(position) ||
      position.length !== 3 ||
      !position.every(Number.isFinite) ||
      !Array.isArray(direction) ||
      direction.length !== 3 ||
      !direction.every(Number.isFinite)
    )
      return { ok: false, reason: 'invalid position/direction' };
    if (!['cast', 'finish', 'cancel'].includes(action)) return { ok: false, reason: 'unknown action' };
    if (this.commands.length >= this.b.maxCommands) return { ok: false, reason: 'command budget' };
    const id = commandId ?? `mc:${this.m.tick}:${this.sequence++}`;
    if (this.seen.has(id)) return { ok: false, reason: 'duplicate command' };
    // Reserve the actor slot when accepting input, including other commands in this tick.
    this.actor(ownerId);
    this.seen.add(id);
    this.seenOrder.push(id);
    if (this.seenOrder.length > 4096) this.seen.delete(this.seenOrder.shift());
    if (Math.hypot(direction[0], direction[2]) < 1e-6) direction = [0, 0, 1];
    const length = Math.hypot(direction[0], direction[2]);
    this.commands.push({
      id,
      family,
      uid: uid ?? (family === 'stance' && action === 'finish' ? this.stance.active.get(ownerId)?.uid : null) ?? P[family].uid,
      ownerId,
      position: position.map(snap),
      direction: [direction[0] / length, 0, direction[2] / length],
      action
    });
    return { ok: true, id };
  }
  cue(kind, c) {
    this.m.cues.push({ kind: 'mechanic', phase: kind, ...c, position: [...c.position], tick: this.m.tick });
  }
  canEmit(count = 1) {
    return this.used + count <= this.b.eventsPerTick && this.m.queue.length + count <= this.m.budget.maxQueue;
  }
  emit(c, event) {
    if (!this.canEmit()) return false;
    this.used++;
    const p = this.preset(c),
      owner = this.m.entities.get(c.ownerId);
    this.m.submit({
      eventId: `${c.id}:${event.type}`,
      castId: c.id,
      ownerId: c.ownerId,
      teamId: owner?.teamId,
      abilityUid: p.uid,
      element: p.element,
      mechanic: c.family,
      position: c.position,
      ...event
    });
    return true;
  }
  targets(c, shape, swept = false, { allowEgress = false, eligible, groundPulse = false } = {}) {
    const team = this.m.entities.get(c.ownerId)?.teamId;
    return sorted(this.m.entities)
      .filter((e) => {
        if (!e.alive || e.teamId === team || (eligible && !eligible(e.id))) return false;
        if (!shapeContains(shape, e.position[0], e.position[2])) {
          const prior = swept && this.m.positionAt(e.id);
          if (!prior || !shapesOverlap(shape, segment(prior, e.position))) return false;
        }
        return groundPulse || !this.worldshape.blocked(c.position, e.position, 0, { allowEgress });
      })
      .slice(0, this.b.maxTargets)
      .map((e) => e.id);
  }
  area(c, shape, damage, options) {
    const ids = this.targets(c, shape, false, options);
    return !ids.length || this.emit(c, { type: 'hit', targetIds: ids, shape, damage });
  }
  result(c, reason) {
    this.m.territory?.activation(c.id,reason);
    this.results.push({ id: c.id, ownerId: c.ownerId, family: c.family, uid: c.uid, tick: this.m.tick, ok: !reason, reason: reason ?? null });
    if (this.results.length > 64) this.results.shift();
    if (reason) this.cue('refused', { ...c, reason });
  }
  beforeTick() {
    this.used = 0;
    this.convergence.update();
    this.worldshape.update();
    this.stance.update();
    this.counter.update();
    this.weave.update();
    for (const [id, a] of this.actors)
      if (!this.stance.active.has(id))
        a.energy = Math.min(this.b.energy, a.energy + this.b.regen * (this.m.territory?.values(id).resourceRegeneration ?? 1) / this.m.budget.tickRate);
    // Interrupted/dead casts cannot later materialize.
    const ready = this.pending.filter((c) => c.readyTick <= this.m.tick);
    this.pending = this.pending.filter((c) => c.readyTick > this.m.tick);
    for (const c of ready) {
      if (!this.alive(c.ownerId)) {
        this.result(c, 'owner died');
        continue;
      }
      const reason = this[c.family].activate(c);
      if (reason) {
        const a = this.actor(c.ownerId);
        a.energy = Math.min(this.b.energy, a.energy + (c.paidCost ?? this.preset(c).cost));
        a.cooldowns[c.family] = this.m.tick;
      }
      this.result(c, reason);
    }
    for (const c of this.commands.splice(0, this.b.commandsPerTick)) {
      const a = this.actor(c.ownerId),
        p = this.preset(c);
      if (c.action === 'cancel') {
        this.cancel(c.ownerId);
        this.result(c);
        continue;
      }
      if (c.action === 'finish') {
        const ok = c.family === 'stance' && this.stance.finish(c.ownerId, c.uid);
        this.result(c, ok ? null : (c.family === 'stance' ? this.stance.lastFinishFailure : 'no active stance'));
        continue;
      }
      const laws = this.m.territory?.values(c.ownerId, p.element);
      const paidCost = p.cost * (laws?.resourceConsumption ?? 1);
      let reason;
      if (!this.alive(c.ownerId)) reason = 'owner died';
      else if (a.recoveryUntil > this.m.tick) reason = 'recovering';
      else if ((a.cooldowns[c.family] ?? 0) > this.m.tick) reason = 'cooldown';
      else if (laws?.abilityEligibility === false) reason = 'territory suppression';
      else if (a.energy < paidCost) reason = 'insufficient sovereignty';
      else if (
        dist(this.m.entities.get(c.ownerId).position, c.position) > p.range ||
        Math.hypot(c.position[0], c.position[2]) > this.b.arenaRadius
      )
        reason = 'outside cast range';
      else if (this.pending.length + this.stance.deferredCount() >= this.b.maxPending) reason = 'pending budget';
      if (reason) {
        this.result(c, reason);
        continue;
      }
      a.energy -= paidCost;
      a.recoveryUntil = this.m.tick + this.t(p.anticipation + p.recovery);
      const ownAnchors = [...this.weave.anchors.values()].filter((x) => x.ownerId === c.ownerId).length;
      a.cooldowns[c.family] = this.m.tick + this.t(c.family === 'weave' && ownAnchors < 2 ? 0.8 : p.cooldown);
      this.pending.push({ ...c, paidCost, readyTick: this.m.tick + this.t(p.anticipation) });
      this.emit(c, { type: 'cast-start' });
      this.cue('anticipation', c);
    }
  }
  beforeEvent(e) {
    if (e.type === 'interrupt') {
      for (const id of e.targetIds) this.cancel(id);
      return;
    }
    this.weave.beforeEvent(e);
    breakConvergenceRelay(this,e);
    prepareFinalWeaveHit(this, e);
    this.counter.intercept(e);
    chamberEcho(this, e);
    this.stance.modify(e);
    // Aim each crossing mark at a surviving contact after counter filtering.
    // This hook runs only for ingested hits; a broken edge cannot flash later.
    if (e.type === 'hit' && e.mechanic === 'weave' && ['fire', 'frost'].includes(e.element)) {
      for (const id of e.targetIds.slice(0, this.b.maxTargets)) {
        const target = this.m.entities.get(id);
        if (target?.alive && target.teamId !== e.teamId)
          this.cue('weave-burst', { id: JSON.stringify([e.eventId, id]), uid: e.abilityUid, family: 'weave',
            ownerId: e.ownerId, position: target.position, weaveEffect: e.element === 'fire' ? 'kindle' : 'rime' });
      }
    }
  }
  afterEvent(e) {
    this.weave.afterHit(e);
    if (e.type === 'terrain-impact' && e.tags.includes('ember-footprint')) {
      const r = this.m.regions.get('rg:' + e.eventId);
      if (r) r.emberOccupants = new Set(this.targets({ownerId:e.ownerId,position:e.position}, r.shape));
    }
    commitFinaleContact(this, e);
    finishFinalWeaveHit(this, e);
    if (e.abilityUid === 'mechanics/stance/eternal-second' && e.tags.includes('bounded-replay') && e.targetIds.length) {
      this.cue('reversal', { family:'stance', uid:e.abilityUid, ownerId:e.ownerId, id:e.castId,
        direction:[0,0,1], position:e.position, action:'bounded-replay', recordIndex:Number(e.castId.split(':').at(-1)) });
    }
    attachCounterMark(this, e);
    if(e.abilityUid==='mechanics/counter/shatterpoint-reversal' && e.tags.includes('counter-return')){
      for(const id of e.targetIds){
        const grip=this.counter.frostGrips.get(id);
        if(grip?.castId===e.castId){grip.fractured=true;this.counter.frostGrips.delete(id);}
      }
    }
    // Damage commits before this hook. End a defeated owner's mechanics now,
    // including events already extracted for the rest of this same tick.
    if (e.type === 'hit') for (const id of e.targetIds)
      if (this.actors.has(id) && !this.alive(id)) this.cancel(id);
  }
  speed(id) {
    const tags = this.m.entities.get(id)?.statuses ?? [];
    if (tags.some(s => s.tag === 'frozen' && s.meshExpires > this.m.tick)) return 0;
    const slow = tags.some((s) => ['rooted', 'chilled', 'entangled', 'heavy', 'delayed'].includes(s.tag))
      ? 0.65
      : 1;
    const entity = this.m.entities.get(id);
    const draft = entity ? this.weave.draftSpeed(entity.position[0], entity.position[2], entity.teamId) : 1;
    return slow * (this.stance.active.has(id) ? this.preset(this.stance.active.get(id)).speed * (this.stance.active.get(id).heavy ? .53 : 1) : 1) * draft;
  }
  cancel(id) {
    this.m.territory?.interrupt(id);
    this.convergence.responses.delete(id);
    this.commands = this.commands.filter((c) => c.ownerId !== id);
    // A queued finisher or convergence can be interrupted before any of its
    // events commits. Drop its transient cue as well, so the renderer does
    // not play an impact for a cast whose gameplay was cancelled. Keep cues
    // for casts that already committed at least one event in the current tick.
    const events = [...this.m.queue, ...(this.m._dueEvents ?? [])].filter((e) => e.ownerId === id && e.mechanic !== 'standard');
    const uncommitted = new Set(events.filter((e) => e.castId && !this.m._seen.has(e.eventId)).map((e) => e.castId));
    for (const event of events) if (this.m._seen.has(event.eventId)) uncommitted.delete(event.castId);
    this.m.cues = this.m.cues.filter((cue) => !(cue.kind === 'mechanic' && cue.ownerId === id && uncommitted.has(cue.id) && ['convergence', 'finisher'].includes(cue.phase)));
    this.m.cancelEvents((e) => e.ownerId === id && e.mechanic !== 'standard');
    this.pending = this.pending.filter((c) => c.ownerId !== id);
    this.stance.active.delete(id);
    this.counter.windows.delete(id);
    this.counter.adaptations.delete(id);
    this.counter.heartbeats.delete(id);
    this.counter.frostGrips.delete(id);
    for(const [target,grip] of this.counter.frostGrips)if(grip.ownerId===id)this.counter.frostGrips.delete(target);
    for(const [key,ridge] of this.counter.ridges)if(ridge.ownerId===id)this.counter.ridges.delete(key);
    for (const [target, pulse] of this.counter.heartbeats) if (pulse.ownerId === id) this.counter.heartbeats.delete(target);
    for (const [key, a] of this.weave.anchors) if (a.ownerId === id) this.weave.anchors.delete(key);
    this.weave.links = this.weave.links.filter((link) => link.ownerId !== id);
    for (const key of this.weave.hitCooldowns.keys())
      if (JSON.parse(key)[0] === id) this.weave.hitCooldowns.delete(key);
    this.weave.floodCooldowns.delete(id);
    this.weave.floodCasts.delete(id);
    for (const [key, r] of this.worldshape.regions)
      if (r.ownerId === id) {
        this.worldshape.regions.delete(key);
        this.m.regions.delete(`rg:${r.id}:terrain-impact`);
      }
  }
  reset() {
    for (const id of this.actors.keys()) this.cancel(id);
    this.commands = [];
    this.pending = [];
    this.convergence.responses.clear();
    this.actors.clear();
    this.results.length = 0;
    this.weave.links = [];
    this.weave.hitCooldowns.clear();
    this.weave.floodCooldowns.clear();
    this.weave.floodCasts.clear();
    this.m.cues = this.m.cues.filter((c) => c.kind !== 'mechanic');
    this.m.effects = this.m.effects.filter((e) => !e.abilityUid?.startsWith('mechanics/'));
    for (const [id, r] of this.m.regions)
      if (r.sourceUid?.startsWith('mechanics/')) this.m.regions.delete(id);
    this.m.cancelEvents((e) => e.mechanic !== 'standard');
  }
}
