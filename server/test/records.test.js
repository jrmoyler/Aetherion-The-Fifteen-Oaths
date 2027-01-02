// Records, streaks, achievements and difficulty (shared/sim/records.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATH_BY_ID, OATHS } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { RIFT } from '../../shared/sim/rifts.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { startEvent, activeEvents } from '../../shared/sim/events.js';
import { finish } from '../../shared/sim/regional.js';
import * as records from '../../shared/sim/records.js';
import { ACHIEVEMENTS, DIFFICULTY, REACTION_NAMES, WEAPON_FAMILIES, difficultyMul, restore, empty, familyOf } from '../../shared/sim/records.js';
import { validate } from '../lib/validate.js';

const DT = 1 / TICK_HZ;
const home = OATH_BY_ID['oath-09'].center;
const wild = { x: home[0] + 260, z: home[1] };

function world(opts = {}) {
  const sim = createSim({ seed: 15015, campsPerRegion: 5, firstEventMs: 1e9, allowSpawnParam: true, riftFirstMs: 1000, ...opts });
  const events = [];
  const run = (ticks) => { for (let i = 0; i < ticks; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev') events.push({ to: o.to, e: o.msg.e }); };
  const of = (type) => events.filter((x) => x.e.type === type).map((x) => x.e);
  return { sim, S: sim._S, events, run, of };
}
function hero(w, id = 'hero', saved = null) {
  w.sim.addPlayer(id, { oath: 'oath-09', cls: 'ninja', name: id, spawn: wild }, saved);
  return w.S.players.get(id);
}
function moveTo(S, p, x, z) { p.x = x; p.z = z; p.y = S.groundY(x, z); S.grid.move(p); S.pgrid.move(p); }
const send = (w, p, m) => { const v = validate(m); assert.ok(v, `validator rejects ${JSON.stringify(m)}`); w.sim.handle(p.id, v); };
/** Open, enter and seal the next rift; `between` runs once inside the fight. */
function seal(w, p, { between, linger = 0 } = {}) {
  const { S, run } = w;
  for (let i = 0; i < 400 && !S.rifts.list.length; i++) run(TICK_HZ);
  const r = S.rifts.list[0];
  assert.ok(r, 'a rift opened');
  moveTo(S, p, r.x + 3, r.z); run(2);
  between?.(r);
  if (linger) { for (const m of r.mobs) { m.pow = 0; m.atkReady = 1e12; m.specialReady = 1e12; } run(linger); }
  for (let wave = 1; wave <= 3; wave++) {
    for (const m of [...r.mobs]) if (m.alive) S.kill(m, p);
    run(Math.ceil(RIFT.waveGapMs / 1000 * TICK_HZ) + 2);
  }
  return r;
}

test('an old save loads with an empty record, and garbage never survives a load', () => {
  assert.deepEqual(restore(undefined), empty());
  assert.deepEqual(restore('nonsense'), empty());
  const r = restore({
    diff: 'impossible', rifts: { 2: { ms: 61234.4, n: 3, noHit: 'yes' }, abc: { ms: 5 }, 3: { ms: -1 } },
    bosses: { 'oath-09-boss': { name: 'x'.repeat(200), ms: 90000, n: 0 }, bad: { ms: 'fast' } },
    streaks: { life: { cur: 3, best: 40 }, seal: 7, hunt: { cur: -2, best: 1.6 } },
    ach: { 'first-seal': 1700000000000, invented: 5 }, prog: { dodges: 4, reactions: ['Overload', 'Overload', 'Made Up'], classes: ['swords', 7], shrines: 99 },
  });
  assert.equal(r.diff, 'standard');
  assert.deepEqual(r.rifts, { 2: { ms: 61234, n: 3, noHit: false } });
  assert.deepEqual(Object.keys(r.bosses), ['oath-09-boss']);
  assert.equal(r.bosses['oath-09-boss'].name.length, 60);
  assert.equal(r.bosses['oath-09-boss'].n, 1);
  assert.deepEqual(r.streaks, { life: { cur: 3, best: 40 }, seal: { cur: 0, best: 0 }, hunt: { cur: 0, best: 2 } });
  assert.deepEqual(r.ach, { 'first-seal': 1700000000000 });
  assert.deepEqual(r.prog, { dodges: 4, reactions: ['Overload'], classes: ['swords'], shrines: OATHS.length });

  const w = world();
  const p = hero(w, 'old', { v: 1, name: 'old', oath: 'oath-09', cls: 'ninja', lvl: 4, xp: 0, gold: 0, inventory: [], equipment: {}, quests: [], discovered: ['oath-09'] });
  assert.equal(p.lvl, 4, 'the old save was used');
  assert.deepEqual(w.S.youState(p).records, (({ v, ...rest }) => rest)({ ...empty(), prog: { ...empty().prog } }));
  assert.ok(!('v' in w.S.serialize(p).records));
});

test('a sealed rift records its time per tier, a faster one beats it, and the result card carries the comparison', () => {
  const w = world();
  const p = hero(w);
  const first = seal(w, p, { linger: TICK_HZ * 6 });
  const [slow] = w.of('riftClear');
  assert.ok(slow.record.ms > 6000 && slow.record.best && slow.record.prev === null, JSON.stringify(slow.record));
  const tier = String(first.tier);
  assert.equal(p.records.rifts[tier].ms, slow.record.ms);
  assert.equal(p.records.rifts[tier].n, 1);
  assert.equal(p.records.streaks.seal.cur, 1);
  const rec = w.of('record').filter((e) => e.kind === 'rift');
  assert.deepEqual([rec[0].key, rec[0].ms, rec[0].prev, rec[0].best], [tier, slow.record.ms, null, true]);
  assert.ok(p.records.ach['first-seal'], 'first seal earned');
  assert.ok(w.of('record').some((e) => e.kind === 'achievement' && e.key === 'first-seal' && e.name === 'Mender'));

  p.lvl = 1; // keep the tier
  seal(w, p);
  const fast = w.of('riftClear')[1];
  assert.ok(fast.record.ms < slow.record.ms && fast.record.best);
  assert.equal(fast.record.prev, slow.record.ms);
  assert.equal(p.records.rifts[tier].ms, fast.record.ms);
  assert.equal(p.records.rifts[tier].n, 2);
  assert.equal(p.records.streaks.seal.cur, 2);

  seal(w, p, { linger: TICK_HZ * 9 });
  const slower = w.of('riftClear')[2];
  assert.equal(slower.record.best, false, 'a slower seal is not a best');
  assert.equal(p.records.rifts[tier].ms, fast.record.ms, 'the best stands');
  // what the client is told matches what is saved
  assert.deepEqual(w.S.youState(p).records.rifts, w.S.serialize(p).records.rifts);
});

test('taking a hit inside the rift costs the no-hit flag; a collapse ends the sealing streak', () => {
  const w = world();
  const p = hero(w);
  seal(w, p);
  assert.equal(w.of('riftClear')[0].record.noHit, true);
  assert.ok(p.records.ach['clean-seal']);
  p.lvl = 6;
  const r = seal(w, p, { between: (rift) => { p.hp = p.mhp; dealDamage(w.S, rift.mobs[0], p, 5, null, 'mob/claw'); } });
  const second = w.of('riftClear')[1];
  assert.equal(second.record.noHit, false);
  assert.equal(p.records.rifts[String(r.tier)].noHit, false);
  assert.equal(p.records.streaks.seal.cur, 2);

  for (let i = 0; i < 400 && !w.S.rifts.list.length; i++) w.run(TICK_HZ);
  const lost = w.S.rifts.list[0];
  moveTo(w.S, p, lost.x + 3, lost.z); w.run(2);
  for (const m of lost.mobs) { m.pow = 0; m.atkReady = 1e12; m.specialReady = 1e12; }
  moveTo(w.S, p, lost.x + 400, lost.z);
  w.run(Math.ceil(RIFT.absentMs / 1000 * TICK_HZ) + TICK_HZ);
  assert.ok(w.of('riftFail').length, 'the rift collapsed');
  assert.deepEqual(p.records.streaks.seal, { cur: 0, best: 2 });
});

test('a boss records best time and a no-hit flag, by the kill path and by the boss "down" event', () => {
  const w = world();
  const p = hero(w);
  const lair = w.S.lairs.find((l) => l.oath === 'oath-09');
  const boss = w.S.mobs.find((m) => m.role === 'boss' && m.alive && Math.hypot(m.x - lair.x, m.z - lair.z) < 40);
  assert.ok(boss, 'the lair has its boss');
  // nothing in the lair can touch the hero while the clock runs
  p.invuln = true; p.invulnUntil = 1e12;
  moveTo(w.S, p, boss.x + 2, boss.z);
  dealDamage(w.S, p, boss, 10, null, 'basic/ninja');
  w.run(TICK_HZ * 4);
  boss.hp = 1;
  dealDamage(w.S, p, boss, 50, null, 'basic/ninja');
  w.run(1);
  assert.equal(boss.alive, false);
  const key = boss.def.id;
  const e = p.records.bosses[key];
  assert.ok(e && e.n === 1 && e.noHit === true && e.name === (boss.script?.title ? `${boss.name}, ${boss.script.title}` : boss.name), JSON.stringify(e)); // creature-sim: scripted bosses announce a title, which records appends
  assert.ok(e.ms >= 3900 && e.ms <= 4300, `timed from the first blow: ${e.ms}`);
  const told = w.of('record').find((x) => x.kind === 'boss');
  assert.deepEqual([told.key, told.ms, told.prev, told.best, told.noHit], [key, e.ms, null, true, true]);
  assert.ok(p.records.ach['first-boss'] && p.records.ach['clean-boss']);
  assert.deepEqual(p.records.streaks.hunt, { cur: 1, best: 1 });
  assert.equal(p.records.streaks.life.cur, 1);

  // creature-sim's event, for a boss that did not die through S.kill: credited once, to those who fought it
  const other = w.S.mobs.find((m) => m.role === 'boss' && m.alive && m !== boss);
  other.credit.set(p.id, 100);
  w.S.ev({ type: 'boss', op: 'intro', id: other.id, name: other.name, title: 'the Unwoven', phase: 1, phases: 3 }, other.x, other.z);
  w.S.ev({ type: 'boss', op: 'down', id: other.id, name: other.name }, other.x, other.z);
  w.S.ev({ type: 'boss', op: 'down', id: other.id, name: other.name }, other.x, other.z);
  const second = p.records.bosses[other.def.id];
  assert.equal(second.n, 1, 'credited exactly once');
  assert.equal(second.name, `${other.name}, the Unwoven`);

  // dying ends the hunt and the life streak
  p.invuln = false; p.invulnUntil = 0; p.hp = 1; dealDamage(w.S, other, p, 500, null, 'mob/claw');
  w.run(TICK_HZ);
  assert.equal(p.alive, false);
  assert.deepEqual(p.records.streaks.hunt, { cur: 0, best: 2 });
  assert.equal(p.records.streaks.life.cur, 0);
});

test('a Herald on the road is a boss with its own key', () => {
  const w = world();
  const p = hero(w);
  const ev = startEvent(w.S, 'worldboss', 'oath-09');
  const herald = w.S.ents.get(ev.mob);
  dealDamage(w.S, p, herald, 5, null, 'basic/ninja');
  herald.hp = 1; dealDamage(w.S, p, herald, 50, null, 'basic/ninja');
  w.run(2);
  assert.ok(p.records.bosses['herald:oath-09'], Object.keys(p.records.bosses).join());
  assert.ok(p.records.ach.herald && !p.records.ach['first-boss']);
});

test('achievements light up from what the realm reports: reactions, shrines, glide, mount, dodges, weapon classes', () => {
  const w = world();
  const p = hero(w);
  const mob = w.S.mobs.find((m) => m.role === 'common' && m.alive);
  for (const name of REACTION_NAMES) w.S.ev({ type: 'hit', src: p.id, dst: mob.id, ability: 'x', amount: 1, rx: name }, mob.x, mob.z);
  assert.equal(p.records.prog.reactions.length, REACTION_NAMES.length);
  assert.ok(p.records.ach['first-reaction'] && p.records.ach['all-reactions']);

  for (const o of OATHS.slice(0, 5)) p.discovered.add(o.id);
  w.run(TICK_HZ);
  assert.ok(p.records.ach['five-shrines'] && !p.records.ach['all-shrines']);
  for (const o of OATHS) p.discovered.add(o.id);
  send(w, p, { t: 'move', x: p.x, y: p.y, z: p.z, ry: 0, anim: 'idle' }); p.mo.mode = 'glide'; // the state the simulation keeps; `mv` exists only in snapshots, so feats read from it were never earned
  w.run(TICK_HZ);
  assert.ok(p.records.ach['all-shrines'] && p.records.ach['first-glide'] && !p.records.ach['first-ride']);
  p.mo.mode = 'ground'; p.mount = 'reedwing';
  w.run(TICK_HZ);
  assert.ok(p.records.ach['first-ride']);

  for (let i = 0; i < 9; i++) w.S.ev({ type: 'dodged', dst: p.id, perfect: true }, p.x, p.z);
  w.S.ev({ type: 'dodged', dst: p.id, perfect: false }, p.x, p.z); // an ordinary dodge is not a feat
  assert.ok(!p.records.ach.dodges);
  records.note(w.S, p, 'dodge');
  assert.ok(p.records.ach.dodges);

  assert.equal(familyOf({ arsenal: 'arsenal:short_blades/tanto' }), 'short_blades');
  assert.equal(familyOf({ wclass: 'polearms', arsenal: 'arsenal:swords/saber' }), 'polearms');
  assert.equal(familyOf(null), null);
  w.run(TICK_HZ);
  assert.ok(p.records.prog.classes.includes(familyOf(p.equipment.weapon)), 'the weapon in hand is counted');
  for (const f of WEAPON_FAMILIES) records.note(w.S, p, 'class', f);
  assert.ok(p.records.ach['all-classes']);
  assert.ok(ACHIEVEMENTS.every((a) => a.id && a.name && a.text && a.group));
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
});

test('difficulty scales damage dealt to creatures and taken from them, never between players, and is saved', () => {
  assert.equal(difficultyMul({ k: 'p', records: { diff: 'veteran' } }, { k: 'p', records: { diff: 'story' } }), 1);
  assert.equal(difficultyMul({ k: 'm' }, { k: 'p', records: { diff: 'story' } }), DIFFICULTY.story.taken);
  assert.equal(difficultyMul(null, { k: 'p', records: { diff: 'veteran' } }), DIFFICULTY.veteran.taken, 'world hazards count');
  assert.equal(difficultyMul({ k: 'p', records: { diff: 'story' } }, { k: 'm' }), DIFFICULTY.story.dealt);
  assert.equal(difficultyMul({ k: 'p', records: { diff: 'story' } }, { k: 'm', own: 'p9' }), 1);
  assert.equal(difficultyMul({ k: 'p' }, { k: 'm' }), 1, 'no record means standard');

  const taken = {}, dealt = {};
  for (const diff of ['story', 'standard', 'veteran']) {
    const w = world();
    const p = hero(w);
    send(w, p, { t: 'records', op: 'difficulty', value: diff });
    assert.equal(p.records.diff, diff);
    const mob = w.S.mobs.find((m) => m.role === 'common' && m.alive);
    mob.hp = mob.mhp = 1e6; mob.armor = 0; mob.lvl = p.lvl; p.stats.armor = 0; p.hp = p.mhp = 1e6;
    let a = 0, b = 0;
    for (let i = 0; i < 200; i++) { a += dealDamage(w.S, mob, p, 100, null, 'mob/claw', { noCrit: true }) && 1e6 - p.hp; p.hp = 1e6; }
    for (let i = 0; i < 200; i++) { dealDamage(w.S, p, mob, 100, null, 'basic/ninja', { noCrit: true, raw: true }); b += 1e6 - mob.hp; mob.hp = 1e6; }
    taken[diff] = a / 200; dealt[diff] = b / 200;
    // the number the client shows is the number that was taken
    const last = w.S.evq.filter((x) => x.e.type === 'hit' && x.e.dst === p.id).at(-1).e;
    p.hp = 1e6; const amount = last.amount;
    assert.ok(Math.abs(amount - taken[diff]) / taken[diff] < 0.2);
    assert.equal(w.S.serialize(p).records.diff, diff);
  }
  const near = (x, y) => Math.abs(x - y) < 0.04;
  assert.ok(near(taken.story / taken.standard, DIFFICULTY.story.taken), JSON.stringify(taken));
  assert.ok(near(taken.veteran / taken.standard, DIFFICULTY.veteran.taken), JSON.stringify(taken));
  assert.ok(near(dealt.story / dealt.standard, DIFFICULTY.story.dealt), JSON.stringify(dealt));
  assert.ok(near(dealt.veteran / dealt.standard, DIFFICULTY.veteran.dealt), JSON.stringify(dealt));

  const w = world(), p = hero(w);
  const mob = w.S.mobs.find((m) => m.role === 'common' && m.alive);
  send(w, p, { t: 'records', op: 'difficulty', value: 'veteran' });
  dealDamage(w.S, mob, p, 1, null, 'mob/claw');
  assert.ok(p.combatUntil > w.S.t);
  send(w, p, { t: 'records', op: 'difficulty', value: 'story' });
  assert.equal(p.records.diff, 'veteran', 'no change in the middle of a fight');
  assert.equal(validate({ t: 'records', op: 'difficulty', value: 'godmode' }), null);
  assert.equal(validate({ t: 'records', op: 'wipe' }), null);
});

test('the leaderboard lists the people of this world, best first, and marks the asker', () => {
  const w = world();
  const a = hero(w, 'Ayla'), b = hero(w, 'Bren'), c = hero(w, 'Coro');
  a.records.rifts = { 2: { ms: 80000, n: 1, noHit: false } };
  b.records.rifts = { 2: { ms: 60000, n: 2, noHit: true }, 1: { ms: 50000, n: 1, noHit: false } };
  b.records.bosses = { x: { name: 'X', ms: 1000, n: 1, noHit: true } };
  w.events.length = 0;
  send(w, a, { t: 'records', op: 'board' });
  w.run(1);
  const board = w.events.find((x) => x.to === a.id && x.e.type === 'records')?.e.board;
  assert.ok(board, 'answered privately');
  assert.deepEqual(board.map((r) => r.name), ['Bren', 'Ayla', 'Coro']);
  assert.deepEqual(board.map((r) => r.me), [false, true, false]);
  assert.deepEqual(board[0].rifts, { 1: 50000, 2: 60000 });
  assert.equal(board[0].flawless, 2);
  assert.equal(board[2].top, 0);
  assert.ok(!w.events.some((x) => x.to !== a.id && x.e.type === 'records'));
  assert.ok(c.records);
});

test('world events say where they are, for the map and for late joiners', () => {
  const w = world();
  const p = hero(w);
  w.events.length = 0;
  const surge = startEvent(w.S, 'surge', 'oath-09');
  const herald = startEvent(w.S, 'worldboss', 'oath-04');
  startEvent(w.S, 'storm', 'oath-02');
  w.run(1);
  const told = w.of('world').filter((e) => e.state === 'start');
  assert.equal(told.length, 3);
  for (const e of told) {
    assert.ok(e.id && Number.isFinite(e.x) && Number.isFinite(e.z), JSON.stringify(e));
    assert.ok(e.until > w.S.serverTime() && e.until < w.S.serverTime() + 1e6, 'until is server wall time');
  }
  assert.deepEqual([told[0].x, told[0].z], [Math.round(surge.x), Math.round(surge.z)]);
  const mob = w.S.ents.get(herald.mob);
  assert.equal(told[1].mob, mob.id);
  const listed = activeEvents(w.S);
  assert.deepEqual(listed.map((e) => e.id), told.map((e) => e.id));
  assert.deepEqual([listed[1].x, listed[1].z], [Math.round(mob.x), Math.round(mob.z)], 'a Herald is listed where it walks now');
  const c = OATH_BY_ID['oath-02'].center;
  assert.deepEqual([listed[2].x, listed[2].z], [Math.round(c[0]), Math.round(c[1])]);
  const late = w.sim.addPlayer('late', { oath: 'oath-09', cls: 'sorcerer', name: 'Late' });
  assert.equal(late.world.events.length, 3);
  for (let i = 0; i < 2; i++) { surge.until = w.S.t; w.run(1); } // the warning and the muster
  for (const j of surge.jobs) if (!j.opt || j.opt[2]) finish(w.S, surge, j, p);
  w.run(2);
  assert.ok(w.of('world').some((e) => e.state === 'end' && e.id === surge.id && e.success));
});
