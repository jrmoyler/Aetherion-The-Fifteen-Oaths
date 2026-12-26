import {
  BackSide,
  BoxGeometry,
  Color,
  CustomBlending,
  Group,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3
} from 'three';
import { noiseGLSL } from '../shaders/lib/noise.glsl.js';
import { commonGLSL } from '../shaders/lib/common.glsl.js';
import { frame, sharedUniforms } from '../core/FrameUniforms.js';
import { LAYER } from '../core/Layers.js';
import { EVENT_RADIUS, VOLUME_KIND, volumeLayers } from '../config/volumeProfiles.js';

/**
 * Volumetric layers for every element, on every cast.
 *
 * Each volume is a raymarched density field inside an ellipsoid: the ray is
 * clipped against the opaque scene's depth, so a fog bank pools around the
 * dummies' legs and a plume is cut by the floor instead of showing a seam. The
 * density is shaped by kind (billow, column, slab, vortex, shell — see
 * `config/volumeProfiles.js`), eroded by scrolling noise, lit by the sun with
 * one shadow tap, and composited premultiplied: glowing elements add light,
 * smoky ones (earth, shadow, void) hide what is behind them.
 *
 * The host feeds it from one place, the combat adapter, which already sees
 * every cast from every engine (native, the vendored packs, mechanics and the
 * expansion): a breath at the caster, a wake behind anything that travels,
 * a stack of layers where it lands and a puff on whatever it hits. The
 * abilities themselves are untouched. Presentation only.
 */

const MAX_VOLUMES = 40;
const MAX_TRAILS = 14;
const MAX_HITS_PER_CAST = 3;
// These rigs supply their own vertical plume. Extra event volumes stay at the feet.
const LOW_CONTACT = new Set([
  'matrix-expansion/hematite-arsenal', 'matrix-atelier/red-seamstress', 'matrix-atelier/thornstitch', 'matrix-atelier/tidalterrace',
  'codex/leywhip', 'codex/sigilvolley', 'codex/vectorlance', 'codex/slingvolley',
  'codex/latebolt', 'codex/mirrorhalo', 'codex/impulse', 'codex/chronowell',
  'matrix-expansion/absolute-zero-thread', 'matrix-expansion/fulminant-relay',
  'matrix-expansion/thunderhead-parasite', 'matrix-expansion/faultwake-bastion',
  'matrix-expansion/winters-borrowed-breath', 'matrix-expansion/synaptic-override',
  'matrix-atelier/rest-scissors', 'matrix-atelier/slug-script',
  'matrix-atelier/bramble-shuttle', 'matrix-atelier/luxweaver',
  'matrix-atelier/snowshoeprints', 'matrix-atelier/taluszipper',
  'matrix-atelier/thunderstylus', 'matrix-atelier/tourmaline-suture',
  'matrix-expansion/glacier-bell', 'matrix-expansion/skyhook-draft', 'matrix-expansion/cinder-crown',
  'mechanics/stance/diamond-sovereign',
  'mechanics/counter/facet-reprisal',
  'mechanics/convergence/promethean-ignition',
  'mechanics/convergence/storm-catalyst',
  'mechanics/convergence/hydrodynamic-synthesis',
  'mechanics/convergence/elemental-lithification',
  'mechanics/convergence/prismatic-multiplication'
]);
const TRAIL_SPACING = 1.1;

const VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec4 vClip;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vClip = projectionMatrix * viewMatrix * world;
    gl_Position = vClip;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
  uniform vec3  uLightDir;
  uniform float uGlobalGlow;

  uniform mat4  uInvModel;
  uniform float uKind;
  uniform vec3  uCore;
  uniform vec3  uEdge;
  uniform float uAbsorb;
  uniform float uDensity;
  uniform float uNoise;
  uniform vec3  uFlow;
  uniform float uSwirl;
  uniform float uSeed;
  uniform float uAge;
  uniform float uFade;
  uniform float uShell;
  uniform float uSparkle;
  uniform float uScan;
  uniform float uFlicker;
  uniform float uHue;
  uniform float uSteps;
  uniform float uIntensity;
  uniform float uHasDepth;

  varying vec3 vWorld;
  varying vec4 vClip;

  ${noiseGLSL}
  ${commonGLSL}

  float volHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  mat2 volRot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  /* How much of the kind's shape a point is in: > 0 inside, fading to 0 at its rim. */
  float shapeOf(vec3 p) {
    float r = length(p);
    if (uKind < 0.5) return 1.0 - r;                                        // billow
    if (uKind < 1.5) return (1.0 - length(p.xz) * 1.35) * (1.0 - p.y * p.y); // column
    if (uKind < 2.5) return (1.0 - r) * smoothstep(1.0, -0.3, p.y);         // slab
    if (uKind < 3.5) {                                                       // vortex
      float ring = 1.0 - abs(length(p.xz) - 0.58) * 3.0;
      return min(ring, 1.0 - abs(p.y)) * step(r, 1.0);
    }
    return (1.0 - abs(r - uShell) * 9.0) * step(r, 1.0);                    // shell
  }

  float densityAt(vec3 p, bool cheap) {
    vec3 q = p;
    if (uSwirl != 0.0) q.xz = volRot(uSwirl * (uTime * 0.6 + p.y * 1.6)) * q.xz;
    float s = shapeOf(p);
    if (s <= -0.35) return 0.0;
    vec3 n = q * uNoise * 1.8 + vec3(uSeed * 17.0) - uFlow * uTime;
    if (uKind > 0.5 && uKind < 1.5) n.y *= 0.4; // a column streaks upward
    float f;
    if (cheap) {
      f = snoise(n);
    } else {
      n += 0.45 * vec3(snoise(n * 0.5 + 3.1), snoise(n * 0.5 + 7.7), 0.0);
      f = snoise(n) * 0.55 + snoise(n * 2.07) * 0.28 + snoise(n * 4.13) * 0.14;
    }
    // Noise erodes the rim; age eats away at the whole volume as it thins out.
    float d = s + f * (uKind > 3.5 ? 0.3 : 0.55) - uAge * 0.4;
    if (uKind > 2.5 && uKind < 3.5) {
      // Spiral arms wound up the height of the vortex.
      float arms = 0.5 + 0.5 * sin(atan(q.z, q.x) * 3.0 + p.y * 5.0 + f * 2.0);
      d = d * (0.25 + 0.75 * arms) - 0.08;
    }
    if (uScan > 0.0) d *= mix(1.0, 0.35 + 0.65 * step(0.45, fract(p.y * 9.0 - uTime * 1.5)), uScan);
    return clamp(d * 1.6, 0.0, 1.0);
  }

  void main() {
    vec3 rdW = normalize(vWorld - cameraPosition);
    vec3 ro = (uInvModel * vec4(cameraPosition, 1.0)).xyz;
    // Not normalised: a ray parameter in object space is then a world distance.
    vec3 rd = (uInvModel * vec4(rdW, 0.0)).xyz;

    float a = dot(rd, rd);
    float b = dot(ro, rd);
    float c = dot(ro, ro) - 1.0;
    float disc = b * b - a * c;
    if (disc <= 0.0) discard;
    float sq = sqrt(disc);
    float t0 = max((-b - sq) / a, 0.0);
    float t1 = (-b + sq) / a;

    // Stop where the opaque scene is.
    if (uHasDepth > 0.5) {
      vec2 uv = screenUVFromClip(vClip);
      float sceneViewZ = perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(uSceneDepth, uv)), uCameraNear, uCameraFar);
      vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
      float tScene = -sceneViewZ / max(dot(rdW, fwd), 1e-3);
      t1 = min(t1, tScene);
    }
    if (t1 <= t0) discard;

    vec3 L = normalize((uInvModel * vec4(uLightDir, 0.0)).xyz);
    float steps = uSteps;
    float dt = (t1 - t0) / steps;
    float t = t0 + dt * volHash(vec3(gl_FragCoord.xy, fract(uTime) * 61.0));

    float flick = uFlicker > 0.0 ? mix(1.0, 0.45 + 1.4 * step(0.62, volHash(vec3(floor(uTime * 16.0), uSeed, 3.0))), uFlicker) : 1.0;
    vec3 acc = vec3(0.0);
    float T = 1.0;
    float opacityScale = mix(0.25, 1.0, uAbsorb);

    for (int i = 0; i < 28; i++) {
      if (float(i) >= steps || T < 0.02) break;
      vec3 p = ro + rd * t;
      float d = densityAt(p, false);
      if (d > 0.002) {
        float shadow = densityAt(p + L * 0.22, true);
        float lit = exp(-shadow * 2.2);
        float alpha = 1.0 - exp(-d * uDensity * dt * 1.9);
        float heat = smoothstep(0.1, 0.85, d);
        vec3 base = mix(uEdge, uCore, heat);
        if (uHue > 0.0) {
          vec3 iri = 0.55 + 0.45 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + p.y * 0.7 + length(p.xz) * 0.5 + uTime * 0.25));
          base = mix(base, base * 0.4 + iri * 0.8, uHue * 0.6);
        }
        // Smoke is lit by the sun; glow carries its own light.
        vec3 litCol = base * (0.28 + 0.9 * lit);
        vec3 glowCol = base * (0.32 + 0.58 * heat * heat) * flick;
        vec3 col = mix(glowCol, litCol, uAbsorb);
        if (uSparkle > 0.0) {
          float g = step(0.992 - 0.004 * uSparkle, volHash(floor(p * 26.0 + vec3(0.0, floor(uTime * 6.0), 0.0))));
          col += mix(vec3(1.0), uCore, 0.4) * g * 3.5 * uSparkle;
        }
        acc += T * alpha * col;
        T *= 1.0 - alpha * opacityScale;
      }
      t += dt;
    }

    float k = uFade;
    acc *= k * mix(uGlobalGlow, 1.0, uAbsorb);
    // Roll the glow off so stacked layers deepen in colour instead of clipping to white.
    acc = acc / (1.0 + dot(acc, vec3(0.299, 0.587, 0.114)) * 0.75);
    float alpha = (1.0 - T) * uAbsorb * k;
    if (acc.r + acc.g + acc.b + alpha < 0.002) discard;
    // Apply exposure after compression so very bright layers cannot
    // defeat the budget as they approach the shoulder.
    gl_FragColor = vec4(acc * uIntensity, clamp(alpha * uIntensity, 0.0, 1.0));
  }
`;

const _v = new Vector3();
const UNIT_BOX = new BoxGeometry(2, 2, 2);

function makeMaterial() {
  return new ShaderMaterial({
    name: 'ElementVolume',
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: sharedUniforms({
      uInvModel: { value: new Matrix4() },
      uKind: { value: 0 },
      uCore: { value: new Color() },
      uEdge: { value: new Color() },
      uAbsorb: { value: 0 },
      uDensity: { value: 1 },
      uNoise: { value: 1 },
      uFlow: { value: new Vector3() },
      uSwirl: { value: 0 },
      uSeed: { value: 0 },
      uAge: { value: 0 },
      uFade: { value: 0 },
      uShell: { value: 0.3 },
      uSparkle: { value: 0 },
      uScan: { value: 0 },
      uFlicker: { value: 0 },
      uHue: { value: 0 },
      uSteps: { value: 20 },
      uIntensity: { value: 1 },
      uHasDepth: { value: 0 }
    }),
    side: BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: false, // the raymarch clips against the scene depth itself
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
    toneMapped: false
  });
}

const easeOut = (t) => 1 - (1 - t) * (1 - t);

export class ElementVolumetrics {
  /**
   * @param {object} app   the sandbox App (scene, character, and the graphics-memory hint)
   * @param {object} [options]
   * @param {boolean} [options.lowQuality]  fewer raymarch steps
   */
  constructor(app, { lowQuality = false } = {}) {
    this.app = app;
    this.enabled = new URLSearchParams(globalThis.location?.search ?? '').get('volumes') !== '0';
    this.intensity = 1;
    this.trails = true;
    this.steps = app.renderer?.budget?.lean ? 6 : lowQuality ? 12 : 20;
    this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.group = new Group();
    this.group.name = 'ElementVolumetrics';
    app.scene?.add(this.group);

    /** Live volumes, oldest first. */
    this.live = [];
    this.free = [];
    /** Travelling casts we draw a wake behind: ability → state. */
    this.tracked = new Map();
    /** castIds the adapter already handed us directly (their landing is ours). */
    this.own = new Set();
    this.hitsPerCast = new Map();
    this._seed = 0;
  }

  get active() {
    return this.live.length;
  }

  /* ------------------------------------------------------------------ */
  /* events                                                              */
  /* ------------------------------------------------------------------ */

  /**
   * A cast has just appeared. Breathe its element at the caster and, if it
   * travels, follow it until it lands.
   */
  track(ability, { element, castId, isLine, radius, abilityUid }) {
    if (!element || !ability) return;
    if (castId) this.own.add(castId);
    const o = ability.origin ?? this.app.character?.position;
    const launchRadius = ability.hasAuthoredContactEffects ? EVENT_RADIUS.cast * 0.46 : EVENT_RADIUS.cast;
    const low = LOW_CONTACT.has(abilityUid);
    if (o && low && this.enabled) this.counterContact(element, 'cast', o.x, o.z, launchRadius);
    else if (o) this.burst(element, 'cast', o.x, o.z, launchRadius);
    this.tracked.set(ability, { element, isLine, radius, low, last: o ? new Vector3(o.x, 0, o.z) : new Vector3(), landed: false, castId });
  }

  /** Any combat event, from any source: mechanics and expansion casts arrive only this way. */
  observe(event) {
    if (!this.enabled || !event?.element || !Array.isArray(event.position)) return;
    const [x, , z] = event.position;
    const counter = event.mechanic === 'counter';
    // A crystal terrain echo can be generated by an incoming hit, independently
    // of the defender's stance. Keep this secondary imprint on the ground.
    const low = LOW_CONTACT.has(event.abilityUid) ||
      (event.element === 'crystal' && event.tags?.includes('biome-surface'));
    const mine = event.castId && this.own.has(event.castId);
    switch (event.type) {
      case 'cast-start':
        if (mine) break;
        // The launch puff outlives a perfect guard and stays at the old feet
        // even when Nocturne steps or False Opening exchanges the fighters.
        if (counter || low) this.counterContact(event.element, 'cast', x, z, EVENT_RADIUS.cast);
        else this.burst(event.element, 'cast', x, z, EVENT_RADIUS.cast);
        break;
      case 'terrain-impact': {
        if (mine) break;
        const radius = Math.min(2.6, Math.max(1, (event.shape?.r ?? EVENT_RADIUS.impact) * 0.7));
        // Backdraft's footprint lies past the attacker, away from the guard.
        if (counter) this.counterContact(event.element, 'impact', event.shape?.x ?? x, event.shape?.z ?? z, radius);
        else if (low) this.counterContact(event.element, 'impact', x, z, radius);
        else this.burst(event.element, 'impact', x, z, radius);
        break;
      }
      case 'hit': {
        // Without a cast identity, only the global volume pool bounds these hits.
        if (event.castId != null) {
          const n = this.hitsPerCast.get(event.castId) ?? 0;
          if (n >= MAX_HITS_PER_CAST) break;
          this.hitsPerCast.set(event.castId, n + 1);
        }
        if (counter || low) this.counterContact(event.element, 'hit', x, z, EVENT_RADIUS.hit);
        else this.burst(event.element, 'hit', x, z, EVENT_RADIUS.hit);
        break;
      }
      case 'status':
      case 'dispose':
        break;
      default:
        // Mechanic beats (uplift, spillway, discharge, spawn …): a smaller landing.
        if (low) this.counterContact(event.element, 'impact', x, z, EVENT_RADIUS.impact * 0.75);
        else this.burst(event.element, 'impact', x, z, EVENT_RADIUS.impact * 0.75);
    }
  }

  /** A committed reaction: the two elements' volumes mixed in one place. */
  reaction(elements, x, z, radius = EVENT_RADIUS.reaction, intensity = 1) {
    if (!this.enabled || !elements?.length) return;
    const [a, b = a] = elements;
    const r = Math.min(4, Math.max(1.2, radius));
    const layersA = volumeLayers(a, 'impact');
    const layersB = volumeLayers(b, 'impact');
    // The first element's shapes wearing a blend of both palettes, then the second's ground layer.
    // A reaction stands on top of both casts' own layers, so it is thin and mostly
    // body (the steam, the ash), not more glow.
    const k = Math.min(1, intensity) * 0.5;
    // Three overlapping reaction volumes share one exposure budget. The
    // shell grows furthest, so it gets the smallest share of the foreground.
    const gain = .32 / r;
    this.spawn({ ...layersA[0], gain, edge: layersB[0].edge, absorb: Math.max(layersA[0].absorb, layersB[0].absorb, 0.45), density: layersA[0].density * k, life: layersA[0].life * 1.4 }, x, z, r * 0.8);
    this.spawn({ ...layersB[0], gain: gain * .55, kind: VOLUME_KIND.SHELL, grow: 2.6, life: 0.9, core: layersA[0].core, density: layersB[0].density * k }, x, z, r);
    const slab = layersB.find((l) => l.kind === VOLUME_KIND.SLAB) ?? layersA.find((l) => l.kind === VOLUME_KIND.SLAB);
    if (slab) this.spawn({ ...slab, gain: gain * .85, core: layersA[0].core, density: slab.density * k }, x, z, r);
  }

  // Primary, splash and footprint can overlap under the return sculpture.
  // Keep their vapour below the knees, even on a point-blank interception.
  counterContact(element, event, x, z, radius) {
    for (const layer of volumeLayers(element, event)) {
      const [sx, sy, sz] = layer.size;
      this.spawn({
        ...layer, size: [sx, Math.min(sy, 0.2 / radius), sz],
        lift: 0.5, rise: Math.min(0.1, layer.rise), grow: Math.min(1.5, layer.grow),
        life: Math.min(0.55, layer.life), gain: event === 'hit' ? 0.34 : 0.18
      }, x, z, radius);
    }
  }

  /** Every layer of one event, at one place. */
  burst(element, event, x, z, radius, direction = null) {
    if (!this.enabled) return;
    for (const layer of volumeLayers(element, event)) this.spawn(layer, x, z, radius, direction, event === 'trail');
  }

  /* ------------------------------------------------------------------ */
  /* volumes                                                             */
  /* ------------------------------------------------------------------ */

  spawn(layer, x, z, radius, direction = null, isTrail = false) {
    if (isTrail && this.live.filter((v) => v.trail).length >= MAX_TRAILS) return null;
    let v;
    if (this.live.length >= MAX_VOLUMES) {
      // Recycle the oldest trail first, else the oldest of all.
      const at = Math.max(0, this.live.findIndex((x) => x.trail));
      v = this.live.splice(at, 1)[0];
    } else {
      v = this.free.pop() ?? this._make();
    }
    const m = v.mesh;
    const u = m.material.uniforms;
    const [sx, sy, sz] = layer.size;
    v.base = new Vector3(sx * radius, sy * radius, sz * radius);
    v.grow = this.reduced ? 1 + (layer.grow - 1) * 0.5 : layer.grow;
    v.life = layer.life;
    v.rise = layer.rise;
    v.age = 0;
    v.trail = isTrail;
    // Reset on every pool checkout. Cap broad native impacts as well.
    v.gain = layer.gain ?? Math.min(1, 1.45 / Math.max(.1, radius * layer.grow));
    m.position.set(x, sy * radius * layer.lift, z);
    m.rotation.set(0, direction ? Math.atan2(-direction.z, direction.x) : Math.random() * Math.PI * 2, 0);
    u.uKind.value = layer.kind;
    u.uCore.value.set(layer.core);
    u.uEdge.value.set(layer.edge);
    u.uAbsorb.value = layer.absorb;
    // Optical depth grows with the path through the volume: thin big ones out so
    // a wide zone frames the cast instead of burying it.
    u.uDensity.value = layer.density * Math.min(1.3, Math.max(0.35, 1.3 / Math.max(sx, sy, sz, 0.5) / radius));
    u.uNoise.value = layer.noise;
    u.uFlow.value.fromArray(layer.flow);
    u.uSwirl.value = this.reduced ? 0 : layer.swirl;
    u.uSeed.value = (this._seed = (this._seed + 0.6180339) % 1) * 10;
    u.uSparkle.value = layer.fx.sparkle ?? 0;
    u.uScan.value = layer.fx.scan ?? 0;
    u.uFlicker.value = this.reduced ? 0 : layer.fx.flicker ?? 0;
    u.uHue.value = layer.fx.hue ?? 0;
    u.uFade.value = 0;
    m.visible = true;
    this.group.add(m);
    this.live.push(v);
    this._place(v);
    return v;
  }

  _make() {
    const mesh = new Mesh(UNIT_BOX, makeMaterial());
    mesh.name = 'ElementVolume';
    mesh.frustumCulled = false;
    mesh.layers.set(LAYER.VFX);
    mesh.renderOrder = 12;
    return { mesh, base: new Vector3(), grow: 1, life: 1, rise: 0, age: 0, trail: false };
  }

  _place(v) {
    const f = Math.min(1, v.age / v.life);
    const m = v.mesh;
    const s = 1 + (v.grow - 1) * easeOut(f);
    m.scale.copy(v.base).multiplyScalar(s);
    m.updateMatrixWorld(true);
    const u = m.material.uniforms;
    u.uInvModel.value.copy(m.matrixWorld).invert();
    // In quickly, hold, thin out.
    const fadeIn = Math.min(1, f / 0.12);
    const fadeOut = 1 - Math.max(0, (f - 0.45) / 0.55);
    u.uFade.value = fadeIn * fadeOut * fadeOut;
    u.uAge.value = f;
    u.uShell.value = 0.25 + 0.6 * easeOut(f);
    u.uSteps.value = this.steps;
    u.uIntensity.value = this.intensity * v.gain;
    u.uHasDepth.value = frame.uSceneDepth.value ? 1 : 0;
  }

  /* ------------------------------------------------------------------ */
  /* frame                                                               */
  /* ------------------------------------------------------------------ */

  update(dt) {
    if (!(dt > 0)) dt = 0;
    this.group.visible = this.enabled;

    // Wakes and landings of the casts we follow.
    for (const [ability, s] of this.tracked) {
      const alive = ability.isActive !== false;
      const point = alive ? this._pointOf(ability) : null;
      if (point && this.enabled && this.trails && s.isLine && !s.landed && !ability.hasAuthoredContactEffects) {
        _v.set(point.x, 0, point.z);
        const gap = _v.distanceTo(s.last);
        if (gap > TRAIL_SPACING) {
          const dir = _v.clone().sub(s.last).normalize();
          this.burst(s.element, 'trail', point.x, point.z, EVENT_RADIUS.trail, dir);
          s.last.copy(_v);
        }
      }
      const landing = !s.landed && ability.u >= 1;
      if (landing) {
        s.landed = true;
        const at = this._pointOf(ability, 1) ?? s.last;
        // A disputed landing is drawn by the transfer or by the committed
        // terrain event, never speculatively by both renderers.
        if (this.app.metamorphosis?.arbitratesLanding?.(ability)) this.own.delete(s.castId);
        else if (this.enabled && !ability.hasAuthoredContactEffects) {
          const radius = s.isLine ? EVENT_RADIUS.impact : Math.min(2.6, Math.max(1.2, (s.radius ?? EVENT_RADIUS.impact) * 0.7));
          if (s.low) this.counterContact(s.element, 'impact', at.x, at.z, radius);
          else this.burst(s.element, 'impact', at.x, at.z, radius);
        }
      }
      if (!alive) {
        this.tracked.delete(ability);
        if (s.castId) {
          this.own.delete(s.castId);
          this.hitsPerCast.delete(s.castId);
        }
      }
    }

    for (let i = this.live.length - 1; i >= 0; i--) {
      const v = this.live[i];
      v.age += dt;
      if (v.age >= v.life) {
        this._release(i);
        continue;
      }
      v.mesh.position.y += v.rise * dt;
      this._place(v);
    }
    // Spatially local normalization. Distant effects retain their contrast.
    // At most 40 pooled volumes, with no per-frame allocations.
    for (const v of this.live) {
      let overlap = 0;
      const p = v.mesh.position;
      for (const other of this.live) {
        const q = other.mesh.position;
        const dx = p.x-q.x, dz = p.z-q.z;
        const reach = Math.max(.1, other.mesh.scale.x, other.mesh.scale.z);
        const weight = Math.max(0, 1 - (dx*dx + dz*dz)/(reach*reach));
        overlap += weight * other.mesh.material.uniforms.uFade.value;
      }
      v.mesh.material.uniforms.uIntensity.value /= 1 + 1.8 * Math.max(0, overlap - 1);
    }
    if (this.hitsPerCast.size > 256) this.hitsPerCast.clear();
  }

  _pointOf(ability, u = null) {
    if (u !== null && typeof ability.pointAt === 'function') {
      try {
        return ability.pointAt(u, new Vector3());
      } catch {
        /* a pack without a path */
      }
    }
    const p = ability.position;
    if (p && Number.isFinite(p.x)) return p;
    if (typeof ability.pointAt === 'function' && Number.isFinite(ability.u)) {
      try {
        return ability.pointAt(Math.min(1, ability.u), new Vector3());
      } catch {
        return null;
      }
    }
    return ability.origin ?? null;
  }

  _release(i) {
    const [v] = this.live.splice(i, 1);
    v.mesh.visible = false;
    this.group.remove(v.mesh);
    this.free.push(v);
  }

  clear() {
    while (this.live.length) this._release(this.live.length - 1);
    this.tracked.clear();
    this.own.clear();
    this.hitsPerCast.clear();
  }

  dispose() {
    this.clear();
    for (const v of this.free) v.mesh.material.dispose();
    this.free.length = 0;
    this.group.removeFromParent();
  }

  /** Editor folder. */
  buildEditor(gui) {
    const folder = gui.addFolder('Volumetric layers');
    folder.add(this, 'enabled').name('on');
    folder.add(this, 'intensity', 0, 2.5, 0.05).name('intensity');
    folder.add(this, 'trails').name('travel wakes');
    folder.add(this, 'steps', 6, 28, 1).name('raymarch steps');
    folder.add({ clear: () => this.clear() }, 'clear').name('clear volumes');
    folder.close();
    return folder;
  }
}

