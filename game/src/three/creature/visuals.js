// Small effect meshes that ride on a creature: rank ring on the ground, the shadow far below a flier, affix
// visuals, the loading silhouette, the lit throat of a breath. One shader, shared geometry, one draw call each.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, DoubleSide, IcosahedronGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

const VERT = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vP; uniform float uPulse;
void main() { vUv = uv; vP = position; vec4 mv = modelViewMatrix * vec4(position * (1. + uPulse), 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FRAG = /* glsl */`
uniform vec3 uColor; uniform float uOpacity; uniform float uTime; uniform int uMode;
varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vP;
void main() {
  float a = 0.; vec2 p = vUv * 2. - 1.; float d = length(p);
  float rim = 1. - abs(dot(normalize(vN), normalize(vV)));
  if (uMode == 0) { a = pow(rim, 1.6) * (.6 + .4 * sin(vP.y * 9. - uTime * 2.2)) + .05 + .1 * step(.93, fract(vP.y * 3. + atan(vP.z, vP.x) * .955)); }
  else if (uMode == 1) { float ang = atan(p.y, p.x); a = smoothstep(.76, .82, d) * (1. - smoothstep(.93, 1., d)) * (.5 + .5 * step(.5, fract(ang * 1.9099 + uTime * .12)))
      + smoothstep(.56, .6, d) * (1. - smoothstep(.62, .66, d)) * .55 + (1. - smoothstep(0., .8, d)) * .12; }
  else if (uMode == 2) { a = 1. - smoothstep(.1, 1., d); a *= a; }
  else if (uMode == 3) { a = pow(rim, 1.5) * .85 + (.5 + .5 * sin(vP.y * 24. - uTime * 7.)) * .16; }
  else if (uMode == 4) { a = (1. - vUv.x) * smoothstep(0., .3, fract(vUv.x * 2. - uTime * 3.2)) * (1. - abs(vUv.y - .5) * 2.); }
  else if (uMode == 5) { float core = 1. - abs(vUv.y - .5) * 2.; a = core * core * (.5 + .5 * sin(vUv.x * 26. - uTime * 9.)); }
  else { a = .4 + pow(rim, 1.4); }
  gl_FragColor = vec4(uColor, clamp(a, 0., 1.) * uOpacity);
}`;
export const MODE = Object.freeze({ shell: 0, ring: 1, blob: 2, ghost: 3, streak: 4, beam: 5, core: 6 });

let shared = null, users = 0;
function geometries() {
  if (shared) return shared;
  const plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const motes = (() => { const pos = [], nor = [], uv = [], idx = []; let base = 0; for (let i = 0; i < 3; i++) { const g = new IcosahedronGeometry(.16, 1), a = i / 3 * 6.283; g.translate(Math.cos(a), .15 * i, Math.sin(a)); const p = g.attributes.position, n = g.attributes.normal; for (let k = 0; k < p.count; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); uv.push(0, 0); idx.push(base + k); } base += p.count; g.dispose(); } const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); out.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); out.setIndex(idx); return out; })();
  const streaks = (() => { const pos = [], uv = [], idx = []; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .5, x = Math.cos(a) * .5, y = .5 + Math.sin(a) * .35, b = i * 4; pos.push(x, y - .09, 0, x, y + .09, 0, x, y + .09, -1, x, y - .09, -1); uv.push(0, 0, 0, 1, 1, 1, 1, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } const out = new BufferGeometry(); out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); out.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length), 3)); out.setIndex(idx); return out; })();
  const beam = (() => { const g = new PlaneGeometry(1, 1).translate(.5, 0, 0); return g; })();
  shared = { plane, sphere: new IcosahedronGeometry(1, 2), capsule: new CapsuleGeometry(.5, 1, 3, 10).translate(0, 1, 0), motes, streaks, beam };
  return shared;
}
/** tris per visual kind, for the budget test. */
export const VISUAL_TRIS = Object.freeze({ shell: 320, ring: 2, blob: 2, ghost: 136, streak: 6, beam: 2, core: 320, motes: 240 });

function make(geometry, mode, color, { additive = true, opacity = 1, depthTest = true } = {}) {
  const material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest, side: DoubleSide, blending: additive ? AdditiveBlending : NormalBlending,
    uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 }, uPulse: { value: 0 }, uMode: { value: mode } } });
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
  shield: { kind: 'shell', color: '#7fc8ff' }, volatile: { kind: 'core', color: '#ff6a2a' }, haste: { kind: 'streak', color: '#ffe98a' }, link: { kind: 'beam', color: '#c890ff' },
  vampiric: { kind: 'motes', color: '#ff3a4a' }, frenzied: { kind: 'streak', color: '#ff5a3a' }, regen: { kind: 'motes', color: '#7dff9a' }, thorns: { kind: 'shell', color: '#c9b27a' },
});
const ALIAS = { shielded: 'shield', warded: 'shield', bulwark: 'shield', armored: 'shield', armoured: 'shield', barrier: 'shield', explosive: 'volatile', unstable: 'volatile', molten: 'volatile', bomb: 'volatile',
  hasted: 'haste', swift: 'haste', quick: 'haste', fast: 'haste', linked: 'link', tether: 'link', tethered: 'link', bonded: 'link', chain: 'link', leech: 'vampiric', vampire: 'vampiric', lifesteal: 'vampiric',
  frenzy: 'frenzied', berserk: 'frenzied', enraged: 'frenzied', enrage: 'frenzied', mending: 'regen', regenerating: 'regen', healing: 'regen', thorned: 'thorns', reflect: 'thorns', spiked: 'thorns' };
export function affixLook(id, fallback = '#ffffff') { const key = String(id ?? '').toLowerCase(); return AFFIX_LOOK[key] ?? AFFIX_LOOK[ALIAS[key]] ?? { kind: 'motes', color: fallback }; }

const _a = new Vector3(), _b = new Vector3();
/** One affix visual on an actor root. Returns { mesh, kind, update(t, actor, partner), release() }. `size`: { r, h } in metres (unscaled). */
export function affixVisual(id, parent, size, fallback) {
  const look = affixLook(id, fallback), g = geometries(), { r, h } = size;
  const mesh = look.kind === 'shell' ? make(g.sphere, MODE.shell, look.color, { opacity: .95 }) : look.kind === 'core' ? make(g.sphere, MODE.shell, look.color, { opacity: .9 })
    : look.kind === 'streak' ? make(g.streaks, MODE.streak, look.color, { opacity: .75 }) : look.kind === 'beam' ? make(g.beam, MODE.beam, look.color, { opacity: .7 }) : make(g.motes, MODE.core, look.color, { opacity: .85 });
  if (look.kind === 'shell') { mesh.scale.set(r * 1.25, h * .62, r * 1.25); mesh.position.y = h * .52; }
  else if (look.kind === 'core') { mesh.scale.set(r * .95, h * .5, r * .95); mesh.position.y = h * .5; }
  else if (look.kind === 'streak') { mesh.scale.set(r * 2.6, h, r * 2.6 + 1); mesh.position.z = r * .4; }
  else if (look.kind === 'motes') { mesh.scale.set(r * 1.5, h * .6, r * 1.5); mesh.position.y = h * .35; }
  parent.add(mesh);
  const u = mesh.material.uniforms;
  return { mesh, kind: look.kind, id,
    update(t, actor, partner) {
      u.uTime.value = t;
      if (look.kind === 'core') { const beat = (t * (1.2 + .5 * Math.sin(t * .37))) % 1; u.uPulse.value = .1 + .5 * beat * beat; u.uOpacity.value = .35 + .6 * (1 - beat); }
      else if (look.kind === 'motes') mesh.rotation.y = t * 1.7;
      else if (look.kind === 'streak') u.uOpacity.value = .25 + .6 * Math.min(1, (actor.speedEst ?? 0) / 4 + .35);
      else if (look.kind === 'beam') {
        mesh.visible = !!partner; if (!partner) return;
        // A ribbon from chest to chest, in the actor root's own frame.
        _a.set(0, h * .55, 0); _b.copy(partner.root.position).sub(actor.root.position); _b.y += h * .55 * (partner.root.scale.y || 1);
        _b.applyAxisAngle(_a.set(0, 1, 0), -actor.root.rotation.y).divideScalar(actor.root.scale.x || 1);
        const len = _b.length(); mesh.position.set(0, h * .55, 0); mesh.scale.set(len, 1, .22 + .04 * Math.sin(t * 6)); mesh.rotation.set(0, Math.atan2(-_b.z, _b.x), Math.asin(Math.max(-1, Math.min(1, (_b.y - h * .55) / Math.max(.01, len)))), 'YZX');
      }
    },
    release() { mesh.userData.release(); } };
}
