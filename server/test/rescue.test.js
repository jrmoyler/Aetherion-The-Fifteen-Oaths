// Help for a stuck hero (shared/sim/rescue.js): the whole path through the simulation, by the messages a client sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { BOSS_SCRIPTS, heraldScript, wardenScript, finaleScript } from '../../shared/sim/bosses.js';
import { CREATURES, FIGHT } from '../../shared/creatures.js';
import { OATHS } from '../../shared/oaths.js';
import { computeStats } from '../../shared/sim/items.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { teleHits } from '../../shared/sim/moves.js';
import { startEvent } from '../../shared/sim/events.js';
import { trialFor } from '../../shared/ward-trials.js';
import { RIFT } from '../../shared/sim/rifts.js';
import { RESCUE, restore, objectiveOf } from '../../shared/sim/rescue.js';
import { MECHANICS, foeHint, verbOf } from '../../shared/sim/rescue-words.js';
import { validate } from '../lib/validate.js';

const DT = 1 / TICK_HZ;
function world(opts = {}) {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9, riftFirstMs: 1e9, ...opts });
  const seen = [], S = sim._S;
  const run = (ticks = 2) => { for (let i = 0; i < ticks; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev') seen.push({ to: o.to, ...o.msg.e }); };
  const of = (op, to) => seen.filter((e) => e.type === 'rescue' && e.op === op && (!to || e.to === to));
  return { sim, S, seen, run, of };
}
const put = (S, p, x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); p.hov = 0; S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 2000; };
function hero(w, id = 'h1', { oath = 'oath-01', lvl = 20, saved = null } = {}) {
  w.sim.addPlayer(id, { name: id, oath, cls: 'sorcerer' }, saved);
  const p = w.S.players.get(id); p.lvl = lvl; computeStats(p); p.hp = p.mhp; p.mp = p.mmp; return p;
}
const send = (w, p, m) => { const v = validate(m); assert.ok(v, JSON.stringify(m)); w.sim.handle(p.id, v); };
const lair = (S, id) => S.mobs.find((m) => m.model === id && m.lair);
/** One try: walk in, and fall to `mv` of this foe. */
function fallTo(w, p, foe, mv = null) {
  const { S } = w;
  put(S, p, foe.x + 6, foe.z); p.hp = 1; p.invulnUntil = 0; p.invuln = false; p.st.length = 0;
  const was = foe.casting; if (mv) foe.casting = { mv, until: S.t + 1e6, seq: -1, adds: null };
  dealDamage(S, foe, p, 5000, foe.element, `mob/${mv?.as ?? 'claw'}`, {});
  foe.casting = was;
  assert.equal(p.alive, false, 'the hero fell');
  w.run(1);
}
function rise(w, p, at) { w.run(Math.ceil(1.7 * TICK_HZ)); send(w, p, { t: 'respawn', ...(at && { at }) }); assert.ok(p.alive); }

test('tries one and two say nothing, the third gives one hint, the fifth one free offer', () => {
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl'), burst = foe.script.moves['caldera-burst'];
  for (let n = 1; n <= 7; n++) {
    fallTo(w, p, foe, burst);
    assert.equal(w.of('hint').length, n >= 3 ? 1 : 0, `hints after ${n}`);
    assert.equal(!!w.sim._S.youState(p).rescue.offer, n >= 5, `offer after ${n}`);
    rise(w, p); w.run(2);
  }
  assert.equal(w.of('hint')[0].text, MECHANICS['caldera-burst'], 'it speaks of what really felled the hero');
  assert.equal(p.rescue.on.get('furnace-wyrm-vahl').n, 7);
});

test('the hint follows the blow that fell, whatever it was', () => {
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl');
  for (let i = 0; i < 3; i++) { fallTo(w, p, foe, foe.script.moves['cinder-sweep']); rise(w, p); }
  assert.equal(w.of('hint')[0].text, 'Cinder Sweep: it keeps to the ground. Leap it.');
});

test('a retry costs nothing: from the third fall the hero wakes whole at the edge of the fight, or at the shrine if they ask', () => {
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl');
  const gold = p.gold, bag = p.inventory.length, xp = p.xp;
  for (let n = 1; n <= 4; n++) {
    fallTo(w, p, foe);
    const e = w.seen.filter((x) => x.type === 'death' && x.id === p.id).at(-1), d = () => Math.hypot(p.x - foe.home.x, p.z - foe.home.z);
    if (n < 3) { assert.ok(!e.again); rise(w, p); assert.ok(p.hp < p.mhp); continue; }
    assert.ok(e.again && e.wake, 'the client is told before it asks');
    p.inventory = p.inventory.filter((i) => i.key !== 'potion'); rise(w, p, n === 4 ? 'shrine' : null);
    assert.ok(p.inventory.some((i) => i.key === 'potion'), 'a spent belt does not make the next try worse');
    assert.equal(p.hp, p.mhp);
    if (n === 3) { assert.ok(d() > 40 && d() < 92, `${d()} m`); assert.ok(Math.hypot(p.x - e.wake[0], p.z - e.wake[1]) < 1); w.run(40); assert.notEqual(foe.tgt, p.id, 'not woken in front of it'); }
    else assert.ok(d() > 150, 'the shrine when they would rather');
  }
  assert.ok(p.gold >= gold && p.xp >= xp && p.inventory.length >= bag);
});

test('while a companion still holds the fight nobody is set down beside it; once it is lost, they are', () => {
  const w = world(), p = hero(w), q = hero(w, 'h2'), foe = lair(w.S, 'furnace-wyrm-vahl');
  for (let n = 1; n <= 3; n++) { fallTo(w, p, foe); rise(w, p); }
  put(w.S, q, foe.x + 8, foe.z); foe.credit.set(q.id, 1);
  fallTo(w, p, foe); assert.equal(p.rescueLive.again, null); rise(w, p);
  put(w.S, q, foe.x + 400, foe.z);
  fallTo(w, p, foe); assert.ok(p.rescueLive.again?.wake);
});

test('every lair leaves room to wake beside it', () => {
  const w = world(), p = hero(w);
  for (const { id } of CREATURES.filter((c) => c.role === 'boss')) {
    const foe = lair(w.S, id); let e;
    for (let i = 0; i < 3; i++) { fallTo(w, p, foe); e = w.seen.filter((x) => x.type === 'death' && x.id === p.id).at(-1); rise(w, p); }
    assert.ok(e.wake, `${id}: no ground to wake on`);
  }
});

test('the ward takes its share of that foe only, for that hero only', () => {
  const w = world(), p = hero(w), q = hero(w, 'h2'), foe = lair(w.S, 'furnace-wyrm-vahl'), other = lair(w.S, 'geode-titan');
  for (let i = 0; i < 5; i++) { fallTo(w, p, foe); rise(w, p); }
  send(w, p, { t: 'rescue', op: 'accept', key: 'furnace-wyrm-vahl' });
  assert.equal(w.S.youState(p).rescue.offer, null);
  w.run(80); // out of the wake-up grace
  const blow = (src, dst) => { dst.hp = dst.mhp; dst.invuln = false; dst.invulnUntil = 0; dst.st.length = 0; let sum = 0; for (let i = 0; i < 60; i++) { dst.hp = dst.mhp; sum += dealDamage(w.S, src, dst, 60, 'fire', 'mob/claw', { noCrit: true, noStatus: true }); } return sum; };
  const mine = blow(foe, p), theirs = blow(foe, q), elsewhere = blow(other, p), same = blow(other, q);
  assert.ok(Math.abs(mine / theirs - (1 - RESCUE.ward)) < 0.06, `${mine} of ${theirs}`);
  assert.ok(Math.abs(elsewhere / same - 1) < 0.06, 'another foe strikes as ever');
});

test('a warded win is honoured, paid once, and kept out of the records; the next clean win is recorded', () => {
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl');
  const win = () => { const gold = p.gold; put(w.S, p, foe.x + 6, foe.z); if (!foe.alive) w.S.respawnMob(foe); dealDamage(w.S, p, foe, 10, 'fire', 'x', {}); w.run(1); w.S.kill(foe, p); w.run(1250); return p.gold - gold; }; // a minute on, so the next win is its own
  for (let i = 0; i < 5; i++) { fallTo(w, p, foe); rise(w, p); }
  send(w, p, { t: 'rescue', op: 'accept', key: 'furnace-wyrm-vahl' });
  const shards = p.mastery.shards;
  win();
  const won = w.of('won')[0];
  assert.equal(won.n, 5); assert.ok(won.helped && won.gold > 0);
  assert.ok(p.mastery.shards >= shards + RESCUE.purse.shards);
  assert.deepEqual(p.records.bosses, {}, 'no time, no untouched mark');
  assert.ok(!p.records.ach['clean-boss'] && p.records.ach['first-boss']);
  const told = w.seen.find((e) => e.type === 'record' && e.kind === 'boss'); assert.ok(told.helped && !told.best && !told.rank);
  assert.equal(p.rescue.on.size, 0, 'the count is cleared');
  win();
  assert.equal(w.of('won').length, 1, 'an ordinary win is not a comeback');
  assert.equal(p.records.bosses['furnace-wyrm-vahl'].n, 1);
  for (let i = 0; i < 3; i++) { if (!foe.alive) w.S.respawnMob(foe); fallTo(w, p, foe); rise(w, p); }
  win();
  assert.deepEqual([w.of('won').length, w.of('won')[1].gold, w.of('won')[1].shards], [2, 0, 0], 'the line again, the purse once');
});

test('declined, or help turned away: nothing more is offered, and turning it on again brings no ward back', () => {
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl');
  for (let i = 0; i < 5; i++) { fallTo(w, p, foe); rise(w, p); }
  send(w, p, { t: 'rescue', op: 'decline', key: 'furnace-wyrm-vahl' });
  for (let i = 0; i < 4; i++) { fallTo(w, p, foe); rise(w, p); assert.equal(w.S.youState(p).rescue.offer, null); }
  const q = hero(w, 'h2'), titan = lair(w.S, 'geode-titan'); w.run(4);
  send(w, q, { t: 'rescue', op: 'help', on: false });
  for (let i = 0; i < 6; i++) { fallTo(w, q, titan); rise(w, q); }
  assert.equal(w.of('hint', 'h2').length, 0); assert.equal(w.S.youState(q).rescue.offer, null);
  w.run(130); send(w, q, { t: 'rescue', op: 'help', on: true }); assert.equal(q.rescue.help, true);
  fallTo(w, q, titan); rise(w, q); assert.ok(w.S.youState(q).rescue.offer);
  send(w, q, { t: 'rescue', op: 'accept', key: 'geode-titan' }); w.run(130);
  send(w, q, { t: 'rescue', op: 'help', on: false }); w.run(5); send(w, q, { t: 'rescue', op: 'help', on: true });
  assert.deepEqual([w.S.youState(q).rescue.aid, w.S.youState(q).rescue.offer], [[], null]);
});

test('hand-made messages earn nothing', () => {
  for (const m of [{ t: 'rescue' }, { t: 'rescue', op: 'accept' }, { t: 'rescue', op: 'accept', key: 7 }, { t: 'rescue', op: 'accept', key: 'x'.repeat(200) }, { t: 'rescue', op: 'help', on: 'yes' }, { t: 'rescue', op: 'win', key: 'rift' }]) assert.equal(validate(m), null, JSON.stringify(m));
  assert.deepEqual(validate({ t: 'respawn', at: { x: 1 }, x: 9 }), { t: 'respawn' });
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl');
  for (const key of ['furnace-wyrm-vahl', 'rift', '__proto__', 'constructor']) { send(w, p, { t: 'rescue', op: 'accept', key }); w.run(5); }
  assert.equal(p.rescue.on.size, 0);
  for (let i = 0; i < 3; i++) { fallTo(w, p, foe); rise(w, p); }
  send(w, p, { t: 'rescue', op: 'accept', key: 'furnace-wyrm-vahl' });
  assert.equal(p.rescue.on.get('furnace-wyrm-vahl').offer, 0, 'nothing was offered yet');
  w.sim.handle(p.id, { t: 'rescue', op: 'help', on: { a: 1 } }); w.sim.handle(p.id, { t: 'rescue', op: null, key: {} });
  const before = p.hp; send(w, p, { t: 'respawn', at: 'shrine' }); assert.equal(p.hp, before, 'the living are not moved');
});

test('the save: old, garbage, and a round trip', () => {
  for (const s of [undefined, null, 7, 'x', [], { on: 5, beat: {} }, { on: { rift: null, '__proto__': { n: 9 }, 'BAD KEY': { n: 9 } } }]) { const r = restore(s); assert.equal(r.help, true); assert.equal(r.on.size, 0); assert.equal(r.beat.size, 0); }
  const r = restore({ help: false, on: { rift: { n: 1e99, name: 'x'.repeat(500), hint: 'yes', offer: 2 }, a: { n: 2, offer: 2 }, b: { n: -4 }, c: { n: NaN } }, beat: ['rift', 'rift', 4, null, 'NO'] });
  assert.equal(r.help, false); assert.deepEqual([...r.on.keys()], ['rift', 'a']);
  assert.deepEqual([r.on.get('rift').n, r.on.get('rift').name.length, r.on.get('rift').hint, r.on.get('a').offer], [99, 60, false, 0], 'a ward cannot be written in below the fifth try');
  assert.deepEqual([...r.beat], ['rift']);
  assert.ok(restore({ on: Object.fromEntries(Array.from({ length: 900 }, (_, i) => [`k${i}`, { n: 1 }])) }).on.size <= 40);
  const w = world(), p = hero(w), foe = lair(w.S, 'furnace-wyrm-vahl');
  for (let i = 0; i < 5; i++) { fallTo(w, p, foe); rise(w, p); }
  const saved = JSON.parse(JSON.stringify(w.S.serialize(p)));
  const w2 = world(), p2 = hero(w2, 'h1', { saved });
  assert.ok(w2.S.youState(p2).rescue.offer, 'the offer still stands after a reload');
  delete saved.rescue; const w3 = world(), p3 = hero(w3, 'h1', { saved }); assert.equal(p3.rescue.on.size, 0);
});

test('falling to another hero is never counted', () => {
  const w = world(), p = hero(w), q = hero(w, 'h2', { oath: 'oath-02' }), foe = lair(w.S, 'furnace-wyrm-vahl');
  for (let i = 0; i < 6; i++) {
    put(w.S, p, foe.x + 30, foe.z); foe.state = 'chase'; foe.tgt = p.id; p.pvp = q.pvp = true;
    w.S.kill(p, q); w.run(1); rise(w, p);
  }
  assert.equal(p.rescue.on.size, 0); assert.equal(w.of('hint').length, 0);
});

test('a Herald counts by realm, and what a guardian calls counts for the guardian', () => {
  const w = world(), p = hero(w); startEvent(w.S, 'worldboss', 'oath-03');
  const foe = w.S.mobs.find((m) => m.worldBoss);
  fallTo(w, p, foe); assert.equal(p.rescue.on.get('herald:oath-03').n, 1); rise(w, p);
  const boss = lair(w.S, 'mother-of-vials'), add = w.S.mobs.find((m) => m.alive && m.role === 'common' && !m.camp?.storyEncounter); add.encounterOwner = boss.id;
  for (let i = 0; i < 3; i++) { fallTo(w, p, add); rise(w, p); }
  assert.equal(p.rescue.on.get('mother-of-vials').n, 3);
  assert.equal(w.of('hint')[0].text, MECHANICS['egg-sacs']);
});

test('the story fights count: each site is its own objective, and ends when its last defender falls', () => {
  const w = world({ campaign: true }), p = hero(w, 'h1', { lvl: 4 }), site = w.S.storyEncounters.find((s) => s.oath === 'oath-01' && s.storyEncounter === 'ambush');
  const [a, b] = site.mobs, key = objectiveOf(w.S, a);
  assert.equal(key, 'site:oath-01:ambush');
  for (let i = 0; i < 3; i++) { fallTo(w, p, a); rise(w, p); }
  assert.equal(w.of('hint').length, 1);
  w.S.kill(a, p); w.run(1); assert.equal(w.of('won').length, 0); w.S.kill(b, p); w.run(1); assert.equal(w.of('won').length, 1);
});

test('rifts: a collapse is one try for everyone in it, the clock gets its own hint, and a warded seal sets no time', () => {
  const w = world({ riftFirstMs: 1000, riftRetryMs: 1000 }), p = hero(w, 'h1', { oath: 'oath-09' }), { S } = w;
  const open = () => {
    for (let i = 0; i < 400 && !S.rifts.list.length; i++) { put(S, p, OATHS[8].center[0] + 260, OATHS[8].center[1]); p.riftNext = Math.min(p.riftNext ?? S.t, S.t + 500); w.run(TICK_HZ); }
    const r = S.rifts.list[0]; assert.ok(r, 'a rift opened'); put(S, p, r.x + 3, r.z); w.run(2); assert.equal(r.state, 'active');
    for (const m of r.mobs) { m.pow = 0; m.atkReady = 1e12; m.gcd = 1e12; } return r;
  };
  for (let n = 1; n <= 5; n++) { open().deadline = S.t; w.run(2); assert.equal(p.rescue.on.get('rift').n, n); }
  assert.match(w.of('hint')[0].text, /clock/);
  send(w, p, { t: 'rescue', op: 'accept', key: 'rift' });
  const r = open();
  for (let k = 0; k < 3; k++) { for (const m of [...r.mobs]) if (m.alive) S.kill(m, p); w.run(Math.ceil(RIFT.waveGapMs / 1000 * TICK_HZ) + 2); }
  assert.equal(w.of('won')[0]?.key, 'rift'); assert.deepEqual(p.records.rifts, {}); assert.ok(!p.records.ach['swift-seal']);
});

test('a ward trial: the clock counts, quitting does not, and a run on the longer glass sets no best', () => {
  const w = world(), p = hero(w), { S } = w, course = trialFor(1);
  const gate = () => { p.combatUntil = 0; put(S, p, course.points[0].x, course.points[0].z); };
  assert.ok(course.points.length);
  return import('../../shared/districts.js').then(({ DISTRICTS }) => {
    const start = () => { put(S, p, DISTRICTS[0].x, DISTRICTS[0].z); w.run(25); send(w, p, { t: 'district', op: 'start', n: 1 }); w.run(1); const t = p.districtClock.trial; assert.ok(t, 'the trial began'); return t; };
    start(); send(w, p, { t: 'district', op: 'quit', n: 1 }); assert.equal(p.rescue.on.size, 0, 'leaving is not failing');
    for (let n = 1; n <= 5; n++) { start().startedAt = S.serverTime() - course.limit - 50; w.run(1); assert.equal(p.rescue.on.get('trial:1')?.n, n); }
    assert.match(w.of('hint')[0].text, /Sprint/);
    send(w, p, { t: 'rescue', op: 'accept', key: 'trial:1' });
    const t = start(); assert.equal(t.extra, Math.round(course.limit * RESCUE.glass));
    t.startedAt = S.serverTime() - course.limit - 1000; w.run(1); assert.ok(p.districtClock.trial, 'still running past the old limit');
    const last = course.points.at(-1); t.index = course.points.length - 1; t.enteredAt = S.serverTime() - 60000; t.departedAt = 0; put(S, p, last.x, last.z); w.run(1);
    assert.equal(p.districtClock.trial, null);
    assert.equal(w.of('won')[0].key, 'trial:1');
    assert.ok(!p.districts.visits[1].best, 'no time written'); gate();
  });
});

test('twenty seconds idle by an objective earns one hint; moving on, or speaking to someone, does not', () => {
  const w = world({ campaign: true }), p = hero(w, 'h1', { lvl: 1 }), { S } = w;
  const q = [...p.quests.values()].find((x) => !x.done), at = S.youState(p).quests.find((x) => x.id === q.id)?.waypoint; assert.ok(at, 'the first step has a place');
  put(S, p, at.x + 3, at.z + 3);
  w.run(18 * TICK_HZ); assert.equal(w.of('hint').length, 0);
  w.run(6 * TICK_HZ); assert.equal(w.of('hint').length, 1, 'once it has been long enough');
  w.run(60 * TICK_HZ); assert.equal(w.of('hint').length, 1, 'and not again');
  assert.equal(w.of('won').length, 0);
});

test('the same refusal four times from one object earns one word', () => {
  const w = world(), p = hero(w), { S } = w, e = S.objects?.find?.((o) => o.pub?.obj === 'prop') ?? [...S.ents.values()].find((o) => o.pub?.obj === 'prop');
  assert.ok(e, 'the towns have things in them'); put(S, p, e.x + 1, e.z);
  for (let i = 1; i <= 8; i++) { send(w, p, { t: 'interact', id: e.id }); w.run(25); assert.equal(w.of('hint').length, i >= 4 ? 1 : 0, `after ${i}`); }
  for (let i = 0; i < 5; i++) { send(w, p, { t: 'interact', id: 'no-such-thing' }); w.run(5); }
  assert.match(w.of('hint')[1].text, /closer/);
});

// ---------- no hint may be wrong: each is checked against the code the blow is struck with
const scripts = [...Object.values(BOSS_SCRIPTS), ...CREATURES.filter((c) => c.role === 'elite').flatMap((c) => [heraldScript(c), wardenScript(c, 9), wardenScript(c, 1, 0), wardenScript(c, 1, 1)]), finaleScript(BOSS_SCRIPTS['geode-titan'])];
test('every guardian, warden and Herald has a hint for every move, short and without a number', () => {
  for (const sc of scripts) {
    if (sc.signature) assert.ok(MECHANICS[sc.signature], `${sc.id}: signature ${sc.signature}`);
    for (const cause of [null, 'adds', 'pool', sc.basic.id, ...Object.keys(sc.moves)]) {
      const s = foeHint({ script: sc, cause }); assert.ok(s && s.length <= 110 && !/\d|undefined/.test(s), `${sc.id}/${cause}: ${s}`);
    }
  }
  for (const [k, f] of Object.entries(FIGHT)) for (const m of [f.basic, ...f.moves]) assert.ok(foeHint({ fight: f, cause: m.id }), `${k}/${m.id}`);
});
test('the verb read off a move is one that answers it', () => {
  for (const sc of scripts) for (const mv of [...Object.values(sc.moves)]) {
    const s = verbOf(mv); if (!s || mv.shape === 'bolt' || mv.shape === 'strike') continue;
    // The blow as it stands, struck from the origin facing +z at a hero straight ahead.
    const t = { shape: mv.shape, x: 0, z: 0, dx: 0, dz: 1, r: mv.r ?? 0, inner: mv.inner ?? 0, angle: mv.angle, len: mv.len, width: mv.width };
    const name = `${sc.id}/${mv.id}: ${s}`;
    if (/Leap/.test(s)) assert.equal(mv.h, 'low', name);
    if (/Step in/.test(s)) { assert.ok(!teleHits(t, 0, 2, 0.25), name); assert.ok(teleHits(t, 0, mv.inner + 2, 0.25), name); }
    if (/Step back/.test(s)) assert.ok(teleHits(t, 0, 2, 0.25) && !teleHits(t, 0, mv.r + 1, 0.25), name);
    if (/Circle around/.test(s)) assert.ok(teleHits(t, 0, 4, 0.25) && !teleHits(t, 0, -4, 0.25), name);
    if (/off its back/.test(s)) assert.ok(Math.abs(mv.rot) > 3 && !teleHits({ ...t, dz: -1 }, 0, 4, 0.25), name);
    if (/Step aside/.test(s)) assert.ok(teleHits(t, 0, 5, 0.25) && !teleHits(t, mv.width / 2 + 1, 5, 0.25), name);
    if (/between the lines/.test(s)) {
      const hit = (x, z) => Array.from({ length: mv.repeat }, (_, i) => (mv.rot ?? 0) + i * mv.turn).some((a) => teleHits({ ...t, dx: Math.sin(a), dz: Math.cos(a) }, x, z, 0.25));
      const from = mv.rot ?? 0; let gap = false;
      for (let d = 5; d < mv.len; d++) for (let a = from; a < from + mv.turn; a += .02) if (!hit(Math.sin(a) * d, Math.cos(a) * d)) gap = true;
      assert.ok(gap, name);
    }
    if (/Keep walking/.test(s)) assert.ok(mv.retarget && mv.every * 6 >= mv.r - 1.3, name);
    if (/settles/.test(s)) assert.ok(mv.follow && mv.lock * 6.5 > mv.r - 1, name);
  }
});
test('each written mechanic still has the answer it points at', () => {
  const m = (id, mv) => BOSS_SCRIPTS[id].moves[mv];
  assert.ok(m('furnace-wyrm-vahl', 'caldera-burst').inner >= 4 && m('furnace-wyrm-vahl', 'caldera-burst').at === 'self');
  for (const [b, mv] of [['glacier-librarian', 'absolute-zero'], ['elder-graft-behemoth', 'graft'], ['mother-of-vials', 'egg-sacs'], ['crimson-rite', 'the-tithe-ascends'], ['bulwark-prime', 'deploy-sentries']]) assert.ok(m(b, mv).summon?.clear?.stagger > 0, `${b}: clearing what it raises opens it`);
  assert.equal(m('thunderhead-colossus', 'polarity').op, 'polarity');
  for (const mv of ['undertow', 'second-breach']) assert.ok(m('abyssal-maw', mv).follow && m('abyssal-maw', mv).lock > 0);
  assert.ok(m('geode-titan', 'fault-slab').angle < Math.PI - .5);
  const canon = m('hollow-chorus', 'canon'); assert.ok(canon.repeat === 4 && canon.every > .5 && Math.abs(canon.turn * 4 - 2 * Math.PI) < .01 && canon.angle < canon.turn / 2);
  const sweep = m('seraph-last-light', 'lens-sweep'); assert.ok(sweep.turn > 0 && sweep.every > 0 && sweep.turn / sweep.every * 5 < 7, 'close in, the light is slower than a hero');
  assert.ok(m('gravemass', 'collapse').inner >= 4 && m('gravemass', 'collapse-inverting').then === 'repulse-after');
  for (const mv of ['recess', 'recess-full']) assert.ok(m('absent-magistrate', mv).op === 'mirror' && m('absent-magistrate', mv).break);
  assert.ok(Math.abs(m('the-unfolded', 'fold-cross').rot - Math.PI / 4) < .01 && m('the-unfolded', 'fold-plus').then === 'fold-cross');
  assert.ok(m('escapement-engine', 'rewind').break && m('escapement-engine', 'tick').then === 'tock' && Math.abs(m('escapement-engine', 'tock').rot - Math.PI) < .01);
  assert.ok(m('bulwark-prime', 'bombardment').every > 0);
  assert.ok(m('audience-of-one', 'likenesses').op === 'mirror' && m('audience-of-one', 'likenesses').break && m('audience-of-one', 'curtain').then === 'bow');
  assert.ok(m('final-schedule', 'two-convoys').summon.clear.stagger > 0 && m('final-schedule', 'near-gate').r === m('final-schedule', 'far-gate').inner);
  assert.ok(finaleScript(BOSS_SCRIPTS['geode-titan']).moves['closing-hand'].clean > 0);
});
