// Weapon classes in the simulation: what each class's basic attack is and does, elemental weapons, the off hand,
// deployables, the quartermaster's shelf, the artisan's bench, the stowed weapon, and old saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { hasStatus, dealDamage } from '../../shared/sim/combat.js';
import { createMob } from '../../shared/sim/mobs.js';
import { makeGear } from '../../shared/sim/items.js';
import { vendorStock, SHOP_MARKUP, SWAP_COOLDOWN, forgeCost, blockFactor } from '../../shared/sim/armory.js';
import { ELEMENT_STATUS } from '../../shared/sim/data.js';
import { CLASSES, MAX_LEVEL, OATH_BY_ID } from '../../shared/oaths.js';
import { hotbarFor } from '../../shared/abilities.js';
import { ARSENAL_WEAPONS, PROCEDURAL_WEAPONS } from '../../shared/arsenal.js';
import { WEAPON_CLASSES, DEFAULT_CLASS, weaponClassOf, weaponClassId, basicAttackFor, basicDps, blockOf } from '../../shared/weapon-classes.js';
import { validate } from '../lib/validate.js';

const DT = 0.05;
const CLIPS = new Set(['attack_1', 'attack_2', 'attack_3', 'attack_4', 'heavy_slam', 'dash_strike', 'cast_projectile', 'cast_buff', 'cast_aoe', 'cast_release']);
const mkSim = (opts = {}) => createSim({ seed: 7, bots: 0, campsPerRegion: 6, firstEventMs: 1e9, ...opts });
function join(sim, oath = 'oath-04', cls = 'ninja', saved, id = 'c1') { const w = sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls }, saved); return { w, p: sim._S.players.get(id) }; }
function run(sim, seconds) { const out = []; for (let i = 0; i < seconds / DT; i++) out.push(...sim.tick(DT)); return out; }
const evs = (out, type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);
/** A quiet spot outside the sanctuary, and a subject that cannot die. */
function outside(sim, p) {
  const S = sim._S, s = S.sanctuaries.find((x) => x.oathId === p.oath);
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const x = s.center[0] + Math.cos(a) * 175, z = s.center[1] + Math.sin(a) * 175;
    if (S.groundY(x, z) < 1 || S.mobs.some((m) => Math.hypot(m.x - x, m.z - z) < 50)) continue;
    p.x = x; p.z = z; p.y = S.groundY(x, z); p.ry = Math.PI / 2; S.grid.move(p); S.pgrid.move(p);
    p.invuln = true; p.invulnUntil = Infinity;
    return p;
  }
  throw new Error('no free spot');
}
/** A training dummy: endless health, rooted where it stands, dx metres ahead (+x) and dz to the side. */
function dummy(sim, p, dx, dz = 0) {
  const m = createMob(sim._S, 'reef-serpent', p.x + dx, p.z + dz, 1, { fields: { respawnMs: 0, temp: true } });
  m.hp = m.mhp = 1e9; m.speed = 0; m.dmg = 0; m.atkReady = Infinity;
  return m;
}
const weapon = (key, more = {}) => ({ id: `w-${key}`, kind: 'gear', slot: 'weapon', name: key, rarity: 'rare', lvl: 1, oath: 'oath-04', stats: { power: 6 }, qty: 1, value: 10, arsenal: key, ...more });
function arm(sim, p, item) { p.inventory.push(item); sim.handle(p.id, { t: 'equip', item: item.id }); return item; }
/** Press slot 0 at `target` whenever it is ready, for `seconds`. Returns the hits the hero and their helpers landed. */
function fight(sim, p, target, seconds) {
  const hits = [];
  let casts = 0;
  const own = () => new Set([p.id, ...(p.pets ?? []).map((x) => x.id)]);
  for (let i = 0; i < seconds / DT; i++) {
    if (p.cds[0] <= sim._S.t) { sim.handle(p.id, { t: 'cast', slot: 0, target: target.id, dir: { x: 1, z: 0 } }); casts++; }
    const mine = own();
    for (const e of evs(sim.tick(DT), 'hit')) if (mine.has(e.src)) hits.push(e);
  }
  return { hits, casts, total: hits.reduce((s, h) => s + h.amount, 0) };
}

test('every class is well formed: shape, reach, rhythm, clips, feel, and damage per second within 10% of today', () => {
  const families = new Set(Object.values(ARSENAL_WEAPONS).map((w) => w.family));
  for (const family of families) assert.ok(WEAPON_CLASSES[family], `${family} has a class`);
  for (const [id, wc] of Object.entries(WEAPON_CLASSES)) {
    assert.equal(wc.id, id);
    assert.ok(['right', 'both', 'off', 'worn', 'placed'].includes(wc.hand), id);
    assert.ok(['y', 'z'].includes(wc.aim), id);
    assert.ok(['blade', 'blunt', 'pierce', 'arrow', 'shot', 'whip', 'arcane'].includes(wc.feel.sfx), id);
    assert.ok(wc.feel.hitStop >= 0 && wc.feel.hitStop <= 0.15 && wc.feel.shake >= 0 && wc.feel.shake <= 1, id);
    assert.ok(wc.clips.length && wc.clips.every((c) => CLIPS.has(c)), `${id} uses hero clips that exist`);
    for (const use of [wc.basic, wc.focus]) {
      assert.ok(['melee', 'sweep', 'thrust', 'projectile', 'thrown', 'deploy'].includes(use.shape), id);
      assert.ok(use.range >= 2 && use.range <= 26 && use.cooldown >= 0.4 && use.cooldown <= 1.5 && use.targets >= 1 && use.targets <= 4, id);
      assert.ok(use.power >= 0.9 && use.power <= 1.1, `${id} power ${use.power}`);
      assert.ok((use.clips ?? wc.clips).every((c) => CLIPS.has(c)));
      const shot = ['projectile', 'thrown', 'deploy'].includes(use.shape);
      assert.equal(shot, use.arc === 0, `${id}: a shot has no arc, a swing has one`);
      if (shot) assert.ok(use.speed > 10 && use.turn > 0 && use.radius > 0, id);
    }
    // A sorcerer always channels: never a swing, never closer than 18 m.
    assert.ok(wc.focus.shape === 'projectile' || wc.focus.shape === 'thrown' || wc.focus.shape === 'deploy', id);
    assert.ok(wc.focus.range >= 18, id);
  }
  for (const cls of ['ninja', 'sorcerer']) {
    const today = CLASSES[cls].basicDamage / CLASSES[cls].basicCooldown;
    assert.deepEqual(basicAttackFor(cls), hotbarFor('oath-04', cls)[0]);
    assert.equal(basicDps(basicAttackFor(cls)), today);
    for (const key of [...Object.keys(ARSENAL_WEAPONS), ...Object.keys(PROCEDURAL_WEAPONS)]) {
      const b = basicAttackFor(cls, { weapon: weapon(key) });
      assert.ok(Math.abs(basicDps(b) / today - 1) <= 0.1 + 1e-9, `${cls} with ${key}: ${basicDps(b)} vs ${today}`);
      assert.equal(b.id, `basic/${cls}`);
      assert.ok(b.shape === 'melee' || b.shape === 'projectile');
      assert.equal(b.wclass, weaponClassId(key));
      assert.equal(b.range, (cls === 'sorcerer' ? weaponClassOf(key).focus : weaponClassOf(key).basic).range);
    }
  }
  // The classes are different to play: no two martial profiles share reach and rhythm.
  const profiles = new Set(Object.values(WEAPON_CLASSES).map((wc) => `${wc.basic.shape}:${wc.basic.range}:${wc.basic.cooldown}`));
  assert.equal(profiles.size, Object.keys(WEAPON_CLASSES).length);
  const { great, short_blades: dagger, polearms, flexible, archery, swords } = WEAPON_CLASSES;
  assert.ok(great.basic.cooldown > swords.basic.cooldown * 1.5 && great.basic.arc > swords.basic.arc && great.basic.targets > swords.basic.targets);
  assert.ok(dagger.basic.cooldown < swords.basic.cooldown && dagger.basic.range < swords.basic.range);
  assert.ok(polearms.basic.range > swords.basic.range + 1.5 && polearms.basic.arc < 40);
  assert.ok(flexible.basic.range > 5 && flexible.basic.arc > 180);
  assert.ok(archery.basic.range >= 20 && archery.basic.speed > 34);
  // The sword is today's ninja strike exactly, and a sorcerer with a staff is today's bolt exactly.
  const { sig: _s, wclass: _w, hand: _h, aim: _a, clips: _c, feel: _f, form: _m, arc: _r, arcCos, targets: _t, falloff: _o, statusMul: _u, ...sword } = basicAttackFor('ninja', { weapon: weapon('arsenal:swords/katana') });
  assert.deepEqual({ ...sword, name: 'Strike' }, hotbarFor('oath-04', 'ninja')[0]);
  assert.equal(arcCos, 0.34);
  const staff = basicAttackFor('sorcerer', { weapon: weapon('arsenal:casting_implements/oak-staff') });
  for (const k of ['range', 'cooldown', 'damage', 'radius', 'shape']) assert.equal(staff[k], hotbarFor('oath-04', 'sorcerer')[0][k], k);
  assert.equal(staff.speed, 34); assert.equal(staff.turn, 4.5);
});

test('the equipped weapon decides slot 0, the client is told, and each class deals its share in a real fight', () => {
  const measure = (cls, key, dist) => {
    const sim = mkSim(), { p } = join(sim, 'oath-04', cls);
    outside(sim, p);
    p.equipment.weapon = key ? weapon(key) : { ...p.equipment.weapon, arsenal: undefined, stats: { power: 6 } };
    sim.handle('c1', { t: 'unequip', slot: 'chest' }); // any gear change recomputes
    const b = p.basic ?? p.hotbar[0];
    assert.deepEqual(b, basicAttackFor(cls, p.equipment));
    const m = dummy(sim, p, dist ?? Math.min(b.range - 0.6, 12));
    const r = fight(sim, p, m, 60);
    return { ...r, b, p, sim };
  };
  for (const cls of ['ninja', 'sorcerer']) {
    const base = measure(cls, null);
    assert.equal(base.p.basic, null, 'a weapon with no arsenal key keeps the bare-handed basic');
    assert.ok(base.total > 0);
    for (const id of Object.keys(WEAPON_CLASSES)) {
      const key = Object.keys(ARSENAL_WEAPONS).find((k) => weaponClassId(k) === id);
      const r = measure(cls, key);
      const ratio = r.total / base.total;
      // Sixty seconds of real presses against one target: the same damage as today, give or take crits and rounding.
      assert.ok(ratio > 0.8 && ratio < 1.2, `${cls} ${id}: ${ratio.toFixed(3)} of today's damage`);
      const expected = 60 / r.b.cooldown;
      assert.ok(Math.abs(r.casts - expected) <= expected * 0.12 + 2, `${cls} ${id}: ${r.casts} presses, cooldown ${r.b.cooldown}`);
    }
  }
  // The private state carries the new slot 0 when the weapon changes, and only then.
  const sim = mkSim(), { w, p } = join(sim, 'oath-07', 'ninja');
  assert.equal(w.you.hotbar[0].wclass, 'archery');
  assert.equal(w.you.hotbar[0].range, 22);
  assert.equal(p.hotbar[0].range, CLASSES.ninja.basicRange, 'the stored loadout keeps the bare basic');
  run(sim, 1);
  arm(sim, p, weapon('arsenal:swords/greatsword'));
  const you = run(sim, 1).filter((o) => o.msg.t === 'you' && o.msg.you.hotbar).at(-1).msg.you;
  assert.equal(you.hotbar[0].wclass, 'great');
  assert.equal(you.hotbar[0].cooldown, WEAPON_CLASSES.great.basic.cooldown);
  assert.equal(you.hotbar.length, 6);
  assert.ok(!run(sim, 2).some((o) => o.msg.t === 'you' && o.msg.you.hotbar), 'not resent while nothing changes');
});

test('reach and arc are the class\'s own: a greatsword cleaves four, a dagger stabs one, a spear runs a line through', () => {
  const setup = (key, spots) => {
    const sim = mkSim(), { p } = join(sim);
    outside(sim, p); arm(sim, p, weapon(key));
    const mobs = spots.map(([dx, dz]) => dummy(sim, p, dx, dz));
    sim.handle('c1', { t: 'cast', slot: 0, target: mobs[0].id, dir: { x: 1, z: 0 } });
    const hits = evs(run(sim, 0.5), 'hit').filter((h) => h.src === p.id);
    return { hit: mobs.map((m) => hits.some((h) => h.dst === m.id)), hits, mobs };
  };
  const ring = [[2, 0], [1.6, 1.6], [1.6, -1.6], [0, 2.4], [0, -2.4]];
  assert.equal(setup('arsenal:swords/greatsword', ring).hits.length, 4, 'four in a wide arc');
  assert.equal(setup('arsenal:short_blades/dagger', ring).hits.length, 1);
  assert.equal(setup('arsenal:swords/katana', ring).hits.length, 2);
  // A whip reaches where a sword cannot, all round.
  assert.deepEqual(setup('arsenal:flexible/whip', [[5, 0], [3.5, 3.5], [3.5, -3.5]]).hit, [true, true, true]);
  // Past a blade's reach the press throws the Oath's shot instead: one foe, a lighter blow, never the blade itself.
  const cut = setup('arsenal:swords/katana', [[2, 0]]).hits[0], thrown = setup('arsenal:swords/katana', [[5, 0], [5, 1.2]]);
  assert.deepEqual(thrown.hit, [true, false]);
  assert.ok(thrown.hits[0].amount < cut.amount);
  assert.deepEqual(setup('arsenal:swords/katana', [[21, 0]]).hit, [false], 'and no farther than the shot flies');
  // A spear: everything in a 5 m line, nothing beside it.
  const spear = setup('arsenal:polearms/spear', [[2, 0], [3.6, 0.3], [5.2, -0.2], [2, 2.2], [1.5, -2]]);
  assert.deepEqual(spear.hit, [true, true, true, false, false]);
  const amounts = spear.mobs.slice(0, 3).map((m) => spear.hits.find((h) => h.dst === m.id).amount);
  assert.ok(amounts[0] >= amounts[2], 'the line weakens as it goes');
  // A thrown weapon flies: nothing lands the instant it leaves the hand, and it falls short past its range.
  const sim = mkSim(), { p } = join(sim);
  outside(sim, p); arm(sim, p, weapon('arsenal:thrown/kunai'));
  const near = dummy(sim, p, 8), far = dummy(sim, p, 0, 21);
  sim.handle('c1', { t: 'cast', slot: 0, target: near.id, dir: { x: 1, z: 0 } });
  assert.equal(evs(sim.tick(DT), 'hit').length, 0, 'travel time');
  assert.equal(evs(run(sim, 1), 'hit').filter((h) => h.dst === near.id).length, 1);
  sim.handle('c1', { t: 'cast', slot: 0, target: far.id, dir: { x: 0, z: 1 } });
  assert.equal(evs(run(sim, 2), 'hit').filter((h) => h.dst === far.id).length, 0, 'out of a thrown weapon\'s reach');
});

test('an elemental weapon strikes in its own element and applies that element\'s status, on basic attacks only', () => {
  for (const [key, entry] of Object.entries(PROCEDURAL_WEAPONS).filter(([k]) => /-(blade|bow|spear)$/.test(k))) {
    const element = entry.build.element;
    const hero = element === 'water' ? 'oath-01' : 'oath-04'; // never the hero's own element
    const sim = mkSim(), { p } = join(sim, hero, 'ninja');
    outside(sim, p);
    const item = arm(sim, p, weapon(key, { element }));
    assert.equal(p.basic.element, element);
    const m = dummy(sim, p, 2.5);
    const status = ELEMENT_STATUS[element][0];
    let seen = false;
    const hits = [];
    p.hp = 1;
    for (let i = 0; i < 20 / DT; i++) {
      if (p.cds[0] <= sim._S.t) sim.handle('c1', { t: 'cast', slot: 0, target: m.id, dir: { x: 1, z: 0 } });
      const out = sim.tick(DT);
      hits.push(...evs(out, 'hit').filter((h) => h.src === p.id));
      // Light has no mark to leave: its gift is the wielder healed by the blow.
      seen ||= element === 'light' ? evs(out, 'heal').some((h) => h.dst === p.id && h.src === p.id) : !!hasStatus(m, status);
      m.x = p.x + 2.5; m.z = p.z; sim._S.grid.move(m); // wind and gravity throw a target about: hold it in reach
    }
    assert.ok(hits.length > 10 && hits.every((h) => h.element === element), `${key} hits in ${element}`);
    assert.ok(seen, `${key} applies ${status}`);
    // Abilities keep the hero's element: the weapon colours slot 0 and nothing else.
    assert.equal(p.hotbar[1].element ?? p.element, OATH_BY_ID[hero].element);
    assert.equal(item.element, element);
  }
  // Bounded: a basic attack carries half an ability's chance to apply the status (less for manifested and ritual).
  for (const wc of Object.values(WEAPON_CLASSES)) for (const use of [wc.basic, wc.focus]) assert.ok((use.status ?? 0.5) <= 0.75);
  const sim = mkSim(), { p } = join(sim, 'oath-04', 'ninja');
  outside(sim, p); arm(sim, p, weapon('arsenal:elemental/fire-blade', { element: 'fire' }));
  const m = dummy(sim, p, 2.5);
  const { hits } = fight(sim, p, m, 60);
  const procs = hits.filter((h) => h.ability === 'basic/ninja').length;
  assert.ok(procs > 60);
  assert.equal(p.basic.statusMul, 0.5);
});

test('a shield in the off hand blocks from the front, rides the back behind a two-handed weapon, and old shields still work', () => {
  const sim = mkSim(), { p } = join(sim);
  outside(sim, p); p.invuln = false; p.invulnUntil = 0;
  const S = sim._S;
  arm(sim, p, weapon('arsenal:swords/katana')); // the Tidal glaive takes both hands; a sword leaves one free
  const shield = makeGear(S.rng, { oath: 'oath-04', cls: 'ninja', lvl: 1, slot: 'offhand', rarity: 'rare' });
  assert.equal(shield.slot, 'offhand');
  assert.equal(weaponClassId(shield.arsenal), 'shields');
  const before = { armor: p.stats.armor, mhp: p.mhp };
  p.inventory.push(shield); sim.handle('c1', { t: 'equip', item: shield.id });
  assert.equal(p.equipment.offhand, shield);
  assert.ok(p.stats.armor > before.armor && p.mhp > before.mhp, 'a shield is armour too');
  assert.deepEqual(p.guard, { pct: shield.stats.block / 100, arc: 150 });
  assert.equal(p.stats.block, undefined, 'block is the guard, not a stat that stacks');
  const front = { x: p.x + 3, z: p.z }, back = { x: p.x - 3, z: p.z }, side = { x: p.x, z: p.z + 3 };
  assert.equal(blockFactor(front, p), 1 - shield.stats.block / 100);
  assert.equal(blockFactor(back, p), 1);
  assert.equal(blockFactor(side, p), 1);
  // In the fight: the same blow from the front and from behind.
  const taken = (from) => {
    const m = createMob(S, 'reef-serpent', from.x, from.z, 1, { fields: { respawnMs: 0, temp: true } });
    const q = S.evq.length;
    for (let i = 0; i < 200; i++) { p.hp = p.mhp; dealDamage(S, m, p, 40, null, 'test', { noCrit: true }); }
    const hits = S.evq.slice(q).map((x) => x.e).filter((e) => e.type === 'hit' && e.dst === p.id);
    S.despawnMob(m);
    return { blocked: hits.filter((h) => h.block).length, total: hits.reduce((sum, h) => sum + h.amount, 0) };
  };
  const f = taken(front), b = taken(back);
  assert.equal(f.blocked, 200); assert.equal(b.blocked, 0);
  assert.ok(Math.abs(f.total / b.total - (1 - shield.stats.block / 100)) < 0.03, `${f.total} vs ${b.total}`);
  // A two-handed weapon leaves no hand for it: the armour stays, the block does not.
  arm(sim, p, weapon('arsenal:swords/greatsword'));
  assert.equal(p.guard, null);
  assert.ok(p.stats.armor > before.armor);
  arm(sim, p, weapon('arsenal:swords/katana'));
  assert.ok(p.guard);
  // A shield carried as the weapon (the Impulse Foundry's canon, and saves from before the off hand) blocks and bashes.
  sim.handle('c1', { t: 'unequip', slot: 'offhand' });
  assert.equal(p.guard, null);
  arm(sim, p, weapon('arsenal:shields/tower-shield'));
  assert.deepEqual(p.guard, { pct: 0.12, arc: 150 });
  assert.equal(p.basic.wclass, 'shields'); assert.equal(p.basic.shape, 'melee');
  assert.deepEqual(blockOf({ weapon: p.equipment.weapon, offhand: shield }), { pct: shield.stats.block / 100, arc: 150 }, 'two shields do not stack');
  // It can be moved to the off hand by asking, and a sorcerer channels through one.
  const held = p.equipment.weapon;
  sim.handle('c1', { t: 'unequip', slot: 'weapon' });
  sim.handle('c1', { t: 'equip', item: held.id, slot: 'offhand' });
  assert.equal(p.equipment.offhand, held); assert.equal(p.equipment.weapon, undefined);
  assert.equal(basicAttackFor('sorcerer', { weapon: held }).shape, 'projectile');
  // Block never exceeds its cap, whatever an item claims.
  assert.equal(blockOf({ offhand: { arsenal: 'arsenal:shields/buckler', stats: { block: 500 } } }).pct, 0.3);
});

test('a deployable sets down one short-lived helper that shoots when its owner presses the attack', () => {
  const sim = mkSim(), { p } = join(sim);
  outside(sim, p);
  const S = sim._S;
  arm(sim, p, weapon('arsenal:deployables/turret'));
  assert.equal(p.basic.form, 'deploy'); assert.equal(WEAPON_CLASSES.deployables.hand, 'placed');
  const m = dummy(sim, p, 10);
  sim.handle('c1', { t: 'cast', slot: 0, target: m.id, dir: { x: 1, z: 0 } });
  const helpers = () => S.mobs.filter((x) => x.own === p.id);
  assert.equal(helpers().length, 1);
  const helper = helpers()[0];
  assert.equal(helper.model, 'arsenal:deployables/turret', 'the helper is drawn as the deployable itself');
  assert.equal(helper.role, 'pet'); assert.equal(helper.deploy, true);
  assert.ok(Math.abs(helper.expires - S.t - p.basic.life * 1000) < 100);
  const first = run(sim, 0.9);
  assert.ok(evs(first, 'hit').some((h) => h.src === helper.id && h.dst === m.id && h.ability === 'basic/ninja'), 'its shot lands');
  for (let i = 0; i < 4; i++) { run(sim, p.basic.cooldown + 0.05); sim.handle('c1', { t: 'cast', slot: 0, target: m.id, dir: { x: 1, z: 0 } }); }
  assert.equal(helpers().length, 1, 'pressing again fires; it does not place another');
  run(sim, p.basic.life + 1);
  assert.equal(helpers().length, 0, 'it folds up when its time is out');
  sim.handle('c1', { t: 'cast', slot: 0, target: m.id, dir: { x: 1, z: 0 } });
  assert.equal(helpers().length, 1, 'and can be set down again');
  assert.notEqual(helpers()[0].id, helper.id);
});

const npc = (sim, oath, role) => sim._S.npcs.find((n) => n.oath === oath && n.role === role);
function talk(sim, p, n, option) {
  sim._S.out.length = 0;
  p.x = n.x + 1; p.z = n.z; sim._S.grid.move(p); sim._S.pgrid.move(p);
  if (option == null) sim.handle(p.id, { t: 'interact', id: n.id }); else sim.handle(p.id, { t: 'dialog', npc: n.id, option });
  const all = sim._S.out.filter((o) => o.to === p.id && o.msg.t === 'ev' && o.msg.e.type === 'npc').map((o) => o.msg.e);
  return all.at(-1);
}

test('quartermasters sell a small rotating shelf of gear that is the same every time it is looked at', () => {
  const shelf = (seed, oath, lvl = 6, cls = 'ninja') => {
    const sim = mkSim({ seed }), { p } = join(sim, 'oath-04', cls);
    p.lvl = lvl;
    const n = npc(sim, oath, 'quartermaster');
    return { sim, p, n, stock: vendorStock(sim._S, p, n) };
  };
  const a = shelf(7, 'oath-04'), b = shelf(7, 'oath-04');
  const sig = (s) => s.stock.map((x) => `${x.item.id}|${x.item.name}|${x.item.arsenal}|${JSON.stringify(x.item.stats)}`);
  assert.deepEqual(sig(a), sig(b), 'same world, same vendor, same shelf');
  assert.deepEqual(sig(a), sig({ stock: vendorStock(a.sim._S, a.p, a.n) }), 'looking twice changes nothing');
  assert.notDeepEqual(sig(a), sig(shelf(7, 'oath-09')), 'another Oath sells its own');
  assert.notDeepEqual(sig(a), sig(shelf(8, 'oath-04')), 'another world, another shelf');
  assert.notDeepEqual(sig(a), sig(shelf(7, 'oath-04', 12)), 'the shelf follows the customer\'s level');
  assert.equal(a.stock.length, 5);
  for (const { item } of a.stock) {
    assert.equal(item.kind, 'gear'); assert.equal(item.oath, 'oath-04'); assert.equal(item.lvl, 6);
    assert.ok(item.arsenal && item.value > 0);
  }
  assert.deepEqual(a.stock.map((x) => x.item.slot).filter((s) => s === 'weapon' || s === 'offhand').sort(), ['offhand', 'weapon', 'weapon', 'weapon']);
  // Looking at the shelf costs the world's random stream nothing.
  const { sim, p, n } = a;
  const twin = shelf(7, 'oath-04');
  vendorStock(sim._S, p, n); vendorStock(sim._S, p, n);
  assert.equal(sim._S.rng(), twin.sim._S.rng());

  // Buying: through the dialog, for coin, once.
  let d = talk(sim, p, n);
  assert.ok(d.options.some((o) => o.id === 'wares') && d.options.some((o) => o.id === 'buy-potion'));
  d = talk(sim, p, n, 'wares');
  assert.equal(d.options.filter((o) => o.id.startsWith('buy:')).length, 5);
  assert.ok(d.options.every((o) => o.id.length <= 32 && validate({ t: 'dialog', npc: n.id, option: o.id })));
  const want = a.stock[0].item, cost = sim._S.price(p, n, want.value * SHOP_MARKUP);
  p.gold = cost - 1;
  const bag = p.inventory.length;
  talk(sim, p, n, 'buy:0');
  assert.equal(p.inventory.length, bag, 'not without the coin'); assert.equal(p.gold, cost - 1);
  p.gold = cost + 3;
  d = talk(sim, p, n, 'buy:0');
  assert.equal(p.gold, 3); assert.equal(p.inventory.length, bag + 1);
  const got = p.inventory.at(-1);
  assert.equal(got.name, want.name); assert.equal(got.arsenal, want.arsenal); assert.notEqual(got.id, want.id, 'a sold piece gets an id of its own');
  assert.equal(d.options.filter((o) => o.id.startsWith('buy:')).length, 4, 'and leaves the shelf');
  p.gold = 1e6; talk(sim, p, n, 'buy:0');
  assert.equal(p.inventory.length, bag + 1, 'it cannot be bought twice');
  sim.handle('c1', { t: 'equip', item: got.id });
  assert.equal(p.equipment[got.slot], got);
  // The shelf turns over with time.
  sim._S.t += 600000;
  assert.notDeepEqual(sig({ stock: vendorStock(sim._S, p, n) }), sig(a));
});

test('selling takes what was named and nothing else: one piece, junk gear, or materials when asked', () => {
  const sim = mkSim(), { p } = join(sim);
  const S = sim._S, n = npc(sim, 'oath-04', 'quartermaster');
  const gear = (rarity) => { const g = makeGear(S.rng, { oath: 'oath-04', cls: 'ninja', lvl: 3, slot: 'legs', rarity }); p.inventory.push(g); return g; };
  const junk = [gear('common'), gear('uncommon')], rare = gear('rare'), epic = gear('epic');
  const mats = { id: 'm1', kind: 'material', name: 'Reef Pearl', rarity: 'common', qty: 7, value: 3 };
  const potion = { id: 'p1', kind: 'consumable', name: 'Potion', rarity: 'common', qty: 2, value: 5 };
  p.inventory.push(mats, potion);
  const worn = p.equipment.weapon;
  let gold = p.gold;
  talk(sim, p, n); talk(sim, p, n, 'sell');
  assert.equal(p.gold, gold + junk[0].value + junk[1].value);
  assert.ok(p.inventory.includes(mats) && mats.qty === 7, 'materials are not junk');
  assert.ok(p.inventory.includes(rare) && p.inventory.includes(epic) && p.inventory.includes(potion));
  assert.ok(!p.inventory.includes(junk[0]) && !p.inventory.includes(junk[1]));
  assert.equal(p.equipment.weapon, worn);
  // One piece.
  gold = p.gold;
  const d = talk(sim, p, n, 'sell-pick');
  assert.ok(d.options.some((o) => o.id === `sell:${rare.id}`) && !d.options.some((o) => o.id === `sell:${mats.id}`));
  talk(sim, p, n, `sell:${rare.id}`);
  assert.equal(p.gold, gold + rare.value); assert.ok(!p.inventory.includes(rare) && p.inventory.includes(epic));
  talk(sim, p, n, `sell:${worn.id}`); assert.equal(p.equipment.weapon, worn, 'what is worn is not for sale');
  talk(sim, p, n, 'sell:nope'); assert.equal(p.gold, gold + rare.value);
  // Materials, only when asked.
  gold = p.gold;
  talk(sim, p, n, 'sell-mats');
  assert.equal(p.gold, gold + 21); assert.ok(!p.inventory.includes(mats) && p.inventory.includes(potion) && p.inventory.includes(epic));
  // Dropping is unchanged.
  sim.handle('c1', { t: 'drop', item: epic.id });
  assert.ok(!p.inventory.includes(epic));
});

test('the artisan tempers no further than a camp foundry does, and forges arms in the realm\'s element', () => {
  const sim = mkSim(), { p } = join(sim, 'oath-04', 'ninja');
  const S = sim._S, n = npc(sim, 'oath-01', 'artisan');
  p.gold = 1e7; p.lvl = 5; // level 5: the cap is 7
  const w = p.equipment.weapon;
  talk(sim, p, n);
  for (let i = 0; i < 20; i++) talk(sim, p, n, 'temper');
  assert.equal(w.lvl, Math.min(p.lvl + 2, MAX_LEVEL + 5));
  assert.equal(w.lvl, 7);
  const power = w.stats.power;
  const d = talk(sim, p, n, 'temper');
  assert.match(d.text, /grown into it/); assert.equal(w.stats.power, power);
  sim.handle('c1', { t: 'unequip', slot: 'weapon' }); sim.handle('c1', { t: 'equip', item: w.id });
  assert.equal(p.equipment.weapon, w, 'a tempered weapon can always be put back on');
  p.lvl = MAX_LEVEL; w.lvl = MAX_LEVEL + 4;
  talk(sim, p, n, 'temper'); talk(sim, p, n, 'temper'); talk(sim, p, n, 'temper');
  assert.equal(w.lvl, MAX_LEVEL + 4, 'a weapon tempered under the old limit is left as it is, and goes no further');
  w.lvl = MAX_LEVEL + 1; talk(sim, p, n, 'temper'); talk(sim, p, n, 'temper');
  assert.equal(w.lvl, MAX_LEVEL + 2);

  // Elemental forging: coin, the realm's export, ingots and leather.
  p.lvl = 6;
  let page = talk(sim, p, n, 'forge');
  assert.equal(page.options.filter((o) => o.id.startsWith('forge:')).length, 10);
  assert.ok(page.options.every((o) => validate({ t: 'dialog', npc: n.id, option: o.id })));
  const bag = p.inventory.length;
  page = talk(sim, p, n, 'forge:spear');
  assert.match(page.text, /short/); assert.equal(p.inventory.length, bag, 'not without the materials');
  const cost = forgeCost(S, p, n);
  assert.deepEqual(Object.keys(cost.mats), ['res-1', 'ingot', 'leather']);
  for (const [m, q] of Object.entries(cost.mats)) p.wilds.materials[m] = q;
  const gold = p.gold;
  talk(sim, p, n, 'forge:spear');
  const made = p.inventory.at(-1);
  assert.equal(p.inventory.length, bag + 1);
  assert.equal(made.arsenal, 'arsenal:elemental/fire-spear'); assert.equal(made.element, 'fire'); assert.equal(made.slot, 'weapon');
  assert.ok(['rare', 'epic', 'legendary'].includes(made.rarity)); assert.equal(made.lvl, 6);
  assert.equal(p.gold, gold - cost.gold);
  for (const m of Object.keys(cost.mats)) assert.equal(p.wilds.materials[m] ?? 0, 0, `${m} was spent`);
  talk(sim, p, n, 'forge:spear');
  assert.equal(p.inventory.length, bag + 1, 'one payment, one piece');
  sim.handle('c1', { t: 'equip', item: made.id });
  assert.equal(p.basic.element, 'fire'); assert.equal(p.basic.wclass, 'polearms');
  assert.equal(talk(sim, p, n, 'forge:nonsense'), undefined);
});

test('a second weapon waits stowed and {t:"swap"} draws it; others see what a hero carries', () => {
  assert.deepEqual(validate({ t: 'swap', junk: 1 }), { t: 'swap' });
  assert.deepEqual(validate({ t: 'equip', item: 'i1', slot: 'weapon2' }), { t: 'equip', item: 'i1', slot: 'weapon2' });
  assert.deepEqual(validate({ t: 'equip', item: 'i1' }), { t: 'equip', item: 'i1', slot: undefined });
  assert.equal(validate({ t: 'equip', item: 'i1', slot: 'x'.repeat(40) }), null);
  const sim = mkSim(), { w, p } = join(sim, 'oath-04', 'ninja');
  const S = sim._S;
  const first = p.equipment.weapon;
  assert.deepEqual(w.you.equipment.weapon, first);
  const bow = weapon('arsenal:elemental/storm-bow', { element: 'storm', rarity: 'epic', stats: { power: 30 } });
  p.inventory.push(bow);
  const power = p.stats.power;
  sim.handle('c1', { t: 'equip', item: bow.id, slot: 'weapon2' });
  assert.equal(p.equipment.weapon2, bow); assert.equal(p.equipment.weapon, first);
  assert.equal(p.stats.power, power, 'a stowed weapon gives nothing');
  assert.equal(p.basic.wclass, weaponClassId(first.arsenal));
  assert.deepEqual(p.gear, { w: first.arsenal, r: 0, a: [p.equipment.chest.arsenal], s: bow.arsenal });
  sim.handle('c1', { t: 'swap' });
  assert.equal(p.equipment.weapon, bow); assert.equal(p.equipment.weapon2, first);
  assert.ok(p.stats.power > power);
  assert.equal(p.basic.wclass, 'archery'); assert.equal(p.basic.element, 'storm');
  assert.deepEqual(p.gear, { w: bow.arsenal, r: 3, el: 'storm', a: [p.equipment.chest.arsenal], s: first.arsenal });
  assert.ok(p.cds[0] > S.t, 'drawing takes a moment');
  sim.handle('c1', { t: 'swap' });
  assert.equal(p.equipment.weapon, bow, 'not again at once');
  run(sim, SWAP_COOLDOWN + 0.1);
  sim.handle('c1', { t: 'swap' });
  assert.equal(p.equipment.weapon, first);
  // A stowed weapon the hero has not grown into stays stowed.
  run(sim, SWAP_COOLDOWN + 0.1);
  bow.lvl = p.lvl + 3; sim.handle('c1', { t: 'swap' });
  assert.equal(p.equipment.weapon, first);
  bow.lvl = 1;
  // Swapping with an empty hand, and with nothing at all.
  sim.handle('c1', { t: 'unequip', slot: 'weapon' });
  run(sim, SWAP_COOLDOWN + 0.1); sim.handle('c1', { t: 'swap' });
  assert.equal(p.equipment.weapon, bow); assert.equal(p.equipment.weapon2, undefined);
  sim.handle('c1', { t: 'unequip', slot: 'weapon' });
  run(sim, SWAP_COOLDOWN + 0.1); sim.handle('c1', { t: 'swap' });
  assert.equal(p.basic, null); assert.deepEqual(p.gear, { a: [p.equipment.chest.arsenal] });

  // Another player is shown the gear in the full state, and again when it changes.
  const sim2 = mkSim(), a = join(sim2, 'oath-04', 'ninja', undefined, 'a').p, b = join(sim2, 'oath-04', 'sorcerer', undefined, 'b').p;
  b.x = a.x + 2; b.z = a.z; sim2._S.grid.move(b); sim2._S.pgrid.move(b);
  const seen = (out, id) => out.filter((o) => o.to === 'b' && o.msg.t === 'snap').flatMap((o) => o.msg.ents).filter((e) => e.id === id);
  const full = seen(run(sim2, 1), 'a').find((e) => e.k === 'p');
  assert.deepEqual(full.gear, { w: a.equipment.weapon.arsenal, r: 0, a: [a.equipment.chest.arsenal] });
  assert.equal(seen(run(sim2, 1), 'a').filter((e) => e.gear).length, 0, 'not repeated while nothing changes');
  const blade = weapon('arsenal:elemental/frost-greatblade', { element: 'frost', rarity: 'legendary' });
  a.inventory.push(blade); sim2.handle('a', { t: 'equip', item: blade.id });
  const delta = seen(run(sim2, 1), 'a').filter((e) => e.gear);
  assert.equal(delta.length, 1);
  assert.deepEqual(delta[0].gear, { w: 'arsenal:elemental/frost-greatblade', r: 4, el: 'frost', a: [a.equipment.chest.arsenal] });
});

test('a save from before weapon classes loads, keeps its gear, and fights exactly as it did', () => {
  // An old save: items without an arsenal key, no off hand, no stowed weapon, an equipment slot nobody knows.
  const mint = mkSim(), fresh = join(mint, 'oath-04', 'ninja');
  const saved = JSON.parse(JSON.stringify(mint.serialize('c1')));
  delete saved.equipment.weapon.arsenal; delete saved.equipment.chest.arsenal;
  saved.inventory = [{ id: 'old1', kind: 'gear', slot: 'weapon', name: 'Old Blade', rarity: 'rare', lvl: 1, oath: 'oath-04', stats: { power: 9 }, qty: 1, value: 20 }];
  const sim = mkSim(), { w, p } = join(sim, 'oath-04', 'ninja', saved);
  assert.equal(w.t, 'welcome');
  assert.equal(p.basic, null);
  assert.deepEqual(w.you.hotbar, hotbarFor('oath-04', 'ninja'));
  assert.ok(fresh.w.you.hotbar[0].form, 'a new hero of the same discipline does get the weapon class');
  assert.equal(p.guard, null); assert.deepEqual(p.gear, { a: [] });
  assert.equal(p.equipment.offhand, undefined); assert.equal(p.equipment.weapon2, undefined);
  outside(sim, p);
  const m = dummy(sim, p, 2.4), side = dummy(sim, p, 1.5, 1.5), third = dummy(sim, p, 1.5, -1.5);
  sim.handle('c1', { t: 'cast', slot: 0, target: m.id, dir: { x: 1, z: 0 } });
  const out = run(sim, 0.3);
  const cast = evs(out, 'cast').find((e) => e.src === p.id);
  assert.equal(cast.ability, 'basic/ninja'); assert.equal(cast.form, undefined);
  const hits = evs(out, 'hit').filter((h) => h.src === p.id);
  assert.equal(hits.length, 2, 'two targets, as before'); void side; void third;
  assert.ok(Math.abs(p.cds[0] - (sim._S.t - 300 + CLASSES.ninja.basicCooldown * 1000)) < 60);
  // The old blade equips and still fights bare-handed; the save round-trips with the new slots.
  sim.handle('c1', { t: 'equip', item: 'old1' });
  assert.equal(p.equipment.weapon.id, 'old1'); assert.equal(p.basic, null);
  const shield = makeGear(sim._S.rng, { oath: 'oath-04', cls: 'ninja', lvl: 1, slot: 'offhand', rarity: 'common' });
  p.inventory.push(shield); sim.handle('c1', { t: 'equip', item: shield.id });
  const stow = weapon('arsenal:polearms/spear'); p.inventory.push(stow); sim.handle('c1', { t: 'equip', item: stow.id, slot: 'weapon2' });
  const again = JSON.parse(JSON.stringify(sim.serialize('c1')));
  const back = join(mkSim(), 'oath-04', 'ninja', again).p;
  assert.equal(back.equipment.offhand.id, shield.id); assert.equal(back.equipment.weapon2.id, stow.id);
  assert.ok(back.guard); assert.equal(back.basic, null);
  // Bots keep the bare-handed basic whatever they carry.
  const botSim = createSim({ seed: 7, bots: 4, campsPerRegion: 6, firstEventMs: 1e9 });
  run(botSim, 1);
  const bots = [...botSim._S.players.values()].filter((x) => x.bot);
  assert.ok(bots.length > 0);
  for (const bot of bots) { assert.equal(bot.basic, null); assert.equal(bot.guard, null); assert.deepEqual(bot.hotbar[0], hotbarFor(bot.oath, bot.cls)[0]); }
  assert.equal(DEFAULT_CLASS.ninja.basic.range, CLASSES.ninja.basicRange);
});
