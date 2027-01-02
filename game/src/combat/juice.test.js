import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import {
  ComboTracker, COMBO_WINDOW_MS, comboTier, hitSeverity, hitStopMs, cameraFor, floaterStyle, popScale, arcOffset, lowHpPulse,
  STRIKE_TIERS, blastFor, contactPoint, strikeTier, weightOf,
} from './juice-logic.js';
import { startReaction, applyReaction, reactionCurve, deathProgress } from '../three/juice-react.js';
import { createStrikeWarnings, warningPhase } from './strike-warning.js';
import { createJuice } from './juice.js';
import { createJuiceBursts, SPRAY_LIFE } from '../three/juice-death.js';

test('combo counts consecutive hits inside the 2.5 s window and resets after a gap', () => {
  const c = new ComboTracker();
  assert.equal(c.hit(0), 1); assert.equal(c.hit(1000), 2); assert.equal(c.hit(1000 + COMBO_WINDOW_MS), 3);
  assert.equal(c.expire(1000 + COMBO_WINDOW_MS * 2 - 1), false);
  assert.ok(c.remaining(1000 + COMBO_WINDOW_MS * 1.5) > 0.4);
  assert.equal(c.expire(1000 + COMBO_WINDOW_MS * 2 + 1), true); assert.equal(c.count, 0);
  assert.equal(c.hit(99999), 1); assert.equal(c.best, 3);
  assert.equal(comboTier(1), null); assert.equal(comboTier(5).name, 'fierce'); assert.equal(comboTier(45).name, 'oathbound');
});

test('hit-stop: light hits never freeze, heavy / crit hits stay within 50–100 ms, kills take 120', () => {
  assert.equal(hitStopMs({ dmg: 5, mhp: 400 }), 0);
  assert.equal(hitStopMs({ dmg: 300, mhp: 400, dot: true }), 0);
  assert.equal(hitStopMs({ dmg: 0, mhp: 400, crit: true }), 0);
  const crit = hitStopMs({ dmg: 10, mhp: 400, crit: true });
  assert.ok(crit >= 50 && crit <= 100, `crit ${crit}`);
  const heavy = hitStopMs({ dmg: 150, mhp: 400 });
  assert.ok(heavy >= 50 && heavy <= 100, `heavy ${heavy}`);
  assert.ok(hitStopMs({ dmg: 400, mhp: 400, crit: true }) >= heavy);
  assert.equal(hitStopMs({ dmg: 1, mhp: 400, kill: true }), 120);
  assert.ok(hitSeverity({ dmg: 400, mhp: 100 }) <= 1);
});

test('camera response scales with damage; taken hits shake harder than dealt ones', () => {
  const small = cameraFor({ dmg: 5, mhp: 500 }), big = cameraFor({ dmg: 200, mhp: 500 });
  assert.ok(big.kick > small.kick && big.shake > small.shake);
  const taken = cameraFor({ dmg: 60, mhp: 200, taken: true }), dealt = cameraFor({ dmg: 60, mhp: 200 });
  assert.ok(taken.shake > dealt.shake);
  assert.ok(cameraFor({ dmg: 50, mhp: 200, crit: true }).fov > 0);
  assert.equal(cameraFor({ dmg: 50, mhp: 200, dot: true }).kick, 0);
  assert.equal(cameraFor({ dmg: 0 }).shake, 0);
});

test('damage numbers: crits and big hits are larger, colour follows element / heal / taken', () => {
  const plain = floaterStyle({ kind: 'damage', text: '12', amount: 12, mhp: 400, element: 'fire', own: true });
  const crit = floaterStyle({ kind: 'crit', text: '30', amount: 30, mhp: 400, element: 'fire', own: true });
  const huge = floaterStyle({ kind: 'damage', amount: 300, mhp: 400, own: true });
  assert.ok(crit.scale > plain.scale && crit.pop > plain.pop);
  for (const f of [plain, crit, floaterStyle({ kind: 'damage', amount: 9, dot: true }), floaterStyle({ kind: 'heal', text: '+8' })]) assert.ok(f.life <= 0.6, 'a number is gone within 0.6 s');
  assert.equal(crit.color, '#ff4b36');
  assert.ok(huge.scale > plain.scale);
  assert.equal(plain.color, '#ff9a4a');
  assert.equal(floaterStyle({ kind: 'heal', text: '+8' }).color, '#8cf08a');
  assert.equal(floaterStyle({ kind: 'damage', amount: 9, taken: true }).color, '#fff0dc');
  assert.notEqual(floaterStyle({ kind: 'crit', amount: 9, taken: true }).color, crit.color, 'a critical taken never looks like one landed');
  assert.ok(floaterStyle({ kind: 'damage', amount: 9, dot: true, own: true }).scale < plain.scale);
  assert.ok(floaterStyle({ kind: 'damage', amount: 9 }).scale < floaterStyle({ kind: 'damage', amount: 9, own: true }).scale);
  assert.ok(floaterStyle({ kind: 'damage', amount: 12, mhp: 400, own: true, combo: 20 }).scale > plain.scale);
  assert.ok(floaterStyle({ kind: 'kill' }).scale > crit.scale);
  // pop: snaps above 1, settles to 1, shrinks while fading
  assert.ok(popScale(0.08, 1.5) > 1.4); assert.equal(popScale(0.5), 1); assert.ok(popScale(0.99) < 1);
  const a = arcOffset(0.5, 60, 30, -1); assert.ok(a.y < -40 && a.x < 0);
  assert.equal(arcOffset(0, 60, 30, 1).y, 0);
});

test('low-HP pulse starts under 35 % and quickens as HP drops', () => {
  assert.equal(lowHpPulse(80, 100).level, 0);
  assert.equal(lowHpPulse(0, 100).level, 0);
  const a = lowHpPulse(30, 100), b = lowHpPulse(5, 100);
  assert.ok(b.level > a.level && b.period < a.period);
});

test('hit reaction leans along the blow, restores exactly; dead creatures sink and dissolve', () => {
  const root = new Group(), bodyRoot = new Group(); root.add(bodyRoot); bodyRoot.position.set(0.1, 0.2, 0.3);
  const actor = { kind: 'mob', alive: true, root, body: { root: bodyRoot, height: 2 }, deadT: 0 };
  startReaction(actor, 1, 0, 1); // blow travels +z (actor faces +z): lean forward
  let m = applyReaction(actor, 0.04);
  assert.equal(m, 1);
  assert.ok(bodyRoot.rotation.x > 0.2 && bodyRoot.scale.y < 1 && bodyRoot.position.z > 0.3);
  for (let i = 0; i < 30; i++) applyReaction(actor, 1 / 60);
  assert.deepEqual([bodyRoot.position.x, bodyRoot.position.y, bodyRoot.position.z], [0.1, 0.2, 0.3]);
  assert.equal(bodyRoot.rotation.x, 0); assert.equal(bodyRoot.scale.y, 1);
  assert.equal(reactionCurve(1), 0); assert.equal(reactionCurve(0.04), 1);
  actor.alive = false; actor.deadT = 0.5; assert.equal(applyReaction(actor, 0.01), 1);
  actor.deadT = 10; m = applyReaction(actor, 0.01);
  assert.equal(m, 0); assert.ok(bodyRoot.position.y < 0.2 - 1);
  assert.equal(deathProgress(0), 0); assert.equal(deathProgress(99), 1);
  actor.alive = true; assert.equal(applyReaction(actor, 0.01), 1); assert.equal(bodyRoot.position.y, 0.2);
});

test('strike warning sweep reaches the rim at impact and flashes in the last moment', () => {
  assert.ok(warningPhase(0).sweep === 0 && warningPhase(1).sweep === 1);
  assert.ok(warningPhase(0.5).sweep > 0.5);
  assert.equal(warningPhase(0.5).urgent, 0); assert.ok(warningPhase(0.95).urgent > 0.5);
});

function fakeCtx() {
  const handlers = new Map(), emitted = [];
  const bus = { on(t, fn) { (handlers.get(t) ?? handlers.set(t, []).get(t)).push(fn); return () => {}; }, emit(t, p) { emitted.push([t, p]); for (const fn of handlers.get(t) ?? []) fn(p); } };
  const mk = (id, kind, x, mhp = 100) => ({ id, kind, position: new Vector3(x, 0, 0), mhp, hp: mhp, headY: 1.7, alive: true });
  const player = { ...mk('me', 'player', 0, 200), isSelf: true };
  const wolf = mk('wolf', 'mob', 3, 100);
  const actors = { player, get: (id) => (id === 'me' ? player : id === 'wolf' ? wolf : null) };
  return { ctx: { bus, actors, net: { selfId: 'me', entities: new Map() }, quality: { name: 'low' } }, emitted, player, wolf };
}

test('juice emits hit / combo / kill / hitstop events for the local player only', () => {
  const { ctx, emitted, wolf, player } = fakeCtx();
  const isSelf = (id) => id === 'me';
  const juice = createJuice(ctx, { isSelf, actorOf: (id) => ctx.actors.get(id), elementOfActor: () => 'fire' });
  juice.onHit({ type: 'hit', src: 'me', dst: 'wolf', amount: 10, crit: false, element: 'fire' }, wolf);
  const r = juice.onHit({ type: 'hit', src: 'me', dst: 'wolf', amount: 60, crit: true, element: 'fire' }, wolf);
  assert.equal(r.combo, 2);
  const hits = emitted.filter(([t]) => t === 'juice:hit').map(([, p]) => p);
  assert.equal(hits.length, 2);
  assert.deepEqual(Object.keys(hits[0]).slice(0, 4), ['dmg', 'crit', 'targetIsPlayer', 'element']);
  assert.equal(hits[1].crit, true); assert.equal(hits[1].targetIsPlayer, false);
  assert.ok(emitted.some(([t, p]) => t === 'juice:combo' && p.count === 2));
  assert.ok(emitted.some(([t]) => t === 'juice:hitstop'));
  assert.ok(emitted.some(([t]) => t === 'camera:kick'));
  assert.ok(juice.animScale(wolf) < 1 && juice.animScale(player) < 1);
  // someone else's fight: no juice
  const before = emitted.length;
  juice.onHit({ type: 'hit', src: 'other', dst: 'wolf', amount: 99 }, wolf);
  assert.equal(emitted.length, before);
  // being hit shakes and does not extend the streak
  juice.onHit({ type: 'hit', src: 'wolf', dst: 'me', amount: 40, element: 'fire' }, player);
  assert.ok(emitted.some(([t, p]) => t === 'juice:hit' && p.targetIsPlayer));
  assert.ok(emitted.some(([t]) => t === 'camera:shake'));
  juice.onDeath({ type: 'death', id: 'wolf', killer: 'me' });
  const kill = emitted.find(([t]) => t === 'juice:kill')[1];
  assert.deepEqual(kill, { id: 'wolf', x: 3, y: 0, z: 0, element: 'fire', boss: false });
  assert.ok(emitted.some(([t, p]) => t === 'combat:floater' && p.kind === 'kill'));
  juice.dispose();
});

test('the camera rests within half a second, answers the size of the blow, and ignores scratches and burns', () => {
  for (const taken of [true, false]) for (const dmg of [1, 20, 90, 500]) for (const crit of [true, false]) for (const tier of Object.values(STRIKE_TIERS)) assert.ok(cameraFor({ dmg, mhp: 200, crit, taken, tier }).duration <= 0.45);
  assert.equal(cameraFor({ dmg: 5, mhp: 400 }).shake, 0); assert.equal(cameraFor({ dmg: 2, mhp: 400, taken: true }).shake, 0);
  assert.deepEqual(cameraFor({ dmg: 90, mhp: 200, taken: true, dot: true }), { shake: 0, duration: 0, kick: 0, fov: 0, push: 0 });
  const push = (tier) => cameraFor({ dmg: 20, mhp: 200, tier }).push;
  assert.equal(push(STRIKE_TIERS.light), 0.1); assert.equal(push(STRIKE_TIERS.heavy), 0.2); assert.ok(push(STRIKE_TIERS.finisher) > 0.2);
  const small = blastFor(3, 2), big = blastFor(12, 2), off = blastFor(12, 20);
  assert.ok(big.shake > small.shake && small.shake > 0 && off.shake < big.shake / 3 && blastFor(12, 40).shake === 0 && big.duration <= 0.45);
});

test('a blow weighs what its swing says, and more when it takes more', () => {
  assert.equal(weightOf({ severity: 0.1 }).id, 'light'); assert.equal(weightOf({ severity: 0.1, crit: true }).id, 'heavy'); assert.equal(weightOf({ severity: 0.9 }).id, 'finisher');
  assert.equal(weightOf({ severity: 0.1, tier: strikeTier('attack_4') }).id, 'finisher');
  const src = { position: new Vector3(0, 0, 0), headY: 1.9 }, dst = { position: new Vector3(0, 0, 4), headY: 3, radius: 1 };
  const at = contactPoint(src, dst); assert.ok(at.z === 3 && at.x === 0 && at.dz === 1 && at.y > 1 && at.y < 1.6, JSON.stringify(at));
});

/** Two bodies, a clock in hand and everything the juice says. */
function pair() {
  const real = performance.now; let t = 1000; performance.now = () => t;
  const said = [], bus = { emit: (type, p) => said.push({ type, p }), on: () => () => {} };
  const me = { id: 'me', isSelf: true, kind: 'player', position: new Vector3(0, 0, 0), headY: 1.9, strikeContact: 0.16, lastMove: 'attack_1' };
  const wolf = { id: 'w', kind: 'mob', role: 'common', mhp: 200, headY: 1.2, radius: 0.5, position: new Vector3(0, 0, 2) }, actors = new Map([['me', me], ['w', wolf]]);
  const juice = createJuice({ bus, scene: new Group(), quality: { name: 'high' }, net: { selfId: 'me', entities: new Map() }, actors: { player: me } }, { isSelf: (id) => id === 'me', actorOf: (id) => actors.get(id), elementOfActor: () => 'fire' });
  return { juice, me, wolf, said, of: (type) => said.filter((e) => e.type === type).map((e) => e.p), go: (ms) => { t += ms; juice.update(ms / 1000); }, done: () => { performance.now = real; juice.dispose(); } };
}

test('a blow speaks once, at the near side of the victim, and only a heavy one softens the lens', () => {
  const s = pair();
  try {
    s.juice.onHit({ src: 'me', dst: 'w', amount: 20, ability: 'basic/swords' }, s.wolf);
    const [hit] = s.of('hit:landed'); assert.equal(s.of('hit:landed').length, 1); assert.equal(hit.tier, 'light'); assert.ok(!hit.big && hit.dz === 1 && hit.z === 1.5 && hit.y > 0.3 && hit.y < 1);
    assert.equal(s.of('lens:focus').length, 0); assert.equal(s.of('camera:shake').length, 0); assert.deepEqual([s.of('camera:kick')[0].dz, s.of('camera:kick')[0].push], [1, 0.1]);
    const light = s.juice.bursts().active; assert.ok(light >= 8 && light <= 15, `${light}`);
    s.go(300); s.go(600); s.me.lastMove = 'attack_4'; s.juice.onHit({ src: 'me', dst: 'w', amount: 20, ability: 'basic/swords' }, s.wolf);
    assert.equal(s.of('hit:landed')[1].big, true); assert.ok(s.of('lens:focus')[0].strength > 0.8); assert.ok(s.juice.bursts().active > 25 && s.juice.bursts().active <= 40);
    s.juice.onHit({ src: 'me', dst: 'w', amount: 20, dot: true }, s.wolf); assert.equal(s.of('hit:landed').length, 2, 'a burn lands no blow');
  } finally { s.done(); }
});

test('a struck body waits out the freeze where it stood, then catches up without a jump', () => {
  const s = pair();
  try {
    s.me.lastMove = 'attack_4'; s.juice.onHit({ src: 'me', dst: 'w', amount: 40, ability: 'basic/swords' }, s.wolf);
    const ms = s.of('juice:hitstop')[0].ms; assert.ok(ms >= 100 && ms <= 120);
    let last = 2, t = 0, world = 2; const seen = [];
    for (; t < 400; t += 16) { world = Math.min(3, 2 + t / 200); s.wolf.position.z = world; s.juice.place(s.wolf, 0.016); seen.push(s.wolf.position.z); if (t < ms) assert.equal(s.wolf.position.z, 2); assert.ok(s.wolf.position.z - last < 0.2 && s.wolf.position.z >= last); last = s.wolf.position.z; s.go(16); }
    assert.equal(last, 3);
    assert.equal(s.juice.animScale(s.wolf), 1);
  } finally { s.done(); }
});

test('a flurry never holds a body still for good', () => {
  const s = pair();
  try { let frozen = 0; for (let t = 0; t < 2000; t += 20) { if (t % 100 === 0) s.juice.onHit({ src: 'me', dst: 'w', amount: 10, ability: 'basic/swords' }, s.wolf); if (s.juice.animScale(s.wolf) < 1) frozen += 20; s.go(20); } assert.ok(frozen > 200 && frozen < 1100, `${frozen} ms of 2000`); } finally { s.done(); }
});

test('no freeze outlasts 120 ms, however many blows or falls feed it, and sparks never wait for a kill', () => {
  const s = pair();
  try {
    s.juice.freeze(['w'], 160); let held = 0; for (; s.juice.animScale(s.wolf) < 1 && held < 400; held += 5) { if (held % 40 === 0) s.juice.freeze(['w'], 110); s.go(5); }
    assert.ok(held <= 125, `${held} ms`);
    s.go(500); s.wolf.role = 'boss'; s.juice.onDeath({ id: 'w', killer: 'me' }); let t = 0; for (; s.juice.animScale(s.me) < 1 && t < 400; t += 5) s.go(5); assert.ok(t >= 100 && t <= 125, `a boss's fall: ${t} ms`);
    s.go(500); const other = { id: 'x', alive: false }; s.juice.onDeath({ id: 'w', killer: 'me' }); assert.equal(s.juice.animScale(other), 1, 'only the two bodies of the blow are held');
  } finally { s.done(); }
});

test('the struck body shivers along the blow while it is held, and comes back to exactly where it stood', () => {
  const s = pair();
  try {
    s.me.lastMove = 'attack_4'; s.juice.onHit({ src: 'me', dst: 'w', amount: 40, ability: 'basic/swords' }, s.wolf);
    const j = s.wolf._jolt; assert.ok(j && j.dz === 1 && j.dur <= .121 && j.amp >= .008 && j.amp <= .03); assert.equal(s.me._jolt, undefined, 'never the one who strikes');
    const root = new Group(), body = { root: new Group() }; body.root.position.set(.1, .2, .3); root.add(body.root);
    const held = { kind: 'mob', alive: true, root, body, _jolt: { ...j } }; let far = 0, turns = 0, was = 0;
    for (let t = 0; t < .2; t += .008) { applyReaction(held, .008, .04); const d = body.root.position.z - .3; assert.equal(body.root.position.x, .1); far = Math.max(far, Math.abs(d)); if (d * was < 0) turns++; if (d) was = d; }
    assert.ok(far > j.amp * .6 && far <= j.amp + 1e-9 && turns >= 2, `${far} ${turns}`); assert.deepEqual(body.root.position.toArray(), [.1, .2, .3]);
    held._jolt = { ...j }; for (let t = 0; t < .1; t += .01) { applyReaction(held, .01, .04, true); assert.equal(body.root.position.z, .3, 'still under reduced motion'); }
    s.go(600); s.wolf._jolt = null; s.wolf.role = 'boss'; s.juice.onHit({ src: 'me', dst: 'w', amount: 40, ability: 'basic/swords' }, s.wolf); assert.ok(s.wolf._jolt.amp < j.amp * .4);
  } finally { s.done(); }
});

test('slivers are solid and lit, fly on through the freeze, and are gone within 0.4 s', () => {
  const scene = new Group(), b = createJuiceBursts(scene, 'high'), m = b.mesh.material;
  assert.ok(m.isMeshStandardMaterial && !m.transparent && scene.children.length === 1);
  b.spray(0, 1, 0, 0, 1, '#ff9a4a', '#b9ab95', 34, 2); b.update(0.016); const z = () => { let most = 0; for (let i = 0; i < b.mesh.count; i++) most = Math.max(most, b.mesh.instanceMatrix.array[i * 16 + 14]); return most; };
  for (let t = 0.016; t < 0.1; t += 0.016) b.update(0.016);
  assert.ok(z() > 0.25, `${z()} m out while the two bodies are still held`);
  for (let t = 0.1; t < SPRAY_LIFE; t += 0.016) b.update(0.016); b.update(0.016); b.update(0.016); assert.equal(b.active, 0); assert.equal(b.mesh.visible, false);
  const low = createJuiceBursts(scene, 'low'); assert.equal(low.spray(0, 1, 0, 0, 1, '#fff', null, 34, 2), 19); b.dispose(); low.dispose();
});

test('a slam that comes down craters the ground, pushes the camera away from it and is told to everyone; far off it is nothing', async () => {
  const handlers = {}, said = [], boss = { kind: 'mob', creature: { archetype: 'boar', oath: 'oath-02' }, position: { x: 0, y: 0, z: 0 }, root: { rotation: { y: 0 } } }, me = { id: 'me', alive: true, position: { x: 0, y: 0, z: 9 } };
  const warnings = createStrikeWarnings({ scene: new Group(), bus: { on: (n, fn) => { handlers[n] = fn; return () => {}; }, emit: (type, p) => said.push({ type, p }) }, vfx: {}, actors: { get: () => boss, player: me } }, () => 0);
  await new Promise((r) => setTimeout(r, 30));
  const fall = (move) => { said.length = 0; handlers['net:ev']({ type: 'cast', src: 'b', move, wind: .9, dir: { x: 0, z: 1 }, aim: { x: 0, y: 0, z: 4 }, radius: 5 }); warnings.update(.95); return Object.fromEntries(said.map((e) => [e.type, e.p])); };
  const near = fall('slam'); assert.equal(near['ground:stamp'].kind, 'crater'); assert.ok(near['hit:landed'].big); assert.ok(near['camera:kick'].dz > 0.9 && near['camera:kick'].push > 0); assert.ok(near['camera:shake'].duration <= 0.45 && near['lens:focus'].strength > 0);
  assert.equal(fall('nova')['ground:stamp'], undefined, 'a nova breaks no ground');
  me.position.z = 60; assert.deepEqual(Object.keys(fall('slam')), []); warnings.dispose();
});
