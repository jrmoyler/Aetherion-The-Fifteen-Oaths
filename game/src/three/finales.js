// The finale: what a technique cast from the fifth slot adds to its own effect. One big solid event in the technique's
// element, a step below the Oath Ultimate in size and length:
//   gather     the ground darkens and its mark fills as the cast runs; pieces of the element rise round the caster to the hands
//   strike     the form of that element (finales-forms.js) comes up or down over the whole footprint as the blow lands
//   answers    a zone goes on striking once a second for three more seconds: every one of those is a lesser beat of the form
//   aftermath  what was thrown lies about, the mark stays on the ground, then both go
// All of it is lit solids and dark ground, so it stands on snow at noon and on the low tier without bloom.
// Stages are pooled by element, tier and number of stations, stay in the scene and are linked ahead of their first use;
// nothing is allocated while one runs.
import * as THREE from 'three';
import { guardEffects } from './fight-clarity.js';
import { combatFloor } from '../combat/surface.js';
import { createKit, ultTier, reducedTier } from './ultimates/kit.js';
import { FINALES, drawn, litterOf, hash, clamp, out } from './finales-forms.js';

const TAU = Math.PI * 2, LEAVE = .55, POOL = 2;
/** Per stage at its busiest: draws, triangles. finales.test.mjs holds every element to it. */
export const FINALE_BUDGET = Object.freeze({ low: { draws: 7, tris: 14000 }, medium: { draws: 8, tris: 18000 }, high: { draws: 8, tris: 18000 } });
export const finaleElement = (ab, fallback) => (FINALES[ab?.element] ? ab.element : FINALES[fallback] ? fallback : 'arcane');
const spread = (shape) => (shape === 'line' || shape === 'self' ? 3 : 1);

/** Where and when the blow lands, as the simulation has it (shared/sim/combat.js resolveAbility). Pure.
 * Stations: [metres ahead of `from`, metres to the side, size, seconds after the release]. */
export function finalePlan(ab, distance = 0) {
  const shape = ab.shape ?? 'zone', travel = ab.speed ? Math.min(1, distance / ab.speed) : .25, size = Math.min(1.15, Math.max(.5, .3 + .14 * (ab.radius ?? 3)));
  if (shape === 'line') { const range = ab.range ?? 12; return { shape, beats: 1, hold: 1.5, at: [.24, .56, .9].map((k, i) => [range * k, 0, .5 + .13 * i, Math.max(.08 * i, ab.speed ? Math.min(1, range * k / ab.speed) : 0)]) }; }
  if (shape === 'self') return { shape, beats: 1, hold: 1.6, at: [[4.1, 0, .52, .1], [1.3, 4.5, .46, .18], [1.3, -4.5, .46, .26]] };
  if (shape === 'summon') return { shape, beats: 1, hold: 1.5, at: [[3.4, 0, .58, .1]] };
  if (shape === 'zone') return { shape, beats: 4, hold: 3.75, at: [[distance, 0, size, travel]] };
  return { shape, beats: 1, hold: 1.5, at: [[distance, 0, Math.max(.6, size), travel]] };
}

function createStage(kit, element, stations) {
  const form = FINALES[element], low = kit.tier.detail === 0, group = new THREE.Group(), parts = {}, layers = []; group.visible = false; group.name = `Finale:${element}`;
  const add = (l) => { layers.push(l); group.add(l.mesh); return l; };
  const geo = (name) => kit.geo[name] ?? (kit.finaleGeo ??= {})[name] ?? (kit.finaleGeo[name] = drawn(name));
  for (const [name, [g, n, finish]] of Object.entries(form.parts)) { const l = parts[name] = add(kit.solid(element, geo(g), { ...finish, count: n * stations })); l.n = n; l.air = form.air?.[name]; }
  const lit = litterOf(form), pieces = low ? Math.ceil(lit.n * .7) : lit.n, litter = add(kit.solid(element, geo(lit.geo), { ...lit.finish, count: pieces }));
  const shades = [], scars = []; for (let i = 0; i < stations; i++) { shades.push(add(kit.shade(element, 1, .82))); scars.push(add(kit.disc(element, form.scar, 1))); scars[i].u.uB.value = 8; }
  const burst = low ? null : add(kit.motes(element, 'burst', 200, 5.5, 5, .4));
  for (const l of layers) { l.mesh.visible = true; if (l.u?.uFade) l.u.uFade.value = 0; }
  if (burst) burst.mesh.visible = false;

  const spots = Array.from({ length: stations }, () => ({ x: 0, y: 0, z: 0, yaw: 0, S: 1, due: 0, beat: -1 }));
  const s = { t: -9, g: 0, b: -9, n: 0, k: 0, one: false, last: false };
  let spot = spots[0], base = 0, sink = 0, puff = 0;
  /** Station space to the world, and away with it when the form leaves: what stands goes into the ground, what hangs shrinks or is drawn up again. */
  const place = (part, i, x, y, z, turn, w, h, d, tip = 0, roll = 0) => {
    const l = parts[part], S = spot.S, c = Math.cos(spot.yaw), n = Math.sin(spot.yaw), gone = l.air === true ? 1 - sink : 1;
    if (sink >= 1 || w * h * d < 1e-7) return l.place(base * l.n + i, 0, -900, 0, 0, .001, .001, .001);
    l.place(base * l.n + i, spot.x + (c * x + n * z) * S, spot.y + y * S + (l.air === 'up' ? 16 : l.air ? 0 : -9.5) * S * sink * sink, spot.z + (c * z - n * x) * S, spot.yaw + turn, w * S * gone, h * S * gone, d * S * gone, tip, roll);
  };
  const stage = {
    group, layers, element, live: false, since: 0,
    begin(o) {
      const { plan, from, yaw, cast, floor } = o; Object.assign(stage, { live: true, age: 0, cast: Math.max(.05, cast), plan, caster: o.caster, onBeat: o.onBeat, cutAt: null, struck: 0, since: ++begun });
      const c = Math.cos(yaw), n = Math.sin(yaw);
      plan.at.forEach(([ahead, side, size, delay], i) => { const p = spots[i], x = from.x + n * ahead + c * side, z = from.z + c * ahead - n * side; Object.assign(p, { x, z, y: floor(x, z, o.level), yaw, S: size, due: stage.cast + delay, beat: -1 }); });
      s.one = plan.beats < 2; stage.end = Math.max(...spots.map((p) => p.due)) + plan.hold; puff = 9; group.visible = true;
      spots.forEach((p, i) => { const r = p.S * 5; shades[i].mesh.position.set(p.x, p.y + .05, p.z); shades[i].mesh.scale.set(r * 1.45, 1, r * 1.45); scars[i].mesh.position.set(p.x, p.y + .08, p.z); scars[i].mesh.scale.set(r * 1.12, 1, r * 1.12); });
      stage.update(0);
    },
    /** Interrupted: before the release it all falls away at once, after it the blow is struck and stays. */
    drop() { if (stage.live && stage.cutAt == null && stage.age < stage.cast) stage.cutAt = stage.age; },
    stop() { stage.live = false; group.visible = false; stage.caster = stage.onBeat = null; },
    update(dt) {
      if (!stage.live) return false; stage.age += dt; const cut = stage.cutAt != null, age = cut ? stage.cutAt : stage.age, { cast, plan } = stage;
      const away = cut ? (stage.age - age) / .22 : (age - stage.end) / LEAVE; if (away > (cut ? 1 : 4)) { stage.stop(); return false; }
      sink = clamp(away); s.g = clamp(age / cast);
      const rest = cut ? 1 - sink : 1 - clamp((away - 2.2) / 1.6);
      for (base = 0; base < stations; base++) {
        spot = spots[base]; s.t = age - spot.due; s.n = s.t < 0 ? 0 : Math.min(plan.beats - 1, Math.floor(s.t)); s.b = s.t - s.n; s.last = s.n === plan.beats - 1 && !s.one && s.b > .4; s.k = s.n ? clamp(1 - s.b / .5) ** 2 : 0;
        const beat = s.t < 0 ? -1 : s.n; if (beat > spot.beat) { spot.beat = beat; stage.struck++; puff = 0; if (burst) { burst.mesh.visible = true; burst.mesh.position.set(spot.x, spot.y + .3, spot.z); burst.mesh.scale.setScalar(spot.S * (beat ? .7 : 1)); burst.u.uFade.value = 1; } stage.onBeat?.(beat, spot); }
        form.pose(place, s);
        const hit = out(s.t, .3), u = scars[base].u, v = shades[base].u;
        v.uTime.value = u.uTime.value = age; v.uGrow.value = Math.max(.7 * s.g, hit); v.uFade.value = rest; u.uFade.value = rest * Math.min(1, .35 + s.g); u.uA.value = s.t < 0 ? s.g * .98 : 0; u.uGrow.value = s.t < 0 ? .2 * s.g : 1.15 * hit;
      }
      if (burst) { puff += dt; burst.u.uTime.value = age; burst.u.uGrow.value = Math.min(1, puff / 1.1); if (puff > 1.1) burst.mesh.visible = false; }
      scatter(age, rest);
    },
  };
  /** The loose pieces: up from the ground round the caster and to the hands, along with the blow, out of it, and down to lie there. */
  function scatter(age, rest) {
    const { cast, plan } = stage, c = stage.caster?.position ?? spots[0], beats = plan.beats * stations;
    for (let i = 0; i < pieces; i++) {
      const p = spots[i % stations], turn = Math.floor(i / stations) % plan.beats, t = age - p.due - turn, a = i * 2.39996 + hash(i) * .8, size = lit.size * (.7 + .7 * hash(i + 3)) * (.55 + .45 * p.S);
      let x, y, z, spin = age * (2 + 3 * hash(i + 8)) + i, k = 1;
      if (t < 0) { // still with the caster, or on the way
        const g = s.g, o = a + age * (1.6 + 3.2 * g), r = 1.75 - 1.05 * g, hx = c.x + Math.sin(o) * r, hy = c.y + .1 + (.8 + .75 * hash(i + 5)) * out(g, 1), hz = c.z + Math.cos(o) * r, f = turn ? 0 : clamp((age - cast) / Math.max(.05, p.due - cast));
        k = (turn && age > cast ? 0 : .62) * clamp(g * 3 - hash(i + 2)); x = hx + (p.x - hx) * f; z = hz + (p.z - hz) * f; y = hy + (p.y + 1 - hy) * f + 4 * f * (1 - f);
      } else if (form.whirl) { const h = hash(i + 6), q = a + age * (5.5 - 2.5 * h), r = (1.1 + 3.2 * h) * p.S * (1 - .3 * sink), up = clamp(t / .6) * (1 - sink); x = p.x + Math.sin(q) * r; z = p.z + Math.cos(q) * r; y = p.y + .12 + up * (.6 + 5.8 * h) * p.S; if (sink >= 1) spin = i; }
      else { const d = .75 + .5 * hash(i + 1), f = Math.min(1, t / d), r = (1 + (2.4 + 2.4 * hash(i + 4)) * f) * p.S; x = p.x + Math.sin(a) * r; z = p.z + Math.cos(a) * r; y = p.y + size * .3 + 4 * f * (1 - f) * (1.8 + 2.6 * hash(i + 7)) * p.S; spin = spin - age * (2 + 3 * hash(i + 8)) + 7 * f; }
      k *= rest * (beats ? 1 : 0); litter.place(i, x, y, z, a + spin, size * Math.max(.001, k), size * Math.max(.001, k), size * Math.max(.001, k), spin * .8, t > 1.2 ? .4 : 0);
    }
  }
  return stage;
}
let begun = 0;

export function createFinales(ctx) {
  const kits = new Map(), pool = new Map(), root = new THREE.Group(); root.name = 'Finales'; ctx.scene.add(guardEffects(root));
  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const tierOf = (mine) => { const t = ultTier(ctx.quality?.name); return mine ? t : reducedTier(t); };
  const kitFor = (tier) => { let k = kits.get(tier); if (!k) kits.set(tier, k = createKit(tier)); return k; };
  const listOf = (element, stations, tier) => { const key = `${element}|${stations}|${tier}`; let l = pool.get(key); if (!l) pool.set(key, l = []); return l; };
  function build(element, stations, tier) { const stage = createStage(kitFor(tier), element, stations); root.add(stage.group); listOf(element, stations, tier).push(stage); try { ctx.render?.warm?.(stage.group, 4000)?.catch?.(() => {}); } catch { /* the gate links it when it is drawn */ } return stage; }
  function acquire(element, stations, tier) { const l = listOf(element, stations, tier); return l.find((x) => !x.live) ?? (l.length < POOL ? build(element, stations, tier) : l.reduce((a, b) => (a.since < b.since ? a : b))); }
  const floor = (x, z, y) => { try { const h = combatFloor(ctx.world, x, z, y); return Number.isFinite(h) && Math.abs(h - y) < 6 ? h : y; } catch { return y; } };
  const api = {
    /** Build and link one ahead of its first use. */
    prepare(ab, { local = true, element = null } = {}) { if (!ab) return; const e = finaleElement(ab, element), n = spread(ab.shape), tier = tierOf(local); if (!listOf(e, n, tier).length) build(e, n, tier); },
    /** `late`: seconds of the cast already gone (the module was still on its way). */
    cast(ab, opts = {}, late = 0) {
      const caster = opts.caster, from = opts.pos ?? caster?.position; if (!from) return null;
      const dir = opts.dir ?? { x: 0, z: 1 }, aim = opts.target ?? { x: from.x + dir.x * 6, y: from.y, z: from.z + dir.z * 6 }, aimed = ab.shape === 'zone' || ab.shape === 'projectile' || !ab.shape;
      const dx = aim.x - from.x, dz = aim.z - from.z, far = Math.hypot(dx, dz), yaw = aimed && far > .3 ? Math.atan2(dx, dz) : Math.atan2(dir.x, dir.z);
      const element = finaleElement(ab, opts.element), stage = acquire(element, spread(ab.shape), tierOf(!!opts.local));
      const calm = media?.matches || ctx.actors?.orbit?.reducedMotion;
      stage.begin({ plan: finalePlan(ab, aimed ? far : 0), from, yaw, level: aimed ? aim.y ?? from.y : from.y, cast: opts.castTime ?? ab.castTime ?? .3, floor, caster: caster ?? { position: from },
        onBeat: opts.local && !calm ? (n) => ctx.bus?.emit?.('camera:shake', { strength: n ? .16 : .38, duration: n ? .2 : .4 }) : null });
      if (late > 0) stage.update(late);
      const turn = stage.since; return { stage, stop() { if (stage.since === turn) stage.drop(); } };
    },
    update(dt) { for (const l of pool.values()) for (const x of l) if (x.live) x.update(dt); },
    stopAll() { for (const l of pool.values()) for (const x of l) x.stop(); },
    /** Context lost: everything is built again when asked for. */
    reset() { api.stopAll(); for (const l of pool.values()) for (const x of l) x.group.removeFromParent(); pool.clear(); for (const k of kits.values()) { for (const g of Object.values(k.finaleGeo ?? {})) g.dispose(); k.dispose(); } kits.clear(); },
    dispose() { api.reset(); root.removeFromParent(); },
    get activeCount() { let n = 0; for (const l of pool.values()) for (const x of l) if (x.live) n++; return n; },
    get stages() { return [...pool.values()].flat(); },
  };
  return api;
}
