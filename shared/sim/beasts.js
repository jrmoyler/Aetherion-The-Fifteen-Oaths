// The animals of the realms: what they do all day, who watches them, and what comes of it. Tables: shared/beasts.js.
// They are world objects (entity kind 'o'), so nothing can aim at them, strike them or be credited with them.
//
// A band keeps two feeding grounds and a lee. The hour and the realm's weather decide where it should be, so the same hour
// always finds it in the same place, watched or not; only bands near a player have bodies.
import { OATHS } from '../oaths.js';
import { heightAt, roadInfo, waterLevelAt } from '../terrain.js';
import { INTEREST_RADIUS } from '../protocol.js';
import { realmWeather } from '../realm-weather.js';
import { FRONT_DAY, weatherAt } from '../weather.js';
import { opens } from '../unlocks.js';
import {
  BEASTS, BEAST_OF, SIGHTS, ALL_NOTES, HABITAT_MS, CATCH_UP, WEAR_EVERY, WEAR_MAX, freshHabitat, habitatMinute, bandSize, mend, fares, known, mountsOf, shapesOf, mountFor, rideOf,
} from '../beasts.js';
import { makeRng } from './util.js';
import { rideTick } from './motion.js';
import { SAFE_RADIUS } from './world.js';
import { makeObject, removeObject, openGround, allow, learn } from './wilds.js';

export const id = 'beasts';
const STEP = 200, BANDS = 3, IN = INTEREST_RADIUS + 20, OUT = INTEREST_RADIUS + 60, TAU = Math.PI * 2;
export const WATCH_RANGE = 20, WATCH_MS = 4000, CARE_REACH = 6, KIND_EVERY = 600000;
const far2 = (a, x, z) => (a.x - x) ** 2 + (a.z - z) ** 2;
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// ---------------------------------------------------------------------------------------------- grounds
/** Their ids are their own: the shared count staggers how creatures think, and a passing deer must not change a boss. */
const ownId = (S) => `o-${(++S.beasts.made).toString(36)}`;
const quietGround = (S, x, z, o) => openGround(x, z, 2.4) != null && roadInfo(x, z).d > 9 && !S.inSafe(x, z) && !S.camps.some((c) => far2(c, x, z) < 34 ** 2) && !S.lairs.some((c) => far2(c, x, z) < 50 ** 2)
  && OATHS.every((q) => q === o || (q.center[0] - x) ** 2 + (q.center[1] - z) ** 2 > (o.center[0] - x) ** 2 + (o.center[1] - z) ** 2);
const openWay = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 6); for (let i = 1; i < n; i++) if (openGround(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, 3.4) == null) return false; return true; };

function settle(S, o) {
  const rng = makeRng(S.seed * 71 + o.index * 1723), kind = BEAST_OF[o.id], bands = [];
  for (let t = 0; bands.length < BANDS && t < 900; t++) {
    const first = !bands.length, a = rng() * TAU, d = first ? SAFE_RADIUS + 28 + rng() * 50 + t / 8 : SAFE_RADIUS + 90 + rng() * 380, at = { x: o.center[0] + Math.cos(a) * d, z: o.center[1] + Math.sin(a) * d };
    if (!quietGround(S, at.x, at.z, o) || bands.some((b) => far2(b.sites[0], at.x, at.z) < 120 ** 2)) continue;
    const sites = [at]; // two feeding grounds and a lee, each with an open way from the first
    for (let k = 0; sites.length < 3 && k < 40; k++) { const e = rng() * TAU, r = sites.length === 1 ? 38 + rng() * 26 : 16 + rng() * 14, q = { x: at.x + Math.cos(e) * r, z: at.z + Math.sin(e) * r }; if (quietGround(S, q.x, q.z, o) && openWay(at, q) && sites.every((s) => far2(s, q.x, q.z) > 14 ** 2)) sites.push(q); }
    if (sites.length < 3) continue;
    bands.push({ oath: o.id, kind, sites, ents: [], x: at.x, z: at.z, site: 0, act: 'feed', shift: rng() * 2, calmAt: 0 });
  }
  return bands;
}

export function init(S) {
  S.beasts = { made: 0, rng: makeRng(S.seed * 89 + 4111), realms: {}, nextAt: 0, minuteAt: HABITAT_MS, watchAt: 0 };
  for (const o of OATHS) {
    const bands = settle(S, o), home = bands[0], r = { oath: o.id, biome: o.biome, bands, h: freshHabitat(o.index ?? 0), care: null };
    if (home) { // the place that wears out is beside the band a traveller meets first
      const s = home.sites[0], rng = makeRng(S.seed * 37 + 11 + (o.index ?? 0)); let at = null; for (let k = 0; !at && k < 40; k++) { const e = rng() * TAU, x = s.x + Math.cos(e) * 13, z = s.z + Math.sin(e) * 13; if (openGround(x, z, 1.6) != null && roadInfo(x, z).d > 7) at = { x, z }; }
      at ??= { x: s.x + 5, z: s.z }; r.care = makeObject(S, { id: ownId(S), name: BEAST_OF[o.id].care.work, oath: o.id, x: at.x, z: at.z, ry: Math.atan2(o.center[0] - at.x, o.center[1] - at.z), pub: { obj: 'care', oath: o.id, stage: r.h.wear > 0 ? 'worn' : 'well' } });
    }
    S.beasts.realms[o.id] = r;
  }
}

// ---------------------------------------------------------------------------------------------- where a band should be
/** What the sky asks of an animal: 'storm' keeps it in the lee. Snow and ash are home weather until they are thick. */
export const rough = ([kind, k]) => (kind === 'rain' || kind === 'storm' ? k > .3 : (kind === 'snow' || kind === 'ash' || kind === 'mist') && k > (kind === 'snow' ? .6 : .4));
/** The realm's own sky, so many hours ago (shared/weather.js): what the players under it see. */
const skyOf = (S, oath) => (ago) => weatherAt(S.seed, oath, S.serverTime() - ago * FRONT_DAY / 24);
/** {site, act} of a band at an hour; `sky` tells what it was doing some hours ago. After rain they go to the far ground, where the new growth is. */
export function planAt(biome, hour, shift = 0, sky = null) {
  const h = ((hour % 24) + 24) % 24; sky ??= (ago) => realmWeather(biome, (h - ago + 24) % 24);
  if (h >= 22 || h < 4.5) return { site: 2, act: 'shelter' };
  if (rough(sky(0))) return { site: 2, act: 'shelter' };
  for (const ago of [.7, 1.4, 2.1]) if (rough(sky(ago))) return { site: 1, act: 'feed' };
  return { site: Math.floor((h + shift) / 2.4) % 2, act: 'feed' };
}
/** Where a band should be now, under its own sky. */
export const planNow = (S, b) => planAt(S.beasts.realms[b.oath].biome, S.timeOfDay(), b.shift, skyOf(S, b.oath));

function wake(S, b, plan, h) {
  const B = S.beasts, kind = b.kind, n = bandSize(kind.n, h), at = b.sites[plan.site]; b.site = plan.site; b.act = plan.act; b.x = at.x; b.z = at.z;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + B.rng(), r = i ? 3 + B.rng() * 4 : 0; let x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (openGround(x, z, 3.4) == null) { x = at.x; z = at.z; }
    const e = makeObject(S, { id: ownId(S), name: kind.name, oath: b.oath, x, z, ry: B.rng() * TAU, anim: plan.act, radius: .5, pub: { obj: 'beast', sub: kind.id, oath: b.oath } }); Object.assign(e, { band: b, goal: null, thinkAt: 0, fleeUntil: 0, lift: 0, off: [Math.cos(a) * (i ? 3.5 : 0), Math.sin(a) * (i ? 3.5 : 0)] }); b.ents.push(e); }
}
function sleep(S, b) { for (const e of b.ents) removeObject(S, e); b.ents.length = 0; }

/** Who it has heard: soft steps come close, running carries, and some mounts are hardly heard at all. */
function startled(S, e) {
  let best = null, bd = Infinity;
  S.pgrid.forEachNear(e.x, e.z, 24, (p) => { if (!p.alive || p.invis) return; const d = Math.hypot(p.x - e.x, p.z - e.z), loud = p.mount ? 20 * rideOf(p.mount).quiet : p.anim === 'sprint' ? 20 : p.anim === 'idle' ? 2.6 : p.anim === 'walk' ? 6 : 13; if (d < loud && d < bd) { bd = d; best = p; } });
  return best;
}

const turnTo = (e, want, k) => { let d = (want - e.ry) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; e.ry += Math.max(-k, Math.min(k, d)); return Math.abs(d); };
function go(S, e, x, z, v, dt) { // one stride; false when the way is shut
  const d = Math.hypot(x - e.x, z - e.z); if (d < .15) return true;
  const off = turnTo(e, Math.atan2(x - e.x, z - e.z), dt * (v > 3 ? 5 : 2.6)), step = Math.min(d, v * dt) * (off > 1.1 ? .25 : 1), nx = e.x + Math.sin(e.ry) * step, nz = e.z + Math.cos(e.ry) * step;
  if (!e.lift && openGround(nx + Math.sin(e.ry) * 1.5, nz + Math.cos(e.ry) * 1.5, 4) == null) return false;
  e.x = nx; e.z = nz; S.grid.move?.(e); return true;
}

function live(S, b, e, plan, dt) {
  const B = S.beasts, kind = b.kind;
  if (S.t >= (e.hearAt ?? 0)) { e.hearAt = S.t + 400; const from = startled(S, e); if (from) { if (e.fleeUntil <= S.t) b.calmAt = S.t + 9000; for (const q of b.ents) if (far2(q, e.x, e.z) < 18 ** 2) { q.fleeUntil = S.t + 3600 + B.rng() * 1400; q.away = Math.atan2(q.x - from.x, q.z - from.z) + (B.rng() - .5) * .5; } } }
  let fly = 0;
  if (e.fleeUntil > S.t) {
    e.anim = 'run'; fly = 1; let ok = false; for (const turn of [0, .6, -.6, 1.3, -1.3, 2.2]) { const a = e.away + turn, x = e.x + Math.sin(a) * 7, z = e.z + Math.cos(a) * 7; if (S.inSafe(x, z) || (!kind.flies && openGround(x, z, 3.4) == null)) continue; if (go(S, e, x, z, kind.run, dt)) { e.away = a; ok = true; break; } } if (!ok) e.anim = 'alert';
  } else {
    const s = b.sites[plan.site], x = s.x + e.off[0], z = s.z + e.off[1], d = Math.hypot(x - e.x, z - e.z);
    if (S.t < b.calmAt && e.fleeUntil) { e.anim = 'alert'; } // it stands and looks back
    else if (d > (e.onWay ? 2.2 : 11)) { e.onWay = true; fly = 1; const v = kind.flies ? kind.run : kind.pace * (plan.act === 'shelter' ? 1.9 : 1.35); e.anim = kind.flies ? 'run' : 'walk'; if (!go(S, e, x, z, v, dt)) { e.stuck = (e.stuck ?? 0) + 1; if (e.stuck > 20) { e.x = x; e.z = z; e.stuck = 0; S.grid.move?.(e); } } else e.stuck = 0; }
    else {
      e.onWay = false; e.fleeUntil = 0;
      if (plan.act === 'shelter') { e.anim = 'shelter'; e.goal = null; }
      else if (e.goal) { e.anim = 'walk'; if (!go(S, e, e.goal.x, e.goal.z, kind.pace, dt) || far2(e, e.goal.x, e.goal.z) < .2) { e.goal = null; e.thinkAt = S.t + 6000 + B.rng() * 9000; e.anim = 'feed'; } }
      else if (S.t >= e.thinkAt) { const r = B.rng(); if (r < .25) { e.anim = 'idle'; e.thinkAt = S.t + 2500 + B.rng() * 2500; } else { const a = B.rng() * TAU, l = 2 + B.rng() * 4; e.goal = { x: x + Math.cos(a) * l, z: z + Math.sin(a) * l }; } }
      else if (e.anim !== 'idle') e.anim = 'feed';
    }
  }
  const ground = heightAt(e.x, e.z); // a flier climbs to its height and comes down again
  if (kind.flies) { const top = Math.max(0, kind.flies * fly + (waterLevelAt(e.x, e.z) - ground > 0 ? 2 : 0)); e.lift += Math.max(-4 * dt, Math.min(5 * dt, top - e.lift)); if (e.lift < .05) e.lift = 0; else if (!fly) e.anim = 'run'; }
  e.y = ground + e.lift;
}

// ---------------------------------------------------------------------------------------------- watching and tending
const sightOf = (e) => (e.anim === 'feed' ? 0 : e.anim === 'shelter' ? 1 : e.onWay && (e.anim === 'walk' || e.anim === 'run') && !(e.fleeUntil > 0) ? 2 : -1);
function told(S, p, oath, was) { // what knowing one more thing has opened
  const now = known(p.beasts, oath), m = mountFor(oath);
  if (oath !== p.oath && was < 3 && now >= 3) S.sysTo(p, `The ${m.name} will answer your call now. Choose it under Beasts.`);
  if (oath !== p.oath && was < 4 && now >= 4) S.sysTo(p, opens('shape', p.lvl) ? 'You know this animal well enough to borrow a shape from its realm. See Beasts.' : 'You know this animal well. When you are stronger its realm will lend you a shape.');
}
function watch(S, p, dt) {
  const w = p.beasts; let best = null, bd = WATCH_RANGE ** 2, seen = -1;
  if (p.alive && !(p.combatUntil > S.t) && (p.anim === 'idle' || p.anim === 'walk' || (p.mount && rideOf(p.mount).quiet < 1))) for (const o of BEASTS) { const r = S.beasts.realms[o.oath], bits = w.notes[o.oath] ?? 0; if (bits === ALL_NOTES) continue; for (const b of r.bands) for (const e of b.ents) { const d = far2(e, p.x, p.z), k = d < bd ? sightOf(e) : -1; if (k >= 0 && !(bits >> k & 1)) { best = e; bd = d; seen = k; } } }
  if (!best) { if (w.look) { w.look = null; w.v++; p.youDirty = true; } return; }
  const key = best.oath + seen; if (w.look?.key !== key) { w.look = { key, sub: best.pub.sub, act: seen, ms: 0 }; w.v++; p.youDirty = true; return; }
  w.look.ms += dt; if (w.look.ms < WATCH_MS) return;
  const was = known(w, best.oath); w.notes[best.oath] = (w.notes[best.oath] ?? 0) | 1 << seen; w.look = null; w.v++;
  S.evTo(p, { type: 'beast-note', id: p.id, sub: best.pub.sub, act: SIGHTS[seen], title: `${BEAST_OF[best.oath].name}, ${BEAST_OF[best.oath].does[seen]}`, text: BEAST_OF[best.oath].lines[seen] }); learn(S, p, 'hunting', 15); p.youDirty = p.saveDirty = true; told(S, p, best.oath, was);
}
function tend(S, p, e) {
  const r = S.beasts.realms[e.oath], care = BEAST_OF[e.oath].care, w = p.beasts;
  if (far2(e, p.x, p.z) > CARE_REACH ** 2) return S.sysTo(p, 'You are too far away to work.');
  if (p.mount) return S.sysTo(p, 'You cannot do this from the saddle.');
  const first = !w.tended[e.oath]; if (!r.h.wear && !first) return S.sysTo(p, 'Nothing needs doing here. The place is looking after itself.');
  const was = known(w, e.oath), worn = r.h.wear > 0; r.h = mend(r.h); show(S, r); w.tended[e.oath] = 1; w.v++; p.youDirty = p.saveDirty = true;
  S.evTo(p, { type: 'beast-care', id: p.id, oath: e.oath, text: care.done }); learn(S, p, 'hunting', worn ? 20 : 8);
  if (worn && S.t >= (w.kindAt ?? 0)) { w.kindAt = S.t + KIND_EVERY; S.deed(p, { kind: 'aid', oath: e.oath, weight: 1, detail: { gift: 'habitat' } }); }
  told(S, p, e.oath, was);
}
function show(S, r) { const stage = r.h.wear > 0 ? 'worn' : 'well'; if (r.care && r.care.pub.stage !== stage) { r.care.pub = { ...r.care.pub, stage }; S.republish(r.care); } }

/** What a regional event leaves behind: a place put right feeds its animals, and a place lost is worn until it mends itself. */
export function aftermath(S, oath, ok) {
  const r = S.beasts?.realms[oath]; if (!r) return;
  r.h = ok ? mend(r.h) : { ...r.h, wear: WEAR_MAX, rest: 0 }; show(S, r);
}
/** How every realm's country stands, over a restart. */
export const packLand = (S) => Object.fromEntries(Object.values(S.beasts?.realms ?? {}).map((r) => [r.oath, [r.h.moisture, r.h.forage, r.h.wear, r.h.rest, r.h.age]]));
export function unpackLand(S, raw, away = 0) {
  for (const r of Object.values(S.beasts?.realms ?? {})) {
    const v = own(obj(raw), r.oath) ? raw[r.oath] : null, top = [100, 100, WEAR_MAX, WEAR_EVERY * 2, WEAR_EVERY - 1]; if (!Array.isArray(v) || !top.every((n, i) => Number.isInteger(v[i]) && v[i] >= 0 && v[i] <= n)) continue;
    r.h = { moisture: v[0], forage: v[1], wear: v[2], rest: v[3], age: v[4] }; for (let i = Math.min(CATCH_UP, Math.floor(away / HABITAT_MS)); i > 0; i--) r.h = habitatMinute(r.h, 45); show(S, r);
  }
}

export const messages = {
  beasts(S, p, m) {
    const w = p.beasts;
    if (m.op === 'mount') { if (!mountsOf(w, p.oath).includes(m.kind)) return S.sysTo(p, 'That mount does not know you yet.'); w.mount = m.kind; w.shape = null; }
    else if (m.op === 'shape') { if (m.kind == null) w.shape = null; else { if (!opens('shape', p.lvl)) return S.sysTo(p, 'No shape will hold you yet.'); if (!shapesOf(w, p.oath).includes(m.kind)) return S.sysTo(p, 'That shape is not yours to borrow yet.'); w.shape = m.kind; } }
    else if (m.op === 'tend') { if (!allow(S, p)) return; const e = S.ents.get(String(m.id ?? '')); return e?.pub?.obj === 'care' ? tend(S, p, e) : undefined; }
    else return;
    w.v++; p.youDirty = p.saveDirty = true;
  },
};
export function interact(S, p, eid) { const e = S.ents.get(eid); if (e?.k !== 'o' || e.pub.obj !== 'care') return false; if (allow(S, p)) tend(S, p, e); return true; }

// ---------------------------------------------------------------------------------------------- lifecycle
export function join(S, p, saved) {
  const s = obj(obj(saved).beasts), notes = obj(s.notes), tended = obj(s.tended), clean = { notes: {}, tended: {} };
  for (const o of OATHS) { const n = own(notes, o.id) ? notes[o.id] : 0; if (Number.isInteger(n) && (n & ALL_NOTES) > 0) clean.notes[o.id] = n & ALL_NOTES; if (own(tended, o.id) && tended[o.id]) clean.tended[o.id] = 1; }
  p.beasts = { ...clean, mount: null, shape: null, look: null, restAt: 0, v: 0 };
  // Until something is chosen the stag answers, as it always has.
  p.beasts.mount = mountsOf(p.beasts, p.oath).includes(s.mount) ? s.mount : 'stag'; p.beasts.shape = shapesOf(p.beasts, p.oath).includes(s.shape) ? s.shape : null;
}
export const save = (p) => ({ notes: { ...p.beasts.notes }, tended: { ...p.beasts.tended }, mount: p.beasts.mount, shape: p.beasts.shape });
export const sig = (p) => `${p.beasts.v}|${p.beasts.restAt}|${p.beasts.here ?? ''}`;
export function view(p, S) {
  const w = p.beasts, r = S.beasts.realms[w.hereAt], first = r?.bands[0], plan = first && planNow(S, first), site = first?.sites[plan.site];
  return { notes: { ...w.notes }, tended: { ...w.tended }, mount: w.mount, shape: w.shape, mounts: mountsOf(w, p.oath), shapes: opens('shape', p.lvl) ? shapesOf(w, p.oath) : [], restUntil: w.restAt > S.t ? Math.round(S.wall0 + w.restAt) : 0, look: w.look ? { sub: w.look.sub, act: w.look.act } : null,
    here: r ? { oath: r.oath, fares: fares(r.h), worn: r.h.wear > 0, act: plan?.act ?? 'feed', at: site ? { x: Math.round(site.x), z: Math.round(site.z) } : null, care: r.care ? { x: Math.round(r.care.x), z: Math.round(r.care.z) } : null } : null };
}

export function tick(S) {
  const B = S.beasts;
  if (S.t >= B.minuteAt) { // the country's own clock: missed minutes are made up, a day's worth at most
    const n = Math.min(CATCH_UP, 1 + Math.floor((S.t - B.minuteAt) / HABITAT_MS)); B.minuteAt = S.t + HABITAT_MS;
    for (const r of Object.values(B.realms)) { const [kind, k] = weatherAt(S.seed, r.oath, S.serverTime()), wet = kind === 'clear' ? 20 : 30 + Math.round(k * 70); for (let i = 0; i < n; i++) r.h = habitatMinute(r.h, wet); show(S, r); }
  }
  for (const p of S.players.values()) if (p.mount) rideTick(S, p);
  if (S.t < B.nextAt) return;
  const dt = Math.min(1, (S.t - (B.nextAt - STEP)) / 1000); B.nextAt = S.t + STEP;
  const people = []; for (const p of S.players.values()) if (!p.bot && p.beasts) people.push(p); if (!people.length && !B.any) return; B.any = false;
  for (const r of Object.values(B.realms)) for (const b of r.bands) {
    let d = Infinity; for (const p of people) d = Math.min(d, far2(p, b.x, b.z)); d = Math.sqrt(d);
    if (!b.ents.length ? d > IN : d > OUT) { if (b.ents.length) sleep(S, b); continue; }
    const plan = planNow(S, b); if (!b.ents.length) wake(S, b, plan, r.h); b.site = plan.site; b.act = plan.act; B.any = true; for (const e of b.ents) live(S, b, e, plan, dt);
  }
  if (S.t >= B.watchAt) { B.watchAt = S.t + 400; for (const p of people) { watch(S, p, 400); let best = null, bd = Infinity; for (const o of OATHS) { const d = (o.center[0] - p.x) ** 2 + (o.center[1] - p.z) ** 2; if (d < bd) { bd = d; best = o.id; } } const r = B.realms[best], here = `${best}${fares(r.h)}${r.bands[0] ? Object.values(planNow(S, r.bands[0])) : ''}`; if (here !== p.beasts.here) { p.beasts.here = here; p.beasts.hereAt = best; p.youDirty = true; } } }
}

/** Offline: /beasts [note|all] goes to the nearest band, writes its notes, or opens everything. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'beasts') return false;
  const what = rest.trim(), w = p.beasts;
  if (what === 'all') { for (const o of OATHS) { w.notes[o.id] = ALL_NOTES; w.tended[o.id] = 1; } w.v++; p.youDirty = p.saveDirty = true; S.sysTo(p, 'Every animal knows you.'); return true; }
  const near = Object.values(S.beasts.realms).flatMap((r) => r.bands).sort((a, b) => far2(a, p.x, p.z) - far2(b, p.x, p.z))[0]; if (near) { const s = near.sites[planNow(S, near).site]; S.place(p, s.x + 9, s.z + 9, 'command'); S.sysTo(p, near.kind.name); } return true;
}
