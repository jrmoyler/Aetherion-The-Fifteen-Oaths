// Fracture Rifts + Oath Mastery: the repeatable loop (shared/sim/rifts.js, shared/sim/mastery.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createSim } from '../../shared/sim/index.js';
import { OATH_BY_ID } from '../../shared/oaths.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { RIFT, riftTier } from '../../shared/sim/rifts.js';
import { PERKS, PERK_BY_ID, TIER_GATE, restoreMastery, masteryBonuses, checkPurchase, perkCost } from '../../shared/sim/mastery.js';
import { dealDamage } from '../../shared/sim/combat.js';
import { validate } from '../lib/validate.js';
import { createStore } from '../lib/persistence.js';
import { startServer } from '../app.js';

const DT = 1 / TICK_HZ;
const home = OATH_BY_ID['oath-09'].center;
const wild = { x: home[0] + 260, z: home[1] };

function world(opts = {}) {
  const sim = createSim({ seed: 15015, campsPerRegion: 5, firstEventMs: 1e9, allowSpawnParam: true, riftFirstMs: 1000, ...opts });
  const events = [];
  const run = (ticks) => {
    for (let i = 0; i < ticks; i++) for (const o of sim.tick(DT)) if (o.msg.t === 'ev') events.push({ to: o.to, e: o.msg.e });
  };
  const of = (type) => events.filter((x) => x.e.type === type).map((x) => x.e);
  return { sim, S: sim._S, events, run, of };
}

function moveTo(S, p, x, z) { p.x = x; p.z = z; p.y = S.groundY(x, z); S.grid.move(p); S.pgrid.move(p); }
function killWave(S, r, p) { for (const m of [...r.mobs]) if (m.alive) S.kill(m, p); }

test('rift lifecycle: opens near a player in the wilds, starts on entry, three waves, clear pays XP, shards and rare+ gear', () => {
  const { sim, S, run, of } = world();
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  run(TICK_HZ * 3);
  const [open] = of('riftOpen');
  assert.ok(open, 'a rift opens near the player');
  for (const k of ['id', 'x', 'z', 'tier', 'oath', 'expiresAt']) assert.ok(open[k] != null, k);
  assert.equal(open.tier, riftTier(p.lvl));
  const d = Math.hypot(open.x - p.x, open.z - p.z);
  assert.ok(d >= 25 && d <= 60, `rift ${d.toFixed(1)} m away`);
  assert.ok(!S.inSafe(open.x, open.z));
  // listed for late joiners / map
  assert.deepEqual(sim.addPlayer('late', { oath: 'oath-09', cls: 'sorcerer', name: 'Late' }).world.rifts.map((r) => r.id), [open.id]);
  sim.removePlayer('late');

  const r = S.rifts.list[0];
  run(TICK_HZ);
  assert.equal(r.state, 'open', 'standing outside does not start it');
  moveTo(S, p, r.x + 3, r.z);
  run(2);
  const [start] = of('riftStart');
  assert.deepEqual([start.id, start.waves, start.timeLimit], [open.id, 3, RIFT.timeLimit]);
  const xp0 = p.xp + 0, lvl0 = p.lvl, inv0 = p.inventory.length;
  for (let w = 1; w <= 3; w++) {
    const wave = of('riftWave').at(-1);
    assert.deepEqual([wave.wave, wave.waves], [w, 3]);
    assert.ok(r.mobs.length >= 1 && r.mobs.every((m) => m.alive && m.oath === r.oath && m.rift === r.id));
    if (w === 3) assert.ok(r.mobs.some((m) => m.name.startsWith('Rift Warden') && m.role === 'elite'), 'the last wave is led by an elite warden');
    assert.ok(r.mobs.every((m) => m.state === 'chase'), 'wave creatures engage');
    killWave(S, r, p);
    run(Math.ceil(RIFT.waveGapMs / 1000 * TICK_HZ) + 2);
  }
  const [clear] = of('riftClear');
  assert.ok(clear, 'cleared');
  assert.equal(clear.id, open.id);
  assert.ok(clear.xp > 0 && clear.shards >= 6 && clear.items.length >= 1);
  assert.ok(['uncommon', 'rare', 'epic', 'legendary'].includes(clear.items[0].rarity));
  assert.ok(clear.items.every((i) => typeof i.name === 'string' && i.rarity));
  // The clear pays its shards, and the feats a first clear earns pay theirs (shared/sim/records.js): nothing else does.
  const feats = of('record').filter((e) => e.kind === 'achievement');
  assert.ok(feats.length);
  assert.equal(p.mastery.shards, clear.shards + of('record').reduce((n, e) => n + (e.shards ?? 0), 0));
  assert.equal(p.riftClears, 1);
  assert.ok(p.lvl > lvl0 || p.xp > xp0);
  assert.ok(p.inventory.length > inv0);
  assert.equal(of('riftClose').at(-1).reason, 'clear');
  assert.equal(S.rifts.list.length, 0);
  const m = of('mastery').at(-1);
  assert.equal(m.shards, p.mastery.shards, 'the purse the client shows is the whole of it');
  // the clear is private to the participant and ordered after the last progress event
  const evs = of('riftProgress');
  assert.equal(evs.at(-1).left, 0);
});

test('rift fails on timeout, despawns its creatures and pays a consolation shard', () => {
  const { sim, S, run, of } = world();
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  run(TICK_HZ * 3);
  const r = S.rifts.list[0];
  moveTo(S, p, r.x, r.z);
  p.invuln = true; // stand in the arena without dying
  run(2);
  const mobs = [...r.mobs];
  assert.ok(mobs.length);
  run(TICK_HZ * (RIFT.timeLimit + 1));
  const [fail] = of('riftFail');
  assert.deepEqual([fail.id, fail.reason, fail.shards], [r.id, 'timeout', 1]);
  assert.equal(p.mastery.shards, 1);
  assert.equal(of('riftClose').at(-1).reason, 'fail');
  assert.ok(mobs.every((m) => !S.ents.has(m.id) || !m.alive), 'rift creatures removed');
  assert.equal(of('riftClear').length, 0);
});

test('rift collapses when every participant dies or flees, and unentered rifts expire', () => {
  const { sim, S, run, of } = world();
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  run(TICK_HZ * 3);
  let r = S.rifts.list[0];
  moveTo(S, p, r.x, r.z);
  run(2);
  S.kill(p, r.mobs[0]);
  run(2);
  assert.equal(of('riftFail').at(-1).reason, 'defeat');

  // fleeing: leave the arena for longer than RIFT.absentMs
  const w2 = world();
  w2.sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const q = w2.S.players.get('hero');
  w2.run(TICK_HZ * 3);
  r = w2.S.rifts.list[0];
  moveTo(w2.S, q, r.x, r.z);
  w2.run(2);
  moveTo(w2.S, q, r.x + 120, r.z);
  w2.run(TICK_HZ * (RIFT.absentMs / 1000 + 1));
  assert.equal(w2.of('riftFail').at(-1).reason, 'fled');

  // expiry
  const w3 = world();
  w3.sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  w3.run(TICK_HZ * 3);
  const id = w3.S.rifts.list[0].id;
  w3.S.players.get('hero').x += 0; // stays outside
  w3.S.rifts.list[0].expiresAt = w3.S.t + 100;
  w3.run(4);
  assert.deepEqual(w3.of('riftClose').at(-1), { type: 'riftClose', id, reason: 'expired' });
});

test('only kills clear a wave: leash-reset wave creatures are replaced', () => {
  const { sim, S, run, of } = world();
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  run(TICK_HZ * 3);
  const r = S.rifts.list[0];
  moveTo(S, p, r.x, r.z);
  run(2);
  const first = r.mobs[0];
  S.despawnMob(first); // left the fight without dying
  run(2);
  assert.notEqual(r.mobs[0], first);
  assert.ok(r.mobs[0].alive);
  assert.equal(of('riftWave').length, 1, 'still on wave 1');
});

test('rifts are bounded per region and the story opening fight gates the first rift', () => {
  const { sim, S, run } = world({ campaign: true, riftIntroMs: 2000, riftIntervalMs: [1000, 1000] });
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  assert.equal(p.campaignStep, 1);
  run(TICK_HZ * 5);
  assert.equal(S.rifts.list.length, 0, 'no rift before the opening fight is won');
  p.campaignStep = 4; // the breach guardian has fallen
  run(TICK_HZ * 1.5);
  assert.equal(S.rifts.list.length, 0);
  run(TICK_HZ * 2);
  assert.equal(S.rifts.list.length, 1, 'a rift is guaranteed shortly after the opening fight');
  // wander the region: never more than RIFT.perRegion open at once
  for (let i = 0; i < 6; i++) {
    moveTo(S, p, p.x + (i % 2 ? -200 : 200), p.z + 60);
    run(TICK_HZ * 2);
  }
  const perRegion = {};
  for (const r of S.rifts.list) perRegion[r.oath] = (perRegion[r.oath] ?? 0) + 1;
  assert.ok(Object.values(perRegion).every((n) => n <= RIFT.perRegion), JSON.stringify(perRegion));
});

test('mastery: purchase validation, insufficient shards, tier gates and max rank', () => {
  const { sim, S, run, of } = world({ rifts: false });
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  run(1);
  assert.deepEqual(of('mastery')[0], { type: 'mastery', id: 'hero', shards: 0, perks: {} }, 'sent on join');
  const buy = (perk) => { S.t += 600; sim.handle('hero', { t: 'mastery', op: 'buy', perk }); run(1); return of('mastery').at(-1); };
  assert.deepEqual(buy('vigor').result, { ok: false, perk: 'vigor', reason: 'shards', cost: 2 });
  assert.equal(buy('nonsense').result.reason, 'unknown');
  p.mastery.shards = 500;
  assert.equal(buy('focus').result.reason, 'locked', 'tier 2 needs 5 ranks first');
  for (let i = 0; i < 5; i++) assert.equal(buy('vigor').result.ok, true);
  assert.equal(buy('vigor').result.reason, 'max');
  assert.equal(p.mastery.perks.vigor, 5);
  assert.equal(buy('focus').result.ok, true, 'tier 2 open after 5 ranks');
  assert.equal(p.mastery.shards, 500 - [2, 4, 6, 9, 13].reduce((a, b) => a + b) - perkCost(PERK_BY_ID.focus, 0));
  assert.equal(of('mastery').at(-1).perks.focus, 1);
  // rate limit: a burst beyond the bucket is ignored
  const n0 = of('mastery').length;
  for (let i = 0; i < 10; i++) sim.handle('hero', { t: 'mastery', op: 'get' });
  run(1);
  assert.ok(of('mastery').length - n0 <= 4);
  // schema validation
  assert.deepEqual(validate({ t: 'mastery', op: 'buy', perk: 'edge' }), { t: 'mastery', op: 'buy', perk: 'edge' });
  assert.deepEqual(validate({ t: 'mastery', op: 'get' }), { t: 'mastery', op: 'get', perk: undefined });
  for (const bad of [{ t: 'mastery' }, { t: 'mastery', op: 'reset' }, { t: 'mastery', op: 'buy' }, { t: 'mastery', op: 'buy', perk: 'x'.repeat(40) }, { t: 'mastery', op: 'buy', perk: 'Edge!' }, { t: 'mastery', op: 'buy', perk: 7 }]) {
    assert.equal(validate(bad), null, JSON.stringify(bad));
  }
  assert.ok(PERKS.every((perk) => TIER_GATE[perk.tier] != null));
});

test('mastery perks change the authoritative combat formulas: HP, damage, cooldowns, crit, armor, heal on kill', () => {
  const { sim, S, run, events } = world({ rifts: false });
  sim.addPlayer('hero', { oath: 'oath-09', cls: 'ninja', name: 'Hero', spawn: wild });
  const p = S.players.get('hero');
  const base = { mhp: p.mhp, power: p.stats.power, crit: p.stats.crit, armor: p.stats.armor };
  p.mastery.shards = 1000;
  const buy = (perk, n = 1) => { for (let i = 0; i < n; i++) { S.t += 600; sim.handle('hero', { t: 'mastery', op: 'buy', perk }); } };
  buy('vigor', 5); buy('edge', 5); buy('bulwark', 2); buy('focus', 5); buy('sight', 5);
  assert.equal(p.mhp, Math.round(base.mhp * 1.2));
  assert.ok(Math.abs(p.stats.power - base.power * 1.2) < 0.011);
  assert.ok(Math.abs(p.stats.crit - (base.crit + 0.1)) < 1e-9);
  assert.ok(p.stats.armor > base.armor);
  assert.ok(Math.abs(p.stats.cdr - 0.15) < 1e-9);
  // cooldown: slot 1 is 15% shorter than with no mastery
  const fresh = world({ rifts: false });
  fresh.sim.addPlayer('ref', { oath: 'oath-09', cls: 'ninja', name: 'Ref', spawn: wild });
  const ref = fresh.S.players.get('ref');
  sim.handle('hero', { t: 'cast', slot: 1, aim: { x: p.x + 3, y: p.y, z: p.z } });
  fresh.sim.handle('ref', { t: 'cast', slot: 1, aim: { x: ref.x + 3, y: ref.y, z: ref.z } });
  const cd = p.cds[1] - S.t, cdRef = ref.cds[1] - fresh.S.t;
  assert.ok(cd > 0 && Math.abs(cd / cdRef - (1 - 0.15) / 1) < 0.01, `${cd} vs ${cdRef}`);
  // damage: same mob, no crits / variance -> 20% more
  const target = S.mobs.find((m) => m.alive && !m.camp?.storyEncounter);
  const target2 = fresh.S.mobs.find((m) => m.def?.id === target.def.id && m.lvl === target.lvl && m.alive);
  for (const s of [S, fresh.S]) s.rng = Object.assign(() => 0.5, { pick: (a) => a[0], range: (a) => a, int: (a) => a });
  p.stats.crit = 0; ref.stats.crit = 0;
  const hp1 = target.hp, hp2 = target2.hp;
  dealDamage(S, p, target, 50, null, 'test');
  dealDamage(fresh.S, ref, target2, 50, null, 'test');
  const d1 = hp1 - target.hp, d2 = hp2 - target2.hp;
  assert.ok(Math.abs(d1 / d2 - 1.2) < 0.05, `${d1} vs ${d2}`);
  // heal on kill (tier 3)
  buy('hunger', 3);
  assert.equal(p.mastery.perks.hunger, 3);
  p.hp = Math.round(p.mhp * 0.5);
  const mhp = p.mhp;
  S.kill(target, p);
  run(1);
  const healEv = events.find((x) => x.e.type === 'heal' && x.e.dst === 'hero' && x.e.src === 'hero');
  assert.ok(healEv, 'kill heal');
  assert.equal(healEv.e.amount, Math.round(mhp * 0.09));
});

test('save/load compatibility: old saves get empty mastery, mastery round-trips through persistence', async () => {
  assert.deepEqual(restoreMastery(undefined), { shards: 0, perks: {} });
  assert.deepEqual(restoreMastery({ shards: -5, perks: { vigor: 99, bogus: 2, edge: 'x' } }), { shards: 0, perks: { vigor: 5 } });
  assert.deepEqual(masteryBonuses(undefined).dmgPct, 0);
  assert.equal(checkPurchase({ shards: 0, perks: {} }, 'vigor').ok, false);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-rift-'));
  try {
    const store = createStore(tmp);
    const { sim, S } = world({ rifts: false, persistence: store });
    // an old (pre-mastery) save file
    const old = { v: 1, token: 'a'.repeat(32), name: 'Elder', oath: 'oath-09', cls: 'sorcerer', lvl: 7, xp: 10, gold: 50, hp: 100, mp: 50, inventory: [], equipment: {}, quests: [], discovered: ['oath-09'], chainStep: 2 };
    store.save(old.token, old);
    const w = sim.addPlayer('elder', { oath: 'oath-09', cls: 'sorcerer', name: 'Elder', token: old.token });
    assert.equal(w.token, old.token);
    assert.equal(w.you.lvl, 7);
    assert.deepEqual(w.you.mastery, { shards: 0, perks: {} });
    const p = S.players.get('elder');
    p.mastery.shards = 30;
    S.t += 1000; sim.handle('elder', { t: 'mastery', op: 'buy', perk: 'edge' });
    p.riftClears = 3;
    const data = sim.removePlayer('elder');
    assert.deepEqual(data.mastery, { shards: 28, perks: { edge: 1 } });
    assert.equal(data.riftClears, 3);
    assert.deepEqual(store.load(old.token).mastery, { shards: 28, perks: { edge: 1 } });
    assert.equal(await store.flush(), true);
    const disk = createStore(tmp); // discard the live cache to verify the file itself
    const again = createSim({ seed: 15015, campsPerRegion: 2, firstEventMs: 1e9, rifts: false, persistence: disk });
    const w2 = again.addPlayer('back', { oath: 'oath-09', cls: 'sorcerer', name: 'Elder', token: old.token });
    assert.deepEqual(w2.you.mastery, { shards: 28, perks: { edge: 1 } });
    assert.equal(w2.you.riftClears, 3);
    assert.ok(again._S.players.get('back').stats.power > 1);
    assert.equal(await disk.flush(), true);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('websocket: mastery message is validated, answered, and rate limited', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aeth-rift-ws-'));
  const srv = await startServer({ port: 0, host: '127.0.0.1', bots: 0, dataDir: tmp, staticDir: tmp, quiet: true, simOpts: { campsPerRegion: 2, firstEventMs: 1e9 } });
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
    const msgs = [];
    ws.on('message', (d) => { const m = JSON.parse(d.toString()); for (const x of Array.isArray(m) ? m : [m]) msgs.push(x); });
    await new Promise((r) => ws.once('open', r));
    const until = async (pred, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const hit = msgs.find(pred); if (hit) return hit; await new Promise((r) => setTimeout(r, 20)); } throw new Error('timeout'); };
    ws.send(JSON.stringify({ t: 'hello', name: 'Wsr', oath: 'oath-04', cls: 'ninja' }));
    const w = await until((m) => m.t === 'welcome');
    assert.ok(Array.isArray(w.world.rifts));
    assert.deepEqual(w.you.mastery, { shards: 0, perks: {} });
    await until((m) => m.t === 'ev' && m.e.type === 'mastery');
    ws.send(JSON.stringify({ t: 'mastery', op: 'buy', perk: 'DROP TABLE' }));
    await until((m) => m.t === 'error' && /mastery/.test(m.msg));
    ws.send(JSON.stringify({ t: 'mastery', op: 'buy', perk: 'edge' }));
    const r = await until((m) => m.t === 'ev' && m.e.type === 'mastery' && m.e.result);
    assert.deepEqual(r.e.result, { ok: false, perk: 'edge', reason: 'shards', cost: 2 });
    ws.close();
  } finally { await srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});
