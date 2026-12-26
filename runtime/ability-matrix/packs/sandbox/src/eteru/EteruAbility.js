import { actionOf } from '../../../../presets/eteru/gameplay.js';
import { Ability } from '../abilities/Ability.js';
import { settings } from '../config/settings.js';

// Keep authored playback and the combat front on the same simulation clock.
// No effect gets its own RAF, canvas, camera or independent damage loop.
export class EteruAbility extends Ability {
  constructor(row, ctx, makeVisual) {
    super(row.id, ctx);
    this.row = row;
    this.eteruAction = actionOf(row);
    this.makeVisual = makeVisual;
  }

  get hasAuthoredContactEffects() { return true; }
  get handlesOwnHits() {
    // Floor imprints and buffs never kill a dummy by passing near it. Strikes
    // close their hit window before the visual tail can hit a respawned body.
    return this.row.role !== 'attack' || this.impactTime > 0.16 || this.fadeTime > 0;
  }
  get impactDuration() { return this.tail * 0.82; }
  get fadeDuration() { return this.tail * 0.18; }

  onSpawn() {
    this.duration = Math.max(0.25, this.config.lifetime * settings.global.lifetime);
    this.self = this.row.cast === 'self';
    this.line = this.row.cast === 'line';
    this.reduced = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.fx = this.makeVisual({ budget: this.ctx.budget, reducedMotion: this.reduced, mobile: !!globalThis.matchMedia?.('(pointer: coarse)').matches });
    this.group.add(this.fx.group);
    if (!this.group.parent) this.ctx.scene.add(this.group);
    this.spans = this.line && this.fx.alignSpan?.(this.length / this.config.scale);
    const scale = this.config.scale * (this.row.cast === 'zone' ? this.config.zoneRadius / this.row.zoneRadius : 1);
    this.group.scale.setScalar(scale);
    this.group.rotation.y = Math.atan2(this.direction.x, this.direction.z);
    this.lead = this.line ? (this.spans ? this.fx.impactFraction : 0.46) : this.self ? 0 : (this.row.contact ?? 0.16);
    this.tail = Math.max(0.2, this.duration * (1 - this.lead));
    this.draw(0);
  }

  draw(fraction) {
    if (this.self) this.group.position.copy(this.ctx.character.position);
    else if (!this.line) this.pointAt(1, this.group.position);
    else if (this.spans) this.group.position.copy(this.origin);
    else this.group.position.copy(this.position);
    // Pin the rear of continuous beams at the hand. Their front follows
    // the real travel clock, including casts shortened by a collision.
    if (this.fx.beamWidth) {
      const reach = this.origin.distanceTo(this.group.position);
      this.fx.fitBeam(reach / this.group.scale.x);
      this.group.position.copy(this.origin);
    }
    this.group.updateMatrix();
    this.fx.update(Math.min(1, fraction) * this.fx.duration);
  }

  onTravel() { this.draw(this.lead * this.u); }
  onImpact() {
    if (!this.reduced) this.lightBoost = this.row.ultimate ? 5 : 1;
  }
  onFade() {
    this.draw(this.lead + (1 - this.lead) * (this.impactTime + this.fadeTime) / this.tail);
  }
  onDestroy() {
    if (this.fx) {
      this.group.remove(this.fx.group);
      if (this.ctx.retireVisual) this.ctx.retireVisual(this.fx);
      else this.fx.dispose();
      this.fx = null;
    }
    // Dormant pools must not add thousands of nodes to scene traversal.
    this.group.removeFromParent();
  }
}
