// The capitals' public rooms, the one thing of its own in every quarter, and the fifteen practice yards (words and lists: shared/town.js;
// where the doors and things stand: shared/town-spots.js). Rooms are entered like halls (sim/dungeons.js) and shared by everyone.
// State p.town = {seen: Set('n.q'), walked: Set(n), heard: {n: {k: side}}, day, mended: [n], parcel, drill: {n: best}, supper: Set(n), v}.
//   {t:'town', op:'enter', n: room 16-75} | {op:'thing', n: realm, k: index} | {op:'use', k, v} in a room | {op:'yard', n}
import { THINGS, TOOLS, JOBS_A_DAY, MENDS, WALKED, YARDS, YARD_R, DRILL, LATER, realmOf, kindOf, casesOf, jobOn, payFor } from '../town.js';
import { TOWN_SPOTS } from '../town-spots.js';
import { LENT, atTable } from '../houses.js';
import { ROOM_LAST, DUNGEONS, fixtures, isRoom } from '../dungeons.js';
import { OATHS, OATH_BY_ID, xpForLevel } from '../oaths.js';
import { dayOf, turn } from '../daily.js';
import { makeConsumable } from './items.js';
import { heal, clearStatuses } from './combat.js';
import { enterRoom, exit } from './dungeons.js';
import { cleanse, setBoon } from './wilds.js';
import { ground, wayside } from './places.js';
import { q2 } from './util.js';

import { WAR_FIELDS } from '../estates.js';
import { siteOf } from './regional.js';

export const id = 'town';
const REACH = 4.6, plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), oathOf = (n) => `oath-${String(n).padStart(2, '0')}`;
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r, realm = (n) => Number.isInteger(n) && n >= 1 && n <= 15;
const touch = (p) => { p.town.v++; p.youDirty = true; p.saveDirty = true; };
const at = (list, i) => ({ x: list[i * 4], y: list[i * 4 + 1], z: list[i * 4 + 2], ry: list[i * 4 + 3] });
const thingAt = (n, i) => at(TOWN_SPOTS[n].things, i);

/** Ground others have already: wars, regional events, proving grounds, meetings. Homes are kept clear of by ground() itself. */
export const taken = (S) => [...WAR_FIELDS.map(([x, z, r]) => ({ x, z, r: r + 30 })), ...OATHS.map((o) => siteOf(S, o.id)).filter(Boolean).map((t) => ({ x: t.x, z: t.z, r: 36 })), ...(S.rites?.yards.values() ?? []), ...(S.meetings?.all ?? [])].map((t) => (t.r >= 30 ? t : { x: t.x, z: t.z, r: 32 }));
export function init(S) {
  S.roomDoors = []; for (let N = 16; N <= ROOM_LAST; N++) S.roomDoors.push({ N, ...at(TOWN_SPOTS[realmOf(N)].doors, kindOf(N)) });
  // A yard lies on level ground by the road, a short walk out of the gates.
  const clear = [...taken(S), ...S.places.map((t) => ({ x: t.x, z: t.z, r: 70 })), ...S.dungeonDoors.map((d) => ({ x: d.x, z: d.z, r: 40 })), ...[...(S.sagaSites?.values() ?? [])].map((t) => ({ x: t.x, z: t.z, r: 32 })), ...S.storyEncounters.map((c) => ({ x: c.x, z: c.z, r: 50 })), ...S.wilds.nodes.map((c) => ({ x: c.x, z: c.z, r: 17 }))];
  S.yards = YARDS.map((Y, i) => {
    const n = i + 1, oath = oathOf(n), [cx, cz] = OATH_BY_ID[oath].center, a = Math.atan2(S.places[i * 3].x - cx, S.places[i * 3].z - cz) + .9 * (n % 2 ? 1 : -1), x = cx + Math.sin(a) * 205, z = cz + Math.cos(a) * 205;
    const g = ground(S, n, x, z, clear); if (!g) throw new Error(`No ground for ${Y.name}`);
    const way = wayside(g.x, g.z, oath, S) ?? { x: cx, z: cz }; return { n, name: Y.name, x: q2(g.x), y: q2(g.y), z: q2(g.z), ry: Math.round(Math.atan2(way.x - g.x, way.z - g.z) * 1000) / 1000 };
  });
  S.drills = new Map();
}
export const world = (S) => ({ yards: S.yards.map((y) => [y.n, y.x, y.y, y.z, y.ry]) });

export function join(S, p, saved) {
  const s = plain(saved?.town), t = p.town = { seen: new Set(), walked: new Set(), heard: {}, day: Number.isInteger(s.day) ? s.day : 0, mended: [], parcel: Number.isInteger(s.parcel) ? s.parcel : 0, drill: {}, supper: new Set(), v: 0 };
  for (const k of Array.isArray(s.seen) ? s.seen : []) { const [n, i] = String(k).split('.').map(Number); if (realm(n) && Number.isInteger(i) && THINGS[n - 1][i]) t.seen.add(`${n}.${i}`); }
  for (const n of Array.isArray(s.walked) ? s.walked : []) if (realm(n)) t.walked.add(n);
  for (const n of Array.isArray(s.supper) ? s.supper : []) if (realm(n)) t.supper.add(n);
  for (const n of Array.isArray(s.mended) ? s.mended : []) if (realm(n) && !t.mended.includes(n)) t.mended.push(n);
  for (let n = 1; n <= 15; n++) {
    const h = plain(plain(s.heard)[n]), d = plain(s.drill)[n]; if (Number.isInteger(d) && d > 0 && d <= DRILL.marks) t.drill[n] = d;
    for (const k of ['c0', 'c1', 'c2']) if (h[k] === 0 || h[k] === 1 || h[k] === 2) (t.heard[n] ??= {})[k] = h[k];
  }
  p.tool = null; p.drill = null;
}
export const save = (p) => { const t = p.town; return { seen: [...t.seen], walked: [...t.walked], heard: JSON.parse(JSON.stringify(t.heard)), day: t.day, mended: [...t.mended], parcel: t.parcel, drill: { ...t.drill }, supper: [...t.supper] }; };
export const sig = (p) => `${p.town.v}:${p.tool ?? ''}:${p.drill ? p.drill.i : ''}`;
export const view = (p, S) => { const t = p.town, day = today(S, p); return { ...save(p), today: day, left: JOBS_A_DAY - t.mended.length, parcelLeft: t.parcel !== day, tool: p.tool, drilling: p.drill && { n: p.drill.n, i: p.drill.i, clean: p.drill.clean } }; };
export function leave(S, p) { p.drill = null; }

/** Today, by the one calendar the day's board keeps. */
function today(S, p) { const day = p.daily ? turn(p.daily, dayOf(S.clock(), p.daily.tz)) : 0, t = p.town; if (t.day !== day) { t.day = day; t.mended = []; } return day; }

// ---------------------------------------------------------------- the streets
function thing(S, p, n, i) {
  const q = realm(n) && THINGS[n - 1][i]; if (!q || p.hall) return; if (!near(thingAt(n, i), p, REACH)) return S.sysTo(p, 'Too far away.');
  const t = p.town, key = `${n}.${i}`, first = !t.seen.has(key), list = THINGS[n - 1];
  if (MENDS[q.shape] && !(p.combatUntil > S.t)) { heal(S, p, p, p.mhp * (q.shape === 'bench' ? 1 : .5)); p.mp = q.shape === 'bench' ? p.mmp : p.mp; p.youDirty = true; }
  let xp = 0, all = false;
  if (first) {
    t.seen.add(key); xp = Math.round(Math.min(160, xpForLevel(p.lvl) * .008)); S.giveXp(p, xp); touch(p);
    all = list.every((_, k) => t.seen.has(`${n}.${k}`)); if (all && !t.walked.has(n)) { t.walked.add(n); p.mastery.shards += WALKED.shards; p.gold += WALKED.gold; S.persist(p); } else all = false;
  }
  S.evTo(p, { type: 'town', op: 'thing', n, i, first, xp, seen: list.filter((_, k) => t.seen.has(`${n}.${k}`)).length, of: list.length, all });
}

// ---------------------------------------------------------------- the rooms
function use(S, p, k, v) {
  const h = p.hall; if (!h || !isRoom(h.n) || !p.alive) return; const f = fixtures(h.n).find((x) => x.k === k); if (!f) return;
  if (Math.hypot(h.o.x + f.x - p.x, h.o.z + f.z - p.z) > REACH) return S.sysTo(p, 'Too far away.');
  const n = realmOf(h.n), t = p.town, say = (text, ok = true) => S.evTo(p, { type: 'town', op: 'said', n: h.n, k, text, ok });
  if (f.kind === 'street') { p.tool = null; return exit(S, p); }
  if (f.kind === 'rest') { heal(S, p, p, p.mhp); p.mp = p.mmp; clearStatuses(p); p.youDirty = true; return say('You lie down for a while. Nobody asks for the bed back.'); }
  if (f.kind === 'table') { // whoever is in makes room; the first supper in each house is remembered
    const first = !t.supper.has(n); heal(S, p, p, p.mhp * .5); p.mp = p.mmp; p.youDirty = true; if (first) { t.supper.add(n); S.giveXp(p, Math.round(Math.min(160, xpForLevel(p.lvl) * .008))); touch(p); S.persist(p); }
    return say(`Somebody moves up, and there is a plate. ${atTable(n, today(S, p))}`);
  }
  if (f.kind === 'bed') {
    if (p.casting) return; if (S.t < p.home.restAt) return say('You have only just risen.', false); p.home.restAt = S.t + 30000;
    const until = Math.max(p.boons?.rested?.until ?? 0, S.t + LENT * 60000); cleanse(S, p); clearStatuses(p); setBoon(p, 'rested', { hp: .05, mp: .08, until }); heal(S, p, p, p.mhp); p.hp = p.mhp; p.mp = p.mmp; p.youDirty = true;
    return say('You sleep, with other people moving about on the other side of a wall. The road will feel shorter for a while.');
  }
  if (f.kind === 'lectern') {
    const c = casesOf(n).find((x) => x.k === k), side = ['0', '1', '2'].indexOf(v); if (!c || side < 0) return;
    const first = t.heard[n]?.[k] === undefined; (t.heard[n] ??= {})[k] = side; if (first) S.giveXp(p, Math.round(Math.min(200, xpForLevel(p.lvl) * .01))); touch(p); S.persist(p);
    return say(side === 2 ? `${LATER}. The clerk writes that down too. It is the commonest answer in the book.` : `"${c.sides[side]}." It is read back to you, and entered beside what others have said.`);
  }
  if (f.kind === 'desk') { // the realm's own record: what was settled in its dungeon may be asked for again and altered
    if (kindOf(h.n)) return; const D = DUNGEONS[n - 1], c = D.choices.find((x) => x[0] === v), d = p.dungeons; if (!c || !d.done.has(n) || d.choices[n] === c[0]) return;
    d.choices[n] = c[0]; d.v++; touch(p); S.persist(p); return say(`The old entry is struck through, so that it can still be read. The new one says: ${c[1].replace(/^./, (x) => x.toLowerCase())}.`);
  }
  if (f.kind === 'rack') { if (!Object.hasOwn(TOOLS, v ?? '')) return; p.tool = v; p.youDirty = true; return say(`You take ${TOOLS[v][0]} down from the rack.`); }
  if (f.kind === 'bench') {
    const day = today(S, p), job = jobOn(n, day); if (t.mended.includes(n)) return say('That one is done. There will be another tomorrow.', false); if (t.mended.length >= JOBS_A_DAY) return say('You have done your share for today. They tell you to go and sit down.', false);
    if (!p.tool) return say('You will want a tool. They hang on the rack by the wall.', false);
    if (p.tool !== job.tool) return say(`You try ${TOOLS[p.tool][0]}. It is not what ${job.thing} wants, and no harm is done. Read the fault again.`, false);
    const gold = payFor(p.lvl), xp = Math.round(Math.min(220, xpForLevel(p.lvl) * .012)); t.mended.push(n); p.tool = null; p.gold += gold; S.giveXp(p, xp); touch(p); S.persist(p);
    return S.evTo(p, { type: 'town', op: 'mended', n: h.n, text: job.done, gold, xp, left: JOBS_A_DAY - t.mended.length });
  }
  if (f.kind === 'stores') {
    const day = today(S, p); if (t.parcel === day) return say('You have had today\'s. It is written down, so that there is one for the next person.', false);
    const a = makeConsumable(S.rng, 'potion', 1); if (!S.giveItem(p, a)) return say('You have no room to carry it. It will keep.', false);
    t.parcel = day; touch(p); S.persist(p); return say('One draught, out of the emergency stores. It is signed for, and it is not owed for.');
  }
}

// ---------------------------------------------------------------- the yards
// Alone: ten marks fall, one after another, where you stand. Step off each. None of them hurts; the yard counts the clean ones.
function drill(S, p, n) {
  const y = realm(n) && S.yards[n - 1]; if (!y || p.hall || p.duel || p.drill || !p.alive || !near(y, p, YARD_R + 2)) return;
  if (p.combatUntil > S.t) return S.sysTo(p, 'Finish the fight first.');
  p.drill = { n, i: 0, clean: 0, at: S.t + 2200, mark: null }; S.drills.set(p.id, p); p.youDirty = true; S.evTo(p, { type: 'town', op: 'drill', n, state: 'start', of: DRILL.marks });
}
let serial = 0;
export function markAt(S, x, z, r, wind, label, oath, src) { // a painted round that lands when it is full, drawn like any other warning
  S.ev({ type: 'cast', src, ability: 'hall/mark', move: 'hall', as: 'nova', label, telegraph: true, slot: -1, n: 99, i: ++serial % 1e6, element: OATH_BY_ID[oath].element, aim: { x: q2(x), y: q2(S.groundY(x, z)), z: q2(z) }, dir: { x: 0, z: 1 }, castTime: wind, wind, shape: 'zone', radius: r }, x, z);
}
function stop(S, p, state) { const d = p.drill, t = p.town; p.drill = null; S.drills.delete(p.id); p.youDirty = true; if (state !== 'end') return S.evTo(p, { type: 'town', op: 'drill', n: d.n, state }); const was = t.drill[d.n] ?? 0, best = d.clean > was; if (best) { t.drill[d.n] = d.clean; touch(p); } const first = was < DRILL.good && d.clean >= DRILL.good; if (first) S.giveXp(p, Math.round(Math.min(300, xpForLevel(p.lvl) * .015))); S.evTo(p, { type: 'town', op: 'drill', n: d.n, state, clean: d.clean, of: DRILL.marks, best, good: d.clean >= DRILL.good }); }
export function tick(S) {
  for (const p of [...S.drills.values()]) {
    const d = p.drill; if (!d || !S.players.has(p.id)) { S.drills.delete(p.id); continue; }
    if (!p.alive || p.duel || p.hall || p.combatUntil > S.t || !near(S.yards[d.n - 1], p, YARD_R + 4)) { stop(S, p, 'left'); continue; }
    if (S.t < d.at) continue;
    if (d.mark) { if (!near(d.mark, p, DRILL.r + .2)) d.clean++; d.mark = null; d.i++; p.youDirty = true; if (d.i >= DRILL.marks) { stop(S, p, 'end'); continue; } d.at = S.t + DRILL.gap * 1000; continue; }
    const wind = DRILL.winds[0] + (DRILL.winds[1] - DRILL.winds[0]) * d.i / (DRILL.marks - 1); d.mark = { x: p.x, z: p.z }; d.at = S.t + wind * 1000; markAt(S, p.x, p.z, DRILL.r, wind, YARDS[d.n - 1].name, oathOf(d.n), `yard:${d.n}`);
  }
}

export const messages = {
  town(S, p, m) {
    if (!p.town || !p.alive || S.t - (p.townMsg ?? -1e9) < 120) return; p.townMsg = S.t;
    if (m.op === 'enter' && Number.isInteger(m.n) && m.n >= 16 && m.n <= ROOM_LAST) { const d = S.roomDoors[m.n - 16]; return near(d, p, 6) ? enterRoom(S, p, m.n) : S.sysTo(p, 'Too far away.'); }
    if (m.op === 'thing') return thing(S, p, m.n, Number(m.k));
    if (m.op === 'use' && typeof m.k === 'string') return use(S, p, m.k, typeof m.v === 'string' ? m.v : undefined);
    if (m.op === 'yard') return drill(S, p, m.n);
    if (m.op === 'divert') return S.divertWork?.(p, m.n);
  },
};
/** Offline, with a chosen starting place only: /room 16 goes in, /yard 3 stands in the third yard, /thing 4 2 before the thing. */
export function command(S, p, cmd, rest) {
  const [n, i] = rest.split(/\s+/).map(Number), put = (o, off) => { if (p.hall) exit(S, p); p.ry = o.ry + Math.PI; S.place(p, o.x + Math.sin(o.ry) * off, o.z + Math.cos(o.ry) * off, 'hall'); return true; };
  if (cmd === 'room' && n >= 16 && n <= ROOM_LAST) { p.combatUntil = 0; if (p.hall) exit(S, p); enterRoom(S, p, n); return true; }
  if (cmd === 'door' && n >= 16 && n <= ROOM_LAST) return put(S.roomDoors[n - 16], 5);
  if (cmd === 'yard' && realm(n)) return put(S.yards[n - 1], i || 18);
  if (cmd === 'thing' && realm(n) && THINGS[n - 1][i]) return put(thingAt(n, i), 3.4);
  return false;
}
