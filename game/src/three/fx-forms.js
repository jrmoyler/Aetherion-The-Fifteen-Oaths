// The shapes that tell one element from another at a glance: tongues of flame, ice spikes, lightning forks, a
// splash crown, tumbling rock, wind crescents, shoots, bubbles, light shafts, a gravity lens, ink, blood threads,
// paper, clock faces, hex cells. Each is one quad drawn by one shader, and every live form in the game is one
// instanced draw. A form is written once, when it is born (position, velocity, axis, colours), and then moves on
// the GPU, so the CPU cost of a fight is the hits, not the frames. Premultiplied blending lets the same draw hold
// solid silhouettes (rock, ink, paper) and pure light (rays), which is what keeps them readable in daylight.
import {
  DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  BufferAttribute, Mesh, NormalBlending, ShaderMaterial, Vector3,
} from 'three';

export const FORM = Object.freeze({ flame: 0, crystal: 1, bolt: 2, splash: 3, rock: 4, gust: 5, sprout: 6, bubble: 7, ray: 8, lens: 9, ink: 10, thread: 11, card: 12, dial: 13, hex: 14, star: 15, plus: 16, ghost: 17 });
/** How a form faces: turned to the camera, standing along its axis from its base, or flat on the ground. */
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
  uniform float uFlash, uMotion;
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
    int k = int(vS.x + 0.5); vec2 p = vP; float s = vS.y * 61.0, t = vS.z, T = vS.w * uMotion;
    float y = p.y * 0.5 + 0.5, r = length(p), out_ = 1.0 - smoothstep(0.62, 1.0, t);
    vec3 c = vMid, ink = vMid * 0.16; float a = 0.0, e = 0.0; // colour, cover, added light
    if (k == 0) {            // flame: a licking tongue, hollowed from below as it dies
      float wob = (n1(y * 2.6 - T * 7.0 + s) - 0.5) * 1.1 * y, w = 0.82 * pow(1.0 - y, 0.7) * smoothstep(-0.05, 0.22, y);
      float d = w - abs(p.x + wob), hole = n2(vec2(p.x * 2.6 + s, y * 3.4 - T * 6.0));
      a = smoothstep(0.0, 0.07, d) * smoothstep(-0.1, 0.08, hole + 0.75 - t * 1.75 + (y - 0.4) * 0.25);
      float tongues = n2(vec2((p.x + wob) * 5. + s, y * 2. - T * 5.));
      a *= smoothstep(-.08, .06, d - .31 * y * (1. - tongues));
      float heat = clamp(d * 1.54 + .46 * tongues - y * .64 - t * .48, 0.0, 1.0);
      c = mix(vMid * vec3(0.72, 0.3, 0.25), vMid, smoothstep(0.02, 0.26, heat)); c = mix(c, vCore, smoothstep(0.38, 0.75, heat)); e = .16 * a * heat; out_ = 1.0;
    } else if (k == 1) {     // ice: a cut spike, one face lit and one in shade, a hot edge between them
      float w = 0.62 * min(1.0, (1.0 - y) * 2.1) * min(1.0, 0.55 + y * 1.6), ridge = p.x - 0.16 + y * 0.12;
      a = aa(w - abs(p.x)); c = ridge < 0.0 ? mix(vMid, vec3(1.0), 0.42) : vMid * 0.46;
      c = mix(c, vCore, line(ridge, 0.07) * 0.9); c = mix(c, vMid * 0.24, smoothstep(w - 0.13, w - 0.04, abs(p.x)));
      a *= 0.94; out_ = step(t + 0.0, 0.7 + 0.3 * n2(p * 5.0 + s));
    } else if (k == 2) {     // lightning: a jagged fork that re-strikes, then an afterimage with pieces missing
      float beat = floor(vS.w * 22.0 * uMotion), q = s + (t < 0.55 ? beat * 7.0 : 31.0), taper = min(1.0, (1.0 - y) * 5.0) * min(1.0, 0.35 + y * 4.0);
      float x1 = (l1(y * 7.0 + q) - 0.5) * 1.1 * taper, x2 = x1 + (y - 0.42) * (h1(q) > 0.5 ? 1.5 : -1.5) + (l1(y * 11.0 + q * 2.0) - 0.5) * 0.3;
      float w = 0.15 * (1.0 - y * 0.5), m = soft(p.x - x1, w), b = step(0.42, y) * step(y, 0.82) * soft(p.x - x2, w * 0.62), halo = exp(-abs(p.x - x1) * 7.0) * 0.4;
      float gap = t < 0.55 ? 1.0 : step(0.45, h1(floor(y * 13.0) + s)); m = max(m, b) * gap;
      float hot = soft(p.x - x1, w * 0.5); c = mix(vMid, vCore, max(hot, b * 0.6)); if (t >= 0.55) c = vMid * 0.7; a = m; e = halo * gap * (1.0 - t); if (m < 0.01) c = vMid;
    } else if (k == 3) {     // water: a thrown sheet with a scalloped, foaming lip that falls back
      float rise = sin(3.14159 * pow(t, 0.62)), lip = (0.45 + 0.42 * n1(p.x * 3.2 + s) + 0.2 * pow(abs(sin(p.x * 6.0 + s)), 5.0)) * rise * (1.0 - p.x * p.x * 0.75);
      float d = lip - y; a = aa(d) * aa(0.97 - abs(p.x)); float foam = 1.0 - smoothstep(0.05, 0.14, d), run = smoothstep(0.62, 0.9, n2(vec2(p.x * 9.0 + s, y * 2.0 + T * 5.0)));
      c = mix(vMid * 0.3, vMid * 1.05, smoothstep(0.0, 0.75, y)); c = mix(c, vCore * 0.85, max(foam * 0.85, run * 0.35)); a *= mix(0.55, 0.95, foam); out_ = 1.0;
      vec2 g = vec2(p.x * 5.0, 0.0); float cell = floor(g.x + s), dx = fract(g.x + s) - 0.5, dy = (y - lip - 0.05 - 0.3 * h1(cell + 3.0) * t) * 5.0, drop = step(length(vec2(dx, dy)), 0.16 + 0.12 * h1(cell)) * step(0.45, h1(cell + 9.0)) * step(0.12, rise); if (drop > a) { a = drop; c = vCore * 0.8; }
    } else if (k == 4) {     // rock: a chipped polygon, lit from above
      float n = 5.0 + floor(h1(s) * 3.0), ang = atan(p.y, p.x), f = floor(ang / 6.2832 * n), m = (f + 0.5) / n * 6.2832, rad = 0.62 + 0.3 * h1(f + s);
      float d = rad - r * cos(ang - m) / cos(3.14159 / n) * 0.86; a = clamp(d / max(fwidth(r), 1e-4) + 0.5, 0.0, 1.0); float lit = 0.55 + 0.75 * clamp(0.5 + 0.7 * sin(m + 0.4), 0.0, 1.0);
      c = vMid * lit * (dot(p, vec2(0.6, 0.8)) + 0.12 > 0.0 ? 1.0 : 0.62); c = mix(c, vCore * 0.5, (1.0 - smoothstep(0.02, 0.14, d)) * smoothstep(0.1, 0.4, p.y)); out_ = 1.0 - smoothstep(0.82, 1.0, t);
    } else if (k == 5) {     // wind: three crescents that chase each other round and thin out
      float ang = atan(p.y, p.x) / 6.2832; for (int i = 0; i < 3; i++) { float fi = float(i), rr = 0.88 - fi * 0.2, u = fract(ang + fi * 0.37 + s - t * 0.55);
        float len = 0.36 + 0.16 * sin(3.1416 * t), w = 0.075 * sin(3.14159 * clamp(u / len, 0.0, 1.0)) * (1.0 - t * 0.6); float m = step(u, len) * (1.0 - smoothstep(w * 0.7, w + 0.006, abs(r - rr))); a = max(a, m * (1.0 - fi * 0.18)); c = mix(c, vCore * 0.8, m * smoothstep(0.55, 1.0, u / len)); }
      a *= 0.78;
    } else if (k == 6) {     // growth: a shoot that climbs and unfolds paired leaves
      float grow = 1.0 - pow(1.0 - min(1.0, t * 3.2), 2.0), bend = sin(y * 2.4 + s) * 0.22 * y; float stem = line(p.x - bend, 0.075 * (1.3 - y)) * step(y, grow); a = stem; c = vMid * 0.42;
      for (int i = 0; i < 5; i++) { float fi = float(i), yy = 0.2 + fi * 0.17, open = clamp((grow - yy) * 6.0, 0.0, 1.0), side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0; vec2 o = vec2((p.x - sin(yy * 2.4 + s) * 0.22 * yy) * side, (y - yy) * 1.7);
        vec2 lp = vec2(o.x * 0.86 + o.y * 0.5, -o.x * 0.5 + o.y * 0.86) / max(0.05, open * (1.05 - fi * 0.12)); float leaf = step(abs(lp.y), 0.2 * sin(3.14159 * clamp(lp.x / 0.72, 0.0, 1.0))) * step(0.0, lp.x) * step(lp.x, 0.72) * step(0.05, open); if (leaf > 0.0) { a = 1.0; c = lp.y > 0.0 ? mix(vMid, vCore, 0.35) : vMid * 0.55; } }
    } else if (k == 7) {     // bubble: skin, glint, and a burst into a broken ring
      float pop = smoothstep(0.78, 0.86, t), rad = 0.78 + pop * 0.2; float skin = line(r - rad, 0.13 - pop * 0.05); if (pop > 0.0) skin *= step(0.5, fract(atan(p.y, p.x) / 6.2832 * 7.0 + s));
      float glint = step(length(p - vec2(-0.3, 0.34)), 0.15) * (1.0 - pop); c = mix(vMid, vCore, glint + 0.35 * skin * step(0.0, p.y)); a = max(max(skin, glint), (1.0 - pop) * 0.42 * step(r, rad)); if (skin + glint < 0.1) c = vMid * 0.5; out_ = 1.0 - smoothstep(0.92, 1.0, t);
    } else if (k == 8) {     // light: a straight shaft, hard edged at its root and gone by its tip
      float w = 0.16 + 0.6 * y, d = w - abs(p.x), f = pow(1.0 - y, 1.1); a = smoothstep(0.0, 0.14, d) * f * 0.55; float hot = smoothstep(w * 0.5, w, d) * f; c = mix(vMid, vCore, hot); e = hot * 0.7 + a * 0.3; out_ = (1.0 - t) * (1.0 - t);
    } else if (k == 9) {     // gravity: a black disc, a bright ring round it, arms falling in
      float fall = 1.0 - smoothstep(0.72, 1.0, t), R = 0.3 * fall + 0.02, ang = atan(p.y, p.x); float arms = pow(0.5 + 0.5 * sin(ang * 3.0 - log(r + 0.06) * 7.0 - T * 17.0 + s), 5.0) * smoothstep(1.0, 0.45, r + t * 0.35);
      float rim = line(r - R - 0.05, 0.075); a = max(step(r, R), max(rim, arms * 0.78)); c = mix(vMid, vCore, max(rim, arms * arms * 0.35)); if (r < R) c = vec3(0.004, 0.0, 0.012); e = exp(-abs(r - R) * 9.0) * 0.35; out_ = 1.0 - smoothstep(0.9, 1.0, t);
    } else if (k == 10) {    // ink: a blot with reaching fingers, eaten away from inside
      float ang = atan(p.y, p.x), reach = 0.4 + 0.24 * n1(ang * 2.2 + s) + 0.38 * pow(n1(ang * 4.4 + s * 2.0 + T * 0.7), 3.0); reach *= 0.75 + 0.35 * t; float d = reach - r + (n2(p * 4.0 + s) - 0.5) * 0.12, ate = n2(p * 3.4 + s + T * 0.4);
      float live = smoothstep(0.0, 0.05, ate + 0.42 - t * 1.4); a = smoothstep(0.0, 0.03, d) * live; float rim = (1.0 - smoothstep(0.02, 0.11, d)) + (1.0 - smoothstep(0.0, 0.16, ate + 0.42 - t * 1.4)); c = mix(vMid * 0.05, vMid * 1.15, clamp(rim, 0.0, 1.0)); out_ = 1.0;
    } else if (k == 11) {    // blood: three thrown threads, each ending in a bead
      for (int i = 0; i < 3; i++) { float fi = float(i), tip = 0.98 - 0.2 * h1(s + fi), tail = max(0.0, t * 1.15 - 0.15) * tip, x = (fi - 1.0) * 0.52 * y + sin(y * (3.0 + fi) + s + T * 3.0) * 0.14 * y; float w = 0.055 + 0.05 * y; float m = step(tail, y) * step(y, tip) * (1.0 - smoothstep(w * 0.7, w, abs(p.x - x)));
        float xt = (fi - 1.0) * 0.52 * tip + sin(tip * (3.0 + fi) + s + T * 3.0) * 0.14 * tip; float bead = step(length(vec2(p.x - xt, (y - tip + 0.07) * 1.9)), 0.15); m = max(m, bead); if (m > a) { a = m; c = mix(vMid * 0.55, vMid, step(x, p.x)); c = mix(c, vCore, step(length(vec2(p.x - xt + 0.05, (y - tip + 0.04) * 1.9)), 0.05)); } }
    } else if (k == 12) {    // paper: a card that turns over in the air, printed on one side
      float turn = cos(T * 9.0 + s), w = max(0.06, abs(turn)) * 0.62; vec2 q = vec2(p.x / w, p.y / 0.88); a = step(abs(q.x), 1.0) * step(abs(q.y), 1.0) * step(q.x + q.y, 1.62); c = turn > 0.0 ? mix(vMid, vec3(0.95, 0.9, 1.0), 0.72) : vMid * 0.55;
      float mark = max(line(length(q * vec2(0.8, 1.0)) - 0.46, 0.13), line(q.x - q.y * 0.2, 0.1) * step(abs(q.y), 0.72)); if (turn > 0.0) c = mix(c, vMid * 0.35, mark); c = mix(c, vCore, step(1.36, q.x + q.y)); out_ = step(t, 0.55 + 0.45 * n2(q * 4.0 + s));
    } else if (k == 13) {    // time: a clock face wound backwards in ticks and wiped away
      float ang = atan(p.x, p.y) / 6.2832 + 0.5, tick = abs(fract(ang * 12.0 + 0.5) - 0.5), big = step(0.5, fract(ang * 6.0)); a = max(line(r - 0.92, 0.06), line(tick, 0.075) * step(0.7 - 0.08 * big, r) * step(r, 0.86));
      float h = floor(t * 11.0) / 11.0, back = -h * 6.2832 * 1.2 + s; vec2 d1 = vec2(sin(back), cos(back)), d2 = vec2(sin(back * 0.25), cos(back * 0.25)); a = max(a, max(line(dot(p, vec2(d1.y, -d1.x)), 0.06) * step(0.0, dot(p, d1)) * step(r, 0.66), line(dot(p, vec2(d2.y, -d2.x)), 0.08) * step(0.0, dot(p, d2)) * step(r, 0.44)));
      a *= step(fract(ang + 0.5), 1.02 - smoothstep(0.45, 1.0, t)); c = mix(vMid, vCore, 0.35 * step(r, 0.7)); a = max(a, 0.16 * step(r, 0.9) * (1.0 - t)); if (a < 0.2) c = vMid * 0.4; out_ = 1.0;
    } else if (k == 14) {    // tech: a cell that switches on in segments and drops out in blocks
      float d = hexd(p), seg = floor((atan(p.y, p.x) / 6.2832 + 0.5) * 6.0), on = step(h1(seg + s) * 0.18, t); a = max(line(d - 0.84, 0.09) * on, line(d - 0.62, 0.045) * 0.8); float scan = step(0.5, fract(p.y * 5.0 + T * 3.0)); a = max(a, step(d, 0.8) * (0.2 + 0.2 * scan)); c = mix(vMid, vCore, line(d - 0.84, 0.05)); if (d < 0.58) c = vMid * 0.6;
      out_ = step(t, 0.5 + 0.5 * h1(floor(p.x * 5.0) + floor(p.y * 5.0) * 7.0 + s));
    } else if (k == 15) {    // critical: an inked star, long on one diagonal
      vec2 q = abs(p); float long_ = pow(max(0.0, 1.0 - q.y), 2.4) * 0.26 - q.x, wide = pow(max(0.0, 1.0 - q.x * 1.45), 2.4) * 0.22 - q.y; float d = max(long_, wide) - 0.09 * smoothstep(0.5, 0.95, max(q.y, q.x * 1.45)); vec2 g = abs(vec2(p.x + p.y, p.x - p.y)) * 0.707; float fade = 0.09 * smoothstep(0.25, 0.47, max(g.x, g.y)); d = max(d, max(pow(max(0.0, 1.0 - g.y * 2.1), 2.0) * 0.15 - g.x, pow(max(0.0, 1.0 - g.x * 2.1), 2.0) * 0.15 - g.y) - fade);
      // The star opens into an interrupted pressure ring, leaving the target
      // readable as its follow-through starts. Both share one instance.
      float cut = t * t * .2;
      float ang = atan(p.y, p.x) * 3.;
      float speed = t * (2. - t);
      float band = r - (.21 + .56 * speed) + .035 * sin(ang + s);
      float sparks = aa(.128 - abs(band)) * step(.54, cos(ang * 4. + s)) * aa(.03 - abs(sin(ang * 4. + s)));
      float ring = aa(.045 * (1. - t) - abs(band)) * smoothstep(.04,.19,t) * smoothstep(-.35,.2,sin(ang + s));
      a = aa(d + .032 - cut);
      c = mix(ink, vMid, aa(d - cut));
      c = mix(c, mix(vMid, vCore, uFlash), smoothstep(cut + .045, cut + .1, d));
      c = mix(c, vMid, (1. - a) * .7);
      a = max(a, max(ring, sparks * .65));
      out_ = 1. - smoothstep(.45, 1., t);
    } else if (k == 16) {    // mending: a rounded cross
      vec2 q = abs(p); float d = min(max(q.x - 0.27, q.y - 0.8), max(q.x - 0.8, q.y - 0.27)); a = 1.0 - smoothstep(0.0, 0.05, d); c = mix(vMid * 0.5, vMid, 1.0 - smoothstep(-0.13, -0.06, d)); c = mix(c, vCore, 1.0 - smoothstep(-0.22, -0.14, d)); 
    } else {                 // dodge: a low sprint dissolving into windblown ink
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
      float edge = 1. - smoothstep(.012, .074, d);
      float fade = n2(vec2(q.x * 2.7 + t * 1.6, q.y * 16. + s)) + q.x * .21;
      a = aa(d) * smoothstep(-.1,.17,fade + .31 - t * 1.14) * (.16 + .58 * edge);
      c = mix(vMid * .38, vCore, edge * .86);
    }
    a = clamp(a * out_, 0.0, 1.0) * vLens; e *= out_ * vLens * uFlash;
    if (a + e < 0.01) discard;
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
  const material = new ShaderMaterial({ name: 'FxForms', uniforms: { uTime: { value: 0 }, uMotion: { value: 1 }, uFlash: { value: 1 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, premultipliedAlpha: true, blending: NormalBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true });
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
const LIGHT = [E('ray', 'axis', 9, .13, 1.5, .28, { up: .3, attack: .02 }), E('ray', 'axis', 4, .2, 2.2, .6, { at: 'feet', ring: .35, up: 7, delay: .05, attack: .1 })];
const COSMIC = [E('lens', 'camera', 1, .85, .85, .42, { attack: .06 }), E('ray', 'axis', 8, .05, .7, .26, { ring: 1.25, v: -4.2, up: .2, drag: .5, attack: .06 }), E('lens', 'ground', 1, .95, .95, .7, { at: 'feet', delay: .05 })];
const SHADOW = [E('ink', 'camera', 3, .62, .62, .5, { v: .7, spin: .6, attack: .04, ring: .1 }), E('thread', 'axis', 5, .4, .95, .7, { at: 'feet', ring: .35, up: 2, tint: 'dark', delay: .04, attack: .12 })];
const BLOOD = [E('thread', 'axis', 5, .3, 1.0, .4, { v: 1.8, up: .35, g: 3, attack: .04 }), E('splash', 'axis', 3, .28, .4, .4, { at: 'feet', wet: true, ring: .25, up: 1.2, v: .6 })];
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
