import { ReactionTraces } from './ReactionTraces.js';
import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  ShaderMaterial,
  Vector3
} from 'three';
import { noiseGLSL } from '../shaders/lib/noise.glsl.js';
import { sharedUniforms } from '../core/FrameUniforms.js';
import { LAYER } from '../core/Layers.js';
import { BurstMode } from './BurstSphere.js';
import { DecalType } from './GroundDecals.js';
import { lookOf } from '../combat/ucsm/comboPlan.js';
import { VortexLayer } from './ComboVortex.js';
import { PoolLayer } from './ComboPool.js';

/**
 * The four forms that are not a vortex (the vortex has its own file because it
 * is staged). Each layer reads the scene's element set, so the palette and the
 * accents follow whatever has met there. A layer has `form`, `update(dt, S)`,
 * `done` and `dispose(S)`; the scene owns the clock (`S.age`).
 */

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);
const _c = new Color();
const _c2 = new Color();
const _p = new Vector3();
const _d = new Vector3();
const _o = new Object3D();
const _q = new Quaternion();
const _ax = new Vector3();

const env = (age, inT, total, outT) => Math.min(1, age / inT) * (1 - Math.min(1, Math.max(0, (age - (total - outT)) / outT)));
const pick = (S, order) => order.find((e) => S.elements.has(e)) ?? null;

/* ------------------------------------------------------------------ plume */

/** Billowing columns: steam, fumes, flame, blood mist. Particle-driven. */
class PlumeLayer {
  constructor(ctx, S) {
    this.form = 'plume';
    this.ctx = ctx;
    this.t0 = S.age;
    this.total = 5.2;
    this.done = false;
    this.acc = { smoke: 0, flame: 0, ember: 0, glow: 0 };
    this.burst = false;
    this.light = null;
  }

  update(dt, S) {
    const age = S.age - this.t0;
    this.done = age > this.total + 3.0;
    if (this.done) return;
    const { emit, reduced } = this.ctx;
    const e = env(age, 0.45, this.total, 1.3);
    const k = (reduced ? 0.5 : 1) * S.power;
    const R = S.radius;
    const fire = S.elements.has('fire');
    const wet = S.elements.has('water');
    // Fire on water or ice is steam: a pale, billowing column with no flame carpet.
    const steam = fire && (wet || S.elements.has('frost'));
    const flaming = fire && !steam && !S.elements.has('poison');
    // What the body of the cloud is made of.
    const body = pick(S, steam ? ['water', 'frost'] : ['water', 'poison', 'shadow', 'blood', 'frost', 'void']) ?? (fire ? 'fire' : 'earth');
    const accent = S.orderedElements.find((x) => x !== body && x !== 'fire') ?? body;
    const look = lookOf(body);
    const hot = lookOf(accent);
    _p.set(S.x, 0, S.z);

    if (!this.burst) {
      this.burst = true;
      const a = _c.set(lookOf(fire ? 'fire' : body).mid).clone();
      if (!S.framed) this.ctx.app.decals.spawn(DecalType.SHOCKWAVE, _p, { radius: R * 1.5, life: 0.8, width: 0.12, intensity: 1.3, colorA: a, colorB: new Color(hot.hot), height: 0.05 });
      if (flaming) this.releaseScorch = this.ctx.app.decals.spawnOwned(DecalType.SCORCH, _p, { radius: R * 1.05, life: 5.5, intensity: 0.9, colorA: a, colorB: new Color(look.hot), height: 0.03 });
      this.ctx.app.bursts.spawn(flaming ? BurstMode.FIRE : BurstMode.AIR, _p.setY(0.5), { radius: R * 0.25, endRadius: R * (steam ? .82 : 1.4), life: 0.5, intensity: steam ? .48 : 1.0, opacity: steam ? .18 : .6, squash: 0.5, colorA: new Color(look.hot), colorB: new Color(look.mid), colorC: new Color(look.dark) });
      this.ctx.shake(0.2 * S.power, 3, 12);
      for (let i = 0; i < (steam ? 11 : 26); i++) {
        const th = Math.random() * TAU;
        _d.set(Math.cos(th), 0.25, Math.sin(th));
        _p.set(S.x + Math.cos(th) * R * 0.3, 0.2, S.z + Math.sin(th) * R * 0.3);
        emit('mist', 1, { position: _p, direction: _d, speed: 2.2, spread: 0.2, size: R * (steam ? .23 : .5), life: steam ? 1.3 : 2.6, tint: _c.set(look.smoke) });
      }
    }

    // The column of cloud.
    this.acc.smoke += 30 * k * e * dt;
    let n = Math.floor(this.acc.smoke); this.acc.smoke -= n;
    // Leave the contact point open. Steam rises from the outer annulus.
    const dense = steam ? .54 : 1;
    for (let i = 0; i < n; i++) {
      const th = Math.random() * TAU;
      const rr = Math.sqrt(steam ? .44 + .56 * Math.random() : Math.random()) * R * .85;
      _p.set(S.x + Math.cos(th) * rr, 0.2, S.z + Math.sin(th) * rr);
      _d.set(Math.cos(th) * 0.35, 1, Math.sin(th) * 0.35);
      emit('mist', 1, { position: _p, direction: _d, speed: 1.7, spread: 0.18, size: R * 0.55 * dense, sizeVariance: 0.35, life: 3.0, tint: _c.set(look.smoke).lerp(_c2.set(look.hot), steam ? .22 : .4).lerp(S.blend, 0.22) });
    }

    // Fire: a carpet of flame across the floor and a column in the middle.
    if (flaming) {
      this.acc.flame += 170 * k * e * dt;
      n = Math.floor(this.acc.flame); this.acc.flame -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        const column = Math.random() < 0.35;
        const rr = (column ? 0.35 : 1.0) * Math.sqrt(Math.random()) * R * 0.95;
        _p.set(S.x + Math.cos(th) * rr, 0.08, S.z + Math.sin(th) * rr);
        emit('flame', 1, { position: _p, direction: UP, speed: column ? 3.4 + Math.random() * 2.4 : 1.2 + Math.random() * 1.4, spread: 0.2, size: column ? 0.9 + Math.random() * 0.6 : 0.6 + Math.random() * 0.5, sizeVariance: 0.4, life: column ? 1.05 : 0.7, tint: _c.set(1, 1, 1).lerp(_c2.set(hot.mid), accent === body ? 0 : 0.5) });
      }
      this.acc.ember += 60 * k * e * dt;
      n = Math.floor(this.acc.ember); this.acc.ember -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        _p.set(S.x + Math.cos(th) * R * 0.6 * Math.random(), 0.4, S.z + Math.sin(th) * R * 0.6 * Math.random());
        _d.set(Math.cos(th) * 0.4, 1, Math.sin(th) * 0.4);
        emit('ember', 1, { position: _p, direction: _d, speed: 3 + Math.random() * 3, spread: 0.3, size: 0.07, life: 1.5, tint: _c.set(lookOf('fire').mid) });
      }
      if (!this.light) this.light = this.ctx.app.lights.acquire();
    }
    if (steam && Math.random() < 0.5) {
      _p.set(S.x + (Math.random() - 0.5) * R, 0.3, S.z + (Math.random() - 0.5) * R);
      emit('glow', 1, { position: _p, direction: UP, speed: 1.6, spread: 0.4, size: 0.2, life: 1.2, tint: _c.set(lookOf('water').hot) });
    }
    // The accent element lights the cloud from inside.
    if (accent !== body || !flaming) {
      this.acc.glow += 26 * k * e * dt;
      n = Math.floor(this.acc.glow); this.acc.glow -= n;
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        const rr = Math.random() * R * 0.7;
        _p.set(S.x + Math.cos(th) * rr, 0.3 + Math.random() * 1.2, S.z + Math.sin(th) * rr);
        emit('glow', 1, { position: _p, direction: UP, speed: 1.2, spread: 0.5, size: 0.18, life: 1.6, tint: _c.set(hot.mid) });
      }
    }
    if (this.light) {
      const lv = flaming ? 6 * e * S.power : steam ? 1.2 * e * S.power : 0;
      this.ctx.app.lights.set(this.light, _p.set(S.x, 1.4, S.z), _c.set(lookOf('fire').mid), lv, 9, dt);
      if (lv <= 0.01 && age > this.total) { this.ctx.app.lights.release(this.light); this.light = null; }
    }
  }

  retarget(S) {
    if (S.elements.has('water') || S.elements.has('frost')) {
      this.releaseScorch?.();
      this.releaseScorch = null;
      if (this.light) this.ctx.app.lights.release(this.light);
      this.light = null;
    }
  }

  dispose() { this.releaseScorch?.(); if (this.light) { this.ctx.app.lights.release(this.light); this.light = null; } }
}

/* ------------------------------------------------------------------ bloom */

let coneGeo = null;
let basaltGeo = null;

// Permafrost: two broken banks of basalt lift first. Ice wedges follow
// the fracture from the centre out, leaving a sightline through the seam.
function fracture(S, count) {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const t = 2 * Math.floor(i / 2) / (Math.ceil(count / 2) - 1) - 1;
    const ridge = 1 - Math.abs(t);
    const cut = Math.sin(i * 23.7);
    return {
      x: S.x + S.radius * (t * 0.95 + 0.04 * side),
      z: S.z + S.radius * (side * (0.22 + 0.13 * ridge + 0.05 * cut) + 0.25 * t),
      h: (0.42 + ridge * 0.84 + cut * 0.22) * (side > 0 ? 0.63 : 1),
      w: S.radius * (0.072 + 0.018 * cut),
      delay: Math.abs(t) * 0.38, th: side * Math.PI / 2,
      tilt: 0.31 + 0.2 * cut, twist: cut * 0.35
    };
  });
}
const SPIKE = {
  crystal: { color: '#c9a8ff', emissive: '#7a4cff', glow: 0.55, rough: 0.12, metal: 0.1, opacity: 0.92 },
  frost: { color: '#cdeaff', emissive: '#4a9ad8', glow: 0.4, rough: 0.1, metal: 0.0, opacity: 0.88 },
  earth: { color: '#7a6448', emissive: '#000000', glow: 0.0, rough: 0.95, metal: 0.0, opacity: 1 },
  nature: { color: '#3f8a2c', emissive: '#7fdc4a', glow: 0.18, rough: 0.7, metal: 0.0, opacity: 1 }
};
const SPIKE_ORDER = ['crystal', 'frost', 'earth', 'nature'];

/** Solids grown from the ground: ice, crystal, stone, thorns. */
class BloomLayer {
  constructor(ctx, S) {
    this.form = 'bloom';
    this.ctx = ctx;
    this.t0 = S.age;
    this.total = S.plan.forms.includes('fracture') || S.plan.reaction === 'Thermal Shock' ||
      S.plan.reaction === 'Crush Shatter' ? 1.55 : 4.6;
    this.done = false;
    this.shatter = false;
    const kind = pick(S, SPIKE_ORDER) ?? 'crystal';
    this.kind = kind;
    const look = SPIKE[kind];
    coneGeo ??= new ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0);
    const count = Math.round(22 + 9 * S.power);
    this.mesh = new InstancedMesh(coneGeo, new MeshStandardMaterial({
      color: look.color, emissive: look.emissive, emissiveIntensity: look.glow, roughness: look.rough, metalness: look.metal, flatShading: true,
      transparent: look.opacity < 1, opacity: look.opacity
    }), count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.layers.set(LAYER.WORLD);
    S.group.add(this.mesh);
    const R = S.radius;
    this.spikes = Array.from({ length: count }, (_, i) => {
      const th = Math.random() * TAU;
      const u = Math.sqrt((i + Math.random()) / count);
      const r = u * R * 1.05;
      const h = (0.55 + Math.random() * 1.25) * (0.7 + 0.3 * R / 2.5) * (1.15 - 0.45 * u);
      return { x: S.x + Math.cos(th) * r, z: S.z + Math.sin(th) * r, h, w: (0.13 + Math.random() * 0.16) * (0.8 + 0.2 * R / 2.5), delay: u * 0.32 + Math.random() * 0.14, th, tilt: (0.08 + Math.random() * 0.3) * (0.4 + u), twist: Math.random() * TAU };
    });
    const { app } = ctx;
    _p.set(S.x, 0, S.z);
    const a = new Color(lookOf(kind).mid);
    this.retarget(S);
    if (!S.framed) app.decals.spawn(DecalType.SHOCKWAVE, _p, { radius: R * 1.3, life: 0.7, width: 0.1, intensity: 1.1, colorA: a, colorB: new Color(lookOf(kind).hot), height: 0.05 });
    ctx.shake(0.22 * S.power, 3, 12);
  }

  retarget(S) {
    const kind = pick(S, SPIKE_ORDER) ?? 'crystal';
    const frozen = S.elements.size === 2 && S.elements.has('earth') && S.elements.has('frost');
    if (frozen && !this.rock) {
      basaltGeo ??= new CylinderGeometry(0.72, 1, 1, 5).translate(0, 0.5, 0);
      this.rock = new InstancedMesh(basaltGeo, new MeshStandardMaterial({
        color: '#67594d', roughness: 0.94, flatShading: true
      }), this.mesh.count);
      this.rock.frustumCulled = false;
      this.rock.castShadow = true;
      this.rock.layers.set(LAYER.WORLD);
      S.group.add(this.rock);
      this.original = this.spikes;
      this.spikes = fracture(S, this.mesh.count);
      this.releaseCracks = this.ctx.app.decals.spawnOwned(DecalType.CRACK, _p.set(S.x, 0, S.z),
        { radius: S.radius, life: this.total, intensity: 0.85,
          colorA: new Color('#453a31'), colorB: new Color('#8fdcff'), height: 0.045 });
    } else if (!frozen && this.rock) this.clearRock(S);
    const spec = SPIKE[kind];
    const mat = this.mesh.material;
    mat.color.set(spec.color).lerp(S.blend, 0.22);
    mat.emissive.set(spec.emissive).lerp(S.blendHot, 0.35);
    mat.roughness = spec.rough;
    mat.metalness = spec.metal;
    mat.transparent = spec.opacity < 1;
    mat.opacity = spec.opacity;
    if (!this.releaseDecal || kind !== this.kind) {
      this.releaseDecal?.();
      const type = kind === 'earth' || kind === 'nature' ? DecalType.CRACK : DecalType.FROST;
      const look = lookOf(kind);
      this.releaseDecal = this.ctx.app.decals.spawnOwned(type, _p.set(S.x, 0, S.z), {
        radius: S.radius * 1.2, life: this.total + 0.5, intensity: 1,
        colorA: new Color(look.mid), colorB: new Color(look.hot), height: 0.03
      });
    }
    this.kind = kind;
  }

  update(dt, S) {
    const age = S.age - this.t0;
    this.done = age > this.total;
    if (this.done) return;
    const out = Math.min(1, Math.max(0, (age - (this.total - 0.9)) / 0.9));
    const look = lookOf(this.kind);
    for (let i = 0; i < this.spikes.length; i++) {
      const s = this.spikes[i];
      if (this.rock) {
        const lift = this.ctx.reduced ? 1 : Math.min(1, Math.max(0, (age - s.delay) / 0.22));
        _o.position.set(s.x, 0, s.z);
        _o.rotation.set(s.tilt * Math.sin(s.th), s.twist, s.twist * 0.5);
        const w = s.w * 1.65 * lift * (1 - out);
        _o.scale.set(w, (0.15 + 0.35 * s.h) * lift * (1 - out), w);
        _o.updateMatrix();
        this.rock.setMatrixAt(i, _o.matrix);
      }
      const g = this.rock && this.ctx.reduced ? 1 :
        Math.min(1, Math.max(0, (age - s.delay - (this.rock ? 0.17 : 0)) / 0.38));
      const ease = 1 + 2.4 * Math.pow(g - 1, 3) + 1.4 * Math.pow(g - 1, 2); // out-back
      const scale = Math.max(0, ease) * (1 - out);
      _o.position.set(s.x, 0, s.z);
      _ax.set(-Math.sin(s.th), 0, Math.cos(s.th));
      _o.quaternion.setFromAxisAngle(_ax, s.tilt);
      _o.quaternion.premultiply(_q.setFromAxisAngle(UP, s.twist));
      _o.scale.set(s.w * scale, s.h * scale, s.w * scale);
      _o.updateMatrix();
      this.mesh.setMatrixAt(i, _o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.rock) this.rock.instanceMatrix.needsUpdate = true;
    this.mesh.material.emissiveIntensity = SPIKE[this.kind].glow * (0.8 + 0.2 * Math.sin(age * 4.0)) + 1.2 * S.pulse;
    if (!this.shatter && age > this.total - 0.9) {
      this.shatter = true;
      const { emit } = this.ctx;
      const n = this.ctx.reduced ? 20 : 48;
      for (let i = 0; i < n; i++) {
        const s = this.spikes[i % this.spikes.length];
        _p.set(s.x, 0.2 + Math.random() * s.h * 0.6, s.z);
        _d.set(Math.cos(s.th), 0.7 + Math.random(), Math.sin(s.th));
        emit('chip', 1, { position: _p, direction: _d, speed: 2.5 + Math.random() * 3, spread: 0.4, size: 0.1 + Math.random() * 0.1, life: 1.2, tint: _c.set(look.mid) });
      }
      for (let i = 0; i < 24; i++) {
        _p.set(S.x + (Math.random() - 0.5) * S.radius * 1.6, 0.3, S.z + (Math.random() - 0.5) * S.radius * 1.6);
        emit('glow', 1, { position: _p, direction: UP, speed: 1.4, spread: 0.6, size: 0.16, life: 1.4, tint: _c.set(look.hot) });
      }
    }
    // A low mist for the cold and the wet.
    if (dt > 0 && (this.kind === 'frost' || S.elements.has('water')) && Math.random() < 0.55) {
      const th = Math.random() * TAU;
      _p.set(S.x + Math.cos(th) * S.radius * Math.random(), 0.15, S.z + Math.sin(th) * S.radius * Math.random());
      this.ctx.emit('mist', 1, { position: _p, direction: UP, speed: 0.5, spread: 0.7, size: S.radius * 0.6, life: 2.2, tint: _c.set(lookOf(S.elements.has('water') ? 'water' : 'frost').smoke) });
    }
  }

  clearRock(S) {
    if (!this.rock) return;
    this.releaseCracks?.();
    S.group.remove(this.rock);
    this.rock.material.dispose();
    this.rock.dispose();
    this.rock = null;
    this.spikes = this.original;
  }

  dispose(S) { this.clearRock(S); this.releaseDecal?.(); S.group.remove(this.mesh); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/* ------------------------------------------------------------------- arcs */

const ARC_SEGMENTS = 14;
const ARC_BOLTS = 10;

const ARC_VERTEX = /* glsl */ `
  attribute float aSide;
  varying float vSide;
  varying float vAlong;
  attribute float aAlong;
  void main() {
    vSide = aSide;
    vAlong = aAlong;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const ARC_FRAGMENT = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uEdge;
  uniform float uPower;
  varying float vSide;
  varying float vAlong;
  void main() {
    float d = abs(vSide);
    float core = smoothstep(0.55, 0.0, d);
    float halo = smoothstep(1.0, 0.0, d);
    vec3 col = mix(uEdge, uCore, core) * (0.7 + 2.6 * core);
    float a = (halo * 0.55 + core * 0.9) * uPower * (0.55 + 0.45 * smoothstep(0.0, 0.12, vAlong) * smoothstep(1.0, 0.88, vAlong));
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, a);
  }
`;

/** Jagged discharges: bolts to a spire over the middle and arcs along the floor. */
class ArcsLayer {
  constructor(ctx, S) {
    this.form = 'arcs';
    this.ctx = ctx;
    this.t0 = S.age;
    this.total = 3.6;
    this.done = false;
    this.nextRegen = 0;
    this.light = null;
    const verts = ARC_BOLTS * (ARC_SEGMENTS + 1) * 2;
    this.pos = new Float32Array(verts * 3);
    const side = new Float32Array(verts);
    const along = new Float32Array(verts);
    const index = [];
    for (let b = 0; b < ARC_BOLTS; b++) {
      for (let s = 0; s <= ARC_SEGMENTS; s++) {
        const v = (b * (ARC_SEGMENTS + 1) + s) * 2;
        side[v] = -1; side[v + 1] = 1;
        along[v] = along[v + 1] = s / ARC_SEGMENTS;
        if (s < ARC_SEGMENTS) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    const geo = new BufferGeometry();
    const posAttr = new Float32BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage);
    this.pos = posAttr.array;
    geo.setAttribute('position', posAttr);
    geo.setAttribute('aSide', new Float32BufferAttribute(side, 1));
    geo.setAttribute('aAlong', new Float32BufferAttribute(along, 1));
    geo.setIndex(index);
    this.geo = geo;
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
      uniforms: { uCore: { value: new Color() }, uEdge: { value: new Color() }, uPower: { value: 1 } },
      vertexShader: ARC_VERTEX, fragmentShader: ARC_FRAGMENT
    });
    this.mesh = new Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.layers.set(LAYER.VFX);
    S.group.add(this.mesh);
    this.bolts = [];
    const kind = pick(S, ['storm', 'tech']) ?? 'storm';
    const look = lookOf(kind);
    this.retarget(S);
    _p.set(S.x, 0, S.z);
    const { app } = ctx;
    this.releaseDecal = app.decals.spawnOwned(DecalType.ARC, _p, { radius: S.radius * 1.15, life: this.total + 1.2, intensity: 1, colorA: new Color(look.mid), colorB: new Color(look.hot), height: 0.03 });
    if (!S.framed) app.decals.spawn(DecalType.SHOCKWAVE, _p, { radius: S.radius * 1.4, life: 0.6, width: 0.1, intensity: 1.4, colorA: new Color(look.mid), colorB: new Color(look.hot), height: 0.05 });
    app.bursts.spawn(BurstMode.STORM, _p.setY(0.8), { radius: S.radius * 0.3, endRadius: S.radius * 1.3, life: 0.45, intensity: 1.2, opacity: 0.7, squash: 0.6, colorA: new Color(look.hot), colorB: new Color(look.mid), colorC: new Color(look.dark) });
    ctx.shake(0.3 * S.power, 4, 16);
  }

  retarget(S) {
    const look = lookOf(pick(S, ['storm', 'tech']) ?? 'storm');
    this.mat.uniforms.uCore.value.set(look.hot).lerp(S.blendHot, 0.6);
    this.mat.uniforms.uEdge.value.set(look.mid).lerp(S.blend, 0.75);
  }

  _regen(S, flash) {
    const R = S.radius;
    const ground = S.elements.has('water') || S.elements.has('frost') || S.elements.has('tech');
    const prism = S.elements.has('crystal');
    const apex = Math.min(S.height * 0.48, 1.8 + R * .5);
    const cam = this.ctx.app.camera.position;
    for (let b = 0; b < ARC_BOLTS; b++) {
      const th = Math.random() * TAU;
      const rr = R * (0.55 + Math.random() * 0.55);
      const sx = S.x + Math.cos(th) * rr;
      const sz = S.z + Math.sin(th) * rr;
      const toSpire = !ground && b < (prism ? 6 : 3);
      let ex; let ey; let ez;
      if (toSpire) {
        ex = S.x + (Math.random() - 0.5) * 0.4; ez = S.z + (Math.random() - 0.5) * 0.4; ey = apex * (0.6 + Math.random() * 0.4);
      } else {
        const th2 = th + (0.7 + Math.random() * 1.4) * (Math.random() < 0.5 ? 1 : -1);
        ex = S.x + Math.cos(th2) * rr; ez = S.z + Math.sin(th2) * rr; ey = 0.12;
      }
      if (prism) {
        const facet = TAU * (b % 6) / 6;
        ex = S.x + Math.cos(facet) * R * .46;
        ez = S.z + Math.sin(facet) * R * .46;
        ey = 1.15;
      } else if (S.elements.has('motion')) {
        ex = S.x + R;
        ez = S.z + (b % 2 ? .32 : -.32) * R;
        ey = .18;
      }
      const sy = 0.08;
      const width = (0.065 + 0.055 * Math.random()) * (0.8 + 0.2 * R / 2.5);
      const jag = (toSpire ? 0.5 : 0.35) * (0.7 + 0.3 * R / 2.5);
      let px = sx; let py = sy; let pz = sz;
      for (let s = 0; s <= ARC_SEGMENTS; s++) {
        const t = s / ARC_SEGMENTS;
        let x = sx + (ex - sx) * t;
        let y = sy + (ey - sy) * t + (toSpire ? 0 : Math.sin(t * Math.PI) * 0.45 * R * 0.5);
        let z = sz + (ez - sz) * t;
        const amp = jag * Math.sin(t * Math.PI) * (flash ? 1 : 0.6);
        x += (Math.random() - 0.5) * amp; y += (Math.random() - 0.5) * amp * 0.6; z += (Math.random() - 0.5) * amp;
        // Camera-facing width: perpendicular to the segment and the view.
        _d.set(x - px, y - py, z - pz);
        if (s === 0) _d.set(ex - sx, ey - sy, ez - sz);
        _p.set(cam.x - x, cam.y - y, cam.z - z);
        _ax.crossVectors(_d, _p).normalize().multiplyScalar(width * (1 - 0.6 * Math.abs(t - 0.5)));
        const v = (b * (ARC_SEGMENTS + 1) + s) * 6;
        this.pos[v] = x - _ax.x; this.pos[v + 1] = y - _ax.y; this.pos[v + 2] = z - _ax.z;
        this.pos[v + 3] = x + _ax.x; this.pos[v + 4] = y + _ax.y; this.pos[v + 5] = z + _ax.z;
        px = x; py = y; pz = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }

  update(dt, S) {
    const age = S.age - this.t0;
    this.done = age > this.total;
    if (this.done) return;
    const look = lookOf(pick(S, ['storm', 'tech']) ?? 'storm');
    if (age >= this.nextRegen) {
      this.nextRegen = age + (this.ctx.reduced ? .4 : 0.045 + Math.random() * 0.05);
      const strike = !this.ctx.reduced && Math.random() > 0.2;
      this._regen(S, strike);
      if (strike) {
        // The strike lights everything else here, and throws sparks where it lands.
        S.pulse = Math.max(S.pulse, 0.55 + Math.random() * 0.45);
        const th = Math.random() * TAU;
        _p.set(S.x + Math.cos(th) * S.radius * 0.7, 0.12, S.z + Math.sin(th) * S.radius * 0.7);
        this.ctx.emit('glow', 4, { position: _p, direction: UP, speed: 2.4, spread: 0.9, size: 0.12, life: 0.5, tint: _c.copy(S.blendHot) });
      }
      this.mat.uniforms.uPower.value = (this.ctx.reduced ? .48 : Math.random() < 0.12 ? 0.25 : 0.7 + Math.random() * 0.5) * env(age, 0.1, this.total, 0.8);
    }
    if (!this.light) this.light = this.ctx.app.lights.acquire();
    if (this.light) {
      const lv = 9 * this.mat.uniforms.uPower.value * S.power;
      this.ctx.app.lights.set(this.light, _p.set(S.x, 2.2, S.z), _c.set(look.mid), lv, 12, dt);
    }
    if (dt > 0 && Math.random() < 0.5 * (this.ctx.reduced ? 0.5 : 1)) {
      const th = Math.random() * TAU;
      _p.set(S.x + Math.cos(th) * S.radius * 0.8, 0.1, S.z + Math.sin(th) * S.radius * 0.8);
      _d.set(Math.cos(th), 0.8, Math.sin(th));
      this.ctx.emit('ember', 1, { position: _p, direction: _d, speed: 3, spread: 0.5, size: 0.06, life: 0.7, tint: _c.set(look.hot) });
    }
  }

  dispose(S) {
    if (this.light) { this.ctx.app.lights.release(this.light); this.light = null; }
    this.releaseDecal();
    S.group.remove(this.mesh); this.geo.dispose(); this.mat.dispose();
  }
}

/* ------------------------------------------------------------------- nova */

const NOVA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const NOVA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAge;
  uniform float uPower;
  uniform float uMode;     // 0 outward, 1 inward, 2 pulse
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float d = length(c);
    float a = atan(c.y, c.x);
    if (d > 1.0) discard;
    float spin = uAge * 0.7;
    // concentric bands: the front travels out, in, or pulses
    float front = uMode < 0.5 ? mod(uAge * 0.9, 1.0) : uMode < 1.5 ? 1.0 - mod(uAge * 0.9, 1.0) : 0.0;
    float rings = 0.0;
    rings += smoothstep(0.035, 0.0, abs(d - 0.97));
    rings += smoothstep(0.03, 0.0, abs(d - 0.74)) * 0.8;
    rings += smoothstep(0.03, 0.0, abs(d - 0.42)) * 0.7;
    float pulse = uMode > 1.5 ? smoothstep(0.05, 0.0, abs(d - mod(uAge * 0.8, 1.0))) * 1.3 : smoothstep(0.1, 0.0, abs(d - front)) * 1.1;
    // tick marks and a turning star
    float ticks = smoothstep(0.78, 0.9, abs(sin((a + spin) * 12.0))) * smoothstep(0.03, 0.0, abs(d - 0.86) - 0.05);
    float star = smoothstep(0.02, 0.0, abs(d * cos(mod(a + spin * 1.3, 1.0472) - 0.5236) - 0.52)) * smoothstep(0.55, 0.45, d);
    float hush = fbm3(vec3(c * 2.5, uTime * 0.3)) * 0.5 + 0.5;
    float body = rings + ticks + star * 0.9 + pulse * 0.8;
    float glow = (1.0 - d) * 0.16 * (0.6 + 0.4 * hush);
    vec3 col = mix(uB, uA, smoothstep(0.2, 0.95, d)) * (body * 1.8 + glow * 2.0);
    float al = clamp(body * 0.85 + glow, 0.0, 1.0) * uPower * smoothstep(1.0, 0.82, d);
    if (al < 0.01) discard;
    gl_FragColor = vec4(col, al);
  }
`;
const PILLAR_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uPower;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    float y = vUv.y;
    float n = fbm3(vec3(vUv.x * 9.0, y * 3.0 - uTime * 1.6, 1.0)) * 0.5 + 0.5;
    float core = smoothstep(1.0, 0.0, y) * (0.35 + 0.65 * n);
    vec3 col = mix(uA, uB, 1.0 - y) * (0.9 + 2.0 * core);
    float al = core * 0.6 * uPower * smoothstep(0.0, 0.06, y);
    if (al < 0.01) discard;
    gl_FragColor = vec4(col, al);
  }
`;

const NOVA_INWARD = ['gravity', 'void', 'shadow', 'time', 'cosmic'];
const NOVA_PULSE = ['sound'];

/** Sigil rings and a pillar of light: holy, arcane, time, void, force, sound … */
class NovaLayer {
  constructor(ctx, S) {
    this.form = 'nova';
    this.ctx = ctx;
    this.t0 = S.age;
    this.total = 4.2;
    this.done = false;
    this.acc = 0;
    this.sigil = new Mesh(new CircleGeometry(1, 64).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide,
      uniforms: sharedUniforms({ uAge: { value: 0 }, uPower: { value: 0 }, uMode: { value: 0 }, uA: { value: new Color() }, uB: { value: new Color() } }),
      vertexShader: NOVA_VERTEX, fragmentShader: NOVA_FRAGMENT
    }));
    this.sigil.position.set(S.x, 0.05, S.z);
    this.sigil.renderOrder = 11;
    this.sigil.layers.set(LAYER.VFX);
    this.pillar = new Mesh(new CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide,
      uniforms: sharedUniforms({ uPower: { value: 0 }, uA: { value: new Color() }, uB: { value: new Color() } }),
      vertexShader: NOVA_VERTEX, fragmentShader: PILLAR_FRAGMENT
    }));
    this.pillar.position.set(S.x, 0, S.z);
    this.pillar.renderOrder = 12;
    this.pillar.layers.set(LAYER.VFX);
    S.group.add(this.sigil, this.pillar);
    this.retarget(S);
    _p.set(S.x, 0, S.z);
    if (!S.framed) ctx.app.decals.spawn(DecalType.SHOCKWAVE, _p, { radius: S.radius * 1.6, life: 0.9, width: 0.12, intensity: 1.4, colorA: this.sigil.material.uniforms.uA.value, colorB: this.sigil.material.uniforms.uB.value, height: 0.05 });
    ctx.shake(0.14 * S.power, 3, 12);
  }

  retarget(S) {
    const novas = S.orderedElements.filter((e) => !['fire', 'water', 'poison', 'blood', 'frost', 'earth', 'crystal', 'nature', 'storm', 'tech', 'wind', 'motion'].includes(e));
    this.novas = novas.length ? novas : S.orderedElements;
    this.mode = this.novas.some((e) => NOVA_PULSE.includes(e)) ? 2 : this.novas.some((e) => NOVA_INWARD.includes(e)) ? 1 : 0;
    const la = lookOf(this.novas[0]);
    const lb = lookOf(this.novas[1] ?? this.novas[0]);
    const u = this.sigil.material.uniforms;
    u.uMode.value = this.mode;
    u.uA.value.set(la.mid).lerp(S.blend, 0.3);
    u.uB.value.set(lb.hot).lerp(S.blendHot, 0.3);
    this.pillar.material.uniforms.uA.value.set(la.hot);
    this.pillar.material.uniforms.uB.value.set(lb.mid);
  }

  update(dt, S) {
    const age = S.age - this.t0;
    this.done = age > this.total;
    if (this.done) return;
    const e = env(age, 0.35, this.total, 1.0);
    const u = this.sigil.material.uniforms;
    u.uAge.value = age;
    u.uPower.value = e * Math.min(1.2, 0.8 + 0.3 * S.power);
    const grow = 1 - Math.pow(1 - Math.min(1, age / 0.5), 3);
    this.sigil.scale.setScalar(S.radius * 1.25 * (0.3 + 0.7 * grow));
    const inward = this.mode === 1;
    this.pillar.scale.set(S.radius * (inward ? 0.22 : 0.34) * (0.6 + 0.4 * grow), S.height * (inward ? 0.55 : 0.95) * grow, S.radius * (inward ? 0.22 : 0.34) * (0.6 + 0.4 * grow));
    this.pillar.material.uniforms.uPower.value = e * (inward ? 0.7 : 1);
    if (dt > 0) {
      this.acc += 34 * S.power * e * dt * (this.ctx.reduced ? 0.5 : 1);
      const n = Math.floor(this.acc); this.acc -= n;
      const look = lookOf(this.novas[Math.floor(Math.random() * this.novas.length)]);
      for (let i = 0; i < n; i++) {
        const th = Math.random() * TAU;
        const rr = S.radius * (inward ? 1.1 : 0.9) * Math.sqrt(Math.random());
        _p.set(S.x + Math.cos(th) * rr, 0.1, S.z + Math.sin(th) * rr);
        _d.set(inward ? -Math.cos(th) * 0.5 : 0, 1, inward ? -Math.sin(th) * 0.5 : 0);
        this.ctx.emit('glow', 1, { position: _p, direction: _d, speed: 1.6 + Math.random() * 1.4, spread: 0.12, size: 0.16, life: 2.0, tint: _c.set(look.hot) });
      }
    }
  }

  dispose(S) {
    S.group.remove(this.sigil, this.pillar);
    this.sigil.material.dispose(); this.sigil.geometry.dispose();
    this.pillar.material.dispose(); this.pillar.geometry.dispose();
  }
}

export function makeLayer(form, ctx, S) {
  switch (form) {
    case 'vortex': return new VortexLayer(ctx, S);
    case 'plume': return new PlumeLayer(ctx, S);
    case 'pool': return new PoolLayer(ctx, S);
    case 'bloom': return new BloomLayer(ctx, S);
    case 'arcs': return new ArcsLayer(ctx, S);
    case 'nova': return new NovaLayer(ctx, S);
    default: return new ReactionTraces(ctx, S, form);
  }
}
