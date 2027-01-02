// Boss scripts as data: shape of every script, fairness floors, and the signature mechanics with their counters
// and their failures. The full fights are in boss-fights.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATURES, CREATURE_BY_ID, FIGHT, AFFIXES } from '../../shared/creatures.js';
import { CLASSES } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { createSim } from '../../shared/sim/index.js';
import { computeStats } from '../../shared/sim/items.js';
import { dealDamage, hasStatus } from '../../shared/sim/combat.js';
import { BOSS_SCRIPTS, MIN_WIND, PARTY_HP, wardenScript, wardenAffixes, heraldScript } from '../../shared/sim/bosses.js';
import { startMove, moveDamage, teleHits, teleEscape } from '../../shared/sim/moves.js';

const FAMILIES = ['claw', 'bite', 'bolt', 'slam', 'nova', 'roar', 'charge', 'dive', 'breath', 'sweep', 'summon', 'burrow', 'phase'];
const SHAPES = ['strike', 'circle', 'ring', 'cone', 'line', 'bolt', 'summon', 'self'];
const bosses = CREATURES.filter((c) => c.role === 'boss');

function arena(bossId, n = 1) {
  const sim = createSim({ seed: 15015, bots: 0, firstEventMs: 1e9 });
  const S = sim._S;
  const boss = S.mobs.find((m) => m.model === bossId && m.lair);
  for (const m of [...S.mobs]) if (m !== boss && m.alive && Math.hypot(m.x - boss.x, m.z - boss.z) < 200) S.despawnMob(m);
  const players = [];
  for (let i = 0; i < n; i++) {
    sim.addPlayer(`h${i}`, { name: `Hero${i}`, oath: boss.oath, cls: 'sorcerer' });
    const p = S.players.get(`h${i}`);
    p.lvl = boss.lvl; computeStats(p); p.hp = p.mhp;
    p.x = boss.x + 12 + i; p.z = boss.z + i; p.y = S.groundY(p.x, p.z); S.grid.move(p); S.pgrid.move(p);
    players.push(p);
  }
  const events = [];
  const run = (sec) => { for (let i = 0; i < sec * TICK_HZ; i++) for (const o of sim.tick(1 / TICK_HZ)) if (o.msg?.e) events.push(o.msg.e); };
  const start = () => { dealDamage(S, players[0], boss, 1, null, 'test/poke', {}); run(4); boss.gcd = S.t + 1e7; boss.cds[boss.basic.id] = S.t + 1e7; boss.bs.forced.length = 0; if (boss.casting) run(4); const intro = events.filter((e) => e.type === 'boss' || e.move === 'intro'); events.length = 0; events.push(...intro); players.forEach((q) => { q.hp = q.mhp; }); };
  return { sim, S, boss, players, p: players[0], events, run, start };
}

test('each of the fifteen bosses has a script with phases, a signature, a counter and an enrage', () => {
  assert.equal(bosses.length, 15);
  for (const def of bosses) {
    const sc = BOSS_SCRIPTS[def.id];
    assert.ok(sc, `${def.id} has a script`);
    assert.ok(sc.title && sc.intro && sc.counter, `${def.id} title, intro and counter text`);
    assert.ok(sc.phases.length >= 2 && sc.phases.length <= 3, `${def.id} has two or three phases`);
    assert.equal(sc.phases[0].at, 1);
    assert.ok(sc.moves[sc.signature], `${def.id} signature ${sc.signature} is one of its moves`);
    const reach = new Set(sc.phases.flatMap((ph) => [...ph.moves, ...(ph.enter ?? [])]));
    for (const id of reach) if (sc.moves[id].then) reach.add(sc.moves[id].then); // a Set visits what is added while iterating
    assert.ok(reach.has(sc.signature), `${def.id} uses its signature`);
    assert.ok(sc.enrage >= 300);
    const sets = sc.phases.map((ph) => ph.moves.join());
    assert.equal(new Set(sets).size, sets.length, `${def.id} phases use different move sets`);
    for (const ph of sc.phases) for (const id of [...ph.moves, ...(ph.enter ?? [])]) assert.ok(sc.moves[id], `${def.id} phase move ${id} exists`);
  }
});

test('every scripted move is telegraphed for at least the floor and names a strike family and a shape', () => {
  const scripts = [...Object.values(BOSS_SCRIPTS), ...CREATURES.filter((c) => c.role === 'elite').flatMap((c) => [wardenScript(c, 1), wardenScript(c, 5), wardenScript(c, 9), heraldScript(c)])];
  for (const sc of scripts) {
    for (const mv of [sc.basic, ...Object.values(sc.moves)]) {
      assert.ok(mv.id, `${sc.id} move has an id`);
      assert.ok(mv.wind >= MIN_WIND, `${sc.id}/${mv.id} wind ${mv.wind}`);
      assert.ok(FAMILIES.includes(mv.as), `${sc.id}/${mv.id} family ${mv.as}`);
      assert.ok(SHAPES.includes(mv.shape), `${sc.id}/${mv.id} shape ${mv.shape}`);
      if (mv.then) assert.ok(sc.moves[mv.then], `${sc.id}/${mv.id} chains to a real move`);
    }
    for (const ph of sc.phases) for (const id of ph.moves) assert.ok(sc.moves[id], `${sc.id} phase move ${id}`);
  }
  for (const [arch, f] of Object.entries(FIGHT)) for (const mv of [f.basic, ...f.moves]) {
    assert.ok(mv.wind >= 0.35 && FAMILIES.includes(mv.as) && SHAPES.includes(mv.shape), `${arch}/${mv.id}`);
  }
});

test('no scripted hit takes a level-matched hero from full health to nothing', () => {
  for (const def of bosses) {
    const { S, boss, p } = arena(def.id);
    const sc = boss.script, last = 1 + 0.1 * (sc.phases.length - 1);
    for (const mv of Object.values(sc.moves)) {
      if (!mv.dmg) continue;
      p.hp = p.mhp;
      dealDamage(S, { ...boss, pow: last, st: [] }, p, moveDamage(boss, mv), boss.element, `mob/${mv.as}`, {});
      assert.ok(p.hp > p.mhp * 0.25, `${def.id}/${mv.id} leaves ${Math.round(p.hp)} of ${p.mhp}`);
    }
  }
});

test('more heroes add health and adds, never damage', () => {
  const solo = arena('geode-titan'), four = arena('geode-titan', 4);
  solo.start(); four.start();
  assert.equal(four.boss.bs.n, 4);
  assert.equal(four.boss.mhp, Math.round(solo.boss.mhp * PARTY_HP[3]));
  const mv = solo.boss.script.moves['tuning-strike'];
  assert.equal(moveDamage(four.boss, mv), moveDamage(solo.boss, mv));
  const a = arena('mother-of-vials', 4), b = arena('mother-of-vials');
  a.start(); b.start();
  startMove(a.S, a.boss, a.boss.script.moves['egg-sacs'], a.p); a.run(2);
  startMove(b.S, b.boss, b.boss.script.moves['egg-sacs'], b.p); b.run(2);
  const sacs = (x) => x.S.mobs.filter((m) => m.alive && m.obj === 'sac').length;
  assert.ok(sacs(a) > sacs(b));
});

test('a boss fight opens with an intro beat and a wind-up before the first blow', () => {
  const { boss, events, start } = arena('gravemass');
  start();
  const intro = events.find((e) => e.type === 'boss' && e.op === 'intro');
  assert.ok(intro.enrageIn > 60 && intro.enrageIn <= 600, 'the intro says when the enrage comes');
  assert.deepEqual([intro.id, intro.title, intro.phase, intro.phases], [boss.id, 'A Colony Passing Over', 1, 3]);
  assert.ok(intro.text);
  const first = events.find((e) => e.type === 'cast' && e.src === boss.id);
  assert.equal(first.move, 'intro');
  assert.ok(first.wind >= 1);
});

test('Escapement Engine: an unbroken Rewind heals it; breaking the winding staggers it', () => {
  const fail = arena('escapement-engine'); fail.start();
  fail.boss.hp = fail.boss.mhp * 0.6; fail.boss.bs.hist = [fail.boss.mhp * 0.8];
  startMove(fail.S, fail.boss, fail.boss.script.moves.rewind, fail.p); fail.run(5);
  assert.ok(Math.abs(fail.boss.hp - fail.boss.mhp * 0.7) < 2, 'takes back a tenth of its health');
  const ok = arena('escapement-engine'); ok.start();
  ok.boss.hp = ok.boss.mhp * 0.6; ok.boss.bs.hist = [ok.boss.mhp * 0.8];
  startMove(ok.S, ok.boss, ok.boss.script.moves.rewind, ok.p); ok.run(1);
  ok.boss.hp -= ok.boss.mhp * 0.03; ok.run(1);
  assert.ok(ok.events.some((e) => e.type === 'interrupt' && e.id === ok.boss.id && e.reason === 'broken'));
  assert.ok(ok.events.some((e) => e.type === 'boss' && e.op === 'break'));
  assert.ok(hasStatus(ok.boss, 'expose'), 'vulnerable while staggered');
  ok.run(4);
  assert.ok(ok.boss.hp < ok.boss.mhp * 0.58, 'no health came back');
});

test('The Unanswered Circuit: the charge earths through the boss when carried to it, and feeds it when not', () => {
  const far = arena('thunderhead-colossus'); far.start();
  far.p.x = far.boss.x + 16; far.p.hp = far.p.mhp;
  startMove(far.S, far.boss, far.boss.script.moves.polarity, far.p); far.run(5);
  const near = arena('thunderhead-colossus'); near.start();
  near.p.x = near.boss.x + 4; near.p.z = near.boss.z; near.p.hp = near.p.mhp;
  startMove(near.S, near.boss, near.boss.script.moves.polarity, near.p); near.run(5);
  const lost = (x) => x.events.filter((e) => e.type === 'hit' && e.dst === x.p.id && e.ability === 'mob/nova').reduce((n, e) => n + e.amount, 0);
  assert.ok(lost(far) > 0 && lost(near) > 0 && lost(near) < lost(far) * 0.5);
  assert.ok(near.events.some((e) => e.type === 'boss' && e.op === 'break'));
  assert.ok(!far.events.some((e) => e.type === 'boss' && e.op === 'break'));
  assert.ok(hasStatus(far.boss, 'empower'));
});

test('The Debt Leviathan: the ripple follows, locks a second out, and a breach on empty ground beaches it', () => {
  const hit = arena('abyssal-maw'); hit.start();
  startMove(hit.S, hit.boss, hit.boss.script.moves.undertow, hit.p); hit.run(0.5);
  assert.ok(hit.boss.invuln, 'under the surface it cannot be struck');
  hit.run(4);
  assert.ok(hit.events.some((e) => e.type === 'hit' && e.dst === hit.p.id && e.ability === 'mob/burrow'));
  assert.ok(!hit.events.some((e) => e.type === 'boss' && e.op === 'break'));
  const dodge = arena('abyssal-maw'); dodge.start();
  startMove(dodge.S, dodge.boss, dodge.boss.script.moves.undertow, dodge.p);
  let locked = null;
  for (let i = 0; i < 5 * TICK_HZ && !locked; i++) { dodge.run(1 / TICK_HZ); locked = dodge.events.find((e) => e.type === 'cast' && e.move === 'undertow' && e.locked); }
  assert.ok(locked && locked.wind >= 0.9, 'the mark locks with time to leave');
  dodge.p.x = locked.aim.x + locked.radius + 2; dodge.run(2);
  assert.ok(!dodge.events.some((e) => e.type === 'hit' && e.dst === dodge.p.id && e.ability === 'mob/burrow'));
  assert.ok(dodge.events.some((e) => e.type === 'boss' && e.op === 'break'));
  assert.ok(!dodge.boss.invuln);
});

test('The Nameless Bailiff: only the real one answers a blow; a struck image bursts and weakens its attacker', () => {
  const a = arena('absent-magistrate'); a.start();
  startMove(a.S, a.boss, a.boss.script.moves.recess, a.p); a.run(0.5);
  const images = a.S.mobs.filter((m) => m.alive && m.image);
  assert.equal(images.length, 3);
  for (const img of images) assert.deepEqual([img.model, img.name], [a.boss.model, a.boss.name]);
  dealDamage(a.S, a.p, images[0], 500, null, 'test/poke', {}); a.run(0.3);
  assert.ok(!images[0].alive && hasStatus(a.p, 'weaken'));
  dealDamage(a.S, a.p, a.boss, a.boss.mhp * 0.03, null, 'test/poke', { raw: true }); a.boss.hp -= a.boss.mhp * 0.03; a.run(0.3);
  assert.ok(a.events.some((e) => e.type === 'boss' && e.op === 'break'));
  assert.equal(a.S.mobs.filter((m) => m.alive && m.image).length, 0);
});

test('The First Creditor: aloft on its anchors blades cannot reach it; breaking them brings it down', () => {
  const a = arena('crimson-rite'); a.start();
  startMove(a.S, a.boss, a.boss.script.moves['the-tithe-ascends'], a.p); a.run(5);
  assert.equal(a.boss.air, true);
  assert.ok(a.boss.y - a.S.groundY(a.boss.x, a.boss.z) > 2.5);
  const anchors = a.S.mobs.filter((m) => m.alive && m.obj === 'anchor');
  assert.equal(anchors.length, 2);
  for (const an of anchors) a.S.kill(an, a.p);
  a.run(2);
  assert.ok(a.events.some((e) => e.type === 'boss' && e.op === 'break'));
  assert.equal(a.boss.air, false);
  assert.ok(a.events.some((e) => e.type === 'fall' && e.id === a.boss.id));
});

test('telegraph shapes: what is painted is what is tested, and the way out leads out', () => {
  const shapes = [
    { shape: 'circle', x: 0, z: 0, r: 5 }, { shape: 'ring', x: 0, z: 0, r: 20, inner: 6 },
    { shape: 'cone', x: 0, z: 0, dx: 0, dz: 1, r: 12, angle: 0.6 }, { shape: 'line', x: 0, z: 0, dx: 0, dz: 1, len: 20, width: 4 },
  ];
  const pts = [[0.5, 3], [1, 8], [-1.5, 10], [0.2, 15], [3, 4]];
  for (const t of shapes) for (const [x, z] of pts) {
    if (!teleHits(t, x, z)) continue;
    const out = teleEscape(t, x, z);
    assert.ok(!teleHits(t, x + out.x * (out.d + 0.3), z + out.z * (out.d + 0.3)), `${t.shape} from ${x},${z}`);
  }
  assert.ok(teleHits(shapes[1], 0, 10) && !teleHits(shapes[1], 0, 3), 'a ring is safe inside its hole');
});

test('Rift Wardens rotate their script and affixes by tier; Heralds run a roaming script', () => {
  const def = CREATURES.find((c) => c.role === 'elite');
  const ids = (t) => Object.keys(wardenScript(def, t).moves).filter((id) => id.startsWith('rift-')).sort().join();
  assert.notEqual(ids(1), ids(2));
  assert.ok(Object.keys(wardenScript(def, 8).moves).length > Object.keys(wardenScript(def, 1).moves).length);
  assert.deepEqual([wardenAffixes(1).length, wardenAffixes(5).length, wardenAffixes(9).length], [1, 2, 3]);
  for (let t = 1; t <= 10; t++) for (const a of wardenAffixes(t)) assert.ok(AFFIXES[a]);
  const h = heraldScript(def);
  assert.equal(h.phases.length, 2);
  assert.ok(h.moves['herald-tread'].h === 'low' && h.title.startsWith('Herald of'));
  assert.ok(CREATURE_BY_ID[def.id] && CLASSES.sorcerer);
});
