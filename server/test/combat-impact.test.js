import test from 'node:test';
import assert from 'node:assert/strict';
import { dealDamage, resolveAbility, processDelayed, tickStatuses } from '../../shared/sim/combat.js';

function fixture() {
  const src = { id: 'caster', team: 1, st: [], x: 0, y: 0, z: 0, ry: 0, alive: true };
  const dst = { id: 'victim', team: 2, st: [], x: 0, y: 0, z: 8, radius: 0.5, hp: 100, mhp: 100, alive: true, fxVer: 0 };
  const events = [];
  const S = { t: 1000, delayed: [], ents: new Map([[src.id, src], [dst.id, dst]]), grid: { query: () => [dst] }, rng: () => 0.5,
    stats: { hits: 0 }, ev: (e) => events.push(e), statused: new Set(), groundY: () => 0 };
  return { S, src, dst, events };
}

test('line sweep lets a target sidestep during projectile travel', () => {
  const { S, src, dst } = fixture();
  resolveAbility(S, src, { id: 'test/sweep', shape: 'line', range: 12, radius: 1, speed: 8, damage: 20 }, 1, null, { x: 0, z: 1 }, dst);
  assert.equal(S.delayed.length, 1);
  dst.x = 4; S.t += 1100; processDelayed(S);
  assert.equal(dst.hp, 100);
  assert.equal(S.delayed.length, 0);
});

test('line sweep still damages a target inside its corridor', () => {
  const { S, src, dst } = fixture();
  resolveAbility(S, src, { id: 'test/sweep', shape: 'line', range: 12, radius: 1, speed: 8, damage: 20 }, 1, null, { x: 0, z: 1 }, dst);
  dst.x = 0.5; S.t += 1100; processDelayed(S);
  assert.equal(dst.hp, 80);
});

test('expired DoT never produces a tick scheduled beyond its lifetime', () => {
  const { S, src, dst } = fixture();
  dst.st.push({ id: 'burn', until: 1500, next: 2000, src: src.id, dps: 12, stacks: 1 });
  S.statused.add(dst); S.t = 2100; tickStatuses(S);
  assert.equal(dst.hp, 100);
  assert.equal(dst.st.length, 0);
  assert.equal(S.statused.size, 0);
});

test('a final tick exactly at expiry remains valid', () => {
  const { S, src, dst } = fixture();
  dst.st.push({ id: 'burn', until: 2000, next: 2000, src: src.id, dps: 12, stacks: 1 });
  S.statused.add(dst); S.t = 2000; tickStatuses(S);
  assert.equal(dst.hp, 88);
  assert.equal(dst.st.length, 0);
});

test('a launched projectile keeps its team when its caster disconnects', () => {
  const { S, src, dst } = fixture();
  resolveAbility(S, src, { id: 'test/bolt', shape: 'projectile', range: 12, damage: 20 }, 1, null, { x: 0, z: 1 }, dst);
  S.ents.delete(src.id); dst.team = 1; S.t += 1000; processDelayed(S);
  assert.equal(dst.hp, 100);
});

test('restoration self abilities heal over time without exceeding maximum health', () => {
  const { S, src } = fixture();
  Object.assign(src, { hp: 90, mhp: 100, fxVer: 0 });
  resolveAbility(S, src, { id: 'test/renew', shape: 'self', element: 'nature', damage: 0 }, 1, null, null, null);
  assert.ok(src.st.some((s) => s.id === 'regen' && s.dps > 0));
  for (let i = 0; i < 8; i++) { S.t += 1000; tickStatuses(S); }
  assert.equal(src.hp, 100);
  assert.equal(src.st.length, 0);
});

test('every element has an explicit tactical self profile', async () => {
  const { SELF_BUFF, ELEMENT_STATUS } = await import('../../shared/sim/data.js');
  for (const element of Object.keys(ELEMENT_STATUS)) assert.ok(SELF_BUFF[element]?.length, element);
  assert.notDeepEqual(SELF_BUFF.nature, SELF_BUFF.earth);
  assert.notDeepEqual(SELF_BUFF.wind, SELF_BUFF.fire);
});

test('leaving the committed claw sector opens one counter for the threatened player', () => {
  const { S, src: player, dst: mob, events } = fixture();
  Object.assign(player, { k: 'p', hp: 100, mhp: 100, x: 1, z: 0 });
  Object.assign(mob, { k: 'm', z: 0, state: 'chase' });
  S.delayed.push({ at: S.t, kind: 'hit', team: 2, src: mob.id, dst: player.id, ability: 'mob/claw',
    amount: 10, strike: { x: 0, z: 0, reach: 3, halfAngle: Math.PI / 3 }, dir: { x: 0, z: 1 } });
  processDelayed(S);
  assert.equal(player.hp, 100);
  assert.equal(events.at(-1).type, 'opening');
  const other = { ...player, id: 'other' };
  assert.equal(dealDamage(S, other, mob, 10, null, 'basic/test'), 10);
  assert.equal(dealDamage(S, player, mob, 10, null, 'tick', { dot: true }), 10);
  assert.equal(dealDamage(S, player, mob, 10, null, 'basic/test'), 15);
  assert.equal(events.at(-1).counter, true);
  assert.equal(dealDamage(S, player, mob, 10, null, 'basic/test'), 10);
});

test('standing inside the strike takes damage and an expired opening grants no bonus', () => {
  const { S, src: player, dst: mob } = fixture();
  Object.assign(player, { k: 'p', hp: 100, mhp: 100, x: 0, z: 2 });
  Object.assign(mob, { k: 'm', z: 0, state: 'chase', counterOpening: { player: player.id, until: S.t } });
  S.delayed.push({ at: S.t, kind: 'hit', team: 2, src: mob.id, dst: player.id,
    amount: 10, strike: { x: 0, z: 0, reach: 3, halfAngle: Math.PI / 3 }, dir: { x: 0, z: 1 } });
  processDelayed(S);
  assert.equal(player.hp, 90);
  assert.equal(dealDamage(S, player, mob, 10, null, 'basic/test'), 10);
});

// ---------- travelling bolts ----------
import { launchBolt, BOLT_TURN } from '../../shared/sim/combat.js';

function arena(...extra) {
  const { S, src, dst, events } = fixture();
  const all = [src, dst, ...extra];
  for (const e of extra) S.ents.set(e.id, e);
  S.grid = { query: (x, z, r, out, filter) => all.filter((e) => Math.hypot(e.x - x, e.z - z) <= r && (!filter || filter(e))) };
  const run = (seconds, each) => { for (let i = 0; i < seconds * 20; i++) { S.t += 50; each?.(i); processDelayed(S); } };
  return { S, src, dst, events, run };
}

const mobBolt = (S, mob, dst) => launchBolt(S, { src: mob.id, team: 2, x: mob.x, z: mob.z, dx: 0, dz: 1, speed: 22,
  left: Math.hypot(dst.x - mob.x, dst.z - mob.z) + 4, r: 0.35, amount: 10, element: null, ability: 'mob/bolt', home: dst.id, lock: dst.id, turn: BOLT_TURN.mob });

test('an enemy bolt strikes a target that holds still', () => {
  const { S, src: mob, dst: player, run } = arena();
  Object.assign(mob, { k: 'm', team: 2, state: 'chase' }); Object.assign(player, { k: 'p', team: 1, z: 14 });
  mobBolt(S, mob, player);
  run(1.5);
  assert.equal(player.hp, 90);
  assert.equal(S.delayed.length, 0);
});

test('a dash across an enemy bolt dodges it and opens a counter', () => {
  const { S, src: mob, dst: player, events, run } = arena();
  Object.assign(mob, { k: 'm', team: 2, state: 'chase' }); Object.assign(player, { k: 'p', team: 1, z: 14 });
  mobBolt(S, mob, player);
  run(1.5, (i) => { if (i === 6) player.x = 6; }); // a 6 m dash about 0.3 s into a 0.64 s flight
  assert.equal(player.hp, 100);
  assert.equal(S.delayed.length, 0);
  assert.equal(events.at(-1).type, 'opening');
  assert.equal(mob.counterOpening.player, player.id);
});

test('an ally standing in the path absorbs an enemy bolt', () => {
  const guard = { id: 'guard', k: 'p', team: 1, st: [], x: 0, y: 0, z: 6, radius: 0.5, hp: 100, mhp: 100, alive: true, fxVer: 0 };
  const { S, src: mob, dst: player, run } = arena(guard);
  Object.assign(mob, { k: 'm', team: 2, state: 'chase' }); Object.assign(player, { k: 'p', team: 1, z: 14 });
  mobBolt(S, mob, player);
  run(1.5);
  assert.equal(guard.hp, 90);
  assert.equal(player.hp, 100);
});

test('a free-aimed bolt strikes the first hostile on its line and only one', () => {
  const back = { id: 'back', team: 2, st: [], x: 0, y: 0, z: 11, radius: 0.5, hp: 100, mhp: 100, alive: true, fxVer: 0 };
  const { S, src, dst, run } = arena(back);
  resolveAbility(S, src, { id: 'test/bolt', shape: 'projectile', range: 14, damage: 20 }, 1, null, { x: 0, z: 1 }, null);
  run(1);
  assert.equal(dst.hp, 80);
  assert.equal(back.hp, 100);
});

test('a free-aimed bolt that misses wide expires at its range', () => {
  const { S, src, dst, run } = arena();
  resolveAbility(S, src, { id: 'test/bolt', shape: 'projectile', range: 12, damage: 20 }, 1, null, { x: 1, z: 0 }, null);
  run(1);
  assert.equal(dst.hp, 100);
  assert.equal(S.delayed.length, 0);
});

test('a locked bolt bends after a walking target and passes through others', () => {
  const screen = { id: 'screen', team: 2, st: [], x: 0, y: 0, z: 4, radius: 0.5, hp: 100, mhp: 100, alive: true, fxVer: 0 };
  const { S, src, dst, run } = arena(screen);
  resolveAbility(S, src, { id: 'test/bolt', shape: 'projectile', range: 14, damage: 20 }, 1, null, null, dst);
  run(1, () => { dst.x += 5 / 20; }); // walking sideways at 5 m/s
  assert.equal(dst.hp, 80);
  assert.equal(screen.hp, 100);
});

test('a bolt whose lock dies flies on and strikes what lies ahead', () => {
  const back = { id: 'back', team: 2, st: [], x: 0, y: 0, z: 11, radius: 0.5, hp: 100, mhp: 100, alive: true, fxVer: 0 };
  const { S, src, dst, run } = arena(back);
  resolveAbility(S, src, { id: 'test/bolt', shape: 'projectile', range: 14, damage: 20 }, 1, null, null, dst);
  dst.alive = false;
  run(1);
  assert.equal(back.hp, 80);
});

test('an enemy bolt is dropped when its caster dies mid-flight', () => {
  const { S, src: mob, dst: player, run } = arena();
  Object.assign(mob, { k: 'm', team: 2, state: 'chase' }); Object.assign(player, { k: 'p', team: 1, z: 14 });
  mobBolt(S, mob, player);
  run(0.2); mob.alive = false; run(1);
  assert.equal(player.hp, 100);
  assert.equal(S.delayed.length, 0);
});
