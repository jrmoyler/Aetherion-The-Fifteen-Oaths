import assert from 'node:assert/strict';
import test from 'node:test';
import { OATHS } from '../../shared/oaths.js';
import { ARC_BY_OATH } from '../../shared/saga/index.js';
import { campaignQuest } from '../../shared/sim/campaign.js';
import { createSim } from '../../shared/sim/index.js';
import { ORIGINS } from '../../shared/sim/origins.js';
import { returnQuest } from '../../shared/sim/return.js';
import { sagaView } from '../../game/src/ui/openworldView.js';
import { witnessRecord } from '../../game/src/ui/witnessRecord.js';
import { validate } from '../lib/validate.js';

const world = () => createSim({ seed: 15015, campaign: 'shared', bots: 0, firstEventMs: Infinity });
const classes = ['ninja', 'sorcerer'];
const send = (sim, id, npc, option) => {
  const msg = validate({ t: 'interact', id: npc.id, option });
  assert.ok(msg);
  sim.handle(id, msg);
};

test('each bearer has a personal introduction and a regional mission with two consequences', () => {
  const sim = world(), titles = new Set(), openings = new Set(), consequences = new Set();
  const methods = new Set();
  for (const { id: oath } of OATHS) {
    const origin = ORIGINS[oath];
    for (const cls of classes) {
      const id = oath + cls;
      const { you } = sim.addPlayer(id, { name: 'Witness', oath, cls });
      const q = you.quests[0];
      titles.add(you.origin.title);
      openings.add(q.text);
      assert.ok(q.text.includes(origin[cls]));
      assert.ok(q.text.includes(you.origin.alarm));
      assert.equal(q.title, you.origin.title);
      assert.equal(campaignQuest(sim._S, oath, 3).title, origin.sentinel);
      const relay = campaignQuest(sim._S, oath, 5, 'evidence', cls);
      methods.add(relay.role ?? relay.kind);
      for (const wardDecision of ['evidence', 'relief']) {
        const investigation = returnQuest({ oath, cls, wardDecision }, 3);
        if (cls === 'ninja' && oath !== 'oath-09') {
          assert.equal(investigation.role, wardDecision === 'relief' ? 'quartermaster' : 'chronicler');
        } else assert.equal(investigation.shrine, oath);
        consequences.add(returnQuest({ oath, cls, wardDecision }, 8).dialogue);
      }
    }
  }
  assert.deepEqual(methods, new Set(['chronicler', 'interact']));
  assert.equal(titles.size, 15);
  assert.equal(openings.size, 30);
  assert.equal(consequences.size, 30);
});

test('legacy relay and wax objectives remain at the shrine across reloads', () => {
  const hero = { oath: 'oath-02', cls: 'ninja', name: 'Reader' };
  const sim = world();
  for (const [campaignStep, chainStep, id] of [[5, 1, 'story-oath-02-5'], [8, 3, 'chain-oath-02-3']]) {
    const saved = { ...hero, wardDecision: 'evidence', campaignStep, chainStep,
      quests: [{ id, kind: 'interact', shrine: hero.oath, ...(campaignStep < 8 ? { campaignIndex: 5 } : { step: 3 }) }] };
    const first = sim.addPlayer(id, hero, saved).you.quests[0];
    const next = sim.addPlayer(id + '-again', hero, JSON.parse(JSON.stringify(sim.serialize(id)))).you.quests[0];
    assert.equal(first.kind, 'interact');
    assert.deepEqual(next.waypoint, first.waypoint);
    assert.equal(next.id, id);
  }
});

test('the final audience starts only the correct home story, keeps other quests and survives reload', () => {
  // Independent handoff fixtures. The full campaign suite earns this stage by fighting.
  const sim = world(), restored = world(), S = sim._S;
  const destinations = new Set();
  for (const { id: oath, index } of OATHS) {
    const hero = { oath, name: 'Keeper', cls: classes[index % 2] };
    const wardDecision = index % 2 ? 'relief' : 'evidence';
    const saved = { ...hero, lvl: 9, campaignStep: 8, chainStep: 8, wardDecision };
    sim.addPlayer(oath, hero, saved);
    const p = S.players.get(oath), keeper = S.ents.get(`n-${oath}-oathkeeper`);
    const q = ARC_BY_OATH[oath].quests[0], option = 'sg:home:' + q.id;
    S.place(p, keeper.x, keeper.z, 'test');
    send(sim, oath, keeper, option);
    assert.equal(p.saga.active.size, 0);
    send(sim, oath, keeper);
    const dialog = S.out.filter(o => o.to === oath && o.msg.e?.type === 'npc').at(-1).msg.e;
    assert.ok(dialog.options.some(o => o.id === option));
    const you = S.youState(p);
    const book = sagaView(you.saga, { level: p.lvl }).books[0];
    assert.equal(book.name, ARC_BY_OATH[oath].title);
    assert.ok(book.quests[0].request);
    assert.equal(witnessRecord(you).body, ORIGINS[oath][wardDecision === 'relief' ? 'aid' : 'proof']);
    send(sim, oath, keeper, oath === 'oath-01' ? 'sg:home:rime-1' : 'sg:home:kiln-1');
    assert.equal(p.saga.active.size, 0);
    sim.handle(oath, { t: 'saga', op: 'accept', id: 'm2-1' });
    assert.ok(p.saga.active.has('m2-1'));
    send(sim, oath, keeper, option);
    const active = p.saga.active.get(q.id);
    assert.ok(active);
    send(sim, oath, keeper, option);
    assert.equal(p.saga.active.get(q.id), active);
    const back = restored.addPlayer(oath, hero, JSON.parse(JSON.stringify(sim.serialize(oath)))).you;
    assert.equal(back.saga.tracked, q.id);
    assert.ok(back.saga.active.some(a => a.id === 'm2-1'));
    const current = back.saga.active.find(a => a.id === q.id);
    assert.equal(current.realm, oath);
    assert.equal(current.step, 0);
    assert.ok(Number.isFinite(current.waypoint?.x), q.id);
    destinations.add(current.objective);
    assert.deepEqual(back.origin, you.origin);
  }
  assert.equal(destinations.size, 15);
});

test('a full pack pays the missing quest item once and the loot notice matches the save', () => {
  const sim = world(), S = sim._S;
  const hero = { name: 'Witness', cls: 'ninja', oath: 'oath-09' };
  for (const saga of [false, true]) for (const size of [39, 40]) {
    const id = (saga ? 'saga' : 'story') + size;
    const inventory = Array.from({ length: size }, (_, i) => ({ kind: 'gear', id: 'old-' + i, name: 'Old coat', slot: 'chest' }));
    const progress = saga
      ? { campaignStep: 8, chainStep: 9, saga: { active: { 'm2-5': { step: 3 } } } }
      : { campaignStep: 5 };
    const record = { ...hero, ...progress, inventory, lvl: 10, gold: 15, wardDecision: 'relief' };
    sim.addPlayer(id, hero, record);
    const npc = S.ents.get('n-oath-09-' + (saga ? 'oathkeeper' : 'quartermaster'));
    S.place(S.players.get(id), npc.x, npc.z, 'test');
    send(sim, id, npc);
    send(sim, id, npc);
    const loot = S.out.filter(o => o.to === id && o.msg.e?.type === 'loot');
    const saved = JSON.parse(JSON.stringify(sim.serialize(id)));
    const expected = (saga ? 80 : 24) + (size === 40 ? 20 + record.lvl * 6 : 0);
    assert.equal(loot.length, 1);
    assert.equal(loot[0].msg.e.gold, expected);
    assert.equal(loot[0].msg.e.items.length, 40 - size);
    assert.equal(saved.gold, record.gold + expected);
    assert.equal(saved.inventory.length, 40);
    assert.deepEqual(saved.inventory.slice(0, size), inventory);
  }
});
