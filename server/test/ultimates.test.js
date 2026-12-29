// The thirty Oath Ultimates in the authoritative simulation: one per Oath and discipline, charge rules,
// unlock for old saves, deterministic timelines, damage bands against the strongest hotbar slot, boss rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import { applyStatus, dealDamage, hasStatus } from '../../shared/sim/combat.js';
import { OATHS, OATH_BY_ID } from '../../shared/oaths.js';
import { ULTIMATES, ULTIMATE_BY_KIT, ULT_UNIT, ULT_UNLOCK_LEVEL, ULT_UNLOCK_STEP, ultimateFor, ultimateReach } from '../../shared/ultimates.js';
import { CHARGE, MECHANICS, grantCharge } from '../../shared/sim/ultimates.js';
import { SCHOOL_IDS, categoryProblems, elementOf, schoolOf } from '../../shared/ability-elements.js';
import { validate as validateClientMessage } from '../lib/validate.js';

const DT = 0.05;
const mkSim = (opts = {}) => createSim({ seed: 11, bots: 0, campsPerRegion: 4, firstEventMs: 1e9, ...opts });
function join(sim, oath, cls, id = 'c1', saved = null) { sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls }, saved); return sim._S.players.get(id); }
function run(sim, seconds, each) { const out = []; for (let i = 0; i < Math.round(seconds / DT); i++) { each?.(i); out.push(...sim.tick(DT)); } return out; }
const evs = (out, type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);
function arena(sim, p) {
  const S = sim._S, s = S.sanctuaries.find((x) => x.oathId === p.oath);
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const x = s.center[0] + Math.cos(a) * 178, z = s.center[1] + Math.sin(a) * 178;
    if (S.groundY(x, z) < 1 || S.mobs.some((m) => Math.hypot(m.x - x, m.z - z) < 60)) continue;
    p.x = x; p.z = z; p.y = S.groundY(x, z); p.ry = 0; S.grid.move(p); S.pgrid.move(p);
    p.invuln = true; p.invulnUntil = Infinity;
    return p;
  }
  throw new Error('no free spot');
}
/** A passive dummy `dist` metres in front of the player (+z), with a great deal of health. */
function dummy(sim, p, dist = 3, side = 0, fields = {}) {
  const m = createMob(sim._S, 'reef-serpent', p.x + side, p.z + dist, p.lvl, { fields: { respawnMs: 0, temp: true } });
  Object.assign(m, { mhp: 1e6, hp: 1e6, dmg: 0, speed: 0, armor: 0, element: null, ...fields });
  return m;
}
const charge = (p) => { p.ult.forced = true; p.ult.charge = 100; };
const fire = (sim, p, extra = {}) => sim.handle(p.id, { t: 'ult', dir: { x: 0, z: 1 }, ...extra });

test('each Oath and discipline has exactly one ultimate, categorised by the taxonomy', () => {
  assert.equal(ULTIMATES.length, 30);
  assert.equal(new Set(ULTIMATES.map((u) => u.id)).size, 30);
  assert.equal(new Set(ULTIMATES.map((u) => u.name)).size, 30);
  for (const o of OATHS) for (const cls of ['ninja', 'sorcerer']) {
    const list = ULTIMATES.filter((u) => u.oath === o.id && u.cls === cls);
    assert.equal(list.length, 1, `${o.id} ${cls}`);
    const u = list[0];
    assert.equal(ULTIMATE_BY_KIT[o.id][cls], u.id);
    assert.equal(u.element, o.element, `${u.id} uses its Oath's force`);
    assert.deepEqual(categoryProblems(u, o.element), [], u.id);
    assert.equal(elementOf(u), o.element);
    assert.ok(SCHOOL_IDS.includes(schoolOf(u)));
    assert.ok(MECHANICS.includes(u.mech), `${u.id} has a rule set`);
    for (const k of ['tagline', 'lore', 'hook', 'counter']) assert.ok(u[k].length > 12, `${u.id} ${k}`);
    assert.ok(u.duration > u.windup && u.windup >= 0.25 && u.windup <= 1, `${u.id} windup`);
    assert.ok(u.perform.length >= 1, `${u.id} is performed`);
  }
  assert.equal(new Set(ULTIMATES.map((u) => u.mech)).size, 30, 'thirty different rule sets');
});

test('the ult message validates; unknown ops are refused', () => {
  assert.deepEqual(validateClientMessage({ t: 'ult' }), { t: 'ult', op: undefined, target: null, aim: null, dir: null });
  assert.equal(validateClientMessage({ t: 'ult', op: 'steer', aim: { x: 1, z: 2 } }).op, 'steer');
  assert.equal(validateClientMessage({ t: 'ult', op: 'win' }), null);
});

test('locked until level 3, a cleared rift or the road to the lair; an old save gains the slot from fields it already has', () => {
  const sim = mkSim();
  const p = join(sim, 'oath-01', 'ninja');
  arena(sim, p);
  assert.equal(sim._S.youState(p).ult.unlocked, false);
  assert.equal(sim._S.youState(p).ult.id, 'ultimate/oath-01-ninja');
  p.ult.charge = 100;
  fire(sim, p);
  assert.equal(evs(run(sim, 0.1), 'ult').find((e) => e.op === 'fail')?.reason, 'locked');
  p.lvl = ULT_UNLOCK_LEVEL;
  assert.equal(sim._S.youState(p).ult.unlocked, true);
  p.lvl = 1; p.riftClears = 1;
  assert.equal(sim._S.youState(p).ult.unlocked, true);
  // The opening chapter ends at a lair boss: whoever the story sends there has it, whatever their level.
  p.riftClears = 0; p.chainStep = ULT_UNLOCK_STEP;
  assert.equal(sim._S.youState(p).ult.unlocked, true);
  assert.ok(ULT_UNLOCK_LEVEL < 7, 'the finale is fought at about level 7');
  // a save written before this system existed has no `ult` key at all
  const save = sim._S.serialize ? sim._S.serialize(p) : null;
  if (save) {
    delete save.ult; save.lvl = 12;
    const sim2 = mkSim();
    const q = join(sim2, 'oath-01', 'ninja', 'c2', save);
    assert.deepEqual({ ...sim2._S.youState(q).ult }, { id: 'ultimate/oath-01-ninja', unlocked: true, charge: 0, max: 100, active: false, level: ULT_UNLOCK_LEVEL });
  }
});

test('charge: hits dealt and taken, counters, kills and perfect dodges fill it; ultimates and DoTs do not', () => {
  const sim = mkSim();
  const p = join(sim, 'oath-04', 'ninja');
  arena(sim, p);
  const S = sim._S, m = dummy(sim, p);
  dealDamage(S, p, m, 10, 'water', 'basic');
  run(sim, DT);
  assert.ok(Math.abs(p.ult.charge - CHARGE.hit) < 0.01 || Math.abs(p.ult.charge - CHARGE.hit - CHARGE.reaction) < 0.01);
  const c0 = p.ult.charge;
  for (let i = 0; i < 40; i++) dealDamage(S, p, m, 10, null, 'basic');
  run(sim, DT);
  assert.ok(p.ult.charge - c0 <= CHARGE.hitsPerSecond + 1e-6, 'capped per second');
  const c1 = p.ult.charge;
  dealDamage(S, p, m, 10, null, 'ultimate/oath-04-ninja');
  dealDamage(S, p, m, 10, null, 'status/burn', { dot: true });
  run(sim, 1);
  assert.equal(p.ult.charge, c1);
  p.invuln = false;
  dealDamage(S, m, p, 5, null, 'mob/strike');
  run(sim, DT);
  assert.ok(Math.abs(p.ult.charge - c1 - CHARGE.taken) < 0.01);
  const c2 = p.ult.charge;
  S.ev({ type: 'dodged', src: m.id, dst: p.id, perfect: true }, p.x, p.z);
  run(sim, DT);
  assert.ok(Math.abs(p.ult.charge - c2 - CHARGE.dodge) < 0.01);
  const c3 = p.ult.charge;
  m.hp = 1; dealDamage(S, p, m, 50, null, 'basic');
  run(sim, 1.05);
  assert.ok(p.ult.charge >= c3 + CHARGE.kill, 'kill credit');
  grantCharge(S, p, 1000);
  assert.equal(p.ult.charge, 100);
});

test('firing spends the meter, a stun in the wind-up refunds half, and it cannot be fired twice', () => {
  const sim = mkSim();
  const p = join(sim, 'oath-05', 'ninja');
  arena(sim, p); charge(p);
  dummy(sim, p, 5); // an ultimate needs somebody to be for
  fire(sim, p);
  assert.equal(p.ult.charge, 0);
  assert.equal(p.ult.active, true);
  applyStatus(sim._S, p, 'stun', 1, 1, null);
  const out = run(sim, 0.2);
  assert.ok(evs(out, 'ult').some((e) => e.op === 'end' && e.cancelled));
  assert.equal(p.ult.charge, CHARGE.refund);
  assert.equal(p.ult.active, false);
});

/** Fire one ultimate at a wall of dummies and return what happened. */
function trial(def, { seed = 11, boss = false, play = null } = {}) {
  const sim = mkSim({ seed });
  const p = join(sim, def.oath, def.cls);
  arena(sim, p);
  const S = sim._S;
  const front = dummy(sim, p, 3, 0, boss ? { role: 'boss' } : {});
  const others = [dummy(sim, p, 5, 1.5), dummy(sim, p, 6, -1.5)];
  front.hp = front.mhp; charge(p); p.stats.crit = 0; // bands are measured without critical hits
  const start = { x: front.x, z: front.z };
  S.rng = (() => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); })();
  sim.handle(p.id, { t: 'ult', dir: { x: 0, z: 1 }, aim: { x: front.x, z: front.z }, target: front.id });
  const out = run(sim, def.duration + 1.5, (i) => play?.(sim, p, front, i * DT));
  const hits = evs(out, 'hit').filter((h) => h.ability === def.id);
  const onFront = hits.filter((h) => h.dst === front.id).reduce((s, h) => s + h.amount, 0);
  const per = new Map(); for (const h of hits) per.set(h.dst, (per.get(h.dst) ?? 0) + h.amount);
  const heaviest = Math.max(0, ...per.values());
  return { sim, p, front, others, out, hits, onFront, heaviest, moved: Math.hypot(front.x - start.x, front.z - start.z), stages: evs(out, 'ult') };
}
/** What the strongest hotbar slot does to the same dummy: the reference for the damage bands. */
function slotFive() {
  const sim = mkSim();
  const p = join(sim, 'oath-01', 'sorcerer');
  arena(sim, p);
  const front = dummy(sim, p, 3);
  let total = 0;
  for (let i = 0; i < 200; i++) total += dealDamage(sim._S, p, front, ULT_UNIT, null, 'ref', { noCrit: true });
  return total / 200;
}
// What each rule set needs from the player to show its full value.
const PLAY = {
  rimestance: (sim, p, f, t) => { if (t > 0.5 && p.cds[0] <= sim._S.t) { sim.handle(p.id, { t: 'cast', slot: 0, target: f.id, dir: { x: 0, z: 1 } }); } },
  cadence: (sim, p, f, t) => { for (let b = 1; b <= 4; b++) if (Math.abs(t - (0.3 + b * 0.55)) < 0.026) sim.handle(p.id, { t: 'ult' }); },
  rail: (sim, p, f, t) => { if (Math.abs(t - (0.3 + 2.3)) < 0.026) sim.handle(p.id, { t: 'ult' }); },
  ledger: (sim, p, f, t) => { if (t > 0.5 && t < 6 && Math.round(t / 0.05) % 10 === 0) dealDamage(sim._S, p, f, 60, null, 'basic', { noCrit: true }); },
  understudies: (sim, p, f, t) => { if (t > 0.5 && t < 8 && Math.round(t / 0.05) % 10 === 0) dealDamage(sim._S, p, f, 60, null, 'basic', { noCrit: true }); },
  adjourn: (sim, p, f, t) => { if (t > 1 && t < 6.5 && Math.round(t / 0.05) % 10 === 0) dealDamage(sim._S, p, f, 60, null, 'basic', { noCrit: true }); },
  mirror: (sim, p, f, t) => { if (t > 0.6 && t < 4 && Math.round(t / 0.05) % 10 === 0) { p.invuln = false; dealDamage(sim._S, f, p, 9, null, 'mob/strike', { noCrit: true }); p.invuln = true; } },
  assay: (sim, p, f, t) => { if (t < 0.06) applyStatus(sim._S, f, 'burn', 6, 0.1, p, 30); },
  veins: (sim, p, f, t) => { if (t > 0.7 && t < 10 && Math.round(t / 0.05) % 10 === 0) dealDamage(sim._S, p, f, 40, null, 'basic', { noCrit: true }); },
};
// Rule sets whose worth is not damage to one target.
const SUPPORT = new Set(['rescue', 'overclock', 'vow', 'rewind', 'mirror']);

test('every ultimate fires, runs its timeline, ends, and stays inside its damage band', () => {
  const ref = slotFive();
  const report = [], bad = [];
  for (const def of ULTIMATES) {
    const r = trial(def, { play: PLAY[def.mech] });
    const ops = r.stages.map((e) => e.op);
    assert.equal(ops[0], 'start', `${def.id} starts`);
    assert.ok(ops.includes('stage'), `${def.id} has stages`);
    assert.equal(ops.filter((o) => o === 'end').length, 1, `${def.id} ends once`);
    assert.equal(r.p.ult.active, false);
    assert.equal(r.sim._S.ults.length, 0);
    const ratio = r.heaviest / ref; // the hardest-hit enemy of three
    report.push(`${def.id} ${def.name}: ${ratio.toFixed(2)}`);
    // The reference is one hit of the sixth slot (its zone form totals about 1.75 with its ticks).
    if (SUPPORT.has(def.mech) ? ratio > 2.6 : ratio < 1.15 || ratio > 4.3) bad.push(`${def.id} ${ratio.toFixed(2)}`);
    for (const h of r.hits) assert.equal(h.element, def.element);
  }
  if (process.env.ULT_REPORT) console.log(report.join('\n'));
  assert.deepEqual(bad, [], 'outside the damage band');
});

test('timelines are deterministic: the same seed and inputs replay the same events', () => {
  for (const def of ULTIMATES) {
    const sig = (r) => JSON.stringify(r.stages.map((e) => [e.op, e.stage ?? '', e.x ?? 0, e.z ?? 0]).concat(r.hits.map((h) => [h.dst === r.front.id ? 'f' : 'o', h.amount])));
    assert.equal(sig(trial(def, { play: PLAY[def.mech] })), sig(trial(def, { play: PLAY[def.mech] })), def.id);
  }
});

test('bosses are never moved, held, frozen or removed by an ultimate', () => {
  for (const def of ULTIMATES) {
    const r = trial(def, { boss: true, play: PLAY[def.mech] });
    assert.ok(r.moved < 0.01, `${def.id} moved a boss ${r.moved.toFixed(2)} m`);
    assert.ok(r.front.alive, `${def.id} removed a boss`);
    const hard = r.out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === 'status' && o.msg.e.dst === r.front.id && ['stun', 'root', 'freeze', 'stagger', 'shock'].includes(o.msg.e.status));
    assert.equal(hard.length, 0, `${def.id} hard control on a boss`);
  }
});

test('skill hooks pay: a true cadence, a green rail, a criss-cross, a gathered well, a pinned caldera', () => {
  const by = (mech) => ULTIMATES.find((u) => u.mech === mech);
  const cad = by('cadence');
  assert.ok(trial(cad, { play: PLAY.cadence }).onFront > trial(cad).onFront * 1.5);
  assert.ok(trial(cad, { play: PLAY.cadence }).stages.some((e) => e.stage === 'crescendo'));
  const rail = by('rail');
  const early = (sim, p, f, t) => { if (Math.abs(t - 0.9) < 0.026) sim.handle(p.id, { t: 'ult' }); };
  const green = trial(rail, { play: PLAY.rail }), vented = trial(rail), quick = trial(rail, { play: early });
  assert.equal(green.stages.find((e) => e.stage === 'shot').grade, 'green');
  assert.equal(vented.stages.find((e) => e.stage === 'shot').grade, 'vented');
  assert.ok(green.onFront > vented.onFront * 1.6 && green.onFront > quick.onFront * 1.6);
  const dash = by('dashes');
  const back = (sim, p, f) => sim.handle(p.id, { t: 'ult', op: 'steer', aim: { x: f.x, z: f.z } });
  const away = (sim, p) => sim.handle(p.id, { t: 'ult', op: 'steer', aim: { x: p.x, z: p.z + 40 } });
  assert.ok(trial(dash, { play: back }).onFront > trial(dash, { play: away }).onFront * 1.2, 'crossing seams over a target pays');
  const cal = by('caldera');
  const pin = (sim, p, f, t) => { if (Math.abs(t - 3) < 0.026) applyStatus(sim._S, f, 'slow', 3, 0.3, p); };
  assert.ok(trial(cal, { play: pin }).onFront > trial(cal).onFront * 1.1);
});

test('the execution removes ordinary enemies under a fifth and only cuts a boss', () => {
  const def = ULTIMATES.find((u) => u.mech === 'execute');
  const sim = mkSim(); const p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
  const a = dummy(sim, p, 3), b = dummy(sim, p, 5, 2), c = dummy(sim, p, 6, -2, { role: 'boss' });
  a.hp = a.mhp * 0.15; b.hp = b.mhp * 0.1; c.hp = c.mhp * 0.1;
  fire(sim, p);
  const out = run(sim, 3);
  assert.equal(a.alive, false); assert.equal(b.alive, false); assert.equal(c.alive, true);
  const removed = evs(out, 'ult').filter((e) => e.stage === 'removed').map((e) => e.dst);
  assert.ok(removed.includes(a.id) && removed.includes(b.id) && !removed.includes(c.id)); // the boss's own adds may be removed too
  assert.ok(hasStatus(p, 'invuln') || p.invuln);
});

test('the rescue mends and cleanses the party; the rewind returns people and never lowers health', () => {
  let def = ULTIMATES.find((u) => u.mech === 'rescue');
  let sim = mkSim(); let p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
  const friend = join(sim, 'oath-01', 'ninja', 'c2');
  Object.assign(friend, { x: p.x + 4, z: p.z }); sim._S.grid.move(friend); sim._S.pgrid.move(friend);
  friend.hp = friend.mhp * 0.2; applyStatus(sim._S, friend, 'poison', 8, 0.08, null, 3);
  fire(sim, p); run(sim, 1);
  assert.ok(friend.hp >= friend.mhp * 0.5);
  assert.equal(hasStatus(friend, 'poison'), null);
  assert.ok(hasStatus(friend, 'shield'));

  def = ULTIMATES.find((u) => u.mech === 'rewind');
  sim = mkSim(); p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
  dummy(sim, p, 6);
  const x0 = p.x, z0 = p.z; p.hp = p.mhp * 0.9;
  fire(sim, p); run(sim, 0.8);
  p.x += 6; sim._S.grid.move(p); sim._S.pgrid.move(p); p.hp = p.mhp * 0.3;
  run(sim, 1.5);
  sim.handle(p.id, { t: 'ult' }); // recall early
  const out = run(sim, 0.2);
  assert.ok(Math.hypot(p.x - x0, p.z - z0) < 0.01);
  assert.ok(p.hp >= p.mhp * 0.89);
  assert.ok(evs(out, 'ult').some((e) => e.stage === 'recall'));
});

/** Everything one hero does to a lone boss: with the signature alone, or with the ultimate and plain attacks. */
function onLoneBoss(def, what) {
  const sim = mkSim(), p = join(sim, def.oath, def.cls); arena(sim, p);
  const S = sim._S, m = dummy(sim, p, def.cls === 'ninja' ? 3.5 : 9, 0, { role: 'boss', radius: 1.5 }), at = { x: m.x, z: m.z };
  let total = 0;
  if (what === 'ult') { charge(p); fire(sim, p, { aim: at, target: m.id }); } else sim.handle(p.id, { t: 'cast', slot: 5, target: m.id, aim: at, dir: { x: 0, z: 1 } });
  const out = run(sim, what === 'ult' ? def.duration + 2 : 11, (i) => {
    p.stats.crit = 0; p.hp = p.mhp;
    if (what !== 'ult') return;
    if (i > 12 && p.cds[0] <= S.t) sim.handle(p.id, { t: 'cast', slot: 0, target: m.id, dir: { x: 0, z: 1 } });
    sim.handle(p.id, { t: 'ult', op: 'steer', aim: at });
    if (def.mech === 'rail' || def.mech === 'cadence') PLAY[def.mech](sim, p, m, i * DT);
  });
  for (const h of evs(out, 'hit')) if (h.src === p.id && h.dst === m.id && (what !== 'ult' || h.ability === def.id)) total += h.amount;
  return total;
}

test('against a lone boss every ultimate is worth at least three of the hero’s own signature, and none is worth six', () => {
  const report = [], bad = [];
  for (const def of ULTIMATES) {
    const r = onLoneBoss(def, 'signature'), u = onLoneBoss(def, 'ult'), x = u / r;
    report.push(`${def.id} ${def.name}: signature ${r.toFixed(0)}, ultimate ${u.toFixed(0)}, x${x.toFixed(2)}`);
    if (!(x >= 3 && x <= 6)) bad.push(report.at(-1));
  }
  if (process.env.ULT_REPORT) console.log(report.join('\n'));
  assert.deepEqual(bad, []);
});

test('an ultimate is never thrown at nobody: out of reach it is refused with the distance and keeps its charge', () => {
  for (const def of ULTIMATES.filter((u) => u.shape !== 'target')) {
    const sim = mkSim(), p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
    const S = sim._S; for (const m of [...S.mobs]) if (Math.hypot(m.x - p.x, m.z - p.z) < 90) S.despawnMob(m);
    const reach = ultimateReach(def), far = dummy(sim, p, reach + 5);
    fire(sim, p, { target: far.id, aim: { x: far.x, z: far.z } });
    const fail = evs(run(sim, 0.1), 'ult').find((e) => e.op === 'fail');
    assert.equal(fail?.reason, 'reach', def.id); assert.equal(fail.reach, Math.round(reach)); assert.equal(p.ult.charge, 100); assert.equal(!!p.ult.active, false);
  }
});

test('a short fan turns to face whoever is in reach, and one that finds nobody after all gives half back', () => {
  const def = ULTIMATES.find((u) => u.mech === 'assay');
  let sim = mkSim(), p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
  const near = dummy(sim, p, -4); // behind
  fire(sim, p); let out = run(sim, 2);
  assert.ok(evs(out, 'hit').some((h) => h.dst === near.id && h.ability === def.id));
  sim = mkSim(); p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
  const gone = dummy(sim, p, 4); fire(sim, p); sim._S.despawnMob(gone);
  out = run(sim, 2);
  assert.ok(evs(out, 'ult').some((e) => e.op === 'end' && e.missed)); assert.equal(p.ult.charge, CHARGE.refund);
});

test('a mending ultimate may still be spent on the wounded with no enemy near', () => {
  const def = ULTIMATES.find((u) => u.mech === 'rescue');
  const sim = mkSim(), p = join(sim, def.oath, def.cls); arena(sim, p); charge(p);
  for (const m of [...sim._S.mobs]) if (Math.hypot(m.x - p.x, m.z - p.z) < 90) sim._S.despawnMob(m);
  p.hp = p.mhp * 0.4; fire(sim, p); run(sim, 1.2);
  assert.equal(p.ult.charge, 0); assert.ok(p.hp > p.mhp * 0.6);
});

test('a broken lock cancels before taking health or carrying the caster', () => {
  for (const oath of ['oath-03', 'oath-12']) for (const gone of [true, false]) {
    const sim = mkSim(), p = arena(sim, join(sim, oath, 'ninja')), m = dummy(sim, p, 6);
    const before = [p.x, p.z, p.hp];
    charge(p); fire(sim, p, { target: m.id });
    if (gone) sim._S.despawnMob(m);
    else { m.x += 60; sim._S.grid.move(m); }
    const events = evs(run(sim, .6), 'ult');
    assert.deepEqual([p.x, p.z, p.hp], before);
    assert.equal(p.ult.charge, CHARGE.refund);
    assert.ok(events.some(e => e.op === 'end' && e.cancelled));
  }
});

test('steering Railbreaker moves the sight and resolves the shot on that line', () => {
  const sim = mkSim(), p = arena(sim, join(sim, 'oath-15', 'sorcerer'));
  const front = dummy(sim, p, 9), side = dummy(sim, p, 0, 9);
  charge(p); fire(sim, p, { aim: front });
  run(sim, .6);
  sim.handle(p.id, { t: 'ult', op: 'steer', aim: side });
  const events = evs(run(sim, .5), 'ult');
  assert.ok(events.some(e => e.stage === 'sight' && e.dx > .99));
  fire(sim, p);
  run(sim, .2);
  assert.ok(side.hp < side.mhp && front.hp === front.mhp);
});

test('a dash ultimate stopped by a wall the sim cannot see is believed once, and only along its way', () => {
  const sim = mkSim(), p = arena(sim, join(sim, 'oath-01', 'ninja')); dummy(sim, p); sim.tick(DT);
  const from = { x: p.x, z: p.z }; charge(p); fire(sim, p);
  let moved = null; for (let i = 0; i < 40 && !moved; i++) moved = evs(sim.tick(DT), 'teleport')[0] ?? null;
  assert.ok(moved && p.short, 'the sim carried the hero to the full length'); p.budget = 0; p.corrGrace = 0;
  const at = (k, side = 0) => { const x = from.x + (moved.x - from.x) * k + side, z = from.z + (moved.z - from.z) * k; return { t: 'move', x, y: sim._S.groundY(x, z), z, ry: 0, anim: 'idle' }; };
  const n = sim._S.stats.corrections;
  sim.handle(p.id, at(0.4, 5)); assert.equal(p.short !== null, true); assert.equal(sim._S.stats.corrections, n + 1, 'nowhere near the way');
  p.budget = 0; const stop = at(0.4); sim.handle(p.id, stop);
  assert.ok(Math.hypot(p.x - stop.x, p.z - stop.z) < 0.01, 'landed at the wall'); assert.equal(p.short, null);
});
