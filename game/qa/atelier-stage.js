import { Box3, Color, Group, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { frame } from '../../runtime/ability-matrix/packs/sandbox/src/core/FrameUniforms.js';
import { spells } from '../../runtime/ability-matrix/packs/sandbox/src/atelier/roster.js';

/** Photographs each Atelier sculpture at its fullest moment, on black and on white, for tools/art/paint_icons.py. */
const size = 512, renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(size, size); document.body.append(renderer.domElement);
frame.uResolution.value.set(size, size);
const probe = document.createElement('canvas'); probe.width = probe.height = 128; const pen = probe.getContext('2d', { willReadFrequently: true });
const black = new Color(0, 0, 0), white = new Color(1, 1, 1);
window.atelierIds = spells.map((s) => s.id);
window.shoot = (id) => {
  const spell = spells.find((s) => s.id === id), scene = new Scene(), group = new Group(); scene.add(group); const art = spell.build(group), length = Math.min(spell.range ?? 8, 7), camera = new OrthographicCamera(-1, 1, 1, -1, .1, 200);
  camera.layers.enableAll(); const line = spell.cast === 'line', look = new Vector3(line ? 9 : 4.5, 6.2, line ? 3 : 9).normalize();
  const aim = (cx, cy, half) => { const right = new Vector3(0, 1, 0).cross(look).normalize(), up = look.clone().cross(right); const at = right.multiplyScalar(cx).add(up.multiplyScalar(cy)); camera.position.copy(at).addScaledVector(look, 60); camera.lookAt(at); camera.left = camera.bottom = -half; camera.right = camera.top = half; camera.updateProjectionMatrix(); };
  const bounds = () => { scene.background = black; renderer.render(scene, camera); pen.drawImage(renderer.domElement, 0, 0, 128, 128); const d = pen.getImageData(0, 0, 128, 128).data; let x0 = 128, x1 = -1, y0 = 128, y1 = -1, n = 0; for (let i = 0; i < 16384; i++) if (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] > 60) { const x = i & 127, y = i >> 7; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return n && { x0, x1: x1 + 1, y0, y1: y1 + 1, n }; };
  let best = null;
  for (const t of [.3, .4, .5, .6, .7]) { spell.update(art, t, length, () => {}); frame.uTime.value = t * 3; aim(0, 0, 12); const b = bounds(); if (!b) continue; const cx = ((b.x0 + b.x1) / 128 - 1) * 12, cy = (1 - (b.y0 + b.y1) / 128) * 12, half = Math.max(b.x1 - b.x0, b.y1 - b.y0) / 128 * 12 * 1.1; aim(cx, cy, half); const c = bounds(), score = c ? c.n : 0; if (!best || score > best.score) best = { t, cx, cy, half, score }; }
  if (!best) return null;
  spell.update(art, best.t, length, () => {}); frame.uTime.value = best.t * 3; aim(best.cx, best.cy, best.half); const out = {};
  for (const [k, c] of [['black', black], ['white', white]]) { scene.background = c; renderer.render(scene, camera); out[k] = renderer.domElement.toDataURL('image/png').split(',')[1]; }
  scene.traverse((o) => { o.geometry?.dispose?.(); }); return { ...out, score: best.score };
};
window.ready = true;
