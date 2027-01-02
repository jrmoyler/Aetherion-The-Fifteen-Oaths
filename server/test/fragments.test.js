// The Weave fragment in fifteen pieces (canon LOG-013): one from the Archivist, one from each other realm as its quarrel is settled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../shared/oaths.js';
import { OATH_LEADERS } from '../../shared/sim/data.js';
import { createSim } from '../../shared/sim/index.js';
import { campaignQuest } from '../../shared/sim/campaign.js';
import * as sagaSystem from '../../shared/sim/saga.js';
import { ARC_BY_OATH, CHOICES, ENDINGS } from '../../shared/saga/index.js';
import { FIRST_PIECE, fragmentLine, fragmentsOf, HANDED, NOTICED, PIECES, SENT } from '../../shared/saga/fragments.js';

function world() {
  const sim = createSim({ campaign: true, seed: 15015, bots: 0, rifts: false, firstEventMs: 1e12 }), S = sim._S;
  sim.addPlayer('a', { name: 'Ada', oath: 'oath-01', cls: 'ninja', token: 'tok-a-0123456789' });
  const p = S.players.get('a'); p.lvl = 30;
  const run = (n) => { const out = []; for (let i = 0; i < n; i++) out.push(...sim.tick(1 / 20).filter((o) => o.to === 'a').map((o) => JSON.stringify(o.msg))); return out.join('\n'); };
  const stand = (oath) => { const n = S.npcs.find((x) => x.oath === oath && x.role === 'oathkeeper'); p.x = n.x + 1; p.z = n.z; p.y = n.y; };
  return { sim, S, p, run, stand };
}
const settle = (w, oath, choices = {}) => {
  const key = `set-${oath.slice(5)}`, { quest, step, opts } = CHOICES[key], option = Object.keys(opts)[0];
  sagaSystem.join(w.S, w.p, { saga: { choices, active: { [quest]: { step } } } });
  w.stand(oath);
  w.sim.handle('a', { t: 'saga', op: 'choose', id: quest, option });
  return { said: w.run(1), option, key };
};
const everything = (n = 15) => Object.fromEntries(OATHS.slice(0, n).map((o) => [`set-${o.id.slice(5)}`, Object.keys(CHOICES[`set-${o.id.slice(5)}`].opts)[0]]));

test('fifteen realms, fifteen pieces, and the first is the Archivist\'s', () => {
  assert.equal(PIECES, 15);
  assert.deepEqual(fragmentsOf({}), [FIRST_PIECE]);
  assert.deepEqual(fragmentsOf(everything()), OATHS.map((o) => o.id));
  assert.deepEqual(fragmentsOf({ 'rev-04': 'x', 'dawn-lamp': 'none' }), [FIRST_PIECE, 'oath-04'], 'a review settles a realm as well');
  assert.deepEqual(Object.keys(HANDED), OATHS.map((o) => o.id));
  const lines = [...Object.values(HANDED), SENT, ...Object.values(NOTICED), ...ENDINGS.map((e) => fragmentLine([], e)), fragmentLine([1]), fragmentLine([1, 2]), fragmentLine(OATHS)];
  assert.equal(new Set(lines).size, lines.length);
  for (const l of lines) assert.doesNotMatch(l, /[\u2013\u2014]|undefined|\s{2}/, l);
});

test('a keeper hands the piece over with the last word of the quarrel, once', () => {
  const w = world();
  assert.deepEqual(sagaSystem.view(w.p, w.S).fragments, [FIRST_PIECE]);
  const { said, key } = settle(w, 'oath-04');
  assert.ok(said.includes(HANDED['oath-04']) && said.includes('The Weave fragment: 2 of 15 pieces.'), said);
  assert.deepEqual(sagaSystem.view(w.p, w.S).fragments, [FIRST_PIECE, 'oath-04']);
  const again = settle(w, 'oath-04', { 'rev-04': Object.keys(CHOICES['rev-04'].opts)[0] });
  assert.ok(!again.said.includes(HANDED['oath-04']) && !again.said.includes('The Weave fragment'), 'the piece had been sent down already');
  assert.equal(w.p.saga.choices[key] !== undefined, true);
});

test('the Rime Archive lets the player keep the one they were given', () => {
  const w = world(), { said } = settle(w, 'oath-02');
  assert.ok(said.includes(HANDED['oath-02']));
  assert.ok(!said.includes('The Weave fragment:'));
  assert.equal(sagaSystem.view(w.p, w.S).fragments.length, 1);
});

test('the fifteenth makes it whole, and a hero from before has what they earned', () => {
  const w = world(), { said } = settle(w, 'oath-15', everything(14));
  assert.ok(said.includes('15 of 15') && said.includes(NOTICED[15]), said);
  const saved = JSON.parse(JSON.stringify(sagaSystem.save(w.p)));
  assert.ok(!('fragments' in saved), 'nothing new is saved');
  sagaSystem.join(w.S, w.p, { saga: saved });
  assert.equal(sagaSystem.view(w.p, w.S).fragments.length, 15);
});

test('the story says who the last Unbound is, and what is behind the mask', () => {
  const w = world();
  assert.match(campaignQuest(w.S, 'oath-01', 1).text, /The Archivist was the last Unbound\. Now you are/);
  assert.equal(OATH_LEADERS[7], 'Neris Vale');
  const visit = ARC_BY_OATH['oath-08'].quests.find((q) => q.id === 'glass-8').steps[0];
  for (const told of [visit.say[0][1], visit.say[1]]) assert.match(told, /I took the mask off.*corner of my mouth/);
});
