// The forty-five lived-in places of shared/places.js in the simulation: where each one stands, who answers there, and what they do for
// a traveller. Coming near one finds it, once. Everyone rests there free, in any standing and under any Oath: no road, bed or way home
// is ever closed. A village gives a small thing the first time; a watch house walks you down to the capital; a town has its wall.
// State p.places = {seen: Set(ground key), found: Set(key), fed: Set(key), read: Set(history id), v}.
import { homeGround } from '../home-ground.js';
import { PLACES, PLACE_BY_KEY, HISTORY, KINDS, CAPITAL_NAMES, GROUNDS, GROUND_BY_KEY, historyOf, wallText } from '../places.js';
import { OATH_BY_ID, xpForLevel } from '../oaths.js';
import { SAFE_RADIUS } from './world.js';
import { DISTRICTS } from '../districts.js';
import { heightAt, lavaAt, roadInfo } from '../terrain.js';
import { landOk } from './world.js';
import { makeConsumable } from './items.js';
import { heal, clearStatuses } from './combat.js';
import { genName } from './data.js';
import { makeRng, q2 } from './util.js';

export const id = 'places';
export const FIND = 30, GROUND = 15; // metres at which a place is found; half-width of the level ground one needs
const oathOf = (n) => `oath-${String(n).padStart(2, '0')}`, near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
const RING = Array.from({ length: 12 }, (_, k) => [Math.sin(k * Math.PI / 6), Math.cos(k * Math.PI / 6)]);

/** Level, dry, quiet ground near (x, z): the first that will do, loosening what counts as level before giving up. */
export function ground(S, n, x0, z0, clear, fit = null) {
  let spare = null, last = null; const oath = oathOf(n), [cx, cz] = OATH_BY_ID[oath].center, seen = [], by = clear.filter((t) => near(t, { x: x0, z: z0 }, t.r + 190)); // all that the first 620 spots can come near
  // What a spot is like, asked once however many times it is passed over: how far the land rises or falls round it, or Infinity where nothing can stand.
  // The cheap questions come first, since reading the land is most of the time a world takes to make.
  const look = (i) => {
    const a = i * 2.39996, r = 7.5 * Math.sqrt(i), x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r, at = { x, z, y: 0, rise: Infinity, how: 0 };
    if (Math.hypot(x - cx, z - cz) < SAFE_RADIUS + 34 || (i < 620 ? by : clear).some((t) => near(t, at, t.r)) || S.camps.some((c) => near(c, at, 46)) || S.lairs.some((c) => near(c, at, 90)) || DISTRICTS.some((d) => near(d, at, 95)) || roadInfo(x, z).d < 17 || homeGround(x, z, 20) || S.regionOf(x, z) !== oath) return at;
    at.y = heightAt(x, z); let rise = 0; const reach = (k) => (k % 2 ? GROUND : GROUND * .6);
    for (let k = 0; k < RING.length; k++) { rise = Math.max(rise, Math.abs(heightAt(x + RING[k][0] * reach(k), z + RING[k][1] * reach(k)) - at.y)); if (rise >= 5) return at; }
    if (landOk(x, z) == null || lavaAt(x, z) > .1 || !RING.every(([s, c], k) => landOk(x + s * reach(k), z + c * reach(k)) != null && lavaAt(x + s * reach(k), z + c * reach(k)) < .1)) return at;
    at.rise = rise; at.how = fit ? fit(at) : 2; return at;
  };
  // Some worlds have no room near the road: then further off. `fit` (2 good, 1 will do, 0 poor) chooses, but never leaves a place with no ground.
  for (const [slope, from, steps] of [[2.2, 0, 620], [3.4, 0, 620], [5, 0, 620], [3.4, 620, 3200], [5, 620, 3200]]) for (let i = from; i < steps; i++) {
    if (spare && from) return spare;
    const at = seen[i] ??= look(i); if (at.rise >= slope) continue;
    const { x, z, y, how } = at; if (how === 2) return { x, z, y }; if (how) spare ??= { x, z, y }; else last ??= { x, z, y };
  }
  return spare ?? last;
}
/** The nearest point of a road to (x, z), or null: places are found by people who walk the roads. */
export function wayside(x, z, oath, S, far = 420) {
  // No ring nearer than the road itself can touch it.
  for (let r = Math.max(0, Math.floor((roadInfo(x, z).d - 4) / 6) * 6); r <= far; r += 6) { const n = Math.max(1, Math.round(r / 5)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (roadInfo(px, pz).d < 4 && S.regionOf(px, pz) === oath && landOk(px, pz) != null) return { x: px, z: pz }; } }
  return null;
}
/** 2: seen from its road and walked to. 1: walked to, over a rise. 0: at the foot of a cliff, or the top of one. */
function inView(S, at, oath) {
  const w = wayside(at.x, at.z, oath, S, 120); if (!w) return 0; const d = Math.hypot(w.x - at.x, w.z - at.z), n = Math.ceil(d / 2), y0 = S.groundY(w.x, w.z), yAt = S.groundY(at.x, at.z), up = Math.abs(y0 - yAt); let last = y0, seen = up < 12;
  if (up > 18) return 0;
  for (let i = 1; i < n; i++) { const f = i / n, y = S.groundY(w.x + (at.x - w.x) * f, w.z + (at.z - w.z) * f); if (Math.abs(y - last) > d / n * 1.15) return 0; if (y > (y0 + 1.7) * (1 - f) + (yAt + 3) * f) seen = false; last = y; }
  return seen ? 2 : 1;
}
// The relay's country is cliffs: the sides of its capital where a road and level ground meet.
const CLIFFS = { '3-town': [-560, 1554], '3-village': [337, 1447], '3-watch': [320, 1359] };
export function init(S) {
  const clear = [...(S.sagaSites?.values() ?? [])].map((t) => ({ x: t.x, z: t.z, r: 32 })).concat((S.dungeonDoors ?? []).map((d) => ({ x: d.x, z: d.z, r: 34 })), (S.storyEncounters ?? []).map((c) => ({ x: c.x, z: c.z, r: 50 })), S.wilds.nodes.map((c) => ({ x: c.x, z: c.z, r: 15 })), S.wilds.herds.map((c) => ({ x: c.x, z: c.z, r: 32 })));
  S.places = [];
  for (const p of PLACES) {
    const c = OATH_BY_ID[oathOf(p.n)].center, town = S.places.find((t) => t.n === p.n && t.kind === 'town'), site = S.sagaSites?.get(`${oathOf(p.n)}:${TOWN_SITES[p.n - 1]}`);
    // The town beside the place the story already calls by its name; the village and the watch house on the way up to the capital.
    const base = town ?? site ?? { x: c[0], z: c[1] + 260 }, dx = base.x - c[0], dz = base.z - c[1], side = p.n % 2 ? 1 : -1;
    const want = p.kind === 'town' ? base : p.kind === 'village' ? { x: c[0] + dx * .72 + dz * .42 * side, z: c[1] + dz * .72 - dx * .42 * side } : { x: c[0] + dx * .86 - dz * .55 * side, z: c[1] + dz * .86 + dx * .55 * side };
    // A town stays by the story's own site, even over a rise.
    const from = CLIFFS[p.key] ? { x: CLIFFS[p.key][0], z: CLIFFS[p.key][1] } : want, beside = wayside(from.x, from.z, oathOf(p.n), S) ?? want, fit = (q) => { const how = inView(S, q, oathOf(p.n)); return how && p.kind === 'town' ? 2 : how; }, at = ground(S, p.n, beside.x, beside.z, clear, fit); if (!at) throw new Error(`No ground for ${p.name}`);
    clear.push({ ...at, r: 78 });
    const way = wayside(at.x, at.z, oathOf(p.n), S) ?? { x: c[0], z: c[1] }, ry = Math.atan2(way.x - at.x, way.z - at.z), host = { x: at.x + Math.sin(ry) * 5.2, z: at.z + Math.cos(ry) * 5.2 };
    S.places.push({ ...p, x: q2(at.x), z: q2(at.z), y: q2(at.y), ry: Math.round(ry * 1000) / 1000, wx: q2(way.x), wz: q2(way.z) });
    S.addEnt({ id: `pl-${p.key}`, k: 'n', team: 0, name: genName(makeRng(S.seed + 7001 + p.n * 31 + p.kind.length * 977)), oath: oathOf(p.n), cls: null, model: 'npc-resident', role: p.who, place: p.key,
      lvl: 30, x: q2(host.x), y: q2(S.groundY(host.x, host.z)), z: q2(host.z), ry: q2(ry), anim: 'idle', hp: 1000, mhp: 1000, alive: true, st: [], fxVer: 0, tgt: null, radius: 0.5 });
  }
  S.grounds = nameGrounds(S);
}
/** Names for ground that is there already: the thickest gathering, the herd furthest from the crowd, the guardian's lair. */
function nameGrounds(S) {
  return GROUNDS.map((g) => {
    const oath = oathOf(g.n), [cx, cz] = OATH_BY_ID[oath].center, mine = (list, at = (q) => q) => list.map(at).filter((q) => q && S.regionOf(q.x, q.z) === oath);
    let at = null;
    if (g.kind === 'guardian') at = S.lairs.find((l) => l.oath === oath);
    else { const list = mine(g.kind === 'yield' ? S.wilds.nodes : S.wilds.herds, g.kind === 'yield' ? undefined : (h) => h.home ?? h); let best = -Infinity;
      for (const q of list) { const d = Math.hypot(q.x - cx, q.z - cz), score = list.reduce((a, o) => a + (near(o, q, 55) ? 1 : 0), 0) * (g.kind === 'yield' ? 1 : .1) - S.places.reduce((a, t) => a + (near(t, q, 70) ? 9 : 0), 0) - Math.abs(d - 420) / 150; if (score > best) { best = score; at = q; } } }
    return at && { key: g.key, x: q2(at.x), z: q2(at.z), r: g.kind === 'guardian' ? 75 : 34 };
  }).filter(Boolean);
}
// The key of the story's own site in each exchange town (shared/saga).
const TOWN_SITES = ['ash', 'melt', 'reach', 'sluice', 'steps', 'vale', 'margin', 'fen', 'ward', 'haven', 'ford', 'hearth', 'market', 'rest', 'shift'];
export const world = (S) => ({ grounds: S.grounds.map((g) => [g.key, g.x, g.z]), places: S.places.map((p) => [p.key, p.x, p.y, p.z, p.ry, p.wx, p.wz]) });

const known = (list, ok) => new Set((Array.isArray(list) ? list : []).filter((k) => typeof k === 'string' && ok(k)));
export function join(S, p, saved) {
  const s = saved?.places && typeof saved.places === 'object' ? saved.places : {}, place = (k) => Object.hasOwn(PLACE_BY_KEY, k);
  p.places = { seen: known(s.seen, (k) => Object.hasOwn(GROUND_BY_KEY, k)), found: known(s.found, place), fed: known(s.fed, place), read: known(s.read, (k) => HISTORY.some((h) => h.id === k)), v: 0 };
}
export const save = (p) => ({ seen: [...p.places.seen], found: [...p.places.found], fed: [...p.places.fed], read: [...p.places.read] });
export const sig = (p) => String(p.places.v);
export const view = (p) => ({ seen: [...p.places.seen], found: [...p.places.found], read: [...p.places.read] });
const touch = (p) => { p.places.v++; p.youDirty = true; p.saveDirty = true; };

export function tick(S, dt) {
  S.placeClock = (S.placeClock ?? 0) + dt; if (S.placeClock < .5) return; S.placeClock = 0;
  for (const p of S.players.values()) {
    if (!p.alive || !p.places || p.hall) continue;
    const g = S.grounds.find((q) => near(q, p, q.r)); if (g && !p.places.seen.has(g.key)) { const G = GROUND_BY_KEY[g.key]; p.places.seen.add(g.key); touch(p); S.evTo(p, { type: 'place', ground: true, key: g.key, name: G.name, say: G.say }); }
    const t = S.places.find((q) => near(q, p, FIND)); if (!t || p.places.found.has(t.key)) continue;
    p.places.found.add(t.key); touch(p); const xp = Math.round(Math.min(400, xpForLevel(p.lvl) * .03)); S.giveXp(p, xp);
    S.evTo(p, { type: 'place', key: t.key, name: t.name, kind: KINDS[t.kind], n: p.places.found.size, of: PLACES.length, xp });
  }
}

const BACK = { id: 'back', label: 'Something else' }, BYE = { id: 'bye', label: 'Farewell' };
function menu(t, p, text) {
  const h = t.kind === 'town' && historyOf(t.n);
  return { text, options: [{ id: 'pl-rest', label: 'Rest here a while' }, { id: 'pl-two', label: 'Does everyone here see it that way?' }, ...(h ? [{ id: 'pl-wall', label: 'What is cut into the wall?' }] : []),
    ...(t.kind === 'village' && !p.places.fed.has(t.key) ? [{ id: 'pl-fed', label: 'Share what you carry' }] : []), ...(t.kind === 'watch' ? [{ id: 'pl-down', label: `Walk down with the relief to ${CAPITAL_NAMES[t.n - 1]}` }] : []), BYE] };
}
const placeOf = (S, n) => S.places.find((t) => t.key === n?.place);
/** First claim on a resident: nothing else has business with them unless a story step put its own words there. */
export function talk(S, p, n, option) {
  const t = placeOf(S, n); if (!t) return null;
  const busy = p.combatUntil > S.t, h = historyOf(t.n);
  switch (option) {
    case 'pl-rest': if (busy) return menu(t, p, 'Whatever is after you is still after you. See to that first, then sit.');
      heal(S, p, p, p.mhp); p.mp = p.mmp; clearStatuses(p); p.youDirty = true; return menu(t, p, 'You sit until your hands are steady. Nobody asks for anything.');
    case 'pl-two': return { text: t.two, options: [BACK, BYE] };
    case 'pl-fed': if (t.kind !== 'village' || p.places.fed.has(t.key)) return menu(t, p, t.work);
      p.places.fed.add(t.key); S.giveItem(p, makeConsumable(S.rng, 'potion', 1)); S.giveItem(p, makeConsumable(S.rng, 'ether', 1)); touch(p);
      return menu(t, p, 'You eat together. When you get up there is a parcel beside your things, and nobody will say who put it there.');
    case 'pl-down': { if (t.kind !== 'watch') return menu(t, p, t.work); if (busy) return menu(t, p, 'Not with something at your back.');
      const s = S.sanctuaries[t.n - 1]; S.place(p, s.spawn.x ?? s.spawn[0], s.spawn.z ?? s.spawn[1], 'road'); return { text: `You walk down with the others, and the road is shorter for it. ${CAPITAL_NAMES[t.n - 1].replace(/^./, (c) => c.toUpperCase())} is ahead.`, options: [BYE] }; }
    case 'pl-wall': if (t.kind !== 'town' || !h) break;
      return { text: `${h.name}. ${wallText(h, { settled: Object.keys(p.saga?.choices ?? {}).length, ending: p.saga?.ending ?? null })}`, options: [{ id: 'pl-a', label: `Ask ${h.views[0][0].replace(/^(The|An?) /, (x) => x.toLowerCase())}` }, { id: 'pl-b', label: `Ask ${h.views[1][0].replace(/^(The|An?) /, (x) => x.toLowerCase())}` }, BACK] };
    case 'pl-a': case 'pl-b': { if (t.kind !== 'town' || !h) break; const v = h.views[option === 'pl-a' ? 0 : 1];
      if (!p.places.read.has(h.id)) { p.places.read.add(h.id); touch(p); S.giveXp(p, Math.round(Math.min(300, xpForLevel(p.lvl) * .02))); }
      return { text: `${v[0]}: ${v[1]}`, options: [{ id: option === 'pl-a' ? 'pl-b' : 'pl-a', label: 'And the other?' }, BACK, BYE] }; }
    default:
  }
  return menu(t, p, t.work);
}
/** An answer picked from that list. True when it was ours: the reply is sent here, whole. */
export function choose(S, p, n, option) {
  if (!placeOf(S, n)) return null;
  const said = talk(S, p, n, option); S.evTo(p, { type: 'npc', id: p.id, npc: n.id, name: n.name, role: n.role, ...said }); return true;
}
/** Offline, with a chosen starting place only: /place 3-town stands the hero at its edge. */
export function command(S, p, cmd, rest) {
  const t = cmd === 'place' && S.places.find((q) => q.key === rest); if (!t) return false;
  p.ry = Math.atan2(t.x - t.wx, t.z - t.wz); S.place(p, t.wx, t.wz, 'hall'); return true;
}
