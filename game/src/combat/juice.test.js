import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import {
  ComboTracker, COMBO_WINDOW_MS, comboTier, hitSeverity, hitStopMs, cameraFor, floaterStyle, popScale, arcOffset, lowHpPulse,
} from './juice-logic.js';
import { startReaction, applyReaction, reactionCurve, deathProgress } from '../three/juice-react.js';
import { warningPhase } from './strike-warning.js';
import { createJuice } from './juice.js';

test('combo counts consecutive hits inside the 2.5 s window and resets after a gap', () => {
  const c = new ComboTracker();
  assert.equal(c.hit(0), 1); assert.equal(c.hit(1000), 2); assert.equal(c.hit(1000 + COMBO_WINDOW_MS), 3);
  assert.equal(c.expire(1000 + COMBO_WINDOW_MS * 2 - 1), false);
  assert.ok(c.remaining(1000 + COMBO_WINDOW_MS * 1.5) > 0.4);
  assert.equal(c.expire(1000 + COMBO_WINDOW_MS * 2 + 1), true); assert.equal(c.count, 0);
  assert.equal(c.hit(99999), 1); assert.equal(c.best, 3);
  assert.equal(comboTier(1), null); assert.equal(comboTier(5).name, 'fierce'); assert.equal(comboTier(45).name, 'oathbound');
});

test('hit-stop: light hits never freeze, heavy / crit hits stay within 40–90 ms, kills take 90', () => {
  assert.equal(hitStopMs({ dmg: 5, mhp: 400 }), 0);
  assert.equal(hitStopMs({ dmg: 300, mhp: 400, dot: true }), 0);
  assert.equal(hitStopMs({ dmg: 0, mhp: 400, crit: true }), 0);
  const crit = hitStopMs({ dmg: 10, mhp: 400, crit: true });
  assert.ok(crit >= 40 && crit <= 90, `crit ${crit}`);
  const heavy = hitStopMs({ dmg: 150, mhp: 400 });
  assert.ok(heavy >= 40 && heavy <= 90, `heavy ${heavy}`);
  assert.ok(hitStopMs({ dmg: 400, mhp: 400, crit: true }) >= heavy);
  assert.equal(hitStopMs({ dmg: 1, mhp: 400, kill: true }), 90);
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
