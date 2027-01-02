// How long the player waits: frames from a press to the first visible answer, and whether everything a blow causes
// speaks on the same frame. Runs the real combat module and the real controller in the real update order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { ContactGate, MAX_HOLD_MS } from './timing.js';
import { COMBAT_TIMING, PRESS_TO_CONTACT, contactTime, strikeLead } from '../three/combat-clips.js';

registerHooks({ resolve(id, context, next) {
  return next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, context);
} });
const { init } = await import('./index.js');
const { PlayerController, TUNING } = await import('../actors/controller.js');
const { lockReach } = await import('./targeting.js');
const { createSim } = await import('../../../shared/sim/index.js');
const FRAME = 1000 / 60;

async function stage({ latency = 50 } = {}) {
  const bus = new Bus(), pressed = new Set(), log = [], actors = new Map(), updates = [], wire = [];
  let time = 1000, frame = 0;
  const note = (what, extra) => log.push({ what, frame, time, ...extra });
  const root = { isObject3D: true, position: new Vector3(), rotation: { y: 0 } };
  const player = { id: 'p', kind: 'player', cls: 'ninja', alive: true, root, position: root.position, strikeContact: 0, mhp: 400,
    body: { height: 1.8, animator: { setState(s) { if (s !== this.state) note(`state:${s}`); this.state = s; }, state: 'loco', yawVel: 0, speed: 0 } },
    playAnim(clip, opts) { this.strikeContact = contactTime(clip) - strikeLead(clip); note('anim', { clip, slot: opts?.slot }); },
    faceToward(x, z, d) { this.controller.faceToward(x, z, d); } };
  const input = { state: { moveX: 0, moveY: 0 }, gameplayEnabled: true, isDown: () => false, consume: k => pressed.delete(k) };
  const ctx = { bus, scene: new Scene(), character: { oath: 'oath-09', cls: 'ninja' }, input, clock: { time: 0 },
    actors: { player, get: id => actors.get(id), forEach: fn => actors.forEach(fn) }, collision: {}, world: { heightAt: () => 0 },
    net: { selfId: 'p', entities: new Map(), send: m => { note(`send:${m.t}`); wire.push({ m, at: time + latency, x: root.position.x, z: root.position.z }); } },
    addUpdate: (fn, order) => { updates.push({ fn, order }); updates.sort((a, b) => a.order - b.order); }, gameplayNow: () => time,
    vfx: { castEffect: () => { note('trail'); return { stop() {} }; }, impact: () => note('sparks'), play: () => note('burst') } };
  player.controller = new PlayerController(ctx, player, () => 0); player.controller.grounded = true;
  ctx.addUpdate(dt => player.controller.update(dt), 20);
  const combat = await init(ctx);
  for (const t of ['combat:cast', 'combat:floater', 'camera:kick', 'camera:shake', 'juice:hitstop', 'juice:hit', 'juice:kill', 'player:dodge', 'player:jump']) bus.on(t, p => note(t, { p }));
  bus.on('net:ev', e => note(`ev:${e.type}`));
  const server = e => { if (!ctx.holdBlow(e)) bus.emit('net:ev', e); };
  return { log, ctx, combat, player, input, wire, server, bus,
    foe(id, z) { const a = { id, kind: 'mob', alive: true, position: new Vector3(0, 0, z), mhp: 100, headY: 1.6 }; actors.set(id, a); return a; },
    press: k => pressed.add(k), get frame() { return frame; }, get time() { return time; },
    first: w => log.find(l => l.what === w),
    step(n = 1) { for (let i = 0; i < n; i++) { for (const u of updates) u.fn(FRAME / 1000); pressed.clear(); time += FRAME; frame++; } } };
}

test('attack, technique, dodge and jump answer on the frame of the press', async () => {
  for (const [key, signs] of [['slot0', ['anim', 'trail', 'combat:cast', 'send:cast']], ['slot1', ['anim', 'trail', 'combat:cast', 'send:cast']],
    ['dodge', ['state:dodge', 'player:dodge', 'send:dodge']], ['jump', ['state:jump', 'player:jump']]]) {
    const s = await stage(); s.foe('m', 2.5); s.step(3); s.log.length = 0;
    const at = s.frame; s.press(key); s.step(1);
    for (const sign of signs) assert.equal(s.first(sign)?.frame - at, 0, `${key}: ${sign}`);
    if (key === 'slot0') {
      // Turning belongs to the same frame: the body reads the new facing after the press, not a frame later.
      assert.ok(s.player.controller.faceT > 0 && s.player.controller.faceT < .6, 'the controller already used it this frame');
    }
    s.combat.dispose();
  }
});

test('a press up to 0.15 s early is answered the moment the body is free', async () => {
  const s = await stage(); s.foe('m', 2.5); s.step(2); s.press('slot0'); s.step(1);
  const cd = s.combat.remaining(0); assert.ok(cd > .3);
  while (s.combat.remaining(0) > .22) s.step(1);
  s.log.length = 0; s.press('slot0'); s.step(20); assert.equal(s.first('anim'), undefined, 'a press that early was not meant for this one');
  s.press('slot0'); s.step(1); while (s.combat.remaining(0) > .14) s.step(1);
  s.log.length = 0; s.press('slot0'); s.step(1); assert.equal(s.first('anim'), undefined);
  s.step(12); assert.ok(s.first('anim'), 'the early press became the next strike');
  // dodge: second press 150 ms before the cooldown ends
  s.press('dodge'); s.step(1); while (s.player.controller.dodgeCd > .15) s.step(1);
  s.log.length = 0; s.press('dodge'); s.step(12); assert.ok(s.first('player:dodge'), 'an early dodge is kept');
  s.combat.dispose();
});

test('dodge cuts a swing at any point; a jump cuts a roll once its untouchable part is over', async () => {
  const s = await stage(); s.foe('m', 2.5); s.step(2); s.press('slot0'); s.step(3); s.press('dodge'); const at = s.frame; s.step(1);
  assert.equal(s.first('player:dodge').frame, at);
  s.step(5); s.press('jump'); s.step(1); assert.equal(s.first('player:jump'), undefined, 'the roll still protects');
  while (s.player.controller.dodgeT >= 0 && s.player.controller.dodgeT < TUNING.dodgeIFrames[1] - .02) s.step(1);
  s.press('jump'); s.step(3); assert.ok(s.first('player:jump')); assert.ok(TUNING.dodgeTime - TUNING.dodgeIFrames[1] > .05);
  s.combat.dispose();
});

test('a strike that falls just short steps in, lands in reach and stays under the sim speed limit', async () => {
  const s = await stage(), foe = s.foe('m', 0), reach = lockReach(s.combat.hotbar[0], foe); foe.position.z = reach + 1;
  s.combat.setTarget('m'); s.step(2); s.log.length = 0; s.press('slot0'); const at = s.frame; s.step(1);
  assert.equal(s.first('anim').frame, at, 'the swing starts at once'); assert.ok(s.player.root.position.z > .05, 'and the body moves on that frame');
  s.step(14);
  const cast = s.wire.find(w => w.m.t === 'cast'); assert.ok(cast, 'the sim was told');
  assert.ok(reach + 1 - cast.z <= reach, `in reach when judged: ${(reach + 1 - cast.z).toFixed(2)} of ${reach.toFixed(2)}`);
  const said = s.wire[s.wire.indexOf(cast) - 1].m; assert.equal(said.t, 'move'); assert.ok(Math.abs(said.z - cast.z) < .02, 'after the position it was swung from');
  assert.ok(s.first('send:cast').time - s.first('anim').time <= 220);
  // The authoritative rules, replaying exactly what was sent while sprinting in, stepping and sprinting on.
  const r = await stage(), prey = r.foe('m', 0); r.input.state = { moveX: 0, moveY: 1, sprint: true }; r.combat.setTarget('m');
  r.step(40); for (let i = 0; i < 4; i++) { prey.position.z = r.player.root.position.z + reach + 1.2; r.press('slot0'); r.step(50); }
  const sim = createSim({ seed: 7, bots: 0, campsPerRegion: 6, firstEventMs: 1e9 }); sim.addPlayer('c', { t: 'hello', name: 'T', oath: 'oath-04', cls: 'ninja' });
  const p = sim._S.players.get('c'), x0 = p.x, z0 = p.z, t0 = r.wire[0].at; let clock = t0;
  for (let i = 0; i < 40; i++) sim.tick(.05);
  sim._S.corrections = sim._S.stats.corrections; p.budgetT = sim._S.t;
  for (const w of r.wire.filter(w => w.m.t === 'move')) {
    while (clock + 50 <= w.at) { sim.tick(.05); clock += 50; }
    sim.handle('c', { ...w.m, x: x0 + w.m.x, z: z0 + w.m.z, y: p.y });
  }
  assert.equal(sim._S.stats.corrections, sim._S.corrections, 'the sim accepted every step');
  assert.ok(Math.abs(p.z - z0 - r.wire.filter(w => w.m.t === 'move').at(-1).m.z) < .05, 'and stands where the hero stands');
  r.combat.dispose();
  // steering away refuses it
  const b = await stage(), far = b.foe('m', reach + 1); b.combat.setTarget('m'); b.input.state.moveY = -1; b.step(1); b.press('slot0'); b.step(1);
  assert.ok(b.player.root.position.z <= 0); assert.ok(far);
  s.combat.dispose(); b.combat.dispose();
});

test('number, kick, hit-stop, sparks and kill all speak on the frame the blade arrives', async () => {
  const s = await stage(), foe = s.foe('m', 2.5); s.step(2); s.log.length = 0; s.press('slot0'); s.step(1);
  const clip = s.first('anim').clip, contact = contactTime(clip) - strikeLead(clip), t0 = s.first('anim').time;
  s.step(2);
  s.server({ type: 'hit', src: 'p', dst: 'm', ability: 'basic/ninja', element: 'frost', amount: 60, crit: true, x: 0, z: 2.5 });
  s.server({ type: 'death', id: 'm', killer: 'p' });
  assert.equal(s.first('ev:hit'), undefined, 'the sim answered before the blade got there'); assert.ok(s.ctx.awaitsBlow('m'));
  s.step(30);
  const signs = ['ev:hit', 'combat:floater', 'juice:hit', 'camera:kick', 'juice:hitstop', 'sparks', 'ev:death', 'juice:kill'].map(w => [w, s.first(w)]);
  const frames = new Set(signs.map(([w, l]) => { assert.ok(l, w); return l.frame; }));
  assert.equal(frames.size, 1, signs.map(([w, l]) => `${w}@${l.frame}`).join(' '));
  const late = signs[0][1].time - t0; assert.ok(late >= contact * 1000 - .1 && late <= contact * 1000 + FRAME + .1, `${late} ms for contact ${contact * 1000}`);
  assert.ok(foe); s.combat.dispose();
});

test('no own strike takes longer than a third of a second to land, and what happens to you never waits', () => {
  for (const clip of ['attack_1', 'attack_2', 'attack_3', 'attack_4', 'heavy_slam', 'dash_strike']) {
    const left = COMBAT_TIMING[clip].contact - strikeLead(clip);
    assert.ok(left <= PRESS_TO_CONTACT + 1e-9 && left >= .15, `${clip} ${left}`); assert.ok(left * 1000 <= MAX_HOLD_MS);
  }
  const g = new ContactGate(id => id === 'me'), out = []; g.swing(0, 200);
  assert.ok(!g.hold({ type: 'hit', src: 'foe', dst: 'me' }, 50)); assert.ok(!g.hold({ type: 'hit', src: 'me', dst: 'x', ability: 'codex/a' }, 50));
  assert.ok(g.hold({ type: 'hit', src: 'me', dst: 'x', ability: 'basic/ninja' }, 50)); assert.ok(g.hold({ type: 'loot', id: 'me' }, 60));
  assert.ok(!g.hold({ type: 'hit', src: 'foe', dst: 'me' }, 70)); assert.ok(!g.hold({ type: 'cast', src: 'foe' }, 70));
  g.release(199, e => out.push(e.type)); assert.deepEqual(out, []); g.release(200, e => out.push(e.type)); assert.deepEqual(out, ['hit', 'loot']); assert.ok(!g.awaits('x'));
});

test('a chain grows: each tier stops, kicks, sparks and numbers more than the one before', async () => {
  const { cameraFor, hitStopMs, strikeTier, STRIKE_TIERS, floaterStyle } = await import('./juice-logic.js');
  const feel = { hitStop: .05, shake: .25 }, tiers = ['attack_1', 'attack_3', 'attack_4'].map(c => strikeTier(c));
  assert.deepEqual(tiers.map(t => t.id), ['light', 'heavy', 'finisher']); assert.equal(strikeTier('attack_3', true), STRIKE_TIERS.finisher);
  const row = t => [hitStopMs({ dmg: 20, mhp: 200, feel, tier: t }), cameraFor({ dmg: 20, mhp: 200, feel, tier: t }).kick, cameraFor({ dmg: 20, mhp: 200, feel, tier: t }).shake, t.sparks, floaterStyle({ amount: 20, mhp: 200, own: true, weight: t.number }).scale];
  const rows = tiers.map(row);
  for (let i = 0; i < 5; i++) assert.ok(rows[0][i] < rows[1][i] && rows[1][i] < rows[2][i], `channel ${i}: ${rows.map(r => r[i])}`);
  assert.deepEqual(rows.map(r => r[0]), [50, 80, 110]); assert.ok(rows[2][0] <= 120, 'a finisher never outlasts a kill');
});
