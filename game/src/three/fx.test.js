import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3, PerspectiveCamera, Group, Object3D } from 'three';
import { Bus } from '../core/bus.js';
import { FX_HDR_CEILING, FX_KEYS, FX_PALETTE, DECAL_VARIANT, DEBRIS_SHAPE, STATUS_FX, fxKey, fxTier, hdr, impactLevel, linear, tierCount } from './fx-palette.js';
import { BLOOM_INPUT_CEILING } from './postprocessing.js';
import { Emission, ObjectPool, ParticleStore } from './fx-pool.js';
import { TrailBuffer, buildRibbon, centripetal, createRibbonMesh, ribbonRows } from './fx-trail.js';
import { decalMaterial, ringMaterial, sigilMaterial, streakMaterial } from './fx-materials.js';
import { createRiftVisuals } from './rift-visual.js';
import { guardMaterial } from './fight-clarity.js';
import { SWINGS, swingPoint, weaponReach, weaponSegment } from './fx-weapon.js';
import { createFxLayer } from './fx-layer.js';
import { ABILITIES_BY_OATH } from '../../../shared/abilities.generated.js';
import { STATUS_VISUAL } from '../combat/feedback.js';

test('palette covers every school and Oath force, and every core stays under the bloom cap', () => {
  const all = Object.values(ABILITIES_BY_OATH).flat();
  for (const a of all) {
    assert.ok(FX_PALETTE[a.school], `school ${a.school}`);
    assert.ok(FX_PALETTE[a.element], `element ${a.element}`);
  }
  assert.equal(FX_KEYS.length, 23);
  assert.ok(FX_HDR_CEILING < BLOOM_INPUT_CEILING);
  for (const key of FX_KEYS) {
    const p = FX_PALETTE[key];
    assert.ok(p.decal in DECAL_VARIANT, `${key} decal`);
    assert.ok(p.debris in DEBRIS_SHAPE, `${key} debris`);
    for (const k of ['core', 'mid', 'rim', 'smoke']) assert.match(p[k], /^#[0-9a-f]{6}$/i);
    for (const i of [1, 4, 40]) assert.ok(Math.max(...hdr(p.core, i)) <= FX_HDR_CEILING + 1e-9);
  }
  assert.equal(fxKey('crystal', 'earth'), 'crystal', 'school wins');
  assert.equal(fxKey(undefined, 'fire'), 'fire', 'Oath force is the fallback');
  assert.equal(fxKey('nope', 'nope'), 'arcane');
  // sRGB -> linear, and the cap keeps hue
  assert.deepEqual(linear('#ffffff'), [1, 1, 1]);
  assert.ok(Math.abs(linear('#808080')[0] - 0.2158605) < 1e-6);
  const c = hdr('#ff8040', 10);
  assert.ok(Math.abs(c[0] - FX_HDR_CEILING) < 1e-9 && c[1] < c[0] && c[2] < c[1]);
  // every status the server can send maps to a readable body effect
  for (const kind of new Set(Object.values(STATUS_VISUAL))) assert.ok(STATUS_FX[kind], kind);
});

test('tiers degrade and impact levels scale with crits, severity and DoT', () => {
  assert.equal(fxTier({ name: 'low' }).lights, false);
  assert.equal(fxTier({ name: 'medium' }).distortion, false);
  assert.equal(fxTier({ name: 'ultra' }).name, 'high');
  assert.equal(fxTier({ particles: 0.35 }).name, 'low');
  assert.equal(fxTier(undefined).name, 'high');
  const low = fxTier({ name: 'low' }), high = fxTier({ name: 'high' });
  assert.ok(low.sparks < high.sparks && low.glow < high.glow && low.decals < high.decals);
  assert.equal(tierCount(14, low), 5); assert.equal(tierCount(1, low), 1); assert.equal(tierCount(0, low), 0);
  assert.equal(impactLevel(0.35).level, 'light');
  assert.equal(impactLevel(0.65).level, 'medium');
  assert.equal(impactLevel(0.35, { crit: true }).level, 'heavy');
  assert.equal(impactLevel(0.35, { severity: 0.9 }).level, 'heavy');
  assert.equal(impactLevel(1, { dot: true }).level, 'tick');
  assert.equal(impactLevel(0.65).light, true); assert.equal(impactLevel(0.35).light, false);
  assert.ok(impactLevel(1.15).scale > impactLevel(1).scale);
});

test('particle store and object pool never grow and recycle the oldest', () => {
  const s = new ParticleStore(8);
  for (let i = 0; i < 20; i++) s.spawn(i, 0, 0, 0, 10, 0, { life: 1, gravity: 9.8 });
  assert.equal(s.alive, 8);
  assert.equal(s.p.length, 24);
  s.step(0.1);
  assert.ok(s.p[1] > 0 && s.v[1] < 10, 'ballistic integration');
  s.step(1); assert.equal(s.alive, 0);
  const evicted = [];
  const pool = new ObjectPool(n => ({ n }), 3, { onEvict: it => evicted.push(it.n) });
  const a = pool.acquire(), b = pool.acquire(), c = pool.acquire();
  const d = pool.acquire();
  assert.equal(d, a, 'oldest item is evicted when full');
  assert.deepEqual(evicted, [0]);
  pool.release(b); assert.equal(pool.acquire(), b);
  assert.equal(pool.items.length, 3);
  void c;
  const e = new Emission();
  assert.equal(e.take(10, 0.05) + e.take(10, 0.05), 1, 'fractional emission accumulates');
});

test('trail spline subdivides sparse low-fps samples into a smooth arc that ends exactly on the blade', () => {
  // a 2 m-radius arc sampled at 8 fps: only 4 samples across 120 degrees
  const buf = new TrailBuffer(16), rows = ribbonRows(96);
  const sample = (t) => { const a = t * 2.6; buf.push(t, Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5, Math.sin(a) * 2, 1, Math.cos(a) * 2); };
  for (let k = 0; k <= 3; k++) sample(k * 0.125);
  const n = buildRibbon(buf, 0.375, rows, { life: 1, step: 0.07, maxSub: 10, refSpeed: 1 });
  assert.ok(n > 12, `subdivided (${n} points from 4 samples)`);
  // every interpolated tip stays on the 2 m circle (a straight-chord fan would cut inside to ~1.87 m)
  for (let k = 0; k < n; k++) {
    const r = Math.hypot(rows.b[k * 3], rows.b[k * 3 + 2]);
    assert.ok(r > 1.95 && r < 2.05, `tip ${k} radius ${r.toFixed(3)}`);
  }
  // newest point is the live blade tip, ages fall toward it
  const last = (n - 1) * 3, a = 0.375 * 2.6;
  assert.ok(Math.abs(rows.b[last] - Math.sin(a) * 2) < 1e-5 && Math.abs(rows.b[last + 2] - Math.cos(a) * 2) < 1e-5);
  for (let k = 1; k < n; k++) assert.ok(rows.age[k] <= rows.age[k - 1] + 1e-9);
  assert.equal(rows.u[n - 1], 1);
  // the same arc at 120 fps produces the same curve (frame-rate independent)
  const dense = new TrailBuffer(64), rows2 = ribbonRows(96);
  for (let t = 0; t <= 0.375 + 1e-9; t += 1 / 120) { const a2 = t * 2.6; dense.push(t, Math.sin(a2) * 0.5, 1, Math.cos(a2) * 0.5, Math.sin(a2) * 2, 1, Math.cos(a2) * 2); }
  const m = buildRibbon(dense, 0.375, rows2, { life: 1, maxSub: 10, refSpeed: 1 });
  assert.ok(m > 12);
  // centripetal spline interpolates its control points
  const out = [0, 0, 0];
  centripetal([0, 0, 0], [1, 0, 0], [2, 1, 0], [3, 1, 0], 0, out); assert.deepEqual(out.map(v => +v.toFixed(6)), [1, 0, 0]);
  centripetal([0, 0, 0], [1, 0, 0], [2, 1, 0], [3, 1, 0], 1, out); assert.deepEqual(out.map(v => +v.toFixed(6)), [2, 1, 0]);
});

test('trail width follows blade speed and old samples fade out', () => {
  const buf = new TrailBuffer(8), rows = ribbonRows(32);
  buf.push(0, 0, 0, 0, 0, 1, 0);
  buf.push(0.1, 0, 0, 0, 0.05, 1, 0); // slow: 0.5 m/s
  buf.push(0.2, 0, 0, 0, 2.05, 1, 0); // fast: 20 m/s
  const n = buildRibbon(buf, 0.2, rows, { life: 0.5, step: 10, maxSub: 1, refSpeed: 10, minWidth: 0.1, taper: 0 });
  assert.equal(n, 3);
  const width = (k) => Math.hypot(rows.a[k * 3] - rows.b[k * 3], rows.a[k * 3 + 1] - rows.b[k * 3 + 1], rows.a[k * 3 + 2] - rows.b[k * 3 + 2]);
  assert.ok(width(0) < 0.2, 'slow span narrows toward the tip');
  assert.ok(width(2) > 0.9, 'fast span keeps the full blade width');
  assert.equal(buildRibbon(buf, 5, rows, { life: 0.5 }) >= 0, true);
  const late = buildRibbon(buf, 5, rows, { life: 0.5 });
  for (let k = 0; k < late; k++) assert.equal(rows.age[k], 1, 'expired samples are fully faded');
  // a full buffer drops the oldest sample, not the newest
  const ring = new TrailBuffer(4);
  for (let i = 0; i < 6; i++) ring.push(i, 0, 0, 0, i, 0, 0);
  assert.equal(ring.count, 4); assert.equal(ring.t[ring.last()], 5);
});

test('weapon segment reads the hand socket axis, and analytic swings sweep in front of the actor', () => {
  const hand = new Object3D(); hand.position.set(0.3, 1.2, 0.2); hand.rotation.z = -Math.PI / 2; hand.scale.setScalar(0.01);
  const root = new Group(); root.add(hand); root.updateMatrixWorld(true);
  const actor = { oath: 'oath-02', cls: 'ninja', body: { sockets: { 'socket.hand.R': hand } }, position: root.position };
  const base = new Vector3(), tip = new Vector3();
  assert.ok(weaponSegment(actor, base, tip));
  assert.ok(Math.abs(base.distanceTo(tip) - weaponReach(actor)) < 1e-6, 'reach is in metres whatever the socket scale');
  assert.ok(tip.x > base.x + 0.8, 'blade follows the socket +Y axis');
  assert.equal(weaponSegment({ body: { sockets: {} } }, base, tip), false);
  assert.ok(weaponReach({ oath: 'oath-04', cls: 'sorcerer' }) > 1, 'staves reach further than blades');
  // facing +Z: every swing passes through the front of the body and spans a wide arc
  for (let s = 0; s < SWINGS.length; s++) {
    const pts = [0, 0.5, 1].map(t => swingPoint(new Vector3(), 0, s, t, 0.9, 1.8, base, tip.clone()).clone());
    assert.ok(pts[1].z > 0.5, `swing ${s} mid-arc is in front`);
    assert.ok(pts[0].distanceTo(pts[2]) > 1.2, `swing ${s} sweeps`);
  }
});

function layer(quality = { name: 'high' }, extra = {}) {
  const scene = new Scene(), camera = new PerspectiveCamera(); camera.position.set(0, 4, 10);
  const lights = [];
  const lightPool = { acquire() { const e = { light: { position: new Vector3(), color: { setRGB() {} }, intensity: 0 }, inUse: true }; lights.push(e); return e; }, release(e) { e.inUse = false; } };
  const fx = createFxLayer({ scene, camera, quality, ...extra }, { getLightPool: () => lightPool });
  return { scene, fx, lights };
}

test('cast anticipation charges a sigil and hand glow, releases a muzzle flash, and cancels cleanly', () => {
  const { fx, scene } = layer();
  const caster = { position: new Vector3(), cls: 'sorcerer' };
  const handle = { stopped: 0, stop() { this.stopped++; } };
  fx.cast({ id: 'linear/fire', school: 'fire', shape: 'line' }, { caster, castTime: 0.5, dir: { x: 0, z: 1 } }, handle);
  fx.update(0.25);
  assert.equal(fx.stats.sigils, 1); assert.equal(fx.stats.flashes, 2, 'two hand glows for a sorcerer');
  const sigil = fx.root.children.find(o => o.name.startsWith('FxSigil') && o.visible);
  assert.ok(Math.abs(sigil.material.uniforms.uProgress.value - 0.5) < 1e-6, 'charge arc tracks the windup');
  assert.ok(fx.stats.glow > 0, 'motes converge on the hands');
  fx.update(0.24); fx.update(0.02);
  assert.ok(fx.stats.sparks > 0, 'release throws a spark cone');
  assert.equal(fx.stats.lights, 1, 'release borrows one light on high');
  for (let i = 0; i < 20; i++) fx.update(0.05);
  assert.equal(fx.stats.sigils, 0);
  // interrupted cast: stopping the source handle cancels the charge without a release burst
  fx.stopAll();
  fx.cast({ id: 'linear/ice', school: 'frost', shape: 'line' }, { caster, castTime: 1 }, handle);
  fx.update(0.2); handle.stop();
  assert.equal(handle.stopped, 1, 'the source stop still runs');
  fx.update(0.05);
  assert.equal(fx.stats.sparks, 0, 'no release sparks after an interrupt');
  for (let i = 0; i < 10; i++) fx.update(0.05);
  assert.equal(fx.stats.effects, 0);
  fx.dispose(); assert.equal(scene.children.length, 0);
});

test('hit events give impacts their school, direction and crit weight; lights stay within the tier', () => {
  const bus = new Bus();
  const src = { position: new Vector3(0, 0, -4) }, dst = { position: new Vector3(0, 0, 0), body: { height: 2 } };
  const { fx } = layer({ name: 'medium' }, { bus, actors: { get: id => ({ a: src, b: dst })[id] } });
  bus.emit('net:ev', { type: 'hit', src: 'a', dst: 'b', ability: 'codex/hoarfrost', crit: true, amount: 90 });
  const r = fx.impact('water', new Vector3(), 0.65);
  assert.equal(r.key, 'frost', 'the ability school (frost), not the Oath force (water)');
  assert.equal(r.level, 'heavy', 'crit promotes the impact');
  assert.equal(fx.stats.distortion, 0, 'medium tier has no screen distortion');
  assert.equal(fx.impact('water', new Vector3(), 0.65).key, 'water', 'a hit is consumed once');
  for (let i = 0; i < 6; i++) fx.impact('fire', new Vector3(), 1);
  assert.ok(fx.stats.lights <= 2, 'borrowed lights are capped');
  const decal = fx.root.children.find(o => o.name.startsWith('FxDecal') && o.visible);
  assert.ok(decal, 'medium+ hits leave a ground decal');
  for (let i = 0; i < 100; i++) fx.update(0.1);
  assert.equal(fx.stats.decals, 0); assert.equal(fx.stats.lights, 0);
  fx.dispose();
});

test('status bodies follow the actor, carry a shell on medium+, and end with the actor', () => {
  const { fx } = layer({ name: 'high' });
  const actor = { position: new Vector3(5, 0, 5), body: { height: 1.8, radius: 0.4 }, alive: true };
  const burning = fx.status(actor, 'burning', 10), frozen = fx.status(actor, 'chilled', 10), shocked = fx.status(actor, 'shocked', 10);
  for (let i = 0; i < 10; i++) fx.update(0.02);
  assert.equal(fx.stats.shells, 2, 'heat + ice shells');
  assert.ok(fx.stats.glow > 0 && fx.stats.sparks > 0, 'flames and arcs emit');
  actor.position.set(8, 0, 8); fx.update(0.1);
  const shell = fx.root.children.find(o => o.name.startsWith('FxStatusShell') && o.visible);
  assert.equal(shell.position.x, 8);
  actor.alive = false; fx.update(0.1);
  assert.ok(burning.done && frozen.done && shocked.done);
  assert.equal(fx.stats.shells, 0);
  const low = layer({ name: 'low' }).fx;
  low.status({ position: new Vector3(), alive: true }, 'chilled', 5); low.update(0.2);
  assert.equal(low.stats.shells, 0, 'low tier: particles only');
  fx.dispose(); low.dispose();
});

test('cutting-edge motifs stay spaced by distance when a swing slows or stops', () => {
  const buf = new TrailBuffer(8), rows = ribbonRows(8);
  for (const [i, x] of [0, .6, .75, 1].entries()) buf.push(i * .01, x, 0, 0, x, 1, 0);
  const count = buildRibbon(buf, .04, rows, { maxSub: 1 });
  assert.equal(count, 4);
  assert.ok(Math.abs(rows.u[1] - .6) < 1e-6);
  assert.equal(rows.u[2], .75);
  buf.clear();
  for (let i = 0; i < 4; i++) buf.push(i * .01, 0, 0, 0, 0, 1, 0, 0);
  assert.equal(buildRibbon(buf, .04, rows, { maxSub: 1 }), 4);
  assert.ok(rows.u.every(Number.isFinite));
  assert.equal(rows.u[3], 1);
});

function assertSmoothstepOrdered(source, label) {
  const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g;
  let m, count = 0;
  while ((m = re.exec(source))) {
    count++;
    assert.ok(parseFloat(m[1]) < parseFloat(m[2]), `${label}: smoothstep(${m[1]}, ${m[2]}, ...) must satisfy a < b`);
  }
  assert.ok(count > 0, `${label}: expected smoothstep calls`);
}

test('anime crescent ribbon pinches tail and tip around a full belly at u~0.65 and clamps shader output <= 2.0', () => {
  const buf = new TrailBuffer(16), rows = ribbonRows(64);
  for (let i = 0; i <= 10; i++) buf.push(i * 0.01, i * 0.2, 0, 0, i * 0.2, 1, 0);
  const n = buildRibbon(buf, 0.1, rows, { life: 1, maxSub: 2, refSpeed: 1, minWidth: 1, taper: 0, crescent: 1 });
  assert.ok(n >= 10);
  const w = (k) => Math.hypot(rows.a[k * 3] - rows.b[k * 3], rows.a[k * 3 + 1] - rows.b[k * 3 + 1], rows.a[k * 3 + 2] - rows.b[k * 3 + 2]);
  const midIdx = rows.u.slice(0, n).reduce((best, u, k) => (Math.abs(u - 0.65) < Math.abs(rows.u[best] - 0.65) ? k : best), 0);
  assert.ok(w(0) < w(midIdx) * 0.25, 'tail pinches sharp');
  assert.ok(w(n - 1) < w(midIdx) * 0.4, 'leading tip pinches into a crescent horn');
  assert.ok(w(midIdx) > 0.9, 'belly stays full around u~0.65');
  const ribbon = createRibbonMesh(16, 0);
  const fs = ribbon.mesh.material.fragmentShader;
  assert.match(fs, /min\(col,\s*vec3\(2\.0\)\)/);
  assert.match(fs, /fresnel/);
  assert.match(fs, /filament/);
  assertSmoothstepOrdered(fs, 'RIBBON_FRAGMENT');
  ribbon.dispose();
});

test('melee sweeps emit tangential sparks & embers on high tier and streak quads taper tails to 0.15 * w', () => {
  const { fx } = layer({ name: 'high' });
  const caster = { cls: 'ninja', position: new Vector3(), alive: true };
  fx.melee('fire', { caster, local: true, dir: { x: 0, z: 1 } });
  for (let i = 0; i < 6; i++) fx.update(0.04);
  assert.ok(fx.stats.sparks > 0, 'high-tier melee sweep emits tangential sparks');
  assert.ok(fx.stats.glow > 0, 'high-tier melee sweep emits fine elemental embers');
  // Verify streak quad tail width is tapered to 0.15 * head width
  const streaks = fx.systems.streaks;
  const P = streaks.mesh.geometry.attributes.position.array;
  const tailW = Math.hypot(P[3] - P[0], P[4] - P[1], P[5] - P[2]);
  const headW = Math.hypot(P[9] - P[6], P[10] - P[7], P[11] - P[8]);
  assert.ok(headW > 0 && Math.abs(tailW / headW - 0.15) < 1e-4, `tail/head ratio ${(tailW / headW).toFixed(3)}`);
  assert.ok(fx.root.children.filter(m => m.visible).length <= 8, 'melee draws stay tightly bounded');
  fx.dispose();
});

test('upgraded deep WebGL fx-materials shaders clamp <= 2.0 and keep smoothstep(a < b)', () => {
  const ring = ringMaterial(), decal = decalMaterial(), sigil = sigilMaterial(), streak = streakMaterial();
  assert.match(ring.fragmentShader, /ripple/);
  assert.match(ring.fragmentShader, /fxGlow/);
  assert.match(decal.fragmentShader, /fxCrackCells/);
  assert.match(decal.fragmentShader, /min\(col \* \(1\.0 - hot\) \+ glow,\s*vec3\(2\.0\)\)/);
  assert.match(sigil.fragmentShader, /fxRuneGlyph/);
  assert.match(sigil.fragmentShader, /beadDist/);
  assert.match(sigil.fragmentShader, /fxGlow/);
  assert.ok(streak.uniforms.uCore && streak.uniforms.uMid, 'streakMaterial exposes uCore and uMid');
  assert.match(streak.fragmentShader, /fxGlow/);
  for (const [name, mat] of [['ring', ring], ['decal', decal], ['sigil', sigil], ['streak', streak]]) {
    assertSmoothstepOrdered(mat.fragmentShader, name);
    mat.dispose();
  }
});

test('rift visuals clamp shaders <= 2.0, guard effects for fight clarity, and gate layer-2 vortex distortion by tier & reducedMotion', () => {
  for (const [label, quality, reducedMotion, expectDistort] of [
    ['high', { name: 'high' }, false, true],
    ['high reducedMotion', { name: 'high' }, true, false],
    ['medium', { name: 'medium' }, false, false],
    ['low', { name: 'low' }, false, false],
  ]) {
    const scene = new Scene(), camera = new PerspectiveCamera();
    camera.position.set(0, 4, 15);
    const ctx = { scene, camera, quality, actors: { orbit: { reducedMotion } } };
    const rv = createRiftVisuals(ctx);
    assert.equal(rv.root.userData.fightGuarded, true, `${label}: root is wrapped with guardEffects`);
    assert.equal(ctx.riftVisuals, rv, `${label}: exposed on ctx for vfx renderPasses`);
    rv.sync([{ id: 'r1', x: 0, y: 0, z: 0, tier: 5, active: true }]);
    rv.update(0.2);
    assert.equal(rv.distorting, expectDistort, `${label}: distorting=${expectDistort}`);
    const portal = rv.root.getObjectByName('RiftPortalDisc');
    const ward = rv.root.getObjectByName('RiftWardRing');
    const beam = rv.root.getObjectByName('RiftLightBeam');
    const distort = rv.root.getObjectByName('RiftVortexDistortion');
    assert.ok(portal && ward && beam);
    assert.equal(guardMaterial(portal.material), false, 'portal material already guarded by guardEffects');
    assert.equal(guardMaterial(ward.material), false, 'ward ring material already guarded by guardEffects');
    assert.equal(guardMaterial(beam.material), false, 'beam material already guarded by guardEffects');
    for (const [name, mat] of [['portal', portal.material], ['ward', ward.material], ['beam', beam.material]]) {
      assert.match(mat.fragmentShader, /vec3\(2\.0\)/, `${name} clamps <= 2.0`);
      if (name !== 'beam') assertSmoothstepOrdered(mat.fragmentShader, name);
    }
    if (quality.name === 'high') {
      assert.ok(distort, 'high tier builds vortex distortion disc');
      assert.equal(distort.layers.isEnabled(2), true, 'distortion disc lives on layer 2');
      assert.equal(distort.visible, expectDistort);
      assertSmoothstepOrdered(distort.material.fragmentShader, 'rift-distort');
    } else {
      assert.equal(distort, undefined, `${label}: no distortion disc allocated`);
    }
    rv.dispose();
    assert.equal(rv.distorting, false);
    assert.equal(ctx.riftVisuals, null);
  }
});

test('a cut runs past the steel, never sweeps more than an arc, and is eaten in strips rather than faded', () => {
  const buf = new TrailBuffer(64), rows = ribbonRows(128);
  for (let i = 0; i <= 40; i++) { const a = i * .12; buf.push(i * .006, Math.sin(a) * .4, 1, Math.cos(a) * .4, Math.sin(a) * 1.4, 1, Math.cos(a) * 1.4); }
  buf.trim(0, 1, 0, 2.8); const j = buf.idx(0) * 3, k = buf.last() * 3, turn = Math.acos((buf.b[j] * buf.b[k] + buf.b[j + 2] * buf.b[k + 2]) / 1.96);
  assert.ok(turn > 2.5 && turn <= 2.95, `${turn}`);
  const n = buildRibbon(buf, .24, rows, { life: 1, over: 1.18, refSpeed: 1 }); for (let i = 0; i < n; i++) assert.ok(Math.abs(Math.hypot(rows.b[i * 3], rows.b[i * 3 + 2]) - 1.58) < .02);
  const r = createRibbonMesh(16, 0), f = r.mesh.material.fragmentShader; assert.match(f, /smoothstep\(gone, gone \+ bite, m\)/); assert.match(f, /max\(\.08/); r.dispose();
});

test('a hero\'s cut is drawn by the blade itself, waits with a held arm, burns away and gives its ribbon back', async () => {
  const { bladeArc, SLASH_EDGE } = await import('./fx-weapon.js'), { FX_PALETTE, linear } = await import('./fx-palette.js'), { Object3D, Vector3: V } = await import('three');
  const hand = new Object3D(), caster = { position: new V(), body: { height: 1.8, sockets: { 'socket.hand.R': hand } }, root: new Object3D(), lastMove: 'attack_1' }; hand.position.set(0, 1.2, .3);
  const ribbon = createRibbonMesh(64, 0); let held = 1, out = 0; const sys = { weaponRibbons: { claim: () => (out++, ribbon), release: () => { out--; ribbon.hide(); } } }, c = { key: 'frost', core: [1, 1, 1], mid: [0, 1, 1], rim: [0, 0, 1], style: 2 };
  const swing = () => bladeArc({ juice: { animScale: () => held } }, sys, { trailSub: 4 }, caster, c, .16);
  const play = (arc, slow = 1) => { let t = 0, turn = 0; for (; arc.live && t < 2; t += .01) { held = t > .1 && t < .2 ? slow : 1; hand.rotation.x = turn += .09 * held; arc.update(.01); } return t; };
  const free = play(swing()); assert.ok(free > .4 && free < .55, `${free}`); assert.equal(out, 0); assert.equal(ribbon.mesh.visible, false);
  assert.ok(play(swing(), .04) - free > .08, 'the arm that is held draws later');
  // A wind-up that runs the other way, and an arm that comes to rest: neither is part of the cut.
  { const arc = swing(); let t = 0, turn = 0; held = 1; for (; t < .2; t += .01) { turn += t < .1 ? -.1 : .1; hand.rotation.x = turn; arc.update(.01); } const z = ribbon.rows.b, n = ribbon.mesh.geometry.drawRange.count / 6 + 1; let back = 0; for (let k = 2; k < n; k++) { const j = k * 3, d = (i) => z[j + i] - z[j + i - 3], w = (i) => z[j + i - 3] - z[j + i - 6]; if (d(1) * w(1) + d(2) * w(2) < 0) back++; } assert.ok(n > 4); assert.equal(back, 0); arc.stop(); }
  caster.lastMove = 'cast_release'; assert.equal(swing(), null); assert.equal(out, 0); ribbon.dispose();
  const apart = (a, b) => { const x = linear(a), y = linear(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  for (const [key, hex] of Object.entries(SLASH_EDGE)) assert.ok(apart(hex, FX_PALETTE[key].mid) > .3, `${key}: the edge stands off the element`);
});
