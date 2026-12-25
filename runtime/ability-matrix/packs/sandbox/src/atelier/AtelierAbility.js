import { Color, Group, Vector3 } from 'three';
import { atelierBalance } from '../core/secondPolish.js';
import { frame } from '../core/FrameUniforms.js';
import { createMotionRig } from '../abilities/motion/MotionKit.js';
import { motionSpec } from '../abilities/motion/MotionBind.js';
import { getColor } from '../utils/color.js';
import { ImpactRelief } from './strokes/ImpactRelief.js';
import { ContactVolume } from './strokes/ContactVolume.js';
import { AtelierGroundField } from './strokes/AtelierGroundField.js';
import { finishFor } from './strokes/finishes.js';
import { Gesture } from './strokes/Gesture.js';
import { paths } from './strokes/paths.js';
import { ContactLight } from './ContactLight.js';
import { Ability, AbilityPhase } from '../abilities/Ability.js';
import { settings } from '../config/settings.js';
import { createForceImpact } from '../abilities/force-identity/ForceImpact.js';
import { installVoidIdentity } from '../abilities/void-identity/VoidRigs.js';
import { ExpansionAtmosphere } from '../abilities/expansion-2026/ExpansionAtmosphere.js';

const ELEMENT_PARTICLE_SHAPE = {
  fire: 'SOFT', frost: 'CHIP', storm: 'STREAK', water: 'DROPLET', earth: 'CHIP',
  crystal: 'CHIP', wind: 'STREAK', sound: 'RING', nature: 'LEAF', poison: 'SMOKE',
  light: 'STREAK', holy: 'SOFT', cosmic: 'SOFT', gravity: 'STREAK', shadow: 'SMOKE',
  void: 'CHIP', blood: 'DROPLET', arcane: 'SOFT', illusion: 'LEAF', time: 'RING',
  motion: 'STREAK', tech: 'STREAK', force: 'STREAK'
};

// Art is authored in metres in a local frame. The same transform places its
// visible contact and its hit volume in the arena, including rotated casts.
export function abilityFor(spell) {
  return class AtelierAbility extends Ability {
    constructor(context) {
      super(spell.id, context);
      this.group.matrixAutoUpdate = true;
      const balance = atelierBalance[spell.id];
      // Fit tall props without changing the cast plane or the hit volume.
      const artRoot = balance?.[3] ? new Group() : this.group;
      if (artRoot !== this.group) {
        artRoot.scale.y = balance[3];
        this.group.add(artRoot);
      }
      this.art = spell.build(artRoot);
      this.gesture = paths[spell.id] ? new Gesture(this.group, spell) : null;
      this.relief = this.gesture ? new ImpactRelief(this.group, spell) : null;
      this.contactVolume = this.gesture ? new ContactVolume(this.group, spell) : null;
      this.groundField = new AtelierGroundField(this.group, spell);
      this.contactLight = new ContactLight(context, spell);
      if (balance) this.contactLight.contactScale *= balance[2];
      const [crust, face, tip] = finishFor(spell);
      this.atelierFx = new ExpansionAtmosphere(context, `atelier-${spell.element}`, {
        colors: [tip, face, crust, crust],
        shape: ELEMENT_PARTICLE_SHAPE[spell.element] ?? 'SOFT',
        rate: balance ? 28 * balance[2] : 28,
        speed: 1.55,
        size: 0.2,
        life: 0.95,
        radius: Math.max(0.55, (spell.radius ?? 2.2) * 0.32),
      });
      this.strikePoint = new Vector3();
      this.lightPoint = new Vector3();
      this.struck = new Map();
      this.targets = [];
      this.contacts = [];
      this.contactCount = 0;
      this.strike = this._strike.bind(this);
      // Force identity: a Force blow lands as a shock front, fracture star and thrown slabs.
      this.forceImpact = null;
      // Void identity: the art already reads as black hollow forms; add the void's torn floor and air.
      if (spell.element === 'void') installVoidIdentity(this, 'ground', {
        keepOriginal: true, timeline: 'age', inverseParent: true,
        radius: spell.radius * .76, cast: spell.cast, seed: spell.id.length,
        squash: spell.id === 'oubliette-reel' ? .55 : 1,
        yaw: spell.id === 'oubliette-reel' ? .48 : 0
      });
      // Motion identity: low speed streaks along the heading and a scuffed skid
      // lane (or swept arcs for a zone), drawn in world space over the art.
      this.motionRig = null;
      if (spell.element === 'motion') {
        this.motionRig = createMotionRig({ ghosts: 0, streaks: 56 });
        this.motionSpec = motionSpec();
        const acc = new Color(spell.accent || '#ffaa73');
        const pale = acc.clone().lerp(new Color('#ffffff'), 0.55).getStyle();
        const deep = acc.clone().multiplyScalar(0.18).getStyle();
        this.motionSpec.ramp = ['#ffffff', pale, acc.getStyle(), deep];
        this.motionHolder = new Group();
        this.motionHolder.matrixAutoUpdate = false;
        this.motionHolder.add(this.motionRig.group);
        this.group.add(this.motionHolder);
      }
      if (spell.element === 'force') {
        this.contactX = 0;
        this.contactZ = 0;
        this.forceImpact = createForceImpact(this, {
          hot: '#ffe2c8', mid: '#e8743a', deep: '#241626', shard: '#4a4458', dust: '#4e4650',
          gather: false,
          life: (c) => c.duration - c.age,
          radius: () => Math.max(2.2, spell.radius * 0.9),
          focus: (c, out) => (c.contacted ? out.set(c.contactX, 0, c.contactZ) : out.copy(c.position))
        });
        // The art group is scaled and turned into the cast frame; the layer works in world space.
        this.forceImpact.group.matrixAutoUpdate = false;
        this.group.add(this.forceImpact.group);
      }
    }

    // The stroke and its ground field already draw the wake and landing.
    get hasAuthoredContactEffects() { return true; }

    get handlesOwnHits() { return true; }

    onSpawn() {
      this.forceImpact?.reset();
      this.motionRig?.reset();
      this.fullReach = this.length;
      this.contactLight.reset();
      this.contactVolume?.reset();
      this.relief?.reset();
      this.groundField.reset();
      this.atelierFx.reset();
      this.gesture?.reset(this.length, this.contactLight.reduced);
      this.contacted = false;
      this.struck.clear();
      this.contactCount = 0;
      this.duration = Math.max(0.2, Math.min(12, this.config.lifetime * settings.global.lifetime));
      this.scale = spell.cast === 'zone' ? this.config.zoneRadius / spell.radius : 1;
      this.scale = Math.max(0.1, Math.min(4, this.scale));
      this.group.scale.setScalar(this.scale);
      this.group.rotation.y = Math.atan2(this.direction.x, this.direction.z);
      this.pointAt(spell.cast === 'zone' ? 1 : 0, this.group.position);
      this.group.updateMatrix();
      spell.update(this.art, 0, this.length, this.strike);
    }

    _strike(key, x, z, radius) {
      if (!this.contacted) {
        this.contactX = this.group.position.x + (this.direction.z * x + this.direction.x * z) * this.scale;
        this.contactZ = this.group.position.z + (this.direction.z * z - this.direction.x * x) * this.scale;
      }
      this.contacted = true;
      if (!this.contactLight.reduced) this.relief?.strike(this.age, x, z, radius);
      this.groundField.strike(this.age, x, z, radius);
      const dx = this.direction.x, dz = this.direction.z;
      const wx = this.group.position.x + (dz * x + dx * z) * this.scale;
      const wz = this.group.position.z + (dz * z - dx * x) * this.scale;
      const r = radius * this.scale;
      if (this.contactLight.stamp(this.age, wx, wz, r)) {
        this.lightBoost = 1.25;
        this.contactVolume?.strike(this.age, x, z, radius);
        this.strikePoint.set(wx, 0.25, wz);
        // ContactLight already stamped this site. A second generic shockwave
        // and sphere here would accumulate over every moving contact.
        this.atelierFx.burst(this.strikePoint, 12, {
          radius: Math.max(0.25, r * 0.35), speed: 2.6, size: 0.16, life: 0.53, spread: 1.05
        });
        this.ctx.shake?.add?.(0.12 * settings.global.explosionIntensity);
      }
      if (this.ctx.expansionOwnerId) {
        const disc = this.contacts[this.contactCount] ??= {};
        Object.assign(disc, { x: wx, z: wz, r });
        this.contactCount++;
      }
      const field = this.ctx.dummies;
      if (!field) return;
      field.findTargets(wx, wz, r, this.targets);
      let seen = this.struck.get(key);
      if (!seen) this.struck.set(key, seen = new Set());
      const hit = settings.dummies.hit;
      for (const body of this.targets) {
        if (seen.has(body) || body.immuneTo?.(this)) continue;
        if (!hit.enabled && !field.slots.some(slot => slot.external && slot.dummy === body)) continue;
        seen.add(body);
        this.contactLight.bodyContact(this.age, body.position, r);
        const sx = body.position.x - wx, sz = body.position.z - wz;
        const d = Math.hypot(sx, sz);
        body.kill(d > 0.001 ? sx / d : dx, d > 0.001 ? sz / d : dz, hit);
      }
    }

    touchesBody(body) {
      for (let i = 0; i < this.contactCount; i++) {
        const p = this.contacts[i];
        if (Math.hypot(p.x - body.x, p.z - body.z) <= p.r + body.r) return true;
      }
      return false;
    }

    // The combat adapter wraps advance to apply wind-draft speed and mirror
    // reflections. Keep choreography and contact on that same flight clock.
    advance(dt) {
      this.age = Math.min(this.duration, this.age + dt);
      const travelled = Math.min(1, this.age / (0.8 * this.duration)) * this.fullReach;
      this.front = Math.max(0, travelled - (this.fullReach - this.length));
      this.u = Math.min(1, this.front / this.length);
      this.pointAt(spell.cast === 'zone' ? 1 : this.u, this.position);
      return this.u >= 1;
    }

    update(dt) {
      if (!this.isActive || dt <= 0) return;
      this.contactCount = 0;
      const duration = Math.min(this.duration - this.age, dt * settings.global.speed);
      const steps = Math.ceil(duration * 60);
      for (let i = 0; i < steps && this.age < this.duration; i++) {
        this.advance(duration / steps);
        if (this.length < this.fullReach) {
          // The mirror changed the origin and heading mid-cast. Retain the
          // original local animation coordinates at the point of reflection.
          this.group.position.copy(this.origin).addScaledVector(this.direction, this.length - this.fullReach);
          this.group.rotation.y = Math.atan2(this.direction.x, this.direction.z);
          this.group.updateMatrix();
        }
        const t = this.age / this.duration;
        spell.update(this.art, t, this.fullReach, this.strike);
        this.phase = t >= 0.88 ? AbilityPhase.FADE : this.contacted ? AbilityPhase.IMPACT : AbilityPhase.TRAVEL;
        if (spell.cast === 'zone' && this.contacted) this.u = 1;
      }
      const t = this.age / this.duration;
      this.gesture?.update(t);
      this.contactVolume?.update(this.age);
      this.relief?.update(this.age, t);
      this.groundField.update(this.age, t, this.fullReach, this.contactLight.reduced);
      // A light on the floor plane contributes almost nothing to its diffuse
      // surface. Carry it with the visible stroke, then light the actual bank,
      // doorway or landing site. Gameplay keeps its original horizontal front.
      if (this.gesture?.lightPoint(t, this.lightPoint)) {
        this.lightPoint.applyMatrix4(this.group.matrix);
      } else {
        this.lightPoint.copy(this.position);
      }
      if (this.contactLight.last >= 0) {
        const weight = Math.max(0, 1 - (this.age - this.contactLight.last) / 0.42);
        this.lightPoint.lerp(this.contactLight.point, weight * weight);
      }
      this.lightPoint.y = Math.max(0.65, this.lightPoint.y);
      if (!this.contactLight.reduced) this.atelierFx.update(dt, this.lightPoint, 1 - t * 0.65);
      if (this.light) {
        const { lightColor, lightIntensity, lightRadius } = this.config;
        const radiance = lightIntensity * Math.sin(Math.PI * t) * this.lightShimmer();
        this.ctx.lights.set(this.light, this.lightPoint, getColor(lightColor),
          radiance + this.lightBoost * Math.min(1, lightIntensity), lightRadius * (1 + this.lightBoost * 0.02), dt);
        this.lightBoost = Math.max(0, this.lightBoost - (4.5 * this.lightBoost + 0.5) * dt);
      }
      if (this.motionRig) this._motionOverlay(dt, t);
      if (this.forceImpact) {
        this.forceImpact.update(this, dt);
        this.forceImpact.group.matrix.copy(this.group.matrix).invert();
        this.forceImpact.group.matrixWorldNeedsUpdate = true;
      }
      if (this.duration - this.age < 1e-9) this.phase = AbilityPhase.DONE;
    }

    _motionOverlay(dt, t) {
      const ms = this.motionSpec;
      const g = settings.global;
      ms.glow = g.glow;
      ms.opacity = g.opacity;
      const zone = spell.cast === 'zone';
      const tail = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1;
      const sk = ms.streak;
      sk.follow = false;
      sk.flat = true;
      sk.heat = 1;
      sk.width = 0.06;
      sk.rise = 0.55;
      sk.lift = 0;
      const kd = ms.skid;
      const kr = ms.skid2;
      ms.ghost.on = false;
      const radius = Math.max(1, spell.radius * this.scale);
      if (zone) {
        sk.on = this.isActive;
        sk.strength = tail * Math.min(1, t * 5);
        sk.len = 2.4;
        sk.spread = radius;
        sk.orbit = { dir: 1, speed: 3.4, cy: 0.35, cx: this.position.x, cz: this.position.z, radius: radius * 0.95 };
        kd.on = false;
        kr.on = this.isActive && t > 0.1;
        kr.mode = 1;
        kr.lanes = 8;
        kr.x = this.position.x;
        kr.z = this.position.z;
        kr.radius = radius * 1.02;
        kr.reveal = Math.min(1.04, t * 2.2);
        kr.fade = tail;
        kr.heat = Math.max(0, 1 - t * 0.8);
      } else {
        const moving = this.u < 1;
        sk.on = this.isActive;
        sk.strength = tail * (moving ? 1 : 0.55);
        sk.orbit = null;
        sk.len = 4.4;
        sk.spread = Math.max(1.1, spell.radius * this.scale * 0.8);
        sk.ox = this.position.x;
        sk.oy = Math.max(0.35, this.position.y + 0.5);
        sk.oz = this.position.z;
        sk.dx = this.direction.x;
        sk.dy = 0;
        sk.dz = this.direction.z;
        kd.on = this.isActive;
        kd.mode = 0;
        kd.x = this.origin.x;
        kd.z = this.origin.z;
        kd.dx = this.direction.x;
        kd.dz = this.direction.z;
        kd.length = Math.max(0.5, this.length);
        kd.width = Math.max(1.6, spell.radius * this.scale * 1.2);
        kd.lanes = 11;
        kd.reveal = Math.min(1.04, this.u * 1.04);
        kd.fade = tail;
        kd.heat = 1 - t * 0.5;
        kr.on = false;
      }
      this.motionHolder.matrix.copy(this.group.matrix).invert();
      this.motionHolder.matrixWorldNeedsUpdate = true;
      this.motionRig.update(frame.uDelta.value, ms);
    }

    onDestroy() {
      this.struck.clear();
      this.targets.length = this.contactCount = 0;
    }

    dispose({ keepSharedGeometry = false } = {}) {
      this.motionRig?.dispose();
      const resources = new Set();
      this.group.traverse(o => {
        if (o.isInstancedMesh) o.dispose(); // Release per-instance buffers too.
        if (o.geometry && !(keepSharedGeometry && o.userData.sharedAtelierGeometry)) resources.add(o.geometry);
        for (const material of [].concat(o.material ?? [])) resources.add(material);
      });
      for (const resource of resources) resource.dispose();
      super.dispose();
    }
  };
}
