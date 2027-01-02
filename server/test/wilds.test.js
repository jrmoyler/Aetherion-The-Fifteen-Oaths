// Gathering, hunting, crafting and meals (shared/sim/wilds.js, shared/crafting.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, OATH_BY_ID, CLASSES } from '../../shared/oaths.js';
import { CREATURES, CREATURE_BY_ID, WILDLIFE, ARCHETYPES } from '../../shared/creatures.js';
import { heightAt, waterLevelAt, lavaAt } from '../../shared/terrain.js';
import {
  MATERIALS, MATERIAL_CAP, NODE_KINDS, nodeGives, nodeName, CARCASS, GAME_ANIMALS, RECIPES, STRUCTURES, structureCost, SKILL_MAX, QUOTA, knownRecipes, skillXpFor, skillLevel,
} from '../../shared/crafting.js';
import { CONSUMABLES, GEAR_SLOTS } from '../../shared/sim/data.js';
import { SAFE_RADIUS } from '../../shared/sim/world.js';
import { areaDamage, dealDamage, hostile } from '../../shared/sim/combat.js';
import { addItem, makeMaterial } from '../../shared/sim/items.js';
import * as wilds from '../../shared/sim/wilds.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20;
const HEX = 'ab'.repeat(16);
const make = (opts = {}) => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12, ...opts });
const run = (sim, seconds) => { const out = []; for (let i = 0; i < Math.round(seconds / DT); i++) out.push(...sim.tick(DT)); return out; };
function join(sim, oath = 'oath-09', saved = null, id = 'p1', cls = 'ninja') {
  sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls, token: HEX }, saved);
  return sim._S.players.get(id);
}
/** Every message is sent as the network would deliver it. */
const send = (sim, p, m) => { const v = validate(m); assert.ok(v, `validator rejects ${JSON.stringify(m)}`); sim.handle(p.id, v); };
const texts = (out, id) => out.filter((o) => o.to === id && o.msg.t === 'ev' && o.msg.e.type === 'system').map((o) => o.msg.e.text);
const deeds = (S) => { const log = [], real = S.deed; S.deed = function (p, d) { log.push(d); return real.call(this, p, d); }; return log; };
/** Bring one animal of the first herd of a realm to the player and strike it down. */
function hunt(sim, p, oath) {
  const S = sim._S, herd = S.wilds.herds.find((h) => h.oath === oath);
  let slot;
  for (let i = 0; i < 20 && !(slot = herd.slots.find((s) => s.m?.alive)); i++) {
    S.place(p, herd.x + 140, herd.z, 'test'); // new animals only come while no one stands among them
    run(sim, 1); herd.slots.forEach((s) => { s.readyAt = 0; });
  }
  const m = slot.m;
  S.place(p, m.x + 2, m.z, 'test');
  m.hp = 1;
  dealDamage(S, p, m, 50, null, 'test');
  assert.equal(m.alive, false);
  return m;
}

test('every realm has every kind of node on dry, level, open ground clear of plazas and lairs', () => {
  const S = make()._S;
  for (const o of OATHS) {
    const mine = S.wilds.nodes.filter((n) => n.oath === o.id);
    for (const [kind, def] of Object.entries(NODE_KINDS)) {
      const of = mine.filter((n) => n.pub.sub === kind);
      assert.ok(of.length >= Math.ceil((def.perRealm + def.starter) * 0.6), `${o.name}: only ${of.length} ${kind}`);
      assert.ok(nodeName(kind, o.id));
    }
    assert.ok(mine.length <= 40);
    for (const n of mine) {
      const h = heightAt(n.x, n.z);
      assert.ok(h > waterLevelAt(n.x, n.z) + 0.4 && lavaAt(n.x, n.z) < 0.06, `${n.id} stands wet or molten`);
      for (const [dx, dz] of [[3, 0], [0, 3]]) assert.ok(Math.abs(heightAt(n.x + dx, n.z + dz) - h) <= 1.7);
      for (const s of S.sanctuaries) assert.ok(Math.hypot(n.x - s.center[0], n.z - s.center[1]) > SAFE_RADIUS);
      for (const c of S.camps) assert.ok(Math.hypot(n.x - c.x, n.z - c.z) >= 14);
      assert.equal(S.regionOf(n.x, n.z), o.id);
    }
  }
});

test('every node can be walked to from its sanctuary without swimming or climbing', () => {
  const S = make()._S, STEP = 10, N = 100; // 2 km square of 10 m cells round each centre
  for (const o of OATHS) {
    const [cx, cz] = o.center, W = 2 * N + 1, h = new Float32Array(W * W), seen = new Uint8Array(W * W);
    for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) { const x = cx + (i - N) * STEP, z = cz + (j - N) * STEP, y = heightAt(x, z); h[i * W + j] = y > waterLevelAt(x, z) - 1 ? y : NaN; }
    const queue = [N * W + N]; seen[queue[0]] = 1;
    while (queue.length) {
      const c = queue.pop(), i = Math.floor(c / W), j = c % W;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (i + a < 0 || j + b < 0 || i + a >= W || j + b >= W) continue;
        const n = (i + a) * W + j + b;
        if (!seen[n] && Math.abs(h[n] - h[c]) < 9) { seen[n] = 1; queue.push(n); }
      }
    }
    const things = [...S.wilds.nodes.filter((n) => n.oath === o.id), ...S.wilds.herds.filter((n) => n.oath === o.id)];
    for (const n of things) {
      const i = Math.round((n.x - cx) / STEP) + N, j = Math.round((n.z - cz) / STEP) + N;
      assert.ok(seen[i * W + j], `${o.name}: ${n.name ?? 'herd'} at ${Math.round(n.x)}, ${Math.round(n.z)} is cut off`);
    }
  }
});

test('placement is the same for the same seed and leaves the shared generator alone', () => {
  const layout = (S) => S.wilds.nodes.map((n) => [n.pub.sub, n.x, n.z]).concat(S.wilds.herds.map((h) => [h.def.id, h.x, h.z]));
  const a = make()._S, b = make({ campaign: false })._S, c = make({ seed: 7 })._S;
  assert.deepEqual(layout(a), layout(b));
  assert.notDeepEqual(layout(a), layout(c));
  let calls = 0; const real = a.rng; a.rng = Object.assign(() => { calls++; return real(); }, real);
  wilds.init(a);
  assert.equal(calls, 0);
});

test('entity counts near a player stay modest', () => {
  const sim = make(), S = sim._S;
  for (const n of S.wilds.nodes) {
    const seen = S.wilds.nodes.filter((m) => Math.hypot(m.x - n.x, m.z - n.z) < 220).length;
    assert.ok(seen <= 26, `${seen} nodes in view`);
  }
  assert.equal(S.mobs.filter((m) => m.wild).length, 0, 'no animals while no one is near');
  const p = join(sim), h = S.wilds.herds.find((x) => x.oath === 'oath-09');
  S.place(p, h.x + 100, h.z, 'test');
  run(sim, 2);
  assert.ok(S.mobs.filter((m) => m.wild).length >= 2);
  const [cx, cz] = OATH_BY_ID['oath-02'].center;
  S.place(p, cx, cz, 'test');
  run(sim, 2);
  assert.equal(h.slots.filter((s) => s.m).length, 0, 'the herd is gone once no one can see it');
  sim.removePlayer('p1');
  run(sim, 2);
});

test('every recipe and structure can be made from what the land gives, at a station that can itself be built', () => {
  const have = new Set(), stations = new Set([null]), built = new Set(['camp']);
  for (const o of OATHS) for (const k of Object.keys(NODE_KINDS)) for (const m of Object.keys(nodeGives(k, o.id))) have.add(m);
  for (const a of Object.values(GAME_ANIMALS)) for (const m of Object.keys(a.gives)) have.add(m);
  const made = new Set();
  for (let again = true; again;) {
    again = false;
    for (const [id, r] of Object.entries(RECIPES)) {
      if (made.has(id) || !stations.has(r.station) || !Object.keys(r.in).every((m) => have.has(m))) continue;
      made.add(id); again = true;
      for (const m of Object.keys(r.out.mat ?? {})) have.add(m);
    }
    for (const [k, s] of Object.entries(STRUCTURES)) {
      if (k === 'camp' || built.has(k) || !built.has('camp') || !s.needs.every((n) => built.has(n))) continue;
      if (!OATHS.every((o) => Object.keys(structureCost(k, o.id)).every((m) => have.has(m)))) continue;
      built.add(k); again = true;
      if (s.station) stations.add(s.station);
    }
  }
  assert.deepEqual(Object.keys(RECIPES).filter((r) => !made.has(r)), []);
  assert.deepEqual(Object.keys(STRUCTURES).filter((k) => !built.has(k)), []);
  assert.deepEqual(Object.keys(MATERIALS).filter((m) => !have.has(m)), [], 'every material is obtainable');
  assert.ok(have.has('camp-kit'));
  for (const [id, r] of Object.entries(RECIPES)) {
    assert.ok(r.skill >= 1 && r.skill <= SKILL_MAX && r.xp > 0, id);
    for (const [m, n] of [...Object.entries(r.in), ...Object.entries(r.out.mat ?? {})]) assert.ok(MATERIALS[m] && Number.isInteger(n) && n > 0, `${id}: ${m}`);
    if (r.out.item) assert.ok(CONSUMABLES[r.out.item]);
    if (r.out.gear) assert.ok(GEAR_SLOTS.includes(r.out.gear.slot));
    assert.ok(id.length <= 48, 'fits the kind field on the wire');
    assert.ok(!(r.oath && r.station !== 'foundry'));
  }
  assert.equal(knownRecipes(SKILL_MAX).length, Object.keys(RECIPES).length);
  assert.equal(skillLevel(skillXpFor(SKILL_MAX)), SKILL_MAX);
});

test('the crafting skill each recipe asks for can be reached with recipes known before it', () => {
  for (let level = 1; level < SKILL_MAX; level++) assert.ok(knownRecipes(level).some((r) => !RECIPES[r].station), 'hand crafts always teach');
});

test('game animals have bodies the client can draw and stay out of encounter rosters', () => {
  for (const o of OATHS) assert.equal(WILDLIFE.filter((c) => c.oath === o.id).length, 2);
  for (const c of WILDLIFE) {
    assert.ok(ARCHETYPES[c.archetype] && CARCASS[c.archetype] && CREATURE_BY_ID[c.id] === c);
    assert.ok(!CREATURES.includes(c) && !CREATURES.some((x) => x.id === c.id || x.name === c.name));
  }
});

test('working a node fills the pouch, wears it down, and it grows back', () => {
  const sim = make(), S = sim._S, p = join(sim);
  const node = S.wilds.nodes.find((n) => n.oath === p.oath && n.pub.sub === 'timber');
  S.place(p, node.x + 20, node.z, 'test');
  send(sim, p, { t: 'interact', id: node.id });
  assert.equal(wilds.count(p, 'timber'), 0);
  assert.ok(texts(sim.tick(DT), p.id).includes('Too far away.'));
  S.place(p, node.x + 2, node.z, 'test');
  const stages = [], slots = p.inventory.length;
  for (let i = 0; i < 3; i++) { send(sim, p, i ? { t: 'wilds', op: 'gather', id: node.id } : { t: 'interact', id: node.id }); stages.push(node.pub.stage); run(sim, 1); }
  assert.deepEqual(stages, ['worked', 'worked', 'spent']);
  assert.equal(wilds.count(p, 'timber'), 6);
  assert.equal(p.inventory.length, slots, 'materials take no inventory slots');
  send(sim, p, { t: 'wilds', op: 'gather', id: node.id });
  assert.equal(wilds.count(p, 'timber'), 6);
  run(sim, 151);
  assert.equal(node.pub.stage, 'worked');
  run(sim, 320);
  assert.equal(node.pub.stage, 'full');
  assert.equal(S.wilds.regrow.size, 0);
});

test('a client learns of a node, its change of stage, and its absence', () => {
  const sim = make(), S = sim._S, p = join(sim), node = S.wilds.nodes.find((n) => n.oath === p.oath);
  S.place(p, node.x + 2, node.z, 'test');
  const snaps = (out) => out.filter((o) => o.msg.t === 'snap').flatMap((o) => o.msg.ents).filter((e) => e.id === node.id);
  const [full] = snaps(run(sim, 0.2));
  assert.deepEqual([full.k, full.obj, full.sub, full.stage, full.oath], ['o', 'node', node.pub.sub, 'full', p.oath]);
  assert.equal(snaps(run(sim, 0.5)).length, 0, 'an unchanged node costs nothing');
  send(sim, p, { t: 'interact', id: node.id });
  const again = snaps(run(sim, 0.3));
  assert.equal(again.length, 1);
  assert.equal(again[0].stage, 'worked');
});

test('a replanting bundle restores a bare place and is told as such', () => {
  const sim = make(), S = sim._S, p = join(sim), log = deeds(S), node = S.wilds.nodes.find((n) => n.oath === 'oath-07');
  S.place(p, node.x + 1, node.z, 'test');
  node.uses = 1;
  send(sim, p, { t: 'interact', id: node.id }); run(sim, 1);
  assert.equal(node.pub.stage, 'spent');
  assert.equal(log.length, 0, 'gathering is no offence');
  wilds.give(S, p, 'seed-bundle', 1);
  send(sim, p, { t: 'interact', id: node.id });
  assert.equal(node.pub.stage, 'full');
  assert.equal(wilds.count(p, 'seed-bundle'), 0);
  assert.deepEqual(log.map((d) => [d.kind, d.oath]), [['restore', 'oath-07']]);
});

test('skittish game runs from a runner, lets a soft step closer, and never fights', () => {
  const sim = make(), S = sim._S, p = join(sim), herd = S.wilds.herds.find((h) => h.def.temper === 'skittish');
  p.invuln = true; p.invulnUntil = Infinity;
  S.place(p, herd.x + 60, herd.z, 'test'); run(sim, 2);
  const m = herd.slots.find((s) => s.m).m;
  p.anim = 'walk'; S.place(p, m.x + 13, m.z, 'test'); run(sim, 0.6);
  assert.ok(!(m.fleeUntil > S.t), 'a quiet approach is not noticed at 13 m');
  p.anim = 'run'; run(sim, 0.8);
  assert.ok(m.fleeUntil > S.t);
  const d0 = Math.hypot(m.x - p.x, m.z - p.z); run(sim, 3);
  assert.ok(Math.hypot(m.x - p.x, m.z - p.z) > d0 + 10);
  assert.ok(m.y > waterLevelAt(m.x, m.z) && !S.inSafe(m.x, m.z));
  dealDamage(S, p, m, 5, null, 'test'); run(sim, 2);
  assert.notEqual(m.state, 'chase');
  assert.equal(m.tgt, null);
});

test('stubborn game ignores passers-by and turns on whoever strikes it', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-09'), herd = S.wilds.herds.find((h) => h.def.temper === 'stubborn');
  S.place(p, herd.x + 3, herd.z, 'test'); run(sim, 1); S.place(p, herd.x + 200, herd.z, 'test'); run(sim, 2);
  const m = herd.slots.find((s) => s.m).m;
  S.place(p, m.x + 2, m.z, 'test'); run(sim, 5);
  assert.equal(m.state, 'idle');
  dealDamage(S, p, m, 1, null, 'test');
  assert.equal(m.state, 'chase');
  const hp = p.hp; run(sim, 4);
  assert.ok(p.hp < hp || m.anim === 'attack');
});

test('a kill leaves a carcass whose shares belong to the hunters', () => {
  const sim = make(), S = sim._S, a = join(sim), b = join(sim, 'oath-07', null, 'p2'), c = join(sim, 'oath-05', null, 'p3');
  sim.handle('p1', { t: 'party', op: 'invite', target: 'p2' }); sim.handle('p2', { t: 'party', op: 'accept', from: 'p1' });
  assert.ok(a.party && a.party === b.party);
  const herd = S.wilds.herds.find((h) => h.oath === 'oath-09');
  for (const q of [a, b, c]) S.place(q, herd.x + 60, herd.z, 'test');
  const gold = a.gold, slots = a.inventory.length;
  const m = hunt(sim, a, 'oath-09');
  const e = m.carcass;
  assert.ok(S.ents.has(e.id) && e.pub.obj === 'carcass');
  assert.equal(a.gold, gold); assert.equal(a.inventory.length, slots, 'animals carry no loot');
  for (const q of [a, b, c]) { S.place(q, e.x + 1, e.z, 'test'); send(sim, q, { t: 'interact', id: e.id }); }
  assert.equal(wilds.count(a, 'meat'), m.def.archetype === 'stag' ? 3 : wilds.count(a, 'meat'));
  assert.ok(wilds.count(a, 'meat') > 0 && wilds.count(b, 'meat') === wilds.count(a, 'meat'));
  assert.equal(wilds.count(c, 'meat'), 0, 'a stranger has no share');
  assert.ok(!S.ents.has(e.id), 'nothing is left once every share is taken');
  assert.equal(Math.ceil(a.wilds.quota['oath-09']), 1);
  assert.equal(b.wilds.quota['oath-09'], undefined, 'a companion who struck no blow is not counted');
});

test('hostile beasts leave a carcass too, without touching the quota, and carcasses do not linger', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-05');
  const m = S.mobs.find((x) => x.def.id === 'shale-boar');
  S.place(p, m.x + 2, m.z, 'test'); m.hp = 1;
  dealDamage(S, p, m, 50, null, 'test');
  assert.ok(S.ents.has(m.carcass.id));
  assert.deepEqual(p.wilds.quota, {});
  p.invuln = true; p.invulnUntil = Infinity;
  run(sim, 125);
  assert.ok(!S.ents.has(m.carcass.id) && !S.wilds.carcasses.length);
});

test('taking past the quota is announced once per animal, and the herds forgive with time', () => {
  const sim = make(), S = sim._S, p = join(sim), log = deeds(S);
  for (let i = 0; i < QUOTA; i++) hunt(sim, p, 'oath-09');
  // Some of the tally may have recovered while the herd was found again: top it up to the limit exactly.
  p.wilds.quota['oath-09'] = QUOTA;
  assert.deepEqual(log.filter((d) => d.kind === 'overhunt'), []);
  hunt(sim, p, 'oath-09');
  const over = log.filter((d) => d.kind === 'overhunt');
  assert.equal(over.length, 1);
  assert.equal(over[0].oath, 'oath-09');
  S.place(p, ...OATH_BY_ID['oath-09'].center, 'test');
  run(sim, 182);
  assert.equal(Math.ceil(p.wilds.quota['oath-09']), QUOTA);
  p.wilds.quota['oath-09'] = 0.001; run(sim, 2);
  assert.equal(p.wilds.quota['oath-09'], undefined);
});

test('crafting refuses without a station, skill, materials or room, and never spends on a refusal', () => {
  const sim = make(), S = sim._S, p = join(sim);
  const craft = (kind, n) => { send(sim, p, { t: 'wilds', op: 'craft', kind, n }); const t = texts(run(sim, 0.3), p.id); assert.ok(t.length, `${kind} answered in silence`); return t; };
  for (const bad of ['nope', 'constructor', '__proto__']) craft(bad);
  craft('camp-kit');
  assert.equal(wilds.count(p, 'camp-kit'), 0);
  for (const m of Object.keys(MATERIALS)) wilds.give(S, p, m, 50);
  const pouch = JSON.stringify(p.wilds.materials);
  craft('roast'); craft('ingot'); craft('attuned-weapon-1'); craft('feast');
  assert.equal(JSON.stringify(p.wilds.materials), pouch);
  craft('camp-kit', 2);
  assert.deepEqual([wilds.count(p, 'camp-kit'), wilds.count(p, 'timber'), wilds.count(p, 'fibre')], [52, 42, 42]);
  p.wilds.materials['camp-kit'] = MATERIAL_CAP;
  craft('camp-kit');
  assert.deepEqual([wilds.count(p, 'camp-kit'), wilds.count(p, 'timber')], [MATERIAL_CAP, 42]);
});

test('every recipe can actually be made in the world, into a valid 40-slot inventory', () => {
  const sim = make({ allowSpawnParam: true }), S = sim._S, p = join(sim);
  p.lvl = 20; p.wilds.xp.crafting = skillXpFor(SKILL_MAX);
  for (const o of OATHS) {
    // Raise a full camp in each realm in turn.
    if (p.camp.camps.length) sim.handle(p.id, { t: 'camp', op: 'dismantle' });
    run(sim, 1);
    const n = S.wilds.nodes.find((x) => x.oath === o.id);
    S.place(p, n.x, n.z, 'test'); p.chatTokens = 5;
    sim.handle(p.id, { t: 'chat', text: '/camp all' });
    p.combatUntil = 0;
    assert.equal(p.camp.camps[0]?.parts.length, Object.keys(STRUCTURES).length - 1, o.name);
    assert.equal(p.camp.camps[0].oath, o.id);
    for (const [id, r] of Object.entries(RECIPES)) {
      if (r.oath ? r.oath !== o.id : o.index > 1) continue;
      p.inventory = p.inventory.filter((i) => i.kind !== 'gear');
      for (const [m, k] of Object.entries(r.in)) wilds.give(S, p, m, k);
      const before = { inv: p.inventory.reduce((a, i) => a + i.qty, 0), lvl: p.equipment.weapon.lvl, mats: { ...p.wilds.materials } };
      p.combatUntil = 0;
      send(sim, p, { t: 'wilds', op: 'craft', kind: id, n: 1 });
      run(sim, 0.25);
      if (r.out.temper) assert.equal(p.equipment.weapon.lvl, before.lvl + 1, id);
      else if (r.out.mat) for (const [m, k] of Object.entries(r.out.mat)) assert.equal(p.wilds.materials[m], (before.mats[m] ?? 0) + k - (r.in[m] ?? 0), id);
      else assert.ok(p.inventory.reduce((a, i) => a + i.qty, 0) > before.inv, id);
      if (r.out.gear) { const g = p.inventory.at(-1); assert.ok(g.kind === 'gear' && g.slot === r.out.gear.slot && g.arsenal !== undefined && g.oath === (r.oath ?? p.oath), id); sim.handle(p.id, { t: 'equip', item: g.id }); assert.equal(p.equipment[g.slot].id, g.id); }
    }
  }
  // A full pack refuses gear and leaves the leather alone.
  p.inventory = Array.from({ length: 40 }, (_, i) => ({ id: `f${i}`, kind: 'gear', slot: 'head', name: 'x', rarity: 'common', lvl: 1, stats: {}, qty: 1 }));
  for (const m of ['leather', 'fibre', 'bone']) wilds.give(S, p, m, 20);
  const leather = wilds.count(p, 'leather');
  send(sim, p, { t: 'wilds', op: 'craft', kind: 'field-head' });
  assert.deepEqual([p.inventory.length, wilds.count(p, 'leather')], [40, leather]);
});

test('refined goods dropped by creatures count, and are spent after the pouch', () => {
  const sim = make(), S = sim._S, p = join(sim);
  addItem(p, makeMaterial(S.rng, 'oath-03', 3));
  wilds.give(S, p, 'res-3', 2);
  assert.equal(wilds.count(p, 'res-3'), 5);
  assert.equal(wilds.view(p, S).materials['res-3'], 5);
  assert.equal(wilds.spend(p, { 'res-3': 6 }), false);
  assert.equal(wilds.count(p, 'res-3'), 5);
  assert.equal(wilds.spend(p, { 'res-3': 4 }), true);
  assert.equal(p.inventory.find((i) => i.key === 'res-3').qty, 1);
  assert.equal(wilds.spend(p, { 'res-3': 1, timber: 1 }), false);
  assert.equal(wilds.spend(p, { 'res-3': 1 }), true);
  assert.equal(p.inventory.some((i) => i.key === 'res-3'), false);
});

test('a meal strengthens for its time and leaves no mark when it ends', () => {
  const sim = make(), S = sim._S, p = join(sim);
  const plain = { mhp: p.mhp, mmp: p.mmp, stats: { ...p.stats } };
  wilds.give(S, p, 'stew', 1); wilds.give(S, p, 'whet-kit', 1); wilds.give(S, p, 'salve', 1); wilds.give(S, p, 'timber', 1);
  send(sim, p, { t: 'wilds', op: 'eat', kind: 'timber' });
  assert.equal(wilds.count(p, 'timber'), 1);
  send(sim, p, { t: 'wilds', op: 'eat', kind: 'stew' });
  assert.ok(p.mhp > plain.mhp && p.stats.power > plain.stats.power && p.hp <= p.mhp);
  send(sim, p, { t: 'wilds', op: 'eat', kind: 'whet-kit' });
  const v = wilds.view(p, S);
  assert.equal(v.food.id, 'stew'); assert.equal(v.edge.id, 'whet-kit');
  p.hp = 40; p.st.push({ id: 'burn', until: S.t + 9e5, mag: 0, dps: 0, next: S.t + 9e5 });
  send(sim, p, { t: 'wilds', op: 'eat', kind: 'salve' });
  assert.ok(p.hp > 40 && !p.st.length);
  p.boons.food.until = p.boons.edge.until = S.t;
  run(sim, 1.1);
  assert.deepEqual({ mhp: p.mhp, mmp: p.mmp, stats: p.stats }, plain);
  assert.equal(wilds.view(p, S).food, null);
});

test('the pouch, skills, quota and meal survive a save; a damaged save is made whole', () => {
  let sim = make(), S = sim._S, p = join(sim);
  wilds.give(S, p, 'timber', 12); wilds.give(S, p, 'broth', 2);
  p.wilds.xp.gathering = 100; p.wilds.quota['oath-04'] = 2.5;
  send(sim, p, { t: 'wilds', op: 'eat', kind: 'broth' }); run(sim, 60);
  const saved = JSON.parse(JSON.stringify(sim.removePlayer('p1')));
  sim = make(); S = sim._S; p = join(sim, 'oath-09', saved);
  assert.equal(wilds.count(p, 'timber'), 12);
  assert.equal(p.wilds.xp.gathering, 100);
  assert.ok(p.wilds.quota['oath-04'] > 2);
  const left = p.boons.food.until - S.t;
  assert.ok(left > 10.9 * 60000 && left <= 11.1 * 60000);
  assert.deepEqual(JSON.parse(JSON.stringify(sim.serialize('p1'))).wilds.materials, saved.wilds.materials);

  const junk = [null, 7, 'x', [], { materials: 9, xp: [], quota: 'q', food: 3 }, {
    materials: { timber: -4, stone: 1e99, ore: NaN, fibre: '9', nope: 5, constructor: 2, __proto__: { herb: 3 } }, xp: { hunting: 'a', crafting: -3, gathering: Infinity },
    quota: { 'oath-01': -2, 'oath-02': 1e9, zzz: 4 }, food: { id: 'timber', left: 5 }, edge: { id: 'stew', left: 1e99 },
  }];
  for (const [i, w] of junk.entries()) {
    p = join(make(), 'oath-09', { ...saved, wilds: w });
    for (const n of Object.values(p.wilds.materials)) assert.ok(Number.isInteger(n) && n > 0 && n <= MATERIAL_CAP, `junk ${i}`);
    for (const n of Object.values(p.wilds.xp)) assert.ok(Number.isInteger(n) && n >= 0);
    assert.ok(Object.keys(p.wilds.materials).every((m) => Object.hasOwn(MATERIALS, m)));
    assert.ok(Number.isFinite(p.mhp) && p.mhp > 0);
    assert.equal(p.boons?.food, undefined); assert.equal(p.boons?.edge, undefined);
  }
  const old = { ...saved }; delete old.wilds; delete old.camp;
  assert.deepEqual(join(make(), 'oath-09', old).wilds.materials, {});
});

test('no strike, storm or summon treats a world object as a body', () => {
  const sim = make(), S = sim._S, p = join(sim), node = S.wilds.nodes.find((n) => n.oath === p.oath);
  S.place(p, node.x + 1.5, node.z, 'test');
  assert.equal(hostile(p, node), false); assert.equal(hostile(node, p), false);
  areaDamage(S, null, { world: true, amount: 500, element: 'fire', ability: 'world/meteor', max: 16 }, node.x, node.z, 6);
  dealDamage(S, null, node, 999, 'fire', 'world/x');
  assert.ok(node.alive && node.hp === 1 && S.ents.has(node.id));
  p.hp = p.mhp; p.lvl = 30;
  const hits = [];
  sim.handle(p.id, { t: 'target', id: node.id });
  for (const cls of Object.keys(CLASSES)) for (let slot = 0; slot < 6; slot++) {
    p.hotbar = join(sim, p.oath, null, `x-${cls}-${slot}`, cls).hotbar;
    sim.removePlayer(`x-${cls}-${slot}`);
    p.cds.fill(0); p.gcd = 0; p.mp = p.mmp = 9999; p.casting = null;
    sim.handle(p.id, validate({ t: 'cast', slot, target: node.id, aim: { x: node.x, y: node.y, z: node.z } }));
    hits.push(...run(sim, 3).filter((o) => o.msg.t === 'ev' && ['hit', 'death', 'status'].includes(o.msg.e.type) && (o.msg.e.dst ?? o.msg.e.id) === node.id));
  }
  assert.deepEqual(hits, []);
  assert.ok(node.alive && node.st.length === 0);
});

test('bots neither reach the wilds nor hunt the herds', () => {
  const sim = make({ bots: 6 }), S = sim._S, p = join(sim);
  run(sim, 30);
  const bots = [...S.players.values()].filter((q) => q.bot);
  assert.ok(bots.length > 0);
  for (const b of bots) { assert.equal(b.wilds, undefined); assert.equal(b.camp, undefined); assert.ok(!S.ents.get(b.tgt)?.wild); sim.handle(b.id, { t: 'wilds', op: 'gather', id: S.wilds.nodes[0].id }); }
  assert.ok(p.wilds);
});

test('leaving meals with a quartermaster is an act of aid, once in a while', () => {
  const sim = make(), S = sim._S, p = join(sim, 'oath-09'), log = deeds(S), npc = S.npcs.find((n) => n.oath === 'oath-09' && n.role === 'quartermaster');
  S.place(p, npc.x + 1, npc.z, 'test');
  assert.deepEqual(wilds.options(S, p, npc), []);
  wilds.give(S, p, 'roast', 2); wilds.give(S, p, 'dried-meat', 4);
  const [opt] = wilds.options(S, p, npc);
  assert.ok(opt.id.length <= 32);
  sim.handle(p.id, validate({ t: 'dialog', npc: npc.id, option: opt.id }));
  sim.handle(p.id, validate({ t: 'dialog', npc: npc.id, option: opt.id }));
  assert.deepEqual(log.map((d) => [d.kind, d.oath]), [['aid', 'oath-09']]);
  assert.equal(wilds.count(p, 'roast') + wilds.count(p, 'dried-meat'), 3);
});

test('QA commands exist offline only', () => {
  const off = make({ allowSpawnParam: true }), a = join(off);
  off.handle(a.id, { t: 'chat', text: '/give materials 5' });
  assert.equal(wilds.count(a, 'ore'), 5);
  off.handle(a.id, { t: 'chat', text: '/gather herb' });
  assert.ok(wilds.count(a, 'herb') > 5);
  const on = make(), b = join(on);
  on.handle(b.id, { t: 'chat', text: '/give materials 5' });
  assert.equal(wilds.count(b, 'ore'), 0);
});
