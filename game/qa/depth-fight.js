// Finds depth fighting by measurement instead of by eye. The view is drawn several times from exactly the same place
// with the production shaders, geometry, blending order and polygon offsets, but every draw call writes a flat
// identity colour. Between passes only the near plane moves by a fraction of a per cent: the picture covers the same
// pixels, and the depth of every surface is merely rounded differently, as it is whenever a camera moves. A pixel whose
// owner changes therefore belongs to two surfaces the depth buffer cannot tell apart ("fighting").
// A last pass draws the truth: twenty times the depth precision and no polygon offsets. Where a surface that lies on
// top there is covered in the game's own picture, an offset has put the layers in the wrong order ("wrong").
import * as THREE from 'three';

const NEAR = [1, 1.0031, 1.0077, 1.0129, .9947];
let hooked = null, current = null, ids = null, names = null, on = false, flat = false;

/** Must run before the renderer compiles anything: every fragment shader learns to answer with its draw's colour. */
export function hookShaders(gl) {
  if (hooked === gl) return; hooked = gl;
  const compile = gl.shaderSource.bind(gl);
  gl.shaderSource = (shader, source) => {
    if (gl.getShaderParameter(shader, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER && /pc_fragColor/.test(source) && /void\s+main\s*\(\s*(void)?\s*\)/.test(source)) {
      source = source.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'uniform highp vec3 dfId; uniform highp float dfOn;\nvoid dfMain()')
        + '\nvoid main() { dfMain(); if (dfOn > .5) { if (pc_fragColor.a < .04) discard; pc_fragColor = vec4(dfId, 1.); } }\n';
    }
    compile(shader, source);
  };
  const offset = gl.polygonOffset.bind(gl); gl.polygonOffset = (f, u) => (flat ? offset(0, 0) : offset(f, u));
  const spots = new WeakMap(); let program = null;
  const use = gl.useProgram.bind(gl); gl.useProgram = (p) => { program = p; use(p); };
  const mark = () => {
    if (!program) return; let at = spots.get(program);
    if (!at) spots.set(program, at = { id: gl.getUniformLocation(program, 'dfId'), on: gl.getUniformLocation(program, 'dfOn') });
    if (!at.on) return; gl.uniform1f(at.on, on ? 1 : 0); if (!on) return;
    const n = ids.get(current) ?? (names.push(current), ids.set(current, names.length), names.length);
    gl.uniform3f(at.id, (n & 255) / 255, (n >> 8 & 255) / 255, (n >> 16) / 255);
  };
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = gl[name].bind(gl);
    gl[name] = (...a) => { mark(); if (!on) return draw(...a); const blend = gl.isEnabled(gl.BLEND), cover = gl.isEnabled(gl.SAMPLE_ALPHA_TO_COVERAGE); if (blend) gl.disable(gl.BLEND); if (cover) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(...a); if (blend) gl.enable(gl.BLEND); if (cover) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); };
  }
}

export const label = (r) => { const chain = []; for (let o = r.object; o && chain.length < 3; o = o.parent) if (o.name) chain.push(o.name); return `${chain.join(' < ') || r.object?.type} [${r.material?.name || r.material?.type}]`; };

/** Skip things that overlap in depth by nature: single blades, leaves, particles and other soft or moving matter. */
const SOFT = /^(Grass|forest-leaf|forest-far|FxG|FxS|Biome Triad)/i;

const SKY = /Preetham|volumetric clouds|sky|star|moon/i; // no depth of its own, and it stands wherever the last frame left it: put away while measuring

/**
 * Measure the current view. Returns { pixels, fighting, share, pairs: [{ a, b, pixels }], png? }.
 * `thick`: only pixels whose whole 3x3 neighbourhood contains several fighting pixels count, so the one-pixel seam
 * where two solids pass through each other (which no renderer can avoid) is not reported as flicker.
 */
export function measure(renderer, scene, camera, { width = 560, height = 315, thick = 4, png = false, keep = [] } = {}) {
  const target = new THREE.WebGLRenderTarget(width, height, { depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType), magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const near = camera.near, auto = renderer.shadowMap.autoUpdate, before = renderer.getRenderTarget(), direct = renderer.renderBufferDirect, tone = renderer.toneMapping;
  const objects = new Map(); ids = new Map(); names = [];
  renderer.renderBufferDirect = function (cam, sc, geometry, material, object, group) {
    let byMat = objects.get(object); if (!byMat) objects.set(object, byMat = new Map()); if (!byMat.has(material)) byMat.set(material, { object, material });
    current = byMat.get(material); direct.call(this, cam, sc, geometry, material, object, group); };
  let truth = null, close = null; const shots = [], take = () => {
    camera.updateProjectionMatrix(); renderer.state.reset(); renderer.setRenderTarget(target); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
    const px = new Uint8Array(width * height * 4); renderer.readRenderTargetPixels(target, 0, 0, width, height, px); return new Uint32Array(px.buffer);
  }, far = camera.far; renderer.shadowMap.autoUpdate = false;
  const skies = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && SKY.test(o.name)) { skies.push(o); o.visible = false; } });
  const mirrors = []; scene.traverse((o) => { if (o.isMesh && /Sea|Marsh pool/.test(o.name)) { mirrors.push([o, o.onBeforeRender]); o.onBeforeRender = () => {}; } });
  try {
    // One ordinary frame first. Shadow maps must exist: a receiver with an empty shadow sampler is refused by the driver.
    renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.shadowMap.needsUpdate = false;
    on = true;
    for (const k of NEAR) { camera.near = near * k; shots.push(take()); }
    flat = true; camera.near = near * 20; truth = take(); // what stands closer than this new near plane is cut off,
    flat = false; camera.near = near; camera.far = near * 22; close = take(); // so those pixels are left out
  } finally {
    on = flat = false; camera.near = near; camera.far = far; renderer.state.reset(); camera.updateProjectionMatrix(); renderer.renderBufferDirect = direct; renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(before); renderer.toneMapping = tone;
    for (const o of skies) o.visible = true;
    for (const [o, f] of mirrors) o.onBeforeRender = f; target.depthTexture.dispose(); target.dispose();
  }
  const N = width * height, bad = new Uint8Array(N), name = (v) => names[(v & 0xffffff) - 1];
  const soft = (v) => { const r = name(v); return !r || SOFT.test(r.object.name) || SOFT.test(r.material.name ?? '') || r.object.isPoints; };
  for (let i = 0; i < N; i++) { const v = shots[0][i]; if (shots.some((s) => s[i] !== v) && !shots.some((s) => soft(s[i]))) bad[i] = 1; }
  const off = new Uint8Array(N); for (let i = 0; i < N; i++) if (!name(close[i]) && truth[i] !== shots[0][i] && !soft(truth[i]) && !soft(shots[0][i])) off[i] = 1;
  const pairs = new Map(); let fighting = 0; const kept = new Uint8Array(N);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = y * width + x; if (!bad[i]) continue; let n = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) n += bad[i + j * width + k]; if (n < thick) continue;
    fighting++; kept[i] = 1; const a = shots[0][i], b = shots.find((s) => s[i] !== a)[i], key = [label(name(a)), label(name(b))].sort().join('  ~  ');
    const p = pairs.get(key) ?? { pixels: 0, x: 0, y: 0 }; p.pixels++; p.x += x; p.y += y; pairs.set(key, p);
  }
  let wrong = 0; const covered = new Map();
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = y * width + x; if (!off[i]) continue; let n = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) n += off[i + j * width + k]; if (n < 8) continue;
    wrong++; kept[i] = 1; const key = `${label(name(shots[0][i]))}  covers  ${label(name(truth[i]))}`; covered.set(key, (covered.get(key) ?? 0) + 1);
  }
  let picture = null;
  if (png) { const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d'), im = g.createImageData(width, height); for (let i = 0; i < N; i++) { const o = (height - 1 - (i / width | 0)) * width * 4 + i % width * 4, v = Math.imul(shots[0][i] & 0xffffff, 2654435761); im.data[o] = kept[i] ? 255 : 40 + (v & 63); im.data[o + 1] = kept[i] ? 0 : 40 + (v >> 8 & 63); im.data[o + 2] = kept[i] ? 0 : 40 + (v >> 16 & 63); im.data[o + 3] = 255; } g.putImageData(im, 0, 0); picture = c.toDataURL('image/png').split(',')[1]; }
  let solid = 0, seen = 0; for (let i = 0; i < N; i++) if ((shots[0][i] & 0xffffff) && !soft(shots[0][i])) solid++;
  for (let i = 0; i < N; i++) if (name(shots[0][i])) seen++;
  const front = new Map(); for (let i = 0; i < N; i += 7) { const r = name(shots[0][i]), k = r ? label(r) : 'nothing'; front.set(k, (front.get(k) ?? 0) + 7); }
  return { pixels: N, solid: solid / N, seen: seen / N, names: names.length, front: [...front].sort((a, b) => b[1] - a[1]).slice(0, 4), fighting, wrong, covered: [...covered].map(([pair, pixels]) => ({ pair, pixels })).sort((a, b) => b.pixels - a.pixels), share: fighting / N, draws: names.length, pairs: [...pairs].map(([pair, p]) => ({ pair, pixels: p.pixels, at: [Math.round(p.x / p.pixels), Math.round(height - p.y / p.pixels)] })).sort((a, b) => b.pixels - a.pixels), png: picture };
}

/** Proof that the measurement sees anything: two sheets four millimetres apart, a hundred and more metres off. */
export function control(renderer, scene, camera) {
  const sheet = (y, name) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ name })); m.name = name; m.position.set(0, 9000 + y, -220); return m; };
  const pair = [sheet(0, 'control below'), sheet(.004, 'control above')], eye = camera.clone(); scene.add(...pair); scene.updateMatrixWorld();
  eye.position.set(0, 9012, 0); eye.lookAt(0, 9000, -220); eye.updateMatrixWorld();
  try { return measure(renderer, scene, eye, {}); } finally { for (const m of pair) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
