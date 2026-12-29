import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS, OATH_BY_ID } from '../../shared/oaths.js';
import { ABILITIES_BY_OATH } from '../../shared/abilities.js';
import { related, relation } from '../../shared/covenant.js';
import { AMENDS, RENOWN, kindOf, labelOf, verdict } from '../../shared/renown.js';
import { createSim } from '../../shared/sim/index.js';
import { createMob } from '../../shared/sim/mobs.js';
import * as covenant from '../../shared/sim/covenant.js';
import * as renown from '../../shared/sim/renown.js';
import * as wilds from '../../shared/sim/wilds.js';
import { TICK_HZ } from '../../shared/protocol.js';
import { validate } from '../lib/validate.js';

const FIRE = 'oath-01', FROST = 'oath-02', WATER = 'oath-04', WIND = 'oath-06', NATURE = 'oath-07';
const START = 1_700_000_000_000;

function world({ oath = FIRE, cls = 'sorcerer', saved, lvl, startHour = 12, ...opts } = {}) {
  const sim = createSim({ seed: 7, now: () => START, campsPerRegion: 6, firstEventMs: 1e9, bots: 0, startHour, ...opts }), S = sim._S;
  sim.addPlayer('p', { name: 'Tester', oath, cls }, saved);
  const p = S.players.get('p'), events = [];
  if (lvl) p.lvl = lvl;
  const run = (seconds) => { for (let i = 0; i < Math.round(seconds * TICK_HZ); i++) for (const o of sim.tick(1 / TICK_HZ)) if (o.to === 'p' || o.to === '*') events.push(o.msg); };
  const send = (msg) => { const clean = validate(msg); assert.ok(clean, `validator refused ${JSON.stringify(msg)}`); sim.handle('p', clean); run(0.6); };
  const of = (type) => events.filter((m) => m.e?.type === type).map((m) => m.e);
  const at = (role, realm) => { const n = S.ents.get(`n-${realm}-${role}`); S.place(p, n.x + 1, n.z + 1, 'travel'); return n; };
  const talk = (role, realm, option) => { const n = at(role, realm); send({ t: 'interact', id: n.id }); if (option) send({ t: 'dialog', npc: n.id, option }); return of('npc').at(-1); };
  /** Work a technique of slot n at an empty patch of street. */
  const cast = (slot) => { p.cds.fill(0); p.gcd = 0; p.mp = p.mmp; p.casting = null; send({ t: 'cast', slot, aim: { x: p.x + 5, z: p.z } }); run(1.5); };
  const harmful = (kind) => p.hotbar.findIndex((a, i) => i > 0 && (kind ? kindOf(a) === kind : kindOf(a)));
  const you = () => S.youState(p).renown;
  return { sim, S, p, run, send, of, at, talk, cast, harmful, you, labels: () => of('label') };
}
const ripe = (w, oath, kind, n, el) => renown.command(w.S, w.p, 'renown', `${oath} ${kind} ${n}${el ? ` ${el}` : ''}`);
const brand = (w, oath, id, grade = 1) => { renown.command(w.S, w.p, 'renown', `${oath} label ${id} ${grade}`); w.run(0.2); };

test('every realm forbids exactly what undoes its work, says why, and has names of its own', () => {
  const names = new Set();
  for (const o of OATHS) {
    const r = RENOWN[o.id];
    assert.deepEqual(r.forbids.map((f) => f.element).sort(), related(o.id, 'opposed').map((x) => OATH_BY_ID[x].element).sort(), o.name);
    for (const j of r.jars) assert.equal(relation(o.id, OATHS.find((x) => x.element === j.element).id), 'neutral');
    const ids = [...r.forbids.map((f) => `art-${f.element}`), 'ruin', 'brawl', ...Object.keys(r.good)];
    for (const id of ids) { const l = labelOf(o.id, id); assert.ok(l?.name, id); assert.ok(!names.has(l.name), `${l.name} is used twice`); names.add(l.name); }
    assert.notEqual(labelOf(o.id, 'ruin-fire')?.name, labelOf(o.id, 'ruin-frost')?.name, 'burning and freezing are different names');
    for (const id of ['nope', 'art-toString', 'ruin-constructor', 'toString', null, 'art']) assert.equal(labelOf(o.id, id), null);
    assert.ok(r.errand.giver && r.errand.title);
  }
  assert.equal(new Set(OATHS.map((o) => RENOWN[o.id].errand.title)).size, 15);
  assert.ok(new Set(OATHS.map((o) => RENOWN[o.id].errand.work)).size >= 6);
  assert.ok(!JSON.stringify(RENOWN).includes('\u2014'));
  assert.equal(verdict(WATER, { shape: 'self', element: 'fire' }), null, 'what you do to yourself is your own affair');
  assert.equal(verdict(FIRE, { shape: 'zone', element: 'fire', damage: 9 }), null);
});

/** Carry out the amends errand the way a player would, by its kind. */
function redeem(w, oath) {
  const { S, p } = w, q = p.quests.get(`amends-${oath}`);
  assert.ok(q, 'the errand is in the journal');
  assert.ok(w.S.youState(p).quests.find((x) => x.id === q.id).waypoint, `${q.work} has somewhere to go`);
  const slay = (x, z, def) => { S.place(p, x, z, 'travel'); const m = createMob(S, def, x + 2, z, 1, { fields: { respawnMs: 0 } }); m.credit.set('p', 1); S.kill(m, p); w.run(0.1); };
  if (q.work === 'bring') { w.run(1.1); wilds.give(S, p, q.mat, q.n * q.goal); w.run(1.1); assert.equal(q.at.label, S.ents.get(`n-${oath}-warden`).name); w.talk('warden', oath, 'ren-give'); }
  else if (q.work === 'vigil') { const s = S.sanctuaries.find((x) => x.oathId === oath).shrine; S.place(p, s.x + 2, s.z, 'travel'); w.run(63); }
  else if (q.work === 'defend' || q.work === 'kill') { const k = S.camps.filter((c) => c.oath === oath && !c.storyEncounter).sort((a, b) => a.level - b.level)[0], c = OATH_BY_ID[oath].center; for (let i = 0; i < 4; i++) slay(q.work === 'defend' ? c[0] + 200 : k.x, q.work === 'defend' ? c[1] : k.z, S.mobs.find((m) => m.oath === oath && !m.wild && m.role === 'common').def.id); }
  else if (q.work === 'visit') for (const role of q.roles) assert.ok(w.talk(role, oath).text.length > 20);
  else if (q.work === 'letter') w.talk('chronicler', q.oath);
  else assert.fail(q.work);
  w.run(1.2);
}

for (const o of OATHS) test(`a newcomer of ${o.name} in an opposed town: warned, named, turned away, redeemed, saved and loaded`, () => {
  const host = related(o.id, 'opposed')[0], w = world({ oath: o.id }), { p, S } = w, name = labelOf(host, `art-${o.element}`).name;
  const slot = w.harmful('bolt') > 0 ? w.harmful('bolt') : w.harmful();
  p.invuln = true; p.invulnUntil = Infinity;
  w.at('oathkeeper', host); w.run(1.2);
  w.cast(slot);
  const told = w.of('warden').filter((e) => e.warn);
  assert.equal(told.length, 1, 'one warning'); assert.equal(told[0].oath, host);
  assert.match(told[0].text, /forbidden here/); assert.ok(told[0].text.includes(RENOWN[host].forbids.find((f) => f.element === o.element).why));
  assert.deepEqual(w.you(), { towns: {}, name: null }); assert.equal(w.labels().length, 0);
  // They do it again anyway.
  for (let i = 0; i < 12 && !w.labels().length; i++) { w.run(2); w.cast(slot); }
  const given = w.labels()[0]; assert.ok(given, 'a name is given');
  assert.deepEqual([given.id, given.oath, given.was], ['p', host, null]); assert.ok(given.tone < 0 && given.why.length > 20);
  if (given.label.startsWith('art-')) assert.equal(given.name, name);
  const v = w.you().towns[host];
  assert.deepEqual(Object.keys(v), ['label', 'name', 'tone', 'heat', 'why', 'clear']); assert.equal(v.clear.need, AMENDS); assert.ok(v.heat >= 40 && v.heat <= 100); assert.equal(w.you().name, v.name);
  // The town uses it, and the artisan will not serve them. Healing is never in question.
  const no = w.talk('artisan', host); assert.ok(no.text.includes(v.name)); assert.deepEqual(no.options.map((x) => x.id), ['bye']);
  for (const role of ['oathkeeper', 'warden', 'quartermaster', 'chronicler', 'trainer']) assert.ok(w.talk(role, host).text.includes(v.name), role);
  p.hp = 1; w.talk('trainer', host, 'rest'); assert.ok(p.hp > p.mhp - 1);
  assert.ok(S.price(p, S.ents.get(`n-${host}-quartermaster`), 100) > 100);
  // It lasts through a reload, with the errand half begun.
  assert.ok(w.talk('warden', host).options.some((x) => x.id === 'ren-errand'));
  assert.ok(w.talk('warden', host, 'ren-errand').text.includes(RENOWN[host].errand.giver));
  const saved = JSON.parse(JSON.stringify(w.sim.serialize('p')));
  const again = world({ oath: o.id, saved });
  assert.deepEqual(again.you().towns[host], w.you().towns[host]); assert.ok(again.p.quests.has(`amends-${host}`));
  again.run(700); assert.ok(again.you().towns[host].tone < 0, 'waiting does not mend it');
  redeem(again, host);
  assert.equal(again.labels().at(-1)?.label, 'redeemed'); assert.equal(again.labels().at(-1).was, v.name);
  assert.ok(again.you().towns[host].tone > 0); assert.ok(!again.p.quests.has(`amends-${host}`));
  assert.equal(covenant.service(again.S, again.p, again.S.ents.get(`n-${host}-artisan`)), null);
  const last = world({ oath: o.id, saved: JSON.parse(JSON.stringify(again.sim.serialize('p'))) });
  assert.equal(last.you().towns[host].label, 'redeemed');
});

test('a name belongs to the deed: burning and freezing the wind town are different, and its worst grows notorious and travels', () => {
  const by = {};
  for (const el of ['fire', 'frost']) { const w = world({ oath: el === 'fire' ? FIRE : FROST }); w.at('warden', WIND); ripe(w, WIND, 'ruin', 50, el); w.run(0.3); by[el] = w.you().towns[WIND].name; }
  assert.deepEqual(by, { fire: 'Reed-Burner', frost: 'Song-Freezer' });
  const w = world(); ripe(w, WIND, 'ruin', 50, 'fire'); w.run(0.3); assert.deepEqual(Object.keys(w.you().towns), [WIND]);
  ripe(w, WIND, 'ruin', 50, 'fire'); w.run(0.3);
  const v = w.you(); assert.equal(v.towns[WIND].name, 'Notorious Reed-Burner'); assert.equal(v.towns[WIND].clear.need, 2 * AMENDS);
  for (const kin of related(WIND, 'kin')) { assert.equal(v.towns[kin].rumour, WIND); assert.equal(v.towns[kin].clear, null); assert.match(w.talk('warden', kin).text, /Notorious Reed-Burner/); assert.equal(covenant.service(w.S, w.p, w.S.ents.get(`n-${kin}-artisan`)), null, 'talk shuts no doors'); }
  assert.match(w.talk('trainer', WIND, 'cov-p-0').text, /will not put another weapon/); assert.ok(!w.talk('quartermaster', WIND).options.some((x) => x.id === 'buy-potion'));
  // Half the work takes the worst of it away, the rest takes the name.
  w.S.deed(w.p, { kind: 'mend', oath: WIND, weight: 4 }); w.run(0.3); assert.equal(w.you().towns[WIND].name, 'Reed-Burner'); assert.deepEqual([w.you().towns[WIND].clear.done, w.you().towns[WIND].clear.need], [12, 20]);
  w.S.deed(w.p, { kind: 'mend', oath: WIND, weight: 3 }); w.run(0.3); assert.equal(w.you().towns[WIND].name, 'Back in Tune');
});

test('broken property: the first is forgiven, the next is not, and a real fight excuses nearly all of it', () => {
  const w = world(), { S, p } = w, wreck = (n) => S.deed(p, { kind: 'wreck', oath: WIND, x: p.x, z: p.z, weight: n, detail: { text: 'You broke a stall' } });
  w.at('quartermaster', WIND); const s0 = p.covenant.standing[WIND];
  wreck(3); wreck(3); w.run(1); assert.equal(p.covenant.standing[WIND], s0); assert.equal(w.of('warden').length, 1); assert.equal(w.labels().length, 0);
  w.run(9); wreck(3); assert.ok(p.covenant.standing[WIND] < s0 - 5); wreck(1); w.run(0.2); assert.equal(w.labels().at(-1).label, 'ruin');
  const f = world(); f.at('quartermaster', WIND);
  const mob = createMob(f.S, f.S.mobs[0].def.id, f.p.x + 10, f.p.z, 10, {}); mob.hp = mob.mhp = 1e7; f.p.invuln = true; f.p.invulnUntil = Infinity;
  for (let i = 0; i < 5; i++) { f.S.deed(f.p, { kind: 'wreck', oath: WIND, x: f.p.x, z: f.p.z, weight: 2 }); f.cast(f.harmful()); }
  assert.equal(f.of('warden').length, 0); assert.deepEqual(f.you().towns, {}); assert.ok(f.p.covenant.standing[WIND] > -16);
});

test('who sees: streets at any hour, approaches as far as the light allows, open country never', () => {
  const c = OATH_BY_ID[WATER].center, day = world(), night = world({ startHour: 23 });
  assert.ok(renown.witnesses(day.S, c[0] + 100, c[1]).street); assert.ok(renown.witnesses(night.S, c[0] + 100, c[1]).street);
  assert.equal(renown.witnesses(day.S, c[0] + 180, c[1]).street, false); assert.equal(renown.witnesses(night.S, c[0] + 180, c[1]), null);
  assert.equal(renown.witnesses(day.S, c[0] + 260, c[1]), null);
});

test('mastery turns a forbidden art into a respected one, at home as abroad, and good names can be earned and lost', () => {
  const w = world(), { p, S } = w, c = p.covenant;
  brand(w, WATER, 'art-fire'); assert.match(w.you().towns[WATER].clear.text, /master Fire/i);
  c.attune[FIRE] = 2100; w.run(1.1); assert.equal(w.you().towns[WATER].name, 'Well-Boiler');
  c.standing[WATER] = 60; w.run(1.1); assert.equal(w.you().towns[WATER].name, 'Trusted with the Gates'); assert.equal(w.labels().at(-1).was, 'Well-Boiler');
  w.at('warden', WATER); for (let i = 0; i < 4; i++) w.cast(w.harmful('bolt') > 0 ? w.harmful('bolt') : w.harmful()); assert.equal(w.you().towns[WATER].tone, 0.8);
  c.standing[WATER] = -5; w.run(1.1); assert.equal(w.you().towns[WATER], undefined); assert.equal(w.labels().at(-1).name, null);
  // Home is a town like the others: opposed arts are named there.
  assert.ok(labelOf(FIRE, 'art-water')); brand(w, FIRE, 'art-water'); assert.match(w.talk('artisan', FIRE).text, /Quencher/); assert.match(w.talk('oathkeeper', FIRE, 'cov-regard').text, /Brick for Brick/);
  // Service, craft.
  c.standing[NATURE] = 40; w.at('warden', NATURE); for (let i = 0; i < 5; i++) S.deed(p, { kind: 'bounty', oath: NATURE }); w.run(1.1); assert.equal(w.you().towns[NATURE].label, 'service');
  c.learned.push(...ABILITIES_BY_OATH[NATURE].slice(0, 2).map((a) => a.id)); c.attune[NATURE] = 500; w.run(1.1); assert.equal(w.you().towns[NATURE].label, 'craft');
  assert.ok(S.price(p, S.ents.get(`n-${NATURE}-quartermaster`), 100) < 90);
  brand(w, NATURE, 'art-fire'); assert.equal(w.you().towns[NATURE].name, 'Grovebane', 'one bad night undoes it');
});

test('restraint is noticed, and a warning is forgotten with quiet', () => {
  const w = world(); w.at('warden', WATER); w.S.deed(w.p, { kind: 'aid', oath: WATER }); w.p.covenant.standing[WATER] = 5;
  w.run(485); assert.equal(w.you().towns[WATER].label, 'restraint');
  ripe(w, WIND, 'brawl', 12); w.run(300); assert.equal(w.p.renown.towns[WIND].warned, false);
});

test('coin to the Oathkeeper counts, and never costs standing already earned', () => {
  const w = world({ lvl: 10 }), { p } = w; brand(w, WATER, 'brawl'); p.covenant.standing[WATER] = 30;
  for (let i = 0; i < 3; i++) { p.gold = 1e5; assert.ok(w.talk('oathkeeper', WATER, 'cov-atone').text); }
  assert.ok(p.covenant.standing[WATER] >= 30); assert.equal(w.you().towns[WATER].label, 'redeemed');
});

test('any save loads, and a bad name never shuts the story, the shrine or the wardens', () => {
  const base = JSON.parse(JSON.stringify(world().sim.serialize('p')));
  for (const bad of [null, 0, 'x', [], { towns: 5 }, { towns: [] }, { towns: { junk: 1, [WIND]: null, [WATER]: 7 } },
    { towns: { [WIND]: { id: 'toString', grade: 9, heat: 'x', art: {}, ruin: 'constructor', done: NaN, need: 1e9, errand: true, serve: -1, quiet: 'x' } } },
    { towns: { [WIND]: { id: 'art-earth', grade: 2, heat: { art: 1e9, ruin: -4 }, done: 1e9, need: 20, errand: true } } }]) {
    const quests = [...base.quests, { id: `amends-${WIND}`, kind: 'bring', goal: -1, progress: 'x', roles: 4, heard: 'x' }, { id: `amends-${WATER}`, kind: 'talk' }];
    const w = world({ saved: { ...base, quests, renown: bad } }), v = w.you();
    assert.ok(!w.p.quests.has(`amends-${WATER}`)); assert.equal(w.p.quests.has(`amends-${WIND}`), !!v.towns[WIND]);
    for (const t of Object.values(v.towns)) assert.ok(t.heat >= 0 && t.heat <= 100 && (!t.clear || t.clear.done < t.clear.need));
    w.run(2); JSON.stringify(w.sim.serialize('p'));
  }
  const w = world({ campaign: true }); for (const o of OATHS) brand(w, o.id, 'ruin', 2);
  const q = [...w.p.quests.values()].find((x) => x.campaignIndex), step = w.p.campaignStep; w.talk(q.role, q.oath); assert.equal(w.p.campaignStep, step + 1);
  assert.ok(w.talk('warden', WIND).options.some((x) => x.id === 'bounty'));
  w.p.hp = 1; const s = w.S.sanctuaries.find((x) => x.oathId === WIND); w.S.place(w.p, s.shrine.x, s.shrine.z, 'travel'); w.send({ t: 'interact', id: `shrine:${WIND}` }); assert.ok(w.p.hp > w.p.mhp - 1);
});

test('the gate names you once on the way in, and bots carry nothing', () => {
  const w = world({ bots: 5 }), out = () => w.S.place(w.p, OATH_BY_ID[WIND].center[0] + 170, OATH_BY_ID[WIND].center[1], 'travel');
  out(); brand(w, WIND, 'brawl'); w.run(1.2);
  const n = () => w.of('warden').filter((e) => /They call you Out of Tune here/.test(e.text)).length;
  w.at('warden', WIND); w.run(1.2); assert.equal(n(), 1); out(); w.run(1.2); w.at('warden', WIND); w.run(1.2); assert.equal(n(), 1);
  for (const b of w.S.players.values()) if (b.bot) assert.equal(b.renown, undefined);
});

test('an idle creature beyond the wall excuses nothing; one that has turned on somebody does', () => {
  for (const angry of [false, true]) {
    const w = world(), c = OATH_BY_ID[WATER].center; w.S.place(w.p, c[0] + 140, c[1], 'travel');
    const mob = createMob(w.S, w.S.mobs.find((m) => !m.wild).def.id, w.p.x + 38, w.p.z, 1, {}); w.p.invuln = true; w.p.invulnUntil = Infinity;
    const slot = w.harmful('bolt') > 0 ? w.harmful('bolt') : w.harmful(); w.p.cds.fill(0); mob.target = angry ? 'p' : null;
    renown.cast(w.S, w.p, w.p.hotbar[slot], slot, null); w.run(0.2);
    assert.equal(w.of('warden').length, angry ? 0 : 1);
  }
});
