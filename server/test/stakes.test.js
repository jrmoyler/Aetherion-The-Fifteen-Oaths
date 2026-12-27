// What a session puts at stake: danger that is marked, fights on the road, a finale that must be answered, a pack that
// never blocks, coin with somewhere to go, records that do not mix two fights, and a speed limit honest feet never meet.
// The measuring bots are in server/test/stakes.mjs; this file holds the rules they lean on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATH_BY_ID, CLASSES, wildXp, WILD_XP } from '../../shared/oaths.js';
import { CREATURES, FIGHT } from '../../shared/creatures.js';
import { createMob } from '../../shared/sim/mobs.js';
import { dealDamage, applyStatus, BLOW_MAX } from '../../shared/sim/combat.js';
import { markedImpact, sting, startMove, WARN_MIN } from '../../shared/sim/moves.js';
import { BOSS_SCRIPTS, finaleScript, HAND_SHARE, TURN_S } from '../../shared/sim/bosses.js';
import { ROAD, OPENING, wayHome, held } from '../../shared/sim/roads.js';
import { openRift } from '../../shared/sim/rifts.js';
import { BAG_SIZE } from '../../shared/sim/bag.js';
import { armoryChoose, artisanOptions, REFORGE_MAX } from '../../shared/sim/armory.js';
import { makeGear } from '../../shared/sim/items.js';
import { restore, bossKey, OLD_ECHO_MS } from '../../shared/sim/records.js';
import { heightAt, sampleTerrain, waterLevelAt } from '../../shared/terrain.js';
import { validate } from '../lib/validate.js';

const DT = 0.05, OATH = 'oath-04';
const old = (more = {}) => ({ v: 1, name: 'Old', oath: OATH, cls: 'ninja', lvl: 12, xp: 0, gold: 0, inventory: [], equipment: {}, quests: [], discovered: [OATH], campaignStep: 8, chainStep: 9, ...more });
const world = (opts = {}) => createSim({ seed: 7, bots: 0, campsPerRegion: 4, firstEventMs: 1e9, riftFirstMs: 1e12, ...opts });
function join(sim, saved = null, id = 'c1', cls = 'ninja') { sim.addPlayer(id, { t: 'hello', name: 'Tester', oath: OATH, cls }, saved); return sim._S.players.get(id); }
function put(S, p, x, z) { p.x = x; p.z = z; p.y = S.groundY(x, z); S.grid.move(p); S.pgrid.move(p); p.budget = 0; p.budgetT = S.t; }
const events = (out, type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);
/** A long, dry, gentle line with nobody near it. */
function lane(S, len = 160) {
  const c = OATH_BY_ID[OATH].center;
  for (let r = 190; r < 520; r += 30) for (let a = 0; a < 6.28; a += 0.08) {
    const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r;
    let ok = !S.mobs.some((m) => m.x > x - 60 && m.x < x + len + 60 && Math.abs(m.z - z) < 60);
    for (let k = 0; ok && k <= len; k += 6) { const t = sampleTerrain(x + k, z); ok = t.lava <= 0 && waterLevelAt(x + k, z) < t.h - 0.5 && Math.abs(t.h - heightAt(x + k + 3, z)) < 1.2; }
    if (ok) return { x, z };
  }
  throw new Error('no lane');
}

// ------------------------------------------------------------------------------------------------ movement
/** Run a client along the lane: `speed(t)` m/s on foot, packets every 0.05 s, delivered by `arrive(i)` ticks late. */
function dash(speed, { late = () => 0, seconds = 20, cls = 'ninja', status = null } = {}) {
  const sim = world({ campsPerRegion: 0 }), S = sim._S, p = join(sim, null, 'c1', cls), at = lane(S);
  put(S, p, at.x, at.z); p.invuln = true; p.invulnUntil = Infinity;
  for (let i = 0; i < 20; i++) sim.tick(DT);
  p.budget = 0; p.budgetT = S.t;
  if (status) applyStatus(S, p, status[0], 999, status[1], p);
  const wire = []; let x = at.x, dir = 1, bad = 0, seq = 0;
  for (let i = 0; i < seconds / DT; i++) {
    const v = speed(i * DT);
    x += dir * v * DT; if (x > at.x + 150 || x < at.x) dir = -dir;
    wire.push({ at: i + late(i), msg: { t: 'move', x, y: heightAt(x, at.z), z: at.z, ry: 0, anim: 'run', seq: ++seq } });
    while (wire.length && wire[0].at <= i) { const m = validate(wire.shift().msg); assert.ok(m); sim.handle('c1', m); }
    bad += events(sim.tick(DT), 'teleport').filter((e) => e.id === 'c1' && e.reason === 'speed').length;
  }
  return bad;
}
for (const cls of ['ninja', 'sorcerer']) {
  const run = CLASSES[cls].moveSpeed, sprint = run * 1.45;
  // A dodge every 0.75 s: 9.5 m/s for 0.55 s, sprinting in between.
  const chain = (t) => (t % 0.75 < 0.55 ? Math.max(9.5, sprint) : sprint);
  test(`${cls}: honest feet are never pulled back`, () => {
    assert.equal(dash(() => sprint), 0, 'a sprint');
    assert.equal(dash(chain), 0, 'sprint and dodge, over and over');
    assert.equal(dash(() => sprint, { late: (i) => (i * 7919) % 5 }), 0, 'packets up to a quarter second late');
    assert.equal(dash(() => sprint, { late: (i) => 12 - (i % 13) }), 0, 'packets held up and delivered in bunches');
    assert.equal(dash(() => sprint, { late: (i) => (i > 100 && i < 120 ? 120 - i : 0) }), 0, 'one second of silence, then all of it at once');
    assert.equal(dash(() => sprint * 1.15, { status: ['haste', 0.15] }), 0, 'hastened');
  });
  test(`${cls}: twice the speed of a run is not honest feet`, () => {
    assert.ok(dash(() => run * 2.2) > 0, 'what the rules used to accept for a minute');
    assert.ok(dash(() => run * 2) > 0);
    assert.ok(dash(() => run * 1.85, { seconds: 45 }) > 0);
  });
}
test('a height the client makes up buys no speed', () => {
  const sim = world({ campsPerRegion: 0 }), S = sim._S, p = join(sim), at = lane(S);
  put(S, p, at.x, at.z); p.invuln = true; p.invulnUntil = Infinity;
  for (let i = 0; i < 20; i++) sim.tick(DT);
  let x = at.x, bad = 0;
  for (let i = 0; i < 240; i++) {
    const step = CLASSES.ninja.moveSpeed * 2.2 * DT; x += i % 120 < 60 ? step : -step;
    sim.handle('c1', { t: 'move', x, y: heightAt(x, at.z) - step - 0.1, z: at.z, ry: 0, anim: 'run', seq: i + 1 });
    bad += events(sim.tick(DT), 'teleport').filter((e) => e.reason === 'speed').length;
  }
  assert.ok(bad > 0);
});

// ------------------------------------------------------------------------------------------------ danger
test('danger is in what is marked, grows after the opening, and never takes a full hero in one blow', () => {
  assert.equal(sting(8, 'circle', 'veteran'), 1, 'the opening is as it was');
  assert.ok(sting(12, 'circle', 'veteran') > 2 && sting(12, 'strike', 'veteran') < 1);
  assert.equal(sting(20, 'circle', 'boss'), 1, 'guardians keep the weights they were tuned at');
  const sim = world(), S = sim._S, p = join(sim, old()), m = createMob(S, CREATURES.find((c) => c.oath === OATH && c.role === 'veteran').id, p.x + 3, p.z, 12);
  p.invuln = false; p.hp = p.mhp;
  dealDamage(S, m, p, 1e6, null, 'mob/slam');
  assert.ok(p.alive && p.hp >= p.mhp * (1 - BLOW_MAX) - 1);
});
test('creatures past the opening give less warning, never too little, and none less on the story difficulty', () => {
  const sim = world(), S = sim._S, p = join(sim, old());
  const wind = (lvl, diff) => {
    p.records.diff = diff;
    const m = createMob(S, CREATURES.find((c) => c.oath === OATH && c.role === 'elite').id, p.x + 4, p.z, lvl);
    return startMove(S, m, { id: 't', as: 'slam', shape: 'circle', at: 'target', r: 4, wind: 1.6, dmg: 1 }, p).wind;
  };
  assert.equal(wind(8, 'standard'), 1.6);
  assert.ok(wind(14, 'standard') < 1.6 && wind(29, 'standard') >= WARN_MIN);
  assert.equal(wind(14, 'story'), 1.6);
});

// ------------------------------------------------------------------------------------------------ the finale
test('the finale runs every phase, turns between them, and asks one thing that must be answered', () => {
  const sim = world({ campaign: true }), S = sim._S;
  const p = join(sim, old({ lvl: 9, chainStep: 7, quests: [{ id: `chain-${OATH}-7`, step: 7, kind: 'kill', goal: 1, progress: 0 }] }));
  const m = S.mobs.find((x) => x.finale);
  assert.ok(m, 'the echo stands at the breach');
  put(S, p, m.x + 5, m.z); p.hp = p.mhp = 1e6;
  const seen = [];
  const run = (s) => { for (let i = 0; i < s * 20; i++) seen.push(...sim.tick(DT).map((o) => o.msg.e).filter(Boolean)); };
  run(8);
  assert.ok(m.bs, 'engaged');
  const hand = seen.find((e) => e.type === 'cast' && e.move === 'closing-hand');
  assert.ok(hand?.telegraph && hand.wind >= 2.5, 'painted, and with time to walk out');
  for (let i = 0; i < 400 && m.invuln; i++) run(DT); // some guardians go under
  const before = m.bs.phase;
  dealDamage(S, p, m, 1e6, null, 'basic/ninja', { fixed: true });
  assert.ok(m.alive && m.hp >= Math.floor(m.script.phases[before + 1].at * m.mhp), 'no blow skips a phase');
  run(0.2);
  assert.equal(m.bs.phase, before + 1);
  assert.ok(m.bs.turnUntil > S.t && m.pub.shielded, 'warded while it turns');
  run(TURN_S + 0.2);
  assert.ok(!m.bs.turnUntil);
  for (let i = 0; i < 20 && !S.mobs.some((x) => x.alive && x.encounterOwner === m.id); i++) run(1);
  assert.ok(S.mobs.some((x) => x.alive && x.encounterOwner === m.id), 'a second attacker answers the change');
  run(20);
  const hurt = seen.filter((e) => e.type === 'hit' && e.dst === p.id).map((e) => e.amount / p.mhp);
  assert.ok(Math.max(...hurt) > HAND_SHARE * 0.4 && Math.max(...hurt) < 0.75, `standing in the hand costs a good share, whatever the level (${Math.max(...hurt)})`);
});
test('the finale walls nobody in: each fall to it brings it back with less', () => {
  const sim = world({ campaign: true }), S = sim._S;
  const p = join(sim, old({ lvl: 9, chainStep: 7, quests: [{ id: `chain-${OATH}-7`, step: 7, kind: 'kill', goal: 1, progress: 0 }] }));
  const m = S.mobs.find((x) => x.finale), size = [];
  for (let k = 0; k < 5; k++) {
    put(S, p, m.x + 5, m.z);
    for (let i = 0; i < 400 && !m.bs; i++) { p.hp = p.mhp; sim.tick(DT); }
    assert.ok(m.bs); size.push(m.mhp);
    p.invuln = false; for (let i = 0; i < 600 && p.alive; i++) { p.hp = Math.min(p.hp, 5); sim.tick(DT); }
    assert.equal(p.alive, false);
    S.respawn(p); put(S, p, p.x + 400, p.z);
    for (let i = 0; i < 1200 && m.bs; i++) sim.tick(DT);
  }
  assert.ok(size[1] < size[0] && size[2] < size[1] && size[4] === size[3], size.join());
  assert.ok(size[4] >= size[0] * 0.39);
});
test('second attackers walk wherever the realm has one that does', () => {
  for (const [id, sc] of Object.entries(BOSS_SCRIPTS)) {
    const f = finaleScript(sc);
    assert.ok(f.phases.every((ph) => ph.enter[0] === 'closing-hand') && !sc.moves['closing-hand'], `${id}: the lair's own fight is untouched`);
    const kin = CREATURES.filter((c) => c.oath === CREATURES.find((x) => x.id === id).oath && c.role !== 'boss');
    assert.ok(kin.length && kin.every((c) => FIGHT[c.archetype]));
  }
});

// ------------------------------------------------------------------------------------------------ the road
/** Walk a hero back and forth along the lane until something steps out. */
function stroll(sim, p, at, seconds) {
  const S = sim._S; let d = 0;
  for (let i = 0; i < seconds * 20; i++) {
    d += 8.5 * DT; const u = d % 300;
    p.x = at.x + (u < 150 ? u : 300 - u); p.z = at.z; p.y = S.groundY(p.x, p.z); S.grid.move(p); S.pgrid.move(p);
    sim.tick(DT);
    if (S.roads.scenes.size) return i / 20;
  }
  return null;
}
test('a long quiet walk meets somebody; a young hero, a rider and a fallen one are left alone', () => {
  const walk = (saved, tweak) => { const sim = world({ campsPerRegion: 0 }), S = sim._S, p = join(sim, saved), at = lane(S); put(S, p, at.x, at.z); tweak?.(p, S); return { t: stroll(sim, p, at, 90), S, p }; };
  const met = walk(old());
  assert.ok(met.t >= ROAD.quiet[0] / 1000 - 1 && met.t < 80, `after ${met.t} s`);
  const mobs = [...met.S.roads.scenes.values()][0].mobs;
  assert.ok(mobs.length && mobs.every((m) => m.oath === OATH && m.scope.company === met.p.id), 'creatures of this realm, for this hero only');
  assert.equal(walk(old({ lvl: 5 })).t, null);
  assert.equal(walk(old(), (p, S) => { p.road.spared = S.t + ROAD.mercy; }).t, null, 'nobody new for a while after a fall');
  assert.deepEqual(walk(old()).t, met.t, 'the same seed meets them at the same step');
  met.p.alive = false; for (let i = 0; i < 12; i++) met.S.roads && met.S.tick(DT);
  assert.equal(met.S.roads.scenes.size, 0, 'they are gone when the hero falls');
});
test('a place the story sends a hero to is held once, by keepers seen on the way in', () => {
  const sim = world({ campsPerRegion: 0 }), S = sim._S, p = join(sim, old()), at = lane(S), site = { x: at.x + 40, z: at.z };
  put(S, p, at.x, at.z);
  assert.equal(held(S, p, site, 'k'), true);
  assert.equal(held(S, p, site, 'k'), true, 'until they are down');
  for (const m of [...S.roads.scenes.get(p.id).mobs]) S.kill(m, p);
  for (let i = 0; i < 12; i++) sim.tick(DT);
  assert.equal(held(S, p, site, 'k'), false);
  put(S, p, site.x, site.z);
  assert.equal(held(S, p, site, 'other'), false, 'never sprung on somebody already standing there');
});
test('the opening has company on its long road, and a way straight back from the far end', () => {
  const far = 'oath-05', sim = world({ campaign: true, campsPerRegion: 0 }), S = sim._S;
  const p = join(sim, old({ lvl: 6, campaignStep: 6, chainStep: 1, wardDecision: 'evidence' })), at = lane(S);
  put(S, p, at.x, at.z);
  const t = stroll(sim, p, at, 40);
  assert.ok(t && t < 30, `met after ${t} s`);
  assert.ok([...S.roads.scenes.values()][0].mobs.length <= 2 && OPENING.most <= 6);
  const q = join(sim, old({ lvl: 7, chainStep: 1, discovered: [OATH, far], wardDecision: 'evidence' }), 'c2');
  const n = S.npcs.find((x) => x.oath === far && x.role === 'chronicler'), home = S.npcs.find((x) => x.oath === OATH && x.role === 'chronicler');
  put(S, q, n.x + 2, n.z);
  assert.equal(wayHome(q, n)?.id, 'road:home'); assert.equal(wayHome(q, home), null);
  sim.handle('c2', { t: 'dialog', npc: n.id, option: 'road:home' });
  assert.ok(Math.hypot(q.x - OATH_BY_ID[OATH].center[0], q.z - OATH_BY_ID[OATH].center[1]) < 60, 'standing at home');
});
test('one fall does not make the next: a hero with an empty belt wakes with a draught', () => {
  const sim = world(), S = sim._S, p = join(sim, old());
  p.inventory = []; const m = createMob(S, 'cinder-drake', p.x + 3, p.z, 12); p.invuln = false; p.hp = 1;
  dealDamage(S, m, p, 1e6, null, 'mob/slam'); assert.equal(p.alive, false);
  S.respawn(p);
  assert.equal(p.inventory.filter((i) => i.key === 'potion').length, 1);
});

// ------------------------------------------------------------------------------------------------ rifts
test('no two rifts running ask the same thing or keep the same warden', () => {
  const sim = world(), S = sim._S, p = join(sim, old({ lvl: 16 })), seen = [];
  p.riftClears = 3;
  for (let i = 0; i < 24; i++) { const r = openRift(S, { x: p.x + 60, z: p.z, oath: OATH }, p, 16); seen.push(r); S.rifts.list.length = 0; }
  assert.ok(seen.every((r, i) => !i || (r.kind !== seen[i - 1].kind && r.warden !== seen[i - 1].warden)));
  assert.ok(new Set(seen.map((r) => r.warden)).size >= 8 && new Set(seen.map((r) => r.kind)).size === 4);
});

// ------------------------------------------------------------------------------------------------ pack and purse
test('a full pack makes its own room from plain pieces and never touches a better one', () => {
  const sim = world(), S = sim._S, p = join(sim, old({ lvl: 12 }));
  const gear = (rarity, lvl, slot = 'chest') => makeGear(S.rng, { oath: OATH, cls: 'ninja', lvl, slot, rarity });
  p.equipment.chest = gear('rare', 12); p.inventory = [gear('legendary', 12), gear('rare', 12)];
  const keep = p.inventory.map((i) => i.id);
  while (p.inventory.length < BAG_SIZE) p.inventory.push(gear('common', 3));
  const gold = p.gold, find = gear('epic', 12);
  assert.ok(S.giveItem(p, find));
  assert.ok(p.inventory.length < BAG_SIZE && p.gold > gold);
  assert.ok([...keep, find.id].every((id) => p.inventory.some((i) => i.id === id)));
  p.inventory = Array.from({ length: BAG_SIZE }, () => gear('legendary', 14));
  const ids = p.inventory.map((i) => i.id).join(); S.giveItem(p, gear('common', 1));
  assert.equal(p.inventory.map((i) => i.id).join(), ids, 'nothing worth keeping is broken to make room');
});
test('the artisan has somewhere for coin to go, never makes a piece worse, and the work survives a save', () => {
  const sim = world(), S = sim._S, p = join(sim, old({ lvl: 14 })), n = S.npcs.find((x) => x.role === 'artisan' && x.oath === OATH);
  const gear = (slot, lvl) => makeGear(S.rng, { oath: OATH, cls: 'ninja', lvl, slot, rarity: 'rare' });
  p.equipment = { weapon: gear('weapon', 8), chest: gear('chest', 6) };
  p.gold = 19145; p.wilds.materials = { ingot: 60, leather: 60 };
  const total = () => Object.values(p.equipment).flatMap((i) => Object.values(i.stats)).reduce((a, b) => a + b, 0);
  let was = total(), gold = p.gold;
  assert.ok(artisanOptions(S, p, n, true).some((o) => o.id === 'temper-kit'));
  armoryChoose(S, p, n, 'temper-kit');
  assert.ok(p.equipment.weapon.lvl === 14 && p.equipment.chest.lvl === 14 && total() > was && p.gold < gold);
  armoryChoose(S, p, n, 'reforge');
  assert.ok(artisanOptions(S, p, n, false).every((o) => o.id.length <= 32));
  for (let i = 0; i < REFORGE_MAX + 2; i++) for (const slot of ['weapon', 'chest']) { was = total(); armoryChoose(S, p, n, `reforge:${slot}`); assert.ok(total() >= was); }
  assert.equal(p.equipment.weapon.ref, REFORGE_MAX);
  assert.ok(19145 - p.gold > 9000, `a rich hero spends it (${19145 - p.gold})`);
  assert.equal(armoryChoose(S, p, n, 'reforge:__proto__'), '"There is no more to be had out of it."');
  const back = join(world(), JSON.parse(JSON.stringify(sim.serializePlayer?.('c1') ?? S.serialize(p))));
  assert.equal(back.equipment.weapon.ref, REFORGE_MAX);
});

// ------------------------------------------------------------------------------------------------ records and old saves
test('the story echo and the lair boss keep separate records, and an old mixed one lands where it belongs', () => {
  const def = CREATURES.find((c) => c.role === 'boss');
  assert.notEqual(bossKey({ k: 'm', role: 'boss', def, echo: true }), bossKey({ k: 'm', role: 'boss', def }));
  const saved = { bosses: { [def.id]: { name: def.name, ms: 21300, n: 2 }, 'gravemass-x': { name: 'G', ms: OLD_ECHO_MS + 80000, n: 1 }, 'herald:oath-01': { name: 'H', ms: 30000, n: 1 } } };
  const r = restore(saved);
  assert.equal(r.bosses[def.id], undefined, 'nobody beat the lair in 21 s'); assert.equal(r.bosses[`story:${def.id}`].ms, 21300);
  assert.ok(r.bosses['gravemass-x'] && r.bosses['herald:oath-01']);
  r.bosses[def.id] = { name: def.name, ms: 41000, n: 1, noHit: false };
  assert.equal(restore(JSON.parse(JSON.stringify(r))).bosses[def.id].ms, 41000, 'sorted once, never again');
});
test('what the wilds teach holds its worth past the old wall at thirteen', () => {
  assert.equal(wildXp(13), 1); assert.equal(wildXp(15), 1); assert.ok(wildXp(16) > 0.8); assert.equal(wildXp(22), WILD_XP);
});

test('a shared mark scales per player without compounding pools or boss attacks', () => {
  const m = { lvl: 12, role: 'elite' }, hit = { shape: 'circle', linger: { sec: 3 } };
  const player = diff => ({ k: 'p', records: { diff } });
  const standard = player('standard');
  assert.equal(markedImpact(m, hit, standard, 50), 80);
  assert.equal(markedImpact(m, hit, player('story'), 50), 50);
  assert.equal(markedImpact(m, hit, { k: 'm' }, 50), 50);
  for (const move of [{ as: 'pool' }, { shape: 'strike' }, { shape: 'bolt' }, { ...hit, repeat: 3 }])
    assert.equal(markedImpact(m, move, standard, 50), 50);
  for (const overrides of [{ lvl: 8 }, { role: 'boss' }, { script: {} }, { own: 'summoner' }, { encounterOwner: 'guardian' }])
    assert.equal(markedImpact({ ...m, ...overrides }, hit, standard, 50), 50);
});
