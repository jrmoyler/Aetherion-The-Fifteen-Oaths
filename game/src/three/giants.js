// Something very large, very far away. By night, and by day in deep mist, one of three bodies crosses the edge of sight:
// a leviathan where there is open water, a ray that swims above the high realms, a walker in the lowlands. It is a dark
// shape with a line of moonlight on it, banks of air keep part of it hidden at all times, and then it is gone.
//
// When and which way it goes comes from the server's clock, so everybody in a place turns round for the same thing. It
// touches nothing, and whoever runs at it finds it sunk into the air long before they are near.
//
// Each body is one closed mesh of lofted hulls, plates and limbs, drawn twice: first its depth alone, then its colour,
// so that it can fade as one thing and never shows its own far side.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import { heightAt } from '../../../shared/terrain.js';

const MIN = 60000, SLOT = 15 * MIN, LOOSE = 5 * MIN;
/** Seconds: the sound runs ahead of the body, which comes, crosses and goes. */
export const AHEAD = 6, CROSSING = 84, FADE = 14;
/** Never nearer than this; from GONE_AT on it has started to sink away. Metres. */
export const GONE_BY = 300, GONE_AT = 460;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const draw = (n, s) => { let h = Math.imul(n ^ 0x9e3779b9, 2654435761) ^ Math.imul(s + 1, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

const HIGH = new Set(['alpine', 'glacial', 'cliffs', 'highland', 'plateau', 'canyon', 'volcanic']);
/** What passes in a realm: the sea wins wherever there is some to swim in. */
export const giantOf = (biome, sea) => (sea ? 'leviathan' : HIGH.has(biome) ? 'ray' : 'walker');

/** The crossing of this stretch of time: 10 to 20 minutes lie between one and the next. Same for everybody. */
export function crossingAt(ms) {
  const slot = Math.floor(ms / SLOT), start = slot * SLOT + draw(slot, 0) * LOOSE;
  return { slot, start, since: (ms - start) / 1000, bearing: draw(slot, 1) * Math.PI * 2, side: draw(slot, 2) < .5 ? -1 : 1, far: 640 + draw(slot, 3) * 130 };
}
/** It needs the dark, or air that nobody sees through. */
export const giantShown = (night, mist) => Math.max(smooth(.45, .9, night), smooth(.5, .8, mist));

// ------------------------------------------------------------------ bodies. Metres, +Z ahead, y 0 at the waterline, the spine or the ground.
// `swing`: hinge height, phase, reach, and what the part does (0 nothing, 1 leg, 2 wing or fin).
function builder() {
  const at = [], swing = [];
  const tri = (a, b, c, s) => { at.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) swing.push(...s); };
  const quad = (a, b, c, d, s) => { tri(a, b, c, s); tri(a, c, d, s); };
  const still = [0, 0, 0, 0];
  return {
    /** A closed hull through rings { at, w, h, keel }: a ridge along the top, flat cheeks, never round like a pipe. */
    hull(rings, { sides = 12, s = still } = {}) {
      const ring = (r, k) => Array.from({ length: sides }, (_, i) => {
        const prev = rings[Math.max(0, k - 1)].at, next = rings[Math.min(rings.length - 1, k + 1)].at, d = new Vector3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
        const side = new Vector3(0, 1, 0).cross(d); if (side.lengthSq() < .05) side.set(1, 0, 0); side.normalize(); const up = d.clone().cross(side);
        const a = i / sides * Math.PI * 2, top = Math.max(0, Math.sin(a)), x = Math.cos(a) * (1 - .18 * top), y = Math.sin(a) * (1 + (r.keel ?? .25) * top ** 6), lump = 1 + .05 * Math.sin(k * 2.4 + i * 1.9);
        return [0, 1, 2].map((n) => r.at[n] + (side.getComponent(n) * x * r.w + up.getComponent(n) * y * r.h) * lump);
      });
      const all = rings.map(ring);
      for (let k = 0; k + 1 < all.length; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; quad(all[k][i], all[k][j], all[k + 1][j], all[k + 1][i], s); }
      for (const [k, turn] of [[0, 1], [all.length - 1, 0]]) for (let i = 1; i + 1 < sides; i++) (turn ? tri(all[k][0], all[k][i + 1], all[k][i], s) : tri(all[k][0], all[k][i], all[k][i + 1], s));
    },
    face: (v, s = still) => quad(v[0], v[1], v[2], v[3], s),
    /** A thick plate from a root line to a raked tip. `out` is its thickness at the root. */
    plate(front, back, tip, out, s = still) {
      const a = front.map((v, i) => v + out[i]), b = front.map((v, i) => v - out[i]), c = back.map((v, i) => v + out[i]), d = back.map((v, i) => v - out[i]);
      tri(a, c, tip, s); tri(d, b, tip, s); tri(b, a, tip, s); tri(c, d, tip, s); quad(a, b, d, c, s);
    },
    done() {
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('swing', new BufferAttribute(new Float32Array(swing), 4));
      g.computeVertexNormals(); g.boundingSphere = new Sphere(new Vector3(), 400); return g;
    },
  };
}
const arc = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

/** 210 m: a plated back with a sail of broken spines, and a tail that stands out of the water behind it. */
function leviathan() {
  const b = builder(), spine = (t) => [Math.sin(t * 5.2) * 9, 3 + 15 * Math.exp(-(((t - .38) / .2) ** 2)) - 16 * smooth(.56, .8, t) + 30 * smooth(.86, 1, t) + 7 * smooth(.2, 0, t), 105 - t * 210];
  const thick = (t) => 1.2 + 15 * Math.sin(Math.PI * clamp(t * .93 + .07)) ** 1.25 * (1 - .45 * t);
  b.hull(arc(38, (t) => ({ at: spine(t), w: thick(t), h: thick(t) * .84, keel: .3 })), { sides: 14 });
  // the jaw, longer below than above, and the brow over the eye
  b.hull([{ at: [0, 4, 92], w: 5.5, h: 2.4 }, { at: [0, 4, 106], w: 4.6, h: 2 }, { at: [0, 6.5, 119], w: 2.2, h: 1.2 }, { at: [0, 9, 126], w: .5, h: .5 }], { sides: 8 });
  for (const s of [-1, 1]) b.plate([s * 4, 13, 101], [s * 5, 14, 86], [s * 12, 27, 74], [1, .5, 0]);
  for (let i = 0; i < 15; i++) { // the sail: no two alike, some broken off
    const t = .13 + i * .041, p = spine(t), q = spine(t + .034), r = thick(t), tall = (i % 5 === 3 ? .42 : 1) * (9 + 17 * Math.sin(Math.PI * clamp((i + 1) / 16)));
    b.plate([p[0], p[1] + r * .9, p[2]], [q[0], q[1] + r * .9, q[2]], [p[0] + (i % 2 ? 1.5 : -1.5), p[1] + r + tall, q[2] - 5 - tall * .4], [1.1, 0, 0]);
  }
  for (const s of [-1, 1]) { // flank plates, and the long fore fins that beat
    for (let i = 0; i < 9; i++) { const t = .2 + i * .05, p = spine(t), r = thick(t); b.plate([p[0] + s * r * .82, p[1] + r * .45, p[2]], [p[0] + s * r * .82, p[1] + r * .3, p[2] - 9], [p[0] + s * (r + 4), p[1] + r * .62, p[2] - 12], [0, 1, 0]); }
    b.hull(arc(7, (t) => ({ at: [s * (11 + 46 * t), 1 + 7 * Math.sin(t * 2.4), 52 - 26 * t * t], w: 1.5 * (1 - t) + .3, h: 8.5 * (1 - t) ** .7 + .5, keel: 0 })), { sides: 8, s: [4, s * .4, .16, 2] });
  }
  const end = spine(1); for (const s of [-1, 1]) b.plate([end[0], end[1] - 3, end[2] + 9], [end[0], end[1] + 2, end[2] - 3], [end[0] + s * 30, end[1] + 17, end[2] - 19], [0, 1.1, .6]);
  return b.done();
}
/** 170 m across: wings of ribbed plate on a long keel, horns before, a whip of a tail behind. */
function ray() {
  const b = builder();
  b.hull(arc(22, (t) => ({ at: [0, 2 * Math.sin(t * 3), 46 - 112 * t], w: .8 + 13 * Math.sin(Math.PI * clamp(t * .8 + .09)) ** 1.5, h: .7 + 7.5 * Math.sin(Math.PI * clamp(t * .8 + .09)) ** 1.4, keel: .6 })), { sides: 12 });
  b.hull(arc(14, (t) => ({ at: [Math.sin(t * 4) * 4, -2 + 9 * t * t, -62 - 74 * t], w: 1.8 * (1 - t) + .25, h: 1.8 * (1 - t) + .25 })), { sides: 7 });
  for (const s of [-1, 1]) {
    // the wing in chords, thick at the front edge, scalloped behind, each scallop ending in a claw
    const chord = (t) => ({ x: s * (8 + 77 * t), lead: 30 - 10 * t - 34 * t ** 3, trail: -34 + 24 * t + (t > .97 ? 4 : 0), y: 8 * Math.sin(t * 2.5), thick: 3.6 * (1 - t) + .35 });
    const S = (x) => [0, Math.abs(x) / 85, .3, 2];
    for (let i = 0; i < 16; i++) {
      const a = chord(i / 16), c = chord((i + 1) / 16), cut = i % 2 ? 5 : 0, next = i % 2 ? 0 : 5;
      const p = [a.x, a.y + a.thick, a.lead - 7], q = [c.x, c.y + c.thick, c.lead - 7], m = [a.x, a.y - a.thick * .8, a.lead - 7], n = [c.x, c.y - c.thick * .8, c.lead - 7];
      const fa = [a.x, a.y, a.lead], fc = [c.x, c.y, c.lead], ta = [a.x, a.y - 1, a.trail + cut], tc = [c.x, c.y - 1, c.trail + next], flip = s > 0 ? (...v) => v : (...v) => v.reverse();
      const face = (...v) => b.face(flip(...v), S(a.x)); face(fa, fc, q, p); face(p, q, tc, ta); face(ta, tc, n, m); face(m, n, fc, fa);
      if (!(i % 2)) b.plate([a.x, a.y, a.trail + 5], [a.x + s * 3, a.y, a.trail + 5], [a.x + s * 1, a.y - 3, a.trail - 9], [0, .6, 0], S(a.x));
    }
    b.hull([{ at: [s * 6, 0, 36], w: 2.6, h: 1.8 }, { at: [s * 9, -1, 50], w: 1.9, h: 1.6 }, { at: [s * 7, -4, 61], w: 1, h: 1 }, { at: [s * 3, -6, 67], w: .3, h: .3 }], { sides: 7 });
  }
  for (let i = 0; i < 9; i++) { const z = 26 - i * 9; b.plate([0, 8, z], [0, 7, z - 7], [0, 13 + 5 * Math.sin(i * .9 + .5), z - 12], [.8, 0, 0]); }
  return b.done();
}
/** 120 m tall: six jointed legs, a hung body under a shell of plates, a long neck that looks at the ground. */
function walker() {
  const b = builder();
  b.hull(arc(18, (t) => ({ at: [0, 86 + 9 * Math.sin(Math.PI * t), 36 - 74 * t], w: 2 + 14 * Math.sin(Math.PI * clamp(t * .9 + .05)), h: 2 + 13 * Math.sin(Math.PI * clamp(t * .9 + .05)), keel: .2 })), { sides: 12 });
  b.hull(arc(11, (t) => ({ at: [Math.sin(t * 3) * 3, 88 + 20 * Math.sin(t * 2.5) - 26 * t * t, 30 + 42 * t], w: 5.5 - 3.4 * t, h: 6 - 3.6 * t, keel: .4 })), { sides: 9 });
  const tip = [Math.sin(3) * 3, 88 + 20 * Math.sin(2.5) - 26, 72];
  b.hull([{ at: [tip[0], tip[1] + 2, tip[2] - 3], w: 2.6, h: 3 }, { at: [tip[0], tip[1] - 1, tip[2] + 5], w: 4.2, h: 3.7 }, { at: [tip[0], tip[1] - 6, tip[2] + 13], w: 2.4, h: 2.2 }, { at: [tip[0], tip[1] - 10, tip[2] + 18], w: .6, h: .6 }], { sides: 9 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.plate([tip[0] + s * 2, tip[1] + 3, tip[2] + 3 - i * 2], [tip[0] + s * 2, tip[1] + 2, tip[2] - i * 2], [tip[0] + s * (10 + i * 4), tip[1] + 15 + i * 6, tip[2] - 8 - i * 4], [0, .6, .6]); // antler
  for (let i = 0; i < 8; i++) { const z = 30 - i * 8.6, y = 97 + 9 * Math.sin(Math.PI * (i + .5) / 8); for (const s of [-1, 0, 1]) b.plate([s * 8, y + (s ? -3 : 3), z], [s * 8.5, y + (s ? -5 : 2), z - 9], [s * 17, y + (s ? 3 : 13 + (i % 3) * 3), z - 13], s ? [0, 1, 0] : [1.6, 0, 0]); }
  for (let i = 0; i < 6; i++) { // hip out and up, knee high, shin to the ground, a splayed foot
    const s = i % 2 ? 1 : -1, row = i >> 1, z = 24 - row * 25, swing = [88, (i * 2.513) % 6.283, .17, 1], out = 34 + row * 3, knee = [s * out, 74 + (row === 1 ? 6 : 0), z + 4], foot = [s * (out + 5), 0, z - 2];
    b.hull([{ at: [s * 7, 90, z], w: 5, h: 5 }, { at: [s * 20, 87, z + 2], w: 3.8, h: 4.2 }, { at: knee, w: 2.9, h: 3.2 }], { sides: 8, s: swing });
    b.hull([{ at: [knee[0], knee[1] + 3, knee[2]], w: 2.4, h: 2.4 }, { at: [knee[0] + s * 1.5, 50, z + 3], w: 2.9, h: 2.7 }, { at: [knee[0] + s * 4, 22, z], w: 1.5, h: 1.5 }, { at: [foot[0], 3, foot[2]], w: 1.9, h: 1.9 }, { at: foot, w: 2.6, h: 2.6 }], { sides: 8, s: swing });
    b.plate([knee[0] - s, knee[1] + 2, z + 6], [knee[0] - s, knee[1] + 2, z], [knee[0] + s * 4, knee[1] + 15, z - 3], [1.3, 0, 0], swing);
    for (const a of [-.9, 0, .9]) b.plate([foot[0] - 1.4, 3, foot[2]], [foot[0] + 1.4, 3, foot[2]], [foot[0] + Math.sin(a) * 8, 0, foot[2] + Math.cos(a) * 9], [0, 1, 0], swing);
  }
  return b.done();
}
const MAKE = { leviathan, ray, walker };
/** What each does: metres a second, height of its own zero over sea or ground, how it moves, how large it is beside its plan, how much
 * of it the banks of air take, how bright its edge. */
const LIFE = { leviathan: { pace: 2.6, wave: [1.5, .045, .5], sink: 1, size: 1.55, air: .2, rim: .85 }, ray: { pace: 4.2, wave: [2.2, .035, .55], sink: 135, size: 2.1, air: .3, rim: 1 }, walker: { pace: 3.1, wave: [0, 0, .62], sink: -2, size: 1.3, air: .34, rim: .5 } };
export const giantBody = (kind) => MAKE[kind]();

const VERTEX = /* glsl */`
  attribute vec4 swing; uniform float uTime, uCalm, uTail; uniform vec3 uWave; varying vec3 vNormalW, vAt; varying float vLow;
  void main() {
    vec3 p = position, n = normal; float beat = uTime * uWave.z;
    if (swing.w > 1.5) { float a = swing.z * sin(beat * 1.3 - abs(swing.y) * 1.5) * uCalm * smoothstep(4., 80., abs(p.x)) * sign(p.x), c = cos(a), s = sin(a); p.xy = mat2(c, s, -s, c) * (p.xy - vec2(0., swing.x)) + vec2(0., swing.x); n.xy = mat2(c, s, -s, c) * n.xy; }
    else if (swing.w > .5) { // the leg swings from its hip; on its way forward the foot is lifted
      float a = swing.z * sin(beat * 2. + swing.y), lift = max(0., cos(beat * 2. + swing.y)), down = 1. - smoothstep(0., swing.x, p.y), c = cos(a), s = sin(a);
      p.yz = mat2(c, -s, s, c) * (p.yz - vec2(swing.x, 0.)) + vec2(swing.x, 0.); p.y += lift * down * 9.; n.yz = mat2(c, -s, s, c) * n.yz;
    }
    float back = smoothstep(-20., -125., p.z); p.y += uTail * 62. * back * back; p.z += uTail * 30. * back * back; // the tail stands up out of the sea
    p.y += uWave.x * uCalm * sin(p.z * uWave.y + beat * 1.6); p.x += uWave.x * 2. * uCalm * sin(p.z * uWave.y * .8 + beat);
    vec4 w = modelMatrix * vec4(p, 1.); vAt = w.xyz; vLow = p.y; vNormalW = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAGMENT = /* glsl */`
  uniform float uTime, uShow, uFloor, uFade, uBank; uniform vec3 uBody, uAir, uRim, uLight; varying vec3 vNormalW, vAt; varying float vLow;
  float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + 1.), f.x), f.y), f.z); }
  void main() {
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1. : -1.), way = normalize(cameraPosition - vAt);
    // Long flat banks of air pass in front of it: some part is always missing.
    vec3 q = vec3(vAt.x * .011 + uTime * .03, vAt.y * .034, vAt.z * .011); float bank = noise(q) * .65 + noise(q * 2.3 + 7.) * .35;
    float seen = smoothstep(uBank, uBank + .2, bank) * smoothstep(uFloor, uFloor + uFade, vLow) * uShow; if (seen < .01) discard;
    float edge = 1. - max(dot(n, way), 0.), rim = smoothstep(.42, .92, edge) * smoothstep(-.5, .5, dot(n, uLight)), flat_ = max(dot(n, uLight), 0.);
    gl_FragColor = vec4(mix(uBody, uAir, .22) + uRim * (rim * .95 + flat_ * .12), seen);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** A stretch of water wide enough for it on the line it would take, or null. */
function waterFor(x, z, want, far, side) {
  for (let i = 0; i < 12; i++) {
    const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 6, cx = x + Math.sin(a) * far, cz = z + Math.cos(a) * far; let wet = true;
    for (let k = -3; k <= 3 && wet; k++) wet = heightAt(cx + Math.cos(a) * side * k * 62, cz - Math.sin(a) * side * k * 62) < -3;
    if (wet) return a;
  }
  return null;
}

export function createGiants(ctx) {
  const group = new Group(); group.name = 'Something very large'; group.visible = false; ctx.scene.add(group);
  const uniforms = { uTime: { value: 0 }, uCalm: { value: 1 }, uWave: { value: new Vector3() }, uShow: { value: 0 }, uFloor: { value: 0 }, uFade: { value: 26 }, uBank: { value: .34 }, uTail: { value: 0 }, uBody: { value: new Color() }, uAir: { value: new Color() }, uRim: { value: new Color() }, uLight: { value: new Vector3(0, 1, 0) } };
  const solid = new ShaderMaterial({ name: 'giant depth', uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, colorWrite: false, forceSinglePass: true });
  const shade = new ShaderMaterial({ name: 'giant', uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true });
  // Built behind the loading screen: a body takes some 20 ms the first time, and that is a frame lost in play.
  const bodies = Object.fromEntries(Object.keys(MAKE).map((kind) => [kind, MAKE[kind]()])), ahead = new Vector3(), from = new Vector3(), pale = new Color('#a9c2f2'), deep = new Color('#05080f');
  const first = new Mesh(bodies.walker, solid), second = new Mesh(bodies.walker, shade); first.renderOrder = 4; second.renderOrder = 4.1; solid.transparent = true; // after the sky and the land, before spells
  for (const m of [first, second]) { m.frustumCulled = false; group.add(m); }
  let now = null, done = -1;
  /** Fixes place and kind for this crossing. Whoever stands in the same 400 m shares the spot. */
  function begin(c, biome, x, z) {
    const ax = Math.round(x / 400) * 400, az = Math.round(z / 400) * 400, water = c.kind ? null : waterFor(ax, az, c.bearing, c.far, c.side), kind = c.kind ?? giantOf(biome, water !== null), a = water ?? c.bearing, life = LIFE[kind];
    from.set(ax + Math.sin(a) * c.far, 0, az + Math.cos(a) * c.far); ahead.set(Math.cos(a) * c.side, 0, -Math.sin(a) * c.side);
    first.geometry = second.geometry = bodies[kind]; group.scale.setScalar(life.size);
    uniforms.uWave.value.set(...life.wave); uniforms.uFloor.value = kind === 'walker' ? 6 : kind === 'ray' ? -40 : -4; uniforms.uFade.value = kind === 'leviathan' ? 5 : 26; uniforms.uBank.value = life.air;
    now = { ...c, kind, life, land: kind === 'leviathan' ? 0 : Math.max(0, heightAt(from.x, from.z)) };
    // What swims in the sky goes over the highest thing in its way, or a ridge would hide it from the valley.
    if (kind === 'ray') for (let i = 0; i <= 12; i++) now.land = Math.max(now.land, heightAt(ax + (from.x - ax) * i / 12, az + (from.z - az) * i / 12));
    group.visible = true; ctx.render?.warm?.(group);
    return now;
  }
  function pose(t, show, eye) {
    const go = (t - CROSSING / 2) * now.life.pace, x = from.x + ahead.x * go, z = from.z + ahead.z * go;
    // Uneven ground under it is taken slowly, as by something that hardly notices.
    if (now.kind === 'walker') now.land += (Math.max(0, heightAt(x, z)) - now.land) * .004;
    // The one in the sea comes up slowly, shows its back, and its tail last.
    const up = now.kind === 'leviathan' ? smooth(4, CROSSING * .45, t) * (1 - smooth(CROSSING * .72, CROSSING, t)) : 0; uniforms.uTail.value = up * smooth(CROSSING * .3, CROSSING * .55, t);
    group.position.set(x, now.land + now.life.sink - (now.kind === 'leviathan' ? 30 * (1 - up) : 0), z); group.rotation.y = Math.atan2(ahead.x, ahead.z);
    // A ray leans into its turn, so that the span of it is seen and not only its edge.
    group.rotation.z = now.kind === 'ray' ? now.side * (.5 + .12 * Math.sin(t * .11)) : 0;
    uniforms.uShow.value = show * smooth(0, FADE, t) * (1 - smooth(CROSSING - FADE, CROSSING, t)) * smooth(GONE_BY, GONE_AT, Math.hypot(eye.x - x, eye.z - z));
    group.visible = uniforms.uShow.value > .01;
  }
  return {
    group, get now() { return now; },
    /** `night`, `mist` 0..1; `light` toward sun or moon. `force` { kind?, t } sets one up for a picture. */
    update(dt, { night, mist, light, biome }, force = null) {
      const eye = ctx.camera.position, body = ctx.actors?.player?.position ?? eye, c = crossingAt(force ? 0 : ctx.net?.serverTime?.() ?? Date.now());
      if (force) { c.since = 0; Object.assign(c, force); }
      const t = c.since - AHEAD, show = giantShown(night, mist);
      if (!now && c.since >= 0 && c.slot !== done && t < CROSSING * .6 && (show > .3 || force)) {
        begin(c, biome, body.x, body.z);
        if (!force) ctx.bus?.emit('giant:near', { x: from.x, z: from.z, strength: show, kind: now.kind, ahead: Math.max(0, -t) });
      }
      if (!now) { group.visible = false; return; }
      if (!force && (c.slot !== now.slot || t > CROSSING)) { done = now.slot; now = null; group.visible = false; return; }
      uniforms.uTime.value += dt; uniforms.uCalm.value = ctx.actors?.orbit?.reducedMotion ? .3 : 1;
      pose(force ? force.t ?? CROSSING / 2 : t, force ? 1 : show, eye);
      const fog = ctx.scene.fog?.color; if (fog) { uniforms.uAir.value.copy(fog); uniforms.uBody.value.copy(fog).multiplyScalar(.3).lerp(deep, .35); }
      uniforms.uRim.value.copy(pale).multiplyScalar(now.life.rim * (1 - .4 * (1 - night))); uniforms.uLight.value.copy(light).normalize();
    },
    dispose() { group.removeFromParent(); for (const g of Object.values(bodies)) g.dispose(); solid.dispose(); shade.dispose(); },
  };
}
