// node --test tools/characters/anim-forge.test.mjs
// Checks the shipped hero GLBs produced by tools/blender/characters/rerig.py + anim-forge.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  CHAR_DIR, OLD_CLIPS, NEW_CLIPS, readGLB, writeGLB, validate, accessorFloats, readAccessor, worldMatrices,
} from './anim-forge.mjs';

const HEROES = readdirSync(CHAR_DIR).filter((f) => /^oath-\d\d-(ninja|sorcerer)\.glb$/.test(f)).sort();
const NEW_BONES = ['upperarm_twist', 'forearm_twist', 'thigh_twist', 'thumb.01', 'thumb.02', 'thumb.03', 'fingers.01', 'fingers.02', 'fingers.03']
  .flatMap((b) => ['L', 'R'].map((s) => `${b}.${s}`));
// game/src/three/character/locomotion.js GAIT_SPEED (in-place clips; the runtime scales playback by speed / nominal)
const GAIT_SPEED = { walk: 2.2, run: 6, sprint: 8.5, backpedal: 3.6, strafe_l: 4, strafe_r: 4 };
// game/src/three/combat-clips.js authoredContact fractions the clips must keep
const AUTHORED_CONTACT = { attack_1: .35, attack_2: .35, attack_3: .38, cast_release: .40, cast_aoe: .43, hit: .25, land: .20, jump_start: 11 / 14, dodge: .40 };

const cache = new Map();
const load = (f) => { if (!cache.has(f)) cache.set(f, readGLB(readFileSync(join(CHAR_DIR, f)))); return cache.get(f); };

test('30 heroes present', () => assert.equal(HEROES.length, 30));

for (const f of HEROES) {
  test(`${f}: valid GLB, weights normalized, <=4 influences, no NaN`, () => {
    const v = validate(readFileSync(join(CHAR_DIR, f)));
    assert.ok(v.ok, v.errors.join('; '));
    assert.ok(v.maxInfluences <= 4);
  });
  test(`${f}: skeleton keeps the 23 forge bones first and adds the deform bones`, () => {
    const { json } = load(f);
    const names = json.skins[0].joints.map((j) => json.nodes[j].name);
    assert.deepEqual(names.slice(0, 23), ['root', 'hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'shoulder.L', 'upperarm.L', 'forearm.L', 'hand.L',
      'shoulder.R', 'upperarm.R', 'forearm.R', 'hand.R', 'thigh.L', 'shin.L', 'foot.L', 'toe.L', 'thigh.R', 'shin.R', 'foot.R', 'toe.R']);
    for (const b of NEW_BONES) assert.ok(names.includes(b), b);
  });
  test(`${f}: every clip present with sane durations`, () => {
    const { json } = load(f);
    const glb = load(f);
    const clips = new Map(json.animations.map((a) => [a.name, a]));
    for (const c of [...OLD_CLIPS, ...NEW_CLIPS]) assert.ok(clips.has(c), c);
    for (const a of json.animations) {
      const t = accessorFloats(glb, a.samplers[0].input);
      const d = t[t.length - 1];
      assert.ok(d >= .3 && d <= 4.5, `${a.name} duration ${d}`);
      assert.equal(t[0], 0);
      assert.ok(a.channels.length >= 42, `${a.name} channels`);
    }
  });
}

// ---- foot contact: stance foot speed equals the gameplay gait speed (no foot sliding)
function evalClipWorld(glb, anim, nodeIdx, times) {
  const { json } = glb;
  const base = structuredClone(json.nodes);
  const samplers = anim.channels.map((c) => ({ c, t: accessorFloats(glb, anim.samplers[c.sampler].input), v: accessorFloats(glb, anim.samplers[c.sampler].output) }));
  return times.map((time) => {
    const nodes = structuredClone(base);
    for (const { c, t, v } of samplers) {
      const n = c.target.path === 'rotation' ? 4 : 3;
      let i = 0;
      while (i < t.length - 2 && t[i + 1] < time) i++;
      const u = Math.min(1, Math.max(0, (time - t[i]) / (t[i + 1] - t[i])));
      const a = Array.from(v.subarray(i * n, i * n + n)), b = Array.from(v.subarray((i + 1) * n, (i + 1) * n + n));
      if (n === 4 && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0) b.forEach((x, k) => { b[k] = -x; });
      const r = a.map((x, k) => x + (b[k] - x) * u);
      if (n === 4) { const l = Math.hypot(...r); r.forEach((x, k) => { r[k] = x / l; }); }
      nodes[c.target.node][c.target.path] = r;
    }
    const { W } = worldMatrices({ nodes });
    return nodeIdx.map((i) => [W.get(i)[12], W.get(i)[13], W.get(i)[14]]);
  });
}

for (const f of ['oath-04-ninja.glb', 'oath-04-sorcerer.glb', 'oath-11-ninja.glb', 'oath-15-sorcerer.glb']) {
  test(`${f}: stance foot speed matches GAIT_SPEED within 8%`, () => {
    const glb = load(f);
    const { json } = glb;
    const idx = (n) => json.nodes.findIndex((x) => x.name === n);
    for (const [clip, speed] of Object.entries(GAIT_SPEED)) {
      const anim = json.animations.find((a) => a.name === clip);
      const t = accessorFloats(glb, anim.samplers[0].input);
      const dur = t[t.length - 1], dt = 1 / 120;
      const times = Array.from({ length: Math.round(dur / dt) + 1 }, (_, i) => i * dt);
      const P = evalClipWorld(glb, anim, [idx('toe.L'), idx('toe.R')], times);
      const speeds = [];
      for (let k = 0; k < 2; k++) {
        const ys = P.map((p) => p[k][1]).sort((x, y) => x - y);
        const floor = ys[Math.floor(ys.length * 0.05)];
        for (let i = 0; i + 1 < P.length; i++) {
          const a = P[i][k], b = P[i + 1][k];
          // ball of the foot on the ground (within 12 mm of its floor; 60 fps keys wobble a few mm between frames) and not lifting: stance
          if (a[1] < floor + 0.012 && b[1] < floor + 0.012 && Math.abs(b[1] - a[1]) < 0.008) speeds.push(Math.hypot(b[0] - a[0], b[2] - a[2]) / dt);
        }
      }
      assert.ok(speeds.length >= 6, `${clip}: no stance samples`);
      speeds.sort((a, b) => a - b);
      const med = speeds[speeds.length >> 1];
      assert.ok(Math.abs(med / speed - 1) < 0.08, `${clip}: stance speed ${med.toFixed(2)} vs ${speed}`);
    }
  });
}

test('combat clips keep the contact fractions the runtime retimes around', () => {
  const report = JSON.parse(readFileSync(new URL('./anim-forge-report.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(report.heroes).length, 30);
  for (const [id, h] of Object.entries(report.heroes)) {
    for (const [clip, frac] of Object.entries(AUTHORED_CONTACT)) {
      const c = h.clips[clip];
      assert.ok(Math.abs(c.contact / c.duration - frac) < 0.02, `${id} ${clip}: ${c.contact}/${c.duration}`);
    }
    for (const clip of NEW_CLIPS.filter((c) => c !== 'victory')) assert.ok(h.clips[clip].contact > 0, `${id} ${clip} contact`);
    assert.ok(h.growth <= 0.25, `${id} size growth ${h.growth}`);
    assert.ok(h.gate.passed, `${id} deformation gate`);
    assert.equal(h.skin.after.over4, 0); assert.equal(h.skin.after.unnormalized, 0); assert.equal(h.skin.after.seam_mismatch, 0);
    assert.ok(h.checks.restPoseMaxDiff < 2e-4 && h.checks.inverseBindRecomputeMaxDiff < 2e-4);
  }
});

test('GLB io round-trips', () => {
  const g = load('oath-04-ninja.glb');
  const again = readGLB(writeGLB(g.json, g.bin));
  assert.deepEqual(again.json.accessors.length, g.json.accessors.length);
  assert.equal(readAccessor(again, 0).length, readAccessor(g, 0).length);
});
