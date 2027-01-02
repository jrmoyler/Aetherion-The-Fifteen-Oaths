import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITIES_BY_OATH } from '../../../shared/abilities.js';
import { related, techniqueDepth } from '../../../shared/covenant.js';
import { MATERIALS, RECIPES } from '../../../shared/crafting.js';
import * as V from './openworldView.js';

const own = 'oath-07', kin = related(own, 'kin')[0], opposed = related(own, 'opposed')[0];
const lesson = ABILITIES_BY_OATH[kin].find((a) => techniqueDepth(a.id) === 1).id;
const cov = (o = {}) => ({ loyalty: 30, suspicion: 0, rank: { id: 'oathsworn', name: 'Oathsworn', index: 4 }, standing: { [own]: 30, [kin]: 10, [opposed]: -10 }, accords: [], attune: { [own]: { xp: 200, tier: 1, next: 700 } }, learned: [], foreignSlots: 1, log: [], ...o });

test('the covenant view lists all fifteen realms with their relation and says what the next rank asks', () => {
  const v = V.covenantView(cov(), own);
  assert.equal(v.realms.length, 15);
  assert.equal(v.realms[0].id, own);
  assert.equal(new Set(v.realms.map((r) => r.relation)).size, 4);
  assert.equal(v.next.name, 'Adept');
  assert.match(v.next.need, /15 more loyalty/);
  assert.equal(V.covenantView(null, own), null);
});
test('a fallen rank explains the way back', () => {
  const v = V.covenantView(cov({ loyalty: 5, suspicion: 60, rank: { id: 'suspect', name: 'Suspect', index: 1 } }), own);
  assert.equal(v.next.name, 'Questioned');
  assert.match(v.next.need, /suspicion below 55 \(it is 60\)/);
  assert.ok(v.amends.length >= 3);
  assert.match(v.amends[0], /Oathkeeper/);
});
test('accord terms name exactly what is missing, and nothing when it can be asked for', () => {
  const at = (o, g) => V.covenantView(cov(o), own, { gold: g }).realms.find((r) => r.id === kin);
  assert.match(at({}, 0).accordText, /loyalty 45, standing 50 here and 250 gold/);
  const ready = at({ loyalty: 50, standing: { [own]: 50, [kin]: 55 } }, 400);
  assert.equal(ready.accordReady, true);
  assert.match(at({ accords: [kin] }, 0).accordText, /raises no suspicion/);
});
test('the log reads as sentences with signed changes; falling suspicion is good news', () => {
  const v = V.covenantView(cov({ log: [{ at: 0, text: 'You made amends.', delta: -10, stat: 'suspicion' }, { at: 0, text: 'You helped.', delta: 3, stat: 'standing', oath: kin }] }), own, { now: 3 * 3600000 });
  assert.equal(v.log[0].good, true); assert.equal(v.log[0].change, '-10 suspicion'); assert.equal(v.log[0].when, '3 h ago');
  assert.match(v.log[1].change, /^\+3 with /);
});
test('the loadout refuses too many foreign techniques and an unmastered foreign ultimate, in words', () => {
  const two = ABILITIES_BY_OATH[kin].filter((a) => techniqueDepth(a.id) === 1).slice(0, 2).map((a) => a.id);
  const f = V.foreignLoadout({ level: 5, covenant: cov({ learned: two }) }, own), home = ABILITIES_BY_OATH[own].map((a) => a.id);
  assert.equal(f.refuse([two[0], ...home.slice(0, 4)]), '');
  assert.match(f.refuse([...two, ...home.slice(0, 3)]), /1 foreign technique for now, and this draft holds 2/);
  assert.match(f.refuse([...home.slice(0, 4), two[0]]), /can be your signature only when/);
  assert.equal(V.foreignLoadout({}, own), null);
});
test('recipes say what is missing: skill, station, realm or stock', () => {
  const wilds = { materials: { timber: 5, fibre: 9, meat: 2 }, skills: { crafting: 1, hunting: 1, gathering: 2 }, xp: { gathering: 30 }, quota: {} };
  const of = (v, id) => v.stations.flatMap((s) => s.recipes).find((r) => r.id === id);
  const v = V.wildsView(wilds, { stations: [], camps: [], nearCamp: null });
  assert.equal(of(v, 'camp-kit').max, 1); assert.equal(of(v, 'camp-kit').ready, true);
  assert.match(of(v, 'salve').why, /^Still needed: 2 Herbs/);
  assert.match(of(v, 'roast').why, /fire ring close by/);
  assert.match(of(v, 'stew').why, /Asks crafting 3/);
  const atFire = V.wildsView(wilds, { stations: ['fire'], camps: [{ id: 'c', oath: own }], nearCamp: 'c' });
  assert.equal(of(atFire, 'roast').max, 2);
  assert.ok(!of(v, 'refine-1'), 'far-off foundry work stays out of the list');
  for (const r of Object.keys(RECIPES)) assert.ok(RECIPES[r].name);
});
test('every food and supply says what it does', () => {
  for (const [id, m] of Object.entries(MATERIALS)) if (m.kind === 'food' || m.kind === 'supply') assert.ok(V.boonText(id).length > 8, id);
});
test('camp parts are offered in building order with the reason they wait', () => {
  const camp = { camps: [{ id: 'c', kind: 'camp', x: 0, z: 0, oath: own, level: 1, stations: [], parts: [], mine: true, wake: false }], nearCamp: 'c', stations: [], storage: { timber: 4 } };
  const v = V.campView(camp, { materials: { timber: 3, stone: 2 } }, { x: 3, z: 4 });
  const part = (id) => v.camps[0].parts.find((p) => p.id === id);
  assert.match(part('fire').why, /^Still needed: 1 Stone/); assert.match(part('rack').why, /First raise: Fire Ring/);
  assert.equal(v.camps[0].distance, 5); assert.equal(v.storage.used, 4); assert.equal(v.storage.open, true);
  assert.equal(V.campView(camp, { materials: { timber: 3, stone: 3 } }).camps[0].parts[0].ready, true);
});
test('saga: the tracked quest takes the shape of a campaign objective', () => {
  const saga = { act: 2, active: [{ id: 'a', title: 'A Long Debt', realm: kin, step: 0, kind: 'talk', objective: 'Speak with the ferryman', waypoint: { x: 1, z: 2 }, progress: 0, need: 1 }], available: [], done: ['old-road'], choices: { 'old-road': 'spare' }, ending: null, tracked: 'a' };
  const q = V.sagaObjective(saga);
  assert.equal(q.waypoint.label, 'Speak with the ferryman'); assert.equal(q.kind, 'talk');
  assert.equal(V.sagaObjective({ ...saga, tracked: null }), null);
  assert.equal(V.sagaView(saga).done[0].title, null, 'the name waits for the saga index');
});
test('notices speak only of thresholds, never of the first state seen', () => {
  assert.deepEqual(V.covenantNotices(null, cov(), own), []);
  assert.deepEqual(V.covenantNotices(cov(), cov({ loyalty: 33 }), own), []);
  const next = cov({ rank: { id: 'adept', name: 'Adept', index: 5 }, accords: [kin], learned: [lesson], standing: { [own]: 30, [kin]: 26, [opposed]: -30 } });
  assert.deepEqual(V.covenantNotices(cov(), next, own).map((n) => n.kind).sort(), ['accord', 'learned', 'rank', 'standing', 'standing']);
});
test('the prompt names what the hands would do', () => {
  const node = { k: 'o', id: 'n1', obj: 'node', sub: 'timber', name: 'Windfall Oak', stage: 'full' };
  assert.deepEqual(V.objectAction(node, {}).send, { t: 'wilds', op: 'gather', id: 'n1' });
  assert.equal(V.objectAction({ ...node, stage: 'spent' }, {}).idle, true);
  assert.match(V.objectAction({ ...node, stage: 'spent' }, { wilds: { materials: { 'seed-bundle': 1 } } }).label, /Replant/);
  assert.equal(V.objectAction({ k: 'o', id: 'c', obj: 'camp', name: 'Camp' }, { camp: { camps: [{ id: 'c' }] } }).open, 'camp');
});
test('no em dashes in anything these screens say', () => {
  const v = JSON.stringify([V.covenantView(cov({ suspicion: 60 }), own), V.wildsView({ materials: { timber: 1 }, skills: {}, xp: {}, quota: { [own]: { taken: 9, limit: 8 } } }, { stations: [], camps: [] }), V.RELATION_WORDS, V.STATIONS]);
  assert.ok(!v.includes('\u2014'));
});

test('each realm shows the name it has for you, why, what clears it, and what it will not have done there', () => {
  const water = 'oath-04', cousin = related(own, 'kin').find((id) => id !== water), renown = { name: 'Well-Boiler', towns: {
    [water]: { label: 'art-fire', name: 'Well-Boiler', tone: -0.45, heat: 50, why: 'You worked Fire.', clear: { text: 'Ask the warden.', done: 4, need: 10 } },
    [cousin]: { label: 'art-fire', name: 'Notorious Well-Boiler', tone: -0.34, heat: 0, why: 'Word came.', clear: null, rumour: water } } };
  const v = V.covenantView(cov(), own, { renown }), at = (id) => v.realms.find((r) => r.id === id);
  assert.deepEqual(at(water).called, { name: 'Well-Boiler', mark: 'ill', why: 'You worked Fire.', clear: { text: 'Ask the warden.', done: 4, need: 10 } });
  assert.equal(at(cousin).called.mark, 'told'); assert.equal(at(own).called, null); assert.equal(v.known, 'Well-Boiler');
  for (const r of v.realms) { assert.ok(r.customs.some((c) => c.rule === 'Forbidden') && r.customs.every((c) => c.why && !c.why.includes('\u2014'))); }
  assert.equal(V.arrivalLine(renown, water), 'They call you Well-Boiler'); assert.equal(V.arrivalLine(renown, cousin), 'They have heard of Notorious Well-Boiler'); assert.equal(V.arrivalLine(undefined, own), '');
  assert.deepEqual(V.labelNotice({ oath: water, name: null, was: 'Well-Boiler', why: '' }).title, 'No longer Well-Boiler');
  assert.match(V.labelNotice({ oath: water, name: 'Clear Again', was: 'Well-Boiler', tone: .15, why: 'x' }).kicker, /now calls you/);
});

test('damaged town property offers mending at its price; sound pieces offer nothing', () => {
  const e = { k: 'o', obj: 'prop', id: 'prop-01-0', sub: 'jars', name: "potter's jars", stage: 'broken' }, rich = { wilds: { materials: { timber: 9, stone: 9 } } };
  assert.equal(V.objectAction({ ...e, stage: 'whole' }, rich), null);
  assert.equal(V.objectAction({ ...e, sub: 'constructor' }, rich), null);
  assert.deepEqual(V.objectAction(e, rich).send, { t: 'interact', id: 'prop-01-0' });
  assert.match(V.objectAction(e, rich).label, /^Raise the potter's jars \(\d (stone|timber)/);
  assert.match(V.objectAction({ ...e, stage: 'cracked' }, {}).label, /^Mend the potter's jars \(6 coins\)$/);
});

test('a regional yard says what each thing in it wants, and is quiet when there is nothing to do', () => {
  const at = (sub, more, regional = {}) => V.objectAction({ id: 'reg-1', k: 'o', obj: 'work', sub, oath: 'oath-01', name: 'The North Vent', ...more }, { regional: { load: [], read: [], work: null, ...regional } }, 0);
  assert.equal(at('heart-1', { stage: 'failing' }), null);
  assert.match(at('heart-1', { stage: 'scarred' }).label, /rebuild/);
  assert.equal(at('post', {}).label, 'Ask what is needed');
  assert.equal(at('post', {}, { load: ['a'] }).label, 'Set down what you brought');
  assert.equal(at('vent', { stage: 'open', act: 'fix', verb: 'Brace', noun: 'vent' }).label, 'Brace the vent');
  assert.equal(at('vent', { stage: 'done', act: 'fix', verb: 'Brace', noun: 'vent' }), null);
  assert.equal(at('folk', { stage: 'open', act: 'carry', verb: 'Lead', noun: 'family' }, { load: ['a', 'b'] }).idle, true);
  assert.equal(at('model', { stage: 'open', act: 'judge', verb: 'Open' }).label, 'Look at the North Vent');
  assert.equal(at('model', { stage: 'open', act: 'judge', verb: 'Open' }, { read: ['reg-1'] }).label, 'Open: The North Vent');
  assert.equal(at('vent', { stage: 'open', act: 'fix' }, { work: { id: 'x' } }).idle, true);
});
test('pacts: matter opens its page, a yard says only what this hero can do there, and the rite stands among the quests', async () => {
  const { objectAction, riteObjective } = await import('./openworldView.js');
  assert.deepEqual(objectAction({ k: 'o', obj: 'matter', sub: 'ice', name: 'ice block' }, {}), { label: 'Study the ice block', open: 'elements', about: 'ice' });
  const part = { k: 'o', obj: 'rite', sub: 'part', oath: 'oath-03', n: 2, id: 'rite-03-2' }, now = { oath: 'oath-03', way: 'order', title: 'T', line: 'L', at: { x: 1, z: 2 }, labels: ['Begin again', 'Ground the line', null] };
  assert.equal(objectAction(part, {}), null); assert.equal(objectAction(part, { rites: { now } }), null);
  assert.deepEqual(objectAction({ ...part, n: 1, id: 'rite-03-1' }, { rites: { now } }), { label: 'Ground the line', send: { t: 'interact', id: 'rite-03-1' } });
  assert.equal(objectAction({ ...part, sub: 'anchor', n: 9, name: 'rime pillar' }, {}).label, 'Strike the rime pillar');
  assert.equal(objectAction({ ...part, sub: 'store', n: 0 }, {}).label, 'Look over the proving ground');
  assert.equal(riteObjective(null), null); assert.equal(riteObjective({ title: 'x' }), null); assert.equal(riteObjective(now).waypoint.x, 1);
});
