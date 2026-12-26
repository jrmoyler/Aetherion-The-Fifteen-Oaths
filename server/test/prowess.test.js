// Stagger meters, finishers, perfect-dodge pay and the style rank (shared/sim/prowess.js): each rule, and each way to cheat it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { computeStats } from '../../shared/sim/items.js';
import { dealDamage, applyStatus } from '../../shared/sim/combat.js';
import { BOSS_SCRIPTS, stagger } from '../../shared/sim/bosses.js';
import { DODGE, dodgeBlocks } from '../../shared/sim/motion.js';
import * as records from '../../shared/sim/records.js';
import { POISE, FINISHER, STYLE, RANKS, GRADE_REWARD, COUNTER_REFUND_MS, pressPoise, addStyle, gradeOf, rankIndex, finisherDamage } from '../../shared/sim/prowess.js';
import { validate } from '../lib/validate.js';

/** A hero at a creature's side, the creature awake but never acting, so only the rule under test moves the numbers. */
function duel({ id = 'geode-titan', cls = 'ninja', n = 1, elite = false } = {}) {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9 }), S = sim._S;
  const foe = elite ? S.mobs.find((m) => m.role === 'elite' && !m.script && m.alive && !m.fl) : S.mobs.find((m) => m.model === id && m.lair);
  assert.ok(foe);
  for (const m of [...S.mobs]) if (m !== foe && m.alive && Math.hypot(m.x - foe.x, m.z - foe.z) < 200) S.despawnMob(m);
  const heroes = [];
  for (let i = 0; i < n; i++) {
    sim.addPlayer(`h${i}`, { name: `Hero${i}`, oath: foe.oath ?? 'oath-05', cls });
    const p = S.players.get(`h${i}`);
    p.lvl = foe.lvl; computeStats(p); p.hp = p.mhp; p.mp = p.mmp; p.invuln = false;
    put(S, p, foe.x + (foe.radius ?? 1) + 2, foe.z + i * 0.5);
    heroes.push(p);
  }
  const events = [];
  const hush = () => { foe.gcd = S.t + 1e7; foe.atkReady = 1e12; foe.specialReady = 1e12; foe.cds[(foe.script?.basic ?? foe.fight?.basic)?.id] = S.t + 1e7; if (foe.bs) foe.bs.forced.length = 0; };
  const run = (sec) => { for (let i = 0; i < Math.max(1, Math.round(sec * TICK_HZ)); i++) { hush(); for (const e of new Set(sim.tick(1 / TICK_HZ).map((o) => o.msg?.e).filter(Boolean))) events.push(e); } };
  const send = (p, m) => { const v = validate(m); assert.ok(v, JSON.stringify(m)); sim.handle(p.id, v); };
  dealDamage(S, heroes[0], foe, 1, null, 'test/poke', {});
  run(foe.script ? 5 : 1);
  heroes.forEach((p, i) => put(S, p, foe.x + (foe.radius ?? 1) + 2, foe.z + i * 0.5));
  if (foe.poise) foe.poise.v = 0;
  for (const p of heroes) { p.prowess.v = 0; p.prowess.last = null; p.prowess.recent.length = 0; }
  events.length = 0;
  const of = (type, op) => events.filter((e) => e.type === type && (op === undefined || e.op === op));
  const fill = () => { for (let i = 0; i < 80 && (foe.poise?.v ?? 0) < POISE.max; i++) pressPoise(S, foe, 20); };
  return { sim, S, foe, heroes, p: heroes[0], events, run, send, of, fill };
}
function put(S, p, x, z) { p.x = x; p.z = z; p.y = S.groundY(x, z); p.hov = 0; S.grid.move(p); S.pgrid.move(p); p.budgetT = S.t; p.corrGrace = S.t + 5000; }
const finish = (d, p = d.p) => d.send(p, { t: 'finisher', target: d.foe.id });

test('a full meter breaks a boss, opens one finisher, and the finisher deals its capped share', () => {
  const d = duel(); d.fill(); d.run(0.05);
  const [open] = d.of('poise', 'broken');
  assert.equal(open.why, 'poise'); assert.equal(open.sec, POISE.bossSec);
  assert.ok(d.of('boss', 'break').length === 1 && d.foe.strikeUntil > d.S.t, 'the boss is staggered');
  const hp = d.foe.hp, want = finisherDamage(d.p, d.foe);
  assert.ok(want <= Math.ceil(d.foe.mhp * FINISHER.bossShare));
  finish(d);
  assert.equal(d.foe.hp, hp, 'nothing lands on the press');
  d.run(FINISHER.wind + 0.1);
  assert.equal(d.of('finisher', 'start').length, 1);
  const hits = d.of('hit').filter((h) => h.ability === 'finisher');
  assert.equal(hits.length, 1); assert.equal(hits[0].amount, want); assert.equal(hits[0].crit, false);
  assert.equal(hp - d.foe.hp, want, 'exposed, countered or not, it is the named share and no more');
});

test('spamming the finisher, or a second hero pressing it, lands nothing more', () => {
  const d = duel({ n: 2 }); d.fill(); d.run(0.05);
  for (let i = 0; i < 30; i++) { finish(d); finish(d, d.heroes[1]); d.run(0.05); }
  d.run(FINISHER.wind + 0.2);
  assert.equal(d.of('hit').filter((h) => h.ability === 'finisher').length, 1);
  assert.equal(d.of('finisher', 'start').length, 1);
  assert.ok(d.of('finisher', 'fail').every((e) => e.reason === 'closed'));
});

test('the server refuses a finisher that is out of range, too high, mounted, stunned, casting, dead, on a dead or unbroken target', () => {
  const why = (set, foeBroken = true) => {
    const d = duel(); if (foeBroken) { d.fill(); d.run(0.05); }
    set(d); finish(d); d.run(0.05);
    assert.equal(d.of('finisher', 'start').length, 0);
    d.run(FINISHER.wind + 0.1);
    assert.equal(d.of('hit').filter((h) => h.ability === 'finisher').length, 0);
    return d.of('finisher', 'fail')[0]?.reason;
  };
  assert.equal(why(() => {}, false), 'closed');
  assert.equal(why((d) => put(d.S, d.p, d.foe.x + d.foe.radius + FINISHER.reach + 1, d.foe.z)), 'range');
  assert.equal(why((d) => { d.p.hov = 9; }), 'range');
  assert.equal(why((d) => { d.p.mount = { id: 'horse' }; }), 'mounted');
  assert.equal(why((d) => { applyStatus(d.S, d.p, 'stun', 2, 1, d.foe); }), 'stunned');
  assert.equal(why((d) => { d.p.casting = { until: d.S.t + 5000 }; }), 'casting');
  assert.equal(why((d) => d.S.kill(d.p, d.foe)), 'dead');
  assert.equal(why((d) => d.S.kill(d.foe, d.p)), 'target');
  assert.equal(why((d) => d.run(POISE.bossSec + 0.1)), 'closed', 'too late');
  for (const target of [undefined, 4, 'x'.repeat(60), {}]) assert.ok(!validate({ t: 'finisher', target }));
  const d = duel(); d.send(d.p, { t: 'finisher', target: 'nobody' }); d.run(0.05);
  assert.equal(d.of('finisher', 'fail')[0].reason, 'target');
  d.run(0.3); d.send(d.p, { t: 'finisher', target: d.p.id }); d.run(0.05);
  assert.equal(d.of('finisher', 'fail')[1].reason, 'target', 'nor oneself');
});

test('a hero who dies in the wind-up lands nothing, and one in it cannot be struck', () => {
  const d = duel(); d.fill(); d.run(0.05); finish(d);
  assert.equal(dodgeBlocks(d.S, d.foe, d.p, 'test/claw'), true, 'protected while committed'); d.run(0.05);
  assert.equal(d.of('dodged').filter((e) => e.perfect).length, 0, 'and that is no perfect dodge');
  d.S.kill(d.p, d.foe); d.run(1);
  assert.equal(d.of('hit').filter((h) => h.ability === 'finisher').length, 0);
});

test('poise: a break locks the meter, each one asks for more, parties need more, an idle meter drains', () => {
  const d = duel(); d.fill(); d.run(0.05);
  assert.equal(pressPoise(d.S, d.foe, 50), 0, 'nothing while broken');
  d.run(POISE.bossSec + 0.2); assert.equal(pressPoise(d.S, d.foe, 50), 0, 'nor just after');
  d.run(POISE.lockMs / 1000);
  assert.ok(Math.abs(pressPoise(d.S, d.foe, 20) - 20 * (1 - POISE.tire)) < 1e-9);
  const v = d.foe.poise.v; d.run(POISE.idleMs / 1000 - 1); assert.equal(d.foe.poise.v, v);
  d.run(3); assert.ok(d.foe.poise.v < v);
  d.foe.bs.n = 3; d.foe.poise.n = 0; assert.ok(Math.abs(pressPoise(d.S, d.foe, 22) - 10) < 1e-9);
});

test('a full meter waits for a signature mechanic, and answering the mechanic opens the finisher at once', () => {
  const d = duel(); d.foe.bs.obj = { adds: [], clear: null }; d.fill(); d.foe.bs.obj = { adds: [{ alive: true }] };
  const { S, foe } = d;
  foe.bs.obj = null; foe.bs.guard = 0.5; d.run(1);
  assert.equal(d.of('poise', 'broken').length, 0, 'a guarded boss is not broken by the meter');
  foe.bs.guard = 1; d.run(0.1);
  assert.equal(d.of('poise', 'broken').length, 1);
  const e = duel(); pressPoise(e.S, e.foe, 60);
  stagger(e.S, e.foe, 7, 'broken'); e.run(0.05);
  const [open] = e.of('poise', 'broken');
  assert.equal(open.why, 'broken'); assert.equal(open.sec, 7, 'as long as the mechanic gives');
  assert.ok(Math.abs(e.foe.poise.v - 60 * POISE.keep) < 1, 'half the meter is kept');
  finish(e); e.run(FINISHER.wind + 0.1);
  assert.equal(e.of('hit').filter((h) => h.ability === 'finisher').length, 1);
});

test('an elite carries a meter too; ordinary creatures and pets do not', () => {
  const d = duel({ elite: true }); d.fill(); d.run(0.05);
  assert.equal(d.of('poise', 'broken')[0]?.sec, POISE.eliteSec);
  finish(d); d.run(FINISHER.wind + 0.1);
  const h = d.of('hit').find((x) => x.ability === 'finisher');
  assert.ok(h && h.amount <= Math.ceil(d.foe.mhp * FINISHER.eliteShare));
  const plain = d.S.mobs.find((m) => m.alive && m.role !== 'elite' && !m.script);
  assert.equal(pressPoise(d.S, plain, 50), 0);
});

test('the meter is forgotten when the creature leaves the fight', () => {
  const d = duel(); pressPoise(d.S, d.foe, 60); d.run(0.3);
  put(d.S, d.p, d.foe.x + 400, d.foe.z); d.run(30);
  assert.equal(d.foe.poise, null);
  assert.equal(d.S.poised.size, 0);
});

test('a perfect dodge fills the meter once, and the answer to it hits harder and hurries techniques back', () => {
  const d = duel(); const { S, p, foe } = d;
  d.send(p, { t: 'dodge' });
  assert.equal(dodgeBlocks(S, foe, p, 'test/claw'), true); assert.equal(dodgeBlocks(S, foe, p, 'test/claw'), true);
  d.run(0.05);
  assert.equal(d.of('dodged').filter((e) => e.perfect).length, 1);
  assert.equal(Math.round(foe.poise.v), POISE.perfect, 'its opening is not paid a second time');
  assert.ok(d.p.prowess.v >= STYLE.perfect * 0.9);
  p.cds[1] = S.t + 9000; const at = p.cds[1];
  d.events.length = 0; dealDamage(S, p, foe, 10, null, 'test/answer', {}); d.run(0.05);
  assert.equal(d.of('hit')[0].counter, true);
  assert.equal(p.cds[1], at - COUNTER_REFUND_MS);
  dealDamage(S, p, foe, 10, null, 'test/answer', {}); d.run(0.05);
  assert.equal(p.cds[1], at - COUNTER_REFUND_MS, 'one answer for each opening');
  assert.ok(DODGE.perfectMs > 0);
});

test('every fourth basic strike in a row is heavy; a wide swing counts once', () => {
  const d = duel(); const { S, p, foe } = d, key = 'basic/ninja';
  for (let i = 0; i < 8; i++) { dealDamage(S, p, foe, 1, null, key, {}); dealDamage(S, p, foe, 1, null, key, {}); d.run(p.basic?.cooldown ?? 0.6); }
  assert.deepEqual(d.of('hit').filter((_, i) => i % 2 === 0).map((h) => !!h.heavy), [0, 0, 0, 1, 0, 0, 0, 1].map(Boolean));
  assert.equal(d.of('hit').filter((h) => h.heavy).length, 2);
});

test('style: variety beats one button, a blow costs it, idling loses it', () => {
  const play = (ids) => { const d = duel(); for (const a of ids) { dealDamage(d.S, d.p, d.foe, 1, null, a, {}); d.run(1.6); } return d; };
  const varied = play(['a', 'b', 'c', 'd', 'e', 'a', 'b', 'c']), same = play(Array(8).fill('a'));
  assert.ok(varied.p.prowess.v > 30 && same.p.prowess.v < 10, `${varied.p.prowess.v} against ${same.p.prowess.v}`);
  const before = varied.p.prowess.v;
  dealDamage(varied.S, varied.foe, varied.p, 5, null, 'test/claw', {}); varied.run(0.05);
  assert.ok(varied.p.prowess.v <= before - STYLE.hurt);
  addStyle(varied.S, varied.p, 40, 'test'); varied.run(12);
  assert.ok(varied.p.prowess.v < 5);
  assert.ok(varied.of('style').every((e) => RANKS.includes(e.rank) && e.v >= 0 && e.v <= 100));
});

test('the grade is the rank held for half the fight, one better untouched; it is stored and paid once', () => {
  assert.equal(gradeOf([10, 0, 0, 0, 0], false), 'D'); assert.equal(gradeOf([4, 1, 5, 0, 0], false), 'B');
  assert.equal(gradeOf([0, 0, 0, 6, 4], true), 'S'); assert.equal(gradeOf([0, 0, 0, 0, 0], false), 'D');
  assert.equal(rankIndex(100), 4);
  const d = duel(); const { S, p, foe } = d;
  for (let i = 0; i < 20; i++) { p.prowess.v = 95; d.run(0.5); }
  const gold = p.gold; d.events.length = 0;
  S.kill(foe, p); d.run(0.1);
  const recs = d.of('record').filter((e) => e.kind === 'boss');
  assert.equal(recs.length, 1);
  assert.equal(recs[0].rank, 'S'); assert.equal(recs[0].prevRank, null);
  assert.equal(recs[0].gold, GRADE_REWARD.S.gold * foe.lvl); assert.ok(p.gold - gold >= recs[0].gold && recs[0].xp > 0);
  const saved = JSON.parse(JSON.stringify(records.save(p)));
  const key = Object.keys(saved.bosses)[0];
  assert.equal(records.restore(saved).bosses[key].rank, 'S');
  saved.bosses[key].rank = 'SSS'; assert.equal(records.restore(saved).bosses[key].rank, undefined, 'an invented rank does not load');
});

test('a boss far below the hero pays no grade bonus', () => {
  const d = duel(); d.p.lvl = d.foe.lvl + 8;
  for (let i = 0; i < 10; i++) { d.p.prowess.v = 95; d.run(0.5); }
  d.S.kill(d.foe, d.p); d.run(0.1);
  const r = d.of('record').find((e) => e.kind === 'boss');
  assert.equal(r.rank, 'S'); assert.equal(r.gold, 0); assert.equal(r.xp, 0);
});

test('every follow-up in a boss chain is a real move whose first beat belongs to that phase', () => {
  let chains = 0;
  for (const [id, sc] of Object.entries(BOSS_SCRIPTS)) for (const [phase, map] of Object.entries(sc.chain ?? {})) for (const [from, to] of Object.entries(map)) {
    chains++; assert.ok(sc.moves[to] && sc.phases[phase].moves.includes(from), `${id} phase ${phase}: ${from} then ${to}`);
  }
  assert.ok(chains >= 8);
});
