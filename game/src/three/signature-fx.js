// The solid half of the action effects: what an Oath throws, how it strikes, and what a creature's blow tears out of
// the ground. signature-shapes.js draws them, this file grows them, moves them and paints them.
//
// Two draws each: the body, lit and coloured by its element, and an ink outline behind it. No glow is needed to read
// one, so they show on snow, at noon, on the low tier and with bloom off. Every mesh is made at start and pooled, so
// the first swing of a fight compiles nothing.
import { BackSide, DoubleSide, Group, Mesh, NormalBlending, ShaderMaterial, Vector3 } from 'three';
import { STRIKE_TIME, SHOTS, STRIKES, creatureShot, eruption, sculptor } from './signature-shapes.js';
import { fxPalette, linear } from './fx-palette.js';

const VERT = /* glsl */`
attribute vec3 foot, drift; attribute vec4 data; attribute float tone;
uniform float uAge, uClock, uSpread, uShot, uInk, uSize; uniform vec3 uLife;
varying vec3 vView; varying float vTone, vFade;
void main() {
  float age = uAge - data.x, up = clamp(age / uLife.x, 0., 1.), gone = clamp((age - uLife.x - uLife.y) / uLife.z, 0., 1.);
  float r = up - 1., grow = up <= 0. ? 0. : 1. + r * r * (1.9 * r + .9);   // a little past full, then settles
  grow *= 1. - gone * gone;
  vec3 n = normal, p = foot + (position - foot) * grow + n * uInk * step(.02, grow) * mix(.4, 1., min(1., grow));
  p += drift * (uShot > .5 ? uSpread : 1. - pow(1. - clamp(age / (uLife.x + uLife.y + uLife.z), 0., 1.), 2.2));
  float a = data.y * uClock, c = cos(a), s = sin(a);
  p.xy = mat2(c, s, -s, c) * p.xy;
  p.x += sin(uClock * 17. - data.w * 5.) * data.z * .6; p.y += sin(uClock * 21. - data.w * 6. + 1.) * data.z * .5;
  vec4 v = modelViewMatrix * vec4(p, 1.); vView = v.xyz; vTone = tone; vFade = gone;
  gl_Position = projectionMatrix * v;
  if (grow < .02) gl_Position = vec4(2., 2., 2., 1.);
}`;
const FRAG = /* glsl */`
uniform vec3 uCore, uMid, uDark, uRim; uniform float uGain;
varying vec3 vView; varying float vTone, vFade;
void main() {
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView))); if (n.z < 0.) n = -n;
  vec3 sky = normalize((viewMatrix * vec4(.35, 1., .25, 0.)).xyz);
  float lit = dot(n, sky), edge = 1. - max(0., n.z);
  vec3 c = vTone > 0. ? mix(uMid, uCore, smoothstep(0., 1., vTone)) : mix(uMid, uDark, min(1., -vTone));
  // Three flat tones, as a drawn thing is shaded: it holds its shape from ten metres away on a small screen.
  c *= .5 + .28 * smoothstep(-.25, -.1, lit) + .3 * smoothstep(.32, .46, lit);
  c = mix(c, uRim, .55 * smoothstep(.62, .95, edge)) + uCore * .22 * smoothstep(.78, .9, lit);
  gl_FragColor = vec4(c * uGain * (1. - .35 * vFade), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const INK = /* glsl */`
uniform vec3 uInkColor; varying vec3 vView; varying float vTone, vFade;
void main() { gl_FragColor = vec4(uInkColor, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const PAINT = new Map();
/** Solid colours of a school: its hot core, its own colour, its stone and the ink its outline is drawn in. */
export function paintOf(key) {
  let c = PAINT.get(key);
  if (!c) {
    // Deeper than the glows are: a pale solid is lost on snow. The hot core stays near the element's own colour too.
    const p = fxPalette(key), rim = linear(p.rim), mid = linear(p.mid), core = linear(p.core), mix = (a, b, t, k) => a.map((v, i) => (v + (b[i] - v) * t) * k);
    PAINT.set(key, c = { core: mix(mid, core, .5, 1.5), mid: mix(mid, rim, .3, 1.25), dark: mix(rim, linear(p.smoke), .3, .55), rim: mix(mid, core, .3, 1.6), ink: rim.map((v) => v * .13 + .002) });
  }
  return c;
}

const HOLD_SHOT = [.05, 1e6, 1], ERUPT = [.09, .34, .42];
const _s = new Vector3(), _p = new Vector3();

export function createSignatures(root, tier) {
  const group = new Group(); group.name = 'Signatures'; group.visible = false; root.add(group);
  const shapes = new Map(), detail = tier.name === 'low' ? .55 : tier.name === 'medium' ? .75 : 1;
  /** One geometry per thing drawn, made when first asked for. Eruptions come in many sizes: the oldest are let go. */
  function shape(key, draw) {
    let g = shapes.get(key);
    if (g) { shapes.delete(key); shapes.set(key, g); return g; }
    const s = sculptor(); draw(s.pen); shapes.set(key, g = s.build());
    if (shapes.size > 96) for (const [k, old] of shapes) if (k.startsWith('erupt') && !units.some((u) => u.live && u.body.geometry === old)) { old.dispose(); shapes.delete(k); break; }
    return g;
  }
  const units = [];
  const first = (() => { const s = sculptor(); SHOTS.fire(s.pen); return s.build(); })(); shapes.set('shot/fire', first);
  function unit(kind) {
    const uniforms = { uAge: { value: 0 }, uClock: { value: 0 }, uSpread: { value: 0 }, uShot: { value: kind === 'shot' ? 1 : 0 }, uSize: { value: 1 }, uLife: { value: new Vector3(.06, .1, .1) }, uGain: { value: 1 },
      uCore: { value: [1, 1, 1] }, uMid: { value: [1, 1, 1] }, uDark: { value: [0, 0, 0] }, uRim: { value: [1, 1, 1] }, uInkColor: { value: [0, 0, 0] } };
    const make = (fragmentShader, side, ink) => { const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader, side, blending: NormalBlending, uniforms: { ...uniforms, uInk: ink } }); m.userData.fightBrief = kind !== 'erupt'; return m; };
    const u = { kind, live: false, at: 0, uniforms, ink: { value: .03 }, owner: null };
    const holder = new Group(); holder.visible = false;
    const body = new Mesh(first, make(FRAG, DoubleSide, { value: 0 })), line = new Mesh(first, make(INK, BackSide, u.ink));
    for (const m of [body, line]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; holder.add(m); }
    group.add(holder); u.holder = holder; u.body = body; u.line = line; units.push(u); return u;
  }
  const few = tier.name === 'low';
  for (const [kind, n] of [['shot', few ? 6 : 10], ['strike', few ? 4 : 7], ['erupt', few ? 3 : 6]]) for (let i = 0; i < n; i++) unit(kind);

  let serial = 0;
  function take(kind, geometry, key, life, name) {
    let u = null;
    for (const v of units) if (v.kind === kind && (!u || (v.live ? 1 : 0) - (u.live ? 1 : 0) < 0 || v.live === u.live && v.at < u.at)) u = v;
    if (u.live) { const lost = u.owner; free(u); lost?.(); }
    const c = paintOf(key), q = u.uniforms;
    group.visible = true;
    u.live = true; u.at = ++serial; u.serial = serial; u.body.geometry = u.line.geometry = geometry; u.body.name = name; u.line.name = name + ':ink';
    q.uCore.value = c.core; q.uMid.value = c.mid; q.uDark.value = c.dark; q.uRim.value = c.rim; q.uInkColor.value = c.ink;
    q.uAge.value = 0; q.uSpread.value = 0; q.uClock.value = (serial * .37) % 5; q.uLife.value.set(...life);
    u.holder.visible = true; u.holder.rotation.set(0, 0, 0, 'YXZ'); u.holder.scale.set(1, 1, 1);
    return u;
  }
  function free(u) { u.live = false; u.owner = null; u.holder.visible = false; group.visible = units.some((v) => v.live); }
  /** An outline of about the same width on the screen at any distance, never thicker than the thing deserves. */
  function outline(u, eye) { const d = eye ? _p.copy(u.holder.position).distanceTo(eye) : 8; u.ink.value = Math.min(.075, .012 + d * .0024) / Math.max(.2, u.holder.scale.x); }

  return {
    group, paintOf,
    /** A shot in flight. The caller moves `holder`; +z is forward. */
    shot(key, size, { mob = false } = {}) {
      const u = take('shot', mob ? shape('mob/' + key, (p) => creatureShot(p, key)) : shape('shot/' + key, (p) => (SHOTS[key] ?? SHOTS.arcane)(p)), key, HOLD_SHOT, `BoltBody:${mob ? 'mob' : 'oath'}:${key}`), id = u.serial;
      u.holder.scale.setScalar(size);
      return { holder: u.holder, uniforms: u.uniforms, set evicted(fn) { u.owner = fn; }, get live() { return u.live && u.serial === id; }, stop() { if (u.live && u.serial === id) free(u); } };
    },
    /** A strike at the striker's feet. `hand` 1 or -1, `end` for the blow that closes a chain. */
    strike(key, { x, y, z, yaw, size = 1, hand = 1, end = false, life = null, paint = key }) {
      const u = take('strike', shape(`strike/${key}/${hand}/${end ? 1 : 0}`, (p) => (STRIKES[key] ?? STRIKES.arcane)(p, hand, end)), paint, Object.values(life ?? STRIKE_TIME[key] ?? STRIKE_TIME.arcane), `OathStrike:${key}`), id = u.serial;
      u.holder.position.set(x, y, z); u.holder.rotation.y = yaw; u.holder.scale.setScalar(size);
      return { holder: u.holder, get live() { return u.live && u.serial === id; }, stop() { if (u.live && u.serial === id) free(u); } };
    },
    /** Where a creature's blow lands. `area` as eruption() takes it, in metres. */
    erupt(key, at, yaw, area) {
      const q = (v, s) => Math.round(v / s) * s, a = { kind: area.kind ?? 'circle', reach: Math.max(1, q(area.reach, .5)), half: q(Math.min(Math.PI, area.half ?? Math.PI), .2), width: Math.max(.5, q(area.width ?? 2, .5)), inner: q(area.inner ?? 0, .5), detail };
      if (a.half > 3) a.half = Math.PI;
      const u = take('erupt', shape(`erupt/${key}/${Object.values(a).join('/')}`, (p) => eruption(p, key, a)), key, ERUPT, `Eruption:${key}`), id = u.serial;
      u.holder.position.set(at.x, at.y ?? 0, at.z); u.holder.rotation.y = yaw ?? 0;
      return { holder: u.holder, get live() { return u.live && u.serial === id; }, stop() { if (u.live && u.serial === id) free(u); } };
    },
    /** Draw an Oath's own things before they are first wanted. */
    prepare(key) { if (!SHOTS[key]) return; shape('shot/' + key, (p) => SHOTS[key](p)); for (const s of [1, -1]) for (const e of [0, 1]) shape(`strike/${key}/${s}/${e}`, (p) => STRIKES[key](p, s, !!e)); },
    update(dt, camera) {
      const eye = camera ? _s.setFromMatrixPosition(camera.matrixWorld) : null;
      for (const u of units) {
        if (!u.live) continue;
        const q = u.uniforms; q.uAge.value += dt; q.uClock.value += dt; outline(u, eye);
        if (u.kind !== 'shot') { const l = q.uLife.value; if (q.uAge.value > l.x + l.y + l.z + .26) free(u); }
      }
    },
    clear() { for (const u of units) if (u.live) free(u); },
    get inUse() { let n = 0; for (const u of units) if (u.live) n++; return n; },
    dispose() { for (const u of units) { u.body.material.dispose(); u.line.material.dispose(); } for (const g of shapes.values()) g.dispose(); shapes.clear(); group.removeFromParent(); },
  };
}
