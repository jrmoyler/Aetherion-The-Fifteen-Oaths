import { counterPracticeHit, submitCounterPracticeStrike } from './CounterWave.js';
import { stageConvergencePractice } from './ConvergencePractice.js';
import { hasRoyalAction } from './SovereignActions.js';
import { stageCircuitPractice, advanceClockRider } from './WeaveFinal.js';
import { stageWorldPractice } from './WorldDomainPractice.js';
import { Vector3 } from 'three';
import { MECHANIC_PRESETS, MECHANIC_VARIANTS } from './presets.js';

/**
 * One-click casting for every combat mechanic, wherever the caster stands.
 *
 * A mechanic is more than an aim and a click: a weave needs three anchors, a
 * terrain shape needs clear ground, a convergence needs a compatible elemental
 * imprint to charge, a counter needs an attack to answer and a stance needs
 * blows to bank before it can release. Played by hand that is a setup each
 * time. In the sandbox the caster gets all of it staged for them, so pressing
 * Cast performs the whole move as if it were on the terrain it was built for:
 *
 *   weave        three anchors in a triangle ahead, linked in order
 *   worldshape   raised on the first clear spot ahead (it tries several)
 *   convergence  the preset's own ingredient imprinted, then charged
 *   counter      the guard, then an attack of the kind it answers
 *   stance       the form, three blows to fill its bank, then the finisher
 *
 * Cooldowns, energy and recovery are refreshed before every step: the sandbox
 * casts on demand. Everything runs through the same UCSM commands a player
 * issues, so the results, presentation and sound are the real ones.
 *
 * Positions are written in the caster's own frame: `x` to the right of the
 * view, `z` toward the camera (negative is ahead), the same convention as the
 * gameplay capture tool these recipes come from.
 */

const ATTACKER = 'practice-attacker';

/** The element a stance's practice blows carry (default: fire). */
const STANCE_BLOW = { 'antivenom-paradox': 'poison', 'the-elderwild-avatar': 'nature' };

const _forward = new Vector3();
const _right = new Vector3();

export class MechanicAutoCast {
  /** @param {import('./MechanicHost.js').MechanicHost} host */
  constructor(host) {
    this.host = host;
    this.app = host.app;
    this._session = null;
    this._serial = 0;
  }

  get systems() {
    return this.host.systems;
  }

  /** The preset behind a mechanic uid (base family or variant). */
  presetOf(uid) {
    return MECHANIC_VARIANTS[uid] ?? Object.values(MECHANIC_PRESETS).find((p) => p.uid === uid) ?? null;
  }

  /** Stop any recipe in flight. */
  cancel() {
    this.practiceScene?.dispose();
    this.practiceScene = null;
    this._session = null;
    this._retireAttacker();
  }

  /**
   * Perform a mechanic from start to finish.
   * @returns {Promise<{ok: boolean, uid: string, reason?: string}>}
   */
  async cast(uid) {
    const preset = this.presetOf(uid);
    if (!preset) throw new Error(`Unknown mechanic ${uid}`);
    const app = this.app;

    // "No matter what": wake the sandbox and the combat layer if they are off.
    if (app.paused) app.input.emit('action', 'togglePause');
    if (!this.host.adapter.enabled) this.host.adapter.enabled = true;
    app.activeAim?.cancel?.();

    // A new recipe supersedes its own staged drill. Encounter-owned regions,
    // imprints, guards and links keep their ordinary lifetime.
    this.cancel();
    const session = (this._session = Symbol(uid));
    const live = () => this._session === session;
    this.host.selected = null;
    this.host.selectedUid = null;
    await this._frames(2);
    if (!live()) return { ok: false, uid, reason: 'superseded' };

    const family = preset.family;
    const variant = MECHANIC_VARIANTS[uid] ? uid : null;
    const recipe = {
      weave: () => this._weave(family, variant, live),
      worldshape: () => this._worldshape(family, variant, live),
      convergence: () => this._convergence(family, variant, preset, live),
      counter: () => this._counter(family, variant, uid, live),
      stance: () => this._stance(family, variant, uid, live)
    }[family];
    if (!recipe) return { ok: false, uid, reason: `no recipe for ${family}` };
    try {
      const result = await recipe();
      return live() ? { uid, ...result } : { uid, ok: false, reason: 'superseded' };
    } finally {
      if (live()) this.cancel();
    }
  }

  get inDuel() {
    return this.app.duel?.mode === 'duel';
  }

  /* ------------------------------------------------------------------ */
  /* recipes                                                             */
  /* ------------------------------------------------------------------ */

  async _weave(family, uid, live) {
    // A triangle ahead: left, right, then the far point closes it.
    const points = [[-1.5, -2.8], [1.4, -3], [0, -5.2]];
    const p = MECHANIC_VARIANTS[uid];
    for (const [i, [x, z]] of points.entries()) {
      if (!live()) return { ok: false, reason: 'superseded' };
      const result = await this._command(family, uid, this.ahead(x, z));
      if (!result.ok) return result;
      if (this.inDuel && i < points.length - 1) {
        const actor = this.systems.actor('caster');
        const ready = Math.max(actor.recoveryUntil, actor.cooldowns.weave);
        while (live() && this.systems.m.tick < ready) await this._frames(1);
      } else {
        await this._seconds(p?.windup && i === 2 ? 0.05 : 0.32);
      }
    }
    if (p?.windup && live() && !this.inDuel) {
      const anchors = [...this.systems.m.anchors.values()].filter((a) => a.uid === uid && a.ownerId === 'caster');
      if (stageCircuitPractice(this.app, anchors, p)) this._practice = true;
      if (p.behavior === 'delayed-coordinate') {
        await this._seconds(0.2);
        if (!live()) return { ok:false, reason:'superseded' };
        advanceClockRider(this.app, anchors);
      }
      // Count an actual resolution from this fresh graph. Moving a staged
      // opponent or waiting out the wind-up alone does not prove a payoff.
      for (let i=0; i<7 && live(); i++) {
        await this._seconds((p.windup + .35) / 4);
        if (anchors.some(a => Number.isFinite(a.lastCircuitPayoff))) return {ok:true};
      }
      if (live()) return {ok:false,reason:'circuit did not resolve'};
    }
    return live() ? { ok: true } : { ok: false, reason: 'superseded' };
  }

  async _worldshape(family, uid, live) {
    // Shapes are refused where bodies stand; walk the candidates until one rises.
    const candidates = [[1, -3], [0, -3.5], [-1, -3], [0, -2.4], [1.8, -4], [-1.8, -4], [0, -5], [2.4, -2.2], [-2.4, -2.2]];
    let last = { ok: false, reason: 'no clear ground' };
    for (const [x, z] of candidates) {
      if (!live()) return { ok: false, reason: 'superseded' };
      last = await this._command(family, uid, this.ahead(x, z));
      if (last.ok) {
        const p = MECHANIC_VARIANTS[uid];
        if (p?.domain && live() && !this.inDuel) {
          const r = [...this.systems.worldshape.regions.values()].find(r => r.uid === uid && r.ownerId === 'caster');
          if (r) {
            this.practiceScene = stageWorldPractice(this,r,p);
            await this._seconds(p.pulse*2+.16);
            if (live()) this._retireAttacker();
          }
        }
        return live() ? last : {ok:false,reason:'superseded'};
      }
    }
    return last;
  }

  async _convergence(family, uid, preset, live) {
    // The sacred arch also shields its caster. Put its ordinary rehearsal
    // within the 2.8 m shelter when no other ally is present.
    const at = preset.element === 'holy' ? this.ahead(0, -1.8) : this.ahead(1, -3);
    if (this.inDuel) return this._command(family, uid, at);
    const ingredient = preset.ingredientExample ?? 'water';
    // The imprint a previous cast of the right element would have left there.
    this.systems.m.submit({
      eventId: `autocast:${preset.uid}:${++this._serial}`,
      type: 'terrain-impact',
      ownerId: 'caster',
      teamId: 'player',
      abilityUid: 'sandbox/imprint',
      element: ingredient,
      position: at,
      shape: { kind: 'disc', x: at[0], z: at[2], r: 1 }
    });
    if (preset.beats) this.practiceScene = stageConvergencePractice(this.host,preset,at,this._serial);
    await this._frames(3);
    if (!live()) return { ok: false, reason: 'superseded' };
    const result = await this._command(family, uid, at);
    if (result.ok && preset.beats && live()) {
      const lastBeat = preset.beats.at(-1).time;
      await this._seconds(lastBeat + 0.24);
    }
    return result;
  }

  async _counter(family, uid, fullUid, live) {
    const c = this.app.character.position;
    const issued = this._issue(family, uid, [c.x, c.y, c.z]);
    if (!issued.ok) return issued;
    if (this.inDuel) return this._settle(issued.id);
    const manager = this.app.combat.manager;
    // Strike as the guard opens, the moment it was made for.
    for (let i = 0; i < 60 && live() && !manager.counterWindows?.has('caster'); i++) await this._frames(1);
    if (!live()) return { ok: false, reason: 'superseded' };
    if (!manager.counterWindows?.has('caster')) return { ok: false, reason: 'guard did not open' };
    const preset = this.presetOf(fullUid);
    const attacker = this._attacker({ maxDistance: preset.meleeReach ?? 9 });
    const practiceHit = counterPracticeHit(preset);
    this.host.prepareCounterThreat(preset, manager.entities.get(attacker), manager.entities.get('caster'), issued.id);
    submitCounterPracticeStrike(this.systems.m,preset,{
      type: 'hit',
      ownerId: attacker,
      teamId: 'targets',
      targetIds: ['caster'],
      abilityUid: 'sandbox/strike',
      ...practiceHit,
      sourcePosition: this.systems.m.entities.get(attacker).position
    });
    const reply = () => manager.recentEvents.some(e => e.castId === issued.id + ':return' && e.type === 'hit' && e.targetIds.includes(attacker));
    for (let i = 0; i < 60 && live() && !reply(); i++) await this._frames(1);
    if (!live()) return { ok: false, reason: 'superseded' };
    const returned = reply();
    await this._seconds(2.4);
    if (!live()) return { ok: false, reason: 'superseded' };
    this._retireAttacker();
    return returned ? { ok: true } : { ok: false, reason: 'strike did not reverse' };
  }

  async _stance(family, uid, fullUid, live) {
    const c = this.app.character.position;
    if (this.inDuel) {
      const held = this.systems.stance.active.get('caster');
      if (!held) return this._command(family, uid, [c.x, c.y, c.z]);
      if (held.uid !== fullUid) return {ok:false, reason:'release the active stance first'};
      const release = this.host.cast(family, null, [0,0,1], 'finish', held.uid);
      return release?.ok ? this._settle(release.id) : release;
    }
    const issued = this._issue(family, uid, [c.x, c.y, c.z]);
    if (!issued.ok) return issued;
    const s = this.systems;
    let held = null;
    for (let i = 0; i < 90 && live() && !(held = s.stance.active.get('caster')); i++) await this._frames(1);
    if (!live()) return { ok: false, reason: 'superseded' };
    if (!held) return this._settle(issued.id, 'stance did not take');

    // Bank the form: three blows it can absorb.
    const preset = s.preset(held);
    const interactive = hasRoyalAction(preset);
    const maxDistance = preset.finisherRadius - .4;
    let attacker = this._attacker({ maxDistance });
    const slug = fullUid.split('/').at(-1);
    const m = s.m;
    const caster = m.entities.get('caster');
    if (preset.passive === 'slipstream') {
      // Face into the encounter even if the last cast pointed away. Prefer a
      // target near the end of the dash so the release still has a recipient.
      const nearLanding = [...m.entities.values()]
        .filter(e => e.alive && e.teamId !== caster.teamId && e.id !== ATTACKER &&
          !s.worldshape.blocked(caster.position, e.position))
        .map(e => ({ e, distance: Math.hypot(e.position[0] - c.x, e.position[2] - c.z) }))
        .filter(({ distance }) => distance <= preset.finisherRadius)
        .sort((a, b) => b.distance - a.distance)[0]?.e ?? m.entities.get(attacker);
      this.app.character.setFacing(Math.atan2(nearLanding.position[0] - c.x, nearLanding.position[2] - c.z));
      this.app.locomotion?.requestDash();
      for (let i=0;i<30 && live() && !(held.airStepUntil>m.tick);i++) await this._frames(1);
      if (!live()) return {ok:false,reason:'superseded'};
      attacker = this._attacker({maxDistance});
    }
    if (['ember','tide','cadence','venom','horizon','chain','slipstream'].includes(preset.passive)) {
      // Free-practice combo: animate three standard strikes. The held stance
      // consumes the ordinary cast and contact stream, just as it does when
      // the player supplies standard abilities during a manual activation.
      const foes = [...m.entities.values()].filter(e => e.alive && e.teamId !== caster.teamId &&
        !s.worldshape.blocked(caster.position,e.position) && Math.hypot(e.position[0]-c.x,e.position[2]-c.z)<=preset.range);
      for (let i=0;i<3 && live();i++) {
        const target=foes[i%Math.max(1,foes.length)] ?? m.entities.get(attacker);
        if (preset.passive === 'horizon' && i === 1 && held.sunTrail) {
          // Cross the first blade trail while moving through normal locomotion.
          const from=held.sunTrail.start, end=held.sunTrail.end;
          const x=from[0]+end[0]-target.position[0], z=from[2]+end[2]-target.position[2];
          this.app.character.setFacing(Math.atan2(x-c.x,z-c.z));
          this.app.locomotion?.requestDash();
          await this._seconds(.28);
          if (!live()) return {ok:false,reason:'superseded'};
        }
        const strike={ownerId:'caster',teamId:caster.teamId,element:preset.element,
          abilityUid:'sandbox/practice-combo',castId:held.id+':practice:'+i,position:[...caster.position]};
        this.app._throwBody?.(Math.atan2(target.position[0]-c.x,target.position[2]-c.z),'cast'+(i+1));
        m.submit({...strike,type:'cast-start'});
        if (target.alive) m.submit({...strike,type:'hit',targetIds:[target.id],damage:0.04,tags:['practice-strike']});
        await this._seconds(.38);
      }
      if (!live()) return {ok:false,reason:'superseded'};
    }
    if (interactive) {
      const strokes = preset.passive === 'phase' ? 4 : 3;
      for (let i = 0; i < strokes && live(); i++) {
        if (!m.entities.get(attacker)?.alive) attacker = this._attacker({ maxDistance });
        if (preset.passive === 'replay') {
          // Alternate recorded sites when a second enemy is in reach. Repeated
          // strikes on a single fragile body can leave nothing to replay onto.
          const standing=[...m.entities.values()].filter(e=>e.alive && e.teamId!==caster.teamId &&
            Math.hypot(e.position[0]-c.x,e.position[2]-c.z)<=Math.min(preset.range,8) &&
            !s.worldshape.blocked(caster.position,e.position));
          if (standing.length) attacker=standing[i%standing.length].id;
        }
        const aim = [...m.entities.get(attacker).position];
        const dx = aim[0]-caster.position[0], dz = aim[2]-caster.position[2];
        const length = Math.hypot(dx,dz) || 1;
        // Ground clicks select short and long grammar. Include the target's
        // actual position for the timed replay and precise vitality hit.
        if (i === 1 && !['phase','replay'].includes(preset.passive)) {
          const reach = preset.passive === 'ricochet' ? -2 : length > 3.35 ? 2.7 : 4.3;
          aim[0] = caster.position[0]+reach*dx/length;
          aim[2] = caster.position[2]+reach*dz/length;
        }
        this.host.royalStrike(aim);
        await this._seconds(.38);
      }
      if (!live()) return { ok:false,reason:'superseded' };
    }
    if (interactive) attacker = this._attacker({ maxDistance });
    for (let i = 0; i < 3 && live(); i++) {
      // Practice blows can demonstrate mitigation without lending armor to
      // the next encounter or exhausting a low-health player's last vitality.
      const safeBlow = Math.max(0, caster.health - 0.05) / (3 - i);
      m.submit({
        type: 'hit',
        ownerId: attacker,
        teamId: 'targets',
        targetIds: ['caster'],
        damage: Math.min(safeBlow, preset.bankCap / preset.reduction / 3 + 0.02),
        abilityUid: 'sandbox/strike',
        element: STANCE_BLOW[slug] ?? 'fire',
        tags: [preset.passive === 'retaliate' ? 'projectile' : 'pulse'],
        sourcePosition: m.entities.get(attacker).position
      });
      await this._seconds(0.12);
    }
    // The three practice hits have settled; a low-health actor may bank less.
    if (!live()) return { ok: false, reason: 'superseded' };
    await this._seconds(0.35);
    if (!live()) return { ok: false, reason: 'superseded' };
    const current = s.stance.active.get('caster');
    let finished = { ok: false, reason: 'stance ended before release' };
    if (current?.uid === held.uid) {
      this._attacker({ maxDistance });
      const command = this.host.cast(family, null, [0, 0, 1], 'finish', current.uid);
      finished = command?.ok ? await this._settle(command.id, 'finisher refused') : command ?? finished;
    }
    await this._seconds(1.2);
    if (!live()) return { ok: false, reason: 'superseded' };
    this._retireAttacker();
    return { ok: !!finished.ok, reason: finished.reason };
  }

  /* ------------------------------------------------------------------ */
  /* plumbing                                                            */
  /* ------------------------------------------------------------------ */

  /** A point in the caster's frame (see the class comment), on the floor. */
  ahead(x, z) {
    const cam = this.app.camera;
    cam.getWorldDirection(_forward);
    _forward.y = 0;
    if (_forward.lengthSq() < 1e-6) _forward.set(0, 0, -1);
    _forward.normalize();
    _right.set(-_forward.z, 0, _forward.x);
    const c = this.app.character.position;
    return [c.x + _right.x * x - _forward.x * z, 0, c.z + _right.z * x - _forward.z * z];
  }

  /**
   * The free sandbox refills energy and clears the selected family cooldown. The
   * sandbox casts on demand, and the practice blows that stage a counter or a
   * stance must never leave the caster too hurt (or dead) to cast the next one.
   */
  _refresh(family) {
    if (this.inDuel) return;
    const s = this.systems;
    const body = s.m.entities.get('caster');
    if (body) {
      if (!body.alive) s.m.setAlive('caster', true);
    }
    const actor = s.actor('caster');
    actor.energy = s.b.energy;
    delete actor.cooldowns[family];
    actor.recoveryUntil = 0;
  }

  /** Issue a command toward `position` (the body turns onto it). */
  _issue(family, uid, position) {
    this._refresh(family);
    const c = this.app.character.position;
    const dx = position[0] - c.x;
    const dz = position[2] - c.z;
    const length = Math.hypot(dx, dz);
    const direction = length > 1e-3 ? [dx / length, 0, dz / length] : [Math.sin(this.app.character.facing), 0, Math.cos(this.app.character.facing)];
    return this.host.cast(family, position, direction, 'cast', uid) ?? { ok: false, reason: 'refused' };
  }

  /** Issue, then wait for UCSM to activate (or refuse) it. */
  async _command(family, uid, position) {
    const issued = this._issue(family, uid, position);
    if (!issued.ok) return issued;
    return this._settle(issued.id);
  }

  /** The activation result for a command id, waited for over a few ticks. */
  async _settle(id, fallback = 'no activation') {
    const results = this.systems.results;
    for (let i = 0; i < 150; i++) {
      const found = results.findLast?.((r) => r.id === id) ?? [...results].reverse().find((r) => r.id === id);
      if (found) return { ok: found.ok, reason: found.reason ?? undefined };
      await this._frames(1);
    }
    return { ok: false, reason: fallback };
  }

  /**
   * Who strikes the caster: the nearest standing target in front of it when
   * there is one (so the counter's return lands on a body), else a practice
   * attacker placed where one would stand.
   */
  _attacker({ maxDistance = 9, minimumHealth = 0 } = {}) {
    const m = this.systems.m;
    const adapter = this.app.combat;
    const c = this.app.character.position;
    let best = null;
    let bestD = Infinity;
    const visibleSlots = this.app.dummies?.group?.visible === false ? [] : this.app.dummies?.ownSlots ?? [];
    for (const slot of visibleSlots) {
      const dummy = slot.dummy;
      if (!dummy?.root?.visible) continue;
      const id = adapter._dummyId?.(dummy);
      const actor = m.entities.get(id);
      if (!actor?.alive || actor.teamId === m.entities.get('caster')?.teamId || actor.health <= minimumHealth) continue;
      const d = Math.hypot(dummy.position.x - c.x, dummy.position.z - c.z);
      if (d < bestD && d <= maxDistance) {
        best = id;
        bestD = d;
      }
    }
    if (best) return best;
    m.upsertEntity({ id: ATTACKER, teamId: 'targets', position: this.ahead(1, -3), health: 50, alive: true });
    this._practice = true;
    return ATTACKER;
  }

  _retireAttacker() {
    if (!this._practice) return;
    this._practice = false;
    this.app.combat.manager.setAlive?.(ATTACKER, false);
  }

  /** Wait `n` rendered frames. */
  _frames(n) {
    return new Promise((resolve) => {
      let left = n;
      const step = () => (--left <= 0 ? resolve() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    });
  }

  /** Wait `seconds` of sandbox time (it stands still while paused). */
  async _seconds(seconds) {
    const end = this.app.elapsed + seconds;
    const deadline = performance.now() + seconds * 1000 + 4000;
    while (this.app.elapsed < end && performance.now() < deadline) await this._frames(1);
  }
}
