// The company of the road: Tarin Esh, Dessa Rowan, Oda Kesh and Una Brin, their nine tales and the four desks they keep
// (shared/saga/company.js, shared/saga/services.js, shared/sim/services.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { OATHS, OATH_BY_ID, ROUTES } from '../../shared/oaths.js';
import { COMPANY, QUEST_BY_ID, CHOICES } from '../../shared/saga/index.js';
import { SERVICES, TERMS, FOREWARNED, RECOLLECTION, FAULTS } from '../../shared/saga/services.js';
import * as saga from '../../shared/sim/saga.js';
import * as company from '../../shared/sim/services.js';
import { openRift } from '../../shared/sim/rifts.js';
import { PROPERTY } from '../../shared/property.js';
import { validate } from '../lib/validate.js';

const world = (saved = null, oath = 'oath-09') => {
  const sim = createSim({ seed: 15015, campaign: false, bots: 0, rifts: false, firstEventMs: 1e12 }), S = sim._S;
  sim.addPlayer('a', { name: 'a', oath, cls: 'ninja' }, null);
  const p = S.players.get('a'); p.lvl = 30; p.gold = 500;
  const run = (n = 1) => { const out = []; for (let i = 0; i < n; i++) { p.hp = p.mhp; out.push(...sim.tick(1 / 20)); } return out.filter((o) => o.to === 'a' || o.to === '*').map((o) => o.msg?.e).filter(Boolean); };
  const stand = (at) => S.place(p, at.x + 1, at.z, 'test');
  const npc = (role, oath) => S.ents.get(`n-${oath}-${role}`);
  const send = (m) => { const c = validate(m); assert.ok(c, JSON.stringify(m)); sim.handle('a', c); };
  const ask = (n, option) => { stand(n); send(option ? { t: 'interact', id: n.id, option } : { t: 'interact', id: n.id }); const ev = run(); return { ...ev.find((e) => e.type === 'npc'), ev }; };
  if (saved) { saga.join(S, p, { saga: saved }); run(21); }
  return { sim, S, p, run, stand, npc, send, ask };
};
const finished = (choices = {}) => ({ done: ['graft-1', 'storm-1', 'm3-5', ...COMPANY.flatMap((c) => c.quests.map((q) => q.id))], choices });

test('Tarin stands in every town, apart from everybody, and never twice in one view; Dessa keeps to the Graft Sanctuary', () => {
  const { S } = world(), tarins = S.npcs.filter((n) => n.role === 'wayfarer'), dessas = S.npcs.filter((n) => n.role === 'handler');
  assert.deepEqual(tarins.map((n) => n.oath), OATHS.map((o) => o.id)); assert.deepEqual(dessas.map((n) => n.oath), ['oath-07']);
  for (const n of [...tarins, ...dessas]) {
    assert.ok(Math.abs(S.groundY(n.x, n.z) - n.y) < .5, n.id);
    for (const o of S.npcs) if (o !== n) assert.ok(Math.hypot(o.x - n.x, o.z - n.z) > 3, `${n.id} crowds ${o.id}`);
    for (const t of tarins) if (t !== n && n.role === 'wayfarer') assert.ok(Math.hypot(t.x - n.x, t.z - n.z) > 700);
  }
});

/** Walk one tale to its end through the same messages a player sends; deeds of arms are credited as the systems credit them. */
function playThrough(w, id, picks) {
  const { S, p, run, stand, npc, ask, send } = w, q = QUEST_BY_ID[id];
  const giver = () => npc(q.giver, q.giver === 'wayfarer' ? 'oath-12' : q.realm); // he can be asked in any town at all
  let e = ask(giver());
  for (let i = 0; i < 3 && !e.options.some((o) => o.id === `sg:${id}`); i++) e = ask(giver(), 'sg:more');
  assert.ok(e.options.some((o) => o.id === `sg:${id}`), `${id} is not on offer`);
  e = ask(giver(), `sg:${id}`); ask(giver(), `sg:${id}:yes`);
  const walked = [];
  for (let i = 0; i < 60 && p.saga.active.has(id); i++) {
    const a = p.saga.active.get(id), step = q.steps[a.step], v = saga.view(p, S).active.find((x) => x.id === id);
    assert.ok(v.waypoint || ['kill', 'help', 'bring'].includes(step.do), `${id}.${a.step} points nowhere`);
    if (walked.at(-1) !== a.step) walked.push(a.step);
    if (step.npc) {
      const n = S.npcs.find((x) => Math.hypot(x.x - v.waypoint?.x, x.z - v.waypoint?.z) < .2) ?? npc(step.npc, step.realm);
      assert.equal(n.role, step.npc);
      if (step.do === 'bring') a.got = { ...step.need };
      if (step.do === 'choose') ask(n, `sg:${id}:${picks[step.key]}`);
      else if (step.do === 'check') {
        const wrong = Object.keys(step.opts).find((k) => !step.opts[k].right), right = Object.keys(step.opts).find((k) => step.opts[k].right);
        const again = ask(n, `sg:${id}:${wrong}`);
        assert.ok(again.text && again.text !== step.ask && again.options.some((o) => o.id === `sg:${id}:${right}`));
        assert.equal(p.saga.active.get(id).step, a.step, 'a wrong reading costs nothing and settles nothing');
        ask(n, `sg:${id}:${right}`);
      } else ask(n);
    } else if (step.do === 'scout') { S.place(p, v.waypoint.x, v.waypoint.z, 'test'); run(12); }
    else { // arms: the saga's own tests cover how these are counted
      saga.join(S, p, { saga: { ...saga.save(p), active: { [id]: { step: a.step, n: 999 } } } });
      if (v.waypoint) S.place(p, v.waypoint.x, v.waypoint.z, 'test');
      if (step.do === 'hold') run(60);
      else if (step.do === 'help') S.deed(p, { kind: 'aid', oath: step.realm, x: p.x, z: p.z });
      else { const m = S.mobs.find((x) => x.alive && (step.do === 'hunt' ? x.saga?.startsWith(id) : x.oath === step.realm && x.role === (step.what ?? 'common') && !x.saga)) ?? (run(30), S.mobs.find((x) => x.alive && x.saga?.startsWith(id))); S.place(p, m.x, m.z, 'test'); S.kill(m, p); }
      run();
    }
  }
  assert.ok(p.saga.done.has(id), `${id} stalled at step ${p.saga.active.get(id)?.step}`);
  return walked;
}

test('all nine tales can be walked to the end, by either answer, and each answer has its own errand', () => {
  for (const side of [0, 1]) {
    const w = world({ done: ['graft-1', 'storm-1', 'm3-5'], choices: { 'm-report': side ? 'apart' : 'joint' } });
    for (const c of COMPANY) for (const q of c.quests) {
      const key = q.steps.find((s) => s.do === 'choose').key, picks = { [key]: Object.keys(CHOICES[key].opts)[side] }, skipped = q.steps.map((s, i) => [s, i]).filter(([s]) => s.if?.did?.[key] && s.if.did[key] !== picks[key]).map(([, i]) => i);
      w.run(21);
      const walked = playThrough(w, q.id, picks);
      assert.equal(w.p.saga.choices[key], picks[key]);
      assert.deepEqual(walked, q.steps.map((_, i) => i).filter((i) => !skipped.includes(i)), `${q.id}, ${picks[key]}`);
    }
    assert.deepEqual(company.view(w.p, w.S).open, Object.keys(SERVICES), 'both answers open every desk');
  }
});

test('no desk answers before its tale is done, or from anybody else, and rubbish is met politely', () => {
  const w = world({ done: [] }), tarin = w.npc('wayfarer', 'oath-09');
  assert.ok(!w.ask(tarin).options.some((o) => o.id.startsWith('co-')));
  assert.match(w.ask(tarin, 'co-records').text, /no such desk/);
  const d = world(finished()), other = d.npc('chronicler', 'oath-09');
  for (const o of ['co-routing', 'co-school', 'co-care', 'co-', 'co-constructor', 'co-records']) assert.ok(!/undefined/.test(d.ask(other, o)?.text ?? ''), o);
  for (const o of ['co-records:oath-99', 'co-records:__proto__', 'co-try:rise:constructor', 'co-send:gold']) assert.ok(!/undefined|NaN/.test(d.ask(d.npc('wayfarer', 'oath-09'), o)?.text ?? ''), o);
  assert.equal(d.ask(d.npc('handler', 'oath-07'), 'co-send:gold').text.includes('undefined'), false);
});

test('Tarin: fact in one column, recollection in the other, and the road is kinder afterwards', () => {
  assert.deepEqual(Object.keys(RECOLLECTION), OATHS.map((o) => o.id));
  const copy = world(finished({ 'way-copies': 'redact' })), n = copy.npc('wayfarer', 'oath-09'), to = ROUTES.find((r) => r.includes('oath-09')).find((x) => x !== 'oath-09');
  assert.ok(copy.ask(n).options.some((o) => o.id === 'co-records'));
  assert.ok(copy.ask(n, 'co-records').options.filter((o) => o.id.startsWith('co-records:')).length >= 1);
  const e = copy.ask(n, `co-records:${to}`);
  assert.match(e.text, /^"Fact: .* Recollection: /); assert.match(e.text, /a page out/); assert.ok(!/undefined|NaN/.test(e.text));
  const m = e.ev.find((x) => x.type === 'mark'); assert.ok(m && Math.hypot(m.x - OATH_BY_ID[to].center[0], m.z - OATH_BY_ID[to].center[1]) < 2);
  assert.ok(copy.p.company.warned > copy.S.t + FOREWARNED.ms - 5000);
  // the sealed book is asked for first, and is then exact
  const seal = world(finished({ 'way-copies': 'seal' })), s = seal.npc('wayfarer', 'oath-09');
  assert.ok(!/Fact/.test(seal.ask(s, `co-records:${to}`).text)); assert.equal(seal.p.company.warned, 0);
  seal.S.t += TERMS.seal.wait + 1;
  const t = seal.ask(s, `co-records:${to}`).text; assert.match(t, /Fact: /); assert.ok(!/a page out/.test(t));
});

test('Dessa: a mount looked over, and a load sent to camp at a walk, for what the chosen terms say', () => {
  for (const [terms, T] of [['pool', TERMS.pool], ['small', TERMS.small]]) {
    const w = world(finished({ 'care-charter': terms })), { S, p } = w, n = w.npc('handler', 'oath-07');
    assert.match(w.ask(n, 'co-send').text, /which camp|up to|at the most|not carrying/i);
    w.ask(n, 'co-care'); assert.ok(p.company.sound > S.t + T.sound - 5000);
    p.camp.camps.push({ x: 0, z: 0, ry: 0, oath: 'oath-09', parts: [] }); p.wilds.materials.timber = 60; p.gold = 100;
    const e = w.ask(n, 'co-send:timber'); assert.match(e.text, new RegExp(`^"${T.load} `));
    assert.equal(p.camp.storage.timber, T.load); assert.equal(p.wilds.materials.timber, 60 - T.load); assert.equal(p.gold, 100 - T.coins);
    p.gold = 0; w.ask(n, 'co-send:timber'); assert.equal(p.camp.storage.timber, T.load, 'nothing goes unpaid');
  }
});

test('Oda: what has been seen, by how many, and one of them marked on the map', () => {
  for (const terms of ['office', 'audits']) {
    const w = world(finished({ 'proof-table': terms })), n = w.npc('chronicler', 'oath-03');
    w.stand(n); assert.match(w.ask(n, 'co-routing').text, /Nobody has seen anything/);
    for (let i = 0; i < 4; i++) openRift(w.S, { x: n.x + 200 + i * 60, z: n.z }, null, 20);
    const e = w.ask(n, 'co-routing'); assert.match(e.text, /tear/i); assert.ok(!/undefined|NaN/.test(e.text), e.text);
    assert.equal(e.options.filter((o) => o.id.startsWith('co-routing:')).length, TERMS[terms].shown);
    const m = w.ask(n, 'co-routing:0').ev.find((x) => x.type === 'mark'); assert.equal(m.x, Math.round(n.x + 200));
  }
});

test('Una: a wrong hand is only asked again, and enough faults met teach a pair of hands to mend in one go', () => {
  for (const f of FAULTS) assert.equal(Object.values(f.tries).filter((t) => t[1]).length, 1, f.id);
  for (const terms of ['local', 'open']) {
    const w = world(finished({ 'una-school': terms })), { S, p } = w, n = w.npc('chronicler', 'oath-15'), T = TERMS[terms];
    for (let i = 0; i < T.lessons; i++) {
      assert.equal(p.company.handy, false);
      const e = w.ask(n, 'co-school'), f = FAULTS[i], bad = Object.keys(f.tries).find((k) => !f.tries[k][1]), good = Object.keys(f.tries).find((k) => f.tries[k][1]);
      assert.ok(e.text.includes(f.see)); assert.ok(w.ask(n, `co-try:${f.id}:${bad}`).options.some((o) => o.id === `co-try:${f.id}:${good}`)); assert.equal(p.company.learned.length, i);
      w.ask(n, `co-try:${f.id}:${good}`);
    }
    assert.equal(p.company.handy, true); assert.equal(p.gold, 500 - T.coins * T.lessons);
    const jar = S.property.towns[0].list[0]; jar.pub.stage = 'broken'; S.property.worn.add(jar); w.stand(jar); w.run();
    w.send({ t: 'interact', id: jar.id }); w.run(); assert.equal(jar.pub.stage, 'whole');
    assert.ok(PROPERTY[jar.pub.sub]);
  }
});

test('what the desks gave survives a save, and an old or broken save does no harm', () => {
  const w = world(finished({ 'una-school': 'open' })); w.p.company.learned.push('rise'); w.p.company.sound = w.S.t + 60000;
  const s = JSON.parse(JSON.stringify(company.save(w.p))), v = world(finished());
  company.join(v.S, v.p, { company: s }); assert.deepEqual(v.p.company.learned, ['rise']); assert.ok(v.p.company.sound > v.S.t + 50000);
  for (const bad of [undefined, null, 7, 'x', [], { company: 4 }, { company: { learned: 'rise', handy: 'yes', warned: NaN, sound: -5 } }, { company: { learned: [{}, '__proto__'], warned: 1e18 } }]) {
    company.join(v.S, v.p, bad); assert.deepEqual(v.p.company.learned, []); assert.equal(v.p.company.handy, false); assert.ok(v.p.company.warned <= v.S.t + FOREWARNED.ms);
    assert.ok(JSON.stringify(company.view(v.p, v.S)));
  }
});

test('Tarin and Dessa greet a player by what was decided with them', () => {
  const said = (done, choices, role) => { const w = world({ done, choices }); return w.ask(w.npc(role, 'oath-07')).text; };
  const t = [said(['way-1'], { 'way-legend': 'correct' }, 'wayfarer'), said(['way-1'], { 'way-legend': 'audit' }, 'wayfarer'), said(['way-1', 'way-2'], { 'way-copies': 'seal' }, 'wayfarer'), said(['way-1', 'way-2'], { 'way-copies': 'redact' }, 'wayfarer'),
    said(['care-1'], { 'care-trail': 'rest' }, 'handler'), said(['care-1'], { 'care-trail': 'mend' }, 'handler'), said(['care-1', 'care-2'], { 'care-charter': 'pool' }, 'handler'), said(['care-1', 'care-2'], { 'care-charter': 'small' }, 'handler')];
  assert.equal(new Set(t).size, t.length);
});
