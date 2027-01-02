// Every move of the game played once on a bare stage and measured from its pixels (qa/fx-score.mjs drives it). The camera
// stands where the game's stands. Each sampled moment is drawn over three grounds, and only what differs from the same
// view without the move counts, so the numbers are the move's own.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Bus } from '../src/core/bus.js';
import { initVFX } from '../src/three/vfx.js';
import { ABILITY_BY_ID } from '../../shared/abilities.js';
import { SIGNATURES } from '../../shared/signatures.js';
import { createMeetingFx, PLAN_KINDS } from '../src/three/meeting-fx.js';
import { MATTER } from '../../shared/meetings.js';
import { createDirector } from '../src/three/ultimates/index.js';

const q = new URLSearchParams(location.search), W = +(q.get('w') || 240), H = Math.round(W * 2 / 3), name = q.get('q') || 'high', DT = 1 / 30;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); renderer.setSize(W, H); renderer.setPixelRatio(1); renderer.info.autoReset = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(); const camera = new THREE.PerspectiveCamera(50, W / H, .1, 400); scene.add(camera);
const hemi = new THREE.HemisphereLight('#dfeaff', '#4a4a3a', 1), sun = new THREE.DirectionalLight('#fff2dc', 1.6); sun.position.set(-8, 14, -6); scene.add(hemi, sun, sun.target);
function field(size, paint) { const c = document.createElement('canvas'); c.width = c.height = 256; paint(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size, size); t.colorSpace = THREE.SRGBColorSpace; return t; }
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const blotch = (base, pick, n, s) => field(70, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { g.fillStyle = pick(); g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * s, 2 + rnd() * s); } });
const GROUNDS = {
  dark: { map: blotch('#3c4038', () => `rgba(${30 + rnd() * 40},${35 + rnd() * 40},${30 + rnd() * 30},.5)`, 700, 9), sky: '#0b0f1a', hemi: .35, sun: .3 },
  pale: { map: blotch('#e6ebf1', () => `rgba(${190 + rnd() * 40},${200 + rnd() * 40},${215 + rnd() * 30},.35)`, 700, 9), sky: '#b4c8de', hemi: 1.0, sun: 2.0 },
  green: { map: blotch('#5f7441', () => `rgb(${50 + rnd() * 90},${75 + rnd() * 95},${28 + rnd() * 50})`, 2600, 7), sky: '#8fa6ba', hemi: 1.1, sun: 1.6 },
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: GROUNDS.pale.map, roughness: 1 })); scene.add(floor);
function dress(g) { const s = GROUNDS[g]; floor.material.map = s.map; scene.background.set(s.sky); hemi.intensity = s.hemi; sun.intensity = s.sun; const u = scene.getObjectByName('FxForms')?.material.uniforms.uPale; if (u) u.value = g === 'pale' ? 1 : 0; }
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), .26, .12, 1.9)); composer.addPass(new OutputPass());

const dummy = (id, color, extra) => { const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(.36, 1.05, 4, 12).translate(0, .9, 0), new THREE.MeshStandardMaterial({ color, roughness: .7 })); scene.add(mesh); return { id, mesh, position: mesh.position, alive: true, body: { height: 1.8, radius: .4 }, facing: 0, playAnim() {}, ...extra }; };
const me = dummy('c1', '#3d6fd0', { cls: 'sorcerer', kind: 'player' }), foe = dummy('m1', '#8a4a3a', { kind: 'mob' }), foe2 = dummy('m2', '#8a4a3a', { kind: 'mob' }), foe3 = dummy('m3', '#8a4a3a', { kind: 'mob' });
const list = new Map([me, foe, foe2, foe3].map((a) => [a.id, a])), bus = new Bus(), steps = [], quality = { name, particles: { low: .35, medium: .65 }[name] ?? 1 };
const ctx = { scene, camera, renderer, bus, quality, world: { heightAt: () => 0 }, flashScale: +(q.get('flash') ?? 1), combat: { target: 'm1' }, render: { sun }, windAt: () => ({ x: 1.6, z: .7 }),
  actors: { get: (id) => list.get(id), player: me, entities: new Map([...list].slice(1)), forEach: (fn) => { for (const a of list.values()) if (a.mesh.visible) fn(a); }, orbit: { reducedMotion: q.get('calm') === '1' }, camera }, addUpdate: (fn) => { steps.push(fn); return () => {}; } };
const vfx = await initVFX(ctx), director = createDirector({ scene, quality: () => name, actor: (id) => list.get(id) ?? null, selfId: () => 'c1', calm: () => q.get('calm') === '1', eye: () => camera });
const answers = createMeetingFx(ctx); steps.push(answers.update);
const tick = (dt) => { for (const fn of steps) fn(dt); director.update(dt); };
const at = (a) => new THREE.Vector3(a.position.x, 0, a.position.z);

/* ---- seeing ---- */
const flat = document.createElement('canvas'); flat.width = W; flat.height = H; const pen = flat.getContext('2d', { willReadFrequently: true });
const draw = () => { composer.render(); pen.drawImage(renderer.domElement, 0, 0); for (const c of document.querySelectorAll('canvas')) if (c !== renderer.domElement && c.style.visibility !== 'hidden' && c.isConnected && c.width > 2) pen.drawImage(c, 0, 0, W, H); return pen.getImageData(0, 0, W, H); };
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
/** OKLab, so a difference means the same to the eye on snow and at night. */
function lab(d, out) { for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]], l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); out[j] = .2105 * l + .7936 * m - .0041 * s; out[j + 1] = 1.978 * l - 2.4286 * m + .4506 * s; out[j + 2] = .026 * l + .7828 * m - .8087 * s; } return out; }
const N = W * H, base = {}, now = new Float32Array(N * 3), v = new THREE.Vector3();
const box = (a) => { let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const [dx, y] of [[-.38, .1], [.38, .1], [-.38, 1.75], [.38, 1.75]]) { v.set(a.position.x + dx, y, a.position.z).project(camera); const x = (v.x * .5 + .5) * W, yy = (.5 - v.y * .5) * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); } return [Math.max(0, x0 | 0), Math.min(W - 1, x1 | 0), Math.max(0, y0 | 0), Math.min(H - 1, y1 | 0)]; };
function measure(ground) {
  const img = draw().data; lab(img, now); const b = base[ground], hist = new Uint32Array(128); let lit = 0, hot = 0, rim = 0, a1 = 0, b1 = 0;
  const bb = [box(foe), box(me)], hid = [0, 0], seen = [0, 0];
  for (let p = 0, i = 0; p < N; p++, i += 3) {
    const dl = now[i] - b[i], da = now[i + 1] - b[i + 1], db = now[i + 2] - b[i + 2], e = Math.sqrt(dl * dl + 2.2 * (da * da + db * db));
    const x = p % W, y = p / W | 0; for (let k = 0; k < 2; k++) { const o = bb[k]; if (x >= o[0] && x <= o[1] && y >= o[2] && y <= o[3]) { seen[k]++; if (e > .2) hid[k]++; } }
    if (e < .07) continue; lit++; hist[Math.min(127, e * 128 | 0)]++; if (Math.abs(dl) > .07) rim++; a1 += now[i + 1]; b1 += now[i + 2];
    const j = p * 4; if (Math.min(img[j], img[j + 1], img[j + 2]) > 244 && b[i] < .97) hot++;
  }
  // The strongest quarter of what it lights: a veil over the whole view does not read, a clear edge does.
  let n = Math.max(12, lit / 4), got = 0, sum = 0; for (let k = 127; k >= 0 && got < n; k--) { const t = Math.min(hist[k], n - got); got += t; sum += t * (k + .5) / 128; }
  return { area: +(lit / N * 100).toFixed(2), con: +(lit > 8 ? sum / got * Math.min(1, lit / 12) : 0).toFixed(3), blown: +(hot / Math.max(1, lit)).toFixed(2), lum: +(rim / Math.max(1, lit)).toFixed(2), foe: +(hid[0] / Math.max(1, seen[0])).toFixed(2), me: +(hid[1] / Math.max(1, seen[1])).toFixed(2), hue: [+(a1 / Math.max(1, lit)).toFixed(3), +(b1 / Math.max(1, lit)).toFixed(3)] };
}
/** How much of the foe is still seen: he is painted white, then black, and what that changes on the screen is him. 0..1. */
const plain = ['#ffffff', '#000000'].map((c) => new THREE.MeshBasicMaterial({ color: c })); let bare = 0;
function sight(first) {
  const own = foe.mesh.material, hid = me.mesh.visible; me.mesh.visible = false; const got = plain.map((m) => { foe.mesh.material = m; return draw().data; }); foe.mesh.material = own; me.mesh.visible = hid; const b = box(foe); let sum = 0; // over his own size on the screen: one dragged away is not one hidden
  for (let y = Math.max(0, b[2] | 0); y < Math.min(H, b[3]); y++) for (let x = Math.max(0, b[0] | 0); x < Math.min(W, b[1]); x++) { const i = (y * W + x) * 4; sum += Math.abs(got[0][i] - got[1][i]) + Math.abs(got[0][i + 1] - got[1][i + 1]) + Math.abs(got[0][i + 2] - got[1][i + 2]); }
  sum /= Math.max(1, (b[3] - b[2]) * (b[1] - b[0])); if (first) { bare = sum; return 1; } return +(sum / Math.max(.01, bare)).toFixed(2);
}
/** A 16 by 12 picture of how light or dark the move is against its ground: what is left of it for an eye without colour. */
function shadowOf(ground) { const b = base[ground], out = new Float32Array(192), sx = W / 16, sy = H / 12; for (let p = 0; p < N; p++) out[(p / W / sy | 0) * 16 + (p % W / sx | 0)] += now[p * 3] - b[p * 3]; return [...out].map((x) => +(x / sx / sy).toFixed(3)); }

/* ---- playing ---- */
function stand({ eye = [1.4, 4.2, -7.2], look = [0, 1.1, 3.6], foes = [7], mine = true } = {}) {
  vfx.stopAll(); answers.clear(); me.position.set(0, 0, 0); me.mesh.visible = mine; me.oath = undefined; me.cls = 'sorcerer'; me.strikeStep = 0; me.element = null; me.scale = 1;
  [foe, foe2, foe3].forEach((f, i) => { const d = foes[i]; f.mesh.visible = d != null; f.alive = true; f.position.set(...(Array.isArray(d) ? [d[1], 0, d[0]] : [0, 0, d ?? -40])); f.element = null; });
  camera.position.set(...eye); camera.lookAt(...look); camera.updateMatrixWorld();
}
const lastOf = {};
async function play(job) {
  const ab = ABILITY_BY_ID[job.id], t0 = performance.now(); let times = job.times, go, strike = job.strike ?? 0, late = 0, cast = 0, tail = 1.2;
  if (job.kind === 'tech') {
    cast = ab.castTime ?? job.cast ?? .35; const d = ab.shape === 'self' ? 2.6 : Math.min(7, (ab.range ?? 10) * .7); stand({ foes: [d] }); await Promise.race([vfx.prepare([ab]), new Promise((n) => setTimeout(n, 6000))]);
    strike = cast + (ab.shape === 'self' ? .1 : ab.speed ? Math.min(1, d / ab.speed) : ab.shape === 'line' ? 0 : .25); go = () => vfx.castEffect({ ...ab, castTime: cast }, { caster: me, element: ab.element, local: !job.other, target: at(foe), targetActor: foe, dir: { x: 0, z: 1 }, castTime: cast }); tail = 2.4;
  } else if (job.kind === 'finale') { cast = .9; stand({ foes: [8] }); const { createFinales } = await import('../src/three/finales.js'); const f = window.__fin ??= createFinales(ctx); steps.includes(f.update) || steps.push(f.update); f.stopAll(); strike = .9 + Math.min(1, 8 / 30); go = () => f.cast({ element: job.el, shape: 'zone', radius: 4, range: 18, speed: 30, castTime: .9 }, { caster: me, local: true, target: at(foe), dir: { x: 0, z: 1 }, castTime: .9 }); tail = 2; }
  else if (job.kind === 'ult') { stand({ foes: [5, [7, 2.2], [8, -2.4]] }); await director.preload(job.rec.id); strike = job.rec.peak; tail = 1.4; }
  else if (job.kind === 'status') { stand({ foes: [4.2], eye: [1.2, 3, -3.4], look: [0, 1, 3] }); strike = .5; tail = 1.2; go = () => vfx.status(foe, job.el, 3); }
  else {
    const sig = SIGNATURES.find((s) => s.element === job.el), oathed = (shape, step, far) => () => { me.oath = sig.oath; me.strikeStep = step; me.strikeLast = step === 3; me.strikeContact = .1; me.lastMove = 'attack_1'; foe.position.z = far; return vfx.castEffect({ id: 'basic/ninja', kind: 'basic', shape, element: job.el, speed: sig.shot.speed }, { caster: me, element: job.el, local: true, target: at(foe), targetActor: foe, dir: { x: 0, z: 1 }, combo: step }); };
    const A = { strike: [oathed('melee', 1, 2.4), .12, [2.4]], closer: [oathed('melee', 3, 2.4), .12, [2.4]], shot: [oathed('projectile', 1, 10), 10 / (sig?.shot.speed ?? 30), [10]],
      hit: [() => { bus.emit('net:ev', { e: { type: 'hit', src: 'c1', dst: 'm1', element: job.el, amount: 50 } }); return vfx.impact(job.el, at(foe), .65); }, .03, [4]],
      crit: [() => { bus.emit('net:ev', { e: { type: 'hit', src: 'c1', dst: 'm1', element: job.el, crit: true, amount: 50 } }); return vfx.impact(job.el, at(foe), 1); }, .03, [4]],
      react: [() => { bus.emit('net:ev', { e: { type: 'hit', src: 'c1', dst: 'm1', element: job.el, rx: 'x', amount: 50 } }); return vfx.impact(job.el, at(foe), 1.15); }, .03, [4]],
      erupt: [() => vfx.erupt(job.el, { x: 0, y: 0, z: 4, area: true, reach: 4, heading: 0 }), .05, [5]], lane: [() => vfx.erupt(job.el, { x: 0, y: 0, z: 9, line: true, reach: 10, width: 2, heading: Math.PI }), .05, [9]], cone: [() => vfx.erupt(job.el, { x: 0, y: 0, z: 6, reach: 5, halfAngle: .7, heading: Math.PI }), .05, [6]],
      spit: [() => { foe.element = job.el; return vfx.play(`basic:sorcerer:${job.el}`, { caster: foe, target: at(me), targetActor: me, dir: { x: 0, z: -1 } }); }, .4, [10]], claw: [() => { foe.element = job.el; foe.facing = Math.PI; return vfx.play(`basic:ninja:${job.el}`, { caster: foe, target: at(me), targetActor: me, castTime: .5, strike: { reach: 2.7, halfAngle: .7 }, dir: { x: 0, z: -1 } }); }, .5, [2.4]],
      meet: [() => { const at = { id: 'm', x: 0, z: 4 }, i = MATTER.findIndex((m) => m.element === job.el); PLAN_KINDS.indexOf(job.answer) < 13 ? answers.meet({ ...at, el: i, kind: job.answer }) : answers.rite({ ...at, op: job.answer, oath: `oath-${String(i + 1).padStart(2, '0')}` }); }, .3, [5.5]],
      brew: [() => vfx.brew(job.el, foe, 1.6, true), .45, [6]], }[job.kind];
    stand({ foes: A[2] }); [go, strike] = A; tail = .9;
  }
  times ??= [cast ? cast * .7 : null, ...(['spit', 'shot'].includes(job.kind) ? [strike * .2, strike * .4, strike * .6] : []), strike - .08, strike, strike + .08, strike + .17, strike + .3, strike + .5, strike + .8, strike + 1.3, strike + tail].filter((t) => t != null && t > .03 && t <= strike + tail + 1e-6).sort((a, b) => a - b);
  for (let i = 0; i < 2; i++) tick(DT); // nothing of the last move is left
  for (const g in GROUNDS) { dress(g); base[g] = lab(draw().data, base[g] ?? new Float32Array(N * 3)); }
  sight(true);
  const rows = [], frames = []; let ei = 0, si = 0, best = -1, peak = null, calls = 0, tris = 0, parts = 0, hitch = 0;
  const h = go?.(); if (h?.ready) await Promise.race([h.ready, new Promise((r) => setTimeout(r, 3500))]);
  const lands = job.kind === 'tech' ? !ab.healing && ab.shape !== 'self' && ab.shape !== 'summon' : ['spit', 'shot'].includes(job.kind), by = job.kind === 'spit' ? foe : me, on = by === me ? foe : me, of = ab?.element ?? job.el; let struck = false;
  for (let t = 0, k = 0; k < times.length; t += DT) {
    if (lands && !struck && t >= strike) { struck = true; bus.emit('net:ev', { e: { type: 'hit', src: by.id, dst: on.id, element: of, school: ab?.school, amount: 50 } }); vfx.impact(of, at(on), .62); }
    if (job.rec) { const { snaps, events } = job.rec; while (si < snaps.length && snaps[si].t <= t) { for (const [id, x, z] of snaps[si].p) list.get(id)?.position.set(x, 0, z); si++; } while (ei < events.length && events[ei].t <= t) director.handle(events[ei++].e); }
    const c0 = performance.now(); tick(DT); hitch = Math.max(hitch, performance.now() - c0);
    if (t + DT * .5 < times[k]) continue;
    const row = { t: +times[k].toFixed(2), g: {} };
    for (const g in GROUNDS) { dress(g); renderer.info.reset(); row.g[g] = measure(g); calls = Math.max(calls, renderer.info.render.calls); tris = Math.max(tris, renderer.info.render.triangles);
      if (g === 'pale') { const s = Math.sqrt(row.g[g].area) * row.g[g].con; if (s > best) { best = s; peak = { t: row.t, shade: shadowOf(g) }; frames.length = 0; frames.push(k); } }
      if (job.keep) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(flat, 0, 0); (row.pic ??= {})[g] = c; } }
    dress('green'); foe.mesh.visible && (row.sight = Math.min(1, sight()));
    const st = vfx.fxStats; parts = Math.max(parts, st.glow + st.soft + st.sparks + st.forms + (st.volumes ?? 0)); rows.push(row); k++;
  }
  if (job.rec) { director.handle({ type: 'ult', op: 'end', src: 'c1', id: job.rec.id }); for (let i = 0; i < 90; i++) director.update(1 / 15); }
  if (job.keep) { const r = rows.reduce((a, b) => { const s = (x) => ['dark', 'pale', 'green'].reduce((n, g) => n + Math.sqrt(x.g[g].area) * x.g[g].con, 0); return s(b) > s(a) ? b : a; }); lastOf[job.key] = job.keep === 'all' ? rows.map((x) => x.pic) : [r.pic]; for (const x of rows) delete x.pic; }
  return { key: job.key, el: job.el ?? ab?.element, school: ab?.school, shape: ab?.shape ?? job.kind, cast, strike: +strike.toFixed(2), rows, peak, calls, tris, parts, cpu: +hitch.toFixed(1), ms: Math.round(performance.now() - t0) };
}
window.__play = play;
/** The kept frames as one sheet: a row per move, or `cols` moves side by side when only their best frame was kept. */
window.__sheet = (keys, cols = 1, grounds = ['dark', 'pale', 'green']) => {
  const k = lastOf[keys[0]].length * grounds.length, c = document.createElement('canvas'), rows = Math.ceil(keys.length / cols); c.width = k * W * cols; c.height = rows * (H + 12); const g = c.getContext('2d'); g.fillStyle = '#15171c'; g.fillRect(0, 0, c.width, c.height); g.font = '10px system-ui';
  keys.forEach((key, i) => { const x = (i % cols) * k * W, y = (i / cols | 0) * (H + 12); lastOf[key].forEach((pic, j) => grounds.forEach((n, m) => g.drawImage(pic[n], x + (j * grounds.length + m) * W, y + 12))); g.fillStyle = '#e8e6ef'; g.fillText(key, x + 3, y + 9); delete lastOf[key]; }); return c.toDataURL('image/jpeg', .8);
};
window.__done = true;
