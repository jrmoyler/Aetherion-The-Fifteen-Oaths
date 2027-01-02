// What a piece of matter does when an element wakes it (shared/meetings.js), and what an Oath's rite does to its anchor.
// Thirteen answers, told apart by what they draw on the ground and by how their pieces travel; the pieces themselves are the
// waking element's own (matrix-forms.js), so colour never has to say it alone. An answer that holds foes has a toothed
// rim, one that helps friends a smooth double one, and the rim's outer edge is the edge the simulation uses.
// Each is one mesh of two draws, kept and used again; the ground under it is a small grid of heights, so it lies on a hill.
import { Vector4 } from 'three';
import { MATTER, MEET } from '../../../shared/meetings.js';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { guardEffects } from './fight-clarity.js';
import { fxKey } from './fx-palette.js';
import { fieldMesh } from './matrix-forms.js';

const TAU = Math.PI * 2, { sin, cos, floor, max, min, hypot } = Math, R = MEET.r, GRID = 7, SPAN = 4.5;
const AT_ONCE = new Set(['H', 'T', 'P', 'U']);
/** How far each answer reaches on the ground. */
export const reachOf = (kind) => kind === 'S' ? MEET.screen : RITES[kind]?.r ?? R;
// The ways a stroke or a piece can travel; the second number of a deed is its place in the queue, 0 to 1.
const CREEP = 1, WIND = 2, SURGE = 3, RACE = 4, SWEEP = 5, TICK = 6, CLOSE = 8, OPEN = 9, RISE = 10, SLUMP = 11, SLAM = 12, TOWER = 13, GUARD = 14, FLUNG = 15, HELIX = 16;

const polar = (a, r) => [cos(a) * r, sin(a) * r];
const arc = (from, to, r, n = max(2, Math.ceil(Math.abs(to - from) * (typeof r === 'function' ? R : r) / .3))) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = from + (to - from) * t; return polar(a, typeof r === 'function' ? r(t) : r); });
const spoke = (a, r0, r1, n = max(2, Math.ceil(Math.abs(r1 - r0) / .35))) => Array.from({ length: n + 1 }, (_, i) => polar(a, r0 + (r1 - r0) * i / n));
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n * TAU));
const around = (n, r, size, more = {}) => each(n, (i, a) => ({ a: a + .2, r: r / R, size: typeof size === 'function' ? size(i) : size, lean: 0, ...(typeof more === 'function' ? more(i) : more) }));
const swell = (k) => (t) => sin(t * Math.PI) ** .7 * k; // a stroke that tapers to both ends
const comet = (k) => (t) => t ** 1.4 * k + .004; // and one with a head

/** The rim. A bed of light lies just inside it, so the ground it covers is told from the ground it does not. */
function rim(s, r, foe) {
  s(arc(0, TAU, r - .05), .05, { bright: 1 });
  s(arc(0, TAU, r * .84), r * .16, { bright: .4, alpha: .3, edge: 0 });
  if (foe) each(28, (i, a) => s(spoke(a, r - .08, r - (i % 2 ? .24 : .42), 2), (t) => .05 * (1 - t) + .004, { bright: .85 }));
  else s(arc(0, TAU, r - .2), .018, { bright: .8 });
}
const PLANS = {
  // A close palisade, each post shouldering the next: the one answer that is a wall.
  S: { places: around(18, MEET.screen - .1, (i) => 1.35 + i % 3 * .16, (i) => ({ deed: [GUARD, i % 2 * .5] })), marks(s) { rim(s, MEET.screen, false); each(18, (i, a) => s(arc(a + .2 - .13, a + .2 + .13, MEET.screen - .34), .05, { bright: .8 })); } },
  // Heavy waves creeping in from the edge, and what rides them leans back against the pull.
  L: { foe: true, places: around(12, R * .96, (i) => .55 + i % 2 * .2, (i) => ({ lean: -.5, deed: [CREEP, i % 3 / 3] })), marks(s) { for (let k = 0; k < 3; k++) s(Array.from({ length: 97 }, (_, i) => { const a = i / 96 * TAU; return polar(a, R * .93 + sin(a * 9 + k * 2) * .13); }), .1 - k * .01, { phase: k, deed: [CREEP, k / 3] }); } },
  // Claws that close over whoever stands inside.
  H: { foe: true, places: around(9, R * .62, 1.7, { lean: .62 }), marks(s) { each(9, (i, a) => s(Array.from({ length: 11 }, (_, k) => polar(a + .2 + sin(k / 10 * 3) * .22, R * .97 - k / 10 * R * .72)), (t) => .2 * (1 - t) ** .8 + .012, { phase: i, deed: [CLOSE, 0] })); } },
  // One heavy bar across another, dropped at once and dead still.
  T: { foe: true, still: 0, places: each(4, (i, a) => [.3, .62, .92].map((r, k) => ({ a: a + Math.PI / 4, r, size: 1.5 - k * .3, lean: 0, deed: [SLAM, 0] }))).flat(), marks(s) { for (const a of [Math.PI / 4, Math.PI * 3 / 4]) for (const o of [-.17, .17]) s(spoke(a, -R * .96, R * .96).map(([x, z]) => [x - sin(a) * o, z + cos(a) * o]), .085); s([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [-.5, -.5]].map(([x, z]) => [x * 2.1, z * 2.1]), .07); } },
  // Arrowheads driven out from the middle.
  P: { foe: true, places: around(8, R * .95, .95, (i) => ({ lean: -.45, deed: [SURGE, i % 2 * .5] })), marks(s) { for (let w = 0; w < 3; w++) each(8, (i, a) => s([polar(a - .24, R * .8), polar(a - .12, R * .87), polar(a, R * .95), polar(a + .12, R * .87), polar(a + .24, R * .8)], (t) => .04 + sin(t * Math.PI) * .09, { phase: i, deed: [SURGE, w / 3] })); } },
  // Arms winding down into the middle.
  U: { foe: true, places: around(10, R * .95, .8, (i) => ({ lean: .5, deed: [WIND, i / 10] })), marks(s) { each(5, (i, a) => s(arc(a, a + 2.3, (t) => R * (.95 - .87 * t), 22), (t) => .15 * (1 - t) ** .7 + .015, { phase: i, deed: [RACE, 0] })); for (let w = 0; w < 2; w++) each(5, (i, a) => s([polar(a - .2, R * .97), polar(a, R * .84), polar(a + .2, R * .97)], (t) => .03 + sin(t * Math.PI) * .09, { deed: [WIND, w / 2] })); } },
  // Cracks out to a rim that no longer holds, and pieces that sag where they stand.
  K: { foe: true, places: around(11, R * .78, (i) => 1.15 + i % 3 * .25, (i) => ({ lean: -.3, deed: [SLUMP, i / 11] })), marks(s) { each(7, (i, a) => { const jag = (k) => a + .4 + (k % 2 ? 1 : -1) * .11 * (1 + i % 3 * .3); s(Array.from({ length: 9 }, (_, k) => polar(jag(k), .25 + k / 8 * (R * .93 - .25))), (t) => .1 * (1 - t) + .02, { deed: [OPEN, 0] }); s([polar(jag(4), R * .52), polar(jag(4) + .2, R * .63), polar(jag(4) + .16, R * .76)], (t) => .05 * (1 - t) + .01, { deed: [OPEN, 0] }); }); } },
  // Petals opening round plain crosses, and small pieces lifting off all over the ground.
  M: { places: each(14, (i) => ({ a: i * 2.4, r: .25 + i % 5 * .17, size: .85, lean: 0, deed: [RISE, i / 14] })), marks(s) { each(6, (i, a) => { for (const d of [-1, 1]) s(Array.from({ length: 13 }, (_, k) => { const t = k / 12; return polar(a + d * sin(t * Math.PI) * .36, 1.15 + t * (R * .9 - 1.15)); }), swell(.1), { phase: i, deed: [OPEN, 0] }); }); each(6, (i, a) => { const [x, z] = polar(a, R * .58); for (const q of [[1, 0], [0, 1]]) s([-.5, .5].map((d) => [x + q[0] * d, z + q[1] * d]), .17, { bright: 1, deed: [OPEN, 0] }); }); } },
  // Long strokes racing round the edge with their heads down.
  Q: { places: around(6, R * .8, 1.05, (i) => ({ lean: .2, deed: [RACE, 0] })), marks(s) { for (const [r, n, l, w] of [[.89, 3, 1.5, .22], [.66, 3, 1.2, .19], [.43, 2, 1.6, .15]]) each(n, (i, a) => s(arc(a + r * 5, a + r * 5 + l, R * r), comet(w), { phase: i, deed: [RACE, 0] })); } },
  // A star driven up from the middle, its towers swelling on a slow beat.
  G: { places: [...around(5, R * .45, 1.9, { deed: [TOWER, 0] }), ...around(5, R * .9, .7, { deed: [TOWER, .4], small: true })], marks(s) { const p = each(10, (i, a) => polar(a + .2, i % 2 ? R * .36 : R * .93)); s([...p, p[0], p[1]].flatMap((q, i, l) => l[i + 1] ? [0, .25, .5, .75].map((t) => [q[0] + (l[i + 1][0] - q[0]) * t, q[1] + (l[i + 1][1] - q[1]) * t]) : [q]), .075, { deed: [OPEN, 0] }); each(5, (i, a) => s(spoke(a + .2, .5, R * .85), (t) => .15 * (1 - t) + .01, { deed: [OPEN, 0] })); } },
  // Two long arms going round like a broom, with the ground combed clean behind them.
  C: { places: [0, 1].flatMap((h) => [.3, .55, .8].map((r) => ({ a: h * Math.PI, r, size: .9 + r * .5, lean: 0, deed: [SWEEP, 0] }))), marks(s) { for (const h of [0, Math.PI]) { s(spoke(h, .3, R * .96), .17, { deed: [SWEEP, 0] }); for (let k = 0; k < 7; k++) s(arc(h - .08, h - .75 - k * .07, R * (.2 + k * .12)), (t) => .075 * (1 - t) + .008, { bright: .75, deed: [SWEEP, 0] }); } } },
  // Shields overlapping like scales, set on the rim itself and breathing together.
  W: { places: around(10, R * .95, 1.15, { lean: -.08, deed: [GUARD, 0] }), marks(s) { for (const [r, o, n] of [[.9, 0, 10], [.72, .5, 10]]) each(n, (i, a) => s(Array.from({ length: 13 }, (_, k) => { const t = k / 12 * 2 - 1; return polar(a + .2 + (o + t * .5) * TAU / n, R * r - R * .2 * t * t); }), .06, { phase: i })); } },
  // A dial whose hand runs ahead of the hour.
  D: { places: around(4, R * .84, 1.1), marks(s) { each(24, (i, a) => s(spoke(a + .2, R * .94, R * (i % 6 ? .87 : .74), 2), i % 6 ? .05 : .12)); s(arc(0, TAU, 1.05), .05); s(spoke(.2, 1.1, R * .84), (t) => .2 * (1 - t) + .04, { deed: [TICK, 0] }); s(spoke(1.9, 1.1, R * .56), (t) => .28 * (1 - t) + .05, { deed: [TICK, 1] }); } },
};
/** An anchor standing up, an anchor breaking, and a trial won: the Oath's matter and nothing else. */
const RITES = {
  raise: { r: 1.5, life: 1.7, places: [{ a: 0, r: .001, size: 2.6, lean: 0, wave: 2 }, ...around(7, 1.1, (i) => .9 + i * .16, (i) => ({ lean: .18, wave: i * .3 }))], marks(s) { s(arc(0, TAU, 1.45), .05); each(4, (i, a) => s(arc(a, a + 1.9, (t) => 1.35 - t * 1.15, 14), swell(.07), { deed: [CLOSE, 0] })); } },
  break: { r: 2.6, life: 1.5, places: [...around(9, 1, (i) => .6 + i % 3 * .22, (i) => ({ deed: [FLUNG, i % 4 / 4] })), ...around(7, .5, .4, (i) => ({ small: true, deed: [FLUNG, .3 + i % 3 * .3] }))], marks(s) { each(8, (i, a) => s(Array.from({ length: 6 }, (_, k) => polar(a + (k % 2 ? .13 : -.1), .2 + k / 5 * (i % 2 ? 1.6 : 2.35))), (t) => .11 * (1 - t) + .008, { deed: [OPEN, 0] })); } },
  won: { r: 2.2, life: 2.8, places: each(12, (i) => ({ a: 0, r: 1.5 / R, size: .6 + i % 3 * .1, lean: 0, deed: [HELIX, i / 12] })), marks(s) { s(arc(0, TAU, 2.15), .05); each(12, (i, a) => s(spoke(a, 1, i % 3 ? 1.55 : 2), swell(.07), { deed: [OPEN, 0] })); each(3, (i, a) => s(arc(a, a + 1.6, 1.75), comet(.08), { deed: [RACE, 0] })); } },
};
export const PLAN_KINDS = Object.freeze([...Object.keys(PLANS), ...Object.keys(RITES)]);
const planOf = (kind) => PLANS[kind] ?? RITES[kind];

// The journeys, written into the school's own vertex shader so that flame still licks and water still swells on the way.
const DEEDS = `
    float live = 1., rise = 0., bend = 0., far = 1.; vec2 q = mix(p.xz, f.xz, piece), from = q;
    { float c = deed.x, k = deed.y, open = clamp((age - born) / .5, 0., 1.); open = 1. - pow(1. - open, 3.);
      if (c > .5 && c < 1.5) { k = fract(k + t * .2); far = 1. - k * .8; live = smoothstep(0., .12, k) * smoothstep(1., .75, k); }
      else if (c < 2.5 && c > .5) { k = fract(k + t * .75); far = 1. - k * .9; bend = k * 1.9; live = smoothstep(0., .1, k) * smoothstep(1., .8, k); }
      else if (c < 3.5 && c > .5) { k = fract(k + t * .95); far = .12 + .88 * (1. - pow(1. - k, 2.)); live = smoothstep(0., .1, k) * smoothstep(1., .8, k); }
      else if (c < 4.5 && c > .5) bend = t * 2.3;
      else if (c < 5.5 && c > .5) bend = t * 1.25;
      else if (c < 6.5 && c > .5) { float s = t * mix(5., 1.25, k); bend = (floor(s) + smoothstep(0., .3, fract(s))) * .2618; }
      else if (c > 7.5 && c < 8.5) { float r = length(q); far = mix(reach / max(r, .01), 1., open); }
      else if (c > 7.5 && c < 9.5) far = open;
      else if (c > 7.5 && c < 10.5) { k = fract(k + t * .42); rise = k * 2.1; live = smoothstep(0., .15, k) * (1. - k * k); }
      else if (c > 7.5 && c < 11.5) { float s = smoothstep(.1, .9, .5 + .5 * sin(t * 2.6 + k * 40.)); p.y *= mix(1., .42, s); p.xz += normalize(f.xz + .001) * h * s * .35; }
      else if (c > 7.5 && c < 12.5) { float s = clamp(age / .13, 0., 1.); rise = (1. - s * s) * 3.; grow = 1.; }
      else if (c > 7.5 && c < 13.5) { float s = .5 + .5 * sin(t * 3. - k * 7.); p.y *= 1. + .32 * s; flash += s * .18; }
      else if (c > 7.5 && c < 14.5) { float s = sin(t * 1.8 + k * 6.2832); rise = .05 + .05 * s; }
      else if (c > 7.5 && c < 15.5) { float s = min(age, 1.3), d = 3.2 * (1. - exp(-s * 2.6)) * (.6 + k * .7) * mix(.4, 1., step(.5, still)); far = 1. + d / max(.3, length(q)); rise = max(0., s * (3.2 + k * 2.4) - 6.4 * s * s + .1) * mix(.4, 1., step(.5, still)); float o = s * (5. + k * 6.) * step(.5, still), co = cos(o), so = sin(o); p.yz = mat2(co, so, -so, co) * p.yz; live = smoothstep(1.3, .8, age); grow = 1.; }
      else if (c > 7.5) { k = fract(k + t * .4); bend = k * 7.5; rise = k * 2.9; far = 1. - .45 * k; live = smoothstep(0., .12, k) * smoothstep(1., .7, k); } }
    { float cb = cos(bend), sb = sin(bend); mat2 m = mat2(cb, sb, -sb, cb); q = m * q * far; if (piece > .5) p.xz = m * p.xz; }
    f.y += groundAt(q) + rise;
    if (piece > .5) { f.xz = q; p *= live; } else p.xz = q;
    { vec2 d = q - blow.xy; float s = exp(-dot(d, d) * blow.w) * exp(-blow.z * 4.5); p.y *= 1. + s * .55 * piece; flash += s * .8; } // the post that took a bolt answers it
    `;
const LAND = `
  attribute vec2 deed; uniform float hill[${GRID * GRID}], reach; uniform vec4 blow;
  float groundAt(vec2 at) { vec2 g = clamp((at / ${SPAN.toFixed(1)} * .5 + .5) * ${(GRID - 1).toFixed(1)}, 0., ${(GRID - 1.001).toFixed(3)}), i = floor(g), w = g - i; int n = int(i.x) + int(i.y) * ${GRID};
    return mix(mix(hill[n], hill[n + 1], w.x), mix(hill[n + ${GRID}], hill[n + ${GRID + 1}], w.x), w.y); }
  void main() {`;
/** The school's shader with the journeys in it. Pure, so a test can see that every seam was found. */
export function travelling(source) {
  const seams = [['void main() {', LAND], ['p = f + p * mix(1., grow, piece);', DEEDS + 'p = f + p * mix(1., grow, piece);'], ['veil = facet.w *', 'veil = live * facet.w *']];
  for (const [seam, by] of seams) { if (source.split(seam).length !== 2) throw new Error(`meeting-fx: no seam "${seam}"`); source = source.replace(seam, () => by); }
  return source;
}

/** One answer's mesh, flat until it is laid on ground. */
export function answerMesh(kind, element, { detail = 1, reduced = false } = {}) {
  const plan = planOf(kind), r = reachOf(kind), school = fxKey(element, element);
  const mesh = fieldMesh({ id: `meet/${kind}/${element}`, family: 'meeting' }, school, { radius: R, detail, reduced, own: { places: plan.places, marks: (s) => { if (PLANS[kind] && kind !== 'S') rim(s, R, plan.foe); plan.marks(s); } }, gap: .25 });
  const { uniforms } = mesh.material[0]; Object.assign(uniforms, { hill: { value: new Float32Array(GRID * GRID) }, reach: { value: r }, blow: { value: new Vector4(0, 0, 9, 1) } });
  if (plan.still === 0) uniforms.still.value = 0; // a stop is the one answer in which nothing moves
  for (const m of mesh.material) m.vertexShader = travelling(m.vertexShader);
  return mesh;
}

export function createMeetingFx(ctx, root = ctx.scene) {
  const low = ctx.quality?.name === 'low', KEEP = low ? 6 : 12, reduced = () => !!ctx.actors?.orbit?.reducedMotion;
  const pool = [], active = new Map(); let gone = false, rites = 0;
  function take(kind, element) {
    const calm = reduced(); let item = pool.find((i) => !i.id && i.kind === kind && i.element === element && i.calm === calm);
    if (!item) {
      const spare = pool.length >= KEEP ? pool.filter((i) => !i.id).sort((a, b) => a.used - b.used)[0] : null; if (spare) drop(spare);
      item = { kind, element, calm, mesh: answerMesh(kind, element, { detail: low ? .4 : 1, reduced: calm }), id: null, used: 0 }; item.mesh.visible = false; item.u = item.mesh.material[0].uniforms; root.add(guardEffects(item.mesh)); pool.push(item);
    }
    return item;
  }
  function drop(item) { item.mesh.removeFromParent(); item.mesh.geometry.dispose(); for (const m of item.mesh.material) m.dispose(); pool.splice(pool.indexOf(item), 1); if (item.id) active.delete(item.id); }
  function lay(item, id, x, z, life) {
    const { mesh, u } = item, y = ctx.world?.heightAt?.(x, z) ?? 0; mesh.position.set(x, Number.isFinite(y) ? y : 0, z);
    for (let i = 0; i < GRID * GRID; i++) { const h = ctx.world?.heightAt?.(x + ((i % GRID) / (GRID - 1) * 2 - 1) * SPAN, z + (floor(i / GRID) / (GRID - 1) * 2 - 1) * SPAN); u.hill.value[i] = Number.isFinite(h) ? max(-3, min(3, h - mesh.position.y)) : 0; }
    u.age.value = 0; u.beat.value = 0; u.opacity.value = 1; u.blow.value.z = 9; mesh.visible = true; Object.assign(item, { id, life, age: 0, used: performance.now() }); active.set(id, item);
  }
  /** The answer of the piece `e`: from its event, or from its state for whoever comes late. Told twice it goes on as it was. */
  function meet(e) {
    const el = MATTER[e.el]?.element; if (gone || !el || !PLANS[e.kind]) return null;
    const was = active.get(e.id); if (was?.kind === e.kind && was.element === el) return was; if (was) free(was);
    const item = take(e.kind, el); lay(item, e.id, e.x, e.z, (AT_ONCE.has(e.kind) ? MEET.brief : MEET.life) / 1000); return item;
  }
  function free(item) { active.delete(item.id); item.id = null; item.mesh.visible = false; }
  /** A bolt the screen took: the posts where it struck answer, and its matter flies there. The event names the screen and not the
   * place, so that is taken to be the side of the nearest foe outside it; with none in sight the whole ring answers. */
  function stop(e) {
    const item = active.get(e.id); if (item?.kind !== 'S') return; const { x: cx, z: cz } = item.mesh.position; let near = 40, dx = 0, dz = 0;
    ctx.actors?.forEach?.((a) => { if (a.kind !== 'mob' || a.alive === false) return; const d = hypot(a.position.x - cx, a.position.z - cz); if (d > MEET.screen && d < near) { near = d; dx = (a.position.x - cx) / d; dz = (a.position.z - cz) / d; } });
    const r = MEET.screen - .1, x = cx + dx * r, z = cz + dz * r; item.u.blow.value.set(dx * r, dz * r, 0, near < 40 ? 1.1 : 0);
    if (near < 40) ctx.vfx?.impact?.(item.element, { x, y: (ctx.world?.heightAt?.(x, z) ?? 0) + .9, z }, .45);
  }
  /** The answer is over: what is left of it goes in a third of a second. */
  function end(id) { const item = active.get(id); if (item) item.life = min(item.life, item.age + .35); }
  function rite(e) {
    const el = OATH_BY_ID[e.oath]?.element, plan = RITES[e.op]; if (gone || !el || !plan || !Number.isFinite(e.x)) return null;
    const item = take(e.op, el); lay(item, `rite:${rites++}`, e.x, e.z, plan.life); return item;
  }
  return {
    meet, stop, end, rite, clear() { for (const item of [...active.values()]) free(item); }, get active() { return active.size; }, get kept() { return pool.length; },
    /** Asks for the one program they all share before the first is seen. */
    warm() { const item = take('W', 'fire'); item.mesh.visible = true; const p = ctx.render?.warm?.(item.mesh, 4000); item.mesh.visible = !!item.id; return p?.catch?.(() => {}); },
    update(dt) { for (const item of active.values()) { item.age += dt; if (item.age >= item.life) { free(item); continue; } const { u } = item; u.age.value = item.age; u.beat.value = item.age; u.blow.value.z += dt; u.opacity.value = min(1, (item.life - item.age) / .35); } },
    dispose() { gone = true; for (const item of [...pool]) drop(item); },
  };
}
