// One rule for every effect in the game: the fight stays legible, the spectacle lives at its edges.
//
//   - light has a ceiling. No effect fragment leaves here brighter than uCap, and it is lowered by scaling, so a hot
//     cyan becomes a full cyan and not white;
//   - around the hero, the target, whoever is winding up a strike and the marks they paint on the ground, that ceiling
//     comes down and layers thin out: strongly in front of a body, a little behind it, so its outline survives;
//   - on an upright phone, which shows only the middle of a dome or a cloud, every layer is thinner;
//   - an effect dissolves before it reaches the lens, and a solid one (a summon, a falling rock) opens on the line
//     between the lens and the hero, and lets the foe behind it be made out.
//
// Away from the bodies nothing changes: a column, a dome or a storm keeps its full size and heat there.
//
// It is done once, in the last lines of each effect's own fragment shader, whatever wrote that shader. The bodies are a
// handful of uniforms shared by every guarded material, so a frame costs one small update and no extra pass, and the
// rule holds on the low tier, which has no post chain. Every root that holds effects is handed to guardEffects() once;
// what its pools add later is guarded when it is added.
import { FOE_RIM } from './char-material-rim.js';
import { AdditiveBlending, CustomBlending, NormalBlending, OneFactor, Vector2, Vector3, Vector4 } from 'three';

export const SLOTS = 7;
/** What each kind of body asks for: `thin` how far layers fade in front of it, `cap` the light allowed over it, `room` its margin in body widths. */
export const PROTECT = Object.freeze({
  hero: Object.freeze({ thin: .86, cap: .34, room: 1.15 }),
  target: Object.freeze({ thin: .74, cap: .46, room: 1.05 }),
  danger: Object.freeze({ thin: .8, cap: .42, room: 1.05 }),
  hound: Object.freeze({ thin: .96, cap: .32, room: 1.22 }),
  // Nothing hides a colossus, and its outline fills the view: were solids cut over it, every blow against it would strike unseen.
  titan: Object.freeze({ thin: .58, cap: .62, room: 1 }),
  mark: Object.freeze({ thin: .6, cap: .4, room: 1 }),
});
export const LIGHT_CAP = 2.7, TITAN = 4.2;

const body = Array.from({ length: SLOTS }, () => new Vector4(0, 0, -1, 0)), shape = Array.from({ length: SLOTS }, () => new Vector4(1, 1, 0, 9));
/** Shared by every guarded material. body: screen x, y (-1..1), view depth, projected half-thickness in metres; shape: 1/half width, 1/half height, thin, cap. */
export const clarity = { uFightBody: { value: body }, uFightShape: { value: shape }, uFightCount: { value: 0 }, uFightField: { value: new Vector2(1, 1) }, uFightLens: { value: new Vector2(1.2, 4) }, uFightCeiling: { value: LIGHT_CAP } };

const PARS = /* glsl */`
uniform vec4 uFightBody[${SLOTS}]; uniform vec4 uFightShape[${SLOTS}]; uniform int uFightCount; uniform vec2 uFightField, uFightLens; uniform float uFightCeiling;
// x: how much of a layer stays; y: the light it may give; z: how open a solid in front of the hero is cut.
vec3 fightGuard() {
  float z = 1. / max(gl_FragCoord.w, 1e-5), cap = uFightCeiling, thin = smoothstep(uFightLens.x, uFightLens.y, z), solid = smoothstep(uFightLens.x * .8, uFightLens.x * 1.8, z);
  vec2 p = gl_FragCoord.xy / uFightField * 2. - 1.;
  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= uFightCount) break;
    vec4 b = uFightBody[i], s = uFightShape[i]; vec2 d2 = (p - b.xy) * s.xy; float d = length(d2);
    if (d > 3.2) continue;
    float over = 1. - smoothstep(.7, 1.7, d), near = 1. - smoothstep(1., 3.2, d), front = smoothstep(-.9, .5, b.z - z);
    thin *= 1. - s.z * over * mix(.42, 1., front);
    cap = min(cap, mix(uFightCeiling, mix(s.w * 1.7, s.w, front), over * .72 + near * .28));
    if (i == 0) solid = min(solid, mix(1., smoothstep(.75, 1.5, d), step(z, b.z + .15)));   // also what stands on the very spot he does
    else if (s.z > .61) {
      // Let a solid cross behind a body, never through its visible face. The old
      // one-metre gap left a solid centred on the victim entirely opaque.
      float cover = 1. - smoothstep(b.z + .15, b.z + b.w + .35, z);
      solid = min(solid, mix(1., smoothstep(.82, 1.28, d), cover));
      thin *= 1. - cover * over * s.z;
    }
  }
  if (uFightField.x < uFightField.y) thin *= .62;   // an upright screen looks out from inside what a wide one sees whole
  return vec3(thin, cap, solid);
}`;
// How a material puts its light on the screen decides what "less of it" means.
const TAILS = {
  add: 'gl_FragColor.rgb *= g.x * min(1., g.y / max(l * gl_FragColor.a, 1e-4));',
  glow: 'gl_FragColor *= g.x * min(1., g.y / max(l, 1e-4));',
  // A status is worn: its mark stands on the very body the rule clears, so its own shader says how much of it stays (fightKeep).
  worn: 'gl_FragColor *= mix(g.x, 1., fightKeep) * min(1., mix(g.y, max(g.y, .9), fightKeep) / max(l, 1e-4));',
  veil: 'gl_FragColor.rgb *= min(1., g.y / max(l, 1e-4)); gl_FragColor.a *= g.x * mix(g.x, 1., smoothstep(.03, .22, l));',   // black smoke hides a black hound: it thins twice
  // Ground treatment lies under the feet and covers nobody: thinned like a veil it leaves a pale hole round every body.
  ground: 'gl_FragColor.rgb *= min(1., g.y / max(l, 1e-4)); gl_FragColor.a *= mix(1., g.x, .25);',
  // A thrown or swung solid is there for a third of a second and is the thing to look at: it opens a little, not away.
  brief: 'if (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= mix(.62, 1., g.z)) discard;',
  // So is the cut of a blade: torn sheet, over in a quarter of a second, and it is at the bodies or nowhere.
  cut: 'gl_FragColor.rgb *= min(1., max(g.y, 1.1) / max(l, 1e-4)); gl_FragColor.a *= mix(.58, 1., g.x);',
  solid: 'if (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= g.z) discard; gl_FragColor.rgb *= min(1., max(g.y, .8) / max(l, 1e-4));',
};
/** Which of the seven a material is, or null when the rule has no business with it. */
export function tailOf(material) {
  if (!material || material.isShadowMaterial || material.isMeshDepthMaterial || material.colorWrite === false) return null;
  if (material.userData?.fightGround && material.transparent) return 'ground';
  if (material.userData?.fightWorn) return 'worn';
  if (material.blending === AdditiveBlending) return material.premultipliedAlpha ? 'glow' : 'add';
  if (material.blending === CustomBlending) return material.blendSrc === OneFactor ? 'glow' : 'veil';
  if (material.blending !== NormalBlending) return null;
  return material.transparent ? (material.premultipliedAlpha ? 'glow' : material.userData?.fightBrief ? 'cut' : 'veil') : material.userData?.fightBrief ? 'brief' : 'solid';
}
const MAIN = /void\s+main\s*\(\s*(?:void)?\s*\)/;
/** Pure: the guarded fragment shader, or null when it cannot be one (no main, a second render target, already guarded). */
export function guardFragment(source, tail) {
  if (!TAILS[tail] || !MAIN.test(source) || !source.includes('gl_FragColor') && !source.includes('#include <opaque_fragment>') || source.includes('fightGuard')) return null;
  return `${source.replace(MAIN, `${PARS}\nvoid fightMain()`)}
uniform float uFightKeep;
void main() { fightMain(); vec3 g = fightGuard(); g.xz *= vec2(uFightKeep, smoothstep(.3, .95, uFightKeep)); float l = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); ${TAILS[tail]}${tail === 'ground' ? ' gl_FragColor.a *= mix(.4, 1., uFightKeep);' : ''} }`;
}

// The source packs draw steam, mist, smoke and dust with one sprite: a soft disc with a little noise on its rim. Grey, lit by
// nothing and a metre wide, it is a ball of cotton. Here the disc is pulled out along one way and eaten through from inside.
const COTTON = 'float n = fbm3(vec3(c * 1.6, vSeed * 21.0 + uTime * 0.25));\n      return smoothstep(1.0, 0.05, d + n * 0.42) * 0.9;';
const TORN = `vec2 w = c + .24 * sin(c.yx * 3.3 + vSeed * vec2(41., 73.)); float n = fbm3(vec3(w.x * 1.25, w.y * 3., vSeed * 21. + uTime * .25));
      return smoothstep(.03, .55, (1. - length(w * vec2(.92, 1.3))) * .95 + n * .85 - .16 - .22 * vT) * smoothstep(1., .72, d) * .9;`;
export const tearSmoke = (source) => source.replace(COTTON, TORN);

/** How much of this one effect stays, 0..1: an older zone steps back for a newer one laid over it (zone-overlap.js). */
export const keepOf = (material) => (material.userData.fightKeep ??= { value: 1 });
// By identity, not by userData: a clone copies userData and leaves the hook behind.
const guarded = new WeakSet();
export function guardMaterial(material) {
  if (!material || guarded.has(material) || !tailOf(material)) return false;
  guarded.add(material);
  const hook = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    hook.call(this, shader, renderer);
    const source = guardFragment(tearSmoke(shader.fragmentShader), tailOf(this));
    if (!source) return;
    shader.fragmentShader = source; Object.assign(shader.uniforms, clarity);
    shader.uniforms.uFightKeep = keepOf(this);
  };
  // The default key is the text of the hook, which is now this one for everybody: keep what the material had.
  const own = key === Object.getPrototypeOf(material).customProgramCacheKey ? () => hook.toString() : () => key.call(material);
  material.customProgramCacheKey = () => `${own()}|fight-9:${tailOf(material)}`;
  material.needsUpdate = true;
  return true;
}

const DISTORTION = 1 << 2;
/** Everything under `root`, and whatever is added to it later. */
export function guardEffects(root) {
  root.traverse((node) => {
    if (node.material && node.layers.mask !== DISTORTION) for (const material of [].concat(node.material)) guardMaterial(material);
    if (node.userData.fightGuarded) return;
    node.userData.fightGuarded = true; node.addEventListener('childadded', added);
  });
  return root;
}
function added({ child }) { guardEffects(child); }

const _v = new Vector3(), _top = new Vector3();
/** Put one body in a slot. at: its feet; height, radius in metres. Returns false when it is behind the lens. */
export function placeBody(i, camera, x, y, z, height, radius, rule, flat = false) {
  _v.set(x, y + (flat ? 0 : height * .52), z).applyMatrix4(camera.matrixWorldInverse);
  const depth = -_v.z; if (depth < .4) return false;
  const e = camera.projectionMatrix.elements, sx = e[0] / depth, sy = e[5] / depth;
  body[i].set(_v.x * sx, _v.y * sy, depth, radius);
  // A mark lies on the ground: as tall on the screen as the slope of the view makes it.
  const tall = flat ? radius * Math.max(.12, Math.abs(_top.set(0, 1, 0).transformDirection(camera.matrixWorldInverse).z)) : height * .5 * rule.room;
  shape[i].set(1 / Math.max(.02, radius * rule.room * sx), 1 / Math.max(.02, tall * sy), rule.thin, rule.cap);
  return true;
}

/** Call once a frame, after the camera has moved. `field`: pixels of the target the scene is drawn into. */
export function createFightClarity(ctx) {
  const found = [], marks = []; let scan = 0;
  const size = new Vector2();
  function update(dt) {
    const camera = ctx.camera, actors = ctx.actors, hero = actors?.player;
    const field = ctx.postprocessing?.enabled !== false && ctx.postprocessing?.field ? ctx.postprocessing.field : ctx.renderer?.getDrawingBufferSize(size) ?? size.set(1, 1);
    clarity.uFightField.value.copy(field);
    if (!hero?.position || ctx.cinematicActive) { clarity.uFightCount.value = 0; clarity.uFightLens.value.set(.6, 2.4); return; }
    camera.updateMatrixWorld();
    const p = hero.position, boom = Math.hypot(camera.position.x - p.x, camera.position.y - p.y - 1.2, camera.position.z - p.z);
    // Glass balls and curtains go before they are half-way to the hero, whatever the boom's length.
    clarity.uFightLens.value.set(Math.min(1.2, boom * .22), Math.max(1.6, Math.min(5.5, boom * .72)));
    // Foes wear a rim while a fight is on: by day for what stands in dark smoke, at night much more.
    const rim = FOE_RIM.cmFoeRim.value, wantRim = found.length ? .22 + .2 * (ctx.render?.dark ?? 0) : 0; rim.w += (wantRim - rim.w) * (1 - Math.exp(-3 * dt));
    let n = 0;
    const put = (x, y, z, h, r, rule, flat) => { if (n < SLOTS && placeBody(n, camera, x, y, z, h, r, rule, flat)) n++; };
    const tallOf = (a) => (a.body?.height ?? a.height ?? 1.8) * (a.root?.scale?.y ?? 1), wideOf = (a, h) => Math.max(.42, Math.min(h * .42, (a.body?.radius ?? a.radius ?? .45) * (a.root?.scale?.x ?? 1)));
    const h = tallOf(hero); put(p.x, p.y, p.z, h, .55, PROTECT.hero);
    if (!n) { clarity.uFightCount.value = 0; return; }   // the hero is slot 0 or there is no fight to keep legible
    // Who matters: the target, then whoever is winding up, nearest first.
    if ((scan -= dt) <= 0) {
      scan = .15; found.length = marks.length = 0;
      const target = ctx.combat?.target, now = (ctx.gameplayNow?.() ?? performance.now()) / 1000;
      actors.forEach?.((a) => {
        if (a === hero || a.kind !== 'mob' || a.alive === false || !a.position) return;
        const d = Math.hypot(a.position.x - p.x, a.position.z - p.z); if (d > 40) return;
        const mine = a.id === target, danger = a.creature?.role === 'boss' || d < 25 && tallOf(a) > 3 || (a.strikeUntil ?? 0) > now;   // a giant is a danger whatever its rank
        const hound = a.creature?.archetype === 'hound' || a.model === 'hound';
        if (mine || danger || d < 5 || (hound && d < 14)) found.push({ a, mine, hound, rank: mine ? 0 : danger ? 10 + d : 60 + d });
      });
      found.sort((a, b) => a.rank - b.rank);
      for (const o of ctx.scene?.children ?? []) if (o.isMesh && /-windup$/.test(o.name)) { o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); marks.push(o); }
    }
    for (const { a, mine, hound } of found) {
      if (n >= SLOTS - Math.min(2, marks.length)) break;
      if (a.alive === false) continue;
      const t = tallOf(a);
      // Quadrupeds present their long axis broadside. A humanoid capsule leaves
      // both muzzle and tail outside the clearing when the animal turns.
      const width = hound ? Math.max(wideOf(a, t), t * 1.04) : wideOf(a, t);
      put(a.position.x, a.position.y, a.position.z, t, width, hound ? PROTECT.hound : t > TITAN ? PROTECT.titan : mine ? PROTECT.target : PROTECT.danger);
    }
    for (const m of marks) { const s = m.geometry.boundingSphere; if (m.parent && s) put(s.center.x, s.center.y, s.center.z, 0, Math.min(6, s.radius), PROTECT.mark, true); }
    clarity.uFightCount.value = n;
  }
  const stop = ctx.addUpdate?.(update, 58);
  return { update, dispose() { stop?.(); clarity.uFightCount.value = 0; FOE_RIM.cmFoeRim.value.w = 0; } };
}
