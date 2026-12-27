// What a boss does to the world around it when it arrives, changes form and falls: armour thrown off as debris, a
// shockwave that hugs the ground, a column of its element, a burst of motes. Four draws while something is happening and
// none otherwise; nothing is allocated after construction, the motes live entirely in the vertex shader.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Points, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { CUT, NOISE } from './surface.js';
import { guardEffects } from '../fight-clarity.js';
import { FINE, THRIFTY } from './parts.js';

const RINGS = 7, SPOKES = 40, MOTES = 220, MOTES_LOW = 80, DEBRIS = 26, DEBRIS_LOW = 10;
/** How each boss comes, breaks and goes. rise/fall: the CUT order; form: what uForm becomes in death; column 0 fire 1 frost 2 storm 3 water 4 light; motes 0 burst 1 climb 2 fall 3 drawn in; chip scales the debris. */
export const STYLE = Object.freeze({
  'furnace-wyrm-vahl':    { rise: CUT.rise, fall: CUT.rise, form: [1.06, .82, 1.06], column: 0, motes: 1, bits: 'plate', metal: .8, tint: '#3a322c' },
  'glacier-librarian':    { rise: CUT.chunks, fall: CUT.chunks, form: [1.14, .7, 1.14], column: 1, motes: 2, bits: 'shard', metal: 0, tint: '#a8d4f0' },
  'thunderhead-colossus': { rise: CUT.sink, fall: CUT.chunks, form: [1.1, .8, 1.1], column: 2, motes: 0, bits: 'plate', metal: .85, tint: '#8a5030' },
  'abyssal-maw':          { rise: CUT.rise, fall: CUT.sink, form: [1.25, .16, 1.25], column: 3, motes: 2, bits: 'tusk', metal: 0, tint: '#e2d8bc' },
  'geode-titan':          { rise: CUT.chunks, fall: CUT.chunks, form: [1.2, .72, 1.2], column: 4, motes: 0, bits: 'cluster', metal: 0, tint: '#9a6ad0' },
  'hollow-chorus':        { rise: CUT.sink, fall: CUT.rise, form: [.8, 1.12, .8], column: 4, motes: 1, bits: 'page', metal: 0, tint: '#efe4cc' },
  'elder-graft-behemoth': { rise: CUT.rise, fall: CUT.sink, form: [1.06, .74, 1.06], column: 4, motes: 2, bits: 'plate', metal: 0, tint: '#5e4a30' },
  'mother-of-vials':      { rise: CUT.rise, fall: CUT.sink, form: [1.4, .2, 1.4], column: 3, motes: 1, bits: 'vial', metal: .3, tint: '#54701a', chip: .7 },
  'seraph-last-light':    { rise: CUT.core, fall: CUT.sink, form: [.72, 1.3, .72], column: 4, motes: 1, bits: 'feather', metal: 0, tint: '#f6f0e4' },
  'gravemass':            { rise: CUT.core, fall: CUT.core, form: [.04, .04, .04], column: 2, motes: 3, bits: 'rock2', metal: 0, tint: '#3a3644' },
  'absent-magistrate':    { rise: CUT.sink, fall: CUT.sink, form: [.7, 1.06, .7], column: 4, motes: 3, bits: 'page', metal: 0, tint: '#2a1c2a' },
  'crimson-rite':         { rise: CUT.rise, fall: CUT.rise, form: [1, .86, 1], column: 0, motes: 1, bits: 'tusk', metal: 0, tint: '#8a2028' },
  'the-unfolded':         { rise: CUT.chunks, fall: CUT.core, form: [1.25, 1.1, .03], column: 4, motes: 2, bits: 'page', metal: 0, tint: '#f2eadb' },
  'escapement-engine':    { rise: CUT.chunks, fall: CUT.chunks, form: [1.12, .8, 1.12], column: 4, motes: 0, bits: 'gear', metal: .9, tint: '#c89a48' },
  'bulwark-prime':        { rise: CUT.rise, fall: CUT.chunks, form: [1.08, .78, 1.08], column: 0, motes: 0, bits: 'bracket', metal: .8, tint: '#5a6068', chip: .55 },
});
/** Seconds: the fall lasts this long from the last blow (the corpse is taken away at six). */
export const FALL = 4.6;
const RUNS = ['wave', 'column', 'motes'];

const WAVE_V = /* glsl */`attribute vec2 aR; uniform float uReach; varying vec2 vR; varying vec2 vW; void main() { vR = aR; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WAVE_F = /* glsl */`uniform vec3 uColor; uniform float uT, uK, uTime, uReach; varying vec2 vR; varying vec2 vW; ${NOISE}
void main() {
  float r = vR.x, front = 1. - pow(1. - min(uT, 1.), 2.6), n = kNoise(vec3(vW * .9, 1.)) * .6 + kNoise(vec3(vW * 2.7, 4.)) * .4;
  float d = r - front + (n - .5) * .07, ring = exp(-d * d * 900.) + exp(-d * d * 60.) * .28 * step(d, .02);
  float crack = kRidge(vec3(vW * .55, 7.), 26.) + kRidge(vec3(vW * 1.3, 3.), 34.) * .6; crack *= step(r, front) * (1. - r) * (1. - smoothstep(.45, 1., uT));
  float a = (ring * (1. - uT) * 1.1 + crack * 1.3) * smoothstep(1., .82, r) * uK; gl_FragColor = vec4(uColor * (1. + .35 * crack), min(a, 1.)); }`;
const COL_V = /* glsl */`varying vec2 vUv; varying vec3 vN, vV; uniform float uT; void main() { vUv = uv; vec3 p = position; p.xz *= 1. + uT * .5 + .35 * uv.y * uv.y; vec4 mv = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const COL_F = /* glsl */`uniform vec3 uColor; uniform float uT, uK, uTime; uniform int uMode; varying vec2 vUv; varying vec3 vN, vV; ${NOISE}
void main() {
  float y = vUv.y, a = vUv.x * 6.2831, up = uTime * (uMode == 3 ? 1.2 : 2.6); vec3 q = vec3(cos(a) * 2.2, y * (uMode == 4 ? 1.2 : 4.) - up, sin(a) * 2.2);
  float n = kNoise(q) * .65 + kNoise(q * 2.3) * .35, face = abs(dot(normalize(vN), normalize(vV))), v = 0.;
  if (uMode == 0) v = smoothstep(.34 + y * .4, .7 + y * .3, n + .12);
  else if (uMode == 1) v = pow(n, 1.6) * .8 + step(.93, kHash(floor(vec3(vUv.x * 70., y * 60. - uTime * 8., 1.)))) * .8;
  else if (uMode == 2) v = kRidge(vec3(cos(a) * 1.6, y * 2.2, sin(a) * 1.6) + floor(uTime * 14.) * 3.7, 30.) * 1.5 + n * .12;
  else if (uMode == 3) v = smoothstep(.4, .75, n) * .8 + kRidge(q * 1.4, 10.) * .5;
  else v = pow(kNoise(vec3(cos(a) * 5., uTime * .4, sin(a) * 5.)), 2.) * 1.2;
  float al = v * (1. - y) * smoothstep(0., .05, y) * smoothstep(.05, .5, face) * smoothstep(0., .08, uT) * pow(1. - uT, 1.3) * uK; gl_FragColor = vec4(mix(uColor * uColor, uColor, clamp(v, 0., 1.)) * 1.15, min(al * .8, 1.)); }`;
const MOTE_V = /* glsl */`attribute vec4 aSeed; uniform float uT, uSize, uTall; uniform int uMode; varying float vA, vS;
void main() {
  vec3 dir = normalize(vec3(aSeed.x - .5, aSeed.y * .8 - .15, aSeed.z - .5)); float late = aSeed.w * .3, k = clamp((uT - late) / (1. - late), 0., 1.), e = 1. - pow(1. - k, 2.4); vec3 p;
  float a = aSeed.x * 6.2831, r = sqrt(aSeed.z);
  if (uMode == 0) p = vec3(0., .5, 0.) + dir * e * (.5 + .8 * aSeed.w) - vec3(0., k * k * .55, 0.);
  else if (uMode == 1) p = vec3(cos(a + k * 2.) * r * .5, aSeed.y * .5 + k * (.6 + .9 * aSeed.w), sin(a + k * 2.) * r * .5);
  else if (uMode == 2) p = vec3(cos(a) * (.15 + r * .7 * e), .4 + .8 * aSeed.y - k * k * (.4 + .8 * aSeed.y), sin(a) * (.15 + r * .7 * e)) + vec3(sin(k * 9. + a) * .04, 0., 0.);
  else { float in_ = pow(1. - k, 1.6); p = vec3(0., .5, 0.) + dir * in_ * (.9 + .4 * aSeed.w); float c = cos(k * 5.), s = sin(k * 5.); p.xz = mat2(c, -s, s, c) * p.xz; }
  p.y = max(p.y, .01); vec4 mv = modelViewMatrix * vec4(p * uTall, 1.); gl_Position = projectionMatrix * mv; vA = smoothstep(0., .06, k) * (1. - smoothstep(.6, 1., k)); vS = aSeed.w; gl_PointSize = clamp(uSize * (.35 + aSeed.w) / -mv.z, 1., 26.); }`;
const MOTE_F = /* glsl */`uniform vec3 uColor; uniform float uK; varying float vA, vS; void main() { vec2 q = gl_PointCoord - .5; float d = abs(q.x) + abs(q.y), a = smoothstep(.5, .1, d); gl_FragColor = vec4(mix(uColor, vec3(1.), .35 * step(.8, vS) + a * .2), a * vA * uK); }`;

const veil = (vertexShader, fragmentShader, color, more) => new ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uColor: { value: new Color(color) }, uT: { value: 1 }, uK: { value: 0 }, uTime: { value: 0 }, ...more } });
let shapes = null, users = 0;
function shared() {
  if (shapes) return shapes;
  const seed = new Float32Array(MOTES * 4); for (let i = 0; i < seed.length; i++) { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; seed[i] = x - Math.floor(x); }
  const motes = new BufferGeometry(); motes.setAttribute('position', new BufferAttribute(new Float32Array(MOTES * 3), 3)); motes.setAttribute('aSeed', new BufferAttribute(seed, 4));
  shapes = { motes, column: new CylinderGeometry(1, 1, 1, 36, 10, true).translate(0, .5, 0) };
  return shapes;
}
const _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _m = new Matrix4(), _e = new Vector3();

export class Spectacle {
  constructor(scene, id, { glow = '#ffffff', low = false } = {}) {
    this.style = STYLE[id] ?? STYLE['geode-titan']; this.scene = scene; this.low = low; this.time = 0; users++;
    const geo = shared();
    // A disc of ground: heights are read from the terrain when a wave starts.
    const wave = new BufferGeometry(), n = (RINGS + 1) * SPOKES, at = new Float32Array(n * 2), index = [];
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SPOKES; j++) { at[(i * SPOKES + j) * 2] = i / RINGS; at[(i * SPOKES + j) * 2 + 1] = j / SPOKES; if (i < RINGS) { const a = i * SPOKES + j, b = i * SPOKES + (j + 1) % SPOKES; index.push(a, b, a + SPOKES, b, b + SPOKES, a + SPOKES); } }
    wave.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); wave.setAttribute('aR', new BufferAttribute(at, 2)); wave.setIndex(index);
    this.wave = this.#mesh(new Mesh(wave, veil(WAVE_V, WAVE_F, glow, { uReach: { value: 1 } }))); this.wave.renderOrder = 1;
    this.column = this.#mesh(new Mesh(geo.column, veil(COL_V, COL_F, glow, { uMode: { value: this.style.column } })));
    this.motes = this.#mesh(new Points(geo.motes, veil(MOTE_V, MOTE_F, glow, { uMode: { value: this.style.motes }, uSize: { value: 260 }, uTall: { value: 3 } })));
    this.count = low ? DEBRIS_LOW : DEBRIS;
    this.bits = this.#mesh(new InstancedMesh((low ? THRIFTY : FINE)[this.style.bits]().clone(), new MeshStandardMaterial({ color: this.style.tint, roughness: this.style.metal ? .42 : .7, metalness: this.style.metal, emissive: glow, emissiveIntensity: 0 }), this.count));
    this.bits.geometry.deleteAttribute?.('loc'); this.bits.instanceMatrix = new InstancedBufferAttribute(new Float32Array(this.count * 16), 16); this.bits.castShadow = false;
    this.p = new Float32Array(this.count * 3); this.v = new Float32Array(this.count * 3); this.w = new Float32Array(this.count * 4); this.k = new Float32Array(this.count); this.turn = new Float32Array(this.count); this.age = 9;
    this.runs = { wave: 1, column: 1, motes: 1 }; this.len = { wave: 1, column: 1, motes: 1 }; this.power = { wave: 0, column: 0, motes: 0 };
  }
  #mesh(m) { m.frustumCulled = false; m.visible = false; m.userData.noFrame = true; m.renderOrder = 4; this.scene?.add(guardEffects(m)); return m; }
  get busy() { return this.age < 3 || this.runs.wave < 1 || this.runs.column < 1 || this.runs.motes < 1; }
  get draws() { return [this.wave, this.column, this.motes, this.bits].filter((m) => m.visible).length; }

  #start(name, seconds, power) { this.runs[name] = 0; this.len[name] = seconds; this.power[name] = power; }
  /** A wave over the ground from (x, z), `reach` metres out, following the terrain. */
  shock(root, reach, ground, seconds = 1.5, power = 1) {
    const g = this.wave.geometry, pos = g.attributes.position, at = g.attributes.aR, x = root.position.x, z = root.position.z, y = root.position.y;
    for (let i = 0; i < at.count; i++) { const r = at.getX(i) * reach, a = at.getY(i) * Math.PI * 2, px = Math.cos(a) * r, pz = Math.sin(a) * r, gy = ground ? ground(x + px, z + pz) : y; pos.setXYZ(i, px, (Number.isFinite(gy) && Math.abs(gy - y) < 6 ? gy - y : 0) + .09, pz); }
    pos.needsUpdate = true; this.wave.position.set(x, y, z); this.wave.material.uniforms.uReach.value = reach; this.#start('wave', seconds, power);
  }
  pillar(root, radius, height, seconds = 1.8, power = 1) { this.column.position.copy(root.position); this.column.scale.set(radius, height, radius); this.#start('column', seconds, power); }
  burst(root, tall, seconds = 2.2, power = 1, mode = this.style.motes) { const u = this.motes.material.uniforms; this.motes.position.copy(root.position); u.uTall.value = tall; u.uSize.value = 90 * Math.sqrt(tall); u.uMode.value = mode; this.motes.geometry.setDrawRange(0, this.low ? MOTES_LOW : MOTES); this.#start('motes', seconds, power); }
  /** Throw the pieces listed in `shed` ([x, y, z, bone, ...] in bind space) off the posed skeleton. */
  throwOff(shed, skeleton, bindMatrix, root, size, force = 1) {
    const n = shed.length / 4; if (!n) return; this.age = 0;
    for (let i = 0; i < this.count; i++) {
      const j = Math.floor((i * 7.31) % n) * 4, b = shed[j + 3], r = (k) => { const x = Math.sin(i * 17.3 + k * 5.7) * 43758.5; return x - Math.floor(x); };
      _p.set(shed[j], shed[j + 1], shed[j + 2]).applyMatrix4(bindMatrix).applyMatrix4(skeleton.boneInverses[b]).applyMatrix4(skeleton.bones[b].matrixWorld);
      this.p[i * 3] = _p.x; this.p[i * 3 + 1] = _p.y; this.p[i * 3 + 2] = _p.z;
      _e.copy(_p).sub(root.position); _e.y = 0; if (_e.lengthSq() < .01) _e.set(r(1) - .5, 0, r(2) - .5); _e.normalize();
      const out = (3.4 + 4.5 * r(3)) * force; this.v[i * 3] = _e.x * out + (r(4) - .5) * 3; this.v[i * 3 + 1] = (3 + 5 * r(5)) * force; this.v[i * 3 + 2] = _e.z * out + (r(6) - .5) * 3;
      this.w[i * 4] = r(7) - .5; this.w[i * 4 + 1] = r(8) - .5; this.w[i * 4 + 2] = r(9) - .5; this.w[i * 4 + 3] = 3 + 7 * r(10); this.k[i] = size * (this.style.chip ?? 1) * (.55 + .8 * r(11));
    }
  }
  update(dt, fade, flash, ground) {
    this.time += dt;
    for (const name of RUNS) {
      const m = this[name], u = m.material.uniforms; this.runs[name] = Math.min(1, this.runs[name] + dt / this.len[name]);
      m.visible = this.runs[name] < 1 && fade > .01; u.uT.value = this.runs[name]; u.uTime.value = this.time; u.uK.value = this.power[name] * fade * (.35 + .65 * flash);
    }
    this.age += dt; const live = this.bits.visible = this.age < 3; if (!live) return;
    const arr = this.bits.instanceMatrix.array, shrink = this.age > 2.2 ? Math.max(.001, 1 - (this.age - 2.2) / .8) : 1; this.bits.material.emissiveIntensity = Math.max(0, (.34 - this.age * .3)) * flash;
    for (let i = 0; i < this.count; i++) {
      const a = i * 3; this.v[a + 1] -= 15 * dt; this.p[a] += this.v[a] * dt; this.p[a + 1] += this.v[a + 1] * dt; this.p[a + 2] += this.v[a + 2] * dt;
      const floor = (ground ? ground(this.p[a], this.p[a + 2]) : 0) + this.k[i] * .3;
      if (this.p[a + 1] < floor) { this.p[a + 1] = floor; if (this.v[a + 1] < -1.2) this.v[a + 1] *= -.34; else this.v[a + 1] = 0; this.v[a] *= .62; this.v[a + 2] *= .62; this.w[i * 4 + 3] *= .55; }
      _e.set(this.w[i * 4], this.w[i * 4 + 1], this.w[i * 4 + 2]).normalize(); const spin = this.w[i * 4 + 3]; this.turn[i] += spin * dt;
      _q.setFromAxisAngle(_e, this.turn[i]); _s.setScalar(this.k[i] * shrink); _m.compose(_p.set(this.p[a], this.p[a + 1], this.p[a + 2]), _q, _s); _m.toArray(arr, i * 16);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    for (const m of [this.wave, this.column, this.motes, this.bits]) { m.removeFromParent(); m.material.dispose(); }
    this.wave.geometry.dispose(); this.bits.geometry.dispose(); this.bits.dispose(); if (--users <= 0 && shapes) { shapes.motes.dispose(); shapes.column.dispose(); shapes = null; users = 0; }
  }
}
