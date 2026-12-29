import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { startServer } from '../app.js';
import { OATHS } from '../../shared/oaths.js';
import { ABILITIES_BY_OATH, KITS, equippedAbilityForSlot, hotbarFor } from '../../shared/abilities.js';
import {
  RANKS, RANK_BY_ID, STANDING_TIERS, MAX_FOREIGN_SLOTS, relation, related, rankOf, standingTier, learnRequirements, techniqueDepth, oathOfAbility,
  accordTerms, foreignSlotsFor, unmetTerms,
} from '../../shared/covenant.js';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import * as covenant from '../../shared/sim/covenant.js';
import { restoreLoadout } from '../../shared/sim/loadout.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { validate } from '../lib/validate.js';

const NATURE = 'oath-07', FIRE = 'oath-01', WATER = 'oath-04', POISON = 'oath-08', FROST = 'oath-02';
const LOG = 12;
const START = 1_700_000_000_000;

function world({ oath = NATURE, cls = 'sorcerer', saved, lvl, gold, bots = 0, ...opts } = {}) {
  const sim = createSim({ seed: 7, now: () => START, campsPerRegion: 2, firstEventMs: 1e9, bots, ...opts }), S = sim._S;
  sim.addPlayer('p', { name: 'Tester', oath, cls }, saved);
  const p = S.players.get('p');
  if (lvl) p.lvl = lvl;
  if (gold != null) p.gold = gold;
  const events = [];
  const run = (seconds) => { for (let i = 0; i < seconds * TICK_HZ; i++) for (const o of sim.tick(1 / TICK_HZ)) if (o.to === 'p' || o.to === '*') events.push(o.msg); };
  if (lvl) { run(1.1); events.length = 0; } // the level's own practice is announced once
  /** Everything a client sends passes the online validator first. */
  const send = (msg) => { const clean = validate(msg); assert.ok(clean, `validator refused ${JSON.stringify(msg)}`); sim.handle('p', clean); run(0.6); };
  const said = () => events.filter((m) => m.e?.type === 'system').map((m) => m.e.text);
  const npc = () => events.filter((m) => m.e?.type === 'npc').at(-1)?.e;
  const at = (role, realm = p.oath) => { const n = S.ents.get(`n-${realm}-${role}`); S.place(p, n.x + 1, n.z + 1, 'travel'); return n; };
  const talk = (role, realm, option) => { const n = at(role, realm); send({ t: 'interact', id: n.id }); if (option) send({ t: 'dialog', npc: n.id, option }); return npc(); };
  const state = (o) => Object.assign(p.covenant, o);
  return { sim, S, p, c: p.covenant, run, send, said, npc, at, talk, state, events, op: (op, rest) => send({ t: 'covenant', op, ...rest }) };
}
/** A creature that stands still in the open, away from any sanctuary, with the player in front of it. */
function duelist(w, { realm = NATURE, dist = 420, lvl, role = 'common' } = {}) {
  const o = OATHS.find((x) => x.id === realm), x = o.center[0] + dist, z = o.center[1];
  const def = w.S.mobs.find((m) => m.oath === realm && m.role === role).def.id;
  w.S.place(w.p, x, z, 'travel');
  const mob = createMob(w.S, def, x + 6, z, lvl ?? w.p.lvl, { fields: { respawnMs: 0 } });
  mob.mhp = mob.hp = 1e7;
  return mob;
}
const depthOf = (oath, d, shape) => ABILITIES_BY_OATH[oath].find((a) => techniqueDepth(a.id) === d && (!shape || a.shape === shape));

test('every pair of oaths has one symmetric relation, and every oath has kin and opposition', () => {
  for (const a of OATHS) {
    assert.equal(relation(a.id, a.id), 'own');
    for (const b of OATHS) { assert.equal(relation(a.id, b.id), relation(b.id, a.id)); assert.ok(['own', 'kin', 'neutral', 'opposed'].includes(relation(a.id, b.id))); }
    assert.ok(related(a.id, 'kin').length >= 2, `${a.name} kin`);
    assert.ok(related(a.id, 'opposed').length >= 1, `${a.name} opposed`);
    assert.ok(related(a.id, 'neutral').length >= 5, `${a.name} neutral`);
  }
  assert.equal(relation(NATURE, FIRE), 'opposed');
  assert.equal(relation(FIRE, WATER), 'opposed');
  assert.equal(relation(NATURE, WATER), 'kin');
  assert.equal(relation('nowhere', FIRE), 'neutral');
});

test('ranks climb with loyalty, fall with suspicion, and carry their position', () => {
  RANKS.forEach((r, i) => { assert.equal(r.index, i); assert.ok(r.name && r.perk); });
  assert.deepEqual([15, 25, 45, 65, 88, 100].map((l) => rankOf(l).id), ['initiate', 'oathsworn', 'adept', 'steward', 'exemplar', 'exemplar']);
  assert.deepEqual([0, 30, 55, 80].map((s) => rankOf(100, s).id), ['exemplar', 'questioned', 'suspect', 'oathbreaker']);
  assert.equal(rankOf(5).id, 'questioned');
  for (let v = -100; v <= 100; v++) assert.ok(STANDING_TIERS.includes(standingTier(v)));
  assert.equal(standingTier(0).price, 1);
});

test('lesson terms are harsher for opposed elements, and ultimates ask for the deepest tier with standing or an accord', () => {
  for (const o of OATHS) for (const a of ABILITIES_BY_OATH[o.id]) {
    assert.equal(oathOfAbility(a.id), o.id);
    assert.ok(techniqueDepth(a.id) >= 1 && techniqueDepth(a.id) <= 4);
    assert.equal(learnRequirements(o.id, a.id), null, 'nobody buys their own element');
  }
  // The guarded techniques are a fixed list, so rearranging a starting bar never moves the price of a lesson.
  for (const o of OATHS) assert.ok(ABILITIES_BY_OATH[o.id].filter((a) => !a.family && techniqueDepth(a.id) === 4).length >= 1, o.id);
  for (const id of ['handcast/frost', 'casting/dragon', 'codex/pollen', 'atlas/recall']) assert.equal(techniqueDepth(id), 4);
  for (let d = 1; d <= 4; d++) {
    const kin = learnRequirements(WATER, depthOf(NATURE, d).id ), opposed = learnRequirements(FIRE, depthOf(NATURE, d).id);
    if (!kin) continue;
    for (const k of ['level', 'gold', 'standing']) assert.ok(opposed[k] > kin[k], `${k} at depth ${d}`);
  }
  const ult = learnRequirements(NATURE, KITS[FIRE].sorcerer[4].id), have = { level: 30, gold: 1e5, standing: 0, tier: 4, accord: false };
  assert.equal(ult.tier, 4);
  assert.equal(unmetTerms(ult, have).length, 1);
  assert.equal(unmetTerms(ult, { ...have, accord: true }).length, 0);
  assert.equal(unmetTerms(ult, { ...have, standing: ult.standing }).length, 0);
  assert.equal(unmetTerms(ult, { ...have, standing: 100, tier: 3 }).length, 1);
  assert.ok(accordTerms(NATURE, FIRE).gold > accordTerms(NATURE, WATER).gold);
  assert.deepEqual([[0, 1], [2, 12], [3, 20], [4, 30]].map(([t, l]) => foreignSlotsFor(t, l)), [1, 2, 3, MAX_FOREIGN_SLOTS]);
});

test('a new character starts as an Initiate with ordinary prices, stats and services', () => {
  const w = world();
  const v = w.S.youState(w.p).covenant;
  assert.equal(v.rank.id, 'initiate'); assert.equal(v.suspicion, 0); assert.equal(v.loyalty, 15);
  assert.equal(Object.keys(v.standing).length, 15);
  assert.deepEqual(v.learned, []); assert.equal(v.foreignSlots, 1);
  assert.deepEqual(v.attune[NATURE], { xp: 0, tier: 0, next: 150 });
  for (const o of OATHS) for (const role of ['quartermaster', 'artisan']) { const n = w.S.ents.get(`n-${o.id}-${role}`); assert.equal(covenant.service(w.S, w.p, n), null); assert.equal(w.S.price(w.p, n, 20), 20); }
  const mhp = w.p.mhp;
  w.state({ loyalty: 100 }); covenant.command(w.S, w.p, 'covenant', 'loyalty 100');
  assert.ok(w.p.mhp > mhp && w.p.mhp < mhp * 1.06, 'an Exemplar is only modestly stronger');
});

test('Nature to Fire: earned, taught, cast, noticed, refused, and forgiven', () => {
  const w = world({ lvl: 9, gold: 5000 }), { p, c, S } = w;
  const lesson = depthOf(FIRE, 1, 'projectile') ?? depthOf(FIRE, 1);
  // Not from a distance, and not before Fire has any reason to teach.
  w.op('learn', { id: lesson.id });
  assert.match(w.said().slice(-2).join(' '), /Only the trainer of Kiln Oath/);
  w.at('trainer', FIRE); w.op('learn', { id: lesson.id });
  assert.match(w.said().slice(-2).join(' '), /must hold you at 15 standing/);
  assert.equal(p.gold, 5000);
  for (let i = 0; covenant.standing(p, FIRE) < 15; i++) { assert.ok(i < 30); S.deed(p, { kind: 'aid', oath: FIRE }); }
  assert.ok(c.log.some((e) => e.text === 'You helped the people of Kiln Oath, and word of it reached Fault Choir and Impulse Foundry.'));

  // The dialogue path: list, terms, lesson.
  let said = w.talk('trainer', FIRE);
  assert.match(said.text, /You carry Nature/);
  assert.ok(said.options.some((o) => o.id === 'rest'));
  const menu = w.talk('trainer', FIRE, 'cov-p-0');
  assert.ok(menu.options.length > 3); for (const o of menu.options) assert.ok(o.id.length <= 32);
  const k = ABILITIES_BY_OATH[FIRE].indexOf(lesson);
  assert.match(w.talk('trainer', FIRE, `cov-t-${k}`).text, /will take this badly/);
  w.talk('trainer', FIRE, `cov-l-${k}`);
  assert.deepEqual(c.learned, [lesson.id]);
  assert.equal(p.gold, 5000 - learnRequirements(NATURE, lesson.id).gold);
  assert.ok(c.suspicion >= 8 && c.suspicion < 10);

  // Equip through the real message, and cast it.
  const ids = p.hotbar.slice(1).map((a) => a.id);
  w.send({ t: 'loadout', slot: 1, ability: ABILITIES_BY_OATH[FIRE].find((a) => a.id !== lesson.id).id });
  assert.deepEqual(p.hotbar.slice(1).map((a) => a.id), ids, 'an untaught technique is refused');
  w.run(1);
  w.send({ t: 'loadout', slot: 1, ability: lesson.id });
  assert.equal(p.hotbar[1].id, lesson.id); assert.equal(p.hotbar[1].foreign, FIRE); assert.equal(p.hotbar[0].id, 'basic/sorcerer');
  const mob = duelist(w); w.events.length = 0;
  p.invuln = true; p.invulnUntil = Infinity;
  const own0 = c.attune[NATURE];
  const fight = (seconds) => { for (let i = 0; i < seconds; i++) { p.mp = p.mmp; mob.hp = mob.mhp; p.x = mob.x - 6; p.z = mob.z; S.grid.move(p); w.sim.handle('p', validate({ t: 'cast', slot: 1, target: mob.id, aim: { x: mob.x, y: mob.y, z: mob.z } })); w.run(1); } };
  fight(5);
  const hit = w.events.find((m) => m.e?.type === 'hit' && m.e.src === 'p' && m.e.ability === lesson.id)?.e;
  assert.ok(hit?.amount > 0, 'the foreign technique lands'); assert.equal(hit.element, 'fire');
  assert.ok(c.attune[FIRE] > 40); assert.equal(c.attune[NATURE], own0);
  const early = c.suspicion;
  fight(1330); // the lesson recharges in five seconds, so this is about 266 uses
  assert.ok(c.suspicion > early + 5, 'use on home ground is noticed');
  assert.ok(c.suspicion <= 42.5, 'a single shallow technique cannot make an Oathbreaker');
  assert.equal(covenant.rank(p).id, 'questioned');
  assert.ok(w.said().some((t) => /now calls you Questioned/.test(t)));
  assert.ok(c.log.some((e) => e.stat === 'suspicion' && e.delta < 0 && /You were seen using Fire/.test(e.text)));

  // Depth: more techniques and a higher ceiling take the fall further.
  p.lvl = 21; p.combatUntil = 0; mob.hp = 0; S.despawnMob(mob);
  c.attune[FIRE] = 1200; c.standing[FIRE] = 60;
  for (const a of ABILITIES_BY_OATH[FIRE].filter((x) => techniqueDepth(x.id) === 2).slice(0, 4)) { p.gold = 5000; w.at('trainer', FIRE); w.op('learn', { id: a.id }); w.run(1); }
  assert.equal(c.learned.length, 5);
  assert.equal(covenant.rank(p).id, 'suspect');
  let r = w.talk('artisan'); assert.ok(!r.options.some((o) => o.id === 'temper')); assert.match(r.text, /Oathkeeper is satisfied/);
  r = w.talk('quartermaster'); assert.ok(r.options.some((o) => o.id === 'buy-potion' && /\(26g\)/.test(o.label)), 'dearer, still served');
  w.state({ suspicion: 90 });
  r = w.talk('quartermaster'); assert.ok(!r.options.some((o) => o.id === 'buy-potion')); assert.ok(r.options.some((o) => o.id === 'cov-draught'));
  const gold = p.gold; w.talk('quartermaster', NATURE, 'buy-potion'); assert.equal(p.gold, gold, 'a refused sale cannot be forced');
  w.talk('quartermaster', NATURE, 'cov-draught'); assert.equal(p.gold, gold - 40);

  // Never blocked: healing, shrine, wardens' work, the Oathkeeper, travel.
  p.hp = 1; w.talk('trainer', NATURE, 'rest'); assert.ok(p.hp > p.mhp - 1);
  p.hp = 1; const s = S.sanctuaries.find((x) => x.oathId === NATURE); S.place(p, s.shrine.x, s.shrine.z, 'travel'); w.send({ t: 'interact', id: `shrine:${NATURE}` }); assert.ok(p.hp > p.mhp - 1);
  assert.ok(w.talk('warden').options.some((o) => o.id === 'bounty'));
  w.send({ t: 'travel', shrine: FIRE === NATURE ? FIRE : NATURE }); assert.ok(p.alive);

  // The way back: forgetting, coin, work.
  for (const a of [...c.learned]) { p.cds.fill(0); p.combatUntil = 0; const before = c.suspicion; w.op('forget', { id: a }); assert.ok(c.suspicion <= before); w.run(1); }
  assert.deepEqual(c.learned, []); assert.ok(p.hotbar.slice(1).every((a) => !a.foreign)); assert.equal(new Set(p.hotbar.map((a) => a.id)).size, 6);
  for (let i = 0; c.suspicion >= 30; i++) { assert.ok(i < 8); p.gold = 5000; w.at('oathkeeper'); w.op('atone', { oath: NATURE }); w.run(1); }
  assert.equal(covenant.rank(p).low, undefined);
  assert.ok(w.talk('artisan').options.some((o) => o.id === 'temper'));
});

test('suspicion scales with opposition; kin is barely remarked on and an accord ends it for all but the opposed', () => {
  const taken = {};
  for (const [name, realm] of [['kin', WATER], ['neutral', FROST], ['opposed', FIRE]]) for (const pact of [false, true]) {
    const w = world({ lvl: 30, gold: 1e6 }), { c, p } = w;
    c.standing[realm] = 80; c.attune[realm] = 3000; if (pact) c.accords.push(realm);
    const a = depthOf(realm, 2, 'zone'); w.at('trainer', realm); w.op('learn', { id: a.id });
    assert.deepEqual(c.learned, [a.id], w.said().at(-1));
    const ab = equippedAbilityForSlot(NATURE, p.cls, 1, a.id, c.learned);
    duelist(w); p.combatUntil = Infinity;
    for (let i = 0; i < 400; i++) { w.S.t += 8000; covenant.cast(w.S, p, ab, 1, { x: p.x, z: p.z }); }
    taken[name + (pact ? '+' : '')] = c.suspicion;
  }
  assert.ok(taken.kin > 0 && taken.kin <= 10); assert.ok(taken.neutral > taken.kin && taken.neutral <= 40);
  assert.ok(taken.opposed >= 55, `deep opposed use ${taken.opposed}`);
  assert.equal(taken['kin+'], 0); assert.equal(taken['neutral+'], 0);
  assert.ok(taken['opposed+'] > 0 && taken['opposed+'] < taken.opposed * 0.5);
});

test('an accord is granted in person, on terms, and lapses when the other realm turns away', () => {
  const w = world({ lvl: 20, gold: 5000 }), { p, c } = w;
  w.op('accord', { oath: WATER }); assert.match(w.said().slice(-2).join(' '), /Only the Oathkeeper of Graft Sanctuary/);
  w.at('oathkeeper');
  w.op('accord', { oath: WATER }); assert.match(w.said().slice(-2).join(' '), /45 loyalty/);
  w.state({ loyalty: 50 }); w.op('accord', { oath: WATER }); assert.match(w.said().slice(-2).join(' '), /50 standing/);
  c.standing[WATER] = 60; w.op('accord', { oath: WATER });
  assert.ok(covenant.hasAccord(p, WATER) && covenant.sanctioned(p, WATER)); assert.equal(p.gold, 4750);
  c.standing[FIRE] = 75; w.op('accord', { oath: FIRE }); assert.match(w.said().slice(-2).join(' '), /65 loyalty/);
  w.state({ loyalty: 80 }); w.op('accord', { oath: FIRE });
  assert.ok(covenant.hasAccord(p, FIRE)); assert.equal(c.loyalty, 65); assert.equal(p.gold, 3250);
  c.standing[POISON] = 90; w.op('accord', { oath: POISON }); assert.match(w.said().slice(-2).join(' '), /will not swallow two/);
  w.op('accord', { oath: NATURE }); assert.match(w.said().slice(-2).join(' '), /other than your own/);
  covenant.adjust(w.S, p, WATER, -60, 'You broke the weir'); assert.ok(!covenant.hasAccord(p, WATER));
  assert.match(c.log[0].text, /The accord over Water lapsed/);
});

test('foreign slots grow with your own mastery, and a foreign ultimate needs mastery and leave', () => {
  const w = world({ lvl: 9 }), { p, c, S } = w;
  const a = ABILITIES_BY_OATH[FIRE].filter((x) => techniqueDepth(x.id) < 4).slice(0, 4).map((x) => x.id), own = hotbarFor(NATURE, p.cls).slice(1).map((x) => x.id);
  c.learned.push(...a); c.attune[FIRE] = 500;
  const equip = (ids) => { w.run(0.5); w.send({ t: 'loadout', ids }); return p.hotbar.filter((x) => x.foreign).length; };
  assert.equal(equip([a[0], a[1], ...own.slice(2)]), 0); assert.match(w.said().slice(-2).join(' '), /carry 1 foreign technique for now/);
  assert.equal(equip([a[0], ...own.slice(1)]), 1);
  p.lvl = 12; c.attune[NATURE] = 700; assert.equal(equip([a[0], a[1], ...own.slice(2)]), 2);
  p.lvl = 20; c.attune[NATURE] = 2000; assert.equal(equip([a[0], a[1], a[2], ...own.slice(3)]), 3);
  assert.equal(equip([a[0], a[1], a[2], a[3], own[4]]), 3); assert.match(w.said().slice(-2).join(' '), /carry 3/);
  const held = p.hotbar.map((x) => x.id);
  equip([...own.slice(0, 4), a[0]]); assert.deepEqual(p.hotbar.map((x) => x.id), held); assert.match(w.said().slice(-2).join(' '), /mastered its element/);
  c.attune[FIRE] = 2400; equip([...own.slice(0, 4), a[0]]); assert.deepEqual(p.hotbar.map((x) => x.id), held, 'mastery without leave is not enough');
  c.accords.push(FIRE); equip([...own.slice(0, 4), a[0]]); assert.equal(p.hotbar[5].id, a[0]); assert.equal(p.hotbar[5].castTime, 0.9);
  w.run(0.5); w.sim.handle('p', { t: 'loadout', ids: [null, {}, 'x', 4, []] }); assert.equal(p.hotbar[5].id, a[0]);
  assert.throws(() => hotbarFor(NATURE, 'ninja', [a[0], ...own.slice(1)]), RangeError);
  assert.equal(hotbarFor(NATURE, 'ninja', [a[0], ...own.slice(1)], [a[0]])[1].foreign, FIRE);
  assert.ok(S.youState(p).loadout.includes(a[0]));
});

test('saves round trip, and old or malformed ones load without harm', () => {
  const w = world({ lvl: 21, gold: 5000 }), { p, c, S } = w;
  const a = depthOf(FIRE, 1).id, own = p.hotbar.slice(1).map((x) => x.id);
  Object.assign(c, { loyalty: 51.25, suspicion: 12.5 }); c.learned.push(a); c.attune[FIRE] = 444; c.accords.push(WATER); c.standing[WATER] = 66; c.seen.tier = 4;
  S.deed(p, { kind: 'aid', oath: FROST }); w.send({ t: 'loadout', ids: [a, ...own.slice(1)] });
  const saved = JSON.parse(JSON.stringify(w.sim.serialize('p')));
  const again = world({ saved });
  assert.equal(again.p.hotbar[1].id, a);
  const strip = (v) => ({ ...v }); assert.deepEqual(strip(covenant.view(again.p)), strip(covenant.view(p)));
  again.run(2); assert.equal(again.c.loyalty, 51.25, 'loading earns nothing');
  assert.ok(again.c.heat[`aid:${FROST}`].n > 0, 'reconnecting does not refresh diminishing returns');

  // Before clan ranks: loadout, stats and gold are untouched.
  const { covenant: _, ...old } = saved; old.loadout = own; old.chainStep = 4;
  const veteran = world({ saved: old });
  assert.deepEqual(veteran.p.hotbar, restoreLoadout(NATURE, p.cls, own)); assert.equal(veteran.p.gold, old.gold); assert.equal(veteran.c.loyalty, 21);
  veteran.run(2); assert.equal(veteran.c.loyalty, 21); assert.equal(veteran.c.log.length, 0);

  // A technique that is no longer yours gives way; the rest of the bar stays.
  const tampered = structuredClone(saved); tampered.loadout = [a, own[1], own[2], own[3], own[4]]; tampered.covenant.learned = [];
  assert.ok(world({ saved: tampered }).p.hotbar.every((x) => !x.foreign));
  const greedy = structuredClone(saved), three = ABILITIES_BY_OATH[FIRE].slice(0, 5).map((x) => x.id); greedy.loadout = three; greedy.covenant.learned = three; greedy.covenant.attune[NATURE] = 0; greedy.lvl = 2;
  const g = world({ saved: greedy }).p.hotbar; assert.equal(g.filter((x) => x.foreign).length, 1); assert.equal(new Set(g.map((x) => x.id)).size, 6);

  for (const bad of [null, 0, 'x', [], [1], { loyalty: 'a', suspicion: NaN, standing: [], attune: { [FIRE]: -5, __proto__: 3, junk: 4 }, learned: [1, null, 'nope', own[0]], accords: [NATURE, 'toString', {}, WATER, WATER], log: [null, { text: 5 }, { text: 'x', oath: 'toString' }], heat: { 'aid:oath-01': 'x', junk: 9 }, seen: { chain: 'x' }, weight: 7 }, { loyalty: 1e9, suspicion: -4, standing: { [FIRE]: 1e9 }, learned: 'abc', log: 'abc' }]) {
    const m = world({ saved: { ...saved, covenant: bad } }), v = covenant.view(m.p);
    assert.ok(v.loyalty >= 0 && v.loyalty <= 100 && v.suspicion >= 0 && v.suspicion <= 100);
    for (const o of OATHS) assert.ok(Number.isInteger(v.standing[o.id]) && Math.abs(v.standing[o.id]) <= 100);
    assert.deepEqual(v.learned, []); assert.ok(!v.accords.includes(NATURE) && v.accords.length <= 1);
    m.run(2); JSON.parse(JSON.stringify(m.sim.serialize('p')));
  }
});

test('every deed kind is heard once, explained in one sentence, and worth less when repeated', () => {
  for (const realm of [NATURE, FIRE]) for (const kind of ['aid', 'defend', 'restore', 'harm', 'overhunt', 'trespass', 'build', 'story']) {
    const w = world(), { p, c, S } = w, before = covenant.standing(p, realm);
    w.state({ loyalty: 40 }); const l = c.loyalty, s = c.standing[realm];
    S.deed(p, { kind, oath: realm, detail: { delta: 10 } });
    const moved = realm === NATURE ? c.loyalty - l : c.standing[realm] - s;
    assert.equal(Math.sign(moved), ['harm', 'overhunt', 'trespass'].includes(kind) ? -1 : 1, `${kind} ${realm} ${before}`);
    assert.equal(c.log.length, 1); assert.match(c.log[0].text, /^[A-Z][^.]+\.$/); assert.equal(c.log[0].oath, realm); assert.equal(Math.sign(c.log[0].delta), Math.sign(moved));
    if (moved > 0 && kind !== 'story') { let last = moved; for (let i = 0; i < 5; i++) { const x = realm === NATURE ? c.loyalty : c.standing[realm]; S.deed(p, { kind, oath: realm }); const d = (realm === NATURE ? c.loyalty : c.standing[realm]) - x; assert.ok(d > 0 && d < last); last = d; } }
  }
  const w = world(); // junk from another system is ignored, never thrown
  for (const d of [{ kind: 'nope' }, { kind: 'constructor' }, { kind: 'aid', oath: 'oath-99' }, { kind: 'aid', weight: NaN }, { kind: 'story', detail: { delta: 'x' } }, { kind: 'story' }]) w.S.deed(w.p, d);
  covenant.adjust(w.S, w.p, 'toString', 5); covenant.adjust(w.S, w.p, FIRE, NaN);
  assert.ok(w.c.log.length <= LOG);
  for (let i = 0; i < 40; i++) covenant.adjust(w.S, w.p, OATHS[i % 15].id, 2, `Matter ${i}`);
  assert.equal(w.c.log.length, LOG); assert.match(w.c.log[0].text, /^Matter 39/);
});

test('kin of a realm share its opinion and the opposed cool slightly', () => {
  const w = world({ oath: 'oath-10' }), { c } = w, kin = related(FIRE, 'kin'), opposed = related(FIRE, 'opposed'), was = { ...c.standing };
  covenant.adjust(w.S, w.p, FIRE, 20, 'You held the ash road');
  for (const o of kin) assert.ok(c.standing[o] > was[o] && c.standing[o] - was[o] < 5);
  for (const o of opposed) assert.ok(c.standing[o] < was[o] && was[o] - c.standing[o] < 3);
  const now = { ...c.standing }; covenant.adjust(w.S, w.p, FIRE, -20, 'You left it');
  for (const o of opposed) assert.equal(c.standing[o], now[o], 'nobody is thanked for harm');
});

test('area techniques in a quiet plaza are warned about, then remembered; a fight there never is', () => {
  const w = world({ lvl: 10 }), { p, c, S } = w, zone = equippedAbilityForSlot(NATURE, p.cls, 1, ABILITIES_BY_OATH[NATURE].find((a) => a.shape === 'zone').id);
  p.hotbar[1] = zone; w.at('oathkeeper', FIRE);
  const go = () => { p.cds.fill(0); p.mp = p.mmp; w.send({ t: 'cast', slot: 1, aim: { x: p.x + 5, z: p.z } }); w.run(1); };
  const s0 = c.standing[FIRE];
  go(); assert.equal(c.standing[FIRE], s0); assert.ok(w.said().some((t) => /Not among the houses/.test(t)));
  go(); assert.equal(c.standing[FIRE], s0, 'cooldown');
  w.run(21); go(); assert.ok(c.standing[FIRE] < s0 - 5); assert.ok(c.log.some((e) => /You loosed .* inside Kiln Oath/.test(e.text)));
  const s1 = c.standing[FIRE]; w.run(21);
  const mob = createMob(S, S.mobs[0].def.id, p.x + 30, p.z, 10, {}); mob.hp = mob.mhp = 1e7; p.invuln = true; p.invulnUntil = Infinity;
  covenant.cast(S, p, zone, 1, { x: p.x + 5, z: p.z }); assert.equal(c.standing[FIRE], s1, 'an enemy in the plaza excuses it');
  S.despawnMob(mob); S.place(p, OATHS[0].center[0] + 200, OATHS[0].center[1], 'travel');
  covenant.cast(S, p, zone, 1, { x: p.x + 5, z: p.z }); assert.equal(c.standing[FIRE], s1, 'outside the walls is open country');
});

test('kills near a sanctuary defend it; distant, trivial and farmed ones do not pay', () => {
  const w = world({ lvl: 10 }), { S, p, c } = w;
  const slay = (dist, lvl) => { const l = c.standing[FIRE], o = OATHS[0].center; S.place(p, o[0] + dist, o[1], 'travel'); const m = createMob(S, S.mobs.find((x) => x.oath === FIRE).def.id, p.x + 2, p.z, lvl, { fields: { respawnMs: 0 } }); m.credit.set('p', 1); S.kill(m, p); return c.standing[FIRE] - l; };
  const first = slay(220, 8); assert.ok(first > 0.3); assert.equal(slay(400, 8), 0); assert.equal(slay(220, 1), 0);
  let sum = 0; for (let i = 0; i < 300; i++) sum += slay(220, 8);
  assert.ok(sum < 15, `300 kills on the spot gave ${sum}`);
});

test('settled bounties and story steps count as work for the clan', () => {
  const w = world({ lvl: 10 }), { S, p, c } = w;
  w.talk('warden', FIRE, 'bounty'); w.run(1.1); const q = p.quests.get(`bounty-${FIRE}`); assert.ok(q);
  const s0 = c.standing[FIRE]; q.progress = q.goal - 1;
  const m = createMob(S, q.targets[0], p.x + 2, p.z, 10, { fields: { respawnMs: 0 } }); m.credit.set('p', 1); S.kill(m, p); w.run(1.1);
  assert.ok(c.standing[FIRE] >= s0 + 5); assert.ok(c.log.some((e) => /settled a bounty for Kiln Oath/.test(e.text)));
  const l0 = c.loyalty; w.talk('oathkeeper'); w.run(1.1); assert.equal(p.chainStep, 2); assert.ok(c.loyalty > l0 + 1);
});

test('requests are never silent, never throw, and cannot flood', () => {
  const w = world({ gold: 10 });
  for (const m of [{ op: 'learn' }, { op: 'learn', id: 'nope' }, { op: 'learn', id: ABILITIES_BY_OATH[NATURE][0].id }, { op: 'forget', id: 'nope' }, { op: 'accord' }, { op: 'accord', oath: 'constructor' }, { op: 'atone' }, { op: 'atone', oath: 'x' }, { op: 'toString' }]) {
    const n = w.said().length; w.run(1); w.op(m.op, m); assert.equal(w.said().length, n + 1, JSON.stringify(m));
  }
  w.run(5); const n = w.said().length;
  for (let i = 0; i < 500; i++) w.sim.handle('p', { t: 'covenant', op: 'atone', oath: {} }); w.run(0.1);
  assert.ok(w.said().length - n <= 7);
  assert.equal(validate({ t: 'covenant', op: 'learn', id: 'x'.repeat(65) }), null);
  for (const o of OATHS) for (const a of ABILITIES_BY_OATH[o.id]) assert.ok(a.id.length <= 64);
});

test('an outsider in disgrace can buy forgiveness, and the shrine stays open meanwhile', () => {
  const w = world({ lvl: 5, gold: 5000 }), { p, c } = w;
  c.standing[FIRE] = -80;
  assert.ok(!w.talk('quartermaster', FIRE).options.some((o) => o.id === 'buy-potion'));
  p.hp = 1; w.talk('trainer', FIRE, 'rest'); assert.ok(p.hp > p.mhp - 1);
  let paid = []; for (let i = 0; covenant.standing(p, FIRE) < -4; i++) { assert.ok(i < 10); const g = p.gold = 5000; w.talk('oathkeeper', FIRE, 'cov-atone'); paid.push(g - p.gold); }
  assert.ok(paid.every((g) => g > 0)); assert.ok(covenant.standing(p, FIRE) <= 0, 'coin buys peace, not friendship');
  assert.ok(w.talk('quartermaster', FIRE).options.some((o) => o.id === 'buy-potion'));
});

test('an Oathbreaker can still walk the main story', () => {
  const w = world({ campaign: true, oath: FIRE }), { p, S } = w;
  w.state({ loyalty: 0, suspicion: 100 });
  const step = p.campaignStep, q = [...p.quests.values()].find((x) => x.campaignIndex);
  assert.equal(q.kind, 'talk'); w.talk(q.role, q.oath);
  assert.equal(p.campaignStep, step + 1); assert.ok(w.c.loyalty > 0, 'and the story itself is a way back');
  assert.ok(S.youState(p).quests.length);
});

test('bots carry no covenant state and the per-tick cost is negligible', () => {
  const w = world({ bots: 60 }); w.run(30);
  const bots = [...w.S.players.values()].filter((b) => b.bot); assert.ok(bots.length > 10);
  assert.ok(bots.every((b) => b.covenant === undefined && b.hotbar.every((a) => !a.foreign)));
  const n = 20000, t0 = performance.now(); for (let i = 0; i < n; i++) { w.S.tickN++; covenant.tick(w.S); }
  const us = (performance.now() - t0) / n * 1000; assert.ok(us < 200, `${us.toFixed(1)} us per tick`);
});

test('online: a lesson over the socket is taught, equipped, saved, and there after the server restarts', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-cov-')), lesson = depthOf(FIRE, 1).id;
  const boot = () => startServer({ port: 0, host: '127.0.0.1', bots: 0, dataDir: path.join(tmp, 'data'), staticDir: tmp, quiet: true, graceMs: 100, simOpts: { campsPerRegion: 1, firstEventMs: 1e9 } });
  const dial = (srv, token) => new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`), msgs = [];
    ws.once('error', reject); ws.once('open', () => ws.send(JSON.stringify({ t: 'hello', name: 'Root', oath: NATURE, cls: 'ninja', token })));
    const wait = async (f) => { for (let i = 0; i < 250; i++) { const m = msgs.find(f); if (m) return m; await new Promise((r) => setTimeout(r, 20)); } assert.fail(`no answer to ${f}`); };
    ws.on('message', (d) => { const m = JSON.parse(d); for (const x of Array.isArray(m) ? m : [m]) { msgs.push(x); if (x.t === 'welcome') resolve({ ws, wait, welcome: x, send: (y) => ws.send(JSON.stringify(y)) }); } });
  });
  let srv = await boot();
  try {
    const a = await dial(srv);
    assert.equal(a.welcome.you.covenant.rank.id, 'initiate');
    const S = srv.sim._S, p = [...S.players.values()].find((x) => !x.bot), n = S.ents.get(`n-${FIRE}-trainer`);
    p.lvl = 9; p.gold = 500; p.covenant.standing[FIRE] = 20; S.place(p, n.x + 1, n.z, 'travel');
    a.send({ t: 'covenant', op: 'learn', id: lesson });
    await a.wait((m) => m.t === 'you' && m.you.covenant?.learned.includes(lesson));
    a.send({ t: 'loadout', slot: 1, ability: lesson });
    await a.wait((m) => m.t === 'you' && m.you.loadout?.[0] === lesson);
    a.ws.close(); await srv.close(); srv = await boot();
    const b = await dial(srv, a.welcome.token);
    assert.equal(b.welcome.you.hotbar[1].id, lesson); assert.equal(b.welcome.you.hotbar[1].foreign, FIRE); assert.deepEqual(b.welcome.you.covenant.learned, [lesson]);
    b.ws.close();
  } finally { await srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('the worst rank and standing recover on a finite purse across a restart', () => {
  const initial = { oath: NATURE, cls: 'sorcerer', lvl: 30, gold: 50000,
    covenant: { loyalty: 0, suspicion: 100, standing: { [FIRE]: -100 }, seen: { tier: 4 } } };
  let w = world({ saved: initial, campaign: 'shared' });
  assert.equal(covenant.rank(w.p).id, 'oathbreaker');
  for (const oath of [NATURE, FIRE]) {
    w.at('oathkeeper', oath);
    for (let i = 0; i < 8 && (oath === NATURE ? covenant.rank(w.p).low : covenant.standing(w.p, FIRE) < -4); i++) {
      const before = w.p.gold;
      w.op('atone', { oath });
      assert.ok(w.p.gold < before);
      if (i === 2) {
        const saved = JSON.parse(JSON.stringify(w.sim.removePlayer('p')));
        w = world({ saved, campaign: 'shared' });
        assert.equal(w.p.gold, saved.gold);
      }
    }
    assert.equal(covenant.service(w.S, w.p, w.S.ents.get('n-' + oath + '-quartermaster')), null);
  }
  assert.ok(!covenant.rank(w.p).low && w.p.gold > 0);
  assert.equal(covenant.standing(w.p, FIRE), 0);
  assert.ok(w.p.saga.offers.includes('m2-1'));
});
