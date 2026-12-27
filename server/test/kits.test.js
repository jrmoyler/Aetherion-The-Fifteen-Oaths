// Thirty heroes, thirty ways to fight: no two bars alike, a rule of its own for each, and every rule doing what its one
// sentence says. The balance contract across bosses is in kits-balance.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import { dealDamage, processDelayed } from '../../shared/sim/combat.js';
import { OATHS } from '../../shared/oaths.js';
import { hotbarFor, ABILITIES_BY_OATH } from '../../shared/abilities.js';
import { IDENTITY, identityOf } from '../../shared/oath-identity.js';
import { barPrint, onFirstBar, BAR_VERSION } from '../../shared/sim/loadout.js';
import { PERKS, checkPurchase, buyPerk, restoreMastery } from '../../shared/sim/mastery.js';

const CLS = ['ninja', 'sorcerer'], DT = 0.05;
const heroes = OATHS.flatMap((o) => CLS.map((cls) => ({ oath: o.id, cls, bar: hotbarFor(o.id, cls).slice(1) })));

test('no two heroes share a bar, and two heroes of one Oath share at most two techniques', () => {
  for (const [i, a] of heroes.entries()) for (const b of heroes.slice(i + 1)) {
    const shared = a.bar.filter((x) => b.bar.some((y) => y.id === x.id)).length;
    assert.ok(shared <= 2, `${a.oath} ${a.cls} and ${b.oath} ${b.cls} share ${shared}`);
  }
});

test('damage, cost and recharge belong to the technique, not to the key', () => {
  for (let slot = 0; slot < 5; slot++) for (const k of ['damage', 'mana', 'cooldown'])
    assert.ok(new Set(heroes.map((x) => x.bar[slot][k])).size >= 5, `key ${slot + 1} has the same ${k} for nearly everyone`);
  assert.equal(new Set(heroes.map((x) => x.bar.map((a) => `${a.damage}/${a.mana}/${a.cooldown}`).join())).size, 30);
  for (const { oath, cls, bar } of heroes) {
    assert.ok(new Set(bar.map((a) => a.cooldown)).size >= 4, `${oath} ${cls} has a rhythm`);
    assert.ok(new Set(bar.map((a) => a.shape)).size >= 2, `${oath} ${cls} asks for more than one kind of aim`);
    assert.ok(bar.every((a) => a.mana > 0 && a.cooldown >= 3), `${oath} ${cls}`);
  }
});

test('every hero has a rule of its own, said in one breath with true words for the keys', () => {
  const all = OATHS.flatMap((o) => CLS.map((c) => identityOf(o.id, c)));
  assert.equal(new Set(all.map((r) => r.name)).size, 30); assert.equal(new Set(all.map((r) => r.rule)).size, 30);
  for (const r of all) {
    assert.ok(r.rule.length > 40 && r.rule.length <= 175, `${r.name}: ${r.rule.length}`);
    assert.ok(!/undefined|NaN/.test(r.rule + r.cut + r.tech), r.name);
    assert.ok(r.cut || r.tech, r.name);
  }
  assert.equal(Object.keys(IDENTITY).length, 15);
});

// ------------------------------------------------------------------------------------------------ the rules at work
function stage(oath, cls, { foes = 1, dist = 3, gap = 2, saved = null } = {}) {
  const sim = createSim({ seed: 5, bots: 0, campsPerRegion: 0, firstEventMs: 1e9 }), S = sim._S;
  sim.addPlayer('h', { t: 'hello', name: 'Hero', oath, cls }, saved && { oath, cls, ...saved });
  const p = S.players.get('h'), s = S.sanctuaries.find((x) => x.oathId === oath);
  for (let a = 0; a < 6.28; a += 0.1) { const x = s.center[0] + Math.cos(a) * 178, z = s.center[1] + Math.sin(a) * 178; if (S.groundY(x, z) > 1 && !S.mobs.some((m) => Math.hypot(m.x - x, m.z - z) < 60)) { S.place(p, x, z, 'travel'); break; } }
  p.ry = 0; p.stats.crit = 0; p.invuln = true; p.invulnUntil = Infinity;
  const mobs = Array.from({ length: foes }, (_, i) => { const m = createMob(S, 'reef-serpent', p.x + i * gap, p.z + dist, 5, { fields: { respawnMs: 0, temp: true } }); Object.assign(m, { mhp: 1e5, hp: 1e5, dmg: 0, speed: 0, armor: 0, element: null, stunnedForTest: true }); return m; });
  const hits = [];
  const ev = S.ev; S.ev = function (e, ...r) { if (e.type === 'hit' && e.src === 'h') hits.push(e); return ev.call(this, e, ...r); };
  const w = { sim, S, p, foe: mobs[0], mobs, hits,
    /** One blow, as a cast would deliver it; the die is held still. */
    blow(kind, dst = mobs[0], { id = 'test/one', base = 40, cast } = {}) {
      S.t += 500; const from = hits.length;
      const n = dealDamage(S, p, dst, base, null, kind === 'cut' ? 'basic/x' : id, { noCrit: true, noStatus: true, cast: kind === 'cut' ? undefined : cast ?? { mul: 1, tag: null, hits: 0, done: null, radius: 3 } });
      return { n, tag: hits[from]?.rx ?? null };
    },
    wait(seconds) { for (let i = 0; i < seconds / DT; i++) { S.t += DT * 1000; processDelayed(S); } },
    cast(slot, target = mobs[0]) { p.cds.fill(0); p.gcd = 0; p.mp = p.mmp; p.casting = null; sim.handle('h', { t: 'cast', slot, target: target.id, aim: { x: target.x, z: target.z }, dir: { x: 0, z: 1 } }); },
    run(seconds) { for (let i = 0; i < seconds / DT; i++) sim.tick(DT); } };
  return w;
}
const mean = (f, n = 12) => { let s = 0; for (let i = 0; i < n; i++) s += f(i); return s / n; };

test('Fire: Embers are set off by a technique; the third technique detonates and reaches the neighbours', () => {
  let w = stage('oath-01', 'ninja');
  const bare = mean(() => w.blow('tech').n);
  for (let i = 0; i < 7; i++) w.blow('cut');
  const lit = w.blow('tech');
  assert.equal(lit.tag, 'Embers x5'); assert.ok(lit.n > bare * 1.6);
  assert.equal(w.blow('tech').tag, null, 'spent');
  w = stage('oath-01', 'sorcerer', { foes: 2 });
  assert.equal(w.blow('tech').tag, null); assert.equal(w.blow('tech').tag, null); assert.equal(w.blow('tech').tag, 'Detonation');
  w.wait(0.3); assert.ok(w.hits.some((h) => h.dst === w.mobs[1].id), 'the blast takes the one beside it');
});

test('Frost: ninja freezes then cuts the ice; sorcerer freezes with one technique and shatters with the next', () => {
  let w = stage('oath-02', 'ninja');
  assert.equal(w.blow('cut').tag, null); w.blow('tech'); assert.equal(w.blow('cut').tag, 'Shatter'); assert.equal(w.blow('cut').tag, null);
  w = stage('oath-02', 'sorcerer');
  assert.equal(w.blow('tech').tag, null); assert.equal(w.blow('cut').tag, null); assert.equal(w.blow('tech').tag, 'Shatter'); assert.equal(w.blow('tech').tag, null);
});

test('Storm: every third cut arcs to the crowd; Static leaps through everyone already marked', () => {
  let w = stage('oath-03', 'ninja', { foes: 4 });
  w.blow('cut'); w.blow('cut'); w.blow('cut'); w.wait(0.3);
  assert.deepEqual([1, 2, 3].map((i) => w.hits.filter((h) => h.dst === w.mobs[i].id).length), [1, 1, 1]);
  w = stage('oath-03', 'sorcerer', { foes: 4 });
  for (const m of w.mobs) w.blow('tech', m); w.wait(0.3); w.hits.length = 0;
  w.blow('tech'); w.wait(0.3); assert.equal(w.hits.filter((h) => /^Static x4/.test(h.rx ?? '')).length, 4);
});

test('Water: ground covered makes the next technique heavier; the tide comes back as healing', () => {
  let w = stage('oath-04', 'ninja', { dist: 9 });
  w.p.combatUntil = w.S.t + 60000; w.run(0.1); for (let i = 0; i < 30; i++) { w.p.x += 0.4; w.S.grid.move(w.p); w.run(DT); }
  assert.ok(w.S.youState(w.p).identity.n >= 9); w.cast(1); w.run(0.3); assert.equal(w.S.youState(w.p).identity.n, 0);
  w = stage('oath-04', 'sorcerer');
  w.p.hp = w.p.mhp * 0.5; w.blow('tech'); assert.equal(w.p.hp, w.p.mhp * 0.5); w.blow('tech'); assert.ok(w.p.hp > w.p.mhp * 0.53);
});

test('Earth: standing firm gathers Weight and moving halves it; three coats of crystal are thrown by the fourth cast', () => {
  let w = stage('oath-05', 'ninja');
  w.p.combatUntil = w.S.t + 60000; w.run(6); assert.equal(w.S.youState(w.p).identity.n, 5);
  w.p.x += 5; w.S.grid.move(w.p); w.run(0.1); assert.ok(w.S.youState(w.p).identity.n <= 3);
  w = stage('oath-05', 'sorcerer');
  for (let i = 1; i <= 3; i++) { w.cast(1); w.run(1); assert.equal(w.S.youState(w.p).identity.n, i); }
  w.cast(1); w.run(1); assert.equal(w.S.youState(w.p).identity.n, 0);
});

test('Wind: an unbroken run climbs and a pause loses it; a line answered by an area is Harmony', () => {
  let w = stage('oath-06', 'ninja');
  const cold = mean(() => { w.S.t += 5000; return w.blow('cut').n; }); for (let i = 0; i < 10; i++) w.blow('cut');
  assert.ok(mean(() => w.blow('cut').n) > cold * 1.35);
  const bar = hotbarFor('oath-06', 'sorcerer'), line = bar.findIndex((a, i) => i && a.shape !== 'zone' && a.shape !== 'self' && a.shape !== 'summon'), zone = bar.findIndex((a) => a.shape === 'zone');
  w = stage('oath-06', 'sorcerer', { dist: 7 });
  w.cast(line); w.run(2.5); w.cast(line); w.run(2.5); assert.ok(!w.hits.some((h) => /Harmony/.test(h.rx ?? '')));
  w.cast(zone); w.run(3); assert.ok(w.hits.some((h) => /Harmony/.test(h.rx ?? '')));
});

test('Nature: a ripe seed is worth waiting for and mends; a second sowing makes one greater bloom', () => {
  let w = stage('oath-07', 'ninja');
  w.blow('cut'); w.S.t += 1500; const early = w.blow('tech'); assert.equal(early.tag, 'Harvest');
  w.blow('cut'); w.S.t += 5000; w.p.hp = w.p.mhp / 2; const ripe = w.blow('tech'); assert.equal(ripe.tag, 'Ripe Harvest'); assert.ok(ripe.n > early.n * 1.3); assert.ok(w.p.hp > w.p.mhp * 0.52);
  w = stage('oath-07', 'sorcerer'); w.blow('tech'); w.blow('tech'); w.wait(3.5);
  assert.equal(w.hits.filter((h) => /^Bloom/.test(h.rx ?? '')).length, 1); assert.ok(w.hits.some((h) => h.rx === 'Bloom x2'));
});

test('Poison: doses work alone and quicken; a plague passes to the neighbours, and on when its host falls', () => {
  let w = stage('oath-08', 'ninja'); const sick = () => w.hits.filter((h) => h.dot).reduce((s, h) => s + h.amount, 0);
  for (let i = 0; i < 5; i++) w.blow('cut'); w.hits.length = 0; w.wait(3); const slow = sick(); assert.ok(slow > 0);
  w.blow('cut'); w.blow('tech'); w.hits.length = 0; w.wait(3); assert.ok(sick() > slow * 1.5);
  w = stage('oath-08', 'sorcerer', { foes: 3 }); w.blow('tech'); assert.ok(!w.mobs[1].marks?.size); w.blow('tech'); assert.ok(w.mobs[1].marks?.size && w.mobs[2].marks?.size);
  w = stage('oath-08', 'sorcerer', { foes: 2 }); w.blow('tech'); w.foe.hp = 1; dealDamage(w.S, w.p, w.foe, 50, null, 'status/x', { dot: true }); assert.ok(w.mobs[1].marks?.size, 'a dying host passes it on');
});

test('Light: unhurt the ninja hits harder and hurt it mends; the sorcerer is paid for distance', () => {
  let w = stage('oath-09', 'ninja'); const well = mean(() => w.blow('tech').n); w.p.hp = w.p.mhp * 0.4; const hurt = mean(() => { w.p.hp = w.p.mhp * 0.4; return w.blow('tech').n; });
  assert.ok(well > hurt * 1.12); assert.ok(w.p.hp > w.p.mhp * 0.42);
  const near = stage('oath-09', 'sorcerer', { dist: 4 }), far = stage('oath-09', 'sorcerer', { dist: 14 });
  assert.ok(mean(() => far.blow('tech').n) > mean(() => near.blow('tech').n) * 1.15);
});

test('Cosmic: Mass collapses on one foe and is lost by changing target; the Well counts bodies', () => {
  let w = stage('oath-10', 'ninja', { foes: 2 }); for (let i = 0; i < 6; i++) w.blow('cut'); w.blow('cut', w.mobs[1]); assert.ok(!w.foe.marks?.size);
  for (let i = 0; i < 7; i++) w.blow('cut', w.mobs[1]); w.wait(0.3); assert.ok(w.hits.some((h) => h.rx === 'Collapse'));
  const one = stage('oath-10', 'sorcerer'), five = stage('oath-10', 'sorcerer', { foes: 5, gap: 1 });
  assert.ok(mean(() => five.blow('tech').n) > mean(() => one.blow('tech').n) * 1.2);
});

test('Shadow: from behind, or after a dodge, the ninja strikes harder; the sorcerer finishes what is dying', () => {
  let w = stage('oath-11', 'ninja'); w.foe.ry = Math.PI; const front = mean(() => w.blow('cut').n); w.foe.ry = 0; assert.ok(mean(() => w.blow('cut').n) > front * 1.4);
  w.foe.ry = Math.PI; w.sim.handle('h', { t: 'dodge' }); assert.equal(w.blow('cut').tag, 'Ambush'); assert.equal(w.blow('cut').tag, null);
  w = stage('oath-11', 'sorcerer'); const fresh = mean(() => { w.foe.hp = w.foe.mhp; return w.blow('tech').n; }); assert.ok(mean(() => { w.foe.hp = w.foe.mhp * 0.1; return w.blow('tech').n; }) > fresh * 1.35);
});

test('Blood: wounds sharpen the ninja and its cuts drink; the sorcerer pays in blood and is paid back', () => {
  let w = stage('oath-12', 'ninja'); const well = mean(() => { w.p.hp = w.p.mhp; return w.blow('cut').n; }); assert.ok(mean(() => { w.p.hp = w.p.mhp * 0.3; return w.blow('cut').n; }) > well * 1.3); assert.ok(w.p.hp > w.p.mhp * 0.3);
  w = stage('oath-12', 'sorcerer', { dist: 6 }); w.cast(1); w.run(0.35); assert.ok(w.p.hp < w.p.mhp); w.p.hp = w.p.mhp * 0.1; w.cast(1); w.run(0.35); assert.ok(w.p.hp >= w.p.mhp * 0.1, 'the price is never the last of it');
});

test('Arcane: a phantom repeats three cuts; Encore repeats the last technique but not the same one twice', () => {
  let w = stage('oath-13', 'ninja'); w.cast(1); w.run(1.5); w.hits.length = 0; for (let i = 0; i < 5; i++) w.blow('cut'); w.wait(0.5); assert.equal(w.hits.filter((h) => h.rx === 'Phantom').length, 3);
  w = stage('oath-13', 'sorcerer'); const encores = () => w.hits.filter((h) => h.rx === 'Encore').length;
  w.blow('tech'); w.blow('tech'); w.wait(0.5); assert.equal(encores(), 0); w.blow('tech', w.foe, { id: 'test/two' }); w.wait(0.5); assert.equal(encores(), 1);
});

test('Time: cuts wind the techniques forward; every technique strikes its ground again', () => {
  let w = stage('oath-14', 'ninja'); w.p.cds[3] = w.S.t + 10000; const before = w.p.cds[3]; w.blow('cut'); assert.ok(w.p.cds[3] < before - 300);
  w = stage('oath-14', 'sorcerer'); w.blow('tech'); assert.equal(w.hits.length, 1); w.wait(3.3); assert.ok(w.hits.some((h) => h.rx === 'Again'));
});

test('Tech: heat builds and vents; the machine fires at whatever was struck last', () => {
  let w = stage('oath-15', 'ninja'); const cold = mean(() => w.blow('cut').n); for (let i = 0; i < 5; i++) { w.cast(1); w.run(0.7); } assert.equal(w.S.youState(w.p).identity.n, 5); assert.ok(mean(() => w.blow('cut').n, 6) > cold * 1.15);
  w.cast(1); w.run(0.3); assert.equal(w.S.youState(w.p).identity.n, 0);
  w = stage('oath-15', 'sorcerer', { foes: 2 }); w.blow('tech'); w.wait(2.5); w.blow('tech', w.mobs[1]); w.hits.length = 0; w.wait(2.5); assert.ok(w.hits.length >= 2 && w.hits.every((h) => h.dst === w.mobs[1].id));
});

test('two heroes on one foe never spend each other’s work', () => {
  const w = stage('oath-01', 'ninja'); w.sim.addPlayer('g', { t: 'hello', name: 'Other', oath: 'oath-01', cls: 'ninja' });
  const g = w.S.players.get('g'); w.S.place(g, w.p.x + 1, w.p.z, 'travel'); g.stats.crit = 0;
  for (let i = 0; i < 5; i++) w.blow('cut');
  dealDamage(w.S, g, w.foe, 40, null, 'test/one', { noCrit: true, cast: { mul: 1, tag: null, hits: 0, done: null, radius: 3 } });
  assert.equal(w.blow('tech').tag, 'Embers x5');
});

// ------------------------------------------------------------------------------------------------ saves
const OLD_FIRE_NINJA = ['linear/meteor', 'linear-ext/fire', 'codex/solarlash', 'linear-ext/pyre', 'linear-ext/firePortal'];
test('an old save on its given bar moves to the new one; a bar the player chose stays, and every old name still loads', () => {
  const oath = 'oath-01', fresh = hotbarFor(oath, 'ninja').map((a) => a.id);
  assert.ok(onFirstBar(oath, 'ninja', { loadout: OLD_FIRE_NINJA }), `print ${barPrint(OLD_FIRE_NINJA)}`);
  const load = (saved) => stage(oath, 'ninja', { saved: { lvl: 9, ...saved } });
  let w = load({ loadout: OLD_FIRE_NINJA }); assert.deepEqual(w.p.hotbar.map((a) => a.id), fresh);
  const mine = [OLD_FIRE_NINJA[1], OLD_FIRE_NINJA[0], ...OLD_FIRE_NINJA.slice(2)];
  w = load({ loadout: mine }); assert.deepEqual(w.p.hotbar.slice(1).map((a) => a.id), mine);
  const out = w.S.serialize(w.p); assert.equal(out.bar, BAR_VERSION); assert.deepEqual(out.loadout, mine);
  w = load({ loadout: OLD_FIRE_NINJA, bar: BAR_VERSION }); assert.deepEqual(w.p.hotbar.slice(1).map((a) => a.id), OLD_FIRE_NINJA, 'chosen again on purpose, it stays');
  w = load({ loadout: ['gone/away', ...mine.slice(1)] }); assert.equal(w.p.hotbar.length, 6); assert.ok(w.p.hotbar.every((a) => a.id));
  assert.ok(Object.values(ABILITIES_BY_OATH).flat().length >= 600, 'nothing left the catalogue');
});

// ------------------------------------------------------------------------------------------------ mastery choices
test('mastery: one choice per tier, changing it is free, and ranks in an old save carry over', () => {
  for (const tier of [1, 2, 3]) assert.equal(PERKS.filter((p) => p.pick && p.tier === tier).length, 2);
  const m = restoreMastery({ shards: 100, perks: { edge: 5, focus: 2, riftborn: 1 } });
  assert.deepEqual(m.perks, { edge: 5, focus: 2, riftborn: 1 });
  assert.equal(checkPurchase(m, 'clean').ok, true); assert.equal(checkPurchase(m, 'spoken').reason, 'locked');
  buyPerk(m, 'clean'); const left = m.shards; assert.equal(checkPurchase(m, 'threefold').change, true);
  buyPerk(m, 'threefold'); assert.equal(m.shards, left); assert.ok(m.perks.threefold && !m.perks.clean);
  assert.equal(Object.keys(restoreMastery({ perks: { answer: 1, slipstream: 1 } }).perks).length, 1, 'a forged save holds one of a pair');
});

test('mastery choices change the fight: each does what it says', () => {
  const held = (perk) => ({ lvl: 12, mastery: { shards: 0, perks: { [perk]: 1 } } });
  let w = stage('oath-09', 'ninja', { saved: held('answer') }); w.cast(1); w.run(1.5); w.hits.length = 0; w.blow('cut'); w.blow('cut'); w.wait(0.4); assert.equal(w.hits.filter((h) => h.rx === 'Answering Cut').length, 1);
  w = stage('oath-09', 'sorcerer', { saved: held('slipstream'), dist: 8 }); w.cast(1); w.run(1); const full = w.p.cds[1] - w.S.t; w.cast(1); const plain = w.p.cds[1] - w.S.t; w.run(1.5); w.sim.handle('h', { t: 'dodge' }); w.cast(1); w.run(1); assert.ok(full > 0 && w.p.cds[1] - w.S.t < plain * 0.85 && w.p.mp >= w.p.mmp - 1);
  w = stage('oath-09', 'ninja', { saved: held('threefold') }); for (const id of ['t/a', 't/b']) w.blow('tech', w.foe, { id }); assert.ok(!w.foe.st.some((s) => s.id === 'expose')); w.blow('tech', w.foe, { id: 't/c' }); assert.ok(w.foe.st.some((s) => s.id === 'expose'));
  w = stage('oath-09', 'ninja', { foes: 2, saved: held('clean') }); w.p.cds[2] = w.S.t + 9000; w.foe.hp = 1; w.blow('tech', w.foe, { id: w.p.hotbar[2].id }); assert.ok(w.p.cds[2] <= w.S.t);
  w = stage('oath-01', 'ninja', { foes: 2, saved: held('unbroken') }); w.foe.hp = 1; w.blow('cut'); assert.ok(w.p.vow.loud > w.S.t); const loud = () => { for (let i = 0; i < 4; i++) { w.blow('cut', w.mobs[1]); w.S.t -= 450; } return w.blow('tech', w.mobs[1]).n; };
  const twice = loud(); w.p.vow.loud = 0; assert.ok(twice > loud() * 1.2, 'the rule counts double');
  w = stage('oath-01', 'ninja', { saved: held('spoken') }); w.p.ult.forced = true; w.p.ult.charge = 100; w.sim.handle('h', { t: 'ult', target: w.foe.id }); w.run(0.6); assert.ok(w.p.vow.loud > w.S.t);
});
