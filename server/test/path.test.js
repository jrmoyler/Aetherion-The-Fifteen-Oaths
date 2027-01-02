import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITIES_BY_OATH, ABILITY_BY_ID, equippedAbilityForSlot } from '../../shared/abilities.js';
import { OATHS } from '../../shared/oaths.js';
import { related } from '../../shared/covenant.js';
import { ASPECTS, ASPECT_XP, CALLINGS, LADDER, OATH_WORDS, RIDERS, TECH_XP, UNLOCKS, aspectTier, callingName, chooseCalling, nextUnlock, pathBonuses, rankTexts, rankView, techniqueRank, turnOf } from '../../shared/path.js';
import { createSim } from '../../shared/sim/index.js';
import { applyStatus, dealDamage, hasStatus, heal } from '../../shared/sim/combat.js';
import { computeStats } from '../../shared/sim/items.js';
import { createMob } from '../../shared/sim/mobs.js';
import * as path from '../../shared/sim/path.js';
import { TICK_HZ } from '../../shared/protocol.js';

const START = 1_700_000_000_000, IDS = ASPECTS.map((a) => a.id);
function world({ oath = 'oath-03', cls = 'sorcerer', saved, lvl = 20, seed = 7 } = {}) {
  const sim = createSim({ seed, now: () => START, campsPerRegion: 2, firstEventMs: 1e9, bots: 0 }), S = sim._S, events = [];
  sim.addPlayer('p', { name: 'Tester', oath, cls }, saved);
  const p = S.players.get('p');
  if (!saved) { p.lvl = lvl; computeStats(p); p.hp = p.mhp; p.mp = p.mmp; }
  const run = (s) => { for (let i = 0; i < s * TICK_HZ; i++) for (const o of sim.tick(1 / TICK_HZ)) if (o.to === 'p' || o.to === '*') events.push(o.msg); };
  const open = OATHS.find((o) => o.id === oath);
  S.place(p, open.center[0] + 420, open.center[1], 'travel');
  /** A patient creature in front of the hero. */
  const foe = (dist = 6, level = p.lvl, extra = {}) => {
    const mob = createMob(S, S.mobs.find((m) => m.oath === oath && m.role === 'common').def.id, p.x + dist, p.z, level, { fields: { respawnMs: 0 } });
    return Object.assign(mob, { mhp: 1e7, hp: 1e7 }, extra);
  };
  const grant = (...ids) => { for (const id of ids) { const u = UNLOCKS.find((x) => x.id === id); p.path.xp[u.aspect] = ASPECT_XP[u.tier]; p.path.unlocks.push(id); p.path.open.add(id); } computeStats(p); };
  const paths = (kind) => events.filter((m) => m.e?.type === 'path' && (!kind || m.e.kind === kind)).map((m) => m.e);
  const cast = (slot, target) => { p.cds.fill(0); p.gcd = 0; p.mp = p.mmp; sim.handle('p', { t: 'cast', slot, target: target?.id ?? null, aim: target ? { x: target.x, y: target.y, z: target.z } : null }); };
  return { sim, S, p, x: p.path, run, foe, grant, paths, cast, events };
}
const total = (x) => Object.values(x.xp).reduce((a, b) => a + b, 0);
const striking = (p) => p.hotbar.findIndex((a, i) => i > 0 && a.damage > 0 && a.shape !== 'self' && a.shape !== 'summon');

test('every Oath has a name for every pair of aspects, and none repeats within an Oath', () => {
  assert.equal(Object.keys(CALLINGS).length, 45 + 10);
  for (const o of OATHS) {
    assert.ok(OATH_WORDS[o.id]?.every(Boolean), o.name);
    const names = new Set();
    for (let i = 0; i < IDS.length; i++) for (let j = i; j < IDS.length; j++) {
      const n = callingName(o.id, IDS[i], i === j ? undefined : IDS[j]);
      assert.ok(!/undefined|\u2014/.test(n), n);
      if (i !== j) assert.equal(n, callingName(o.id, IDS[j], IDS[i]));
      names.add(n);
    }
    assert.equal(names.size, 55, o.name);
  }
  assert.equal(callingName('oath-03', 'edge', 'mercy'), 'Storm Warden');
  assert.equal(callingName('oath-02', 'heresy', 'reach'), 'Rime Heretic');
});

test('every aspect opens something at tiers two, three and five, and says what comes next', () => {
  for (const a of ASPECTS) {
    assert.deepEqual(UNLOCKS.filter((u) => u.aspect === a.id).map((u) => u.tier), [2, 3, 5]);
    assert.equal(nextUnlock(a.id, 0).tier, 2); assert.equal(nextUnlock(a.id, 5), null); assert.ok(RIDERS[a.id]);
  }
});

test('casting at nothing teaches nothing; a technique that lands on a worthy foe does', () => {
  const w = world(), slot = striking(w.p);
  w.run(0.5);
  const before = total(w.x);
  for (let i = 0; i < 12; i++) { w.cast(slot); w.run(1.2); }
  assert.deepEqual(w.x.tech, {});
  assert.equal(total(w.x), before);
  const weak = w.foe(6, w.p.lvl - 12);
  for (let i = 0; i < 6; i++) { w.cast(slot, weak); w.run(1.2); }
  assert.deepEqual(w.x.tech, {}, 'a foe far beneath you teaches nothing');
  w.S.despawnMob(weak);
  const mob = w.foe(6); w.p.mhp = w.p.hp = 1e6;
  for (let i = 0; i < 12; i++) { w.cast(slot, mob); w.run(1.5); }
  const id = w.p.hotbar[slot].id;
  assert.ok(w.x.tech[id] > 1, 'deepens by use');
  assert.ok(w.x.tech[id] < 9, 'the same technique over and over teaches less each time');
  assert.ok(w.x.xp.vow > 0 && w.x.xp.reach + w.x.xp.edge > 0);
});

test('a technique announces its rank, and practice shapes a copy, never the loadout', () => {
  const w = world(), slot = striking(w.p), ab = w.p.hotbar[slot], raw = { ...ab };
  assert.equal(path.tuned(w.p, ab), ab);
  w.x.tech[ab.id] = TECH_XP[1] - 0.1;
  w.p.mhp = w.p.hp = 1e6; w.cast(slot, w.foe(6)); w.run(2);
  assert.equal(w.paths('technique')[0]?.rank, 1);
  w.x.tech[ab.id] = TECH_XP[5];
  const t = path.tuned(w.p, ab);
  assert.equal(t.id, ab.id); assert.ok(t.mana < ab.mana && t.cooldown < ab.cooldown && t.damage > ab.damage);
  assert.ok(t.damage / t.cooldown < 1.06 * ab.damage / ab.cooldown);
  assert.deepEqual(w.p.hotbar[slot], raw);
});

test('rank three changes how every technique behaves, by a rule that covers them all', () => {
  const seen = new Set();
  for (const a of Object.values(ABILITIES_BY_OATH).flat()) { const r = rankTexts(a); assert.equal(r.length, 5); assert.ok(r.every((s) => typeof s === 'string' && s.length > 10)); seen.add(turnOf(a)); }
  assert.deepEqual([...seen].sort(), ['echo', 'hold', 'linger', 'stay', 'wide']);
  const w = world({ oath: 'oath-05' }), zone = ABILITIES_BY_OATH['oath-05'].find((a) => a.shape === 'zone' && a.damage !== 0), ab = equippedAbilityForSlot('oath-05', 'sorcerer', 1, zone.id);
  w.x.tech[ab.id] = TECH_XP[3];
  assert.ok(path.tuned(w.p, ab).radius > ab.radius);
  const s = world({ oath: 'oath-03' }), slot = striking(s.p), mob = s.foe(6); s.p.mhp = s.p.hp = 1e6;
  s.x.tech[s.p.hotbar[slot].id] = TECH_XP[3]; s.cast(slot, mob); s.run(3);
  assert.equal(s.events.filter((m) => m.e?.type === 'hit' && m.e.rx === 'Echo').length, 1);
  const f = world({ oath: 'oath-08' }), fs = f.p.hotbar.findIndex((a, i) => i && a.damage > 0 && turnOf(a) === 'linger'), toad = f.foe(6);
  const left = (rank) => { f.x.tech[f.p.hotbar[fs].id] = TECH_XP[rank]; let best = 0; for (let i = 0; i < 25 && !best; i++) { toad.st.length = 0; f.p.hp = f.p.mhp = 1e6; f.cast(fs, toad); for (let k = 0; k < 40 && !best; k++) { f.run(0.05); const s0 = hasStatus(toad, 'poison'); if (s0) { f.run(0.1); best = s0.until - f.S.t; } } f.run(1); } return best; };
  assert.ok(left(3) > left(0) * 1.15, 'the poison stays longer');
});

test('a calling follows recent conduct, holds against small changes, and can always turn', () => {
  const w = world();
  path.gain(w.S, w.p, 'edge', 200); path.gain(w.S, w.p, 'mercy', 150); w.run(1);
  assert.equal(w.S.youState(w.p).path.calling.name, 'Storm Warden');
  path.gain(w.S, w.p, 'road', 160); w.run(4);
  assert.equal(w.S.youState(w.p).path.calling.name, 'Storm Warden', 'a little more of something else changes nothing');
  for (let i = 0; i < 40; i++) { path.gain(w.S, w.p, 'ruin', 25); path.gain(w.S, w.p, 'heresy', 20); }
  w.run(4);
  assert.equal(w.S.youState(w.p).path.calling.name, 'Thunder Oathburner');
  assert.ok(w.x.xp.mercy === 150, 'nothing learned is lost');
  for (let i = 0; i < 60; i++) { path.gain(w.S, w.p, 'mercy', 25); path.gain(w.S, w.p, 'craft', 20); }
  w.run(4);
  assert.equal(w.S.youState(w.p).path.calling.name, 'Storm Apothecary');
  assert.ok(w.paths('calling').length >= 3 && w.paths('calling').length <= 5);
  assert.deepEqual(chooseCalling({}, {}, []), []);
});

test('the ladder asks for more than one kind of deed, never takes a rank back, and shuts out no one', () => {
  const none = { aspects: IDS.map(() => 0), ranks: [], attune: 0, clan: 3, skill: 1, bosses: 0, shrines: 0, ruin: 0, heresy: 0 };
  assert.equal(rankView(none).id, 'unwritten');
  assert.equal(LADDER.length, 10);
  const fighter = { ...none, aspects: IDS.map((_, i) => (i < 2 ? 5 : 0)), ranks: Array(12).fill(5), bosses: 20 };
  assert.ok(rankView(fighter).index <= 3, 'blades alone do not climb');
  assert.ok(rankView(fighter).next.needs.some((n) => n.have < n.need));
  const all = { aspects: IDS.map(() => 5), ranks: Array(12).fill(5), attune: 4, clan: 7, skill: 10, bosses: 20, shrines: 15, ruin: 5, heresy: 5 };
  assert.equal(rankView(all).id, 'living'); assert.equal(rankView(all).next, null);
  assert.equal(rankView({ ...all, clan: 0 }).id, 'living', 'an outcast can climb by another name');
  assert.equal(rankView({ ...all, ruin: 0, heresy: 0 }).id, 'living');
  assert.equal(rankView(none, 6).index, 6);
});

test('deeds count, repeated ones less and less', () => {
  const w = world();
  for (const [kind, aspect] of [['aid', 'mercy'], ['mend', 'mercy'], ['build', 'craft'], ['wreck', 'ruin'], ['harm', 'ruin'], ['riftClear', 'road'], ['bounty', 'hunt']]) {
    const was = w.x.xp[aspect]; w.S.deed(w.p, { kind, oath: 'oath-03' }); assert.ok(w.x.xp[aspect] > was, kind);
  }
  const was = w.x.xp.ruin; w.S.deed(w.p, { kind: 'wreck' }); const one = w.x.xp.ruin - was;
  for (let i = 0; i < 20; i++) w.S.deed(w.p, { kind: 'wreck' });
  const late = w.x.xp.ruin; w.S.deed(w.p, { kind: 'wreck' });
  assert.ok(w.x.xp.ruin - late < one * 0.3);
  assert.doesNotThrow(() => w.S.deed(w.p, { kind: 'constructor', weight: NaN }));
  const road = w.x.xp.road, { x, z } = w.p;
  for (let i = 1; i < 6; i++) { w.S.place(w.p, x + i * 110, z, 'travel'); w.run(0.5); }
  const walked = w.x.xp.road; assert.ok(walked > road);
  for (let i = 1; i < 6; i++) { w.S.place(w.p, x + i * 110, z, 'travel'); w.run(0.5); }
  assert.equal(w.x.xp.road, walked, 'ground is new once');
});

test('a save keeps the path, an older save is read fairly, and garbage is refused', () => {
  const w = world(); path.gain(w.S, w.p, 'heresy', 700); w.x.tech[w.p.hotbar[1].id] = 120; w.x.bosses.push('moss'); w.run(1);
  const saved = JSON.parse(JSON.stringify(w.S.serialize(w.p))), again = world({ saved });
  assert.deepEqual(again.x.unlocks, w.x.unlocks); assert.equal(again.x.tech[w.p.hotbar[1].id], 120); assert.deepEqual(again.x.held, w.x.held); assert.deepEqual([...again.x.cells], [...w.x.cells]);
  const old = { ...saved, lvl: 30 }; delete old.path; old.covenant = { ...old.covenant, attune: { ...old.covenant?.attune, 'oath-03': 1500 } };
  const o = world({ saved: old });
  assert.ok(o.x.xp.reach > 300 && o.x.xp.vow > 300 && Object.keys(o.x.tech).length >= 5);
  assert.ok(Object.values(o.x.xp).every((v) => aspectTier(v) <= 4)); assert.ok(Object.values(o.x.tech).every((v) => techniqueRank(v) <= 3));
  o.run(1); assert.equal(o.paths().length, 0, 'no shower of news on arrival');
  assert.equal(total(world().x), 0, 'a new hero starts unwritten');
  for (const junk of [null, 7, 'x', [], { xp: 'no', lean: [1], tech: { constructor: 9, x: 1e99, [w.p.hotbar[1].id]: NaN }, held: ['constructor', 'edge', 'edge'], rank: 99, bosses: [1, {}], cells: 'zz' }, { xp: { edge: Infinity, reach: -5, mercy: 1e12 }, held: {}, rank: 1.5, cells: 'f'.repeat(99999) }]) {
    const g = world({ saved: { ...saved, path: junk } });
    assert.deepEqual(Object.keys(g.x.xp), IDS); assert.ok(Object.values(g.x.xp).every((v) => v >= 0 && v <= 9999)); assert.ok(g.x.rank < LADDER.length); assert.deepEqual(g.x.tech, {});
    g.run(0.5); JSON.stringify(g.S.youState(g.p).path);
  }
});

test('the view holds exactly what the contract names, and is not sent for every blow', () => {
  const w = world(), v = w.S.youState(w.p).path;
  assert.deepEqual(Object.keys(v), ['calling', 'rank', 'aspects', 'techniques', 'unlocks']);
  assert.deepEqual(Object.keys(v.rank), ['id', 'name', 'index', 'next', 'progress']);
  assert.deepEqual(Object.keys(v.aspects.edge), ['xp', 'tier', 'next']);
  const at = path.sig(w.p); path.gain(w.S, w.p, 'edge', 0.2); assert.equal(path.sig(w.p), at);
});

test('all that a hero can hold stays small', () => {
  const b = pathBonuses({ unlocks: UNLOCKS.map((u) => u.id), bosses: Array(40).fill('b'), rank: 9 });
  assert.ok(b.hpPct <= 0.11 && b.dmgPct <= 0.03 && b.armorPct <= 0.05 && b.crit <= 0.03);
});

// Every unlock is played here and must leave a mark on the world. A new one without a proof fails the last test.
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const PROOF = {
  'edge-2': (w) => { const h = w.p.mhp; w.grant('edge-2'); return w.p.mhp > h; },
  'edge-3': (w) => { w.grant('edge-3'); const m = w.foe(2); for (let i = 0; i < 5; i++) { dealDamage(w.S, w.p, m, 50, 'storm', 'basic/x'); w.run(1); } return w.events.some((e) => e.e?.rx === 'Second cut'); },
  'edge-5': (w) => { w.grant('edge-5'); w.p.hp = 1; const m = w.foe(2); m.hp = 1; dealDamage(w.S, w.p, m, 500, null, 'basic/x'); return w.p.hp > 1; },
  'reach-2': (w) => { const ab = w.p.hotbar[striking(w.p)]; w.grant('reach-2'); return path.tuned(w.p, ab).range > ab.range; },
  'reach-3': (w) => { w.grant('reach-3'); const m = w.foe(14); dealDamage(w.S, w.p, m, 5, null, 'basic/x'); return !!hasStatus(m, 'slow'); },
  'reach-5': (w) => { w.grant('reach-5'); w.p.mp = 0; dealDamage(w.S, w.p, w.foe(14), 5, null, 'basic/x'); return w.p.mp > 0; },
  'mercy-2': (w) => { w.grant('mercy-2'); w.p.hp = 1; path.cast(w.S, w.p, { id: 'x', shape: 'self', healing: true }, 1); return w.p.hp > 1; },
  'mercy-3': (w) => { w.grant('mercy-3'); w.sim.addPlayer('q', { name: 'Friend', oath: 'oath-03', cls: 'ninja' }); const q = w.S.players.get('q'); q.hp = 1; q.combatUntil = w.S.t + 1000; heal(w.S, w.p, q, 10); return hasStatus(q, 'shield')?.pool > 0 && w.x.xp.mercy > ASPECT_XP[3]; },
  'mercy-5': (w) => { w.grant('mercy-5'); w.p.hp = w.p.mhp * 0.1; w.p.combatUntil = w.S.t + 5000; w.run(0.5); return w.p.hp > w.p.mhp * 0.2; },
  'hunt-2': (w) => { w.grant('hunt-2'); w.p.hp = 1; path.kill(w.S, w.p, w.foe(3, 20, { wild: true })); return w.p.hp > 1; },
  'hunt-3': (w) => { w.grant('hunt-3'); const m = w.foe(6, 20, { role: 'boss' }); w.cast(striking(w.p), m); w.run(3); return !!hasStatus(m, 'sunder'); },
  'hunt-5': (w) => { w.grant('hunt-5'); const h = w.p.mhp; path.kill(w.S, w.p, w.foe(20, 20, { role: 'boss' })); return w.p.mhp > h; },
  'craft-2': (w) => { w.grant('craft-2'); w.run(0.4); const had = w.p.wilds.materials.ore ?? 0; for (let i = 0; i < 3; i++) { w.p.wilds.xp.crafting += 5; w.run(0.4); } return (w.p.wilds.materials.ore ?? 0) === had + 1; },
  'craft-3': (w) => { const a = w.p.stats.armor; w.grant('craft-3'); return w.p.stats.armor > a; },
  'craft-5': (w) => { const a = w.p.stats.power; w.grant('craft-5'); return w.p.stats.power > a; },
  'road-2': (w) => { const n = [...w.S.ents.values()].find((e) => e.role === 'quartermaster'), a = w.S.price(w.p, n, 1000); w.grant('road-2'); return w.S.price(w.p, n, 1000) < a; },
  'road-3': (w) => { const back = (g) => { const v = world(); if (g) v.grant('road-3'); v.p.combatUntil = 0; v.p.hp = 1; v.run(1); return v.p.hp / v.p.mhp; }; return back(true) > back(false); },
  'road-5': (w) => { w.grant('road-5'); applyStatus(w.S, w.p, 'root', 2, 1); const u = hasStatus(w.p, 'root').until; w.run(0.4); return hasStatus(w.p, 'root').until < u - 467; },
  'ruin-2': (w) => { w.grant('ruin-2'); const m = w.foe(3); dealDamage(w.S, w.p, m, 5, null, 'basic/x'); return near(hasStatus(m, 'weaken')?.mag, 0.08); },
  'ruin-3': (w) => { w.grant('ruin-3'); path.kill(w.S, w.p, w.foe(3)); return !!hasStatus(w.p, 'empower'); },
  'ruin-5': (w) => { const a = w.p.stats.crit; w.grant('ruin-5'); return w.p.stats.crit > a; },
  'vow-2': (w) => { const ab = w.p.hotbar[1]; w.grant('vow-2'); return path.tuned(w.p, ab).mana < ab.mana; },
  'vow-3': (w) => { w.grant('vow-3'); let last = 0; for (let i = 0; i < 3; i++) { w.p.cds[1] = w.S.t + 10000; path.cast(w.S, w.p, w.p.hotbar[1], 1); last = w.p.cds[1] - w.S.t; } return near(last, 9000, 1); },
  'vow-5': (w) => { const m = w.foe(6), charge = (g) => { if (g) w.grant('vow-5'); w.p.ult.charge = 0; w.cast(striking(w.p), m); w.run(1.5); return w.p.ult.charge; }, a = charge(false); m.hp = m.mhp; return charge(true) > a; },
  'heresy-2': (w) => { const ab = { ...w.p.hotbar[1], foreign: 'oath-04' }; w.grant('heresy-2'); return path.tuned(w.p, ab).mana < ab.mana; },
  'heresy-3': (w) => {
    const far = related('oath-03', 'opposed')[0], n = w.S.ents.get(`n-${far}-trainer`);
    assert.deepEqual(path.options(w.S, w.p, n), []); w.grant('heresy-3');
    const [o] = path.options(w.S, w.p, n); assert.ok(o.id.length <= 32); assert.deepEqual(path.options(w.S, w.p, w.S.ents.get('n-oath-03-trainer')), []);
    w.p.gold = 0; path.choose(w.S, w.p, n, o.id); assert.equal(w.p.covenant.learned.length, 0);
    w.p.gold = 1e5; w.p.combatUntil = 0; const trust = w.p.covenant.loyalty - w.p.covenant.suspicion; path.choose(w.S, w.p, n, o.id);
    return w.p.covenant.learned.length === 1 && w.p.gold < 1e5 && w.p.covenant.loyalty - w.p.covenant.suspicion <= trust && !!ABILITY_BY_ID[w.p.covenant.learned[0]];
  },
  'heresy-5': (w) => { w.grant('heresy-5'); const m = w.foe(6), v = w.p.pathLive; for (const ab of [w.p.hotbar[1], { ...w.p.hotbar[2], foreign: 'oath-04' }]) { v.pend.set(ab.id, { ab, part: 1, until: w.S.t + 1000 }); dealDamage(w.S, w.p, m, 5, null, ab.id); w.run(0.2); } return !!hasStatus(w.p, 'empower'); },
  'command-2': (w) => helper(w, 'command-2', (m, t) => m.expires - t > 30000),
  'command-3': (w) => helper(w, 'command-3', (m) => m.mhp > w.p.mhp * 0.6),
  'command-5': (w) => { const a = helper(world(), null, (m) => m.dmg); return helper(w, 'command-5', (m) => m.dmg) > a * 1.1; },
};
function helper(w, id, read) {
  if (id) w.grant(id);
  const ab = Object.values(ABILITY_BY_ID).find((a) => a.shape === 'summon');
  const m = w.S.spawnPet(w.p, { ...ab, damage: 100 }, { x: 1, z: 0 }), t = w.S.t; w.run(0.3); return read(m, t);
}
for (const u of UNLOCKS) test(`unlock ${u.id}, ${u.name}, does what it says`, () => { assert.ok(PROOF[u.id], 'has a proof'); assert.ok(PROOF[u.id](world())); });

test('every leading aspect adds something of its own to the Oath Ultimate', () => {
  for (const a of IDS) {
    const w = world(); assert.equal(path.rider(w.S, w.p, w.p), false);
    const mob = w.foe(4), pet = w.S.spawnPet(w.p, Object.values(ABILITY_BY_ID).find((x) => x.shape === 'summon'), { x: 1, z: 0 });
    w.run(0.3); w.p.hp = w.p.mhp * 0.5; w.p.mp = 1; w.p.st.length = 0; mob.st.length = 0;
    applyStatus(w.S, w.p, 'root', 5, 1);
    path.gain(w.S, w.p, a, 700); w.run(0.3);
    const read = () => JSON.stringify([w.p.st.map((s) => s.id), mob.st.map((s) => s.id), pet.expires, Math.round(w.p.hp), Math.round(w.p.mp), w.events.length]);
    const was = read(); assert.equal(path.rider(w.S, w.p, w.p), true); 
    if (a === 'vow') { w.run(0.1); assert.ok(w.events.some((e) => e.e?.type === 'vow'), a); } else assert.notEqual(read(), was, a);
  }
});

test('a hero at the end of every road strikes little harder than one at the start', () => {
  /** Damage the hero's own hand deals over two minutes, each technique as it comes ready. */
  const dealt = (oath, cls, full, seed) => {
    const w = world({ oath, cls, seed }); let sum = 0;
    if (full) { w.grant(...UNLOCKS.map((u) => u.id)); for (const a of w.p.hotbar.slice(1)) w.x.tech[a.id] = TECH_XP[5]; w.x.rank = 9; }
    const mob = w.foe(5);
    for (let i = 0; i < 480; i++) {
      w.p.mp = w.p.mmp; w.p.mhp = w.p.hp = 1e6; mob.hp = 1e7; w.p.x = mob.x - 5; w.p.z = mob.z; w.S.grid.move(w.p);
      const slot = [1, 2, 3, 4, 5, 0].find((s) => w.p.cds[s] <= w.S.t);
      if (slot !== undefined) w.sim.handle('p', { t: 'cast', slot, target: mob.id, aim: { x: mob.x, y: mob.y, z: mob.z } });
      w.events.length = 0; w.run(0.25);
      for (const { e } of w.events) if (e?.type === 'hit' && e.dst === mob.id && !String(e.ability).startsWith('mob/')) sum += e.amount; // a tumble down a slope is no one's strength
    }
    return sum;
  };
  const both = (o, c, full) => [1, 2, 3].reduce((t, seed) => t + dealt(o, c, full, seed), 0);
  const ratios = [['oath-03', 'sorcerer'], ['oath-08', 'ninja'], ['oath-12', 'ninja'], ['oath-05', 'sorcerer'], ['oath-01', 'ninja']].map(([o, c]) => [o, +(both(o, c, true) / both(o, c, false)).toFixed(3)]);
  if (process.env.KITS_REPORT) console.log(ratios.join(' '));
  for (const [o, r] of ratios) assert.ok(r > 1 && r < 1.2, `${o} ${r}`);
});
