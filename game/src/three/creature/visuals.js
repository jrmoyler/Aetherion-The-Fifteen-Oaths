// Small effect meshes that ride on a creature: rank ring on the ground, the shadow far below a flier, affix
// visuals, the loading silhouette, the lit throat of a breath. One shader, shared geometry, one draw call each.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, DoubleSide, IcosahedronGeometry, Matrix4, Mesh, NormalBlending, OctahedronGeometry, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

const VERT = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vP; varying float vNear; uniform float uPulse;
void main() { vUv = uv; vP = position; vec4 mv = modelViewMatrix * vec4(position * (1. + uPulse), 1.); vNear = smoothstep(.5, 1.6, -mv.z); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FRAG = /* glsl */`
uniform vec3 uColor; uniform float uOpacity; uniform float uTime; uniform float uPhase; uniform float uHeat; uniform float uCalm; uniform int uMode;
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vP; varying float vNear;
void main() {
  vec3 col = uColor; float a = 0.; vec2 p = vUv * 2. - 1.; float d = length(p);
  float rim = 1. - abs(dot(normalize(vN), normalize(vV)));
  if (uMode == 0) { a = pow(rim, 1.6) * (.6 + .4 * sin(vP.y * 9. - uTime * 2.2)) + .05 + .1 * step(.93, fract(vP.y * 3. + atan(vP.z, vP.x) * .955)); }
  else if (uMode == 1) {
    float ang = atan(p.y, p.x), spd = mix(1., .18, uCalm), t = uTime * spd;
    float p1 = smoothstep(.2, .95, uPhase), p2 = smoothstep(1.2, 1.95, uPhase), heat = clamp(uHeat, 0., 1.2);
    // Phase 0: crisp Oath sigil border & inner ward line
    float outerBand = smoothstep(.78, .83, d) * (1. - smoothstep(.92, .98, d));
    float sigil = .52 + .48 * step(.46, fract(ang * 1.9099 + t * .14));
    float borderTrim = smoothstep(.91, .94, d) * (1. - smoothstep(.95, .99, d)) * .7;
    float innerLine = smoothstep(.55, .59, d) * (1. - smoothstep(.61, .65, d)) * .55;
    float baseGlow = (1. - smoothstep(0., .82, d)) * (.11 + .06 * heat);
    // Phase 1: counter-rotating inner rune ring + harmonic spokes
    float runeBand = smoothstep(.64, .67, d) * (1. - smoothstep(.72, .76, d));
    float runePat = step(.35, fract(ang * 3.8197 - t * .28)) * (.45 + .55 * step(.24, fract(ang * 11.459 - t * .28)));
    float spokeSpan = smoothstep(.57, .62, d) * (1. - smoothstep(.79, .85, d));
    float spokes = pow(max(0., cos(ang * 6. + t * .18)), 14.) * spokeSpan * (.55 + .45 * heat);
    // Phase 2 / Enraged: fractured outer ward + radial heat-flicker embers
    float fracArc = fract(ang * 2.5465 + t * .24);
    float fracture = mix(1., smoothstep(.08, .18, fracArc) * (1. - smoothstep(.76, .88, fracArc)), p2);
    float crackEdge = p2 * outerBand * (1. - smoothstep(.02, .12, abs(fracArc - .13)));
    float sector = floor(ang * 5.093 + 32.), radStep = fract(d * 5.5 - t * .85 + fract(sin(sector * 43.17) * 91.3));
    float emberAng = abs(fract(ang * 5.093 + .15 * sin(t * 2.4 + sector)) - .5);
    float ember = p2 * smoothstep(.52, .64, d) * (1. - smoothstep(.9, 1., d))
      * (1. - smoothstep(.04, .16, emberAng)) * (1. - smoothstep(.06, .24, abs(radStep - .5)))
      * (.55 + .45 * sin(t * 7. + sector * 3.7)) * mix(1., .25, uCalm);
    a = outerBand * sigil * fracture + borderTrim * (.6 + .4 * fracture) + innerLine + baseGlow
      + p1 * (runeBand * runePat * .78 + spokes * .68)
      + crackEdge * .7 + ember * .85;
    float hot = clamp((p1 * spokes + crackEdge + ember) * (.35 + .4 * heat), 0., .65);
    col = mix(uColor, mix(uColor, vec3(1., .95, .88), .55), hot) * (1. + .22 * heat * (1. - .5 * uCalm));
  }
  else if (uMode == 2) { a = 1. - smoothstep(.1, 1., d); a *= a; }
  else if (uMode == 3) { a = pow(rim, 1.5) * .85 + (.5 + .5 * sin(vP.y * 24. - uTime * 7.)) * .16; }
  else if (uMode == 4) { a = (1. - vUv.x) * smoothstep(0., .3, fract(vUv.x * 2. - uTime * 3.2)) * (1. - abs(vUv.y - .5) * 2.); }
  else if (uMode == 5) { float wave = sin(vUv.x * 22. - uTime * 5.) * .62, near_ = min(abs(p.y - wave), abs(p.y + wave)); a = (1. - smoothstep(.14, .32, near_)) + (1. - smoothstep(0., .9, abs(p.y))) * .3; col = mix(uColor * vec3(.7, .5, 1.), uColor + .2, 1. - smoothstep(.05, .2, near_)); }
  // speed: ribbons wound round the body and streaming behind it, chevrons racing along them
  else if (uMode == 7) { float across = 1. - abs(vUv.y - .5) * 2., run = fract(vUv.x * 4. - uTime * 2.2 - across * .5), tip = smoothstep(0., .08, vUv.x) * (1. - smoothstep(.6, 1., vUv.x)); float lead = (1. - smoothstep(.12, .62, run)) * smoothstep(0., .06, run);
      a = tip * smoothstep(0., .2, across) * (.42 + .58 * lead); col = mix(uColor * vec3(.85, .5, .2), uColor + .22, lead); }
  // rage: a mane of torn blades of red heat, dark at the root and hot at the edge
  else if (uMode == 8) { float s = vUv.x, y = vUv.y, id = floor(s + .001), x = abs(fract(s) - .5) * 2., reach = .72 + .28 * sin(uTime * 9. + id * 2.4) * sin(uTime * 5.3 + id * 4.1), w = (1. - y / reach) * (.75 + .25 * sin(y * 11. - uTime * 12. + id * 1.7)); float in_ = w - x;
      a = step(y, reach) * smoothstep(0., .12, in_) * .95; col = mix(vec3(1.25, .62, .26), uColor * vec3(.8, .55, .55), smoothstep(.04, .5, in_)); }
  else { a = .55 + pow(rim, 1.4); col = uColor * (.72 + .5 * abs(vN.y) + .25 * max(0., vN.x)); }
  col = min(col, vec3(1.8));
  gl_FragColor = vec4(col, clamp(a, 0., 1.) * uOpacity * vNear);
}`;
export const MODE = Object.freeze({ shell: 0, ring: 1, blob: 2, ghost: 3, streak: 4, beam: 5, core: 6, speed: 7, rage: 8 });

let shared = null, users = 0;
function geometries() {
  if (shared) return shared;
  const plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const build = (fill) => { const pos = [], uv = [], idx = []; fill(pos, uv, idx); const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); out.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length), 3)); out.setIndex(idx); return out; };
  const place = (pos, uv, idx, g, m) => { g.applyMatrix4(m); const p = g.index ? g.toNonIndexed() : g, a = p.attributes.position; for (let k = 0; k < a.count; k++) { idx.push(pos.length / 3); pos.push(a.getX(k), a.getY(k), a.getZ(k)); uv.push(0, 0); } if (p !== g) p.dispose(); g.dispose(); };
  const ringed = (n, form) => { const g = build((pos, uv, idx) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; form((shape, spin = 0) => place(pos, uv, idx, shape, new Matrix4().makeRotationY(a).multiply(new Matrix4().makeTranslation(0, .12 + (i * 3 % n) / n * 1.1, 1)).multiply(new Matrix4().makeRotationX(spin)))); } }); g.computeVertexNormals(); return g; };
  // Blood: eight drops with their tails trailing, circling in on the body. Mending: seven upright crosses.
  const drops = ringed(8, (put) => { put(new ConeGeometry(.08, .34, 6, 1, true).translate(0, .17, 0), .35); put(new OctahedronGeometry(.086, 1).scale(1, .9, 1), .35); });
  const crosses = ringed(7, (put) => { put(new BoxGeometry(.075, .27, .075)); put(new BoxGeometry(.27, .075, .07)); });
  // Thorns: sixteen long spikes standing straight out of the body at three heights.
  const spikes = build((pos, uv, idx) => { for (let i = 0; i < 16; i++) place(pos, uv, idx, new ConeGeometry(.085, .62, 5, 1, true), new Matrix4().makeRotationY(i * 2.4).multiply(new Matrix4().makeTranslation(0, .3 + (i % 3) * .24, 1.02)).multiply(new Matrix4().makeRotationX(1.5708 - .3 * (i % 3)))); }); spikes.computeVertexNormals();
  // Three broad bands: each starts in front of the body, winds half round it and then runs straight out behind.
  const streaks = build((pos, uv, idx) => { const N = 16; for (let i = 0; i < 3; i++) { const side = i % 2 ? -1 : 1, y0 = [.2, .52, .84][i], b = pos.length / 3;
    for (let k = 0; k <= N; k++) { const t = k / N, bend = Math.min(1, t / .5), a = bend * Math.PI * .5, x = side * Math.sin(a) * (1 + .12 * i) * (1 - .35 * Math.max(0, t - .5)), z = t < .5 ? Math.cos(a) : -(t - .5) * 4.4, w = .115 * Math.min(1, t * 5) * (1 - .55 * t), y = y0 + (.5 - y0) * .16 * t;
      pos.push(x, y - w, z, x * 1.04, y + w, z); uv.push(t, 0, t, 1); if (k < N) { const q = b + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } } });
  // Eleven blades standing up behind the shoulders in a fan, clear of the outline from any side; u counts the blades, v runs root to tip.
  const mane = build((pos, uv, idx) => { const N = 11; for (let i = 0; i < N; i++) { const a = Math.PI + ((i + .5) / N - .5) * 4.6, long = .8 + .5 * (i * 7 % N) / N, w = .34, b = i * 4, sx = Math.sin(a), cz = Math.cos(a);
    for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const r = .75 + v * .85 * long; pos.push(sx * r + cz * u * w, .62 + v * .68 * long, cz * r - sx * u * w); uv.push(i + .5 + u * .499, v); } idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
  const beam = (() => { const g = new PlaneGeometry(1, 1).translate(.5, 0, 0); return g; })();
  shared = { plane, spikes, drops, crosses, sphere: new IcosahedronGeometry(1, 2), capsule: new CapsuleGeometry(.5, 1, 3, 10).translate(0, 1, 0), streaks, mane, beam };
  return shared;
}
/** tris per visual kind, for the budget test. */
export const VISUAL_TRIS = Object.freeze({ shell: 320, ring: 2, blob: 2, ghost: 136, streak: 96, rage: 22, spikes: 80, beam: 2, core: 320, motes: 304 });

function make(geometry, mode, color, { additive = true, opacity = 1, depthTest = true } = {}) {
  const material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest, side: DoubleSide, blending: additive ? AdditiveBlending : NormalBlending,
    uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 }, uPulse: { value: 0 }, uPhase: { value: 0 }, uHeat: { value: 0 }, uCalm: { value: 0 }, uMode: { value: mode } } });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.userData.noFrame = true; mesh.renderOrder = 2; users++;
  mesh.userData.release = () => { mesh.removeFromParent(); material.dispose(); if (--users <= 0 && shared) { for (const g of Object.values(shared)) g.dispose(); shared = null; users = 0; } };
  return mesh;
}
export const auraRing = (color) => make(geometries().plane, MODE.ring, color, { opacity: .8 });
export const altitudeBlob = () => make(geometries().plane, MODE.blob, '#04060a', { additive: false, opacity: 0 });
export const ghostShape = (color) => make(geometries().capsule, MODE.ghost, color, { opacity: .7 });
export const throatLight = (color) => make(geometries().sphere, MODE.core, color, { opacity: 0 });

/** What each affix looks like. `kind` picks the visual; unknown affixes fall back to orbiting motes. */
export const AFFIX_LOOK = Object.freeze({
  shield: { kind: 'shell', color: '#7fc8ff' }, volatile: { kind: 'core', color: '#ff6a2a' }, haste: { kind: 'streak', color: '#ffd84a' }, link: { kind: 'beam', color: '#c890ff' },
  vampiric: { kind: 'motes', color: '#e01c34' }, frenzied: { kind: 'rage', color: '#ff2a1c' }, regen: { kind: 'motes', shape: 'cross', color: '#74f59a' }, thorns: { kind: 'spikes', color: '#d9c08a' },
});
const ALIAS = { shielded: 'shield', warded: 'shield', bulwark: 'shield', armored: 'shield', armoured: 'shield', barrier: 'shield', explosive: 'volatile', unstable: 'volatile', molten: 'volatile', bomb: 'volatile',
  hasted: 'haste', swift: 'haste', quick: 'haste', fast: 'haste', linked: 'link', tether: 'link', tethered: 'link', bonded: 'link', chain: 'link', leech: 'vampiric', vampire: 'vampiric', lifesteal: 'vampiric',
  frenzy: 'frenzied', berserk: 'frenzied', enraged: 'frenzied', enrage: 'frenzied', mending: 'regen', regenerating: 'regen', healing: 'regen', thorned: 'thorns', reflect: 'thorns', spiked: 'thorns' };
export function affixLook(id, fallback = '#ffffff') { const key = String(id ?? '').toLowerCase(); return AFFIX_LOOK[key] ?? AFFIX_LOOK[ALIAS[key]] ?? { kind: 'motes', color: fallback }; }

const _a = new Vector3(), _b = new Vector3();
/** One affix visual on an actor root. Returns { mesh, kind, update(t, actor, partner), release() }. `size`: { r, h } in metres (unscaled). */
export function affixVisual(id, parent, size, fallback) {
  const look = affixLook(id, fallback), g = geometries(), { r, h } = size, R = Math.max(r, h * .46); // R: a hound is longer than its radius says
  const mesh = look.kind === 'shell' ? make(g.sphere, MODE.shell, look.color, { opacity: .95 }) : look.kind === 'core' ? make(g.sphere, MODE.shell, look.color, { opacity: .9 })
    : look.kind === 'streak' ? make(g.streaks, MODE.speed, look.color, { additive: false, opacity: .95 }) : look.kind === 'rage' ? make(g.mane, MODE.rage, look.color, { additive: false, opacity: .95 }) : look.kind === 'spikes' ? make(g.spikes, MODE.core, look.color, { additive: false, opacity: 1 }) : look.kind === 'beam' ? make(g.beam, MODE.beam, look.color, { additive: false, opacity: .95 }) : make(look.shape === 'cross' ? g.crosses : g.drops, MODE.core, look.color, { additive: false, opacity: .95 });
  if (look.kind === 'shell') { mesh.scale.set(r * 1.25, h * .62, Math.max(r * 1.25, h * .62)); mesh.position.y = h * .52; }
  else if (look.kind === 'core') { mesh.scale.set(r * .95, h * .5, Math.max(r * .95, h * .5)); mesh.position.y = h * .5; }
  else if (look.kind === 'streak') mesh.scale.set(R * 1.3, h, R * 1.3);
  else if (look.kind === 'rage') mesh.scale.set(R, h, R);
  else if (look.kind === 'spikes') mesh.scale.set(R, h, R * 1.1);
  else if (look.kind === 'motes') { const m = Math.max(.78, R); mesh.scale.set(m * 1.25, Math.max(m, h * .6), m * 1.25); mesh.position.y = h * .12; }
  parent.add(mesh);
  const u = mesh.material.uniforms;
  return { mesh, kind: look.kind, id,
    update(t, actor, partner) {
      u.uTime.value = t;
      if (look.kind === 'core') { const beat = (t * (1.2 + .5 * Math.sin(t * .37))) % 1; u.uPulse.value = .1 + .5 * beat * beat; u.uOpacity.value = .35 + .6 * (1 - beat); }
      else if (look.kind === 'motes') { mesh.rotation.y = t * 1.7; mesh.position.y = h * (.12 + .05 * Math.sin(t * 2.6)); }
      else if (look.kind === 'streak') { const run = Math.min(1, (actor.speedEst ?? 0) / 4); u.uOpacity.value = .82 + .16 * run; mesh.scale.z = R * (1.2 + .75 * run); }
      else if (look.kind === 'rage') { const beat = .5 + .5 * Math.sin(t * 5.2); mesh.scale.y = h * (.94 + .1 * beat); u.uOpacity.value = .84 + .14 * beat; }
      else if (look.kind === 'beam') {
        mesh.visible = !!partner; if (!partner) return;
        // A ribbon from chest to chest, in the actor root's own frame.
        _a.set(0, h * .55, 0); _b.copy(partner.root.position).sub(actor.root.position); _b.y += h * .55 * (partner.root.scale.y || 1);
        _b.applyAxisAngle(_a.set(0, 1, 0), -actor.root.rotation.y).divideScalar(actor.root.scale.x || 1);
        const len = _b.length(); mesh.position.set(0, h * .55, 0); mesh.scale.set(len, .42, 1); mesh.rotation.set(0, Math.atan2(-_b.z, _b.x), Math.asin(Math.max(-1, Math.min(1, (_b.y - h * .55) / Math.max(.01, len)))), 'YZX');
      }
    },
    release() { mesh.userData.release(); } };
}
