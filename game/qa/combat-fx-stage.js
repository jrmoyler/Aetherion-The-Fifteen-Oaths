// A bare stage for looking at everyday combat effects: the real VFX module on lit ground with a caster and a
// dummy, driven by the same calls and bus events the combat module makes. The bloom matches the game's
// threshold, strength and input cap; nothing else of the game's post chain is here.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Bus } from '../src/core/bus.js';
import { initVFX } from '../src/three/vfx.js';

const q = new URLSearchParams(location.search), K = +(q.get('k') || 1), W = 300 * K, H = 220 * K, night = q.get('night') === '1';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); renderer.setPixelRatio(1); renderer.info.autoReset = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(night ? '#0b0f1a' : '#8fa6ba');
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 400); scene.add(camera);
scene.add(new THREE.HemisphereLight('#dfeaff', '#4a4a3a', night ? 0.35 : 1.1)); const sun = new THREE.DirectionalLight('#fff2dc', night ? 0.3 : 1.6); sun.position.set(-8, 14, -6); scene.add(sun);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: q.get('pale') === '1' ? '#d8d2c6' : '#66754f', roughness: 1 })));
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), .26, .12, 1.9)); composer.addPass(new OutputPass());
const dummy = (id, color, x, z, extra) => { const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 1.05, 4, 12).translate(0, 0.9, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.7 })); mesh.position.set(x, 0, z); scene.add(mesh); return { id, mesh, position: mesh.position, alive: true, body: { height: 1.8, radius: .4 }, facing: 0, ...extra }; };
const caster = dummy('c', '#3d6fd0', 0, 0, { cls: 'sorcerer', kind: 'player' }), foe = dummy('m', '#8a4a3a', 0, 3.2, { kind: 'mob' });
const list = new Map([['c', caster], ['m', foe]]), bus = new Bus(), steps = [];
const ctx = { scene, camera, renderer, bus, quality: { name: q.get('q') || 'high' }, world: { heightAt: () => 0 }, flashScale: +(q.get('flash') ?? 1),
  actors: { get: (id) => list.get(id), player: caster, orbit: { reducedMotion: q.get('calm') === '1' }, camera }, addUpdate: (fn) => steps.push(fn) };
const vfx = await initVFX(ctx), dt = 1 / 60;
const foeAt = () => new THREE.Vector3(foe.position.x, 0, foe.position.z);
const hit = (el, crit) => { bus.emit('net:ev', { e: { type: 'hit', src: 'c', dst: 'm', element: el, crit, amount: 50 } }); vfx.impact(el, foeAt(), crit ? 1 : .65, { shake: false }); };
const { SIGNATURES } = await import('../../shared/signatures.js');
/** The signature of the Oath whose element this is, thrown or struck by a hero sworn to it. */
const oathDo = (el, shape, step) => { const sig = SIGNATURES.find((x) => x.element === el); caster.oath = sig.oath; caster.strikeStep = step; caster.strikeLast = step === 3; caster.strikeContact = .1; caster.lastMove = 'attack_1';
  vfx.castEffect({ id: 'basic/ninja', kind: 'basic', shape, element: el, speed: sig.shot.speed }, { caster, element: el, local: true, target: foeAt(), targetActor: foe, dir: { x: 0, z: 1 }, combo: step }); };
const ACT = {
  strike(el, t) { if (t === 0) { foe.position.set(0, 0, 2.6); oathDo(el, 'melee', 1); } },
  closer(el, t) { if (t === 0) { foe.position.set(0, 0, 2.6); oathDo(el, 'melee', 3); } },
  shot(el, t) { if (t === 0) { foe.position.set(0, 0, 11); oathDo(el, 'projectile', 1); } },
  erupt(el, t) { if (t === 0) { foe.position.set(0, 0, 0); vfx.erupt(el, { x: 0, y: 0, z: 0, area: true, reach: 5, heading: 0 }); } },
  lane(el, t) { if (t === 0) { foe.position.set(0, 0, -1); vfx.erupt(el, { x: 0, y: 0, z: 0, line: true, reach: 10, width: 2, heading: 0 }); } },
  spit(el, t) { if (t === 0) { foe.position.set(0, 0, 11); foe.element = el; vfx.play(`basic:sorcerer:${el}`, { caster: foe, target: caster.position.clone(), targetActor: caster, dir: { x: 0, z: -1 } }); } },
  melee(el, t) { if (t === 0) { caster.cls = 'ninja'; vfx.castEffect({ id: 'basic/ninja', kind: 'basic', shape: 'melee', element: el }, { caster, element: el, local: true, target: foeAt(), targetActor: foe, dir: { x: 0, z: 1 }, combo: 1 }); } },
  windup(el, t) { if (t === 0) vfx.fx.cast({ id: 'x', shape: 'projectile', element: el, castTime: .7 }, { caster, element: el, local: true, target: foeAt(), dir: { x: 0, z: 1 }, castTime: .7 }, null); },
  bolt(el, t) { if (t === 0) vfx.castEffect({ id: 'basic/sorcerer', kind: 'basic', shape: 'projectile', element: el, speed: 16 }, { caster, element: el, local: true, target: foeAt(), targetActor: foe, dir: { x: 0, z: 1 } }); },
  hit(el, t) { if (t === 0) hit(el, false); },
  crit(el, t) { if (t === 0) hit(el, true); },
  kill(el, t) { if (t === 0) { hit(el, false); bus.emit('juice:kill', { id: 'm', x: foe.position.x, y: 0, z: foe.position.z, element: el, boss: false }); vfx.play(`death:${el}`, { pos: foeAt() }); } if (t > .12) foe.mesh.visible = false; },
  dodge(el, t) { if (t === 0) { ctx.character = { element: el }; caster.element = el; bus.emit('player:dodge', { x: 0, y: 0, z: 0 }); } if (t < .4) caster.position.set(Math.min(3, t * 9) - 1.5, 0, 1); },
  heal(el, t) { if (t === 0) vfx.play('heal', { caster, follow: () => caster.position }); },
};
const VIEW = { strike: [[2.3, 2.9, -3.4], [-.1, 1, 1.7]], closer: [[2.3, 2.9, -3.4], [-.1, 1, 1.7]], shot: [[2.2, 2.7, -3.6], [.2, 1.1, 4.4]], spit: [[2.2, 2.7, -3.6], [.2, 1.1, 4.4]], erupt: [[0, 5.2, -10.5], [0, .6, 0]], lane: [[4.5, 4.6, -5.5], [0, .5, 4]],  melee: [[1.8, 3.6, -2.9], [0, .9, 1.2]], windup: [[2.6, 2.2, 3.2], [0, .9, .2]], bolt: [[4.6, 2.2, .2], [0, 1, 1.7]], dodge: [[1.5, 2.6, -4.2], [0, .8, 1]], heal: [[2.4, 2.2, 3.4], [0, .9, 0]], far: [[7, 6, -14], [0, 1, 3]] };
window.__shoot = ({ act, el, times, far = q.get('far') === '1' }) => {
  const [eye, at] = VIEW[far ? 'far' : act] ?? [[2.9, 2.5, -1.2], [0, .9, 3.2]]; camera.position.set(...eye); camera.lookAt(...at); camera.updateMatrixWorld();
  vfx.stopAll(); caster.position.set(0, 0, 0); foe.position.set(0, 0, 3.2); caster.oath = undefined; caster.strikeStep = 0; caster.cls = 'sorcerer'; foe.mesh.visible = act !== 'heal' && act !== 'windup'; caster.mesh.visible = !['hit', 'crit', 'kill', 'erupt', 'lane'].includes(act);
  const out = []; let ti = 0;
  for (let i = 0, t = 0; ti < times.length; i++, t = i * dt) {
    ACT[act](el, t); for (const fn of steps) fn(dt);
    if (t >= times[ti] - 1e-6) { renderer.info.reset(); composer.render(); const info = window.__peak ??= { calls: 0, tris: 0 }; info.calls = Math.max(info.calls, renderer.info.render.calls); info.tris = Math.max(info.tris, renderer.info.render.triangles);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(renderer.domElement, 0, 0); out.push(c); ti++; }
  }
  return out;
};
/** One technique, cast for real from behind the caster at play distance, on ground of either tone. */
window.__tech = async ({ id, cls, times }) => {
  const { ABILITY_BY_ID } = await import('../../shared/abilities.js'), ab = ABILITY_BY_ID[id]; vfx.stopAll(); await vfx.prepare([ab]);
  caster.cls = cls; caster.position.set(0, 0, 0); caster.mesh.visible = foe.mesh.visible = true; foe.position.set(0, 0, 7);
  camera.position.set(1.4, 4.2, -7.2); camera.lookAt(0, 1.1, 3.6); camera.updateMatrixWorld();
  const cast = { ...ab, castTime: ab.castTime ?? .25 }, h = vfx.castEffect(cast, { caster, element: ab.element, local: true, target: foeAt(), targetActor: foe, dir: { x: 0, z: 1 }, castTime: cast.castTime });
  await Promise.race([h?.ready, new Promise((r) => setTimeout(r, 4000))]);
  const out = []; let ti = 0;
  for (let i = 0, t = 0; ti < times.length; i++, t = i * dt) { for (const fn of steps) fn(dt); if (t >= times[ti] - 1e-6) { composer.render(); const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(renderer.domElement, 0, 0); out.push(c); ti++; } }
  foe.position.set(0, 0, 3.2); return out;
};
/** A technique cast from slot five, from behind the caster at play distance; `cut` breaks it off after so many seconds. */
window.__finale = async ({ el, shape = 'zone', radius = 5, times, cut = 0, wide = false }) => {
  const { createFinales } = await import('../src/three/finales.js'); vfx.stopAll(); const f = window.__finales ??= createFinales(ctx); f.stopAll(); steps.includes(f.update) || steps.push(f.update);
  caster.position.set(0, 0, 0); caster.mesh.visible = foe.mesh.visible = true; foe.position.set(0, 0, 9);
  camera.position.set(...(wide ? [13, 6, -5] : [1.2, 4.4, -7])); camera.lookAt(0, 2.4, shape === 'self' ? 0 : 6); camera.updateMatrixWorld();
  const run = f.cast({ element: el, shape, radius, range: 18, speed: 30, castTime: .9 }, { caster, local: true, target: foeAt(), dir: { x: 0, z: 1 }, castTime: .9 }), out = []; let ti = 0;
  for (let i = 0, t = 0; ti < times.length; i++, t = i * dt) { if (cut && t >= cut) run.stop(); for (const fn of steps) fn(dt); if (t >= times[ti] - 1e-6) { composer.render(); const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(renderer.domElement, 0, 0); out.push(c); ti++; } }
  f.stopAll(); foe.position.set(0, 0, 3.2); return out;
};
window.__sheet = (rows, heads) => {
  const c = document.createElement('canvas'), n = Math.max(...rows.map((r) => r.frames.length)), top = 20; c.width = n * W; c.height = top + rows.length * H; const g = c.getContext('2d'); g.fillStyle = '#15171c'; g.fillRect(0, 0, c.width, c.height);
  g.font = '13px system-ui, sans-serif'; g.fillStyle = '#e8e6ef'; heads.forEach((h, x) => g.fillText(h, x * W + 6, 14));
  rows.forEach((r, y) => { r.frames.forEach((f, x) => g.drawImage(f, x * W, top + y * H)); g.fillStyle = '#fff'; g.fillText(r.label, 6, top + y * H + 16); }); return c.toDataURL('image/jpeg', .82);
};
/** Thirty enemies struck in the same frame: the worst everyday case. */
window.__crowd = () => { vfx.stopAll(); camera.position.set(0, 9, -13); camera.lookAt(0, 0, 4); composer.render(); renderer.info.reset(); renderer.render(scene, camera); const base = renderer.info.render.calls;
  for (let i = 0; i < 30; i++) vfx.impact('fire', { x: (i % 6) * 2 - 5, y: 0, z: Math.floor(i / 6) * 2 }, i % 5 ? .65 : 1, { crit: i % 5 === 0 }); const t0 = performance.now(); let worst = 0, tris = 0; for (let k = 0; k < 12; k++) { for (const fn of steps) fn(dt); renderer.info.reset(); renderer.render(scene, camera); worst = Math.max(worst, renderer.info.render.calls - base); tris = Math.max(tris, renderer.info.render.triangles); }
  const cpu0 = performance.now(); for (let k = 0; k < 60; k++) for (const fn of steps) fn(dt); return { extraCalls: worst, tris, cpuMsPerFrame: +((performance.now() - cpu0) / 60).toFixed(3), stats: vfx.fxStats, t0: undefined }; };
window.__done = true;
