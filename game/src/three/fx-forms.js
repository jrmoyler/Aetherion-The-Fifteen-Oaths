// The shapes that tell one element from another at a glance: tongues of flame, ice spikes, lightning forks, a
// splash crown, tumbling rock, wind crescents, shoots, bubbles, light shafts, a gravity lens, smoke, blood drops,
// leaves of script, dials, field cells. None has a drawn outline: each is shaded as the stuff it stands for. Each is one quad drawn by one shader, and every live form in the game is one
// instanced draw. A form is written once, when it is born (position, velocity, axis, colours), and then moves on
// the GPU, so the CPU cost of a fight is the hits, not the frames. Premultiplied blending lets the same draw hold
// solid silhouettes (rock, ink, paper) and pure light (rays), which is what keeps them readable in daylight.
import {
  DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  BufferAttribute, Mesh, NormalBlending, ShaderMaterial, Vector3,
} from 'three';

export const FORM = Object.freeze({ flame: 0, crystal: 1, bolt: 2, splash: 3, rock: 4, gust: 5, sprout: 6, bubble: 7, ray: 8, lens: 9, ink: 10, thread: 11, card: 12, dial: 13, hex: 14, star: 15, plus: 16, ghost: 17 });
/** How a form faces: turned to the camera, standing along its axis from its base, or flat on the ground. */
/** 1 over snow or dry sand by day, 0 elsewhere; shared by everything that turns deep in colour there. fx-layer.js sets it. */
export const PALE = { value: 0 };
/** How pale the ground under a fight is, 0..1. `c` is its colour (linear), `state` the surface sample: ice and frost answer with the rock's colour below them. */
export function paleOf(c, state, sun = 2, hemi = 1) {
  const bare = c ? .21 * c.r + .72 * c.g + .07 * c.b : .1, white = Math.min(1, Math.max(state?.snow ?? 0, state?.ice ?? 0) / .45), ground = bare + Math.max(0, .74 - bare) * white;
  return Math.min(1, Math.max(0, (ground * Math.min(1.3, sun * .55 + hemi * .5) - .22) / .3));
}
/** Added to a form's kind: a body wears it, so the fight's rule does not clear it off that body. */
export const WORN = 100;
export const FACE = Object.freeze({ camera: 0, axis: 1, ground: 2 });
export const FORM_CAP = Object.freeze({ low: 72, medium: 176, high: 320 });
const STRIDE = 28;

const VERTEX = /* glsl */`
  attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE; attribute vec4 iF; attribute vec4 iG;
  uniform float uTime, uMotion;
  varying vec2 vP; varying vec3 vMid; varying vec3 vCore;
  varying vec4 vS; // kind, seed, life 0..1, seconds
  varying float vLens;
  void main() {
    float age = uTime - iA.w, life = max(iB.w, 1e-3), t = age / life;
    vP = position.xy; vMid = iE.rgb; vCore = iF.rgb; vS = vec4(iD.z, iD.w, t, age); vLens = 0.0;
    if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float drag = max(iF.w, 1e-3), go = (1.0 - exp(-drag * age)) / drag;
    vec3 at = iA.xyz + iB.xyz * go * uMotion; at.y -= 0.5 * iE.w * age * age * uMotion;
    // Arrives in two or three frames with a slight overshoot, then keeps growing by iG.y over its life.
    float k = clamp(age / iG.z, 0.0, 1.0), pop = k < 1.0 ? k * (1.65 - 0.65 * k) * 1.04 : 1.0;
    vec2 size = iD.xy * pop * (1.0 + iG.y * (1.0 - (1.0 - t) * (1.0 - t)));
    float roll = iG.x * age * uMotion + (iC.w < 0.5 || iC.w > 1.5 ? iC.x : 0.0), cs = cos(roll), sn = sin(roll);
    vec2 q = position.xy * size; q = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
    vec4 mv;
    if (iC.w < 0.5) { mv = modelViewMatrix * vec4(at, 1.0); mv.xy += q; }
    else if (iC.w < 1.5) {
      vec3 up = normalize((modelViewMatrix * vec4(iC.xyz, 0.0)).xyz); mv = modelViewMatrix * vec4(at, 1.0);
      vec3 side = cross(up, normalize(mv.xyz)); float l = length(side); side = l > 0.05 ? side / l : vec3(1.0, 0.0, 0.0);
      mv.xyz += side * position.x * size.x + up * (position.y * 0.5 + 0.5) * size.y;
    } else mv = modelViewMatrix * vec4(at + vec3(q.x, 0.0, q.y), 1.0);
    vLens = smoothstep(0.6, 2.4, -mv.z);
    // A hit happens on the skin that faces the player, not inside the body: slide it toward the eye.
    if (iG.w > 0.0) mv.xyz *= 1.0 - min(0.4, iG.w / max(length(mv.xyz), 0.1));
    gl_Position = projectionMatrix * mv;
  }`;
const FRAGMENT = /* glsl */`
  uniform float uFlash, uMotion, uPale; float fightKeep = 0.; // fight-clarity.js reads it
  varying vec2 vP; varying vec3 vMid; varying vec3 vCore; varying vec4 vS; varying float vLens;
  float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  float l1(float x) { float i = floor(x); return mix(h1(i), h1(i + 1.0), fract(x)); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float k = i.x + i.y * 57.0;
    return mix(mix(h1(k), h1(k + 1.0), f.x), mix(h1(k + 57.0), h1(k + 58.0), f.x), f.y); }
  float aa(float d) { float w = max(fwidth(d), 1e-4); return clamp(d / w + 0.5, 0.0, 1.0); } // one-pixel edge at any distance
  float soft(float d, float w) { return 1.0 - smoothstep(w * 0.6, w, abs(d)); } // for lines that jump, where a derivative would speckle
  float line(float d, float w) { return aa(w * 0.8 - abs(d)); }
  float hexd(vec2 p) { p = abs(p); return max(p.x * 0.866 + p.y * 0.5, p.y); }
  // Tapered brush stroke for the fleeting silhouette of a dodge.
  float stroke(vec2 p, vec2 from, vec2 to, float start, float endWidth) {
    vec2 d = to - from;
    float u = clamp(dot(p - from, d) / dot(d,d), 0., 1.);
    return mix(start, endWidth, u) - length(p - from - d * u);
  }
  void main() {
    fightKeep = vS.x > 99.5 ? mix(.6, .95, uPale) : .35 * uPale; int k = int(mod(vS.x + .5, 100.)); vec2 p = vP; float s = vS.y * 61.0, t = vS.z, T = vS.w * uMotion;
    float y = p.y * 0.5 + 0.5, r = length(p), out_ = 1.0 - smoothstep(0.62, 1.0, t);
    vec3 c = vMid, ink = vMid * 0.16; float a = 0.0, e = 0.0; // colour, cover, added light
    if (k == 0) {            // fire: gusts climb the tongue, bend it and tear scraps from its tip; no edge is ever drawn
      float up = T * 2.4, n = n2(vec2(p.x * 1.5 + s, y * 1.5 - up)), m = n2(vec2(p.x * 3.6 - s, y * 3.2 - up * 1.8)), f = n2(vec2(p.x * 8.0 + s, y * 6.5 - up * 2.9));
      float x = p.x + (n - 0.5) * 1.35 * y + (m - 0.5) * 0.5 * y, w = 0.64 * pow(1.0 - y, 0.75) * smoothstep(-0.1, 0.22, y) + 0.04;
      float heat = 1.0 - abs(x) / w - (m * 0.75 + f * 0.5 - 0.3) * (0.32 + 1.6 * y) - t * t * (0.7 + 0.9 * y);
      a = smoothstep(0.0, 0.55, heat) * smoothstep(1.0, 0.78, y) * smoothstep(1.0, 0.7, abs(p.x)) * smoothstep(0.0, 0.08, y);
      float h = clamp(heat * (1.35 - y * 0.7), 0.0, 1.0); c = mix(vMid * vec3(0.55, 0.16, 0.1), vMid, smoothstep(0.04, 0.42, h)); c = mix(c, vCore, smoothstep(0.45, 0.95, h));
      e = 0.32 * a * h; a *= 0.92 - 0.3 * h; out_ = 1.0;
    } else if (k == 1) {     // ice: a broken-off spike with cut faces, cloudy flaws inside it and light caught along its edges
      float chip = (l1(y * 6.0 + s) - 0.5) * 0.12, w = 0.5 * min(1.0, (1.0 - y) * 1.9) * min(1.0, 0.6 + y * 1.4) + chip * (1.0 - y), r1 = p.x - 0.13 + y * 0.12, r2 = p.x + 0.2 - y * 0.1;
      float d = w - abs(p.x), flaw = n2(vec2(p.x * 3.2 + y * 6.0 + s, y * 7.0 - p.x * 2.0)) * 0.7 + n2(vec2(p.x * 8.0 - y * 15.0, y * 9.0 + s)) * 0.3;
      float face = r1 > 0.0 ? 0.2 : r2 > 0.0 ? 0.86 : 0.46; c = mix(vMid * 0.26, mix(vMid, vec3(1.0), 0.5), face * (0.8 + 0.3 * flaw) * (0.72 + 0.4 * y));
      float edge = exp(-max(d, 0.0) * 17.0) + exp(-abs(r1) * 34.0) * 0.6 + exp(-abs(r2) * 34.0) * 0.4; c += mix(vMid, vec3(1.0), 0.6) * edge * 0.3; c += vec3(0.3) * smoothstep(0.7, 0.8, flaw) * smoothstep(0.9, 0.8, flaw);
      a = smoothstep(0.0, 0.045, d) * (0.62 + 0.36 * min(1.0, edge + flaw * 0.5)) * smoothstep(0.0, 0.1, y); out_ = smoothstep(0.0, 0.2, 1.0 - t * 1.25 + 0.25 * flaw);
    } else if (k == 2) {     // lightning: a jagged fork that re-strikes, then an afterimage with pieces missing
      float beat = floor(vS.w * 22.0 * uMotion), q = s + (t < 0.55 ? beat * 7.0 : 31.0), taper = min(1.0, (1.0 - y) * 5.0) * min(1.0, 0.35 + y * 4.0);
      float x1 = (l1(y * 7.0 + q) - 0.5) * 1.1 * taper, x2 = x1 + (y - 0.42) * (h1(q) > 0.5 ? 1.5 : -1.5) + (l1(y * 11.0 + q * 2.0) - 0.5) * 0.3;
      float w = 0.15 * (1.0 - y * 0.5), m = soft(p.x - x1, w), b = step(0.42, y) * step(y, 0.82) * soft(p.x - x2, w * 0.62), halo = exp(-abs(p.x - x1) * 7.0) * 0.4;
      float gap = t < 0.55 ? 1.0 : step(0.45, h1(floor(y * 13.0) + s)); m = max(m, b) * gap;
      float hot = soft(p.x - x1, w * 0.5); c = mix(vMid, vCore, max(hot, b * 0.6)); if (t >= 0.55) c = vMid * 0.7; a = m; e = halo * gap * (1.0 - t); if (m < 0.01) c = vMid;
    } else if (k == 3) {     // water: a thrown sheet, thin enough to see through, torn into holes and beads at its lip
      float rise = sin(3.14159 * pow(t, 0.62)), lip = (0.42 + 0.46 * n1(p.x * 2.1 + s) + 0.1 * n1(p.x * 6.5 + s * 2.0)) * rise * (1.0 - p.x * p.x * 0.8), d = lip - y;
      float sway = 0.35 * n1(y * 3.0 + s), run = n2(vec2((p.x + sway) * 3.6 + s, y * 2.4 - T * 1.8)), fine = n2(vec2((p.x - sway) * 8.5 - s, y * 7.5 - T * 2.6)), film = run * 0.62 + fine * 0.38;
      a = smoothstep(0.0, 0.1, d + (fine - 0.5) * 0.12) * smoothstep(1.0, 0.72, abs(p.x)); float foam = 1.0 - smoothstep(0.02, 0.2, d + (film - 0.5) * 0.2);
      a *= smoothstep(-0.12, 0.12, film - 0.52 * smoothstep(0.28, 0.0, d) - 0.3 * t); c = mix(vMid * 0.2, mix(vMid, vec3(dot(vMid, vec3(0.3, 0.55, 0.15))), 0.35) * 0.8, film); c = mix(c, vCore * 0.95, max(foam * 0.8, smoothstep(0.66, 0.84, film) * 0.7)); a *= mix(0.42, 0.88, max(foam, smoothstep(0.55, 0.85, film))); out_ = 1.0;
      for (int i = 0; i < 6; i++) { float fi = float(i), bx = (h1(s + fi) - 0.5) * 1.7, by = (0.45 + 0.6 * h1(s + fi * 3.1)) * rise + 0.05, br = 0.022 + 0.035 * h1(s + fi * 7.3); float bead = 1.0 - smoothstep(0.55, 1.0, length(vec2(p.x - bx * (0.55 + 0.45 * t), (y - by) * 1.7)) / br); if (bead > a) { a = bead * 0.9; c = mix(vMid * 0.5, vCore, 0.75); } }
    } else if (k == 4) {     // rock: a broken lump, lit from above, grained and pitted, with a dusty lower side
      float bump = n2(p * 2.1 + s) * 0.6 + n2(p * 5.2 - s) * 0.28 + n2(p * 12.0 + s) * 0.12, d = 0.5 + 0.42 * bump - r;
      a = smoothstep(0.0, 0.035, d); float sx = n2((p + vec2(0.07, 0.0)) * 2.1 + s) * 0.6 + n2((p + vec2(0.07, 0.0)) * 5.2 - s) * 0.4, sy = n2((p + vec2(0.0, 0.07)) * 2.1 + s) * 0.6 + n2((p + vec2(0.0, 0.07)) * 5.2 - s) * 0.4, sz = n2(p * 2.1 + s) * 0.6 + n2(p * 5.2 - s) * 0.4;
      vec3 nn = normalize(vec3(p * 1.1 + vec2(sz - sx, sz - sy) * 5.0, 0.75)); float lit = 0.2 + 0.95 * max(0.0, dot(nn, normalize(vec3(0.45, 0.8, 0.5))));
      c = vMid * lit * (0.55 + 0.75 * bump) * (0.8 + 0.4 * n2(p * 19.0 + s)); out_ = 1.0 - smoothstep(0.78, 1.0, t);
    } else if (k == 5) {     // wind: strands of dust and light drawn round by a gust that opens and thins
      float th = atan(p.y, p.x) + r * 2.2 - T * 8.0 + s, grow = 0.4 + 0.45 * t; vec2 o = vec2(cos(th), sin(th));
      float gust = smoothstep(0.42, 0.78, n2(o * 1.3 + s)), strand = n2(vec2(r * 17.0 + s + n2(o * 2.0) * 1.6, 2.0)) * 0.6 + n2(vec2(r * 41.0 - s + n2(o * 1.5 + 4.0) * 2.0, 9.0)) * 0.4;
      float band = exp(-pow((r - grow) * mix(5.0, 3.6, t), 2.0)) * smoothstep(1.0, 0.8, r); a = gust * band * smoothstep(0.46, 0.86, strand) * 0.5 + gust * band * 0.05; c = mix(vMid * 0.8, vCore, strand); e = 0.12 * a;
    } else if (k == 6) {     // growth: a shoot that climbs and unfolds paired leaves
      float grow = 1.0 - pow(1.0 - min(1.0, t * 3.2), 2.0), bend = sin(y * 2.4 + s) * 0.22 * y; float stem = line(p.x - bend, 0.075 * (1.3 - y)) * step(y, grow); a = stem; c = vMid * 0.42;
      for (int i = 0; i < 5; i++) { float fi = float(i), yy = 0.2 + fi * 0.17, open = clamp((grow - yy) * 6.0, 0.0, 1.0), side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0; vec2 o = vec2((p.x - sin(yy * 2.4 + s) * 0.22 * yy) * side, (y - yy) * 1.7);
        vec2 lp = vec2(o.x * 0.86 + o.y * 0.5, -o.x * 0.5 + o.y * 0.86) / max(0.05, open * (1.05 - fi * 0.12)); float leaf = step(abs(lp.y), 0.2 * sin(3.14159 * clamp(lp.x / 0.72, 0.0, 1.0))) * step(0.0, lp.x) * step(lp.x, 0.72) * step(0.05, open); if (leaf > 0.0) { a = 1.0; c = lp.y > 0.0 ? mix(vMid, vCore, 0.35) : vMid * 0.55; } }
      { float grain = n2(vec2(p.x * 11.0 + s, y * 9.0)), veins = smoothstep(0.4, 0.5, abs(fract((p.x * 0.6 + y) * 13.0) - 0.5) + 0.12 * grain); c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.85, 1.0, 0.6), 0.45); c *= (0.3 + 0.32 * y + 0.42 * grain) * (1.0 - 0.2 * veins); }
    } else if (k == 7) {     // bubble: a film that thickens to its rim, a window of sky in it, slime running down; it bursts into droplets
      float pop = smoothstep(0.76, 0.84, t), rad = 0.7 + 0.04 * sin(T * 6.0 + s) * (1.0 - pop) + pop * 0.24, film = pow(clamp(r / rad, 0.0, 1.0), 4.0), slime = n2(vec2(p.x * 3.0 + s, p.y * 2.0 + T * 0.8));
      float inside = smoothstep(rad, rad - 0.05, r), window_ = smoothstep(0.24, 0.1, length((p - vec2(-0.25, 0.3)) * vec2(1.0, 1.5))) * n1(p.x * 9.0 + 4.0); a = inside * (0.12 + 0.55 * film + 0.18 * slime * step(p.y, 0.2)) * (1.0 - pop);
      c = mix(vMid * 0.35, vMid, film + 0.3 * slime); c = mix(c, vCore, window_ * 0.9 + 0.25 * film * smoothstep(0.0, 0.8, p.y)); a = max(a, window_ * 0.75 * (1.0 - pop) * inside);
      float ang = atan(p.y, p.x) / 6.2832 * 11.0, cell = floor(ang + s), bead = smoothstep(0.09, 0.03, length(vec2((fract(ang + s) - 0.5) * 0.5 * r, r - rad + 0.16 * h1(cell)))) * pop * step(0.35, h1(cell + 3.0)); if (bead > a) { a = bead; c = vMid * 0.9; } out_ = 1.0 - smoothstep(0.9, 1.0, t);
    } else if (k == 8) {     // light: a straight shaft, hard edged at its root and gone by its tip
      float w = 0.16 + 0.6 * y, d = w - abs(p.x), f = pow(1.0 - y, 1.1); a = smoothstep(0.0, 0.14, d) * f * 0.55; float hot = smoothstep(w * 0.5, w, d) * f; c = mix(vMid, vCore, hot); e = hot * 0.7 + a * 0.3; out_ = (1.0 - t) * (1.0 - t);
    } else if (k == 9) {     // gravity: a point nothing leaves, light bent round it, brighter on the side that turns toward you
      float fall = 1.0 - smoothstep(0.72, 1.0, t), R = 0.24 * fall + 0.02, ang = atan(p.y, p.x), wind_ = ang - log(r + 0.06) * 2.4 - T * 6.0 + s; vec2 o = vec2(cos(wind_), sin(wind_));
      float gas = n2(o * 1.6 + s) * 0.6 + n2(o * 3.7 + r * 5.0) * 0.4, disc = exp(-max(r - R, 0.0) * 4.6) * smoothstep(1.0, 0.6, r), beam = 0.6 + 0.55 * cos(ang - 0.7 + s);
      float ring = exp(-abs(r - R - 0.025) * 46.0) * beam, arms = smoothstep(0.42, 0.85, gas) * disc * (0.5 + 0.5 * beam), hole = 1.0 - smoothstep(R - 0.03, R + 0.01, r);
      a = max(hole, clamp(ring + arms * 0.85 + disc * 0.16, 0.0, 1.0)); c = mix(vMid, vCore, clamp(ring + arms * arms * 0.5, 0.0, 1.0)); c = mix(c, vec3(0.004, 0.0, 0.012), hole); e = (ring * 0.4 + arms * 0.25) * (1.0 - hole); out_ = 1.0 - smoothstep(0.88, 1.0, t);
    } else if (k == 10) {    // shadow: smoke that folds in on itself, darkest at the heart, lit faintly where it thins
      float ang = atan(p.y, p.x); vec2 q = p + 0.22 * vec2(n2(p * 2.0 + s + T * 0.5), n2(p * 2.0 - s - T * 0.4)) - 0.11; q = mat2(cos(r * 1.6 - T * 0.5), -sin(r * 1.6 - T * 0.5), sin(r * 1.6 - T * 0.5), cos(r * 1.6 - T * 0.5)) * q;
      float puff = n2(q * 2.3 + s) * 0.55 + n2(q * 5.1 - s) * 0.3 + n2(q * 11.0 + s) * 0.15, dens = clamp((puff * 1.5 + 0.35 - r * (1.35 - 0.3 * t) - t * 0.75) * 2.2, 0.0, 1.0);
      a = dens * 0.94 * smoothstep(1.0, 0.8, r); float thin = dens * (1.0 - dens) * 4.0; c = mix(vMid * 0.03, vMid * 0.55, thin * (0.4 + puff * 0.6)); e = thin * 0.14 * (1.0 - t); out_ = 1.0;
    } else if (k == 11) {    // blood: thrown drops, long while they are fast and round as they slow, wet along one side
      for (int i = 0; i < 8; i++) { float fi = float(i), v = 0.45 + 0.55 * h1(s + fi * 3.7), go = (1.0 - exp(-4.0 * t)) * v, an = (h1(s + fi) - 0.5) * 1.5, fast = exp(-5.0 * t); vec2 at = vec2(sin(an) * go * 1.05, cos(an) * go * 0.98 - 0.42 * t * t);
        vec2 dir = normalize(vec2(sin(an), cos(an) * 0.98 - 1.1 * t)), o = vec2(p.x - at.x, (y - at.y) * 1.6); float al = dot(o, dir), ac = dot(o, vec2(dir.y, -dir.x)), rr = (0.03 + 0.055 * h1(s + fi * 5.9)) * (1.0 - 0.4 * t), ln = rr * (1.4 + 5.0 * fast);
        float taper = clamp(0.75 + al / ln * 0.45, 0.25, 1.1), q = 1.0 - length(vec2(ac / (rr * taper), al / ln)), m = smoothstep(0.0, 0.3, q); if (m > a) { a = m; c = mix(vMid * 0.28, vMid * 0.72, clamp(q + ac / rr * 0.4, 0.0, 1.0)) + vMid * 0.55 * smoothstep(0.6, 0.95, q + ac / rr * 0.35); } } out_ = 1.0 - smoothstep(0.75, 1.0, t);
    } else if (k == 12) {    // arcane: a leaf of written light turning in the air, burning away from one corner
      float turn = cos(T * 9.0 + s), w = max(0.07, abs(turn)) * 0.6; vec2 q = vec2(p.x / w, p.y / 0.86); float d = min(1.0 - abs(q.x), 1.0 - abs(q.y)), fibre = n2(q * vec2(5.0, 9.0) + s);
      float burn = n2(q * 2.4 + s) * 0.7 + 0.3 * (q.x + q.y) * 0.5 + 0.55 - t * 1.35, leaf = smoothstep(0.0, 0.06, d) * smoothstep(0.0, 0.05, burn), lip = exp(-abs(burn) * 16.0) * smoothstep(0.0, 0.06, d);
      float row = fract(q.y * 3.2 + 0.5), script = smoothstep(0.32, 0.2, abs(row - 0.5)) * smoothstep(0.42, 0.6, n1(q.x * 7.0 + floor(q.y * 3.2 + 0.5) * 17.0 + s)) * smoothstep(0.86, 0.7, abs(q.x)); float hem = exp(-max(d, 0.0) * 13.0);
      a = leaf * (0.2 + 0.24 * fibre + 0.5 * script + 0.36 * hem); c = mix(vMid * (turn > 0.0 ? 0.62 : 0.32), vCore, clamp(script * 0.8 + hem * 0.45, 0.0, 1.0)); a = max(a, lip); c = mix(c, vCore, lip); e = (script * 0.22 + hem * 0.15) * leaf + lip * 0.5; out_ = 1.0;
    } else if (k == 13) {    // time: a dial of thin light wound backwards, its marks unravelling into sparks as the hand passes them
      float ang = atan(p.x, p.y) / 6.2832 + 0.5, tk = abs(fract(ang * 60.0 + 0.5) - 0.5) / 60.0 * 6.2832 * r, tb = abs(fract(ang * 12.0 + 0.5) - 0.5) / 12.0 * 6.2832 * r, wear = 0.55 + 0.45 * n2(p * 7.0 + s);
      float rim = exp(-abs(r - 0.88) * 70.0) + 0.5 * exp(-abs(r - 0.62) * 90.0), marks = exp(-tk * 130.0) * step(0.8, r) * step(r, 0.87) * 0.7 + exp(-tb * 90.0) * smoothstep(0.66, 0.68, r) * step(r, 0.87);
      float back = -t * 7.5 + s; vec2 d1 = vec2(sin(back), cos(back)), d2 = vec2(sin(back * 0.25), cos(back * 0.25)); float h1_ = exp(-abs(dot(p, vec2(d1.y, -d1.x))) * 75.0) * step(0.0, dot(p, d1)) * smoothstep(0.62, 0.5, r), h2_ = exp(-abs(dot(p, vec2(d2.y, -d2.x))) * 55.0) * step(0.0, dot(p, d2)) * smoothstep(0.42, 0.32, r);
      float sweep = fract((atan(p.x, p.y) - back) / 6.2832), trail = exp(-sweep * 6.0) * smoothstep(0.9, 0.55, r) * smoothstep(0.02, 0.3, r) * 0.32, halo = (exp(-abs(r - 0.88) * 11.0) + exp(-r * 5.0)) * 0.16;
      float gone = smoothstep(0.0, 0.25, n2(vec2(ang * 23.0 + s, r * 6.0)) + 0.75 - t * 1.4), light = (rim + marks + h1_ + h2_) * wear * gone; a = clamp(light + trail + halo, 0.0, 1.0) * smoothstep(1.0, 0.94, r); c = mix(vMid * 0.8, vCore, clamp(light, 0.0, 1.0) * 0.8); e = (light * 0.35 + halo) * 0.8; out_ = 1.0;
    } else if (k == 14) {    // tech: a field cell projected in thin light, scanned through, dropping out where it fails
      float d = hexd(p), seg = floor((atan(p.y, p.x) / 6.2832 + 0.5) * 6.0), on = step(h1(seg + s) * 0.18, t), rim = exp(-abs(d - 0.84) * 48.0) * on, inner = exp(-abs(d - 0.68) * 80.0) * 0.55;
      float scan = exp(-abs(fract(p.y * 0.5 - T * 1.6 + s) - 0.5) * 16.0), grid = exp(-min(abs(fract(p.x * 5.0) - 0.5), abs(fract(p.y * 5.0) - 0.5)) * 22.0) * 0.3, body = smoothstep(0.86, 0.8, d), fail = n2(vec2(floor(p.y * 14.0), s)) * 0.7 + n2(p * 2.0 + s) * 0.5;
      float light = rim + inner + body * (scan * 0.35 + grid); a = clamp(light + body * 0.1, 0.0, 1.0); c = mix(vMid * 0.8, vCore, clamp(rim + scan * 0.3, 0.0, 1.0)); e = light * 0.28; out_ = smoothstep(0.0, 0.12, fail + 0.7 - t * 1.6);
    } else if (k == 15) {    // critical: a burst of light with two long glints through it, opening into a thin ring of pressed air
      float cs = cos(s), sn = sin(s) * 0.25; vec2 q = p; float core = exp(-r * r * mix(26.0, 60.0, t)), far = smoothstep(1.0, 0.35, r);
      float g1 = exp(-abs(q.x + q.y * 0.18 * cs) * mix(34.0, 90.0, t)) * exp(-abs(q.y) * 2.6), g2 = exp(-abs(q.y - q.x * 0.22 * cs) * mix(46.0, 110.0, t)) * exp(-abs(q.x) * 3.6), ang = atan(p.y, p.x);
      float rays = pow(n1(ang * 7.0 + s), 5.0) * exp(-r * 3.4) * 1.3 * smoothstep(0.05, 0.2, r), speed = t * (2.0 - t), band = r - (0.2 + 0.62 * speed), air = exp(-abs(band) * mix(30.0, 60.0, t)) * smoothstep(0.03, 0.2, t) * (0.35 + 0.65 * n1(ang * 3.0 + s));
      float light = (core * 1.25 + g1 + g2 * 0.75 + rays) * far; a = clamp(light, 0.0, 1.0); c = mix(vMid, mix(vMid, vCore, uFlash), smoothstep(0.25, 0.9, light)); a = max(a * (0.7 + 0.3 * uFlash), air * 0.42 * far); e = light * 0.35;
      out_ = (1.0 - t) * (1.0 - smoothstep(0.55, 1.0, t));
    } else if (k == 16) {    // mending: a mote of warm light that drifts up and draws a fine thread of itself behind it
      float x = p.x + sin(p.y * 2.6 + T * 2.2 + s) * 0.16 * (0.55 - p.y), head = length(vec2(x, p.y - 0.5) * vec2(1.0, 0.8)), tail = exp(-abs(x) * mix(30.0, 11.0, smoothstep(-0.9, 0.5, p.y))) * smoothstep(-0.95, 0.45, p.y) * smoothstep(0.62, 0.45, p.y);
      float mote = exp(-head * head * 46.0), halo = exp(-head * 5.0) * 0.4; a = clamp(mote + tail * 0.55 + halo * 0.5, 0.0, 1.0) * smoothstep(1.0, 0.75, abs(p.x)); c = mix(vMid, vCore, smoothstep(0.3, 0.9, mote)); e = (mote + halo + tail * 0.4) * 0.5; out_ = 1.0 - smoothstep(0.5, 1.0, t);
    } else {                 // dodge: the air keeps the shape of a runner for a moment, then the wind has it
      // seed's sign records which way the wearer broke across the camera.
      vec2 q = vec2(p.x * sign(vS.y), p.y);
      float fold = n1(q.y * 9. + s) - .5;
      q.x += (.04 + .23 * t) * fold + .15 * t;
      float hood = .148 - length((q - vec2(.43,.57)) * vec2(.94,.85));
      float torso = stroke(q, vec2(.25,.29), vec2(-.09,-.08), .204, .142);
      float arm = max(stroke(q,vec2(.24,.3),vec2(.49,.03),.09,.07),
                      stroke(q,vec2(.49,.03),vec2(.73,.23),.07,.052));
      float cape = max(stroke(q,vec2(.19,.33),vec2(-.87,.16),.13,.002),
                       stroke(q,vec2(.12,.22),vec2(-.72,-.08),.11,.001));
      float stride = max(stroke(q,vec2(-.09,-.12),vec2(-.79,-.75),.14,.03),
                         stroke(q,vec2(-.1,-.14),vec2(.39,-.25),.146,.102));
      stride = max(stride,stroke(q,vec2(.39,-.25),vec2(.23,-.86),.105,.035));
      float d = max(max(hood, torso), max(arm, max(cape, stride)));
      // A body remembered by light, not outlined: soft at its borders, streaked along the way it went.
      float streak = n2(vec2(q.x * 1.6 + t * 1.6, q.y * 19. + s)) * .6 + n2(vec2(q.x * 3.1 - t, q.y * 41. - s)) * .4, full = smoothstep(-.02, .13, d + (streak - .5) * .1);
      a = full * smoothstep(-.12, .3, streak + q.x * .24 + .28 - t * 1.25) * (.2 + .38 * streak); c = mix(vMid * .7, vCore, .25 + .5 * streak); e = .1 * a;
    }
    a = clamp(a * out_, 0.0, 1.0) * vLens; e *= out_ * vLens * uFlash;
    if (a + e < 0.01) discard;
    // On snow or sand at noon a light shape has nothing to stand against: there its colour goes deep, white cores included.
    c = mix(c, c * c * c * .13 * vMid / max(.01, max(vMid.r, max(vMid.g, vMid.b))), uPale); e *= 1. - .9 * uPale; a = mix(a, 1. - pow(1. - a, fightKeep > .5 ? 7. : 4.6), uPale);
    gl_FragColor = vec4(min(c * a + vMid * e, vec3(2.0)), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** One instanced draw holding up to FORM_CAP[tier] live forms; the oldest is overwritten when it is full. */
export function createFormField(root, tierName = 'high') {
  const max = FORM_CAP[tierName] ?? FORM_CAP.high, data = new Float32Array(max * STRIDE);
  const buffer = new InstancedInterleavedBuffer(data, STRIDE, 1).setUsage(DynamicDrawUsage), geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]);
  ['iA', 'iB', 'iC', 'iD', 'iE', 'iF', 'iG'].forEach((name, i) => geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, i * 4)));
  geometry.instanceCount = 0;
  const material = new ShaderMaterial({ name: 'FxForms', uniforms: { uTime: { value: 0 }, uMotion: { value: 1 }, uFlash: { value: 1 }, uPale: PALE }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, premultipliedAlpha: true, blending: NormalBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true });
  material.userData.fightWorn = true;
  const mesh = new Mesh(geometry, material); mesh.name = 'FxForms'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; root.add(mesh);
  const ends = new Float32Array(max); let cursor = 0, high = 0, time = 0, until = 0, lo = max, hi = 0;
  buffer.onUpload(() => { lo = max; hi = 0; }); // until the GPU has them, new forms stay in the pending range
  return {
    mesh, max, data, material,
    /** Write one form. `delay` may be positive: it stays unborn on the GPU until its moment. */
    spawn(kind, face, x, y, z, vx, vy, vz, ax, ay, az, w, h, life, delay, mid, core, gravity, drag, spin, grow, attack, bias, seed) {
      const o = cursor * STRIDE, born = time + delay;
      data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = born; data[o + 4] = vx; data[o + 5] = vy; data[o + 6] = vz; data[o + 7] = life;
      data[o + 8] = ax; data[o + 9] = ay; data[o + 10] = az; data[o + 11] = face; data[o + 12] = w; data[o + 13] = h; data[o + 14] = kind; data[o + 15] = seed;
      data[o + 16] = mid[0]; data[o + 17] = mid[1]; data[o + 18] = mid[2]; data[o + 19] = gravity; data[o + 20] = core[0]; data[o + 21] = core[1]; data[o + 22] = core[2]; data[o + 23] = drag;
      data[o + 24] = spin; data[o + 25] = grow; data[o + 26] = attack; data[o + 27] = bias;
      ends[cursor] = born + life; until = Math.max(until, born + life); lo = Math.min(lo, cursor); hi = Math.max(hi, cursor + 1);
      cursor = (cursor + 1) % max; high = Math.max(high, cursor || max); mesh.visible = true;
    },
    get alive() { if (time >= until) return 0; let n = 0; for (let i = 0; i < high; i++) if (ends[i] > time) n++; return n; },
    update(dt, motion = 1, flash = 1) {
      time += dt;
      if (time >= until) { mesh.visible = false; geometry.instanceCount = 0; cursor = high = 0; lo = max; hi = 0; if (time > 600) time = until = 0; return; }
      material.uniforms.uTime.value = time; material.uniforms.uMotion.value = motion; material.uniforms.uFlash.value = flash; geometry.instanceCount = high;
      if (hi > lo) { buffer.clearUpdateRanges(); buffer.addUpdateRange(lo * STRIDE, (hi - lo) * STRIDE); buffer.needsUpdate = true; }
    },
    clear() { until = time; ends.fill(0); cursor = high = 0; lo = max; hi = 0; mesh.visible = false; geometry.instanceCount = 0; },
    dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); },
  };
}

// What an element throws when it lands. at: where it starts (skin = the struck side of the body, feet, sky);
// n: count at a normal hit; size [w, h] in metres; v: speed outward; up: how far the direction leans to the sky;
// g/drag: ballistics; life and delay in seconds; ring: start on a circle this wide (a negative v falls inward).
const E = (kind, face, n, w, h, life, o = {}) => ({ kind: FORM[kind], face: FACE[face], n, w, h, life, at: 'skin', v: 0, up: .5, g: 0, drag: 3, delay: 0, spin: 0, grow: 0, attack: .05, ring: 0, tint: 'mid', ...o });
const FIRE = [E('flame', 'axis', 5, .3, 1.0, .34, { v: 1.4, up: .7, ring: .08 }), E('flame', 'axis', 5, .24, .72, .75, { at: 'feet', ring: .42, up: 2.4, v: .15, delay: .06, attack: .12 })];
const FROST = [E('crystal', 'axis', 6, .13, .95, .42, { up: .25, ring: .1, attack: .035 }), E('crystal', 'axis', 6, .17, .62, 1.05, { at: 'feet', ring: .5, up: 1.1, delay: .05, attack: .09 })];
const STORM = [E('bolt', 'axis', 4, .42, 1.25, .2, { up: .35, attack: .012 }), E('bolt', 'axis', 1, .7, 3.4, .24, { at: 'sky', attack: .01 }), E('bolt', 'axis', 4, .3, 1.0, .3, { at: 'feet', ring: .2, up: .02, delay: .07, attack: .02 })];
const WATER = [E('splash', 'axis', 3, .5, .85, .42, { up: .6, v: 1.2, attack: .03 }), E('splash', 'axis', 5, .46, .8, .62, { at: 'feet', ring: .46, up: 1.5, v: .8, attack: .03 })];
const EARTH = [E('rock', 'camera', 7, .15, .15, .75, { v: 4.4, up: 1, g: 13, drag: .4, spin: 9, tint: 'stone' }), E('rock', 'axis', 5, .26, .62, .8, { at: 'feet', ring: .45, up: 1.6, attack: .05, tint: 'stone' })];
const WIND = [E('gust', 'camera', 3, .85, .85, .36, { grow: .5, spin: -5, attack: .04, v: .4 }), E('gust', 'ground', 2, .75, .75, .55, { at: 'feet', grow: .9, spin: -4, delay: .04 })];
const NATURE = [E('sprout', 'axis', 3, .34, .85, .55, { up: .5, attack: .02 }), E('sprout', 'axis', 6, .32, .85, 1.25, { at: 'feet', ring: .4, up: 1.7, delay: .03, attack: .02 })];
const POISON = [E('bubble', 'camera', 8, .15, .15, .6, { v: 1.3, up: 1, g: -1.2, drag: 3, attack: .09, ring: .15 }), E('splash', 'axis', 3, .34, .55, .45, { at: 'feet', wet: true, ring: .3, up: 1.3, v: .5 }), E('bubble', 'camera', 5, .12, .12, 1.1, { at: 'feet', ring: .4, v: .15, up: 3, g: -.7, delay: .15, attack: .2 })];
const LIGHT = [E('ray', 'axis', 9, .18, 1.5, .38, { up: .3, attack: .02 }), E('ray', 'axis', 4, .28, 2.2, .75, { at: 'feet', ring: .35, up: 7, delay: .05, attack: .1 })];
const COSMIC = [E('lens', 'camera', 1, .85, .85, .42, { attack: .06 }), E('ray', 'axis', 8, .05, .7, .26, { ring: 1.25, v: -4.2, up: .2, drag: .5, attack: .06 }), E('lens', 'ground', 1, .95, .95, .7, { at: 'feet', delay: .05 })];
const SHADOW = [E('ink', 'camera', 3, .62, .62, .5, { v: .7, spin: .6, attack: .04, ring: .1 }), E('thread', 'axis', 5, .4, .95, .7, { at: 'feet', ring: .35, up: 2, tint: 'dark', delay: .04, attack: .12 })];
const BLOOD = [E('thread', 'axis', 5, .42, 1.15, .4, { v: 1.8, up: .35, g: 3, attack: .04 }), E('splash', 'axis', 3, .42, .55, .45, { at: 'feet', wet: true, ring: .25, up: 1.2, v: .6 })];
const ARCANE = [E('card', 'camera', 8, .19, .25, .8, { v: 2.6, up: .7, g: 1.6, drag: 2.4, spin: 3, attack: .04 }), E('card', 'camera', 4, .15, .2, 1.2, { v: 1.2, up: 2, g: .5, drag: 2, spin: -2, delay: .08 }), E('card', 'ground', 3, .2, .27, 1.3, { at: 'feet', ring: .55, delay: .16, spin: .5 })];
const TIME = [E('dial', 'camera', 1, .72, .72, .5, { attack: .03 }), E('dial', 'camera', 2, .42, .42, .55, { v: 1.4, up: .5, delay: .07, attack: .03 }), E('dial', 'ground', 1, .95, .95, .9, { at: 'feet', delay: .1, attack: .1 })];
const TECH = [E('hex', 'camera', 5, .24, .24, .42, { v: 1.7, up: .4, drag: 7, attack: .02 }), E('ray', 'axis', 5, .035, 1.7, .16, { up: .1, attack: .01 }), E('hex', 'ground', 3, .38, .38, .7, { at: 'feet', ring: .42, delay: .06 })];
export const FORM_RECIPES = Object.freeze({ fire: FIRE, frost: FROST, storm: STORM, water: WATER, earth: EARTH, wind: WIND, nature: NATURE, poison: POISON, light: LIGHT, cosmic: COSMIC, shadow: SHADOW, blood: BLOOD, arcane: ARCANE, time: TIME, tech: TECH,
  holy: LIGHT, crystal: FROST, illusion: ARCANE, void: SHADOW, gravity: COSMIC, motion: WIND, sound: WIND, force: EARTH });
export const formRecipe = (key) => FORM_RECIPES[key] ?? ARCANE;

const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), out = new Vector3();
/**
 * Throw an element's forms from a point. `at` = {x, y (skin height), z, gy (ground), top}; `size` scales metres,
 * `amount` scales counts, `dir` leans the skin layer along the blow. `residue: false` leaves the feet layer out.
 * Returns how many forms were written.
 */
export function throwForms(field, key, colors, at, { size = 1, amount = 1, dir = null, residue = true, skin = true, lift = 0, hold = 1 } = {}) {
  let written = 0;
  for (const r of formRecipe(key)) {
    const feet = r.at === 'feet'; if (feet ? !residue : !skin) continue;
    const n = r.n === 1 ? 1 : Math.max(1, Math.round(r.n * amount)), turn = Math.random() * TAU, mid = r.tint === 'stone' ? colors.stone : r.tint === 'dark' ? colors.dark : colors.mid;
    for (let i = 0; i < n; i++) {
      const a = turn + (i + rand(-.3, .3)) / n * TAU, sx = Math.cos(a), sz = Math.sin(a), s = size * rand(.78, 1.18), sky = r.at === 'sky';
      out.set(sx, r.up * rand(.4, 1.25) + lift, sz); if (dir && !feet && r.ring < 1) out.addScaledVector(dir, .75); out.normalize(); if (sky) out.set(rand(-.12, .12), 1, rand(-.12, .12)).normalize();
      const off = r.ring * size, x = at.x + sx * off, z = at.z + sz * off, y = feet ? at.gy + (r.face === FACE.ground ? .05 : -.02) : sky ? at.gy : at.y + (r.ring >= 1 ? out.y * off : rand(-.18, .18) * size), v = r.v * rand(.6, 1.25) * size;
      const cam = r.face === FACE.camera, spin = r.spin * rand(.5, 1.2) * (r.kind === FORM.gust || Math.random() < .5 ? 1 : -1);
      field.spawn(r.kind, r.face, x, y, z, out.x * v, out.y * v, out.z * v, cam || r.face === FACE.ground ? (r.kind === FORM.dial ? 0 : Math.random() * TAU) : out.x, out.y, out.z, r.w * s, r.h * s, r.life * hold * rand(.85, 1.15), r.delay + (n > 3 ? Math.random() * .03 : 0), mid, r.wet ? colors.mid : colors.core, r.g, r.drag, r.kind === FORM.dial ? 0 : spin, r.grow, r.attack, feet ? 0 : .55 * Math.min(1.4, size), Math.random());
      written++;
    }
  }
  return written;
}
