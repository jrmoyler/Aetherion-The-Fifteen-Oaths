// The unlock table against the systems that enforce it, and the things it opened for the first time (shared/sim/ladder.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { MAX_LEVEL, OATHS } from '../../shared/oaths.js';
import { UNLOCKS, UNLOCK_BY_ID, campsFor, ladder, nextLine, nextUnlocks, openedBetween, opens, spoken } from '../../shared/unlocks.js';
import { CAMP_MAX, MATERIALS, STRUCTURES, structureCost } from '../../shared/crafting.js';
import { ULT_UNLOCK_LEVEL } from '../../shared/ultimates.js';
import { ETERU_TIERS } from '../../shared/eteru/index.js';
import { foreignSlotsFor } from '../../shared/covenant.js';
import { riftTier } from '../../shared/sim/rifts.js';
import { ROAD } from '../../shared/sim/roads.js';
import { CREATURE_BY_ID } from '../../shared/creatures.js';
import { roadInfo } from '../../shared/terrain.js';
import { dealDamage, hostile } from '../../shared/sim/combat.js';
import * as camp from '../../shared/sim/camp.js';
import * as wilds from '../../shared/sim/wilds.js';
import { OLD_CAMP, WATCH, familiarOf } from '../../shared/sim/ladder.js';
import { validate } from '../lib/validate.js';

const DT = 1 / 20, HEX = 'ab'.repeat(16);
const make = () => createSim({ seed: 15015, bots: 0, firstEventMs: 1e12 });
const run = (sim, s) => { const out = []; for (let i = 0; i < Math.round(s / DT); i++) out.push(...sim.tick(DT)); return out; };
const join = (sim, lvl = 1, saved = null, oath = 'oath-09') => { sim.addPlayer('p1', { t: 'hello', name: 'Tester', oath, cls: 'ninja', token: HEX }, saved); const p = sim._S.players.get('p1'); if (lvl > p.lvl) p.lvl = lvl; return p; };
const send = (sim, p, m) => { const v = validate(m); assert.ok(v, JSON.stringify(m)); sim.handle(p.id, v); return run(sim, 0.3).filter((o) => o.to === p.id && o.msg.e?.type === 'system').map((o) => o.msg.e.text); };
/** A camp on fit ground with these parts, its materials given. */
function pitch(sim, p, parts = []) {
  const S = sim._S, [cx, cz] = OATHS[8].center;
  for (let i = 0; i < 4000; i++) {
    const a = i * 2.4, d = 130 + i * 0.4, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (camp.groundRefusal(S, x, z)) continue;
    S.place(p, x + 1, z, 'test'); p.combatUntil = 0; wilds.give(S, p, 'camp-kit', 1);
    send(sim, p, { t: 'camp', op: 'place', x, z, ry: 1 });
    break;
  }
  const rec = p.camp.camps.at(-1);
  for (const k of parts) { for (const [m, n] of Object.entries(structureCost(k, rec.oath))) wilds.give(S, p, m, n); send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind: k }); }
  return rec;
}
const at = (id) => UNLOCK_BY_ID[id].level;

test('the table is in order, front-loaded, and every window it opens has words', () => {
  assert.equal(new Set(UNLOCKS.map((u) => u.id)).size, UNLOCKS.length);
  const levels = [...new Set(UNLOCKS.map((u) => u.level))];
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
  for (let l = 2; l <= 8; l++) assert.ok(levels.includes(l), `level ${l} opens nothing`);
  const gaps = levels.slice(1).map((l, i) => l - levels[i]);
  assert.ok(Math.max(...gaps) <= 3, `longest gap ${Math.max(...gaps)}`);
  assert.equal(levels.at(-1), MAX_LEVEL);
  for (const u of UNLOCKS) for (const k of ['name', 'what', 'how']) assert.ok(u[k].length > 4 && u[k].length < 130, `${u.id} ${k}`);
});
test('no entry older than the table says another level than the system that opens it', () => {
  assert.equal(at('ultimate'), ULT_UNLOCK_LEVEL);
  for (const [id, tier] of [['cantrips', 'small'], ['workings', 'medium'], ['great', 'epic'], ['eteru-ult', 'ultimate']]) assert.equal(at(id), (ETERU_TIERS[tier] ?? ETERU_TIERS.find((t) => t.id === tier)).level, id);
  assert.equal(at('roads'), ROAD.minLvl);
  for (const [id, n] of [['foreign-2', 2], ['foreign-3', 3]]) { assert.equal(foreignSlotsFor(4, at(id) - 1), n - 1, id); assert.equal(foreignSlotsFor(4, at(id)), n, id); }
  for (const [id, n] of [['rift-3', 3], ['rift-5', 5], ['rift-8', 8], ['rift-10', 10]]) { assert.equal(riftTier(at(id)), n); assert.equal(riftTier(at(id) - 1), n - 1); }
  for (const id of ['banner', 'lanterns', 'garden', 'trophy']) assert.equal(STRUCTURES[id].lvl, at(id), id);
  for (const [id, s] of Object.entries(STRUCTURES)) if (s.lvl) assert.ok(UNLOCK_BY_ID[id], `${id} is locked and not on the ladder`);
});
test('the ladder says done, next and how far, and keeps its secret until it is earned', () => {
  const rows = ladder(6), next = rows.filter((r) => r.state === 'next');
  assert.ok(rows.filter((r) => r.state === 'open').every((r) => r.level <= 6 && r.togo === 0));
  assert.deepEqual(next.map((r) => [r.id, r.togo]), [['rift-3', 1]]);
  assert.match(nextLine(1), /^Next: A familiar at level 2$/); assert.equal(nextLine(30), ''); assert.deepEqual(nextUnlocks(30), []);
  assert.notEqual(rows.at(-1).name, UNLOCK_BY_ID['old-camp'].name); assert.equal(ladder(30).at(-1).name, UNLOCK_BY_ID['old-camp'].name);
  assert.doesNotMatch(nextLine(29), /old camp/i);
  assert.deepEqual(openedBetween(3, 5).map((u) => u.id), ['home', 'banner', 'lanterns']);
  for (const bad of [undefined, null, NaN, 'x', -4]) { assert.equal(opens('familiar', bad), false); assert.equal(ladder(bad).length, UNLOCKS.length); }
  assert.equal(opens('constructor', 30), false); assert.ok(spoken(UNLOCKS[0], 0).name);
});
test('camp pieces wait for their level when raised, and never when a camp is loaded', () => {
  const sim = make(), p = join(sim), rec = pitch(sim, p, ['fire', 'banner']);
  assert.deepEqual(rec.parts, ['fire']);
  const timber = wilds.count(p, 'timber');
  assert.match(send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind: 'banner' }).join(), /level 4/); assert.equal(wilds.count(p, 'timber'), timber, 'nothing was spent');
  p.lvl = 4; send(sim, p, { t: 'camp', op: 'upgrade', id: rec.id, kind: 'banner' }); assert.deepEqual(rec.parts, ['fire', 'banner']);
  const saved = sim.serialize('p1'); saved.lvl = 1;
  const again = make(); assert.deepEqual(join(again, 1, saved).camp.camps[0].parts, ['fire', 'banner']);
});
test('the herb bed gives to one who rests, once a while', () => {
  const sim = make(), p = join(sim, 10), rec = pitch(sim, p, ['fire', 'shelter', 'garden']), had = wilds.count(p, 'herb');
  send(sim, p, { t: 'camp', op: 'rest', id: rec.id }); assert.equal(wilds.count(p, 'herb'), had);
  sim._S.t += camp.GARDEN_MS; send(sim, p, { t: 'camp', op: 'rest', id: rec.id }); assert.equal(wilds.count(p, 'herb'), had + camp.GARDEN_HERBS);
  sim._S.t += 60000; send(sim, p, { t: 'camp', op: 'rest', id: rec.id }); assert.equal(wilds.count(p, 'herb'), had + camp.GARDEN_HERBS);
});
test('a fourth camp from its level, and it stays', () => {
  assert.equal(campsFor(at('camp-4') - 1, CAMP_MAX), CAMP_MAX); assert.equal(campsFor(at('camp-4'), CAMP_MAX), CAMP_MAX + 1);
  const sim = make(), p = join(sim, 27); for (let i = 0; i < 5; i++) pitch(sim, p); assert.equal(p.camp.camps.length, 4);
  const saved = sim.serialize('p1'); assert.equal(join(make(), 1, saved).camp.camps.length, 4);
});
test('the familiar: in its Oath\'s element, harmless and unharmed, home on request, gone with its traveller', () => {
  const sim = make(), S = sim._S, p = join(sim); run(sim, 2); assert.equal(p.ladder.pet, null);
  p.lvl = 2; run(sim, 2); const e = p.ladder.pet; assert.ok(e && S.ents.has(e.id)); assert.equal(CREATURE_BY_ID[e.model].id, e.model); assert.equal(e.element, p.element);
  assert.equal(S.mobs.includes(e), false); assert.equal(p.pets.length, 0); assert.equal(hostile(e, { ...e, team: 2 }) || hostile({ ...e, team: 2 }, e), false, 'it stops no blow meant for another'); assert.equal(dealDamage(S, null, e, 500, null, 'test'), 0); assert.ok(e.alive);
  S.place(p, p.x + 12, p.z, 'test'); run(sim, 4); assert.ok(Math.hypot(e.x - p.x, e.z - p.z) < 4.5, 'it keeps up');
  send(sim, p, { t: 'ladder', op: 'familiar', option: 'home' }); assert.equal(S.ents.has(e.id), false);
  assert.equal(sim.serialize('p1').ladder.familiar.home, true);
  send(sim, p, { t: 'ladder', op: 'familiar', option: 'walk' }); run(sim, 1); const small = p.ladder.pet.pub.sc;
  p.lvl = 16; run(sim, 1); assert.ok(p.ladder.pet.pub.sc > small, 'it has grown');
  send(sim, p, { t: 'ladder', op: 'familiar', option: 'shape', oath: 'oath-02' }); assert.equal(familiarOf(p).oath, p.oath);
  p.lvl = 24; send(sim, p, { t: 'ladder', op: 'familiar', option: 'shape', oath: 'oath-02' }); assert.equal(familiarOf(p).oath, p.oath, 'not before its shrine is attuned');
  p.discovered.add('oath-02'); send(sim, p, { t: 'ladder', op: 'familiar', option: 'shape', oath: 'oath-02' }); assert.equal(familiarOf(p).oath, 'oath-02');
  const fam = p.ladder.pet.id; sim.removePlayer('p1'); assert.equal(S.ents.has(fam), false);
});
test('grown, it walks to what can be gathered while its traveller stands still', () => {
  const sim = make(), S = sim._S, p = join(sim, 16), node = S.wilds.nodes.find((n) => n.oath === p.oath && !S.inSafe(n.x + 9, n.z) && wilds.openGround(n.x + 9, n.z));
  S.place(p, node.x + 9, node.z, 'test'); run(sim, 8);
  assert.ok(S.wilds.nodes.some((n) => n.uses > 0 && Math.hypot(n.x - p.ladder.pet.x, n.z - p.ladder.pet.z) < 2.2));
});
test('the night watch: refused early, three waves, paid in materials, marked on the trophy post', () => {
  const sim = make(), S = sim._S, p = join(sim, 17), rec = pitch(sim, p, ['fire', 'shelter', 'rack', 'bench', 'trophy']);
  assert.ok(rec.parts.includes('trophy')); const site = S.campsites.get('p1')[0]; assert.equal(site.e.pub.marks, 0);
  send(sim, p, { t: 'ladder', op: 'watch', id: rec.id }); assert.equal(p.ladder.stand, null);
  p.lvl = 18; send(sim, p, { t: 'ladder', op: 'watch', id: rec.id }); assert.ok(p.ladder.stand);
  const gold = p.gold, ore = wilds.count(p, 'ore'); let waves = 0;
  for (let i = 0; i < 400 && p.ladder.stand; i++) { p.hp = p.mhp; run(sim, 0.5); for (const m of p.ladder.stand?.mobs ?? []) if (m.alive) { waves = p.ladder.stand.wave; m.hp = 1; dealDamage(S, p, m, 50, null, 'test'); } }
  assert.equal(waves, WATCH.waves.length); assert.equal(p.ladder.watch, 1); assert.equal(wilds.count(p, 'ore'), ore + WATCH.pay.ore); assert.ok(p.gold >= gold);
  run(sim, 1); assert.equal(site.e.pub.marks, 1);
  p.combatUntil = 0; assert.match(send(sim, p, { t: 'ladder', op: 'watch', id: rec.id }).join(), /quiet/);
  assert.equal(sim.serialize('p1').ladder.watch, 1);
  const back = make(), q = join(back, 1, sim.serialize('p1')); assert.ok(q.ladder.watchAt - back._S.t > WATCH.again * 0.9, 'leaving and coming back does not shorten the quiet');
});
test('leaving the fire ends a watch and takes its creatures away', () => {
  const sim = make(), S = sim._S, p = join(sim, 18), rec = pitch(sim, p, ['fire']);
  send(sim, p, { t: 'ladder', op: 'watch', id: rec.id }); run(sim, 5); const mobs = [...p.ladder.stand.mobs]; assert.equal(mobs.length, 2);
  S.place(p, p.x + 120, p.z, 'test'); for (let i = 0; i < 40 && p.ladder.stand; i++) { p.hp = p.mhp; run(sim, 0.5); }
  assert.equal(p.ladder.stand, null); assert.ok(mobs.every((m) => !S.ents.has(m.id)));
});
test('the old camp stands cold and far from every road until a traveller of the last level finds it', () => {
  const sim = make(), S = sim._S, p = join(sim, 29), old = S.ents.get('old-camp');
  assert.ok(roadInfo(OLD_CAMP.x, OLD_CAMP.z).d > 200); assert.ok(S.sanctuaries.every((s) => Math.hypot(s.center[0] - OLD_CAMP.x, s.center[1] - OLD_CAMP.z) > 200)); assert.ok(wilds.openGround(OLD_CAMP.x, OLD_CAMP.z) != null);
  S.place(p, OLD_CAMP.x + 3, OLD_CAMP.z, 'test'); run(sim, 2); assert.equal(p.ladder.found, false); assert.equal(old.pub.parts.includes('fire'), false); assert.equal(camp.stationNear(S, p, 'fire'), false);
  p.lvl = 30; run(sim, 2); assert.equal(p.ladder.found, true); assert.ok(old.pub.parts.includes('fire')); assert.ok(camp.stationNear(S, p, 'fire'));
  send(sim, p, { t: 'camp', op: 'dismantle', id: 'old-camp' }); assert.ok(S.ents.has('old-camp'));
  const again = make(); assert.equal(join(again, 1, sim.serialize('p1')).ladder.found, true);
});
test('an old save is owed one telling of everything it holds; a new one and a told one are not', () => {
  const sim = make(), p = join(sim, 14); const saved = sim.serialize('p1'); delete saved.ladder;
  const s2 = make(), q = join(s2, 1, saved); assert.equal(q.ladder.told, 0); assert.ok(opens('great', 15) && !opens('great', q.lvl));
  send(s2, q, { t: 'ladder', op: 'seen' }); assert.equal(q.ladder.told, 14); assert.equal(join(make(), 1, s2.serialize('p1')).ladder.told, 14);
  assert.equal(join(make()).ladder.told, 1);
  for (const bad of [null, 7, 'x', [], { told: 'a', familiar: 3, watch: -2, found: 'yes' }, { told: 99, familiar: { oath: 'nope', home: 1 } }]) { const r = join(make(), 1, { ...saved, ladder: bad }); assert.ok(r.ladder.told <= 14); assert.equal(r.ladder.found, false); assert.equal(r.ladder.oath, null); }
});
test('everything the watch pays is a material, and so is every price on the ladder', () => {
  for (const m of Object.keys(WATCH.pay)) assert.ok(m === 'raw' || MATERIALS[m]);
  for (const id of ['banner', 'lanterns', 'garden', 'trophy']) for (const m of Object.keys(STRUCTURES[id].cost)) assert.ok(MATERIALS[m]);
});
