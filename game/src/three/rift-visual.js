// Fracture Rift world visual: a swirling vertical portal over a pulsing ground ward, a tall light
// column readable from a distance, and a few orbiting shards. Procedural geometry + shaders only.
//
//   const rv = createRiftVisuals(ctx)
//   rv.sync(list)     list of {id, x, y, z, tier, active}: adds / removes / updates portals
//   rv.update(dt)     per frame (called by the owner; it does not register its own updater)
//   rv.dispose()
import * as THREE from 'three';

const ENTRY_RADIUS = 9; // shared/sim/rifts.js RIFT.radius
const ARENA_RADIUS = 48; // RIFT.arena

// tier 1 cool violet -> tier 10 molten crimson-gold
function tierColors(tier) {
  const f = Math.min(1, Math.max(0, (tier - 1) / 9));
  const a = new THREE.Color('#7a5cff').lerp(new THREE.Color('#ff3a2a'), f);
  const b = new THREE.Color('#6ff2ff').lerp(new THREE.Color('#ffc65a'), f);
  return { a, b };
}

const PORTAL_VS = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const PORTAL_FS = /* glsl */`
  uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uActive; uniform float uFade;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float speed = mix(0.9, 2.2, uActive);
    // log-polar swirl: arms wind inward over time
    float swirl = ang * 3.0 + log(r + 0.04) * 4.5 - uTime * speed;
    float arms = 0.5 + 0.5 * sin(swirl);
    float n = fbm(vec2(swirl * 0.6, r * 5.0 - uTime * 0.7));
    float core = smoothstep(0.42, 0.0, r);
    float rim = smoothstep(0.78, 0.94, r) * smoothstep(1.0, 0.94, r);
    float body = smoothstep(1.0, 0.25, r) * (0.35 + 0.65 * arms * n);
    vec3 col = mix(uA, uB, arms * n) * body * 1.6 + uB * rim * 2.2 + vec3(1.0, 0.95, 1.0) * core * (0.55 + 0.45 * sin(uTime * 3.0));
    float alpha = clamp(body + rim + core * 0.8, 0.0, 1.0) * uFade;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;
const RING_FS = /* glsl */`
  uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uFade; uniform float uActive;
  varying vec2 vUv;
  void main() {
    // RingGeometry uv: x across the ring, use radial from the centre instead
    vec2 p = vUv * 2.0 - 1.0; float r = length(p);
    float band = smoothstep(0.86, 0.97, r) * smoothstep(1.0, 0.97, r);
    float pulse = 0.5 + 0.5 * sin(r * 26.0 - uTime * 3.5);
    float inner = smoothstep(0.97, 0.2, r) * 0.16 * pulse;
    float a = (band * (0.7 + 0.3 * sin(uTime * 2.0)) + inner) * uFade;
    vec3 c = mix(uA, uB, pulse);
    gl_FragColor = vec4(c * a * 1.4, a);
  }
`;
const BEAM_FS = /* glsl */`
  uniform float uTime; uniform vec3 uB; uniform float uFade;
  varying vec2 vUv;
  void main() {
    float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float up = pow(1.0 - vUv.y, 1.6);
    float flicker = 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 6.0);
    float a = edge * edge * up * flicker * 0.55 * uFade;
    gl_FragColor = vec4(uB * a * 1.5, a);
  }
`;

function additive(fs, uniforms, side = THREE.DoubleSide) {
  return new THREE.ShaderMaterial({
    vertexShader: PORTAL_VS, fragmentShader: fs, uniforms, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side, toneMapped: false,
  });
}

export function createRiftVisuals(ctx) {
  const scene = ctx.scene;
  const low = ctx.quality?.name === 'low';
  const root = new THREE.Group();
  root.name = 'fracture-rifts';
  scene?.add(root);
  const shared = {
    disc: new THREE.CircleGeometry(1, low ? 40 : 72),
    ring: new THREE.PlaneGeometry(2, 2),
    beam: new THREE.CylinderGeometry(0.9, 0.35, 70, low ? 12 : 32, 1, true),
    shard: new THREE.LatheGeometry([[0.001, -0.5], [0.1, -0.24], [0.13, 0.08], [0.001, 0.46]].map((p) => new THREE.Vector2(...p)), 6),
    rim: new THREE.TorusGeometry(3.15, 0.07, low ? 6 : 12, low ? 48 : 128),
  };
  const shardMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const portals = new Map();
  let time = 0;
  const tmp = new THREE.Object3D();
  const camPos = new THREE.Vector3();

  function make(r) {
    const { a, b } = tierColors(r.tier ?? 1);
    const uniforms = { uTime: { value: 0 }, uA: { value: a }, uB: { value: b }, uActive: { value: 0 }, uFade: { value: 0 } };
    const g = new THREE.Group();
    g.position.set(r.x, r.y ?? 0, r.z);
    const face = new THREE.Group(); // billboards around Y toward the camera
    face.position.y = 3.6;
    const disc = new THREE.Mesh(shared.disc, additive(PORTAL_FS, uniforms));
    disc.scale.setScalar(3.2);
    const rimMat = new THREE.MeshBasicMaterial({ color: b.clone(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const rim = new THREE.Mesh(shared.rim, rimMat);
    face.add(disc, rim);
    // ground ward: entry radius while open, arena radius while running
    const ring = new THREE.Mesh(shared.ring, additive(RING_FS, uniforms));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    ring.scale.setScalar(ENTRY_RADIUS);
    ring.material.polygonOffset = true; ring.material.polygonOffsetFactor = -4; ring.material.polygonOffsetUnits = -4;
    ring.renderOrder = 2;
    const beam = new THREE.Mesh(shared.beam, additive(BEAM_FS, uniforms));
    beam.position.y = 35;
    const n = low ? 5 : 10;
    const shards = new THREE.InstancedMesh(shared.shard, shardMat.clone(), n);
    shards.material.color = b.clone();
    shards.frustumCulled = false;
    // No real light: adding/removing point lights would recompile every lit material in the scene.
    for (const m of [disc, rim, ring, beam]) m.frustumCulled = false;
    g.add(face, ring, beam, shards);
    root.add(g);
    return { g, face, ring, beam, shards, uniforms, rimMat, n, seed: Math.random() * 10, active: false, dying: 0, fade: 0 };
  }

  function disposePortal(p) {
    root.remove(p.g);
    p.g.traverse((o) => { if (o.material && o.material !== shardMat) o.material.dispose?.(); });
    p.shards.dispose?.();
  }

  const api = {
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
    },
    get count() { return portals.size; },
    dispose() {
      for (const p of portals.values()) disposePortal(p);
      portals.clear();
      for (const g of Object.values(shared)) g.dispose();
      shardMat.dispose();
      scene?.remove(root);
    },
  };
  return api;
}
