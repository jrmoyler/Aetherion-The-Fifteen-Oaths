// Fracture Rift world visual: a swirling vertical portal over a pulsing ground ward, a tall light
// column readable from a distance, and a few orbiting shards. Procedural geometry + shaders only.
//
//   const rv = createRiftVisuals(ctx)
//   rv.sync(list)     list of {id, x, y, z, tier, active}: adds / removes / updates portals
//   rv.update(dt)     per frame (called by the owner; it does not register its own updater)
//   rv.dispose()
import * as THREE from 'three';
import { guardEffects } from './fight-clarity.js';
import { fxTier } from './fx-palette.js';

const ENTRY_RADIUS = 9; // shared/sim/rifts.js RIFT.radius
const ARENA_RADIUS = 48; // RIFT.arena
const DISTORT_RANGE = 68;

// tier 1 cool violet -> tier 10 molten crimson-gold
function tierColors(tier) {
  const f = Math.min(1, Math.max(0, (tier - 1) / 9));
  const a = new THREE.Color('#7a5cff').lerp(new THREE.Color('#ff3a2a'), f);
  const b = new THREE.Color('#6ff2ff').lerp(new THREE.Color('#ffc65a'), f);
  return { a, b };
}

const PORTAL_VS = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const PORTAL_FS = /* glsl */`
  uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uActive; uniform float uFade;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float speed = mix(0.95, 2.35, uActive);
    // Domain-warped polar plasma field with counter-rotating vortex arms
    vec2 warpIn = vec2(ang * 1.4, r * 4.2 - uTime * 0.55);
    float warp = (fbm(warpIn) - 0.5) * 1.35;
    float logR = log(r + 0.05);
    float armA = 0.5 + 0.5 * sin(ang * 3.0 + logR * 4.6 - uTime * speed + warp * 2.4);
    float armB = 0.5 + 0.5 * sin(ang * 5.0 - logR * 3.1 + uTime * speed * 0.72 - warp * 1.8);
    float n = fbm(vec2((ang + warp) * 1.8, r * 5.5 - uTime * 0.85));
    float filaments = pow(armA, 1.5) * (0.45 + 0.55 * n) + pow(armB, 2.4) * 0.52 * (0.5 + 0.5 * n);
    // Dark gravitational event-horizon core ringed by an incandescent photon accretion halo
    float horizon = 1.0 - smoothstep(0.12, 0.34, r);
    float photon = exp(-pow((r - 0.33) / 0.055, 2.0)) * (0.85 + 0.15 * sin(uTime * 3.4 + ang * 4.0));
    // View-space Fresnel energy rim + crisp outer portal boundary
    float fresnel = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0), 2.1);
    float outerBand = smoothstep(0.76, 0.93, r) * (1.0 - smoothstep(0.93, 1.0, r));
    float rim = outerBand * (1.15 + 0.75 * fresnel) + smoothstep(0.6, 0.98, r) * (1.0 - smoothstep(0.93, 1.0, r)) * fresnel * 0.65;
    float outerEnv = 1.0 - smoothstep(0.28, 0.96, r);
    float body = outerEnv * (1.0 - horizon * 0.92) * (0.28 + 0.72 * filaments);
    vec3 abyss = mix(vec3(0.012, 0.008, 0.022), uA * 0.08, 0.35);
    vec3 plasma = mix(uA, uB, clamp(armA * 0.6 + armB * 0.4, 0.0, 1.0)) * body * 1.45;
    vec3 ringGlow = mix(uB, vec3(1.0, 0.96, 1.0), 0.45) * photon * 1.35 + uB * rim * 1.45;
    vec3 col = mix(plasma + ringGlow, abyss, horizon * 0.94);
    float alpha = clamp(max(horizon * 0.96, body + photon * 0.9 + rim), 0.0, 1.0) * uFade;
    gl_FragColor = vec4(min(col, vec3(2.0)), alpha);
  }
`;
const RING_FS = /* glsl */`
  uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uFade; uniform float uActive;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p);
    if (r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float band = smoothstep(0.86, 0.965, r) * (1.0 - smoothstep(0.965, 1.0, r));
    float midRing = (1.0 - smoothstep(0.0, 0.022, abs(r - 0.78))) * 0.65;
    float inRing = (1.0 - smoothstep(0.0, 0.018, abs(r - 0.58))) * 0.42;
    // Crisp counter-rotating arcane ward ticks between the concentric ward rings
    float spin = mix(0.32, 0.75, uActive);
    float tOuter = abs(fract((ang + uTime * spin) / 6.2831853 * 24.0 + 0.5) - 0.5);
    float tick1 = (1.0 - smoothstep(0.12, 0.28, tOuter)) * step(0.80, r) * step(r, 0.92);
    float tInner = abs(fract((ang - uTime * spin * 1.45) / 6.2831853 * 16.0 + 0.5) - 0.5);
    float tick2 = (1.0 - smoothstep(0.14, 0.3, tInner)) * step(0.61, r) * step(r, 0.74) * 0.72;
    float pulse = 0.5 + 0.5 * sin(r * 26.0 - uTime * 3.5);
    float inner = (1.0 - smoothstep(0.2, 0.96, r)) * 0.14 * pulse;
    float ward = band * (0.72 + 0.28 * sin(uTime * 2.0)) + midRing + inRing + (tick1 + tick2) * 0.65 + inner;
    float a = clamp(ward * uFade, 0.0, 1.0);
    vec3 c = mix(uA, uB, clamp(pulse * 0.65 + (tick1 + band) * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(min(c * a * 1.35, vec3(2.0)), a);
  }
`;
const BEAM_FS = /* glsl */`
  uniform float uTime; uniform vec3 uB; uniform float uFade;
  varying vec2 vUv;
  void main() {
    float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float up = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6);
    float flicker = 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 6.0);
    float a = clamp(edge * edge * up * flicker * 0.55 * uFade, 0.0, 1.0);
    gl_FragColor = vec4(min(uB * a * 1.5, vec3(2.0)), a);
  }
`;
const DISTORT_FS = /* glsl */`
  uniform float uTime; uniform float uActive; uniform float uFade;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0 || r < 0.001) discard;
    float ang = atan(p.y, p.x);
    vec2 radial = p / r;
    vec2 tangent = vec2(-radial.y, radial.x);
    float speed = mix(1.4, 3.0, uActive);
    float swirl = sin(ang * 3.0 + log(r + 0.08) * 5.0 - uTime * speed);
    float pull = cos(r * 10.0 - uTime * speed * 1.1);
    vec2 offset = clamp(tangent * (0.65 + 0.35 * swirl) + radial * pull * 0.35, vec2(-1.0), vec2(1.0));
    float window = smoothstep(0.08, 0.26, r) * (1.0 - smoothstep(0.55, 1.0, r)) * uFade;
    if (window < 0.004) discard;
    float strength = mix(0.42, 0.75, uActive) * window;
    gl_FragColor = vec4(offset * 0.5 + 0.5, strength, window);
  }
`;

function shaderMat(fs, uniforms, { blending = THREE.AdditiveBlending, side = THREE.DoubleSide, depthTest = true } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: PORTAL_VS, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, depthTest,
    blending, side, toneMapped: false,
  });
}

export function createRiftVisuals(ctx) {
  const scene = ctx.scene;
  const tier = fxTier(ctx.quality);
  const low = tier.name === 'low';
  const root = new THREE.Group();
  root.name = 'fracture-rifts';
  scene?.add(guardEffects(root));
  const shared = {
    disc: new THREE.CircleGeometry(1, low ? 40 : 72),
    ring: new THREE.PlaneGeometry(2, 2),
    beam: new THREE.CylinderGeometry(0.9, 0.35, 70, low ? 12 : 32, 1, true),
    shard: new THREE.LatheGeometry([[0.001, -0.5], [0.1, -0.24], [0.13, 0.08], [0.001, 0.46]].map((p) => new THREE.Vector2(...p)), 6),
    rim: new THREE.TorusGeometry(3.15, 0.07, low ? 6 : 12, low ? 48 : 128),
  };
  const shardMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const portals = new Map();
  let time = 0, distorting = false;
  const tmp = new THREE.Object3D();
  const camPos = new THREE.Vector3();
  const canDistort = () => tier.distortion && !ctx.actors?.orbit?.reducedMotion;

  function make(r) {
    const { a, b } = tierColors(r.tier ?? 1);
    const uniforms = { uTime: { value: 0 }, uA: { value: a }, uB: { value: b }, uActive: { value: 0 }, uFade: { value: 0 } };
    const g = new THREE.Group();
    g.position.set(r.x, r.y ?? 0, r.z);
    const face = new THREE.Group(); // billboards around Y toward the camera
    face.position.y = 3.6;
    const disc = new THREE.Mesh(shared.disc, shaderMat(PORTAL_FS, uniforms, { blending: THREE.NormalBlending }));
    disc.name = 'RiftPortalDisc';
    disc.scale.setScalar(3.2);
    const rimMat = new THREE.MeshBasicMaterial({ color: b.clone(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const rim = new THREE.Mesh(shared.rim, rimMat);
    face.add(disc, rim);
    let distort = null;
    if (tier.distortion) {
      distort = new THREE.Mesh(shared.disc, shaderMat(DISTORT_FS, uniforms, { blending: THREE.NormalBlending, depthTest: false }));
      distort.name = 'RiftVortexDistortion';
      distort.scale.setScalar(4.1);
      distort.layers.set(2);
      distort.frustumCulled = false;
      distort.visible = false;
      face.add(distort);
    }
    // ground ward: entry radius while open, arena radius while running
    const ring = new THREE.Mesh(shared.ring, shaderMat(RING_FS, uniforms));
    ring.name = 'RiftWardRing';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    ring.scale.setScalar(ENTRY_RADIUS);
    ring.material.polygonOffset = true; ring.material.polygonOffsetFactor = -4; ring.material.polygonOffsetUnits = -4;
    ring.renderOrder = 2;
    const beam = new THREE.Mesh(shared.beam, shaderMat(BEAM_FS, uniforms));
    beam.name = 'RiftLightBeam';
    beam.position.y = 35;
    const n = low ? 5 : 10;
    const shards = new THREE.InstancedMesh(shared.shard, shardMat.clone(), n);
    shards.material.color = b.clone();
    shards.frustumCulled = false;
    // No real light: adding/removing point lights would recompile every lit material in the scene.
    for (const m of [disc, rim, ring, beam]) m.frustumCulled = false;
    g.add(face, ring, beam, shards);
    root.add(g);
    return { g, face, ring, beam, shards, distort, uniforms, rimMat, n, seed: Math.random() * 10, active: false, dying: 0, fade: 0 };
  }

  function disposePortal(p) {
    root.remove(p.g);
    p.g.traverse((o) => { if (o.material && o.material !== shardMat) o.material.dispose?.(); });
    p.shards.dispose?.();
  }

  const api = {
    root,
    sync(list) {
      const seen = new Set();
      for (const r of list) {
        seen.add(r.id);
        let p = portals.get(r.id);
        if (!p) { p = make(r); portals.set(r.id, p); }
        p.dying = 0;
        p.active = !!r.active;
      }
      for (const [id, p] of portals) if (!seen.has(id) && !p.dying) p.dying = 1e-3;
    },
    update(dt) {
      time += dt;
      const cam = ctx.camera;
      if (cam) cam.getWorldPosition(camPos);
      const allowDistort = canDistort();
      let anyDistort = false;
      for (const [id, p] of portals) {
        const target = p.dying ? 0 : 1;
        p.fade += (target - p.fade) * Math.min(1, dt * (p.dying ? 2.5 : 1.5));
        if (p.dying && p.fade < 0.02) { disposePortal(p); portals.delete(id); continue; }
        const u = p.uniforms;
        u.uTime.value = time + p.seed;
        u.uActive.value += ((p.active ? 1 : 0) - u.uActive.value) * Math.min(1, dt * 2);
        u.uFade.value = p.fade;
        if (cam) p.face.rotation.y = Math.atan2(camPos.x - p.g.position.x, camPos.z - p.g.position.z);
        p.face.scale.setScalar((1 + 0.25 * u.uActive.value) * (0.6 + 0.4 * p.fade) * (1 + 0.03 * Math.sin(time * 2.1 + p.seed)));
        const rr = ENTRY_RADIUS + (ARENA_RADIUS - ENTRY_RADIUS) * u.uActive.value;
        p.ring.scale.setScalar(rr);
        p.rimMat.opacity = 0.9 * p.fade;
        p.shards.material.opacity = 0.85 * p.fade;
        if (p.distort) {
          const nearby = !cam || camPos.distanceTo(p.g.position) < DISTORT_RANGE;
          const show = allowDistort && nearby && p.fade > 0.02;
          p.distort.visible = show;
          if (show) anyDistort = true;
        }
        for (let i = 0; i < p.n; i++) {
          const a = time * (0.6 + 0.9 * u.uActive.value) + (i / p.n) * Math.PI * 2;
          const rad = 3.9 + 0.6 * Math.sin(time * 1.3 + i);
          tmp.position.set(Math.cos(a) * rad, 3.6 + Math.sin(time * 1.7 + i * 1.9) * 1.6, Math.sin(a) * rad);
          tmp.rotation.set(time * 1.1 + i, time * 0.7 + i, 0);
          tmp.scale.setScalar(0.7 + 0.5 * ((i * 7) % 3) / 2);
          tmp.updateMatrix();
          p.shards.setMatrixAt(i, tmp.matrix);
        }
        p.shards.instanceMatrix.needsUpdate = true;
      }
      distorting = anyDistort;
    },
    get count() { return portals.size; },
    get distorting() { return distorting && canDistort(); },
    dispose() {
      distorting = false;
      for (const p of portals.values()) disposePortal(p);
      portals.clear();
      for (const g of Object.values(shared)) g.dispose();
      shardMat.dispose();
      scene?.remove(root);
      if (ctx.riftVisuals === api) ctx.riftVisuals = null;
    },
  };
  ctx.riftVisuals = api;
  return api;
}
