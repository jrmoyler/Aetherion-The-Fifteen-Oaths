import {
  AdditiveBlending,
  BufferAttribute,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  SphereGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  RingGeometry,
  ShaderMaterial,
  TetrahedronGeometry,
  Vector3
} from 'three';
import { AbilityPhase } from '../Ability.js';
import { LAYER } from '../../core/Layers.js';
import { frame } from '../../core/FrameUniforms.js';
import { ParticleShape } from '../../particles/ParticleSystem.js';

/**
 * FORCE IMPACT — the shared language every Force cast speaks on its beat.
 *
 * Force is raw kinetic transfer, so whatever a cast's own hero looks like, the
 * moment it lands the floor answers the same way a real blow does:
 *
 *   1. a shock front — a hot-edged ring slamming out across the floor, dragging
 *      a second, dark dust front behind it;
 *   2. a fracture star — jagged cracks split the floor radially from the point
 *      of impact, glowing at the seam and cooling to a dark scar that stays;
 *   3. a shard burst — lit slabs thrown outward on ballistic arcs that bounce,
 *      skid and settle;
 *   4. dust and chips on the particle engine;
 *   5. before the beat, a faint gather ring contracts onto the point of impact
 *      (anticipation: pressure building).
 *
 * Presentation only. The layer reads a cast's phase and position, never writes
 * to it. Pooled; nothing allocates per frame.
 */

const SHARDS = 34;
const CRACKS = 9;
const _pos = new Vector3();
const _emit = {};
const _up = new Vector3(0, 1, 0);
const dummy = new Object3D();
const tmpColor = new Color();

const BAND_VERT = /* glsl */ `
  varying float vRad;
  varying float vAng;
  void main() {
    vRad = (length(position.xz) - 0.8) / 0.2;
    vAng = atan(position.z, position.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BAND_FRAG = /* glsl */ `
  precision highp float;
  uniform float uT;
  uniform float uGain;
  uniform float uSeed;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uDeep;
  uniform float uDust;
  varying float vRad;
  varying float vAng;
  void main() {
    float edge = clamp(vRad, 0.0, 1.0);
    float rag = 0.7 + 0.3 * sin(vAng * 11.0 + uSeed) * sin(vAng * 4.0 - uSeed * 2.3) + 0.12 * sin(vAng * 31.0 + uSeed * 5.0);
    float life = 1.0 - smoothstep(0.55, 1.0, uT);
    float a = pow(edge, uDust > 0.5 ? 0.8 : 1.7) * life * rag;
    vec3 col = mix(uDeep, uMid, smoothstep(0.1, 0.8, edge));
    col = mix(col, uHot, pow(edge, 6.0) * (1.0 - uT * 0.8));
    gl_FragColor = vec4(col * uGain, clamp(a * uGain, 0.0, 1.0));
  }
`;

const CRACK_VERT = /* glsl */ `
  attribute float aU;
  attribute float aW;
  varying float vU;
  varying float vW;
  void main() {
    vU = aU;
    vW = aW;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRACK_FRAG = /* glsl */ `
  precision highp float;
  uniform float uGrow;
  uniform float uHeat;
  uniform float uFade;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uDark;
  varying float vU;
  varying float vW;
  void main() {
    float vis = 1.0 - smoothstep(uGrow - 0.08, uGrow, vU);
    float core = 1.0 - abs(vW);
    float heat = uHeat * (1.0 - vU * 0.45);
    vec3 glow = mix(uMid, uHot, core * core);
    vec3 col = mix(uDark, glow, clamp(heat * pow(core, 1.3) * 1.4, 0.0, 1.0));
    float a = vis * (1.0 - pow(abs(vW), 3.0)) * uFade;
    gl_FragColor = vec4(col, a * 0.96);
  }
`;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

function crackGeometry(seed) {
  const r = rng(seed);
  const pos = [];
  const aU = [];
  const aW = [];
  const idx = [];
  const strip = (x0, z0, ang, len, segs, width) => {
    let x = x0;
    let z = z0;
    let a = ang;
    const base = pos.length / 3;
    const startR = Math.hypot(x0, z0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const w = width * (1 - 0.72 * t);
      const nx = -Math.sin(a);
      const nz = Math.cos(a);
      for (let k = -1; k <= 1; k++) {
        pos.push(x + nx * w * k, 0, z + nz * w * k);
        aU.push(Math.min(1, startR + len * t));
        aW.push(k);
      }
      a += (r() - 0.5) * 0.7;
      const step = (len / segs) * (0.8 + r() * 0.4);
      x += Math.cos(a) * step;
      z += Math.sin(a) * step;
    }
    for (let i = 0; i < segs; i++) {
      const o = base + i * 3;
      idx.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4);
    }
    return { x, z };
  };
  for (let i = 0; i < CRACKS; i++) {
    const ang = (i / CRACKS) * Math.PI * 2 + (r() - 0.5) * 0.45;
    const len = 0.78 + r() * 0.2;
    strip(Math.cos(ang) * 0.05, Math.sin(ang) * 0.05, ang, len, 9, 0.04);
    for (const at of [0.35, 0.62]) {
      if (r() < 0.8) {
        const bx = Math.cos(ang) * (0.05 + len * at);
        const bz = Math.sin(ang) * (0.05 + len * at);
        const side = r() < 0.5 ? -1 : 1;
        strip(bx, bz, ang + side * (0.5 + r() * 0.35), 0.28 + r() * 0.16, 4, 0.024);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aU', new BufferAttribute(new Float32Array(aU), 1));
  g.setAttribute('aW', new BufferAttribute(new Float32Array(aW), 1));
  g.setIndex(idx);
  return g;
}

function bandMaterial(blending, dust) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    uniforms: {
      uT: { value: 0 },
      uGain: { value: 1 },
      uSeed: { value: 0 },
      uDust: { value: dust ? 1 : 0 },
      uHot: { value: new Color() },
      uMid: { value: new Color() },
      uDeep: { value: new Color() }
    },
    vertexShader: BAND_VERT,
    fragmentShader: BAND_FRAG
  });
}

const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * @param {object} cast  the ability this layer belongs to
 * @param {object} o
 *   hot / mid / deep : the 4-stop ramp (hex) — hot edge, body, dark deep tone
 *   shard            : hex of the thrown slabs
 *   dust             : hex of the dust front
 *   radius(cast)     : metres the shock front reaches
 *   focus(cast,out)  : where the blow lands (default: the front's position)
 *   strength         : 0..1.5 scale for shards / dust
 *   gather           : contract a pressure ring during travel (default true)
 *   shards           : how many slabs (default 22, max 34)
 *   life(cast)       : seconds the scar and slabs may live (default: the cast's remaining impact + fade)
 */
export function createForceImpact(cast, o = {}) {
  const group = new Group();
  group.name = 'ForceImpact';
  const hot = new Color(o.hot ?? '#ffd9a0');
  const mid = new Color(o.mid ?? '#ff7a30');
  const deep = new Color(o.deep ?? '#3a0f08');
  const dustColor = new Color(o.dust ?? '#5b4a40');
  const shardColor = new Color(o.shard ?? '#4a3d38');

  const shockMat = bandMaterial(AdditiveBlending, false);
  const dustMat = bandMaterial(NormalBlending, true);
  const gatherMat = bandMaterial(AdditiveBlending, false);
  for (const m of [shockMat, gatherMat]) {
    m.uniforms.uHot.value.copy(hot);
    m.uniforms.uMid.value.copy(mid);
    m.uniforms.uDeep.value.copy(deep);
  }
  dustMat.uniforms.uHot.value.copy(dustColor).lerp(hot, 0.18);
  dustMat.uniforms.uMid.value.copy(dustColor);
  dustMat.uniforms.uDeep.value.copy(dustColor).multiplyScalar(0.35);

  const bandGeo = new RingGeometry(0.8, 1, 96, 1).rotateX(-Math.PI / 2);
  const makeBand = (mat, order) => {
    const m = new Mesh(bandGeo, mat);
    m.layers.set(LAYER.VFX);
    m.renderOrder = order;
    m.frustumCulled = false;
    m.visible = false;
    group.add(m);
    return m;
  };
  const shock = makeBand(shockMat, 6);
  const dustRing = makeBand(dustMat, 4);
  const gather = makeBand(gatherMat, 5);

  const crackMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    uniforms: {
      uGrow: { value: 0 },
      uHeat: { value: 1 },
      uFade: { value: 1 },
      uHot: { value: hot.clone() },
      uMid: { value: mid.clone() },
      uDark: { value: deep.clone().multiplyScalar(0.55) }
    },
    vertexShader: CRACK_VERT,
    fragmentShader: CRACK_FRAG
  });
  const crackGeo = crackGeometry(o.seed ?? 7331);
  const cracks = new Mesh(crackGeo, crackMat);
  cracks.layers.set(LAYER.VFX);
  cracks.renderOrder = 3;
  cracks.frustumCulled = false;
  cracks.visible = false;
  group.add(cracks);

  // Pressure dome: a fresnel shell that slams outward over the impact and a white flash disc.
  const domeMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: { uT: { value: 0 }, uHot: { value: hot.clone() }, uMid: { value: mid.clone() } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vH = position.y; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `precision highp float; uniform float uT; uniform vec3 uHot; uniform vec3 uMid; varying vec3 vN; varying vec3 vV; varying float vH;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float band = 0.55 + 0.45*sin(vH*26.0 - uT*18.0);
        float life = 1.0 - smoothstep(0.0, 1.0, uT);
        vec3 c = mix(uMid, uHot, f);
        gl_FragColor = vec4(c*(0.35+1.2*f), clamp(f*band*life*1.1, 0.0, 1.0)); }`
  });
  const domeGeo = new SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new Mesh(domeGeo, domeMat);
  dome.layers.set(LAYER.VFX);
  dome.renderOrder = 7;
  dome.frustumCulled = false;
  dome.visible = false;
  group.add(dome);
  const flashMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { uA: { value: 0 }, uHot: { value: hot.clone() } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; uniform float uA; uniform vec3 uHot; varying vec2 vP;
      void main(){ float r = length(vP); float a = atan(vP.y, vP.x);
        float star = 0.6 + 0.4*pow(abs(sin(a*5.0)), 6.0);
        float g = pow(1.0 - clamp(r,0.0,1.0), 2.4) * star;
        gl_FragColor = vec4(mix(uHot, vec3(1.0), g)*g*2.0, g*uA); }`
  });
  const flashGeo = new CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const flash = new Mesh(flashGeo, flashMat);
  flash.layers.set(LAYER.VFX);
  flash.renderOrder = 8;
  flash.frustumCulled = false;
  flash.visible = false;
  group.add(flash);

  // Thrown slabs: lit, opaque, with an emissive hint on the freshly broken face.
  const shardCount = Math.min(SHARDS, o.shards ?? 22);
  // Thrown slabs: a chunky quarried block with jittered corners, flat-shaded.
  const shardGeo = (() => {
    const g = new BoxGeometry(0.8, 0.42, 0.62, 1, 1, 1).toNonIndexed();
    const jr = rng(91);
    const seen = new Map();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
      if (!seen.has(key)) seen.set(key, [(jr() - 0.5) * 0.22, (jr() - 0.5) * 0.14, (jr() - 0.5) * 0.2]);
      const j = seen.get(key);
      p.setXYZ(i, p.getX(i) + j[0], p.getY(i) + j[1], p.getZ(i) + j[2]);
    }
    g.computeVertexNormals();
    return g;
  })();
  const shardMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.25,
    emissive: mid.clone(),
    emissiveIntensity: 0.0
  });
  const shards = new InstancedMesh(shardGeo, shardMat, shardCount);
  shards.instanceMatrix.setUsage(DynamicDrawUsage);
  shards.layers.set(LAYER.WORLD);
  shards.castShadow = true;
  shards.receiveShadow = true;
  shards.frustumCulled = false;
  shards.visible = false;
  const colors = new Float32Array(shardCount * 3);
  const sr = rng(o.seed ?? 7331);
  for (let i = 0; i < shardCount; i++) {
    tmpColor.copy(shardColor).multiplyScalar(0.7 + sr() * 0.7);
    tmpColor.toArray(colors, i * 3);
  }
  shards.instanceColor = new InstancedBufferAttribute(colors, 3);
  group.add(shards);

  const px = new Float32Array(shardCount);
  const py = new Float32Array(shardCount);
  const pz = new Float32Array(shardCount);
  const vx = new Float32Array(shardCount);
  const vy = new Float32Array(shardCount);
  const vz = new Float32Array(shardCount);
  const rx = new Float32Array(shardCount);
  const ry = new Float32Array(shardCount);
  const rz = new Float32Array(shardCount);
  const sx = new Float32Array(shardCount);
  const sy = new Float32Array(shardCount);
  const sz = new Float32Array(shardCount);
  const size = new Float32Array(shardCount);

  let particlesReady = false;
  let dust = null;
  let chips = null;
  const ensureParticles = () => {
    if (particlesReady) return;
    particlesReady = true;
    const engine = cast.ctx && cast.ctx.particles;
    if (!engine) return;
    dust = engine.get('forcefx.dust', { capacity: 600, shape: ParticleShape.SMOKE, additive: false, curl: true, softFade: 0.65 });
    chips = engine.get('forcefx.chip', { capacity: 400, shape: ParticleShape.CHIP, additive: false, lit: true, softFade: 0.15 });
  };

  const state = {
    armed: false,
    t: 0,
    x: 0,
    z: 0,
    radius: 3,
    seed: 0,
    life: 3.2
  };

  const fillEmit = (position, radius, direction, speed, spread, sz0, life) => {
    _emit.position = position;
    _emit.radius = radius;
    _emit.direction = direction;
    _emit.speed = speed;
    _emit.speedVariance = 0.45;
    _emit.spread = spread;
    _emit.inherit = null;
    _emit.anchor = null;
    _emit.size = sz0;
    _emit.sizeVariance = 0.5;
    _emit.life = life;
    _emit.lifeVariance = 0.35;
    _emit.spin = 2;
    _emit.tint = null;
    _emit.time = frame.uTime.value;
  };

  function hideAll() {
    shock.visible = false;
    dustRing.visible = false;
    gather.visible = false;
    cracks.visible = false;
    shards.visible = false;
    dome.visible = false;
    flash.visible = false;
  }

  function trigger() {
    state.armed = true;
    state.t = 0;
    state.seed = Math.random() * 20;
    if (o.focus) o.focus(cast, _pos);
    else _pos.copy(cast.position);
    state.x = _pos.x;
    state.z = _pos.z;
    state.radius = Math.max(0.8, o.radius ? o.radius(cast) : 3);
    const remaining = (cast.impactDuration || 1.5) + (cast.fadeDuration || 1.5) - (cast.impactTime || 0);
    state.life = Math.max(0.9, Math.min(3.6, o.life ? o.life(cast) : remaining));
    const k = o.strength ?? 1;
    const rr = Math.random;
    for (let i = 0; i < shardCount; i++) {
      const a = rr() * Math.PI * 2;
      const rad = state.radius * (0.06 + rr() * 0.22);
      px[i] = state.x + Math.cos(a) * rad;
      pz[i] = state.z + Math.sin(a) * rad;
      py[i] = 0.1 + rr() * 0.2;
      const sp = (2.2 + rr() * 4.2) * (0.6 + state.radius * 0.12) * k;
      vx[i] = Math.cos(a) * sp;
      vz[i] = Math.sin(a) * sp;
      vy[i] = (3.2 + rr() * 4.2) * (0.8 + k * 0.25);
      rx[i] = rr() * 6;
      ry[i] = rr() * 6;
      rz[i] = rr() * 6;
      sx[i] = (rr() - 0.5) * 14;
      sy[i] = (rr() - 0.5) * 14;
      sz[i] = (rr() - 0.5) * 14;
      size[i] = (0.2 + rr() * 0.34) * (0.75 + state.radius * 0.12);
    }
    ensureParticles();
    _pos.set(state.x, 0.08, state.z);
    if (dust) {
      fillEmit(_pos, state.radius * 0.35, _up, 2.2 + state.radius * 0.4, 1.35, 0.55 + state.radius * 0.1, 1.5);
      dust.emit(Math.round(34 * k), _emit);
    }
    if (chips) {
      fillEmit(_pos, state.radius * 0.2, _up, 6 + state.radius * 0.6, 1.1, 0.12, 1.1);
      chips.emit(Math.round(26 * k), _emit);
    }
    cast.lightBoost = Math.max(cast.lightBoost || 0, 0.9);
  }

  function writeBand(mesh, mat, t, scale, y, gain) {
    mesh.visible = t < 1;
    if (!mesh.visible) return;
    mesh.position.set(state.x, y, state.z);
    mesh.scale.set(scale, 1, scale);
    mat.uniforms.uT.value = t;
    mat.uniforms.uGain.value = gain;
    mat.uniforms.uSeed.value = state.seed;
  }

  function stepShards(dt) {
    const T = state.t;
    const total = state.life * 0.85;
    let any = false;
    for (let i = 0; i < shardCount; i++) {
      const ground = size[i] * 0.16;
      vy[i] -= 17 * dt;
      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
      pz[i] += vz[i] * dt;
      if (py[i] < ground) {
        py[i] = ground;
        if (Math.abs(vy[i]) > 1.2) {
          vy[i] = -vy[i] * 0.3;
          vx[i] *= 0.62;
          vz[i] *= 0.62;
          sx[i] *= 0.45;
          sy[i] *= 0.45;
          sz[i] *= 0.45;
        } else {
          vy[i] = 0;
          const drag = Math.exp(-7 * dt);
          vx[i] *= drag;
          vz[i] *= drag;
          sx[i] *= drag;
          sy[i] *= drag;
          sz[i] *= drag;
        }
      }
      rx[i] += sx[i] * dt;
      ry[i] += sy[i] * dt;
      rz[i] += sz[i] * dt;
      const grow = Math.min(1, T / 0.06);
      const shrink = 1 - Math.max(0, (T - total * 0.7) / (total * 0.3));
      const s = size[i] * grow * Math.max(0, shrink);
      if (s > 0.002) any = true;
      dummy.position.set(px[i], py[i], pz[i]);
      dummy.rotation.set(rx[i], ry[i], rz[i]);
      dummy.scale.set(s * 1.25, s * 0.5, s * 0.95);
      dummy.updateMatrix();
      shards.setMatrixAt(i, dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
    shards.visible = any;
    // The freshly broken faces are hot for a heartbeat, then cold stone.
    shardMat.emissiveIntensity = 0.9 * Math.max(0, 1 - T / 0.55);
  }

  return {
    group,
    reset() {
      state.armed = false;
      state.t = 0;
      hideAll();
    },
    update(c, dt) {
      if (!c.isActive) {
        if (state.armed) {
          state.armed = false;
          hideAll();
        }
        return;
      }
      if (!state.armed) {
        if (c.phase !== AbilityPhase.TRAVEL) {
          trigger();
        } else if (o.gather === false) {
          return;
        } else {
          // Anticipation: pressure building — a faint ring contracts onto the mark.
          if (o.focus) o.focus(c, _pos);
          else _pos.copy(c.position);
          const R = Math.max(0.8, o.radius ? o.radius(c) : 3);
          const p = Math.min(1, Math.max(0, (c.u - 0.35) / 0.65));
          state.x = _pos.x;
          state.z = _pos.z;
          state.seed = c.age * 3;
          writeBand(gather, gatherMat, 1 - p * 0.9, R * (1.5 - 1.15 * p), 0.045, 0.18 + p * 0.5);
          gather.visible = p > 0.02;
          return;
        }
      }
      state.t += dt;
      const T = state.t;
      gather.visible = false;
      writeBand(shock, shockMat, T / 0.55, state.radius * (0.15 + 0.95 * easeOut(T / 0.55)), 0.05, 1.15);
      writeBand(dustRing, dustMat, T / 0.95, state.radius * (0.2 + 1.25 * easeOut(T / 0.95)), 0.06, 0.62);
      // Fracture star: splits outward fast, glows at the seam, cools to a scar that lingers.
      cracks.visible = T < state.life;
      cracks.position.set(state.x, 0.035, state.z);
      cracks.scale.set(state.radius * 1.05, 1, state.radius * 1.05);
      crackMat.uniforms.uGrow.value = 1.04 * easeOut(T / 0.3);
      crackMat.uniforms.uHeat.value = Math.max(0, 1 - T / 1.5);
      crackMat.uniforms.uFade.value = 1 - Math.min(1, Math.max(0, (T - state.life * 0.62) / (state.life * 0.38)));
      // Pressure dome + impact flash on the first beats.
      const dT = T / 0.5;
      dome.visible = dT < 1;
      if (dome.visible) {
        const r = state.radius * (0.2 + 0.7 * easeOut(dT));
        dome.position.set(state.x, 0.02, state.z);
        dome.scale.set(r, r * 0.55, r);
        domeMat.uniforms.uT.value = dT;
      }
      const fT = T / 0.22;
      flash.visible = fT < 1;
      if (flash.visible) {
        const fr = state.radius * (0.25 + 0.5 * easeOut(fT));
        flash.position.set(state.x, 0.12, state.z);
        flash.scale.set(fr, 1, fr);
        flashMat.uniforms.uA.value = 1 - fT;
      }
      stepShards(dt);
    },
    dispose() {
      bandGeo.dispose();
      crackGeo.dispose();
      shardGeo.dispose();
      domeGeo.dispose();
      flashGeo.dispose();
      domeMat.dispose();
      flashMat.dispose();
      shockMat.dispose();
      dustMat.dispose();
      gatherMat.dispose();
      crackMat.dispose();
      shardMat.dispose();
      shards.dispose();
    }
  };
}

/**
 * Wire a ForceImpact layer into an Ability subclass without touching its own
 * code paths: it is built after the class's `createShaders`, reset in
 * `onSpawn`, stepped after `update`, and freed in `dispose`.
 */
export function installForceImpact(AbilityClass, options) {
  const proto = AbilityClass.prototype;
  const createShaders = proto.createShaders;
  const onSpawn = proto.onSpawn;
  const update = proto.update;
  const dispose = proto.dispose;
  proto.createShaders = function patchedCreateShaders(...args) {
    createShaders.apply(this, args);
    this.forceImpact = createForceImpact(this, options);
    this.group.add(this.forceImpact.group);
  };
  proto.onSpawn = function patchedOnSpawn(...args) {
    this.forceImpact.reset();
    return onSpawn.apply(this, args);
  };
  proto.update = function patchedUpdate(dt) {
    update.call(this, dt);
    this.forceImpact.update(this, dt);
  };
  proto.dispose = function patchedDispose(...args) {
    if (this.forceImpact) this.forceImpact.dispose();
    return dispose.apply(this, args);
  };
  return AbilityClass;
}
