// Breakable, mendable town property (shared/property.js, shared/sim/property.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, OATH_BY_ID, ROUTES, SANCTUARY } from '../../shared/oaths.js';
import { PROPERTY, TOWN_STOCK, MEND_COINS, propertyOf } from '../../shared/property.js';
import { MATERIALS } from '../../shared/crafting.js';
import { areaDamage, resolveAbility, launchBolt } from '../../shared/sim/combat.js';
import { strikeShape } from '../../shared/sim/moves.js';
import { createMob } from '../../shared/sim/mobs.js';
import { blast, TOWN_REPAIR_MS } from '../../shared/sim/property.js';
import { ULTIMATES } from '../../shared/ultimates.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20, HEX = 'ab'.repeat(16);
const make = () => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12 });
const run = (sim, seconds) => { const out = []; for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...sim.tick(DT)); return out; };
function join(sim, oath = 'oath-09', id = 'p1', cls = 'ninja') { sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls, token: HEX }, null); return sim._S.players.get(id); }
const piecesOf = (S, oath) => S.property.towns.find((t) => t.list[0].oath === oath).list;
const deeds = (S) => { const log = [], real = S.deed; S.deed = function (p, d) { log.push(d); return real.call(this, p, d); }; return log; };
const events = (out) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === 'prop').map((o) => o.msg.e);
const beside = (S, p, e) => S.place(p, e.x + 1.5, e.z, 'test');

for (const campaign of [false, true]) test(`every town sets out 14 to 22 named pieces, clear of people, shrine, spawn, roads and each other${campaign ? ' (campaign)' : ''}`, () => {
  const S = createSim({ seed: 15015, bots: 0, campaign })._S;
  for (const o of OATHS) {
    const list = propertyOf(o.id), city = S.sanctuaries.find((s) => s.oathId === o.id);
    assert.ok(list.length >= 14 && list.length <= 22, `${o.name}: ${list.length}`);
    assert.equal(list.length, TOWN_STOCK[o.id].reduce((n, s) => n + s[1], 0), `${o.name}: run tools/world/town-property.mjs`);
    for (const e of list) {
      const r = PROPERTY[e.sub].r, d = (q) => Math.hypot(e.x - q.x, e.z - q.z);
      assert.ok(e.name !== e.sub && Number.isFinite(e.y));
      assert.ok(d({ x: o.center[0], z: o.center[1] }) < SANCTUARY.cityRadius - 20);
      assert.ok(d(city.shrine) > 5 + r && d(city.spawn) > 6 + r, `${e.id} crowds the shrine or the spawn`);
      for (const n of S.npcs) if (n.oath === o.id) assert.ok(d(n) > 2.5 + r, `${e.id} crowds ${n.role}`);
      for (const q of list) if (q !== e) assert.ok(d(q) > r + PROPERTY[q.sub].r + 1, `${e.id} and ${q.id} leave no way between`);
      for (const [a, b] of ROUTES) if (a === o.id || b === o.id) {
        const [tx, tz] = OATH_BY_ID[a === o.id ? b : a].center, dx = tx - o.center[0], dz = tz - o.center[1], L = Math.hypot(dx, dz), px = e.x - o.center[0], pz = e.z - o.center[1];
        if (px * dx + pz * dz > 0) assert.ok(Math.abs(px * dz - pz * dx) / L > 6 + r, `${e.id} stands in a road`);
      }
    }
  }
  for (const def of Object.values(PROPERTY)) for (const m of Object.keys(def.mend)) assert.ok(MATERIALS[m]);
});

test('light blows take several, heavy ones crack or break, and the element matters', () => {
  const S = make()._S, jars = piecesOf(S, 'oath-01').find((e) => e.pub.sub === 'jars'), stall = piecesOf(S, 'oath-01').find((e) => e.pub.sub === 'stall');
  blast(S, null, stall.x, stall.z, 1, .7, null); assert.equal(stall.pub.stage, 'whole');
  blast(S, null, stall.x, stall.z, 1, 2, 'fire'); assert.equal(stall.pub.stage, 'cracked');
  blast(S, null, stall.x, stall.z, 1, 2, 'fire'); assert.equal(stall.pub.stage, 'broken');
  blast(S, null, jars.x, jars.z, 1, 1.2, 'fire'); assert.equal(jars.pub.stage, 'whole');
  blast(S, null, jars.x, jars.z, 1, 1.2, 'frost'); assert.equal(jars.pub.stage, 'broken');
});

test('every shape of blow reaches what it covers and leaves the rest standing', () => {
  const shapes = [['melee', { range: 2.5 }], ['line', { range: 18, radius: 1.2 }], ['zone', { range: 18, radius: 4 }], ['projectile', { range: 22, radius: .6 }], ['melee', { form: 'thrust', range: 4, radius: .7, targets: 2, falloff: .8 }]];
  for (const [shape, extra] of shapes) {
    const sim = make(), S = sim._S, p = join(sim), e = piecesOf(S, 'oath-09')[3];
    S.place(p, e.x + 2, e.z, 'test');
    const ab = { id: 'x', kind: 'ability', shape, damage: 60, element: 'light', ...extra };
    const others = piecesOf(S, 'oath-09').filter((q) => q !== e && Math.hypot(q.x - e.x, q.z - e.z) > 26);
    resolveAbility(S, p, ab, 1, { x: e.x, y: e.y, z: e.z }, { x: 1, z: 0 }, null); run(sim, 1.5);
    if (shape !== 'zone') { assert.equal(e.wear, 0, `${shape} struck behind the caster`); resolveAbility(S, p, ab, 1, null, { x: -1, z: 0 }, null); run(sim, 1.5); }
    assert.ok(e.wear > 0, `${JSON.stringify(ab)} missed`);
    assert.ok(others.every((q) => q.wear === 0));
  }
});

test('one technique is one deed, weighed by all it broke, and says whether it was a defence', () => {
  const sim = make(), S = sim._S, p = join(sim), log = deeds(S), [a, b] = piecesOf(S, 'oath-09'), rng = S.rng;
  let drawn = 0; S.rng = () => (drawn++, rng());
  const it = { amount: 80, element: 'light', ability: 'x' };
  areaDamage(S, p, it, a.x, a.z, .5); areaDamage(S, p, it, b.x, b.z, .5);
  assert.equal(drawn, 0, 'property leaves the shared generator alone');
  S.rng = rng;
  const out = run(sim, 1.5), wreck = log.filter((d) => d.kind === 'wreck');
  assert.equal(wreck.length, 1);
  assert.equal(wreck[0].weight, Math.min(5, PROPERTY[a.pub.sub].weight + PROPERTY[b.pub.sub].weight));
  assert.equal(wreck[0].detail.defending, false); assert.equal(wreck[0].detail.n, 2);
  assert.match(wreck[0].detail.text, /^You broke the .+ and one other thing in .+\.$/);
  const near = piecesOf(S, 'oath-09')[6]; S.place(p, near.x + 3, near.z, 'test');
  const foe = createMob(S, S.camps[0].members[0], near.x + 12, near.z, 5); assert.ok(foe.alive);
  areaDamage(S, p, it, near.x, near.z, .5); run(sim, 1.5);
  assert.equal(log.filter((d) => d.kind === 'wreck').at(-1).detail.defending, true);
  assert.ok(Array.isArray(out));
});

test('a beast breaks property and no one is blamed; mending it is worth more than mending your own mess', () => {
  const sim = make(), S = sim._S, p = join(sim), log = deeds(S), [a, b] = piecesOf(S, 'oath-09').filter((e) => e.pub.sub === 'planter');
  S.place(p, a.x + 9, a.z, 'test'); p.gold = 500;
  const m = createMob(S, S.camps[0].members[0], a.x + 1, a.z, 5); m.role = 'boss';
  for (let i = 0; i < 3; i++) strikeShape(S, m, { as: 'slam', shape: 'circle', element: 'earth' }, { shape: 'circle', x: a.x, z: a.z, r: 2 }, 50);
  assert.equal(a.pub.stage, 'broken'); S.despawnMob(m); run(sim, 1);
  assert.equal(log.length, 0);
  const mend = (e) => { beside(S, p, e); for (let i = 0; i < 2; i++) { sim.handle(p.id, validate({ t: 'interact', id: e.id })); run(sim, .3); } return log.filter((d) => d.kind === 'mend').at(-1); };
  const forBeast = mend(a); assert.equal(a.pub.stage, 'whole'); assert.equal(p.gold, 500 - 2 * MEND_COINS);
  blast(S, p, b.x, b.z, 1, 9, null, 'x'); run(sim, 1);
  const own = mend(b); assert.equal(b.pub.stage, 'whole');
  assert.ok(forBeast.weight > 2 * own.weight && forBeast.detail.beast && own.detail.own);
});

test('mending takes material first, then coin, asks plainly when there is neither, and needs reach', () => {
  const sim = make(), S = sim._S, p = join(sim), e = piecesOf(S, 'oath-09').find((q) => q.pub.sub === 'stall');
  blast(S, null, e.x, e.z, 1, 9, null); S.place(p, e.x + 9, e.z, 'test'); p.gold = 0;
  const press = () => { sim.handle(p.id, validate({ t: 'interact', id: e.id })); return run(sim, .3).filter((o) => o.to === p.id && o.msg.e?.type === 'system').map((o) => o.msg.e.text).join(' '); };
  assert.match(press(), /Too far/); beside(S, p, e);
  assert.match(press(), /bring 2 timber or 6 coins/); assert.equal(e.pub.stage, 'broken');
  p.wilds.materials.timber = 2; p.gold = MEND_COINS;
  press(); assert.equal(e.pub.stage, 'cracked'); assert.equal(p.wilds.materials.timber ?? 0, 0); assert.equal(p.gold, MEND_COINS);
  press(); assert.equal(e.pub.stage, 'whole'); assert.equal(p.gold, 0);
  assert.match(press(), /needs no mending/);
});

test('the town repairs what nobody mends, and only clients near it hear of any of it', () => {
  const sim = make(), S = sim._S, p = join(sim), far = join(sim, 'oath-15', 'p2'), e = piecesOf(S, 'oath-09')[0];
  beside(S, p, e); run(sim, .2);
  launchBolt(S, { src: p.id, team: p.team, x: e.x + 2, z: e.z, dx: -1, dz: 0, speed: 30, left: 6, r: .6, amount: 90, element: 'light', ability: 'x', opts: {} });
  const out = run(sim, 1), heard = out.filter((o) => o.msg.e?.type === 'prop');
  assert.ok(heard.length && heard.every((o) => o.to === p.id), 'only those near'); assert.ok(!heard.some((o) => o.to === far.id));
  const stage = e.pub.stage; assert.notEqual(stage, 'whole');
  S.t += TOWN_REPAIR_MS; const later = events(run(sim, 1.5));
  assert.equal(e.pub.stage, 'whole'); assert.ok(later.some((v) => v.op === 'mend' && v.src === null));
  assert.equal(S.property.worn.size, 0);
});

test('the strikes of the thirty ultimates tell on the street; their wards and marks do not', () => {
  const quiet = [];
  for (const def of ULTIMATES) {
    const sim = make(), S = sim._S, e = piecesOf(S, def.oath).find((q) => q.pub.sub === 'crates') ?? piecesOf(S, def.oath)[4], p = join(sim, def.oath, 'p1', def.cls);
    S.place(p, e.x + 2.5, e.z, 'test'); p.ult.forced = true; p.ult.charge = 100; p.invuln = true; p.invulnUntil = 1e12;
    const m = createMob(S, S.camps[0].members[0], e.x, e.z + .4, 30, { fields: { respawnMs: 0, temp: true } }); m.hp = m.mhp = 1e7; m.speed = 0;
    sim.handle(p.id, { t: 'ult', dir: { x: -1, z: 0 }, aim: { x: e.x, y: e.y, z: e.z }, target: m.id });
    for (let i = 0; i < 12; i++) { run(sim, 1); if (i === 2 && S.ults.length) sim.handle(p.id, { t: 'ult', aim: { x: e.x, y: e.y, z: e.z } }); }
    if (!e.wear) quiet.push(def.id);
  }
  // The rime stance strikes with the basic attack, and the understudies only repeat what others land.
  assert.deepEqual(quiet, ['ultimate/oath-02-ninja', 'ultimate/oath-13-ninja']);
});

test('a break just after the last raider falls is still a defence, and stops being one soon after', () => {
  const sim = make(), S = sim._S, p = join(sim), [a, b] = piecesOf(S, 'oath-09'), log = deeds(S);
  beside(S, p, a);
  const m = createMob(S, S.camps[0].members[0], a.x + 6, a.z, 10, { fields: { respawnMs: 0, temp: true } }); m.speed = 0; p.invuln = true; p.invulnUntil = 1e12;
  run(sim, .5); S.grid.remove(m); S.ents.delete(m.id); m.alive = false;
  blast(S, p, a.x, a.z, 1, 99, 'fire', 'one'); run(sim, 8); blast(S, p, b.x, b.z, 1, 99, 'fire', 'two'); run(sim, 1);
  assert.deepEqual(log.filter((d) => d.kind === 'wreck').map((d) => d.detail.defending), [true, false]);
});
