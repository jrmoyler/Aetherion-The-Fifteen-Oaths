// The fifteen named dungeons as the simulation runs them (shared/dungeons.js has the rooms, puzzles and words).
// A company that goes in gets a hall of its own. The way through is one line of tasks, `h.at` of them done: read the board,
// hold the room, settle the puzzle, bring the guardian to yield, decide what becomes of what was found. A door opens when
// everything before it is done. There is a way out in every room, at any time, and whoever comes back goes on from the last
// place of rest. A guardian is never killed: at the last of its strength it yields.
// State p.dungeons = {runs: {n: tasks done}, done: Set(n), secrets: Set(n), choices: {n: choice}, v}; p.hall = the hall one is in.
import { HALL_X, isRoom, HALL_COL, HALL_COLS, DUNGEONS, DOOR_SITES, WALL, hallOf, originOf, hallAt, standable, roomAt, doorAt, keepIn, clearOf, inward, spot, posts, does, fixtures, puzzleOf, oathOf, tasksOf, openRoom } from '../dungeons.js';
import { OATH_BY_ID, xpForLevel, wildXp } from '../oaths.js';
import { CREATURES, FIGHT } from '../creatures.js';
import { makeGear, makeConsumable } from './items.js';
import { createMob, engage } from './mobs.js';
import { cancelCast } from './moves.js';
import { dealDamage, heal, clearStatuses } from './combat.js';
import { dismount } from './motion.js';
import { landOk } from './world.js';
import { lavaAt } from '../terrain.js';
import { hallWon } from './rescue.js';
import { q2, clamp } from './util.js';

export const id = 'dungeons';
export const DUNGEON = Object.freeze({
  door: 7, reach: 4.6,            // metres from which a door is entered, and a thing in a hall used
  waves: 2, emptyMs: 6000,        // a room nobody living stands in goes quiet after this
  yieldAt: 0.05,                  // share of health at which a guardian yields
  bossHp: 0.44, mobHp: 0.55,      // against the same creature met outside: a hall is fought many minutes on end
  bossBlow: 0.6, mobBlow: 0.4,   // and how hard it hits: the hall's own rule is fought at the same time
  hurt: { fight: 0.06, boss: 0.05 }, // share of a hero's health one blow of the hall's own rule takes
  first: { xp: 0.5, shards: 12 }, again: { xp: 0.22, shards: 6 }, secret: { shards: 4, gold: 30 },
});
export { tasksOf, openRoom };
const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const whole = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const numbers = (v) => new Set((Array.isArray(v) ? v : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 15));
const touch = (p) => { p.dungeons.v++; p.youDirty = true; p.saveDirty = true; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- the doors outside
export function init(S) {
  S.halls = new Map();
  const taken = [];
  S.dungeonDoors = DOOR_SITES.map((key, i) => {
    const site = S.sagaSites?.get(`${oathOf(i + 1)}:${key}`) ?? { x: OATH_BY_ID[oathOf(i + 1)].center[0], z: OATH_BY_ID[oathOf(i + 1)].center[1] + 300 };
    const c = OATH_BY_ID[oathOf(i + 1)].center;
    // Beside the place the story already names, facing the road home, on level ground.
    let best = null;
    for (let r = 17; r <= 45 && !best; r += 7) for (let k = 0; k < 12 && !best; k++) {
      const a = Math.atan2(site.x - c[0], site.z - c[1]) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6, x = site.x + Math.sin(a) * r, z = site.z + Math.cos(a) * r, y = landOk(x, z);
      if (y == null || lavaAt(x, z) > .1 || S.camps.some((m) => dist(m, { x, z }) < 34) || S.lairs.some((m) => dist(m, { x, z }) < 60)) continue;
      const ry = Math.atan2(c[0] - x, c[1] - z), sx = Math.cos(ry), sz = -Math.sin(ry), fx = Math.sin(ry), fz = Math.cos(ry);
      if (![[3.5, 0], [-3.5, 0], [0, 6], [0, -3], [3, 5], [-3, 5]].every(([s, f]) => { const h = landOk(x + sx * s + fx * f, z + sz * s + fz * f); return h != null && Math.abs(h - y) < 2.4; })) continue;
      best = { x, z, y, ry };
    }
    best ??= { x: site.x + 12, z: site.z, y: S.groundY(site.x + 12, site.z), ry: Math.atan2(c[0] - site.x, c[1] - site.z) };
    taken.push(best);
    return { n: i + 1, name: DUNGEONS[i].name, x: q2(best.x), y: q2(best.y), z: q2(best.z), ry: Math.round(best.ry * 1000) / 1000 };
  });
}
export const world = (S) => ({ dungeons: S.dungeonDoors });
/** Where one stands on coming out: in front of the door, facing away from it. */
const doorOf = (S, n) => (isRoom(n) ? S.roomDoors[n - 16] : S.dungeonDoors[n - 1]);
const outside = (S, n) => { const d = doorOf(S, n); if (isRoom(n)) return { x: d.x + Math.sin(d.ry) * 2.4, z: d.z + Math.cos(d.ry) * 2.4 }; return { x: d.x + Math.sin(d.ry) * 4.5, z: d.z + Math.cos(d.ry) * 4.5 }; };
/** For the save: nobody wakes in a hall that is no longer there. */
export function safePos(S, p) { if (!p.hall) return null; const o = outside(S, p.hall.n); return { x: q2(o.x), y: q2(S.groundY(o.x, o.z)), z: q2(o.z) }; }

// ---------------------------------------------------------------- a player's record
export function join(S, p, saved) {
  const s = plain(saved?.dungeons), st = p.dungeons = { runs: {}, done: numbers(s.done), secrets: numbers(s.secrets), choices: {}, v: 0 };
  p.hall = null;
  for (let n = 1; n <= 15; n++) {
    const at = whole(plain(s.runs)[n], tasksOf(n).length), c = plain(s.choices)[n];
    if (at) st.runs[n] = at;
    if (DUNGEONS[n - 1].choices.some((x) => x[0] === c)) st.choices[n] = c;
  }
}
export const save = (p) => ({ runs: { ...p.dungeons.runs }, done: [...p.dungeons.done], secrets: [...p.dungeons.secrets], choices: { ...p.dungeons.choices } });
export const sig = (p) => `${p.dungeons.v}:${p.hall ? `${p.hall.n}.${p.hall.slot}.${p.hall.v}` : ''}`;
export function view(p) {
  const d = p.dungeons, h = p.hall;
  return { ...save(p), hall: h && { n: h.n, slot: h.slot, at: h.at, open: openRoom(h.n, h.at), z: h.z, who: h.members.size, wave: h.wave, left: h.mobs.filter((m) => m.alive).length, yielded: h.yielded, out: h.out } };
}
export function leave(S, p) { if (p.hall) drop(S, p); }

// ---------------------------------------------------------------- going in and coming out
const company = (p) => p.party ?? p.id;
function hallFor(S, n, p) {
  for (const h of S.halls.values()) if (h.n === n && (h.company === company(p) || [...h.members].some((m) => S.players.get(m)?.party && S.players.get(m).party === p.party))) return h;
  let slot = 0; while (S.halls.has(`${n}:${slot}`)) slot++;
  if (slot >= HALL_COLS) return null;
  const run = p.dungeons.runs[n] ?? 0, at = run >= tasksOf(n).length ? 0 : run;
  const h = { n, slot, key: `${n}:${slot}`, o: originOf(n, slot), company: company(p), at, v: 0, members: new Set(), mobs: [], wave: 0, nextAt: 0, emptyAt: 0, boss: null, yielded: false, calmAt: 0, out: 0, hazAt: 0, beat: 0, marks: [], pools: [], trail: [], z: null, seed: (S.rng() * 1e9) | 0 };
  const t = tasksOf(n), zi = t.findIndex((x) => x.job === 'puzzle');
  h.z = puzzleOf(n).start(h.seed); h.zi = zi;
  if (at > t.findIndex((x) => x.job === 'boss')) h.yielded = true;
  S.halls.set(h.key, h);
  return h;
}
/** The last place of rest at or before the room the company has reached. */
function refuge(h) { let r = 0; for (const x of hallOf(h.n).rooms) if (x.i <= openRoom(h.n, h.at) && does(x, 'rest')) r = x.i; return r; }
function wakeAt(h) { const a = spot(h.n, refuge(h), -.45, 0, 2); return { x: h.o.x + a.x, z: h.o.z + a.z }; }
/** Walk into one of a capital's public rooms: one room for everyone, nothing in it to fight. */
export function enterRoom(S, p, n) {
  if (p.hall || !p.alive || p.duel || p.trade) return;
  if (p.combatUntil > S.t) return S.sysTo(p, 'Not with something at your back. Finish the fight first.');
  const key = `${n}:0`; let h = S.halls.get(key);
  if (!h) S.halls.set(key, h = { n, slot: 0, key, o: originOf(n, 0), company: null, at: 0, v: 0, members: new Set(), mobs: [], wave: 0, boss: null, yielded: false, out: 0, marks: [], pools: [], trail: [], z: null });
  if (p.mount) dismount(S, p, 'self');
  p.casting = null; p.hall = h; h.members.add(p.id); const a = spot(n, 0, -.7, 0);
  p.ry = 0; S.place(p, h.o.x + a.x, h.o.z + a.z, 'hall', { hall: n }); touch(p); S.persist(p);
}
const bump = (S, h) => { h.v++; for (const m of h.members) { const p = S.players.get(m); if (p) p.youDirty = true; } };

export function enter(S, p, n) {
  if (p.hall || !p.alive || p.duel || p.trade) return;
  if (p.combatUntil > S.t) return S.sysTo(p, 'Not with something at your back. Finish the fight first.');
  const h = hallFor(S, n, p); if (!h) return S.sysTo(p, 'The hall is full. Try again in a while.');
  if (p.mount) dismount(S, p, 'self');
  p.casting = null; p.hall = h; h.members.add(p.id);
  const at = wakeAt(h), v = inward(n, refuge(h)); p.ry = Math.atan2(v.x, v.z); S.place(p, at.x, at.z, 'hall', { hall: n });
  if (h.at && !(p.dungeons.runs[n] > 0)) S.sysTo(p, 'Your company is already inside. You join them at the last place of rest.');
  bump(S, h); touch(p); S.persist(p);
}
function drop(S, p) {
  const h = p.hall; p.hall = null; if (!h) return;
  h.members.delete(p.id); touch(p);
  if (!h.members.size) { quiet(S, h); S.halls.delete(h.key); } else bump(S, h);
}
/** Called by Sim.place for any step that ends outside: a stone, a shrine, a duel, a way home. */
export const leftHall = (S, p) => { if (p.hall) drop(S, p); };
export function exit(S, p) { const h = p.hall; if (!h) return; const o = outside(S, h.n); p.ry = doorOf(S, h.n).ry; S.place(p, o.x, o.z, 'hall'); S.persist(p); }

/** May this player's feet be here? Used by Sim.onMove. */
export function mayStand(p, x, z) { const h = p.hall; return h ? x > HALL_X && standable(h.n, x - h.o.x, z - h.o.z, openRoom(h.n, h.at)) : x < HALL_X; }
/** As far along the way from where the body is as the hall allows: for steps that an ability takes. */
export function within(p, x, z) {
  if (!p.hall) return { x, z };
  const n = Math.max(1, Math.ceil(Math.hypot(x - p.x, z - p.z) / .5)); let bx = p.x, bz = p.z;
  for (let i = 1; i <= n; i++) { const ax = p.x + (x - p.x) * i / n, az = p.z + (z - p.z) * i / n; if (!mayStand(p, ax, az)) break; bx = ax; bz = az; }
  return { x: bx, z: bz };
}
/** The fallen wake at the last place of rest, in the hall, and the rooms behind them stay as they were. */
export const hallWake = (p) => (p.hall ? wakeAt(p.hall) : null);
export const respawnAt = (S, p) => hallWake(p);

// ---------------------------------------------------------------- what a hand may do
function use(S, p, k, v) {
  const h = p.hall; if (!h || isRoom(h.n) || !p.alive || typeof k !== 'string') return;
  const f = fixtures(h.n).find((x) => x.k === k); if (!f) return;
  const open = openRoom(h.n, h.at);
  if (f.room > open || Math.hypot(h.o.x + f.x - p.x, h.o.z + f.z - p.z) > DUNGEON.reach) return S.sysTo(p, 'Too far away.');
  const task = tasksOf(h.n)[h.at], D = DUNGEONS[h.n - 1];
  if (f.kind === 'out' || f.kind === 'exit') return exit(S, p);
  if (f.kind === 'board') { if (task?.job === 'board' && v === 'go') advance(S, h, 'The inner door opens. What you open stays open for you.'); return; }
  if (f.kind === 'rest') {
    if (p.combatUntil > S.t) return S.sysTo(p, 'Not while something is still after you.');
    heal(S, p, p, p.mhp); p.mp = p.mmp; p.youDirty = true; return S.sysTo(p, 'You sit for a while. You will go on from here if you leave.');
  }
  if (f.kind === 'secret') {
    if (p.dungeons.secrets.has(h.n)) return;
    p.dungeons.secrets.add(h.n); p.mastery.shards += DUNGEON.secret.shards; p.gold += DUNGEON.secret.gold; touch(p); S.persist(p);
    return S.evTo(p, { type: 'hall', op: 'secret', n: h.n, name: D.secret, text: D.found, ...DUNGEON.secret });
  }
  if (f.kind === 'part') {
    if (task?.job !== 'puzzle') return task && h.zi > h.at ? S.sysTo(p, 'Not yet. Make the room safe first.') : undefined;
    const z = puzzleOf(h.n), room = task.room;
    if (!z.ask(h.z, k)) return;
    const said = z.act(h.z, k, v, z.off?.(h.n, room, k, p.x - h.o.x, p.z - h.o.z));
    say(S, h, { op: 'puzzle', k, text: said, ok: z.solved(h.z) });
    if (z.solved(h.z)) advance(S, h); else bump(S, h);
    return;
  }
  if (f.kind === 'case' && task?.job === 'evidence') {
    const c = D.choices.find((x) => x[0] === v); if (!c) return;
    for (const q of members(S, h)) finish(S, h, q, c);
    advance(S, h);
  }
}
const members = (S, h) => [...h.members].map((m) => S.players.get(m)).filter(Boolean);
const say = (S, h, e) => { for (const p of members(S, h)) S.evTo(p, { type: 'hall', n: h.n, ...e }); };

function advance(S, h, text) {
  const was = openRoom(h.n, h.at); h.at++;
  const now = openRoom(h.n, h.at);
  for (const p of members(S, h)) {
    const r = p.dungeons.runs; if ((r[h.n] ?? 0) < h.at || r[h.n] >= tasksOf(h.n).length) r[h.n] = h.at;
    touch(p);
  }
  h.hazAt = 0; h.emptyAt = 0;
  if (now > was) say(S, h, { op: 'door', i: now - 1, text: text ?? null, room: hallOf(h.n).rooms[now].name });
  bump(S, h);
}
/** What was found is settled by one hand for all who are there; each keeps their own record of it. */
function finish(S, h, p, [key, , standing]) {
  const d = p.dungeons, n = h.n, first = !d.done.has(n);
  d.done.add(n); d.choices[n] = key;
  if (first) S.deed(p, { kind: 'story', oath: oathOf(n), detail: { delta: standing * 2, text: `You brought out what was kept in ${DUNGEONS[n - 1].name.replace(/^The/, 'the')}` } });
  touch(p); p.checkpoint = true;
  S.evTo(p, { type: 'hall', op: 'done', n, first, choice: key });
}

// ---------------------------------------------------------------- the fights
const pick = (oath, role) => { const all = CREATURES.filter((c) => c.oath === oath && c.role === role); return all.find((c) => !FIGHT[c.archetype].fly && !(FIGHT[c.archetype].hover > 0)) ?? all[0]; };
function spawn(S, h, def, room, f, s, extra) {
  const a = spot(h.n, room, f, s, 3), x = h.o.x + a.x, z = h.o.z + a.z, lvl = h.lvl;
  const m = createMob(S, def.id, x, z, extra.lvl ?? lvl, { ...extra, fields: { temp: true, respawnMs: 0, leash: 60, hall: h.n, hallRoom: room, noFly: true, soft: extra.role === 'boss' ? DUNGEON.bossBlow : DUNGEON.mobBlow, ...extra.fields } });
  h.mobs.push(m); return m;
}
function wave(S, h, room, ps) {
  const oath = oathOf(h.n), common = pick(oath, 'common'), vet = pick(oath, 'veteran') ?? common, n = ps.length;
  h.wave++; h.lvl = clamp(Math.round(ps.reduce((a, p) => a + p.lvl, 0) / n), 1, 30);
  const list = h.wave === 1 ? [common, common, ...(n > 1 ? [common] : [])] : [vet, common, ...(n > 1 ? [common] : []), ...(n > 2 ? [vet] : [])];
  h.mobs = [];
  list.forEach((def, i) => { const m = spawn(S, h, def, room, .55, list.length > 1 ? -.7 + 1.4 * i / (list.length - 1) : 0, { hpMul: DUNGEON.mobHp * (1 + .35 * (n - 1)), plain: true }); engage(S, m, ps[i % n]); });
  say(S, h, { op: 'wave', wave: h.wave, of: DUNGEON.waves }); bump(S, h);
}
function rouse(S, h, room, ps) {
  const D = DUNGEONS[h.n - 1], def = CREATURES.find((c) => c.id === D.mob), n = ps.length;
  h.lvl = clamp(Math.round(ps.reduce((a, p) => a + p.lvl, 0) / n), 1, 30); h.mobs = [];
  const m = h.boss = spawn(S, h, def, room, .3, 0, { role: 'boss', name: D.boss, hpMul: DUNGEON.bossHp, scale: .85 });
  // It answers for its whole strength, and then it yields: no blow carries it past that.
  const floor = m.phaseFloor; m.phaseFloor = function () { return Math.max(floor ? floor.call(this) : 0, Math.ceil(this.mhp * DUNGEON.yieldAt)); };
  m.ry = Math.atan2(ps[0].x - m.x, ps[0].z - m.z);
  engage(S, m, ps[0]);
  say(S, h, { op: 'boss', id: m.id, name: D.boss, rule: D.title, how: D.how }); bump(S, h);
}
function yieldUp(S, h) {
  const m = h.boss, D = DUNGEONS[h.n - 1];
  cancelCast(S, m, 'yield'); clearStatuses(m);
  for (const a of [...S.mobs]) if (a.encounterOwner === m.id) S.despawnMob(a);
  m.inert = true; m.invuln = true; m.team = 0; m.state = 'idle'; m.anim = 'idle'; m.tgt = null; m.threat.clear(); m.hp = Math.max(1, m.hp); m.knock = null; m.dash = null; m.casting = null;
  for (const p of S.players.values()) if (p.tgt === m.id) p.tgt = null;
  h.yielded = true; h.calmAt = S.t + 14000; h.marks = []; h.pools = [];
  S.ev({ type: 'boss', op: 'reset', id: m.id, name: m.name, over: true }, m.x, m.z);
  say(S, h, { op: 'yield', name: D.boss, text: D.yields });
  for (const p of members(S, h)) reward(S, h, p);
  advance(S, h);
}
function reward(S, h, p) {
  const first = !p.dungeons.done.has(h.n) && !(p.dungeons.won ??= new Set()).has(h.n), R = first ? DUNGEON.first : DUNGEON.again, rng = S.rng;
  (p.dungeons.won ??= new Set()).add(h.n);
  const xp = Math.round(xpForLevel(p.lvl) * wildXp(p.lvl) * R.xp), gold = (first ? 40 : 15) + p.lvl * 3, items = [];
  const it = makeGear(rng, { oath: oathOf(h.n), cls: p.cls, lvl: Math.min(30, p.lvl + 1), rarity: first ? 'epic' : rng() < .2 ? 'epic' : 'rare' });
  if (S.giveItem(p, it)) items.push(it);
  const draught = makeConsumable(rng, 'potion', first ? 2 : 1); S.giveItem(p, draught);
  p.mastery.shards += R.shards; p.gold += gold; S.giveXp(p, xp);
  hallWon(S, p, h.n);
  S.evTo(p, { type: 'hall', op: 'reward', n: h.n, first, xp, gold, shards: R.shards, items: items.map((i) => ({ id: i.id, name: i.name, rarity: i.rarity, slot: i.slot })) });
  touch(p); S.persist(p);
}
/** Everything that fights leaves, and the room waits to be entered again. */
function quiet(S, h) {
  const boss = h.boss;
  if (boss) for (const a of [...S.mobs]) if (a.encounterOwner === boss.id) S.despawnMob(a);
  for (const m of h.mobs) if (S.ents.has(m.id)) { if (m === boss) S.ev({ type: 'boss', op: 'reset', id: m.id, name: m.name }, m.x, m.z); S.despawnMob(m); }
  h.mobs = []; h.boss = null; h.wave = 0; h.nextAt = 0; h.marks = []; h.pools = []; h.hazAt = 0; h.beat = 0; h.trail = [];
}

// ---------------------------------------------------------------- the hall's own rule
// Two kinds of danger. A mark is painted on the ground and lands when it is full: stand off it. A flood takes the whole floor
// but for the places named safe: stand on one of them. Both are told by shape and by time, never by colour or sound alone.
let serial = 0;
function mark(S, h, m) {
  const e = { type: 'cast', src: `hall:${h.key}`, ability: 'hall/mark', move: 'hall', as: 'nova', label: DUNGEONS[h.n - 1].title, telegraph: true, slot: -1, n: 99, i: ++serial % 1e6, element: OATH_BY_ID[oathOf(h.n)].element,
    aim: { x: q2(h.o.x + m.x), y: 300, z: q2(h.o.z + m.z) }, dir: { x: m.dx ?? 0, z: m.dz ?? 1 }, castTime: m.wind, wind: m.wind, shape: m.shape, radius: m.r ?? m.length, ...(m.inner && { inner: m.inner }), ...(m.length && { length: m.length, width: m.width }) };
  S.ev(e, h.o.x + m.x, h.o.z + m.z);
  h.marks.push({ ...m, at: S.t + m.wind * 1000 });
}
function flood(S, h, kind, safe, wind) {
  S.ev({ type: 'hall', op: 'flood', n: h.n, kind, room: h.hazRoom, wind, safe: safe.map((s) => [q2(s.x), q2(s.z), s.r]) }, h.o.x + safe[0].x, h.o.z + safe[0].z);
  h.marks.push({ shape: 'flood', safe, at: S.t + wind * 1000 });
}
const hits = (m, x, z) => {
  const dx = x - m.x, dz = z - m.z;
  if (m.shape === 'flood') return !m.safe.some((s) => Math.hypot(x - s.x, z - s.z) <= s.r);
  if (m.shape === 'zone') return Math.hypot(dx, dz) <= m.r + .3;
  if (m.shape === 'ring') { const d = Math.hypot(dx, dz); return d <= m.r + .3 && d >= m.inner; }
  const a = dx * m.dx + dz * m.dz, s = Math.abs(dx * m.dz - dz * m.dx); return a >= -.3 && a <= m.length + .3 && s <= m.width / 2 + .3;
};
const local = (h, p) => ({ x: p.x - h.o.x, z: p.z - h.o.z });
/** A strip right across a room, at `f` of the way in. */
function strip(h, room, f, width) { const a = spot(h.n, room, f, -1, 0), b = spot(h.n, room, f, 1, 0), l = Math.hypot(b.x - a.x, b.z - a.z); return { shape: 'line', x: a.x, z: a.z, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, length: l, width }; }

const RULES = [
  (S, h, room) => { const r = hallOf(h.n).rooms[room], deep = Math.abs(inDepth(h, room)), w = deep / 6; for (let i = h.beat % 2; i < 6; i += 2) mark(S, h, { ...strip(h, room, -1 + (i + .5) / 3, w - .5), wind: 2 }); return 3.4; },
  (S, h, room) => { const ps = posts(h.n, room); h.out = h.beat % 4; flood(S, h, 'cold', ps.filter((_, i) => i !== h.out).map((a) => ({ ...a, r: 5 })), 3.2); return 9; },
  (S, h, room) => { const ps = posts(h.n, room); h.out = (h.beat * 3 + 1) % 4; flood(S, h, 'charge', ps.filter((_, i) => i !== h.out).map((a) => ({ ...a, r: 3 })), 3.4); return 9; },
  (S, h, room) => { const ps = posts(h.n, room); h.out = (h.beat * 3 + 2) % 4; flood(S, h, 'tide', ps.filter((_, i) => i !== h.out).map((a) => ({ ...a, r: 3 })), 3.8); return 10; },
  (S, h, room, ps) => { for (const p of ps) { const a = local(h, p); mark(S, h, { shape: 'zone', x: a.x, z: a.z, r: 3, wind: 1.5 }); } return h.beat % 4 === 3 ? 6 : 1; },
  (S, h, room) => { const c = singer(h, room); flood(S, h, 'note', posts(h.n, room).map((a) => behind(c, a, 2.6, 2.8)), 3); return 8.5; },
  (S, h, room) => { const c = spot(h.n, room, 0, 0), turn = h.beat % 2 ? Math.PI / 6 : 0; for (let i = 0; i < 6; i++) { const a = turn + i * Math.PI / 3; mark(S, h, { shape: 'line', x: c.x + Math.sin(a) * 1.5, z: c.z + Math.cos(a) * 1.5, dx: Math.sin(a), dz: Math.cos(a), length: 17, width: 2.8, wind: 1.9 }); } return h.beat % 2 ? 7 : 2.6; },
  (S, h, room, ps) => { for (const p of ps) { const a = local(h, p), at = { ...keepIn(h.n, room, a.x, a.z, 2), r: 3.6 }; mark(S, h, { shape: 'zone', ...at, wind: 1.8, soft: true }); h.pools.push({ ...at, from: S.t + 1800, to: S.t + 17000 }); S.ev({ type: 'hall', op: 'pool', n: h.n, x: q2(at.x), z: q2(at.z), r: at.r, wait: 1.8, ms: 15200 }, p.x, p.z); } while (h.pools.length > 6) h.pools.shift(); return 5; },
  (S, h, room) => { const c = singer(h, room); flood(S, h, 'gaze', posts(h.n, room).map((a) => behind(c, a, 2.4, 2.4)), 3.2); return 8.5; },
  (S, h, room) => { const c = spot(h.n, room, 0, 0); if (h.beat % 2 === 0) { mark(S, h, { shape: 'zone', x: c.x, z: c.z, r: 8, wind: 2 }); return 2.2; } mark(S, h, { shape: 'ring', x: c.x, z: c.z, inner: 8, r: 19, wind: 2 }); return 7; },
  (S, h, room) => { const ps = posts(h.n, room), i = (h.beat * 3 + h.seed) % 4; h.out = i; flood(S, h, 'strike', [{ ...ps[i], r: 4.5 }], 3.8); return 10; },
  (S, h, room, ps) => { const p = ps[h.beat % ps.length]; h.mark = { id: p.id, at: S.t + 4500, room }; S.ev({ type: 'hall', op: 'mark', n: h.n, id: p.id, ms: 4500, spent: h.spent ?? [] }, p.x, p.z); return 9; },
  (S, h, room, ps) => { const a = local(h, ps[h.beat % ps.length]), real = (h.beat * 7 + h.seed) % 4; posts(h.n, room).forEach((o, i) => { const l = Math.hypot(a.x - o.x, a.z - o.z) || 1; mark(S, h, { shape: 'line', x: o.x, z: o.z, dx: (a.x - o.x) / l, dz: (a.z - o.z) / l, length: 26, width: 3.2, wind: 2.4, sham: i !== real }); }); h.out = real; S.ev({ type: 'hall', op: 'sham', n: h.n, room, real, wind: 2.4 }, ps[0].x, ps[0].z); return 7; },
  (S, h, room, ps) => { for (const p of ps) { const t = h.trail.find((q) => q.id === p.id && q.at <= S.t - 1600); if (t) mark(S, h, { shape: 'zone', x: t.x, z: t.z, r: 3, wind: 1.1 }); } return h.beat % 5 === 4 ? 5.5 : .8; },
  (S, h, room) => { const i = h.beat % 5; mark(S, h, { ...strip(h, room, .8 - i * .4, Math.abs(inDepth(h, room)) / 5 - .4), wind: 1.5 }); return i === 4 ? 5 : .9; },
];
const inDepth = (h, room) => { const a = spot(h.n, room, -1, 0, 0), b = spot(h.n, room, 1, 0, 0); return Math.hypot(b.x - a.x, b.z - a.z); };
/** What sings or looks stands at the head of the room; shelter is on the far side of a board or pillar from it. */
const singer = (h, room) => spot(h.n, room, .9, 0);
const behind = (c, a, off, r) => { const l = Math.hypot(a.x - c.x, a.z - c.z) || 1; return { x: a.x + (a.x - c.x) / l * off, z: a.z + (a.z - c.z) / l * off, r }; };

function danger(S, h, room, ps, hurt) {
  h.hazRoom = room;
  if (h.trail.length > 400) h.trail.splice(0, 200);
  if (h.n === 14) for (const p of ps) { const a = local(h, p); h.trail.unshift({ id: p.id, at: S.t, ...a }); }
  const blow = (p, mul = 1) => dealDamage(S, null, p, p.mhp * hurt * mul, OATH_BY_ID[oathOf(h.n)].element, DUNGEONS[h.n - 1].title, { fixed: true, noStatus: true, noCrit: true });
  for (const m of h.marks) if (S.t >= m.at) { m.past = true; if (!m.sham && !m.soft) for (const p of ps) { const a = local(h, p); if (p.alive && hits(m, a.x, a.z)) blow(p); } }
  if (h.marks.some((m) => m.past)) h.marks = h.marks.filter((m) => !m.past);
  if (h.pools.length && S.t >= (h.poolAt ?? 0)) { h.poolAt = S.t + 1000; h.pools = h.pools.filter((q) => q.to > S.t); for (const p of ps) { const a = local(h, p); if (h.pools.some((q) => q.from <= S.t && Math.hypot(q.x - a.x, q.z - a.z) < q.r)) blow(p, .4); } }
  if (h.mark && S.t >= h.mark.at) {
    const p = S.players.get(h.mark.id), a = p && local(h, p); h.spent ??= [];
    if (p?.alive && p.hall === h) {
      const i = posts(h.n, room).findIndex((o, k) => !h.spent.includes(k) && Math.hypot(o.x - a.x, o.z - a.z) < 3.6);
      if (i >= 0) h.spent.push(i); else blow(p, 1.8);
      if (h.spent.length > 3) h.spent = [];
      S.ev({ type: 'hall', op: 'marked', n: h.n, id: p.id, stone: i, spent: h.spent }, p.x, p.z);
    }
    h.mark = null;
  }
  if (!h.hazAt) { h.hazAt = S.t + 4500; return; }
  if (S.t < h.hazAt || h.boss?.bs?.turnUntil > S.t) return;
  const before = h.out, next = RULES[h.n - 1](S, h, room, ps); h.beat++;
  h.hazAt = S.t + next * 1000;
  if (before !== h.out) bump(S, h);
}

export function tick(S) {
  if (!S.halls.size) return;
  for (const h of [...S.halls.values()]) {
    const task = tasksOf(h.n)[h.at], who = members(S, h);
    for (const p of who) if (!mayStand(p, p.x, p.z)) { // pushed, pulled or thrown through a wall
      const r = Math.max(0, roomNear(h, local(h, p))), a = keepIn(h.n, r, p.x - h.o.x, p.z - h.o.z); S.place(p, h.o.x + a.x, h.o.z + a.z, 'bounds');
    }
    // Nothing leaves the room it belongs to, whatever it leapt, dug or was thrown by.
    const pen = (m, room) => { const a = clearOf(h.n, room, keepIn(h.n, room, m.x - h.o.x, m.z - h.o.z, 1.2)), x = h.o.x + a.x, z = h.o.z + a.z; if (x !== m.x || z !== m.z) { m.x = x; m.z = z; m.y = S.groundY(x, z); S.grid.move(m); } };
    for (const m of h.mobs) if (m.alive) pen(m, m.hallRoom);
    if (h.boss) for (const m of S.mobs) if (m.encounterOwner === h.boss.id && m.alive) { m.hall = h.n; pen(m, h.boss.hallRoom); }
    if (h.yielded && h.boss && S.t > h.calmAt) { S.despawnMob(h.boss); h.boss = null; h.mobs = []; }
    if (!task || (task.job !== 'fight' && task.job !== 'boss')) continue;
    const r = hallOf(h.n).rooms[task.room];
    const ps = who.filter((p) => { const a = local(h, p); return p.alive && a.x > r.x0 && a.x < r.x1 && a.z > r.z0 && a.z < r.z1; });
    if (!ps.length) {
      if (h.wave || h.boss) { h.emptyAt ||= S.t + DUNGEON.emptyMs; if (S.t >= h.emptyAt) { quiet(S, h); h.emptyAt = 0; bump(S, h); } }
      continue;
    }
    h.emptyAt = 0;
    const deep = ps.some((p) => { const a = local(h, p); return roomAt(h.n, a.x, a.z, 2.5) === task.room; });
    if (task.job === 'boss') {
      if (!h.boss) { if (deep) rouse(S, h, task.room, ps); continue; }
      if (!h.boss.alive) { quiet(S, h); continue; }
      if (h.boss.hp <= h.boss.mhp * DUNGEON.yieldAt + 1) { yieldUp(S, h); continue; }
      danger(S, h, task.room, ps, DUNGEON.hurt.boss);
      continue;
    }
    if (!h.wave) { if (deep) wave(S, h, task.room, ps); continue; }
    const left = h.mobs.filter((m) => m.alive).length;
    if (left !== h.left) { h.left = left; bump(S, h); }
    if (left) { danger(S, h, task.room, ps, DUNGEON.hurt.fight); continue; }
    if (h.wave >= DUNGEON.waves) { h.mobs = []; h.wave = 0; h.marks = []; h.pools = []; h.beat = 0; h.mark = null; say(S, h, { op: 'held', room: r.name }); advance(S, h); continue; }
    h.nextAt ||= S.t + 2500;
    if (S.t >= h.nextAt) { h.nextAt = 0; wave(S, h, task.room, ps); }
  }
}
/** The room whose walls are nearest. */
function roomNear(h, a) { let b = 0, bd = Infinity; for (const r of hallOf(h.n).rooms) { if (r.i > openRoom(h.n, h.at)) break; const d = Math.hypot(Math.max(r.x0 - a.x, 0, a.x - r.x1), Math.max(r.z0 - a.z, 0, a.z - r.z1)); if (d < bd) { bd = d; b = r.i; } } return b; }

export const messages = {
  hall(S, p, m) {
    if (!p.dungeons || S.t - (p.hallMsg ?? -1e9) < 120) return; p.hallMsg = S.t;
    if (m.op === 'enter') {
      const n = whole(m.n, 15); if (!n) return;
      const d = S.dungeonDoors[n - 1]; if (Math.hypot(d.x - p.x, d.z - p.z) > DUNGEON.door) return S.sysTo(p, 'Too far away.');
      return enter(S, p, n);
    }
    if (m.op === 'use') use(S, p, m.k, typeof m.v === 'string' ? m.v.slice(0, 12) : undefined);
  },
};
/** Offline, with a chosen starting place only: /hall 3 5 goes into the third with five tasks done. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'hall' || !p.dungeons) return false;
  const [n, at] = rest.split(/\s+/).map(Number);
  if (!whole(n, 15)) { exit(S, p); return true; }
  if (p.hall) exit(S, p);
  p.combatUntil = 0; p.dungeons.runs[n] = whole(at, tasksOf(n).length) ?? 0; enter(S, p, n); return true;
}
