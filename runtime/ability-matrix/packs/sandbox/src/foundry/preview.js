import { contactMark } from './contactMarks.js';
import { finishSurface } from '../materials/SurfaceFinish.js';
import { createContact } from './contact.js';
import {sampleTrack} from './timeline.js';
import * as T from 'three';
import { ELEMENT_GROUPS } from '../config/elements.js';
import { PRESENTATION_PRESETS, buildMantle, mantleMaterial } from './previewPresets.js';

const accents = new Map(ELEMENT_GROUPS.map((e) => [e.id, e.accent]));
const pi = Math.PI;
const clamp = (x) => Math.min(1, Math.max(0, x));
const phase = (t, curve) =>
  curve === 'pulse' ? 0.8 + 0.2 * Math.sin(t * 2 * pi) : curve === 'ease' ? t * t * (3 - 2 * t) : t;
function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}
function glow(color, opacity = 1) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
}
function circle(parent, radius, width, color, y) {
  const m = mesh(parent, new T.RingGeometry(radius - width, radius, 80), glow(color), 0, y, 0);
  m.rotation.x = -pi / 2;
  return m;
}

// Team markers remain visible even when a large area field overlaps both actors.
function sentinel(scene, team) {
  const root = new T.Group();
  scene.add(root);
  const steel = new T.MeshStandardMaterial({
    color: 0x48617c,
    metalness: 0.45,
    roughness: 0.41,
    flatShading: true,
  });
  const enamel = new T.MeshStandardMaterial({
    color: team,
    emissive: team,
    emissiveIntensity: 0.36,
    flatShading: true,
  });
  const black = new T.MeshStandardMaterial({ color: 0x111828, roughness: 0.51 });
  const axes = new T.OctahedronGeometry(1);
  mesh(root, axes, steel, 0, 0.79).scale.set(0.24, 0.44, 0.18);
  mesh(root, axes, enamel, 0, 0.88, 0.09).scale.set(0.21, 0.17, 0.14);
  mesh(root, new T.DodecahedronGeometry(0.137), black, 0, 1.24);
  mesh(root, new T.BoxGeometry(0.207, 0.04, 0.084), enamel, 0, 1.25, 0.088);
  for (const sign of [-1, 1]) {
    mesh(root, axes, steel, sign * 0.25, 1, 0).scale.set(0.145, 0.145, 0.2);
    mesh(root, axes, black, sign * 0.27, 0.775, 0.08).scale.set(0.089, 0.261, 0.096);
    mesh(root, axes, enamel, sign * 0.27, 0.65, 0.18).scale.set(0.09, 0.135, 0.092);
    mesh(root, new T.CylinderGeometry(0.109, 0.06, 0.53, 6), steel, sign * 0.124, 0.327, sign * 0.076);
    mesh(root, new T.BoxGeometry(0.155, 0.118, 0.27), black, sign * 0.124, 0.065, 0.05 + sign * 0.076);
  }
  const hp = circle(root, 0.44, 0.033, team, 0.026);
  return { root, hp, enamel };
}

// In crowd trials all static armor parts share a transform per actor.
// Keep the health ring and reactive enamel separate for each team member.
function crowdBatch(scene, count) {
  const template = sentinel(new T.Group(), 0);
  const parts = template.root.children.filter(m => m.material !== template.enamel && m !== template.hp);
  const matrix = new T.Matrix4();
  const batches = parts.map(part => {
    part.updateMatrix();
    const batch = new T.InstancedMesh(part.geometry, part.material, count);
    batch.frustumCulled = false;
    scene.add(batch);
    return batch;
  });
  template.hp.geometry.dispose();
  template.hp.material.dispose();
  template.enamel.dispose();
  return {
    update({root,hp,enamel},index) {
      if (root.children.length > 5) {
        // Only the four glowing parts and the ring remain unbatched.
        const keep = new Set([enamel,hp.material]);
        for (const part of [...root.children]) if (!keep.has(part.material)) root.remove(part);
      }
      root.updateMatrix();
      for (let j=0;j<batches.length;j++) {
        const batch = batches[j];
        batch.setMatrixAt(index, matrix.multiplyMatrices(root.matrix,parts[j].matrix));
      }
    },
    flush(size) {
      for (const batch of batches) {
        batch.count = size;
        batch.instanceMatrix.needsUpdate = true;
      }
    }
  };
}

function oscillator(context, voice, impact) {
  const osc = context.createOscillator(),
    gain = context.createGain(),
    now = context.currentTime;
  const base = { chime: 640, rumble: 82, strike: 295 }[voice];
  osc.type = voice === 'chime' ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * (impact ? 0.35 : 1.5), now + 0.18);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.044, now + 0.013);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(now + 0.34);
}

function part(group, geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  group.add(m);
  return m;
}

// One readable silhouette per element, independent of the shared delivery marker.
// These are what a 340px strip can still name.
function identityCore(element, color) {
  const group = new T.Group();
  const body = new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.72,
    roughness: 0.34,
    metalness: 0.16,
    flatShading: true,
  });
  const mineral = ['earth', 'nature', 'poison'].includes(element);
  finishSurface(body, mineral ? 'stone' : ['tech', 'time', 'force'].includes(element) ? 'alloy' : 'gem');
  const ink = new T.MeshStandardMaterial({ color: 0x070b14, roughness: 0.55, metalness: 0.04, flatShading: true });
  const cone = (r, h, n = 5) => new T.ConeGeometry(r, h, n);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const ring = (r, t) => new T.TorusGeometry(r, t, 8, 20);
  const ball = (r) => new T.IcosahedronGeometry(r, 0);
  const around = (n, spread, build) => {
    for (let i = 0; i < n; i++) build(i, (i / n) * pi * 2);
  };
  switch (element) {
    case 'fire':
      around(5, 0.2, (i, a) => part(group, cone(0.18 - i * 0.02, 1.05 - i * 0.08), body, Math.cos(a) * 0.16, 0.62, Math.sin(a) * 0.16, 0.18, a, 0));
      break;
    case 'frost':
      around(7, 0.34, (i, a) =>
        part(group, cone(0.07, 0.55 + (i % 3) * 0.32, 4), body, Math.cos(a) * 0.36, 0.55 + (i % 2) * 0.38, Math.sin(a) * 0.36, 0.2, 0, Math.cos(a) * 0.25),
      );
      break;
    case 'storm':
      for (let i = 0; i < 6; i++)
        part(group, box(0.08, 0.42, 0.08), body, (i - 2.5) * 0.18, 0.32 + i * 0.18, (i % 2 ? 0.14 : -0.14), 0, 0, i % 2 ? 0.65 : -0.55);
      break;
    case 'water':
      part(group, ring(0.42, 0.09), body, 0, 0.55, 0, pi / 2, 0, 0);
      part(group, ring(0.22, 0.05), body, 0.08, 0.55, 0.1, pi / 2.4, 0.4, 0);
      break;
    case 'earth':
      around(4, 0.28, (i, a) => part(group, new T.DodecahedronGeometry(0.2 + (i % 2) * 0.08), body, Math.cos(a) * 0.28, 0.42 + (i % 2) * 0.22, Math.sin(a) * 0.22));
      break;
    case 'crystal':
      around(3, 0.22, (i, a) => part(group, new T.OctahedronGeometry(0.28 + i * 0.06), body, Math.cos(a) * 0.2, 0.7, Math.sin(a) * 0.2, 0.4, a, 0.2));
      break;
    case 'wind':
      for (let i = 0; i < 4; i++) part(group, box(0.1, 0.08, 0.7), body, Math.sin(i) * 0.2, 0.45 + i * 0.16, -0.2 * i, 0.4, i * 0.8, 0.6);
      break;
    case 'sound':
      for (let i = 0; i < 3; i++) part(group, ring(0.22 + i * 0.16, 0.035), body, 0, 0.5, 0, pi / 2, 0, 0);
      break;
    case 'nature':
      around(5, 0.3, (i, a) => part(group, cone(0.16, 0.55), body, Math.cos(a) * 0.32, 0.48, Math.sin(a) * 0.32, pi / 2.2, a, 0));
      break;
    case 'poison':
      part(group, cone(0.05, 1.35, 4), body, 0, 0.55, 0.15, pi / 2, 0, 0);
      part(group, ball(0.12), body, 0, 0.55, -0.45);
      break;
    case 'light':
      around(8, 0.05, (i, a) => part(group, box(0.05, 0.06, 0.72), body, 0, 0.6, 0, 0, a, pi / 2));
      part(group, ball(0.12), body, 0, 0.6, 0);
      break;
    case 'holy':
      part(group, box(0.72, 0.08, 0.28), body, -0.38, 0.7, 0, 0, 0, 0.5);
      part(group, box(0.72, 0.08, 0.28), body, 0.38, 0.7, 0, 0, 0, -0.5);
      part(group, box(0.08, 0.7, 0.08), body, 0, 0.55, 0);
      break;
    case 'cosmic':
      part(group, ring(0.46, 0.045), body, 0, 0.6, 0, pi / 2, 0, 0);
      part(group, ring(0.32, 0.04), body, 0, 0.6, 0, 0.4, 0.8, 0);
      break;
    case 'gravity':
      part(group, ball(0.34), body, -0.28, 0.55, 0);
      part(group, ball(0.16), body, 0.38, 0.7, 0.12);
      part(group, box(0.7, 0.04, 0.04), body, 0.05, 0.6, 0.04);
      break;
    case 'shadow':
      part(group, ball(0.42), ink, 0, 0.62, 0);
      part(group, ring(0.5, 0.04), body, 0, 0.4, 0, pi / 2, 0, 0);
      break;
    case 'void':
      part(group, ring(0.38, 0.07), body, 0, 0.62, 0);
      part(group, ball(0.16), ink, 0, 0.62, 0);
      break;
    case 'blood':
      part(group, ring(0.28, 0.07), body, -0.12, 0.58, 0, 0.4, 0.2, 0);
      part(group, ring(0.28, 0.07), body, 0.12, 0.58, 0, 0.9, 0.5, 0.4);
      break;
    case 'arcane':
      part(group, ring(0.4, 0.035), body, 0, 0.7, 0);
      around(6, 0.36, (i, a) => part(group, box(0.1, 0.16 + (i % 2) * 0.1, 0.04), body, Math.cos(a) * 0.36, 0.55 + (i % 3) * 0.12, Math.sin(a) * 0.36, 0, a, 0));
      break;
    case 'illusion':
      part(group, ball(0.26), body, -0.16, 0.58, 0.05);
      part(group, ball(0.22), ink, 0.28, 0.58, -0.12);
      break;
    case 'time':
      part(group, ring(0.4, 0.045), body, 0, 0.65, 0);
      part(group, box(0.05, 0.28, 0.04), body, 0.04, 0.78, 0.02);
      part(group, box(0.22, 0.045, 0.04), body, 0.08, 0.65, 0.03);
      break;
    case 'motion':
      part(group, cone(0.16, 1.45, 6), body, 0, 0.55, 0.1, pi / 2, 0, 0);
      break;
    case 'tech':
      part(group, box(0.55, 0.34, 0.06), body, 0, 0.85, 0);
      part(group, box(0.38, 0.22, 0.06), body, -0.22, 0.48, 0.08);
      part(group, box(0.28, 0.18, 0.06), body, 0.26, 0.42, -0.06);
      part(group, box(0.04, 0.7, 0.04), body, 0, 0.4, 0);
      break;
    case 'force':
      part(group, box(0.1, 0.95, 0.7), body, 0, 0.6, 0.15);
      part(group, box(0.08, 0.7, 0.5), body, 0.28, 0.48, -0.05, 0, 0.4, 0);
      break;
    default:
      part(group, ball(0.3), body, 0, 0.6, 0);
  }
  return group;
}

// Never runs the simulation while dragging time. All geometry and sound cues
// are reconstructed from a single authorized report, including descendants.
export function mountPreview(container, { definition: d }, report) {
  const preset = PRESENTATION_PRESETS[d.preset];
  if (!preset) throw new Error('Unknown presentation preset');
  const high = d.quality === 'high';
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.04, 100);
  const renderer = new T.WebGLRenderer({ antialias: high, preserveDrawingBuffer: true });
  const canvas = renderer.domElement;
  canvas.dataset.foundryPreview = '';
  canvas.setAttribute('aria-label', d.name + ' · isolated combat replay');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
  container.append(canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  scene.background = new T.Color(0x050a18);
  scene.fog = new T.FogExp2(0x050a18, 0.018);
  const key = new T.DirectionalLight(0xffedce, 2.2);
  key.position.set(3, 6, -3);
  const fill = new T.DirectionalLight(0x5fc0ff, 2.4);
  fill.position.set(-3, 1, 4);
  const flash = new T.PointLight(d.color, 0, 6);
  scene.add(key, fill, flash, new T.HemisphereLight(0x97bcff, 0x182337, 1.4));
  const floor = mesh(
    scene,
    new T.PlaneGeometry(90, 90),
    new T.MeshStandardMaterial({ color: 0x172638, metalness: 0.43, roughness: 0.57 }),
  );
  floor.rotation.x = -pi / 2;
  const grid = new T.GridHelper(48, 48, 0x354763, 0x24374f);
  grid.position.y = 0.004;
  scene.add(grid);
  const aim = report.events.find((e) => e.type === 'telegraph')?.position ?? [0, 0, 3];
  const targetZ = aim[2];
  for (const r of [3.28, 3.34, 5.12]) circle(scene, r, 0.028, 0x3f4e60, 0.008).position.z = targetZ / 2;
  const rim = circle(scene, d.radius, Math.min(0.041, d.radius / 8), d.color, 0.018);
  const wash = mesh(scene, new T.CircleGeometry(1, 80), glow(d.color, 0.12), 0, 0.016);
  wash.rotation.x = -pi / 2;
  const shell = new T.Group();
  scene.add(shell);
  const tint = new T.Color(accents.get(d.secondary || d.element));
  const mat = mantleMaterial(d, tint),
    geo = buildMantle(preset, high);
  const body = mesh(shell, geo, mat);
  const core = identityCore(d.element, d.color);
  core.scale.setScalar(preset.wake ? 1.28 : 1.08);
  shell.add(core);
  // Dense solids can sit on top of a receiver for an entire field lifetime.
  if (['shadow', 'force', 'tech', 'crystal', 'illusion', 'fire'].includes(d.element)) {
    core.traverse(({ material }) => {
      if (material) {
        material.transparent = true;
        material.depthWrite = false;
        material.opacity = 0.54;
      }
    });
  }
  const particles = Math.min(d.particles, d.particleLimit, high ? 256 : 48);
  const xyz = new T.Float32BufferAttribute(new Float32Array(particles * 3), 3);
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute('position', xyz),
    new T.PointsMaterial({
      size: 0.09,
      color: tint,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  motes.frustumCulled = false;
  shell.add(motes);
  const trace = new T.Float32BufferAttribute(new Float32Array(24 * 3), 3);
  const trail = new T.Line(
    new T.BufferGeometry().setAttribute('position', trace),
    new T.LineBasicMaterial({ color: tint, transparent: true }),
  );
  trail.frustumCulled = false;
  scene.add(trail);
  const beam = mesh(scene, new T.CylinderGeometry(0.1, 0.16, 1, 12), glow(tint, 0.9));
  const braid = new T.CatmullRomCurve3(
    Array.from({ length: 49 }, (_, j) => {
      const a = (j * pi) / 6,
        r = 0.26 * Math.sin((pi * j) / 48);
      return new T.Vector3(r * Math.cos(a * 1.7), j / 48 - 0.5, r * Math.sin(a));
    }),
  );
  const filament = mesh(beam, new T.TubeGeometry(braid, 64, 0.07, 6, false), glow(tint, 0.95));
  const aura = mesh(beam, new T.CylinderGeometry(0.22, 0.32, 1, 14), glow(d.color, 0.26));
  // A short-lived contact crown uses the same pigment, but it is unbound
  // from the projectile so the last impact remains visible after despawn.
  // Wake geometry extends back along the flight path. Expanding it at a
  // contact sent solid strips through the camera, even on a deposit.
  const crest = PRESENTATION_PRESETS[d.element + '-crest'];
  const burstMaterial = mantleMaterial(d, tint);
  burstMaterial.depthWrite = false;
  burstMaterial.uniforms.aperture.value = 1;
  const burst = mesh(scene, preset.wake ? buildMantle(crest, high) : geo, burstMaterial);
  for (const layer of [beam, filament, aura]) {
    layer.material.side = T.FrontSide;
    layer.material.blending = T.NormalBlending;
  }
  beam.material.color.lerp(new T.Color(d.color), 0.45);
  filament.material.color.lerp(new T.Color(0xffffff), 0.38);
  const contact = createContact(scene, d.uid);
  const impacts = report.events.filter(e => e.type === 'impact');
  const cancelledAt = report.events.find(e => e.type === 'cancel')?.tick ?? Infinity;
  const flare = mesh(
    scene,
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { color: { value: new T.Color(d.color) }, power: { value: 0 } },
      vertexShader: `varying vec2 st;void main(){st=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      p.xy+=position.xy*2.2;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform vec3 color;uniform float power;varying vec2 st;
      void main(){float r=dot(st,st);gl_FragColor=vec4(color,(exp(-r*23.)+exp(-r*152.))*power);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const aimLine = mesh(
    scene,
    new T.PlaneGeometry(0.1, Math.max(0.1, targetZ)),
    glow(d.color, 0.7),
    0,
    0.03,
    targetZ / 2,
  );
  aimLine.rotation.x = -pi / 2;
  const ring = circle(scene, 1, 0.036, d.color, 0.06);
  const stamp = contactMark(d.element);
  const imprint = stamp && mesh(scene, stamp, glow(d.color));
  if (imprint) {
    imprint.material.blending = T.NormalBlending;
    imprint.material.color.lerp(new T.Color(0xffffff), 0.45);
  }
  // Use the full lateral excursion once, avoiding camera pumping as a
  // satellite crosses the centerline.
  const lateralReach = report.frames.reduce((reach, frame) => {
    const primary = frame.instances.find(i => i.uid === d.uid);
    return Math.max(reach, Math.abs(primary?.position[0] ?? 0));
  }, 0);
  const capacity = Math.max(...report.frames.map(f=>f.actors.length));
  const batch = capacity>4 ? crowdBatch(scene,capacity) : null;
  const actors = [],
    branches = [];
  const start = report.events.find((e) => e.type === 'release')?.tick ?? Infinity;
  const end = report.events.find((e) => e.type === 'termination')?.tick ?? report.ticks;
  const contacts = report.events.filter((e) =>
    ['impact', 'damage', 'heal', 'reaction', 'mutation', 'child'].includes(e.type),
  );
  const ribbon = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide }),
  );
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  scene.add(ribbon);
  let audioContext,
    enabled = false,
    disposed = false,
    tick = -1;
  function seek(value) {
    if (disposed || !Number.isFinite(value)) return;
    const before = tick;
    tick = Math.max(0, Math.min(Math.floor(value), report.frames.length - 1));
    const frame = report.frames[tick];
    if (!frame) return;
    const still = reduced.matches;
    const sample = name => still ? 1 : sampleTrack(d.timeline?.[name],tick);
    const glowGain = d.glow * sample('glow');
    const opacity = sample('opacity');
    const t = still ? 0.42 : tick / 30;
    const hit = contacts.findLast((e) => e.tick <= tick);
    const recent = hit ? clamp(1 - (tick - hit.tick) / 11) : 0;
    const active = tick >= start && tick < end;
    if (
      enabled &&
      d.audio !== 'silent' &&
      before === tick - 1 &&
      tick !== 0 &&
      (tick === start || hit?.tick === tick)
    )
      oscillator(audioContext, d.audio, tick !== start);
    actors.forEach((a) => (a.root.visible = false));
    frame.actors.forEach((a, i) => {
      const ally = a.teamId === frame.actors[0].teamId;
      const model = (actors[i] ??= sentinel(scene, ally ? 0x20eed1 : 0xff7258));
      model.root.visible = true;
      model.root.position.fromArray(a.position);
      model.root.rotation.y = ally ? 0 : pi;
      batch?.update(model,i);
      model.hp.material.opacity = 0.2 + 0.8 * clamp(a.health / (report.frames[0].actors[i]?.health || 1));
      model.enamel.emissiveIntensity = 0.3 + (still || a.id !== hit?.targetId ? 0 : recent);
    });
    batch?.flush(frame.actors.length);
    // Ambient or concurrent casts must never borrow the authored effect.
    const [main, ...others] = frame.instances.filter((i) => i.uid === d.uid);
    const line = ['beam', 'tether'].includes(main?.delivery);
    const origin = line ? aim : (main?.position ?? hit?.position ?? aim);
    const radius = main?.radius ?? d.radius;
    const grow = still ? 1 : phase(clamp((tick - start + 1) / 7), d.curve);
    const multiplier =
      sample('scale') * Math.max(0.82, Math.min(1.15, Math.sqrt(Math.max(radius, 0.45)) * 0.9) * Math.sqrt(d.scale || 1));
    const area = ['field', 'aura', 'construct', 'summon'].includes(main?.delivery || d.delivery);
    aimLine.visible = tick < start && Number.isFinite(start);
    const energy = still ? 0.36 : recent;
    flare.visible = active && !!(main || recent);
    flare.material.uniforms.power.value = glowGain * (0.35 + 0.5 * energy);
    flare.position.fromArray(recent ? hit.position : origin);
    flare.position.y += 0.7;
    burst.visible = !!recent && !still && active;
    if (burst.visible) {
      burst.position.fromArray(hit.position);
      const contactSize = Math.min(1.28, multiplier) * (hit.type === 'reaction' ? 0.68 : 1);
      const spread = (1.58 - recent * 0.44) * contactSize;
      burst.scale.set(spread, (0.42 + recent * 0.58) * contactSize, spread);
      burst.rotation.y = t * crest.spin;
      burstMaterial.uniforms.opening.value = 1;
      burstMaterial.uniforms.age.value = t;
      burstMaterial.uniforms.coverage.value = recent * opacity * 0.82;
    }
    shell.position.set(origin[0], Math.max(0, origin[1]), origin[2]);
    shell.visible = active && !!main;
    shell.scale.setScalar(multiplier * (0.82 + 0.18 * grow));
    // Keep the elevated wake axis fixed. Rolling around the ground pivot
    // swept the whole trail through the floor during long replays.
    body.rotation.y = preset.wake ? 0 : preset.spin * t;
    body.scale.z = preset.wake ? 0.52 : 1;
    mat.uniforms.coverage.value = opacity;
    mat.uniforms.age.value = t;
    mat.uniforms.opening.value = grow;
    mat.uniforms.aperture.value = area ? 1 : 0;
    if (mat.depthWrite === area) {
      mat.depthWrite = !area;
      mat.needsUpdate = true;
    }
    mat.uniforms.secondary.value.set(
      accents.get(main?.element !== d.element && main ? main.element : d.secondary || d.element),
    );
    core.rotation.y = t;
    for (let j = 0; j < particles; j++) {
      const life = (j * 0.41421356 + t * 0.64) % 1;
      const angle = j * 2.399 + life * preset.curl;
      const spread = 0.34 + life * 1.05;
      xyz.setXYZ(
        j,
        Math.cos(angle) * spread,
        life * preset.height,
        Math.sin(angle) * spread - (preset.wake ? life * 1.4 : 0),
      );
    }
    xyz.needsUpdate = true;
    motes.visible = !still;
    branches.forEach((b) => (b.visible = false));
    others.slice(0, 8).forEach((b, i) => {
      const child = (branches[i] ??= mesh(scene, geo, mat));
      child.visible = active;
      child.position.fromArray(b.position);
      child.scale.setScalar(Math.min(1.35, Math.max(0.55, b.radius)) * Math.max(d.scale || 1, 0.9));
      child.rotation.y = body.rotation.y + i * 2;
    });
    beam.visible = active && line;
    filament.visible = main?.delivery === 'tether';
    filament.rotation.y = t * 3;
    beam.material.opacity = filament.visible ? 0.34 : 0.92;
    if (beam.visible) {
      const a = new T.Vector3().fromArray(frame.actors[0].position);
      const b = new T.Vector3().fromArray(origin);
      if (a.distanceToSquared(b) < 0.0001) b.z += d.range;
      beam.position.lerpVectors(a, b, 0.5);
      beam.position.y += 0.72;
      beam.scale.y = a.distanceTo(b);
      aura.material.opacity = still ? 0.28 : 0.24 + 0.08 * Math.sin(t * 18);
      beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
    }
    let samples = 0;
    if (main && !still && active)
      for (let j = tick; j >= 0 && samples < Math.round(12 * d.trail); j--) {
        const prior = report.frames[j].instances.find((b) => b.id === main.id);
        if (!prior) break;
        const [x, y, z] = prior.position;
        trace.setXYZ(samples++, x, y + 0.55 * multiplier, z);
      }
    trail.visible = samples > 1;
    trace.needsUpdate = true;
    trail.geometry.setDrawRange(0, samples);
    if (samples > 1) {
      const positions = new Float32Array(samples * 6);
      const indices = [];
      for (let s = 0; s < samples; s++) {
        const x = trace.getX(s),
          y = trace.getY(s),
          z = trace.getZ(s);
        const nx = s + 1 < samples ? trace.getX(s + 1) - x : x - trace.getX(Math.max(0, s - 1));
        const nz = s + 1 < samples ? trace.getZ(s + 1) - z : z - trace.getZ(Math.max(0, s - 1));
        const len = Math.hypot(nx, nz) || 1;
        const ox = (-nz / len) * 0.08 * multiplier;
        const oz = (nx / len) * 0.08 * multiplier;
        positions.set([x + ox, y, z + oz, x - ox, y, z - oz], s * 6);
        if (s) {
          const i = (s - 1) * 2;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      ribbon.geometry.dispose();
      ribbon.geometry = new T.BufferGeometry();
      ribbon.geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
      ribbon.geometry.setIndex(indices);
      ribbon.visible = true;
    } else ribbon.visible = false;
    rim.visible = wash.visible = Number.isFinite(start) && tick < end;
    rim.position.set(origin[0], 0.018, origin[2]);
    wash.position.copy(rim.position);
    rim.scale.setScalar(radius / d.radius);
    wash.scale.setScalar(radius);
    rim.material.opacity = active ? 0.55 : still ? 0.7 : 0.45 + 0.42 * clamp(tick / start);
    ring.visible = recent > 0 && tick < end;
    if (imprint) {
      imprint.visible = ring.visible && hit.type !== 'child';
      if (imprint.visible) {
        imprint.position.fromArray(hit.position ?? origin);
        imprint.position.y = 0.047;
        imprint.scale.setScalar(Math.min(1.45, Math.max(0.94, radius)) * (still ? 1 : 1.21 - recent * 0.21));
        imprint.material.opacity = (still ? 0.62 : recent) * opacity;
      }
    }
    if (ring.visible) {
      ring.position.fromArray(hit.position ?? origin);
      ring.position.y = 0.07;
      ring.scale.setScalar((still ? 1 : 1.55 - recent * 0.3) * Math.max(radius, 0.8));
      ring.material.opacity = still ? 0.45 : recent;
      ring.material.color.set(hit.type === 'heal' ? 0x31ffd1 : hit.type === 'reaction' ? tint : d.color);
    }
    flash.position.copy(shell.position);
    flash.position.y += 1;
    flash.intensity = active ? glowGain * (2.4 + (still ? 0 : recent * 3.2)) : 0;
    for (const effect of [beam, ring, rim]) effect.material.opacity *= opacity;
    const subject = new T.Vector3();
    if (shell.visible || recent) subject.copy(shell.position);
    else if (beam.visible) subject.set(0, 0.75, targetZ * 0.55);
    else subject.set(0, 0.85, Math.min(targetZ, 5) * 0.4);
    const caster = new T.Vector3(0, 0.9, 0);
    const gap = Math.max(1.6, caster.distanceTo(subject));
    const bias = beam.visible ? 0.48 : gap > 8 ? 0.66 : 0.5;
    const mid = caster.clone().lerp(subject, bias);
    mid.y = 0.9;
    camera.fov = beam.visible || gap > 9 ? 48 : 40;
    const framing = beam.visible ? 0 : Math.min(2.6, lateralReach) * 0.82;
    const dist = Math.min(beam.visible ? 10.4 : 8.4,
      framing + Math.max(4.7, 3.2 + gap * (beam.visible ? 0.4 : 0.32)));
    camera.position.set(mid.x + dist * 0.74, 1.2 + dist * 0.42, mid.z - dist * 0.56);
    camera.lookAt(mid);
    camera.updateProjectionMatrix();
    if (contact) {
      const impact = impacts.findLast(e => e.tick <= tick);
      const age = active && tick < cancelledAt && impact ? tick - impact.tick : -1;
      const position = impact?.position ?? origin;
      contact({ position, caster: frame.actors[0].position, age, still, opacity, camera: camera.position });
      burst.visible = false;
      body.scale.setScalar(0.38);
      if (d.uid === "foundry/lenticular-fault") core.scale.setScalar(0.67);
      branches.forEach(b => { if (b.visible) b.scale.multiplyScalar(0.38); });
      if (age >= 0 && age < 16) {
        flash.position.fromArray(position);
        flash.position.y += 0.55;
        flash.intensity = glowGain * (still ? 1.2 : 3 * (1 - age / 16));
      }
    }
    renderer.render(scene, camera);
  }
  function resize() {
    if (disposed) return;
    const w = container.clientWidth,
      h = container.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(high ? 1.5 : 1, devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    seek(Math.max(0, tick));
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  reduced.addEventListener('change', resize);
  return {
    seek,
    stats() {
      const materials = new Set();
      scene.traverse(o=>{ if(o.material) materials.add(o.material); });
      return {
        materials:materials.size,
        ...renderer.info.render,
        ...renderer.info.memory,
        particles: motes.visible && shell.visible ? particles : 0,
      };
    },
    audio(on) {
      if (disposed) return;
      if (on && globalThis.AudioContext) {
        audioContext ??= new AudioContext();
        audioContext.resume();
      }
      enabled = !!audioContext && on;
      if (!enabled) audioContext?.suspend();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      reduced.removeEventListener('change', resize);
      audioContext?.close();
      const resources = new Set();
      scene.traverse((o) => {
        if (o.isInstancedMesh) resources.add(o);
        if (o.geometry) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
      });
      for (const r of resources) r.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
