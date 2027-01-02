// What each Oath runs on (shared/oath-costs.js, sim/upkeep.js), a technique put to work (sim/arts.js) and two Oaths on a bar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, OATH_BY_ID } from '../../shared/oaths.js';
import { COSTS, DRY, workText } from '../../shared/oath-costs.js';
import { ABILITY_BY_ID, ABILITIES_BY_OATH } from '../../shared/abilities.js';
import { elementOf } from '../../shared/ability-elements.js';
import { MAX_ACTIVE_OATHS, oathOfAbility, tooManyOaths } from '../../shared/covenant.js';
import { pay, exposed, fed } from '../../shared/sim/upkeep.js';
import { atWork } from '../../shared/sim/arts.js';
import { blast } from '../../shared/sim/property.js';
import { batchPlan } from '../../shared/trades.js';
import { setUses } from '../../shared/sim/wilds.js';

const DT = 1 / 20, OPEN = { seed: 15015, bots: 0, firstEventMs: 1e12 };
function enter(oath, saved = null, sim = createSim(OPEN)) {
  sim.addPlayer('p1', { t: 'hello', name: 'Tester', oath, cls: 'sorcerer', token: 'ab'.repeat(16) }, saved);
  const S = sim._S, p = S.players.get('p1'); return { sim, S, p, run: (s) => { for (let t = 0; t < s; t += DT) sim.tick(DT); } };
}
const quiet = ({ S, p }) => { p.combatUntil = 0; p.tgt = null; p.casting = null; p.gcd = 0; p.cds.fill(0); p.mp = p.mmp ?? 999; S.t += 1000; };

test('fifteen Oaths, each with something of its own to run on, and a price no larger than a tenth of a fight', () => {
  assert.equal(Object.keys(COSTS).length, 15); assert.equal(new Set(Object.values(COSTS).map((c) => c.name)).size, 15);
  for (const o of OATHS) { const c = COSTS[o.id]; assert.ok(c.max >= 3 && c.max <= 6 && c.every >= 3 && c.every <= 8 && DRY[c.dry], o.id); assert.ok(c.text.length < 230 && !/[—–]/.test(c.text)); }
  assert.ok(DRY.bare <= .1 && DRY.weak <= .1 && DRY.slow <= .15 && DRY.own <= .02);
});
for (const o of OATHS) test(`${o.name}: techniques draw on it, none is ever refused, and it comes back by itself`, () => {
  const s = enter(o.id), { S, p } = s, c = COSTS[o.id], you = () => S.youState(p).cost; assert.deepEqual(you(), { label: c.name, n: c.max, max: c.max });
  const ab = p.hotbar[1];
  for (let k = 0; k < c.max; k++) { const hp = p.hp, mp = p.mp; assert.equal(pay(S, p, ab, 1), 1); assert.equal(p.hp, hp); assert.equal(p.mp, mp); }
  assert.equal(you().n, 0); assert.equal(exposed(S, p), 1);
  p.cds[1] = S.t + 10000; const hp = p.hp, mp = p.mp, worth = pay(S, p, ab, 1), paid = { bare: exposed(S, p) > 1, dear: p.mp < mp, slow: p.cds[1] > S.t + 10000, weak: worth < 1, own: p.hp < hp };
  assert.deepEqual(Object.keys(paid).filter((k) => paid[k]), [c.dry], 'its own price and no other');
  quiet(s); assert.ok(p.hotbar[1]); S.castFor(p, { slot: 1, aim: { x: p.x + 4, z: p.z } }); assert.ok(p.cds[1] > S.t, 'run dry, it still goes off');
  s.run(c.every * c.max + 6); assert.equal(you().n, c.max);
});
test('what brings each one back sooner does, and a save knows nothing of it', () => {
  const nature = enter('oath-07'); for (let k = 0; k < 5; k++) pay(nature.S, nature.p, nature.p.hotbar[1], 1); fed(nature.p); fed(nature.p); assert.equal(nature.p.cost.n, 1);
  const storm = enter('oath-03'); for (let k = 0; k < 5; k++) pay(storm.S, storm.p, storm.p.hotbar[1], 1); storm.run(3); const still = storm.p.cost.n; assert.ok(still > 1);
  const kept = JSON.parse(JSON.stringify(storm.S.serialize(storm.p))); assert.ok(!('cost' in kept)); assert.equal(enter('oath-03', kept).S.youState(enter('oath-03', { ...kept, cost: 'junk' }).p).cost.n, 5);
  const blood = enter('oath-12'); blood.p.hp = blood.p.mhp * .2; blood.p.cost = undefined; for (let k = 0; k < 9; k++) pay(blood.S, blood.p, blood.p.hotbar[1], 1); assert.equal(blood.p.hp, blood.p.mhp * .2, 'never the last of it');
});

// ---------- a technique put to work
test('every technique there is has a land to work in, and its page can say so', () => {
  for (const a of Object.values(ABILITY_BY_ID)) assert.ok(OATHS.some((o) => o.element === elementOf(a)), a.id);
  assert.match(workText('the Kiln Oath'), /gathering place.*broken thing.*trade bench.*proving ground/);
});
test('a gathering place of its own element answers a technique once, and another element not at all', () => {
  const s = enter('oath-01'), { S, p } = s, n = S.wilds.nodes.find((e) => e.pub.oath === 'oath-01'), other = S.wilds.nodes.find((e) => e.pub.oath === 'oath-04');
  setUses(S, n, 0); setUses(S, other, 0);
  S.place(p, other.x + 1, other.z, 'test'); atWork(S, p, 'fire', null, null); assert.equal(other.uses, 0);
  S.place(p, n.x + 1, n.z, 'test'); p.combatUntil = S.t + 5000; atWork(S, p, 'fire', null, null); assert.equal(n.uses, 0, 'not in a fight');
  quiet(s); const own = p.hotbar.findIndex((a, i) => i && i < 5 && elementOf(a, p) === 'fire'); S.castFor(p, { slot: own, aim: { x: n.x, z: n.z } }); s.run(2); assert.equal(n.uses, 1);
  quiet(s); atWork(S, p, 'fire', null, null); assert.equal(n.uses, 1, 'the rest is for hands');
});
test('a broken thing is mended one round by a technique, whose own blow then spares it; a wrecker is not a mender', () => {
  const s = enter('oath-01'), { S, p } = s, town = S.property.towns.find((t) => t.oath === 'oath-01'), e = town.list[0], stock = JSON.stringify(p.wilds.materials), gold = p.gold;
  blast(S, null, e.x, e.z, .5, 99, null); assert.equal(e.pub.stage, 'broken');
  S.place(p, e.x + 2, e.z, 'test'); quiet(s); atWork(S, p, 'fire', null, null); assert.equal(e.pub.stage, 'cracked');
  blast(S, p, e.x, e.z, .5, 99, 'fire', 'x'); assert.equal(e.pub.stage, 'cracked', 'the same technique does not undo it');
  atWork(S, p, 'fire', null, null); assert.equal(e.pub.stage, 'cracked', 'one round and no more');
  assert.equal(JSON.stringify(p.wilds.materials), stock); assert.equal(p.gold, gold);
  S.t += 4000; blast(S, p, e.x, e.z, .5, 99, 'fire', 'x'); assert.equal(e.pub.stage, 'broken'); atWork(S, p, 'fire', null, null); assert.equal(e.pub.stage, 'broken');
});
for (const oath of OATHS.map((o) => o.id)) test(`${OATH_BY_ID[oath].name}: one right step at the proving ground, once`, () => {
  const s = enter(oath), { S, p } = s, n = S.npcs.find((k) => k.oath === oath && k.role === 'trainer'), y = S.rites.yards.get(oath), el = OATH_BY_ID[oath].element;
  S.place(p, n.x + 1, n.z, 'test'); S.handle('p1', { t: 'dialog', npc: n.id, option: 'rite-work' }); assert.ok(p.rite);
  const left = () => p.rite.left ?? (p.rite.todo?.length ?? 4 - p.rite.step), before = left();
  atWork(S, p, el, null, null); assert.equal(left(), before, 'not from the town');
  S.place(p, y.store.x + 1, y.store.z, 'test'); atWork(S, p, el, null, null); assert.equal(left(), before - 1); assert.equal(p.rite.tries, 0);
  atWork(S, p, el, null, null); assert.equal(left(), before - 1, 'once');
});

test('at the trade bench a technique of the realm answers the middle step of a batch, and leaves the other two to hands', () => {
  for (const o of OATHS) {
    const s = enter(o.id), { S, p } = s, y = S.homes.yards.find((e) => e.oath === o.id), say = (m) => { S.t += 1000; S.handle('p1', { t: 'home', ...m }); };
    S.place(p, y.x + 2, y.z, 'test'); quiet(s); say({ op: 'begin' }); assert.equal(p.home.job?.step, 0, o.id); atWork(S, p, o.element, null, null); assert.equal(p.home.job.step, 0, 'the stock is chosen by eye');
    say({ op: 'lot', n: batchPlan(o.id, p.home.job.seed).sound }); assert.equal(p.home.job.step, 1);
    atWork(S, p, OATHS[o.index % 15].element, null, null); assert.equal(p.home.job.step, 1, 'not by another element');
    S.place(p, y.x + 40, y.z, 'test'); atWork(S, p, o.element, null, null); assert.equal(p.home.job.step, 1, 'not from afar');
    S.place(p, y.x + 2, y.z, 'test'); atWork(S, p, o.element, null, null); assert.equal(p.home.job.step, 2); atWork(S, p, o.element, null, null); assert.equal(p.home.job.step, 2, 'nor the label');
  }
});

// ---------- two Oaths
test('a bar set from now on works two Oaths; a bar that already mixes more keeps what it has', () => {
  const [own, a, b] = ['oath-07', 'oath-01', 'oath-04'], of = (o, k) => ABILITIES_BY_OATH[o][k].id, home = ABILITIES_BY_OATH[own].slice(0, 5).map((x) => x.id);
  assert.equal(MAX_ACTIVE_OATHS, 2); assert.equal(oathOfAbility(of(a, 0)), a);
  assert.equal(tooManyOaths(own, [of(a, 0), of(a, 1), home[2], home[3], home[4]]), false);
  const mixed = [of(a, 0), of(b, 0), home[2], home[3], home[4]]; assert.equal(tooManyOaths(own, mixed, home), true);
  assert.equal(tooManyOaths(own, [of(b, 0), of(a, 0), home[2], home[3], home[4]], mixed), false, 'an old bar may be put in another order');
  const s = enter(own), { S, p } = s; p.lvl = 20; p.covenant.attune[own] = 2000; p.covenant.learned.push(of(a, 0), of(b, 0), of(a, 1)); const bar = p.hotbar.slice(1).map((x) => x.id), two = [of(a, 0), of(b, 0), ...bar.slice(2)];
  quiet(s); S.handle('p1', { t: 'loadout', ids: two }); assert.deepEqual(p.hotbar.slice(1).map((x) => x.id), bar);
  quiet(s); S.handle('p1', { t: 'loadout', ids: [of(a, 0), of(a, 1), ...bar.slice(2)] }); assert.equal(p.hotbar[2].id, of(a, 1));
  p.hotbar = [p.hotbar[0], ...two.map((id, i) => (i < 2 ? { ...p.hotbar[1], id } : p.hotbar[i + 1]))];
  quiet(s); S.handle('p1', { t: 'loadout', ids: [two[1], two[0], ...two.slice(2)] }); assert.equal(p.hotbar[1].id, two[1]); assert.equal(p.hotbar[2].id, two[0]);
});
