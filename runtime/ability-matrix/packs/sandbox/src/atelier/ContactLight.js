import { Color, Vector3 } from 'three';
import { ExpansionAtmosphere, prefersReducedMotion } from '../abilities/expansion-2026/ExpansionAtmosphere.js';
import { settings } from '../config/settings.js';
import { BurstMode } from '../effects/BurstSphere.js';
import { DecalType } from '../effects/GroundDecals.js';

// Residue follows the actual contact path. A moving hook leaves a track, while
// a stationary press leaves one print even when collision spans many frames.
const profiles = {
  fire: ['STREAK','SCORCH','#ffb33e'], frost: ['CHIP','FROST','#c4f8ff'],
  storm: ['STREAK','ARC','#dbefff'], water: ['DROPLET','FOAM','#a3ffeb'],
  earth: ['CHIP','CRACK','#dfa477'], crystal: ['CHIP','CRACK','#f4d4ff'],
  wind: ['STREAK','DUSTRING','#cbf8e8'], sound: ['RING','RIPPLE','#f6ffd9'],
  nature: ['LEAF','CRACK','#c4ed8c'], poison: ['BUBBLE','FOAM','#d0fa5e'],
  light: ['STREAK','ARC','#fff6ad'], holy: ['SOFT','SHOCKWAVE','#fff1bd'],
  cosmic: ['SOFT','ARC','#cfa8fe'], gravity: ['CHIP','CRACK','#e2d5b9'],
  shadow: ['SMOKE','SCORCH','#9074cc'], void: ['SMOKE','SHOCKWAVE','#9382d8'],
  blood: ['DROPLET','SCORCH','#ee596d'], arcane: ['STREAK','ARC','#b5adff'],
  illusion: ['BUBBLE','RIPPLE','#ffafdf'], time: ['CHIP','RIPPLE','#f4d2a0'],
  motion: ['STREAK','DUSTRING','#ffb392'], tech: ['CHIP','ARC','#7de9f3'],
  force: ['RING','SHOCKWAVE','#ffd8aa']
};

export class ContactLight {
  constructor(ctx, spell) {
    const [shape, mark, tint] = profiles[spell.element];
    this.ctx = ctx;
    this.footprint = spell.element === 'crystal' ? 0.78 : 1.16;
    this.contactScale = spell.contactScale ?? 1;
    this.mark = DecalType[mark];
    this.burstMode = ({ fire: BurstMode.FIRE, water: BurstMode.WATER, frost: BurstMode.FROST,
      earth: BurstMode.EARTH, storm: BurstMode.STORM, crystal: BurstMode.FROST, blood: BurstMode.WATER,
      nature: BurstMode.EARTH, tech: BurstMode.STORM, arcane: BurstMode.STORM })[spell.element] ?? BurstMode.AIR;
    this.tint = new Color(tint);
    this.accent = new Color(spell.accent);
    this.point = new Vector3();
    // ParticleEngine owns the buffer. All five spells of an element reuse it.
    this.air = new ExpansionAtmosphere(ctx, 'atelier.' + spell.element, {
      shape, colors: [tint, tint, tint, '#382a40']
    });
  }
  reset() {
    this.last = -1;
    this.lastBody = -1;
    this.reduced = prefersReducedMotion();
    this.point.set(Infinity, 0, Infinity);
  }
  stamp(age, x, z, radius) {
    if (age - this.last < (this.reduced ? 0.42 : 0.19)) return false;
    if (Math.hypot(this.point.x - x, this.point.z - z) < 0.6 && age - this.last < 0.65) return false;
    this.last = age;
    this.point.set(x, 0.08, z);
    this.ctx.decals?.spawn(this.mark, this.point, {
      radius: Math.min(1.8, radius * this.footprint * 0.72 * this.contactScale), life: 0.59, intensity: (this.reduced ? 0.28 : 0.47) * this.contactScale,
      width: 0.08, colorA: this.tint, colorB: this.accent
    });
    if (!this.reduced) this.air.burst(this.point, 9 * this.contactScale, { radius: Math.min(1.6, radius * 0.6), speed: 1.9, size: 0.13, life: 0.58 });
    return !this.reduced;
  }

  bodyContact(age, position, radius) {
    if (this.reduced || age - this.lastBody < 0.35) return;
    this.lastBody = age;
    const power = Math.max(0, settings.global.explosionIntensity);
    if (!power) return;
    this.ctx.bursts?.spawn(this.burstMode, position, {
      radius: 0.16, endRadius: Math.min(1.15, radius * 0.72 * this.contactScale), life: 0.3,
      intensity: 0.5 * power * this.contactScale, opacity: 0.26, squash: 0.43,
      colorA: this.tint, colorB: this.accent
    });
  }
}
