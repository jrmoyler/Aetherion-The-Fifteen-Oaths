// A bare stage for looking at the Oath Ultimate shows: lit ground, a caster, three dummies, and the real
// director fed with an event stream recorded from the real simulation (qa/ultimates-sheet.mjs). No game
// world, no post-processing: what is seen here is the raw effect against a daylit scene.
// ?pale=1 is what a player really has: snow at noon under the game's own light levels, the game's camera (low, behind the
// hero, stepping back as the ultimate runs) and the fight-clarity rule that thins effects round the bodies.
import * as THREE from 'three';
import { createDirector } from '../src/three/ultimates/index.js';
import { createFightClarity } from '../src/three/fight-clarity.js';

const q = new URLSearchParams(location.search), pale = q.get('pale') === '1', W = pale ? 432 : 480, H = 300;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = pale ? 0.9 : 1; renderer.outputColorSpace = THREE.SRGBColorSpace; document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(q.get('night') ? '#0b0f1a' : pale ? '#a9c0da' : '#8fa6ba'); scene.fog = new THREE.Fog(scene.background, 45, 120);
const camera = new THREE.PerspectiveCamera(pale ? 51.6 : 50, W / H, 0.1, 400);
scene.add(new THREE.HemisphereLight('#dfeaff', '#4a4a3a', q.get('night') ? 0.35 : pale ? 0.8 : 1.1)); const sun = new THREE.DirectionalLight('#fff2dc', q.get('night') ? 0.3 : pale ? 2.3 : 1.6); sun.position.set(-8, 14, -6); scene.add(sun);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = pale ? '#e4e9ef' : '#66754f'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) { g.fillStyle = pale ? `rgba(${170 + Math.random() * 50},${185 + Math.random() * 45},${210 + Math.random() * 30},.22)` : `rgba(${40 + Math.random() * 60},${60 + Math.random() * 60},${30 + Math.random() * 30},.35)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 5); }
  g.strokeStyle = 'rgba(20,30,15,.25)'; g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(50, 50); t.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); scene.add(ground); }
const actors = new Map();
function actor(id, color) { let a = actors.get(id); if (a) return a; const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.05, 4, 10).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.7 })); scene.add(mesh); a = { id, kind: id === 'c1' ? 'player' : 'mob', alive: true, body: { height: 1.8, radius: 0.4 }, position: mesh.position, mesh, playAnim() {} }; actors.set(id, a); return a; }
const director = createDirector({ scene, quality: () => q.get('q') || 'high', actor: (id) => actors.get(id) ?? null, selfId: () => q.get('other') ? 'nobody' : 'c1', calm: () => q.get('calm') === '1', eye: () => camera.position });
const clarity = pale ? createFightClarity({ scene, camera, renderer, combat: { target: 'm1' }, actors: { get player() { return actors.get('c1'); }, forEach: (fn) => { for (const a of actors.values()) if (a.mesh.visible) fn(a); } } }) : null;
/** The game's boom (src/three/camera.js): 6.2 m in a fight, easing back while your own ultimate runs. */
const behind = (t) => { const p = actors.get('c1')?.position ?? { x: 0, z: 0 }, k = 0.8 * (1 - Math.exp(-3.5 * t)), d = 6.2 * (1 + 0.8 * k), pitch = 0.17 + 0.06 * k, y = 1.5 + 1.4 * k; camera.position.set(p.x - 0.4, y + d * Math.sin(pitch), p.z - d * Math.cos(pitch)); camera.lookAt(p.x - 0.4, y, p.z); };

/** Play one recorded run with a fixed step and return a canvas for each requested time. */
window.__shoot = async ({ id, events, snaps, times, big }) => {
  const cam = big ? [11, 9.5, -13] : [6.5, 5.6, -7.5], look = big ? [0, 0.6, 7] : [0, 0.8, 4.5];
  await director.preload(id);
  for (const a of actors.values()) a.mesh.visible = false;
  camera.position.set(...cam); camera.lookAt(...look);
  const frames = []; let ei = 0, si = 0, ti = 0; const end = Math.max(...times) + 0.02, dt = 1 / 60;
  for (let t = 0; t <= end; t += dt) {
    while (si < snaps.length && snaps[si].t <= t) { for (const [aid, x, z] of snaps[si].p) { const a = actor(aid, aid === 'c1' ? '#3d6fd0' : '#8a4a3a'); a.mesh.visible = true; a.position.set(x, 0, z); } si++; }
    while (ei < events.length && events[ei].t <= t) director.handle(events[ei++].e);
    director.update(dt);
    if (pale) { behind(t); clarity.update(dt); }
    if (ti < times.length && t >= times[ti]) { renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(renderer.domElement, 0, 0); frames.push(c); ti++; }
  }
  director.handle({ type: 'ult', op: 'end', src: 'c1', id }); for (let i = 0; i < 240; i++) director.update(dt);
  return frames;
};
/** Lay rows of [label, frames] out as one sheet and return it as a JPEG data URL. */
window.__sheet = (rows, quality = 0.8) => {
  const c = document.createElement('canvas'), cols = Math.max(...rows.map((r) => r.frames.length)); c.width = cols * W; c.height = rows.length * (H + 22); const g = c.getContext('2d'); g.fillStyle = '#15171c'; g.fillRect(0, 0, c.width, c.height);
  rows.forEach((r, y) => { r.frames.forEach((f, x) => g.drawImage(f, x * W, y * (H + 22) + 22)); g.fillStyle = '#e8e6ef'; g.font = '13px system-ui, sans-serif'; g.fillText(r.label, 6, y * (H + 22) + 15); });
  return c.toDataURL('image/jpeg', quality);
};
window.__stats = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs?.length ?? 0, shows: director.stats() });
window.__done = true;
