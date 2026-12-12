import { Vector3 } from 'three';
import { CosmicStars, CosmicMode, cosmicColors, makeBasis } from './CosmicKit.js';
import { StarBody } from './CosmicForms.js';

/**
 * COSMIC SIGNATURE — the stars-and-dust layer a zone cast carries.
 *
 * One object a cast adds to its group and drives with a single `update` per
 * frame from its own pose (centre, radius, height, open/fade) and its own
 * settings block (the `cosmic*` keys from `COSMIC_SETTINGS`). Which pieces it
 * builds is the cast's choice:
 *
 *   dust    a dark nebula disc on the floor (normal blending: it is the dark
 *           deep tone of the ramp, so the stars have something to sit in)
 *   galaxy  two spiral arms of stars, tilted toward the camera, turning with
 *           differential rotation
 *   helix   a double helix of stars climbing the cast's height
 *   shell   stars on a dome that opens over the zone
 *   star    a granulated plasma star with corona and diffraction flare
 *
 * Cast-local to the cosmic element; shared engine helpers are untouched.
 */

const _basis = makeBasis();
const _c = new Vector3();
const _p = new Vector3();
const _colors = {};
const _starColors = { hot: '#fff', body: '#fff', rim: '#fff', deep: '#fff' };

export class CosmicSignature {
  /**
   * @param {{galaxy?: boolean, helix?: boolean, shell?: boolean, dust?: boolean, star?: boolean,
   *          starColors?: {hot:string, body:string, rim:string, deep:string}, seed?: number}} [layout]
   */
  constructor(layout = {}) {
    this.layout = layout;
    const seed = layout.seed ?? 11;
    this.parts = [];
    if (layout.dust) this.dust = this._add(new CosmicStars({ capacity: 70, kind: 'nebula', mode: CosmicMode.GALAXY, seed: seed + 1 }));
    if (layout.galaxy) this.galaxy = this._add(new CosmicStars({ capacity: 900, mode: CosmicMode.GALAXY, seed: seed + 2 }));
    if (layout.helix) this.helix = this._add(new CosmicStars({ capacity: 700, mode: CosmicMode.HELIX, seed: seed + 3 }));
    if (layout.shell) this.shell = this._add(new CosmicStars({ capacity: 800, mode: CosmicMode.SHELL, seed: seed + 4 }));
    if (layout.star) {
      this.star = new StarBody();
      if (layout.starColors) this._starColors = layout.starColors;
    }
    this._starColors = layout.starColors ?? null;
  }

  _add(stars) {
    this.parts.push(stars);
    return stars;
  }

  addTo(group) {
    for (const p of this.parts) group.add(p.mesh);
    this.star?.addTo(group);
  }

  /**
   * @param {{center: Vector3, radius: number, height: number, open: number, fade: number, spin: number,
   *          shift?: number, camera?: Vector3}} s  pose (open 0..1 grows the field, fade 0..1 is the exit)
   * @param {object} c the cast's settings block (cosmic* keys)
   * @param {object} g settings.global
   */
  update(s, c, g) {
    const fade = Math.max(0, Math.min(1, s.fade));
    const open = Math.max(0, Math.min(1, s.open));
    const k = fade * (open > 0.001 ? 1 : 0);
    const spread = c.cosmicSpread;
    const R = Math.max(0.2, s.radius) * spread;
    const colors = cosmicColors(c, _colors);
    // Disc basis: up tilted toward the camera (world +Z toward the viewer's side)
    const t = c.cosmicTilt;
    _basis.y.set(0, Math.cos(t), Math.sin(t)).normalize();
    _basis.x.set(1, 0, 0);
    _basis.z.crossVectors(_basis.x, _basis.y).normalize();
    _c.copy(s.center);
    _c.y += c.cosmicLift;
    const n = c.cosmicStars * g.particleCount;
    const shift = Math.max(s.shift ?? 0, c.cosmicShift);
    if (this.dust) {
      this.dust.update({
        mode: CosmicMode.GALAXY,
        center: _c,
        basis: _basis,
        extent: [R * 1.05, 0.5, 0.2],
        size: Math.max(0.5, R * 0.34),
        spin: s.spin * c.cosmicSpin * 0.6,
        twist: 4.2,
        open,
        count: 70,
        opacity: c.cosmicDust * 0.55 * k * g.opacity,
        shift: shift * 0.5,
        colors
      });
    }
    if (this.galaxy) {
      this.galaxy.update({
        mode: CosmicMode.GALAXY,
        center: _c,
        basis: _basis,
        extent: [R, Math.max(0.2, s.height * 0.12), 0.2],
        size: c.cosmicSize,
        spin: s.spin * c.cosmicSpin,
        twist: 5.2,
        open,
        count: n * 0.65,
        opacity: c.cosmicBright * k * g.opacity,
        shift,
        colors
      });
    }
    if (this.helix) {
      _p.copy(s.center);
      _basis.x.set(1, 0, 0);
      _basis.y.set(0, 1, 0);
      _basis.z.set(0, 0, 1);
      this.helix.update({
        mode: CosmicMode.HELIX,
        center: _p,
        basis: _basis,
        extent: [Math.max(0.3, Math.min(R * 0.42, s.height * 0.3)), Math.max(0.5, s.height), 0.3],
        size: c.cosmicSize * 1.15,
        spin: s.spin * c.cosmicSpin * 1.4,
        twist: 17,
        open,
        count: n * 0.55,
        opacity: c.cosmicBright * k * g.opacity,
        shift,
        colors
      });
    }
    if (this.shell) {
      _basis.x.set(1, 0, 0);
      _basis.y.set(0, 1, 0);
      _basis.z.set(0, 0, 1);
      this.shell.update({
        mode: CosmicMode.SHELL,
        center: s.center,
        basis: _basis,
        extent: [R, Math.max(0.5, s.height), 0.2],
        half: true,
        size: c.cosmicSize,
        spin: s.spin * c.cosmicSpin,
        open,
        count: n * 0.8,
        opacity: c.cosmicBright * k * g.opacity,
        shift,
        colors
      });
    }
    if (this.star) {
      const col = this._starColors;
      _p.copy(s.center);
      _p.y += s.starHeight ?? Math.max(0.6, s.height * 0.5);
      this.star.update({
        position: _p,
        radius: c.cosmicStarRadius * (0.35 + 0.65 * open) * (1 + 0.04 * Math.sin(s.spin * 6)),
        opacity: k * g.opacity,
        heat: 0.9 + 0.2 * c.cosmicStarGlow,
        pulse: 0.03 * Math.sin(s.spin * 5),
        corona: c.cosmicStarGlow,
        flare: c.cosmicStarGlow,
        dissolve: 0,
        colors: col ?? undefined
      });
    }
  }

  hide() {
    for (const p of this.parts) p.hide();
    this.star?.hide();
  }

  dispose() {
    for (const p of this.parts) p.dispose();
    this.star?.dispose();
  }
}

export { _starColors as __unused };
