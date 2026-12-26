// Where one system hands something to another: feats and grades pay Weave Shards, shards become a finer weapon,
// Veteran pays for its risk, meteors leave metal, tears open on other realms, and the story's second act meets the
// hero at the level the rest of the world has made them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, DIFFICULTY, GRADE_SHARDS, LIFE_MARKS } from '../../shared/sim/records.js';
import { BIND_SHARDS, bindOffer } from '../../shared/sim/armory.js';
import { STAR_IRON } from '../../shared/sim/events.js';
import { RIFT, openRift } from '../../shared/sim/rifts.js';
import { MOUNT } from '../../shared/sim/motion.js';
import { buffText, hitText } from '../../shared/ability-text.js';
import { ELEMENT_STATUS, SELF_BUFF } from '../../shared/sim/data.js';
import { createMob } from '../../shared/sim/mobs.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20;
function world(opts = {}, saved, hello = {}) {
  const sim = createSim({ seed: 11, bots: 0, firstEventMs: 1e9, allowSpawnParam: true, ...opts });
  const S = sim._S, events = [];
  sim.addPlayer('hero', { name: 'Hero', oath: 'oath-09', cls: 'ninja', ...hello }, saved);
  const p = S.players.get('hero');
  const run = (n) => { for (let i = 0; i < n; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev' && (o.to === 'hero' || o.to === '*')) events.push(o.msg.e); };
  const send = (m) => { const clean = validate(m); assert.ok(clean, `the server would refuse ${JSON.stringify(m)}`); sim.handle('hero', clean); };
  const put = (x, z) => { p.x = x; p.z = z; p.y = S.groundY(x, z); S.grid.move(p); S.pgrid.move(p); p.corrGrace = S.t + 1e6; };
  return { sim, S, p, events, run, send, put };
}
const wild = (S) => { const c = S.sanctuaries.find((s) => s.oathId === 'oath-09').center; return [c[0] + 330, c[1] + 40]; };

test('riding and gliding earn their feats from what the hero does, not from a field nobody sets', () => {
  const w = world();
  w.put(...wild(w.S)); w.run(2);
  w.send({ t: 'mount', on: true }); w.run(12);
  assert.equal(w.p.mount, MOUNT.id);
  assert.ok(w.p.records.ach['first-ride'], 'In the Saddle');
  w.send({ t: 'mount', on: false }); w.p.mo.mode = 'glide'; w.run(12);
  assert.ok(w.p.records.ach['first-glide'], 'Reedwing');
});

test('every feat pays its shards once, says so, and a reload pays nothing again', () => {
  assert.ok(ACHIEVEMENTS.every((a) => Number.isInteger(a.shards) && a.shards > 0));
  const w = world(); w.put(...wild(w.S)); w.run(2);
  const had = w.p.mastery.shards;
  w.send({ t: 'mount', on: true }); w.run(12);
  const told = w.events.find((e) => e.type === 'record' && e.key === 'first-ride');
  assert.equal(told.shards, ACHIEVEMENT_BY_ID['first-ride'].shards);
  assert.equal(w.p.mastery.shards, had + told.shards);
  const again = world({}, JSON.parse(JSON.stringify(w.sim.serialize('hero'))));
  again.put(...wild(again.S)); again.run(2); again.send({ t: 'mount', on: true }); again.run(12);
  assert.ok(again.p.records.ach['first-ride']);
  assert.equal(again.p.mastery.shards, w.p.mastery.shards);
});

test('a streak pays at each length the first time it is reached', () => {
  const w = world(); w.put(...wild(w.S)); w.run(2);
  const c = w.S.camps.find((x) => x.oath === 'oath-09');
  const fell = (n) => { for (let i = 0; i < n; i++) { const m = c.mobs[0]; if (!m.alive) w.S.respawnMob(m); w.put(m.x + 1, m.z); w.S.kill(m, w.p); w.S.corpses.length = 0; } w.run(1); };
  fell(10);
  assert.equal(w.events.filter((e) => e.kind === 'streak').at(-1).shards, LIFE_MARKS[10]);
  const had = w.p.mastery.shards;
  w.p.records.streaks.life.cur = 0; fell(10);
  assert.equal(w.p.mastery.shards, had, 'ten in a row again is not a new best');
});

/** Opens a rift on the hero and fells everything in it; the warden stands for `standMs` after the first blow. */
function closeRift(w, { standMs = 3000 } = {}) {
  const r = openRift(w.S, { x: w.p.x, z: w.p.z }, w.p);
  for (let i = 0; i < 2000 && w.S.rifts.list.includes(r); i++) {
    w.p.hp = w.p.mhp;
    for (const m of [...r.mobs]) {
      if (!m.alive || m.riftDead) continue;
      if (m.script) { if (!m.firstAt) { m.firstAt = w.S.t; dealDamage(w.S, w.p, m, 5, null, 'test', { fixed: true }); } if (w.S.t - m.firstAt < standMs) continue; }
      w.S.kill(m, w.p);
    }
    w.run(1);
  }
  return r;
}

test('a Rift Warden is timed from the first blow and kept apart from the bosses of the lairs', () => {
  const w = world(); w.put(...wild(w.S)); w.run(2);
  closeRift(w);
  const [key, e] = Object.entries(w.p.records.bosses)[0];
  assert.match(key, /^warden:/);
  assert.ok(e.ms >= 2900 && e.ms <= 3600, `three seconds, not ${e.ms} ms`);
  for (const feat of ['first-boss', 'clean-boss', 'five-bosses']) assert.ok(!w.p.records.ach[feat], `${feat} is for lairs`);
  const saved = JSON.parse(JSON.stringify(w.sim.serialize('hero')));
  saved.records.bosses['ember-hound'] = { name: 'Rift Warden Ember Hound, Rift Warden', ms: 1, n: 4, noHit: true };
  const back = world({}, saved);
  assert.deepEqual(Object.keys(back.p.records.bosses), [key], 'the unbeatable one-millisecond entries of older saves are dropped');
});

test('a better style grade pays the difference in shards, and the same grade again pays none', () => {
  const w = world(); w.put(...wild(w.S)); w.run(2);
  const lair = w.S.lairs.find((l) => l.oath === 'oath-09'), boss = lair.mob ?? w.S.mobs.find((m) => m.lair && m.oath === 'oath-09');
  const fell = (rank) => {
    if (!boss.alive) w.S.respawnMob(boss);
    w.S.records.felled.clear(); w.put(boss.x + 2, boss.z);
    dealDamage(w.S, w.p, boss, 5, null, 'test', { fixed: true });
    const at = [0, 0, 0, 0, 0]; at['DCBAS'.indexOf(rank)] = 10;
    w.p.prowess.fights.set(boss.id, { at }); w.p.recordsLive.hurtAt = w.S.t;
    w.run(2); w.p.prowess.fights.set(boss.id, { at }); w.p.recordsLive.hurtAt = w.S.t; w.p.records.ach['first-boss'] = 1;
    w.events.length = 0; w.S.kill(boss, w.p); w.run(1);
    return w.events.find((e) => e.type === 'record' && e.kind === 'boss');
  };
  const b = fell('B'); assert.equal(b.rank, 'B'); assert.equal(b.shards, GRADE_SHARDS.B);
  assert.equal(fell('B').shards, undefined);
  const s = fell('S'); assert.equal(s.rank, 'S'); assert.equal(s.shards, GRADE_SHARDS.S - GRADE_SHARDS.B);
});

test('Veteran pays half again in rift shards; Story never pays less than Standard', () => {
  const paid = (diff) => { const w = world(); w.p.records.diff = diff; w.p.riftClears = 1; w.put(...wild(w.S)); w.run(2); closeRift(w); return w.events.find((e) => e.type === 'riftClear').shards; };
  const base = paid('standard');
  assert.equal(paid('veteran'), Math.round(base * DIFFICULTY.veteran.reward));
  assert.equal(paid('story'), base);
});

test('an artisan binds shards into the drawn weapon: a finer rarity, stronger, and visibly so', () => {
  const w = world(); const { S, p } = w;
  const artisan = S.npcs.find((n) => n.oath === 'oath-09' && n.role === 'artisan');
  w.put(artisan.x + 1, artisan.z); w.run(2);
  const blade = p.equipment.weapon, offer = bindOffer(blade), power = p.stats.power;
  assert.ok(offer, 'the first weapon can be improved');
  p.mastery.shards = offer.shards - 1;
  w.send({ t: 'dialog', npc: artisan.id, option: 'bind' });
  assert.equal(blade.rarity === offer.rarity, false, 'one shard short buys nothing');
  p.mastery.shards = offer.shards;
  w.events.length = 0; w.send({ t: 'interact', id: artisan.id }); w.run(1);
  assert.ok(w.events.find((e) => e.type === 'npc').options.some((o) => o.id === 'bind' && o.label.includes(String(offer.shards))));
  w.send({ t: 'dialog', npc: artisan.id, option: 'bind' }); w.run(1);
  assert.equal(blade.rarity, offer.rarity); assert.equal(p.mastery.shards, 0); assert.ok(p.stats.power > power);
  assert.ok(p.gear.r > 0, 'others see the finer blade');
  const back = world({}, JSON.parse(JSON.stringify(w.sim.serialize('hero')))).p;
  assert.deepEqual(back.equipment.weapon, blade, 'and it is still that blade tomorrow');
  assert.equal(back.stats.power, p.stats.power);
  p.mastery.shards = 1000;
  for (let i = 0; i < 6; i++) w.send({ t: 'dialog', npc: artisan.id, option: 'bind' });
  assert.equal(blade.rarity, 'legendary'); assert.equal(bindOffer(blade), null);
  assert.ok(p.mastery.shards >= 1000 - Object.values(BIND_SHARDS).reduce((a, b) => a + b, 0), 'the top of the ladder takes nothing more');
});

test('a meteor shower leaves star-iron for whoever stands beside the crater, and only so much', () => {
  const w = world(); const { S, p } = w;
  w.put(...wild(S)); w.run(2);
  const ev = w.sim.startEvent('meteors', 'oath-09'); ev.nextDrop = Infinity;
  const iron = () => (p.wilds.materials.ore ?? 0) + (p.wilds.materials.ingot ?? 0);
  ev.falls.push({ x: p.x + STAR_IRON.reach + 5, z: p.z, at: S.t }); w.run(1);
  assert.equal(iron(), 0, 'not from across the field');
  for (let i = 0; i < STAR_IRON.most + 4; i++) ev.falls.push({ x: p.x + 9, z: p.z, at: S.t });
  w.run(1);
  assert.equal(iron(), STAR_IRON.most); assert.ok(p.wilds.materials.ingot >= 2);
});

test('after the first tears, some open on a neighbouring realm; the deed still counts where it was done', () => {
  const w = world(); const { S, p } = w;
  p.lvl = 9; p.riftClears = 1; w.put(...wild(S));
  for (let i = 0; i < 20; i++) { const r = openRift(S, { x: p.x, z: p.z }, p); assert.equal(r.from, undefined, 'the first ones are the realm\'s own'); S.rifts.list.length = 0; }
  p.riftClears = 6;
  let strayed = 0;
  for (let i = 0; i < 60; i++) { const r = openRift(S, { x: p.x, z: p.z }, p); if (r.from) { strayed++; assert.notEqual(r.from, r.oath); } assert.equal(r.oath, 'oath-09'); S.rifts.list.length = 0; }
  assert.ok(strayed > 60 * RIFT.stray * .6 && strayed < 60 * RIFT.stray * 1.4, `${strayed} of 60`);
  for (let i = 0, r; i < 40; i++) { r = openRift(S, { x: p.x, z: p.z }, p); if (!r.from) { S.rifts.list.length = 0; continue; } w.run(25); assert.ok(r.mobs.length && r.mobs.every((m) => m.oath === r.from)); break; }
});

test('the second act stands at the hero\'s own level, however long they went exploring first', () => {
  const levels = (lvl) => [2, 4, 6, 7].map((step) => {
    const base = world({ campaign: true }); const s = JSON.parse(JSON.stringify(base.sim.serialize('hero')));
    const w = world({ campaign: true }, { ...s, lvl, campaignStep: 8, chainStep: step, quests: [] });
    const site = w.S.storyEncounters.find((e) => e.storyEncounter === `return-${step}`);
    assert.ok(site?.mobs.length, `step ${step} is staged`);
    return site.mobs[0].lvl;
  });
  assert.ok(levels(1).every((l) => l >= 3 && l <= 4), 'a floor for a very young hero');
  // The pair on the road (step 6) stands three under: a hero who only ever swings must be able to walk away from it.
  assert.ok(levels(9).every((l) => l >= 6 && l <= 9));
  assert.ok(levels(20).every((l) => l >= 17 && l <= 20));
});

test('nothing any citizen offers is refused by the server on the way back', () => {
  const w = world({ campaign: true }); const { S, p } = w;
  p.gold = 5000; p.mastery.shards = 500; p.lvl = 12;
  let asked = 0;
  for (const n of S.npcs.filter((x) => ['oath-09', 'oath-01'].includes(x.oath))) {
    w.put(n.x + 1, n.z); w.events.length = 0;
    w.send({ t: 'interact', id: n.id }); w.run(1);
    const first = w.events.filter((e) => e.type === 'npc').at(-1);
    for (const o of first?.options ?? []) {
      asked++; if (o.id === 'bye' || o.id.startsWith('buy:') || o.id.startsWith('sell')) { assert.ok(validate({ t: 'dialog', npc: n.id, option: o.id }), o.id); continue; }
      w.events.length = 0; w.send({ t: 'dialog', npc: n.id, option: o.id }); w.run(1);
      for (const next of w.events.filter((e) => e.type === 'npc').at(-1)?.options ?? []) assert.ok(validate({ t: 'dialog', npc: n.id, option: next.id }), `${n.role}: ${next.id}`);
    }
  }
  assert.ok(asked > 40, `${asked} choices`);
});

test('the road to the second witness is walkable: what stands far above a new hero lets them pass, until struck', () => {
  const w = world({ campaign: true, rifts: false }); const { S, p } = w;
  const camp = S.camps.find((c) => c.level >= 15 && c.mobs.length), m = camp.mobs[0];
  const settle = () => { w.put(m.x + 4, m.z); for (let i = 0; i < 60; i++) { p.hp = p.mhp; w.run(1); } };
  assert.ok(p.campaignStep < 6 && m.lvl > p.lvl + 6);
  settle();
  assert.ok(camp.mobs.every((x) => x.state === 'idle'), 'nobody looks up');
  dealDamage(S, p, m, 3, null, 'test', { fixed: true }); w.run(2);
  assert.equal(m.state, 'chase', 'but a blow is answered');
  const v = world({ campaign: true, rifts: false }); v.p.lvl = m.lvl - 4;
  const n = v.S.camps.find((c) => c.level >= 15 && c.mobs.length).mobs[0];
  v.put(n.x + 4, n.z); for (let i = 0; i < 60; i++) { v.p.hp = v.p.mhp; v.run(1); }
  assert.equal(n.state, 'chase', 'and nearer their own level the wild is as wild as ever');
});

test('a passing pack does not join a story fight, and is as wild as ever once it ends', () => {
  const w = world({ campaign: true, rifts: false }); const { S, p } = w;
  const foe = S.storyEncounters.find((s) => s.oath === p.oath && s.storyEncounter === 'ambush').mobs[0];
  w.put(foe.x + 2, foe.z);
  const hold = (n) => { for (let i = 0; i < n; i++) { p.hp = p.mhp; w.run(1); } };
  hold(60); assert.equal(foe.state, 'chase');
  const wolf = createMob(S, foe.mdl ?? foe.model, p.x + 5, p.z, p.lvl);
  hold(100); assert.equal(foe.state, 'chase'); assert.equal(wolf.state, 'idle', 'it lets them finish');
  for (const m of foe.camp.mobs) if (m.alive) dealDamage(S, p, m, 1e6, null, 'test', { fixed: true });
  hold(80); w.put(wolf.x + 3, wolf.z); hold(60);
  assert.equal(wolf.state, 'chase');
});

test('a rift neither opens on a story fight nor starts under someone backing away from one', () => {
  const w = world(); const { S, p } = w; w.put(...wild(S)); w.run(2);
  const r = openRift(S, { x: p.x, z: p.z }, p);
  p.storyFightUntil = S.t + 1000; w.run(10); assert.equal(r.state, 'open');
  w.run(20); assert.equal(r.state, 'active', 'once the fight is over it is a rift like any other');
  S.rifts.list.length = 0; p.riftArmed = true; p.riftNext = 0; p.storyFightUntil = S.t + 5000;
  w.run(60); assert.equal(S.rifts.list.length, 0);
  w.run(100); assert.equal(S.rifts.list.length, 1);
});

test('ability cards say what the simulation does, for every element', () => {
  for (const [el, [id, , dur, mag]] of Object.entries(ELEMENT_STATUS)) {
    const text = hitText(el);
    assert.match(text, /^[A-Z].*\.$/, el); assert.ok(!/undefined|NaN/.test(text), text);
    if (['chill', 'gravity', 'slow', 'weaken', 'expose', 'sunder'].includes(id)) assert.ok(text.includes(`${Math.round(mag * 100)}%`) && text.includes(`${dur} s`), text);
  }
  for (const [el, buffs] of Object.entries(SELF_BUFF)) for (const [id, dur, mag] of buffs) {
    const text = buffText(el); assert.ok(text.includes(`${dur} s`), text);
    if (id === 'empower' || id === 'shield') assert.ok(text.includes(`${Math.round(mag * 100)}%`), text);
  }
});
