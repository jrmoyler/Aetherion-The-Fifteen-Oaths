/**
 * What a VFX Shots spell does to a body, drawn on the sandbox's own bodies.
 *
 * In their own repos the shots dress three scripted mannequins (`world/
 * Dummies.js`): a chrome coat that drips, frost that climbs from the feet, a
 * burn that chars the side facing the blast, veins, lightning tremor, a
 * holographic scan, a pale soul-drain, glowing cracks, a tint, a rim and a hit
 * flash. The sandbox has one set of bodies for every pack, so those statuses
 * are drawn here as a skin over whichever sandbox dummies the shot has picked
 * as its 'back', 'left' and 'right' (see ShotDummies): a TSL material on the
 * depth proxy that already shares the body's geometry and skeleton in the
 * WebGPU layer. It follows the body standing, frozen or falling as a ragdoll.
 *
 * The status keys, their 0..1 amounts and their options are the packs' own
 * (`Dummies#setStatus`, `setTint`, `setRim`, `hit`), so every call a spell
 * makes lands on the body unchanged. Output is premultiplied: the solid
 * statuses (frost, coat, char) cover, the lit ones (veins, sparks, rim, flash)
 * add.
 */
import { NodeMaterial, Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from 'three/webgpu';
import {
  Fn,
  uniform,
  vec3,
  vec4,
  float,
  positionWorld,
  normalView,
  positionViewDirection,
  abs,
  dot,
  pow,
  sin,
  mix,
  clamp,
  smoothstep,
  saturate,
  time,
  mx_noise_float
} from 'three/tsl';

/** Body height the climbing statuses are measured against, metres. */
const BODY_HEIGHT = 1.8;

const KEYS = ['frost', 'burn', 'coat', 'veins', 'electric', 'holo', 'drain', 'crack'];

export class StatusSkin {
  constructor() {
    const c = (hex) => uniform(new Color(hex));
    this.u = {
      tint: uniform(0), tintColor: c('#ffffff'),
      rim: uniform(0), rimColor: c('#ffffff'),
      flash: uniform(0), flashColor: c('#ffffff'),
      frost: uniform(0), frostColor: c('#bfe8ff'),
      burn: uniform(0), burnGlow: uniform(0), burnColor: c('#ff6a1a'),
      coat: uniform(0), coatColor: c('#c8ccd4'), coatMetal: uniform(0.9),
      veins: uniform(0), veinColor: c('#9dff6a'), veinGlow: uniform(1),
      electric: uniform(0), electricColor: c('#9fd0ff'),
      holo: uniform(0), holoColor: c('#5ff6ff'),
      drain: uniform(0), drainColor: c('#cfd8ff'),
      crack: uniform(0), crackColor: c('#ffb040'), crackGlow: uniform(1), crackScale: uniform(5.4),
      sag: uniform(0)
    };
    this.material = this._build();
  }

  _build() {
    const u = this.u;
    const material = new NodeMaterial();
    material.name = 'ShotStatusSkin';
    material.transparent = true;
    material.depthWrite = true;
    material.blending = CustomBlending;
    material.blendSrc = OneFactor;
    material.blendDst = OneMinusSrcAlphaFactor;
    material.blendSrcAlpha = OneFactor;
    material.blendDstAlpha = OneMinusSrcAlphaFactor;
    material.fog = false;
    material.lights = false;

    material.fragmentNode = Fn(() => {
      const p = positionWorld;
      const h = p.y.div(BODY_HEIGHT);
      const facing = abs(dot(normalView, positionViewDirection));
      const fres = pow(float(1).sub(facing), 2.4);
      const n1 = mx_noise_float(p.mul(6.0));
      const n2 = mx_noise_float(p.mul(17.0).add(3.1));

      const col = vec3(0).toVar();
      const a = float(0).toVar();
      const emit = vec3(0).toVar();
      // Premultiplied "over": the new layer covers what is under it by `k`.
      const over = (rgb, k) => {
        const kk = saturate(k);
        col.assign(col.mul(float(1).sub(kk)).add(rgb.mul(kk)));
        a.assign(a.add(kk.mul(float(1).sub(a))));
      };

      // Tint and drain: a wash of colour over the whole body.
      over(u.tintColor.mul(0.85), u.tint.mul(0.55));
      over(mix(u.drainColor, vec3(0.92), 0.35), u.drain.mul(0.5));

      // Coat: a liquid or dust shell — sheen at grazing angles, broken up a little.
      const coatSheen = u.coatColor.mul(mix(float(0.55), float(0.2), u.coatMetal).add(fres.mul(1.6)).add(n2.mul(0.12)));
      over(coatSheen, u.coat.mul(0.92));

      // Frost: an icy crust climbing from the feet, with sparkle.
      const frostLine = u.frost.mul(1.15).sub(h).add(n1.mul(0.07));
      const frostMask = smoothstep(0.0, 0.06, frostLine).mul(smoothstep(0.0, 0.02, u.frost));
      const crust = mix(u.frostColor, vec3(1.0), saturate(n2.mul(0.5).add(0.5)).mul(0.6));
      over(crust.mul(1.1), frostMask.mul(0.88));
      emit.addAssign(vec3(0.85, 0.95, 1.0).mul(pow(saturate(n2), 14.0)).mul(frostMask).mul(2.2));

      // Burn: soot, then ember cracks that glow with the burn's own heat.
      over(vec3(0.03, 0.022, 0.016), u.burn.mul(0.78).mul(smoothstep(-0.4, 0.4, n1.add(u.burn.mul(1.6)).sub(0.6))));
      const ember = pow(saturate(float(1).sub(abs(n1))), 9.0);
      emit.addAssign(u.burnColor.mul(ember).mul(u.burn).mul(u.burnGlow).mul(3.2));

      // Veins: branching light climbing the body.
      const veinNoise = mx_noise_float(p.mul(vec3(3.2, 1.3, 3.2)).add(7.0));
      const veinLines = pow(saturate(float(1).sub(abs(veinNoise))), 18.0);
      const veinReach = smoothstep(0.0, 0.08, u.veins.mul(1.15).sub(h));
      emit.addAssign(u.veinColor.mul(veinLines).mul(veinReach).mul(u.veinGlow).mul(2.4));

      // Electric: flickering filaments.
      const arc = mx_noise_float(p.mul(9.0).add(vec3(0, time.mul(23.0), time.mul(7.0))));
      const filament = pow(saturate(float(1).sub(abs(arc))), 32.0);
      const flicker = sin(time.mul(61.0)).mul(0.25).add(0.75);
      emit.addAssign(u.electricColor.mul(filament).mul(u.electric).mul(flicker).mul(4.5));

      // Holo: Fresnel plus scanlines.
      const scan = sin(p.y.mul(90.0).sub(time.mul(6.0))).mul(0.5).add(0.5);
      emit.addAssign(u.holoColor.mul(fres.mul(1.5).add(scan.mul(0.3))).mul(u.holo));
      a.assign(a.add(u.holo.mul(0.12).mul(float(1).sub(a))));

      // Crack: generic glowing damage.
      const crackNoise = mx_noise_float(p.mul(u.crackScale));
      const crackLines = pow(saturate(float(1).sub(abs(crackNoise))), 26.0);
      emit.addAssign(u.crackColor.mul(crackLines).mul(u.crack).mul(u.crackGlow).mul(3.0));

      // Rim and hit flash.
      emit.addAssign(u.rimColor.mul(fres).mul(u.rim));
      emit.addAssign(u.flashColor.mul(u.flash).mul(fres.mul(0.6).add(0.4)));

      return vec4(col.add(emit), clamp(a, 0.0, 1.0));
    })();
    return material;
  }

  setColor(node, value) {
    if (value === undefined || value === null) return;
    if (value.isColor) node.value.copy(value);
    else node.value.set(value);
  }

  /** `Dummies#setStatus(name, key, amount, opts)` */
  setStatus(key, amount, opts = null) {
    if (!KEYS.includes(key)) return;
    const u = this.u;
    const amt = Math.min(1, Math.max(0, Number(amount) || 0));
    switch (key) {
      case 'frost':
        u.frost.value = amt;
        this.setColor(u.frostColor, opts?.color);
        break;
      case 'burn':
        u.burn.value = amt;
        u.burnGlow.value = opts?.glow !== undefined ? Math.min(1, Math.max(0, opts.glow)) : amt;
        this.setColor(u.burnColor, opts?.color);
        break;
      case 'coat':
        u.coat.value = amt;
        this.setColor(u.coatColor, opts?.color);
        if (opts?.metalness !== undefined) u.coatMetal.value = Math.min(1, Math.max(0, opts.metalness));
        break;
      case 'veins':
        u.veins.value = amt;
        this.setColor(u.veinColor, opts?.color);
        if (opts?.glow !== undefined) u.veinGlow.value = Math.min(3, Math.max(0, opts.glow));
        break;
      case 'electric':
        u.electric.value = amt;
        this.setColor(u.electricColor, opts?.color);
        break;
      case 'holo':
        u.holo.value = amt;
        this.setColor(u.holoColor, opts?.color);
        break;
      case 'drain':
        u.drain.value = amt;
        this.setColor(u.drainColor, opts?.color);
        break;
      case 'crack':
        u.crack.value = amt;
        this.setColor(u.crackColor, opts?.color);
        if (opts?.glow !== undefined) u.crackGlow.value = Math.min(3, Math.max(0, opts.glow));
        if (opts?.scale !== undefined) u.crackScale.value = Math.min(12, Math.max(1, opts.scale));
        break;
      default:
        break;
    }
  }

  setTint(color, amount = 1) {
    this.setColor(this.u.tintColor, color);
    this.u.tint.value = Math.min(1, Math.max(0, Number(amount) || 0));
  }

  setRim(color, intensity) {
    this.setColor(this.u.rimColor, color);
    this.u.rim.value = Math.max(0, Number(intensity) || 0);
  }

  setFlash(color, intensity) {
    this.setColor(this.u.flashColor, color);
    this.u.flash.value = Math.max(0, intensity);
  }

  reset() {
    const u = this.u;
    for (const key of ['tint', 'rim', 'flash', 'frost', 'burn', 'burnGlow', 'coat', 'veins', 'electric', 'holo', 'drain', 'crack', 'sag']) u[key].value = 0;
    u.veinGlow.value = 1;
    u.crackGlow.value = 1;
    u.crackScale.value = 5.4;
    u.coatMetal.value = 0.9;
  }

  dispose() {
    this.material.dispose();
  }
}
