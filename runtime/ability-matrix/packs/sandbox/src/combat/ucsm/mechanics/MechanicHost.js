import { counterPracticeHit, submitCounterPracticeStrike } from './CounterWave.js';
import { royalStrike, hasRoyalAction } from './SovereignActions.js';
import { prepareCounterPractice } from './CounterFinale.js';
import { circuitAim } from './WeaveFinal.js';
import { illusionTarget, interceptLine } from '../../../abilities/expansion-2026/final-standard/fields.js';
import { MechanicSound } from './MechanicSound.js';
import { createConvergenceTelegraph } from './ConvergenceTelegraph.js';
import { Raycaster, Plane, Vector2, Vector3 } from 'three';
import { MechanicSystems } from './MechanicSystems.js';
import { MechanicPresentation } from './MechanicPresentation.js';
import { MechanicControls } from './MechanicControls.js';
import { MECHANIC_PRESETS as P, MECHANIC_VARIANTS, MECHANIC_BUDGET } from './presets.js';
import { shapeContains } from '../CombatStateManager.js';
import { issueMechanicCast } from './MechanicCommand.js';
import { attachMechanicFeedback } from './ConvergenceCounterStanceFeedback.js';
import { WeavePlacementPreview } from './WeavePlacementPreview.js';
import { weaveBeat } from './WeaveBeats.js';
import { worldshapeBeat } from './WorldshapeBeats.js';
import { MechanicAutoCast } from './MechanicAutoCast.js';
import { settings as sandboxSettings } from '../../../config/settings.js';

/**
 * How far past the caster's walking boundary a mechanic may still land: the
 * longest mechanic reach plus the widest terrain footprint. The sandbox lets
 * the caster walk anywhere inside `settings.move.arenaRadius`, and every
 * mechanic has to work wherever the caster stands.
 */
const MECHANIC_REACH = 16;
export function mechanicArenaRadius(walk = sandboxSettings.move?.arenaRadius) {
  return Math.max(MECHANIC_BUDGET.arenaRadius, (Number.isFinite(walk) ? walk : 0) + MECHANIC_REACH);
}

/** Sandbox glue. All gameplay runs in UCSM; this owns input, audio and scene lifetime. */
export class MechanicHost {
  constructor(adapter) {
    this.adapter = adapter;
    this.app = adapter.app;
    this.systems = new MechanicSystems(adapter.manager, { arenaRadius: mechanicArenaRadius() });
    // Outside a duel the caster's own terrain and anchors give way to its next
    // cast, so a move always lands wherever, and however often, it is cast.
    const sandboxOwner = (ownerId) => ownerId === 'caster' && this.app.duel?.mode !== 'duel';
    this.systems.worldshape.yieldsOwn = sandboxOwner;
    this.systems.weave.yieldsOwn = sandboxOwner;
    this.presentation = new MechanicPresentation(this.app.scene, this.systems);
    // Convergence, counter and stance beats shake, flash and punch the light through the ability context.
    attachMechanicFeedback(this.presentation, this.app.abilities?.ctx);
    this.presentation.character = this.app.character;
    this.selected = null;
    this.selectedUid = null;
    this.drill = false;
    this.sound = false;
    this.nextThreat = 0;
    this.threats = [];
    this.threatSequence = 0;
    this.controls = new MechanicControls(this);
    /** One-click casting with the mechanic's terrain and conditions staged. */
    this.auto = new MechanicAutoCast(this);
    this.ray = new Raycaster();
    this.plane = new Plane(new Vector3(0, 1, 0), 0);
    this.pointer = new Vector2();
    this.target = new Vector3();
    this.onPointer = (e) => {
      if ((!this.selected && !this.royalHeld()) || e.button !== 0) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      this.castAt(e.clientX, e.clientY);
    };
    this.preview = this.presentation.build('anticipation', { family: 'worldshape' });
    this.preview.name = 'MechanicAim';
    this.preview.visible = false;
    this.weavePreview = new WeavePlacementPreview();
    this.app.scene.add(this.preview, this.weavePreview);
    this.worldshapePreview = null;
    this.convergencePreview = null;
    this.convergencePreviewUid = null;
    this.onMove = (e) => {
      const rect = this.app.canvas.getBoundingClientRect();
      this.pointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2
      );
    };
    this.app.canvas.addEventListener('pointermove', this.onMove);
    this.app.canvas.addEventListener('pointerdown', this.onPointer, true);
  }
  royalHeld() {
    const held = this.systems.stance.active.get('caster');
    return held && !this.app.activeAim?.isArmed && hasRoyalAction(this.systems.preset(held));
  }
  royalStrike(at) {
    if (this.app.paused || !this.adapter.enabled) return false;
    const held = this.systems.stance.active.get('caster');
    if (!royalStrike(this.systems,held,at)) return false;
    const origin = this.app.character.position;
    const yaw = Math.atan2(at[0]-origin.x,at[2]-origin.z);
    origin.fromArray(this.systems.m.entities.get('caster').position);
    this.app._throwBody(yaw, held.strokes % 2 ? 'cast1' : 'cast2');
    return true;
  }
  /** Shared arena aiming for mouse clicks and touch cast gestures. */
  castAt(clientX, clientY) {
    if ((!this.selected && !this.royalHeld()) || !this.adapter.enabled || this.app.paused) return false;
    const rect = this.app.canvas.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((clientY - rect.top) / rect.height) * 2
    );
    this.ray.setFromCamera(this.pointer, this.app.camera);
    if (!this.selected) {
      if (!this.ray.ray.intersectPlane(this.plane, this.target)) return false;
      return this.royalStrike(this.target.toArray());
    }
    const selfCast = this.selected === 'stance' || this.selected === 'counter';
    const c = this.app.character.position;
    if (!this.ray.ray.intersectPlane(this.plane, this.target)) {
      if (!selfCast) return false;
      // Guards and forms stay on the actor even when the pointer crosses the horizon.
      this.target.copy(c).add(this.ray.ray.direction);
    }
    const f = this.selected,
      p = MECHANIC_VARIANTS[this.selectedUid] ?? P[f];
    const direction = this.target.clone().sub(c).setY(0);
    const length = direction.length();
    if (length < 0.001) direction.set(0, 0, 1);
    else direction.normalize();
    const at = c.clone().addScaledVector(direction, Math.min(p.range, length));
    return this.cast(f, selfCast ? [c.x, c.y, c.z] : [at.x, 0, at.z], [
      direction.x,
      0,
      direction.z
    ]);
  }
  select(family, uid = null) {
    if (!P[family]) return false;
    if (uid && MECHANIC_VARIANTS[uid]?.family !== family) return false;
    if (this.app.paused || !this.adapter.enabled) return false;
    this.auto?.cancel();
    const held = family === 'stance' && this.systems.stance.active.get('caster');
    if (held) {
      if ((uid ?? P.stance.uid) !== held.uid) {
        const reason = `Release ${this.systems.preset(held).name} before entering another stance.`;
        this.app.hud.showToast(reason, 2200);
        return { ok: false, reason };
      }
      return this.cast(family, null, [0, 0, 1], 'finish', held.uid);
    }
    this.selectedUid = uid;
    this.drillCounterUid = family === 'counter' ? (uid ?? P.counter.uid) : null;
    if (family === 'worldshape') {
      const terrainUid = uid ?? P.worldshape.uid;
      if (this.worldshapePreview?.userData.uid !== terrainUid) {
        this.worldshapePreview?.removeFromParent();
        this.worldshapePreview = this.presentation.build('terrain-aim', { family, uid: terrainUid });
        this.worldshapePreview.userData.uid = terrainUid;
        this.worldshapePreview.visible = false;
        this.app.scene.add(this.worldshapePreview);
      }
    }
    const convergenceUid = uid ?? P.convergence.uid;
    if (family === 'convergence' && this.convergencePreviewUid !== convergenceUid) {
      if (this.convergencePreview) {
        this.app.scene.remove(this.convergencePreview);
        this.convergencePreview.userData.dispose();
      }
      this.convergencePreview = createConvergenceTelegraph(MECHANIC_VARIANTS[uid] ?? P.convergence);
      this.convergencePreviewUid = convergenceUid;
      this.app.scene.add(this.convergencePreview);
    }
    this.app.activeAim.cancel();
    this.selected = family;
    this.app.hud.showToast(`${(MECHANIC_VARIANTS[uid] ?? P[family]).name} · click arena to cast`, 2200);
    return true;
  }
  cast(family, position, direction = [0, 0, 1], action = 'cast', uid) {
    return issueMechanicCast(this, family, position, direction, action, uid);
  }
  prepareCounterThreat(preset, source, defender, eventId) {
    prepareCounterPractice(this.systems, preset, source, defender, eventId);
    // Auto Cast stages this between fixed ticks; the pack synchronizes the
    // rendered player into UCSM before the queued practice strike is consumed.
    if (preset.counterEffect === 'time') this.app.character.position.fromArray(defender.position);
  }
  // Called immediately before movement, keeping shared settings unmodified.
  movement(from, to) {
    const tick = this.systems.m.tick;
    const previousTick = Math.min(tick,this.previousMovementTick ?? tick);
    this.previousMovementTick = tick;
    return this.systems.worldshape.move(from,to,.4,previousTick);
  }
  beforeStep() {
    const m = this.systems.m;
    if (!this.drill) {
      for (const t of this.threats) this.presentation.remove(t.id);
      this.threats = [];
      return;
    }
    if (!m.entities.get('caster')?.alive) {
      // Practice reset is explicit to the opt-in drill; normal hosts retain their death policy.
      m.setAlive('caster', true);
      this.systems.cancel('caster');
      this.app.hud.showToast('Drill reset — dodge, block or counter the next strike');
    }
    if (m.tick >= this.nextThreat) {
      this.nextThreat = m.tick + m.ticksFor(3);
      const caster = m.entities.get('caster');
      const candidates = [...m.entities.values()]
        .filter((e) => e.id.startsWith('dummy:') && e.alive && e.teamId !== caster.teamId)
        .sort((a, b) => a.id.localeCompare(b.id));
      const source = candidates.find((e) => !this.systems.worldshape.blocked(e.position, caster.position));
      if (source) {
        const anchor = [...m.anchors.values()].sort((a, b) => a.id.localeCompare(b.id))[0];
        const attackAnchor = anchor && this.threatSequence % 2 === 1;
        const target = circuitAim(this.systems, illusionTarget(this.app.abilities?.ctx, {x:caster.position[0],z:caster.position[2]}),source.id);
        const t = {
          id: `drill:${this.threatSequence++}`,
          ownerId: source.id,
          position: [...source.position],
          end: this.systems.worldshape.refractProjectile(source.position, attackAnchor ? [...anchor.position] : [target.x, 0, target.z]),
          targetAnchorId: attackAnchor ? anchor.id : null,
          counterUid: this.drillCounterUid,
          start: m.tick,
          impact: m.tick + m.ticksFor(1.2)
        };
        this.threats.push(t);
        this.presentation.add(t.id, 'threat', t);
        this.app.hud.showToast(
          t.targetAnchorId
            ? 'Incoming · your anchor is under attack'
            : MECHANIC_VARIANTS[t.counterUid]?.practiceHit?.tags.includes('rush') ? 'Incoming rush · guard at contact'
            : 'Incoming · guard as the strike reaches you',
          1200
        );
      }
    }
    this.threats = this.threats.filter((t) => {
      const u = Math.min(1, (m.tick - t.start) / Math.max(1, t.impact - t.start));
      const px = t.position[0]+(t.end[0]-t.position[0])*u;
      const pz = t.position[2]+(t.end[2]-t.position[2])*u;
      if (interceptLine(this.app.abilities?.ctx,t.frontX ?? t.position[0],t.frontZ ?? t.position[2],px,pz,t.position[0],t.position[2])) {
        this.presentation.remove(t.id);
        return false;
      }
      t.frontX=px;t.frontZ=pz;
      const item = this.presentation.items.get(t.id);
      if (item)
        item.g.position.set(
          t.position[0] + (t.end[0] - t.position[0]) * u,
          0,
          t.position[2] + (t.end[2] - t.position[2]) * u
        );
      if (m.tick < t.impact) return true;
      this.presentation.remove(t.id);
      if (!m.entities.get(t.ownerId)?.alive || this.systems.worldshape.blocked(t.position, t.end))
        return false;
      const target = m.entities.get('caster'),
        shape = { kind: 'disc', x: t.end[0], z: t.end[2], r: 0.9 };
      if (t.targetAnchorId) {
        m.submit({
          eventId: t.id,
          type: 'terrain-impact',
          ownerId: t.ownerId,
          teamId: 'targets',
          abilityUid: 'practice/anchor-breaker',
          element: 'force',
          position: t.end,
          shape,
          intensity: 1
        });
        return false;
      }
      if (shapeContains(shape, target.position[0], target.position[2])) {
        const preset = MECHANIC_VARIANTS[t.counterUid] ?? (t.counterUid===P.counter.uid ? P.counter : null);
        if (preset) this.prepareCounterThreat(preset, m.entities.get(t.ownerId), target, t.id);
        submitCounterPracticeStrike(m,preset,{
          eventId: t.id,
          type: 'hit',
          ownerId: t.ownerId,
          teamId: 'targets',
          abilityUid: 'practice/telegraphed-strike',
          sourcePosition: t.position,
          targetIds: ['caster'],
          position: t.position,
          shape,
          ...counterPracticeHit(preset, true)
        });
      }
      return false;
    });
  }
  cue(c) {
    this.presentation.cue(c);
    weaveBeat(this.app, c);
    worldshapeBeat(this.app, c);
    if (this.drill && c.family === 'counter' && c.ownerId === 'caster') {
      const outcome = { reversal: 'Perfect guard · strike returned', partial: 'Partial guard · time the guard later for a reversal', whiff: 'Guard expired · wait for the incoming strike' }[c.phase];
      if (outcome) this.app.hud.showToast(outcome, 1600);
    }
    if (c.kind === 'mechanic' && c.phase === 'refused') this.app.hud.showToast(c.reason, 2000);
    if (!this.sound || this.audio?.state !== 'running' || c.kind !== 'mechanic') return;
    if (c.phase === 'terrain-pulse') {
      if (this.lastTerrainAudio !== undefined && c.tick - this.lastTerrainAudio < this.systems.m.ticksFor(0.25)) return;
      this.lastTerrainAudio = c.tick;
    }
    this.synth?.play(c.phase, this.systems.preset(c));
  }
  setSound(enabled) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    this.sound = !!(Audio && enabled);
    if (!this.sound) {
      this.synth?.clear();
      return;
    }
    // Unlock the context during the settings-button gesture on touch devices.
    this.audio ??= new Audio();
    this.synth ??= new MechanicSound(this.audio);
    if (this.audio.state !== 'running') void this.audio.resume().catch(() => {});
  }
  update() {
    // One arena: the combat boundary follows the walkable one (editor slider included).
    this.systems.b.arenaRadius = mechanicArenaRadius();
    this.auto?.practiceScene?.update();
    this.presentation.update();
    this.convergenceIngredientCount = null;
    this.terrainPlacementReason = null;
    this.weavePlacement = null;
    const customPreview = this.selected === 'convergence' && (this.selectedUid ?? P.convergence.uid) === this.convergencePreviewUid && this.convergencePreview;
    const terrainPreview = this.selected === 'worldshape' && this.worldshapePreview;
    if (this.weavePreview) this.weavePreview.visible = false;
    this.preview.visible = !!this.selected && this.selected !== 'weave' && !customPreview && !terrainPreview;
    if (this.worldshapePreview) this.worldshapePreview.visible = false;
    if (this.convergencePreview) this.convergencePreview.visible = !!customPreview;
    if (this.selected) {
      this.ray.setFromCamera(this.pointer, this.app.camera);
      if (this.ray.ray.intersectPlane(this.plane, this.target)) {
        const p = MECHANIC_VARIANTS[this.selectedUid] ?? P[this.selected],
          origin = this.app.character.position;
        const delta = this.target.clone().sub(origin).setY(0);
        delta.clampLength(0, p.range);
        this.preview.position.copy(origin).add(delta).setY(0.06);
        if (terrainPreview) {
          terrainPreview.visible = true;
          terrainPreview.position.copy(this.preview.position);
          terrainPreview.rotation.y = delta.lengthSq() < 1e-6 ? 0 : Math.atan2(delta.x, delta.z);
          const yaw = terrainPreview.rotation.y;
          const { reason } = this.systems.worldshape.placement({
            family: 'worldshape', uid: p.uid, position: terrainPreview.position.toArray(),
            direction: [Math.sin(yaw), 0, Math.cos(yaw)]
          });
          this.terrainPlacementReason = reason;
          terrainPreview.userData.blocked.visible = !!reason;
        }
        if (this.selected === 'weave') {
          const position = [this.preview.position.x, 0, this.preview.position.z];
          const placement = this.systems.weave.placement({ family: 'weave', uid: p.uid, ownerId: 'caster', position });
          this.weavePlacement = placement;
          this.weavePreview.aim(position, p, placement);
        }
        if (customPreview) {
          this.convergencePreview.position.copy(this.preview.position);
          this.convergencePreview.rotation.y = Math.atan2(delta.x, delta.z);
          const resolveTick = this.systems.m.tick + this.systems.t(p.anticipation);
          this.convergenceIngredientCount = this.systems.convergence.ingredients(p, this.preview.position.toArray(), resolveTick).length;
          this.convergencePreview.userData.setIngredientCount(this.convergenceIngredientCount);
        }
        if (['stance', 'counter'].includes(this.selected)) this.preview.position.copy(origin);
        this.preview.scale.setScalar(p.radius ?? 0.7);
      } else {
        this.preview.visible = this.selected === 'stance' || this.selected === 'counter';
        if (this.preview.visible) {
          this.preview.position.copy(this.app.character.position);
          this.preview.scale.setScalar(0.7);
        }
        if (customPreview) customPreview.visible = false;
      }
    }
    this.controls.update();
  }
  clear() {
    this.auto?.cancel();
    this.synth?.clear();
    this.lastTerrainAudio = undefined;
    this.systems.reset();
    this.presentation.clear();
    this.threats = [];
    this.drillCounterUid = null;
    this.selected = null;
    this.selectedUid = null;
    // PackAdapter returns immediately after disabling UCSM, so hide these
    // here rather than relying on another presentation update.
    this.preview.visible = false;
    if (this.weavePreview) this.weavePreview.visible = false;
    if (this.convergencePreview) this.convergencePreview.visible = false;
    if (this.worldshapePreview) this.worldshapePreview.visible = false;
  }
  dispose() {
    this.clear();
    this.controls.dispose();
    this.presentation.dispose();
    this.weavePreview.dispose();
    this.app.scene.remove(this.preview);
    this.worldshapePreview?.removeFromParent();
    if (this.convergencePreview) {
      this.app.scene.remove(this.convergencePreview);
      this.convergencePreview.userData.dispose();
      this.convergencePreview = null;
    }
    this.app.canvas.removeEventListener('pointermove', this.onMove);
    this.app.canvas.removeEventListener('pointerdown', this.onPointer, true);
    void this.audio?.close();
  }
}
