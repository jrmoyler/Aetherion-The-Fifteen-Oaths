// The fifteen named dungeons (shared/dungeons.js, shared/sim/dungeons.js): every one walked from door to daylight by the messages a client sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { OATHS, regionAt } from '../../shared/oaths.js';
import { CREATURE_BY_ID } from '../../shared/creatures.js';
import { sampleTerrain, waterLevelAt } from '../../shared/terrain.js';
import { computeStats } from '../../shared/sim/items.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { BOSS_SCRIPTS } from '../../shared/sim/bosses.js';
import { DUNGEONS, HALL_Y, hallOf, hallAt, originOf, roomAt, doorAt, standable, fixtures, puzzleOf, spot, posts, does, DOOR_W, WALL } from '../../shared/dungeons.js';
import { DUNGEON, tasksOf, openRoom } from '../../shared/sim/dungeons.js';
import { validate } from '../lib/validate.js';
import { fightHall } from './hallBot.js';

const ALL = Array.from({ length: 15 }, (_, i) => i + 1), DT = 1 / TICK_HZ;
function world(opts = {}) {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, riftFirstMs: 1e9, ...opts }), seen = [], S = sim._S;
  const run = (secs = .2) => { for (let i = 0; i < secs * TICK_HZ; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev') seen.push({ to: o.to, ...o.msg.e }); };
  return { sim, S, seen, run, of: (op) => seen.filter((e) => e.type === 'hall' && e.op === op) };
}
function hero(w, id = 'h1', { lvl = 12, saved = null } = {}) { w.sim.addPlayer(id, { name: id, oath: 'oath-01', cls: 'sorcerer' }, saved); const p = w.S.players.get(id); if (!saved) { p.lvl = lvl; computeStats(p); p.hp = p.mhp; } return p; }
const put = (S, p, x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); p.hx = NaN; S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 2000; };
const send = (w, p, m) => { const v = validate(m); assert.ok(v, JSON.stringify(m)); w.sim.handle(p.id, v); };
const atDoor = (w, p, n) => { const d = w.S.dungeonDoors[n - 1]; put(w.S, p, d.x + Math.sin(d.ry) * 3, d.z + Math.cos(d.ry) * 3); };
const go = (w, p, n) => { atDoor(w, p, n); send(w, p, { t: 'hall', op: 'enter', n }); assert.ok(p.hall, `into ${n}`); w.run(.3); };
const stand = (w, p, a) => put(w.S, p, p.hall.o.x + a.x, p.hall.o.z + a.z);
const use = (w, p, k, v) => { const f = fixtures(p.hall.n).find((x) => x.k === k); stand(w, p, f); send(w, p, { t: 'hall', op: 'use', k, ...(v && { v }) }); w.run(.25); };
/** A way through the puzzle: the shortest, found by trying. */
function solve(n, z0) {
  const z = puzzleOf(n), keys = z.at.map((a) => a[0]), q = [[z0, []]], seen = new Set();
  while (q.length) { const [s, path] = q.shift(); for (const k of keys) for (const [v] of z.ask(s, k)?.options ?? (z.ask(s, k) ? [[undefined]] : [])) { const t = structuredClone(s); z.act(t, k, v, 0); const way = [...path, [k, v]]; if (z.solved(t)) return way; const j = JSON.stringify(t); if (!seen.has(j) && way.length < 14) { seen.add(j); q.push([t, way]); } } }
  return null;
}
const sightFrom = (n, room, k) => { const z = puzzleOf(n), e = z.at.find((a) => a[0] === k), a = spot(n, room, e[1], e[2]), b = spot(n, room, ...z.far[k]), l = Math.hypot(a.x - b.x, a.z - b.z); return { x: a.x + (a.x - b.x) / l * 1.6, z: a.z + (a.z - b.z) / l * 1.6 }; };
/** Do the task the hall is at. */
function step(w, p) {
  const h = p.hall, n = h.n, task = tasksOf(n)[h.at], mid = spot(n, task.room, 0, 0);
  if (task.job === 'board') use(w, p, 'board', 'go');
  else if (task.job === 'puzzle') for (const [k, v] of solve(n, h.z)) { if (puzzleOf(n).far) { stand(w, p, sightFrom(n, task.room, k)); send(w, p, { t: 'hall', op: 'use', k }); w.run(.25); } else use(w, p, k, v); }
  else if (task.job === 'evidence') use(w, p, 'case', DUNGEONS[n - 1].choices[0][0]);
  else {
    const at = h.at;
    for (let i = 0; i < 200 && h.at === at; i++) {
      stand(w, p, mid); p.hp = p.mhp; p.invuln = true; p.invulnUntil = w.S.t + 1e6;
      for (const m of h.mobs) if (m.alive && !m.inert) dealDamage(w.S, p, m, m.mhp, 'fire', 'test', { fixed: true, noCrit: true });
      w.run(.5);
    }
    p.invuln = false; p.invulnUntil = 0;
  }
}

test('the halls are well made: rooms apart, doors between them, everything within reach and nothing in the way', () => {
  for (const n of ALL) {
    const { rooms, doors } = hallOf(n), o = originOf(n, 3);
    assert.equal(rooms.length, 5); assert.equal(doors.length, 4);
    for (const r of rooms) {
      for (const q of rooms) if (q.i > r.i + 1) assert.ok(!(r.x0 < q.x1 + 1 && q.x0 < r.x1 + 1 && r.z0 < q.z1 + 1 && q.z0 < r.z1 + 1), `hall ${n}: rooms ${r.i} and ${q.i} apart`);
      assert.deepEqual([hallAt(o.x + r.x0, o.z + r.z0).n, hallAt(o.x + r.x1, o.z + r.z1).slot], [n, 3]);
      assert.equal(regionAt(o.x + r.cx, o.z + r.cz).id, OATHS[n - 1].id);
    }
    doors.forEach((d, i) => { assert.equal(doorAt(n, d.x, d.z), i); assert.ok(!standable(n, d.x, d.z, i)); assert.ok(standable(n, d.x, d.z, i + 1)); for (const k of [i, i + 1]) assert.equal(roomAt(n, d.x + d.sx * (k > i ? 1.5 : -1.5), d.z + d.sz * (k > i ? 1.5 : -1.5)), k); });
    const fx = fixtures(n);
    for (const f of fx) { assert.equal(roomAt(n, f.x, f.z), f.room, `${n} ${f.k}`); for (const g of fx) if (g !== f) assert.ok(g.k !== f.k && Math.hypot(f.x - g.x, f.z - g.z) > 1.6, `${n}: ${f.k} and ${g.k}`); }
    for (const r of rooms) assert.ok(fx.some((f) => f.room === r.i && (f.kind === 'out' || f.kind === 'exit')), 'a way out of every room');
    assert.ok(fx.some((f) => f.kind === 'rest' && f.room <= rooms.find((r) => does(r, 'boss')).i), 'rest before the guardian');
    assert.deepEqual(tasksOf(n).map((t) => t.job).sort(), ['board', 'boss', 'evidence', 'fight', 'puzzle']);
    const g = sampleTerrain(o.x, o.z); assert.deepEqual([g.h, g.lava], [HALL_Y, 0]); assert.ok(waterLevelAt(o.x, o.z) < 0);
  }
});
test('every puzzle can be solved, none begins solved, and a wrong step never closes the way', () => {
  for (const n of ALL) for (const seed of [1, 99, 12345]) {
    const z = puzzleOf(n), s = z.start(seed); assert.ok(!z.solved(s)); assert.ok(z.rule.length > 60 && z.tell(s));
    let r = seed; const keys = z.at.map((a) => a[0]);
    for (let i = 0; i < 60 && !z.solved(s); i++) { r = Math.imul(r, 1103515245) + 12345 >>> 0; const k = keys[(r >>> 8) % keys.length], ask = z.ask(s, k); if (ask) z.act(s, k, ask.options?.[(r >>> 16) % ask.options.length]?.[0], 5); }
    if (!z.solved(s)) assert.ok(solve(n, s), `dungeon ${n} can still be solved after sixty wrong steps`);
    assert.doesNotThrow(() => JSON.stringify(s)); assert.equal(z.at.map((a) => z.lit(s, a[0])).some((v) => !Number.isFinite(v)), false);
  }
});
test('each has its own guardian, by the name the canon gives its fight', () => {
  for (const n of ALL) { const D = DUNGEONS[n - 1]; assert.equal(CREATURE_BY_ID[D.mob].oath, OATHS[n - 1].id); assert.equal(CREATURE_BY_ID[D.mob].name, D.boss); assert.ok(BOSS_SCRIPTS[D.mob]);
    assert.equal(new Set(DUNGEONS.map((x) => x.how)).size, 15); }
});
test('all fifteen from the door to daylight, and the guardian yields rather than dies', () => {
  for (const n of ALL) {
    const w = world(), p = hero(w); go(w, p, n);
    const gold = p.gold, h = p.hall; let guard = 0, boss = null;
    while (tasksOf(n)[h.at] && guard++ < 12) { const was = h.at; step(w, p); boss ??= h.boss; assert.equal(h.at, was + 1, `hall ${n}: ${tasksOf(n)[was].job}`); if (tasksOf(n)[was].job === 'boss') { assert.ok(h.boss?.alive && h.boss.inert, 'it stands there, and lives'); assert.ok(!w.seen.some((e) => e.type === 'death' && e.id === h.boss.id)); } }
    assert.equal(openRoom(n, h.at), 4); assert.ok(p.gold > gold); assert.ok(p.dungeons.done.has(n)); assert.equal(w.of('reward').length, 1);
    use(w, p, `out4`); assert.equal(p.hall, null); assert.ok(p.x < 2600); assert.equal(w.S.halls.size, 0);
    assert.ok(Math.hypot(p.x - w.S.dungeonDoors[n - 1].x, p.z - w.S.dungeonDoors[n - 1].z) < 8);
    assert.equal(w.S.mobs.filter((m) => m.alive && m.x > 3000).length, 0, 'nothing is left behind');
  }
});
test('walls hold: no step, leap or hand-made message goes through a shut door or into a hall from outside', () => {
  const w = world(), p = hero(w), { S } = w;
  atDoor(w, p, 1); p.corrGrace = 0; const o = originOf(1, 0);
  send(w, p, { t: 'move', x: o.x, y: HALL_Y, z: o.z, ry: 0, anim: 'run' }); assert.ok(p.x < 2600, 'not from outside');
  put(S, p, 0, 300); send(w, p, { t: 'hall', op: 'enter', n: 1 }); assert.equal(p.hall, null, 'not from afar'); w.run(.3);
  go(w, p, 1); const d = hallOf(1).doors[0];
  stand(w, p, { x: d.x, z: d.z - 1.5 }); w.run(1); p.corrGrace = 0;
  send(w, p, { t: 'move', x: o.x + d.x, y: HALL_Y, z: o.z + d.z + .5, ry: 0, anim: 'run' }); assert.ok(p.z < o.z + d.z - 1, 'the door is shut');
  S.place(p, o.x + d.x, o.z + d.z + 12, 'ability'); assert.ok(p.z < o.z + d.z, 'nor by a leap'); assert.ok(p.hall);
  const puzzle = fixtures(1).find((f) => f.kind === 'part'); stand(w, p, puzzle); send(w, p, { t: 'hall', op: 'use', k: puzzle.k }); assert.deepEqual(p.hall.z.on, {}, 'the puzzle waits its turn');
  w.run(.2); assert.ok(standable(1, p.x - o.x, p.z - o.z, 0), 'and whoever is put beyond it is set back');
  for (const m of [{ op: 'use', k: 7 }, { op: 'use' }, { op: 'enter', n: 99 }, { op: 'enter', n: '1' }, { op: 'x' }, {}]) { const v = validate({ t: 'hall', ...m }); if (v) assert.doesNotThrow(() => w.sim.handle(p.id, v)); w.run(.2); }
});
test('the fallen wake at the last rest, a run is kept, and leaving or saving never strands anyone', () => {
  const w = world(), p = hero(w), { S } = w; go(w, p, 2); step(w, p); step(w, p); step(w, p);
  const at = p.hall.at; assert.equal(at, 3); stand(w, p, spot(2, 3, 0, 0)); w.run(1); const boss = p.hall.boss; assert.ok(boss);
  p.invuln = false; p.invulnUntil = 0; dealDamage(S, boss, p, 1e6, 'frost', 'mob/claw', { fixed: true }); assert.equal(p.alive, false); w.run(2);
  assert.ok(w.seen.find((e) => e.type === 'death' && e.id === p.id).hall);
  const s = S.serialize(p); assert.equal(s.dungeons.runs[2], 3);
  send(w, p, { t: 'respawn' }); assert.ok(p.alive && p.hall); assert.equal(hallOf(2).rooms[roomAt(2, p.x - p.hall.o.x, p.z - p.hall.o.z)].i, 2);
  w.run(8); assert.equal(p.hall.boss, null, 'the guardian goes quiet when nobody is there');
  const saved = JSON.parse(JSON.stringify(S.serialize(p))); assert.ok(saved.pos.x < 2600, 'the save puts them at the door');
  S.removePlayer(p.id); assert.equal(S.halls.size, 0);
  const q = hero(w, 'h2', { saved }); assert.equal(q.hall, null); go(w, q, 2); assert.equal(q.hall.at, 3); assert.equal(q.hall.yielded, false);
  q.alive = false; q.hp = 0; q.deadAt = S.t - 5000; send(w, q, { t: 'respawn', at: 'shrine' }); assert.equal(q.hall, null, 'or the shrine, if they would rather');
});
test('a save from before, and a save full of nonsense, both load', () => {
  for (const dungeons of [undefined, null, 7, 'x', [], { runs: { 1: 99, 2: -1, 3: 'x', 4: 2, 77: 1 }, done: [1, 99, 'a', 3], secrets: 5, choices: { 1: 'nope', 2: 'open' } }]) {
    const w = world(), p = hero(w, 'h', { saved: { v: 1, name: 'h', oath: 'oath-01', cls: 'sorcerer', lvl: 3, dungeons } });
    assert.deepEqual(Object.keys(p.dungeons.runs), dungeons?.runs ? ['4'] : []); if (dungeons?.done) assert.deepEqual([...p.dungeons.done], [1, 3]);
  }
});
test('a company shares a hall, and two strangers never do', () => {
  const w = world(), a = hero(w, 'a'), b = hero(w, 'b'), c = hero(w, 'c');
  a.party = b.party = 'party-x'; go(w, a, 5); go(w, b, 5); go(w, c, 5);
  assert.equal(a.hall, b.hall); assert.notEqual(a.hall, c.hall); assert.ok(Math.hypot(a.x - c.x, a.z - c.z) > 250);
  a.party = b.party = null; use(w, a, 'board', 'go'); assert.equal(b.hall.at, 1); assert.equal(b.dungeons.runs[5], 1, 'what is opened is opened for both');
});
test('the hall\'s own rule can hurt, always warns first, and always leaves somewhere to stand', () => {
  for (const n of ALL) {
    const w = world(), p = hero(w, 'h', { lvl: 20 }); go(w, p, n); const h = p.hall, t = tasksOf(n), i = t.findIndex((x) => x.job === 'fight'), room = t[i].room;
    h.at = i; p.dungeons.runs[n] = i; w.run(.2); stand(w, p, spot(n, room, .1, .1)); w.run(.3);
    for (const m of h.mobs) { m.inert = true; m.tgt = null; m.state = 'idle'; m.casting = null; }
    let hurt = 0, safe = 0;
    for (let s = 0; s < 400; s++) {
      p.hp = p.mhp; for (const m of h.mobs) m.hp = m.mhp;
      // stand where nothing that is coming will land: there must always be such a place
      const r = hallOf(n).rooms[room]; let found = false;
      for (let x = r.x0 + 1; x < r.x1 && !found; x += 1) for (let z = r.z0 + 1; z < r.z1 && !found; z += 1) if (h.marks.every((m) => m.shape === 'flood' ? m.safe.some((q) => Math.hypot(q.x - x, q.z - z) < q.r) : m.shape === 'line' ? !((x - m.x) * m.dx + (z - m.z) * m.dz > -.6 && (x - m.x) * m.dx + (z - m.z) * m.dz < m.length + .6 && Math.abs((x - m.x) * m.dz - (z - m.z) * m.dx) < m.width / 2 + .5) : m.shape === 'zone' ? Math.hypot(m.x - x, m.z - z) > m.r + .5 : !(Math.hypot(m.x - x, m.z - z) < m.r + .5 && Math.hypot(m.x - x, m.z - z) > m.inner - .5)) && h.pools.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + .2)) found = true;
      assert.ok(found, `hall ${n}: somewhere is safe`); safe++;
      w.run(.1); if (p.hp < p.mhp) hurt++;
    }
    assert.ok(hurt > 0, `hall ${n}: standing still is not safe`); assert.ok(safe === 400);
    assert.ok(w.seen.some((e) => (e.type === 'cast' && String(e.src).startsWith('hall:')) || (e.type === 'hall' && ['flood', 'pool', 'mark'].includes(e.op))), 'it was announced');
    for (const [k, a] of posts(n, room).entries()) assert.equal(roomAt(n, a.x, a.z, 1), room, `post ${k}`);
  }
});
test('an average hero who meets a hall alone, at its guardians\' hardest level, gets through: the waves and the guardian both', () => {
  for (const n of [3, 10]) { const a = fightHall(n, 'fight'), b = fightHall(n, 'boss'); assert.ok(a.won && a.falls <= 2, `hall ${n}, the waves: ${JSON.stringify(a)}`); assert.ok(b.won && b.falls <= 2, `hall ${n}, the guardian: ${JSON.stringify(b)}`); assert.ok(b.seconds > 45, `hall ${n}: the guardian is still a fight`); }
});
