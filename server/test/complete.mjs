// Optional long-running simulation. Every branch starts from a real, JSON-round-tripped
// save earned by the same player. No synthetic quest records, gear, kills or teleports.
import assert from 'node:assert/strict';
import { campaign } from './playCampaign.js';
import { player } from './playSaga.js';
import { ARCS, ROADS, QUEST_BY_ID, ENDINGS, tally } from '../../shared/saga/index.js';

const long = process.argv.includes('--long');
const melee = process.argv.includes('--melee');
const hero = { name: 'Traveler', oath: 'oath-09', cls: melee ? 'ninja' : 'sorcerer' };
const mode = melee ? true : 'shared';
const options = { campaign: mode };
const copy = data => JSON.parse(JSON.stringify(data));
const resume = (saved, decide) => player(hero, { saved: copy(saved), options, decide });
const checkpoint = bot => {
  assert.equal(bot.p.violations, 0);
  return copy(bot.sim.serialize(bot.id));
};
const available = (bot, check) => bot.saga().available.map(x => QUEST_BY_ID[x.id]).find(check);
const report = (bot, leg) => {
  const { deaths, kills, clears, bosses, drunk, retreats, falls } = bot.log;
  console.log(JSON.stringify({ leg, cls: hero.cls, level: bot.p.lvl, done: bot.saga().done.length,
    seconds: bot.S.t / 1000, deaths, kills, clears, bosses, drunk, retreats, falls }));
};

const opening = campaign(hero.oath, hero.cls, melee ? 'evidence' : 'relief', { checkpointAtEnd: true, mode });
const handoff = resume(opening.saved);
handoff.send({ t: 'interact', id: 'n-oath-09-oathkeeper' });
for (let i = 0; i < 30; i++) handoff.tick();
assert.ok(handoff.S.youState(handoff.p).campaignComplete);
const route = resume(checkpoint(handoff), melee ? { 'm-record': 'court' } : { 'm-window': 'secret' });
function play(q) {
  assert.ok(q, 'settlement prerequisite cannot be met');
  if (long) console.log(q.id, route.p.lvl, route.log.deaths, route.log.kills);
  route.play(q.id, () => play(available(route, x => long ? x.arc : x.review)));
}
if (long) {
  for (let q; (q = available(route, x => x.arc || x.road || x.clan));) play(q);
  const done = new Set(route.saga().done);
  for (const arc of ARCS) assert.ok(done.has(arc.quests.at(-1).id), arc.id);
  for (const road of ROADS) for (const q of road.quests) assert.ok(done.has(q.id), q.id);
}
for (let q; (q = available(route, x => x.act && x.id !== 'm4-3'));) play(q);
assert.equal(tally(route.saga().choices).settled, 15);
assert.ok(route.log.clears > 0 && route.log.kills > 0);
assert.ok(route.saga().done.includes(melee ? 'm3-4b' : 'm3-4a'));
report(route, 'before decision');
const fork = checkpoint(route);

for (const ending of ENDINGS) {
  const bot = resume(fork, { 'm-ending': ending });
  const finale = 'm4-4' + ending[0];
  bot.play('m4-3');
  assert.deepEqual(bot.saga().available.filter(q => q.id.startsWith('m4-4')).map(q => q.id), [finale]);
  assert.ok(!available(bot, q => q.id === 'm4-5'));
  bot.play(finale);
  assert.ok(bot.log.bosses.includes(finale), 'final boss death must be witnessed');
  const hits = bot.log.bossHits[finale];
  assert.ok(hits?.dealt > 0, 'the player must have hit the final boss');
  console.log(JSON.stringify({ finale, playerHits: hits.dealt, bossHits: hits.taken, hitSpanMs: hits.last - hits.first }));
  bot.play('m4-5');
  report(bot, ending);
  assert.ok(bot.log.deaths <= 3, JSON.stringify(bot.log.falls));
  const saved = checkpoint(bot);
  const restored = resume(saved);
  const v = restored.saga();
  assert.equal(v.ending, ending);
  assert.equal(v.act, 5);
  assert.equal(v.choices['m-ending'], ending);
  assert.equal(v.choices['m-sure'], 'sure');
  assert.ok(v.done.includes('m4-5'));
  assert.deepEqual(v.done.filter(id => id.startsWith('m4-4')), [finale]);
  assert.equal(available(restored, q => q.act), undefined);
  restored.send({ t: 'saga', op: 'accept', id: finale });
  restored.tick();
  assert.equal(restored.p.gold, saved.gold);
  assert.deepEqual(restored.saga().done, v.done);
}
