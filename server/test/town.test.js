// The capitals' public rooms, the things of their quarters, the practice yards, and a guardian led away instead of fought.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { validate } from '../lib/validate.js';
import { OATHS } from '../../shared/oaths.js';
import { computeStats } from '../../shared/sim/items.js';
import { THINGS, ROOM_OF, TOOLS, JOBS, JOBS_A_DAY, DRILL, YARDS, DIVERT, DIVERTING, casesOf, jobOn, realmOf, roomName } from '../../shared/town.js';
import { HOUSES, LENT, atTable } from '../../shared/houses.js';
import { TOWN_SPOTS } from '../../shared/town-spots.js';
import { DUNGEONS, ROOM_LAST, fixtures, hallAt, hallOf, lie, floorAt, originOf, posts, standable, does, WALK } from '../../shared/dungeons.js';
import { quarterAt, gateOf } from '../../shared/places.js';

const DT = 1 / TICK_HZ; let serial = 0;
function world() { const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, riftFirstMs: 1e9 }), S = sim._S, seen = []; return { sim, S, seen, run(s = .3) { for (let i = 0; i < s * TICK_HZ; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev') seen.push({ to: o.to, ...o.msg.e }); }, of: (op) => seen.filter((e) => e.type === 'town' && e.op === op) }; }
function hero(w, { lvl = 12, saved = null, oath = 'oath-01' } = {}) { const id = `t${++serial}`; w.sim.addPlayer(id, { name: id, oath, cls: 'sorcerer' }, saved); const p = w.S.players.get(id); if (!saved) { p.lvl = lvl; computeStats(p); p.hp = p.mhp; } return p; }
const put = (S, p, x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); p.hx = NaN; S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 2000; };
const send = (w, p, m) => { const v = validate(m); assert.ok(v, JSON.stringify(m)); w.sim.handle(p.id, v); w.run(.25); };
const go = (w, p, N) => { const d = w.S.roomDoors[N - 16]; put(w.S, p, d.x + Math.sin(d.ry) * 2, d.z + Math.cos(d.ry) * 2); send(w, p, { t: 'town', op: 'enter', n: N }); assert.equal(p.hall?.n, N); };
const use = (w, p, k, v) => { const f = fixtures(p.hall.n).find((x) => x.k === k), o = p.hall.o; put(w.S, p, o.x + f.x, o.z + f.z); send(w, p, { t: 'town', op: 'use', k, ...(v != null && { v }) }); };

test('sixty rooms and ninety things stand in their own streets, apart from one another', () => {
  let strayed = 0; assert.equal(THINGS.flat().length, 90);
  for (let n = 1; n <= 15; n++) {
    const T = TOWN_SPOTS[n], c = OATHS[n - 1].center, g = gateOf(n), spots = []; assert.equal(T.doors.length, 16); assert.equal(T.things.length, THINGS[n - 1].length * 4);
    for (const [list, name] of [[T.doors, (i) => ROOM_OF[n - 1][i]], [T.things, (i) => THINGS[n - 1][i].quarter]]) for (let i = 0; i < list.length; i += 4) { const x = list[i], z = list[i + 2]; if (quarterAt(n, x - c[0], z - c[1], g) !== name(i / 4)) { strayed++; assert.equal(list, T.doors, name(i / 4)); } spots.push([x, z]); }
    for (const a of spots) for (const b of spots) if (a !== b) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2.5);
  }
  assert.ok(strayed <= 1, 'the doors stand in the quarter they are named for');
  assert.equal(new Set(THINGS.flat().map((q) => q.text)).size, 90); for (const q of THINGS.flat()) assert.ok(q.text.length < 190, q.name);
});
test('a room is a place of its own: its parts can be reached, its rows do not run into the halls', () => {
  const seen = new Set();
  for (let N = 16; N <= ROOM_LAST; N++) { const o = originOf(N, 0), at = hallAt(o.x + 1, o.z + 1); assert.equal(at.n, N); assert.ok(o.x < 11000); seen.add(`${o.x}:${o.z}`); for (const f of fixtures(N)) assert.ok(standable(N, f.x, f.z, 9) || f.kind === 'street', `${N} ${f.k}`); assert.ok(roomName(N)); }
  assert.equal(seen.size, 60);
});
test('a case is heard and may be heard again; the record of a hall may be altered; the way out is the way in', () => {
  const w = world(), p = hero(w), N = 17, door = w.S.roomDoors[1]; go(w, p, N); use(w, p, 'c0', '2'); assert.equal(p.town.heard[2].c0, 2); const xp = p.xp; use(w, p, 'c0', '1'); assert.equal(p.town.heard[2].c0, 1); assert.equal(p.xp, xp, 'paid for once');
  const D = DUNGEONS[1]; use(w, p, 'desk', D.choices[1][0]); assert.equal(p.dungeons.choices[2], undefined, 'nothing to alter yet'); p.dungeons.done.add(2); p.dungeons.choices[2] = D.choices[0][0]; use(w, p, 'desk', D.choices[1][0]); assert.equal(p.dungeons.choices[2], D.choices[1][0]);
  const save = JSON.parse(JSON.stringify(w.sim.serialize(p.id)));
  use(w, p, 'out0'); assert.equal(p.hall, null); assert.ok(Math.hypot(p.x - door.x, p.z - door.z) < 4); const q = hero(world(), { saved: save }); assert.equal(q.town.heard[2].c0, 1); assert.ok(q.x < 3000, 'nobody wakes in a room that is not there');
  for (const t of casesOf(7)) assert.ok(t.sides.length === 2 && t.text);
});
test('two strangers meet in the same room', () => { const w = world(), a = hero(w), b = hero(w, { oath: 'oath-05' }); go(w, a, 50); go(w, b, 50); assert.equal(a.hall, b.hall); assert.equal(a.hall.members.size, 2); send(w, a, { t: 'duel', op: 'challenge', target: b.id }); send(w, b, { t: 'duel', op: 'accept', from: a.id }); assert.ok(!a.duel, 'no bouts under a roof'); use(w, a, 'out1'); assert.equal(b.hall.members.size, 1); });
test('the bench wants the right tool, costs nothing for the wrong one, and pays three times a day', () => {
  const w = world(), p = hero(w); let paid = 0;
  for (const n of [1, 2, 3, 4]) { go(w, p, n + 30); const gold = p.gold; use(w, p, 'bench'); assert.equal(p.gold, gold); const day = p.town.day, J = jobOn(n, day), wrong = Object.keys(TOOLS).find((t) => t !== J.tool); use(w, p, 'rack', wrong); use(w, p, 'bench'); assert.equal(p.gold, gold); use(w, p, 'rack', J.tool); use(w, p, 'bench'); if (p.gold > gold) paid++; use(w, p, 'bench'); use(w, p, 'out0'); }
  assert.equal(paid, JOBS_A_DAY); for (const J of JOBS) assert.ok(TOOLS[J.tool]);
});
test('the refuge mends anyone and gives one parcel a day', () => { const w = world(), p = hero(w); go(w, p, 46); p.hp = 5; use(w, p, 'rest1'); assert.ok(p.hp > p.mhp * .99); const size = () => p.inventory.filter(Boolean).reduce((a, i) => a + (i.qty ?? 1), 0), had = size(); use(w, p, 'stores'); assert.equal(size(), had + 1); use(w, p, 'stores'); assert.equal(size(), had + 1); });
test('walking a capital is paid once, and nonsense in a save does no harm', () => {
  const w = world(), p = hero(w), T = TOWN_SPOTS[6].things, gold = p.gold;
  for (let k = 0; k < 2; k++) THINGS[5].forEach((_, i) => { put(w.S, p, T[i * 4] + 1, T[i * 4 + 2]); send(w, p, { t: 'town', op: 'thing', n: 6, k: String(i) }); });
  assert.equal(p.town.seen.size, 5); assert.equal(p.gold, gold + 60); assert.equal(w.of('thing').filter((e) => e.all).length, 1);
  for (const bad of [null, 4, 'x', { seen: 9, heard: { 2: 7, __proto__: 1 }, mended: 'a', drill: { 3: 99 } }, { seen: ['99.1', '1.77', {}], heard: [], walked: [0, 16] }]) { const q = hero(world(), { saved: { town: bad } }); assert.equal(q.town.seen.size, 0); assert.deepEqual(q.town.heard, {}); assert.deepEqual(q.town.drill, {}); }
  for (const m of [{ op: 'thing', n: 6, k: 'zz' }, { op: 'use', k: 'out0' }, { op: 'yard', n: 0 }, { op: 'divert', n: 60 }]) send(w, p, { t: 'town', ...m });
  assert.equal(validate({ t: 'town', op: 'enter', n: 99 }) || null, null); assert.equal(validate({ t: 'town', op: 'rob' }) || null, null);
});
test('a yard is level ground by the road; alone, ten marks are stepped off; for two, the one rule of consent holds', () => {
  const w = world(), S = w.S; assert.equal(S.yards.length, 15); assert.equal(new Set(YARDS.map((y) => y.name)).size, 15); for (const y of S.yards) assert.equal(S.regionOf(y.x, y.z), OATHS[y.n - 1].id);
  const p = hero(w), y = S.yards[2]; p.invuln = false; put(S, p, y.x, y.z); send(w, p, { t: 'town', op: 'yard', n: 3 }); let side = 1; const hp = p.hp;
  for (let i = 0; i < 600 && p.drill; i++) { if (p.drill.mark && Math.hypot(p.x - p.drill.mark.x, p.z - p.drill.mark.z) < DRILL.r + .5) { side = -side; put(S, p, y.x + side * 3.6, y.z); } w.run(DT); }
  assert.equal(p.town.drill[3], DRILL.marks); assert.ok(p.hp >= hp, 'nothing in it hurts'); send(w, p, { t: 'town', op: 'yard', n: 3 }); w.run(25); assert.equal(w.of('drill').at(-1).clean, 0); assert.equal(p.town.drill[3], DRILL.marks, 'the best is kept');
  const q = hero(w, { oath: 'oath-04' }); put(S, q, y.x + 4, y.z); send(w, p, { t: 'duel', op: 'challenge', target: q.id }); assert.ok(!p.duel); send(w, q, { t: 'duel', op: 'accept', from: p.id }); assert.ok(p.duel && p.duel === q.duel);
});
test('a guardian can be led away unhurt, in order, by someone who keeps stepping off the marks', () => {
  const w = world(), S = w.S, p = hero(w, { lvl: 14 }), n = 3, m = S.lairs[n - 1].mob, P = S.divertPosts[n - 1]; assert.equal(DIVERT.length, 15);
  put(S, p, P[1].x, P[1].z); send(w, p, { t: 'town', op: 'divert', n }); assert.ok(!S.diverts.has(n), 'the first comes first');
  const xp = p.xp + p.lvl * 1e6; for (const o of P) { put(S, p, o.x, o.z); send(w, p, { t: 'town', op: 'divert', n }); for (let i = 0; i < 900 && S.diverts.get(n) && P[S.diverts.get(n).step] === o; i++) { const d = S.diverts.get(n); if (d.mark && Math.hypot(p.x - d.mark.x, p.z - d.mark.z) < DIVERTING.r + .3) put(S, p, o.x + (p.x > o.x ? -1.9 : 1.9), o.z); w.run(DT); } }
  assert.equal(w.of('divert').at(-1).state, 'gone'); assert.equal(m.alive, false); assert.equal(m.hp, m.mhp); assert.ok(p.alive && p.xp + p.lvl * 1e6 > xp); assert.ok(!S.ents.has(m.id)); S.t = m.respawnAt - 50; w.run(1); assert.ok(m.alive && S.ents.has(m.id), 'it comes back to its ground');
  put(S, p, P[0].x, P[0].z); send(w, p, { t: 'town', op: 'divert', n }); assert.ok(S.diverts.has(n)); m.threat.set(p.id, 5); w.run(.2); assert.ok(!S.diverts.has(n), 'struck, it will not be led'); assert.equal(w.of('divert').at(-1).state, 'broken');
});
test('pillars, large things and steps keep clear of whatever a hand or foot is wanted at', () => {
  for (let n = 1; n <= 15; n++) for (const r of hallOf(n).rooms) {
    const L = lie(n, r.i), here = [...fixtures(n).filter((f) => f.room === r.i), ...(does(r, 'fight') || does(r, 'boss') ? posts(n, r.i) : [])];
    for (const a of [...L.pillars, ...L.things]) { for (const f of here) assert.ok(Math.hypot(a.x - f.x, a.z - f.z) > 1.5, `${n}.${r.i}`); for (const d of hallOf(n).doors) assert.ok(Math.hypot(a.x - d.x, a.z - d.z) > 3, `${n}.${r.i} door`); }
    for (const f of here) { const h = floorAt(n, f.x, f.z); assert.ok(h >= 0 && h <= WALK); }
  }
});

test('an apartment house feeds anyone, lends a bed, says its rule, and is remembered once', () => {
  const w = world(), p = hero(w, { oath: 'oath-05' }); assert.equal(HOUSES.length, 15); assert.equal(new Set(HOUSES.flatMap((h) => [h.rule, ...h.table])).size, 45);
  for (let n = 1; n <= 15; n++) assert.match(roomName(60 + n), / Civic Apartments$/);
  go(w, p, 64); p.hp = 5; const xp = p.xp; use(w, p, 'table'); assert.ok(p.hp > p.mhp * .4); assert.ok(p.xp > xp); const was = p.xp; use(w, p, 'table'); assert.equal(p.xp, was, 'paid for once'); assert.ok(w.of('said').at(-1).text.includes(atTable(4, p.town.day)));
  use(w, p, 'bed'); assert.equal(p.hp, p.mhp); const left = p.boons.rested.until - w.S.t; assert.ok(left > (LENT - 1) * 60000 && left <= LENT * 60000);
  p.boons.rested.until = w.S.t + 45 * 60000; w.run(31); use(w, p, 'bed'); assert.ok(p.boons.rested.until - w.S.t > 43 * 60000, 'a lent bed never shortens a better rest');
  const save = JSON.parse(JSON.stringify(w.sim.serialize(p.id))); use(w, p, 'out0'); assert.equal(p.hall, null); const q = hero(world(), { saved: save, oath: 'oath-05' }); assert.deepEqual([...q.town.supper], [4]);
  for (const bad of ['x', { a: 1 }, [0, 16, '4', null]]) assert.equal(hero(world(), { saved: { town: { supper: bad } } }).town.supper.size, 0);
});
