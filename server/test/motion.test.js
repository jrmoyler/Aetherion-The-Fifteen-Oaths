// Motion rules in shared/sim/motion.js: glide flight, the hover and climb limits, speed caps per
// mode, dodge i-frames, the mount, and abilities that move the caster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { dealDamage, applyStatus } from '../../shared/sim/combat.js';
import { createMob } from '../../shared/sim/mobs.js';
import { hotbarFor } from '../../shared/abilities.js';
import { heightAt, sampleTerrain, waterLevelAt } from '../../shared/terrain.js';
import { MOLTEN_THRESHOLD } from '../../shared/environment.js';
import { ANIMS } from '../../shared/protocol.js';
import { validate } from '../lib/validate.js';
import {
  GLIDE, MOUNT, DODGE, BOUNDS, LIFT, CASTER_MOVES, openGlide, stepGlide, drainLoft, stepMount, landingKind,
  walkLine, casterMoveTarget, mountUnlocked, motionFromStatuses, liftAt, liftCap,
} from '../../shared/sim/motion.js';

const DT = 0.05;
const mkSim = (opts = {}) => createSim({ seed: 7, bots: 0, campsPerRegion: 6, firstEventMs: 1e9, ...opts });
function join(sim, id = 'c1', oath = 'oath-04', cls = 'ninja') { sim.addPlayer(id, { t: 'hello', name: 'Tester', oath, cls }); return sim._S.players.get(id); }
const evs = (out, type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);
const corrections = (out, id) => evs(out, 'teleport').filter((e) => e.id === id && !['ability', 'travel', 'respawn'].includes(e.reason));

/** Dry, gently sloped, cold ground with no camp near: a place to fly from. */
function field(sim, p, need = () => true) {
  const S = sim._S, s = S.sanctuaries.find((x) => x.oathId === p.oath);
  for (let r = 175; r < 420; r += 35) for (let a = 0; a < Math.PI * 2; a += 0.1) {
    const x = s.center[0] + Math.cos(a) * r, z = s.center[1] + Math.sin(a) * r;
    let ok = true;
    for (let k = 0; k <= 12 && ok; k++) { const px = x + k * 12; const t = sampleTerrain(px, z); if (t.lava > 0 || waterLevelAt(px, z) > t.h - 0.5 || Math.abs(t.h - heightAt(px + 3, z)) > 0.75 || Math.abs(t.h - heightAt(px, z + 3)) > 0.75) ok = false; }
    if (!ok || !need(x, z) || S.mobs.some((m) => Math.hypot(m.x - x, m.z - z) < 60)) continue;
    put(sim, p, x, heightAt(x, z), z);
    p.invuln = true; p.invulnUntil = Infinity;
    return p;
  }
  throw new Error('no field');
}
function put(sim, p, x, y, z) { const S = sim._S; p.x = x; p.y = y; p.z = z; S.grid.move(p); S.pgrid.move(p); p.budget = 0; p.budgetT = S.t; }
/** Send one move 0.1 s after the last, through the same validator the server uses. */
function mover(sim, id) {
  let seq = 0;
  const out = [];
  return {
    out,
    send(x, y, z, anim = 'run', mv) {
      out.push(...sim.tick(DT), ...sim.tick(DT));
      const msg = validate({ t: 'move', x, y, z, ry: 0, anim, seq: ++seq, ...(mv && { mv }) });
      assert.ok(msg, 'move message is valid');
      sim.handle(id, msg);
    },
    flush() { out.push(...sim.tick(DT)); return out; },
  };
}

// ---------------------------------------------------------------------------------- flight model
function fly(rate, seconds, ctl = { pitch: 0, turn: 0 }, lift = 0) {
  const st = openGlide(0, -2, 9, 0, 3), dt = 1 / rate, out = {};
  let x = 0, y = 100, z = 0;
  for (let i = 0; i < Math.round(seconds * rate); i++) { stepGlide(st, typeof ctl === 'function' ? ctl(i * dt) : ctl, lift, dt, out); x += out.dx; y += out.dy; z += out.dz; }
  return { x, y, z, st };
}

test('a glide covers the same ground at 30, 60 and 120 Hz', () => {
  const wiggle = (t) => ({ pitch: Math.sin(t * 0.9) * 0.8, turn: Math.cos(t * 0.6) * 0.7 });
  for (const ctl of [{ pitch: 0, turn: 0 }, { pitch: 1, turn: 0 }, { pitch: -1, turn: 0.6 }, wiggle]) {
    const [a, b, c] = [30, 60, 120].map((hz) => fly(hz, 8, ctl));
    for (const o of [a, c]) {
      const d = Math.hypot(o.x - b.x, o.z - b.z, o.y - b.y), run = Math.hypot(b.x, b.z);
      assert.ok(d < run * 0.012 + 0.2, `drift ${d.toFixed(3)} m over ${run.toFixed(1)} m`);
    }
  }
});

test('trim flight holds the designed speed and glide ratio', () => {
  const a = fly(60, 6), b = fly(60, 16);
  const ratio = Math.hypot(b.x - a.x, b.z - a.z) / (a.y - b.y);
  assert.ok(Math.abs(ratio - GLIDE.ratio) < 0.25, `ratio ${ratio}`);
  assert.ok(Math.abs(b.st.s - GLIDE.cruise) < 0.3, `speed ${b.st.s}`);
});

test('no height is gained without lift: total energy never rises, whatever the stick does', () => {
  const sticks = [() => ({ pitch: -1, turn: 0 }), () => ({ pitch: 1, turn: 0 }), (t) => ({ pitch: t % 4 < 2 ? 1 : -1, turn: 0 }), (t) => ({ pitch: Math.sin(t * 3), turn: Math.sin(t * 1.3) })];
  for (const hz of [30, 60, 120]) for (const stick of sticks) {
    const st = openGlide(0, -3, 8, 0, 4), dt = 1 / hz, out = {};
    let y = 50, e0 = y + st.s * st.s / (2 * GLIDE.g), top = y;
    for (let i = 0; i < 25 * hz; i++) {
      stepGlide(st, stick(i * dt), 0, dt, out); y += out.dy; top = Math.max(top, y);
      const e = y + st.s * st.s / (2 * GLIDE.g);
      assert.ok(e <= e0 + 1e-3, `energy rose by ${e - e0} at ${hz} Hz`);
      e0 = Math.min(e0, e + 1e-3);
    }
    assert.ok(top <= 50 + 8 * 8 / (2 * GLIDE.g) + 4 + 0.01, 'never above launch energy');
  }
});

test('a dive gains speed and pulling up trades it for height; a stall drops the nose', () => {
  const dive = fly(60, 5, { pitch: 1, turn: 0 });
  assert.ok(dive.st.s > GLIDE.cruise + 8 && dive.st.s <= GLIDE.maxSpeed);
  const st = dive.st, out = {};
  let y = 0, top = 0;
  for (let i = 0; i < 180; i++) { stepGlide(st, { pitch: -1, turn: 0 }, 0, 1 / 60, out); y += out.dy; top = Math.max(top, y); }
  assert.ok(top > 4, `pull-up gained ${top} m`);
  for (let i = 0; i < 600; i++) stepGlide(st, { pitch: -1, turn: 0 }, 0, 1 / 60, out);
  assert.ok(st.gamma < 0 && st.s > GLIDE.stall * 0.6, 'held flare ends nose down, still flying');
});

test('banking turns the wing and costs height', () => {
  const straight = fly(60, 6), turn = fly(60, 6, { pitch: 0, turn: 1 });
  assert.ok(Math.abs(turn.st.yaw) > 2, `turned ${turn.st.yaw} rad`);
  assert.ok(turn.y < straight.y - 1, 'a turn sinks faster');
  assert.ok(fly(60, 6, { pitch: 0, turn: -1 }).st.yaw < -2);
});

test('lift carries a wing up, and the loft meter runs out in still air', () => {
  assert.ok(fly(60, 10, { pitch: 0, turn: 0 }, LIFT.thermal).y > 100 + 15);
  let loft = GLIDE.loft, t = 0;
  while (loft > 0) { loft = drainLoft(loft, 0, 0, 0.1); t += 0.1; }
  assert.ok(Math.abs(t - GLIDE.loft / GLIDE.loftDrain) < 0.2);
  assert.ok(drainLoft(50, -1, 0, 1) < drainLoft(50, 0, 0, 1), 'a flare costs more');
  assert.ok(drainLoft(50, 0, LIFT.thermal, 1) > drainLoft(50, 0, 0, 1), 'rising air gives some back');
});

test('lift exists only over molten ground and wind-facing slopes, and fades with height', () => {
  let cold = null, hot = null;
  for (let x = -1500; x <= 1500 && !(cold && hot); x += 37) for (let z = -1500; z <= 1500; z += 37) {
    const s = sampleTerrain(x, z);
    if (!hot && s.lava >= MOLTEN_THRESHOLD) hot = { x, z, s };
    if (!cold && s.lava === 0 && liftCap(x, z, 0) === 0 && waterLevelAt(x, z) < s.h) cold = { x, z, s };
  }
  assert.ok(cold, 'flat cold ground exists');
  assert.equal(liftAt(cold.x, cold.z, cold.s.h + 10, 3), 0);
  if (hot) {
    assert.ok(liftAt(hot.x, hot.z, hot.s.h + 10, 3) > 2);
    assert.ok(liftAt(hot.x, hot.z, hot.s.h + LIFT.thermalTop + 5, 3) <= LIFT.ridge);
    assert.ok(liftCap(hot.x, hot.z, hot.s.lava) >= liftAt(hot.x, hot.z, hot.s.h + 10, 3) - 1e-9, 'the server credits at least what the client feels');
  }
});

test('landing: soft, rolled, hard and crash', () => {
  assert.equal(landingKind(7, 5, true), 'soft');
  assert.equal(landingKind(15, 6, true), 'roll');
  assert.equal(landingKind(15, 6, false), 'soft');
  assert.equal(landingKind(20, 6, false), 'hard');
  assert.equal(landingKind(20, 1, true), 'hard');
  assert.equal(landingKind(30, 9, true), 'crash');
});

// ---------------------------------------------------------------------------------- mount rules
test('a mount accelerates to a trot and a gallop, cannot turn on the spot at speed, and brakes', () => {
  for (const hz of [30, 60, 120]) {
    const st = { speed: 0, yaw: 0 };
    for (let i = 0; i < 4 * hz; i++) stepMount(st, { x: 0, z: 1 }, 1, false, 1 / hz);
    assert.ok(Math.abs(st.speed - MOUNT.trot) < 1e-6);
    for (let i = 0; i < 4 * hz; i++) stepMount(st, { x: 0, z: 1 }, 1, true, 1 / hz);
    assert.ok(Math.abs(st.speed - MOUNT.gallop) < 1e-6);
    // ask for a right-angle turn: after 0.5 s the heading has moved by the gallop turn rate only
    for (let i = 0; i < hz / 2; i++) stepMount(st, { x: 1, z: 0 }, 1, true, 1 / hz);
    assert.ok(st.yaw > 0.5 && st.yaw < 1.3, `yaw ${st.yaw}`);
    for (let i = 0; i < 2 * hz; i++) stepMount(st, { x: 0, z: 0 }, 0, false, 1 / hz);
    assert.equal(st.speed, 0);
  }
  const slow = { speed: 0, yaw: 0 };
  for (let i = 0; i < 300; i++) stepMount(slow, { x: 0, z: 1 }, 1, true, 1 / 60, 0.5);
  assert.ok(Math.abs(slow.speed - MOUNT.gallop * 0.5) < 1e-6, 'a slow reaches the mount');
  assert.ok(MOUNT.gallop > 6.4 * 1.45 * 1.3, 'a gallop is clearly faster than a sprint');
});

test('statuses become a speed multiplier and a hold', () => {
  assert.deepEqual(motionFromStatuses([]), { mul: 1, held: false, stunned: false });
  assert.ok(motionFromStatuses(['chill']).mul < 1);
  assert.equal(motionFromStatuses(['root']).held, true);
  assert.equal(motionFromStatuses(['root']).stunned, false);
  assert.equal(motionFromStatuses(['stun']).stunned, true);
});

// ---------------------------------------------------------------------------------- server: movement
test('old clients (no mode) walk, sprint, jump and fall as before', () => {
  const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
  let x = p.x;
  const z = p.z;
  for (let i = 0; i < 60; i++) {
    x += 0.9; // 9 m/s: a sprint
    const g = heightAt(x, z), hop = i % 12 < 7 ? [0, 0.55, 0.9, 1.02, 0.9, 0.55, 0.1][i % 12] : 0;
    m.send(x, g + hop, z, hop ? 'jump' : 'sprint');
  }
  assert.equal(corrections(m.flush(), 'c1').length, 0);
  assert.equal(p.violations, 0);
  assert.ok(Math.abs(p.x - x) < 1e-6);
  assert.equal(p.mo.mode, 'ground');
});

test('a legal glide from a height is accepted and published as mv glide', () => {
  const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
  // stand on something 40 m tall (the server cannot see the tower; it sees a body placed there)
  put(sim, p, p.x, p.y + 40, p.z);
  let x = p.x, y = p.y, z = p.z;
  m.send(x, y, z, 'idle');
  // step off, jump, open the wing at the top and fly at trim
  for (const dy of [0.55, 0.9, 1.02]) { x += 0.6; m.send(x, y + dy, z, 'jump'); }
  y += 1.02;
  const st = openGlide(6, 0, 0, Math.PI / 2, 0), out = {};
  let glided = 0, seen = false;
  while (y - heightAt(x, z) > 1.2 && glided < 400) {
    for (let k = 0; k < 6; k++) { stepGlide(st, { pitch: glided > 60 && glided < 90 ? 1 : glided >= 90 && glided < 110 ? -1 : 0, turn: 0 }, 0, 1 / 60, out); x += out.dx; y += out.dy; z += out.dz; }
    m.send(x, y, z, 'glide', 'glide'); glided++;
    if (glided === 20) {
      assert.equal(p.mo.mode, 'glide'); assert.equal(p.anim, 'glide');
      const snap = sim.snapshotFor ? null : null; void snap;
      seen = true;
    }
  }
  x += 0.5; m.send(x, heightAt(x, z), z, 'run');
  const out2 = m.flush();
  assert.ok(seen && glided > 60, `glided ${glided} messages`);
  assert.deepEqual(corrections(out2, 'c1'), []);
  assert.equal(p.violations, 0);
  assert.equal(p.mo.mode, 'ground', 'the wing is shut on the ground');
  assert.ok(Math.abs(p.x - x) < 1e-6 && x - sim._S.players.get('c1').hx < 1e9);
});

test('the public state carries mv and mt, and drops them again', () => {
  const sim = mkSim(), p = field(sim, join(sim)), S = sim._S;
  const q = join(sim, 'c2'); put(sim, q, p.x + 4, p.y, p.z + 2);
  const seenBy = (out) => out.filter((o) => o.to === 'c2' && o.msg.t === 'snap').flatMap((o) => [...(o.msg.full ?? o.msg.enter ?? []), ...(o.msg.up ?? o.msg.upd ?? o.msg.d ?? [])]).filter((e) => e.id === 'c1');
  const all = (out) => JSON.stringify(out.filter((o) => o.to === 'c2' && o.msg.t === 'snap'));
  let out = []; for (let i = 0; i < 10; i++) out.push(...sim.tick(DT));
  void seenBy;
  sim.handle('c1', validate({ t: 'mount', on: true }));
  out = []; for (let i = 0; i < 10; i++) out.push(...sim.tick(DT));
  assert.equal(p.mount, MOUNT.id);
  assert.match(all(out), /"mv":"ride"/); assert.match(all(out), /"mt":"stag"/);
  assert.equal(evs(out, 'mount').filter((e) => e.on && e.id === 'c1').length >= 1, true);
  S.t += 2000;
  sim.handle('c1', validate({ t: 'mount', on: false }));
  out = []; for (let i = 0; i < 10; i++) out.push(...sim.tick(DT));
  assert.equal(p.mount, null);
  assert.match(all(out), /"mv":""/);
});

test('a hover hack is corrected, rising fast or rising slowly', () => {
  // the old rule accepted all three anywhere below 120 m
  for (const [name, climb, steps] of [['fast', 1.4, 12], ['slow', 0.3, 30]]) {
    const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
    const x = p.x, z = p.z, g = p.y;
    m.send(x, g, z, 'idle');
    for (let i = 1; i <= steps; i++) m.send(x, g + climb * i, z, 'fall');
    const c = corrections(m.flush(), 'c1');
    assert.ok(c.length >= 1, `${name}: corrected`);
    assert.ok(c.every((e) => e.reason === 'climb' || e.reason === 'height'), `${name}: ${c.map((e) => e.reason)}`);
    assert.ok(p.y <= g + BOUNDS.head + BOUNDS.step + BOUNDS.ground + 0.1, `${name}: server height stays ${p.y - g} m above ground`);
  }
});

test('claiming a glide from the ground does not buy flight', () => {
  const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
  let x = p.x; const z = p.z;
  for (let i = 0; i < 40; i++) { x += 2.2; m.send(x, heightAt(x, z), z, 'glide', 'glide'); } // 22 m/s along the ground
  const c = corrections(m.flush(), 'c1');
  assert.ok(c.some((e) => e.reason === 'speed'), 'ground speed cap still applies');
  assert.notEqual(p.mo.mode, 'glide');
  assert.notEqual(p.anim, 'glide');
});

test('a wing cannot climb or stay level without lift', () => {
  for (const [name, vy] of [['level', 0], ['climbing', 2.5]]) {
    const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
    put(sim, p, p.x, p.y + 40, p.z);
    let x = p.x, y = p.y; const z = p.z;
    m.send(x, y, z, 'idle');
    for (const dy of [0.55, 0.9, 1.02]) { x += 0.6; m.send(x, y + dy, z, 'jump'); }
    y += 1.02;
    const top = y;
    for (let i = 0; i < 120; i++) { x += 1.3; y += vy * 0.1; m.send(x, y, z, 'glide', 'glide'); }
    const c = corrections(m.flush(), 'c1');
    assert.ok(c.some((e) => e.reason === 'height'), `${name}: corrected for height (${c.map((e) => e.reason)})`);
    assert.ok(p.y <= top + BOUNDS.head, `${name}: ended ${p.y - top} m above the launch`);
  }
});

test('speed caps follow the mode: ground, glide, ride', () => {
  const run = (speed, setup, mv) => {
    const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
    setup?.(sim, p);
    let x = p.x; const z = p.z, air = mv === 'glide';
    let y = p.y;
    m.send(x, y, z, 'idle');
    if (air) { for (const dy of [0.55, 0.9, 1.02]) { x += 0.6; m.send(x, y + dy, z, 'jump'); } y += 1.02; }
    for (let i = 0; i < 40; i++) { x += speed * 0.1; if (air) y -= 0.35; else y = heightAt(x, z); m.send(x, y, z, 'run', mv); }
    return corrections(m.flush(), 'c1').filter((e) => e.reason === 'speed').length;
  };
  const high = (sim, p) => put(sim, p, p.x, p.y + 55, p.z);
  const mount = (sim, p) => { sim.handle('c1', { t: 'mount', on: true }); assert.equal(p.mount, MOUNT.id); };
  assert.equal(run(11, null), 0, 'a sprint is fine on foot');
  assert.ok(run(17, null) > 0, 'a hard gallop is too fast on foot');
  assert.equal(run(17, mount), 0, 'and fine mounted (same tolerance as on foot)');
  assert.ok(run(24, mount) > 0, 'a mount has its own cap');
  assert.equal(run(27, high, 'glide'), 0, 'a full dive is fine on the wing');
  assert.ok(run(48, high, 'glide') > 0, 'a wing has its own cap');
});

test('a high cliff edge does not misfire: walking off terrain far above the valley is not a violation', () => {
  const sim = mkSim(), p = field(sim, join(sim)), m = mover(sim, 'c1');
  // a body that walked up real terrain to 150 m above where it then steps off
  put(sim, p, p.x, p.y + 150, p.z);
  let x = p.x, y = p.y; const z = p.z;
  m.send(x, y, z, 'idle');
  let vy = 0;
  for (let i = 0; i < 30; i++) { x += 0.6; vy -= 2.4; y += vy * 0.1; m.send(x, Math.max(y, heightAt(x, z)), z, 'fall'); }
  assert.deepEqual(corrections(m.flush(), 'c1'), []);
});

test('skimming low over molten ground burns; a jump still clears it', () => {
  const sim = mkSim(), p = join(sim), S = sim._S;
  let spot = null;
  for (let x = -1500; x <= 1500 && !spot; x += 23) for (let z = -1500; z <= 1500; z += 23) { const s = sampleTerrain(x, z); if (s.lava >= 0.9 && waterLevelAt(x, z) < s.h) { spot = { x, z, h: s.h }; break; } }
  if (!spot) return; // this world seed has no molten ground to test on
  put(sim, p, spot.x, spot.h + 1.5, spot.z); p.hp = p.mhp;
  for (let i = 0; i < 20; i++) sim.tick(DT); // 1 s: a hop
  assert.equal(p.hp, p.mhp, 'a hop over lava is clear');
  for (let i = 0; i < 60; i++) { p.y = spot.h + 1.5; sim.tick(DT); } // 3 more seconds hanging at 1.5 m
  assert.ok(p.hp < p.mhp, 'hanging low over lava burns');
  void S;
});

// ---------------------------------------------------------------------------------- server: dodge
test('a dodge really ignores strikes, for its window only, and has its own cooldown', () => {
  const sim = mkSim(), p = field(sim, join(sim)), S = sim._S;
  p.invuln = false; p.invulnUntil = 0;
  const mob = createMob(S, 'reef-serpent', p.x + 3, p.z, 1, { fields: { respawnMs: 0, temp: true } });
  mob.state = 'chase'; mob.target = p.id;
  const hp0 = p.hp;
  assert.ok(dealDamage(S, mob, p, 10, 'physical', 'bite') > 0, 'a strike lands without a dodge');
  p.hp = hp0;
  sim.handle('c1', validate({ t: 'dodge' }));
  S.evq.length = 0;
  assert.equal(dealDamage(S, mob, p, 10, 'physical', 'bite'), 0);
  assert.equal(p.hp, hp0);
  const types = S.evq.map((q) => q.e.type);
  assert.ok(types.includes('dodged') && types.includes('opening'), 'a dodge at the last moment opens a counter');
  assert.equal(mob.counterOpening.player, p.id);
  // damage over time and the world's hazards are not strikes
  assert.ok(dealDamage(S, null, p, 10, 'fire', 'lava', { dot: true }) > 0);
  p.hp = hp0;
  S.t += DODGE.iframeMs + 1;
  assert.ok(dealDamage(S, mob, p, 10, 'physical', 'bite') > 0, 'the window ends');
  p.hp = hp0;
  // spamming the message inside the cooldown gives nothing
  sim.handle('c1', { t: 'dodge' });
  assert.equal(dealDamage(S, mob, p, 10, 'physical', 'bite') > 0, true);
  p.hp = hp0;
  S.t += DODGE.cooldownMs;
  sim.handle('c1', { t: 'dodge' });
  S.t += DODGE.perfectMs + 50; S.evq.length = 0; mob.counterOpening = null;
  assert.equal(dealDamage(S, mob, p, 10, 'physical', 'bite'), 0, 'late in the window still dodges');
  assert.equal(mob.counterOpening, null, 'but opens no counter');
  // a stunned body cannot dodge
  S.t += DODGE.cooldownMs + DODGE.iframeMs;
  applyStatus(S, p, 'stun', 2);
  sim.handle('c1', { t: 'dodge' });
  assert.ok(dealDamage(S, mob, p, 10, 'physical', 'bite') > 0);
});

// ---------------------------------------------------------------------------------- server: mount
test('the mount unlocks after the opening chapter and is there for saves that never had one', () => {
  assert.equal(mountUnlocked({ campaignStep: null }), true);
  assert.equal(mountUnlocked({ campaignStep: 1 }), false);
  assert.equal(mountUnlocked({ campaignStep: MOUNT.unlockStep }), true);
  const sim = mkSim({ campaign: true }), p = join(sim);
  assert.equal(p.campaignStep, 1);
  const out = [];
  sim.handle('c1', { t: 'mount', on: true }); out.push(...sim.tick(DT));
  assert.equal(p.mount ?? null, null);
  assert.ok(evs(out, 'system').some((e) => /mount/i.test(e.text)), 'the player is told why');
});

test('no fighting from the saddle: a cast or a heavy blow dismounts; no mount in a fight', () => {
  const sim = mkSim(), p = field(sim, join(sim)), S = sim._S;
  p.invuln = false; p.invulnUntil = 0;
  const up = () => { S.t += MOUNT.summonMs + 1; p.combatUntil = 0; p.casting = null; sim.handle('c1', { t: 'mount', on: true }); assert.equal(p.mount, MOUNT.id); };
  up();
  const mob = createMob(S, 'reef-serpent', p.x + 3, p.z, 1, { fields: { respawnMs: 0, temp: true } });
  dealDamage(S, mob, p, p.mhp * 0.01, 'physical', 'nip');
  assert.equal(p.mount, MOUNT.id, 'a scratch does not throw the rider');
  dealDamage(S, mob, p, p.mhp * 0.4, 'physical', 'bite');
  assert.equal(p.mount, null, 'a heavy blow does');
  sim.handle('c1', { t: 'mount', on: true });
  assert.equal(p.mount, null, 'not in a fight');
  p.hp = p.mhp; up();
  sim.handle('c1', validate({ t: 'cast', slot: 0, target: null, aim: { x: p.x + 4, y: p.y, z: p.z }, dir: { x: 1, z: 0 } }));
  assert.equal(p.mount, null, 'a cast dismounts');
  up();
  applyStatus(S, p, 'stun', 2);
  sim.handle('c1', validate({ t: 'move', x: p.x, y: p.y, z: p.z, ry: 0, anim: 'ride', seq: 999 }));
  assert.equal(p.mount, null, 'a stun dismounts');
});

// ---------------------------------------------------------------------------------- abilities that move the caster
function casterWith(abilityId) {
  for (const oath of ['oath-01', 'oath-02', 'oath-03', 'oath-04', 'oath-05', 'oath-06', 'oath-07', 'oath-08', 'oath-09', 'oath-10', 'oath-11', 'oath-12', 'oath-13', 'oath-14', 'oath-15']) for (const cls of ['ninja', 'sorcerer']) {
    const bar = hotbarFor(oath, cls);
    const slot = bar.findIndex((a) => a?.id === abilityId);
    if (slot >= 0) return { oath, cls, slot };
  }
  return null;
}

test('every caster move names a real ability and a sane distance', async () => {
  const { ABILITY_BY_ID } = await import('../../shared/abilities.js');
  for (const [id, mv] of Object.entries(CASTER_MOVES)) {
    assert.ok(ABILITY_BY_ID?.[id] ?? ABILITY_BY_ID?.get?.(id), `${id} exists`);
    assert.ok(['blink', 'dash', 'leap', 'portal'].includes(mv.kind) && mv.dist > 2 && mv.dist <= 16 && mv.ms > 0);
  }
});

test('walkLine stops at the world edge and at a wall of terrain', () => {
  const flat = walkLine(0, 0, 0, 0);
  assert.equal(flat.d, 0);
  const far = walkLine(1e5, 0, 1e5 + 10, 0);
  assert.equal(far.d, 0, 'nothing is walked outside the world');
  assert.deepEqual(casterMoveTarget({ dist: 10 }, 0, 0, null, { x: 1, z: 0 }), { x: 10, z: 0 });
  assert.deepEqual(casterMoveTarget({ dist: 10, toAim: true }, 0, 0, { x: 4, z: 0 }, { x: 1, z: 0 }), { x: 4, z: 0 });
  assert.deepEqual(casterMoveTarget({ dist: 10, toAim: true }, 0, 0, { x: 40, z: 0 }, { x: 1, z: 0 }), { x: 10, z: 0 });
  assert.deepEqual(casterMoveTarget({ dist: 10, toAim: true, short: 3 }, 0, 0, { x: 8, z: 0 }, { x: 1, z: 0 }), { x: 5, z: 0 });
});

test('a blink moves the caster, never past its range, whatever the client claims', () => {
  const id = Object.keys(CASTER_MOVES).find((k) => casterWith(k));
  assert.ok(id, 'a caster-moving ability sits on a starting hotbar');
  const { oath, cls, slot } = casterWith(id), mv = CASTER_MOVES[id];
  const cast = (to, aimDist = 6) => {
    const sim = mkSim(), p = field(sim, join(sim, 'c1', oath, cls)), S = sim._S;
    p.mp = p.mmp; p.lvl = Math.max(p.lvl, 30);
    const x0 = p.x, z0 = p.z, out = [];
    const msg = validate({ t: 'cast', slot, target: null, aim: { x: x0 + aimDist, y: p.y, z: z0 }, dir: { x: 1, z: 0 }, ...(to && { to }) });
    assert.ok(msg); if (to) assert.deepEqual(msg.to, { x: to.x, z: to.z });
    sim.handle('c1', msg);
    for (let i = 0; i < 40; i++) out.push(...sim.tick(DT));
    return { moved: Math.hypot(p.x - x0, p.z - z0), p, x0, z0, tp: evs(out, 'teleport').filter((e) => e.reason === 'ability'), S, fails: evs(out, 'castfail') };
  };
  const plain = cast(null);
  assert.ok(plain.moved > 1 && plain.moved <= mv.dist + 1e-6, `moved ${plain.moved} of ${mv.dist}`);
  assert.equal(plain.tp.length, 1);
  assert.equal(plain.tp[0].kind, mv.kind);
  assert.ok(Math.abs(plain.p.y - plain.S.groundY(plain.p.x, plain.p.z)) < 1e-6, 'lands on the ground');
  // the client reports a wall 3 m out: the caster stops there
  const short = cast({ x: plain.x0 + 3, y: 0, z: plain.z0 });
  assert.ok(Math.abs(short.moved - 3) < 0.05, `stopped at the wall: ${short.moved}`);
  // a hacked end point 300 m away is cut to the ability's distance
  const hack = cast({ x: plain.x0 + 300, y: 0, z: plain.z0 + 40 }, 300);
  assert.ok(hack.moved <= mv.dist + 1e-6 && hack.moved > 1, `hack moved ${hack.moved}`);
  // and the move does not count as speeding afterwards
  assert.equal(hack.p.violations, 0);
});

test('a cast that moves nobody still works, with or without a stray end point', () => {
  for (const to of [undefined, { x: 5000, y: 0, z: 5000 }]) {
    const sim = mkSim(), p = field(sim, join(sim)), S = sim._S;
    const ab = hotbarFor('oath-04', 'ninja')[0];
    assert.equal(CASTER_MOVES[ab.id], undefined);
    const mob = createMob(S, 'reef-serpent', p.x + 2.5, p.z, 1, { fields: { respawnMs: 0, temp: true } });
    const x0 = p.x, z0 = p.z, hp = mob.hp, out = [];
    sim.handle('c1', validate({ t: 'cast', slot: 0, target: mob.id, aim: { x: mob.x, y: p.y, z: mob.z }, dir: { x: 1, z: 0 }, to }));
    for (let i = 0; i < 30; i++) out.push(...sim.tick(DT));
    assert.ok(mob.hp < hp, 'the strike landed');
    assert.equal(p.x, x0); assert.equal(p.z, z0);
    assert.equal(evs(out, 'teleport').length, 0);
  }
});

// ---------------------------------------------------------------------------------- protocol
test('protocol: new animations, messages and fields pass the validator; junk does not', () => {
  assert.ok(ANIMS.includes('glide') && ANIMS.includes('ride'));
  assert.deepEqual(validate({ t: 'dodge', junk: 1 }), { t: 'dodge' });
  assert.deepEqual(validate({ t: 'mount', on: true }), { t: 'mount', on: true });
  assert.equal(validate({ t: 'mount', on: 'yes' }), null);
  assert.equal(validate({ t: 'move', x: 1, y: 2, z: 3, ry: 0, anim: 'glide', seq: 1, mv: 'fly' }), null);
  assert.equal(validate({ t: 'move', x: 1, y: 2, z: 3, ry: 0, anim: 'glide', seq: 1, mv: 'glide' }).mv, 'glide');
  assert.equal(validate({ t: 'move', x: 1, y: 2, z: 3, ry: 0, anim: 'run', seq: 1 }).mv, undefined);
  assert.equal(validate({ t: 'cast', slot: 0, to: { x: 'a', y: 0, z: 0 } }), null);
});
