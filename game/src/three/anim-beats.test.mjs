import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { AnimationClip, AnimationMixer, Bone, Group, Quaternion, QuaternionKeyframeTrack, Vector3 } from 'three';
import { MOTION_BEATS } from './motion-beats.generated.js';
import { beatClips } from './motion-moves.js';
import { loadBeats, loadPerformances } from './performances.js';
import { BeatWatch } from './anim-beats.js';

const dir = new URL('../../public/assets/characters/', import.meta.url);
function skeleton(file) {
  const buffer = readFileSync(new URL(file, dir)), json = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)));
  const nodes = json.nodes.map(n => { const b = new Bone(); b.name = (n.name ?? '').replace(/[.\s]/g, ''); if (n.translation) b.position.fromArray(n.translation); if (n.rotation) b.quaternion.fromArray(n.rotation); if (n.scale) b.scale.fromArray(n.scale); return b; });
  json.nodes.forEach((n, i) => (n.children ?? []).forEach(c => nodes[i].add(nodes[c])));
  const scene = new Group(); for (const n of nodes) if (!n.parent) scene.add(n);
  return scene;
}
const at = (scene, name) => scene.getObjectByName(name).getWorldPosition(new Vector3());

test('every beat keeps its feet on the ground, its knees and elbows the right way, on all thirty heroes', async () => {
  const idle = () => [new AnimationClip('idle', 1, [new QuaternionKeyframeTrack('fingers01L.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])])];
  assert.equal(beatClips(new Group(), idle()), null, 'nothing before the bank is here'); await loadPerformances(); await loadBeats();
  const heroes = readdirSync(dir).filter(f => /^oath-\d\d-(ninja|sorcerer)\.glb$/.test(f)); assert.equal(heroes.length, 30);
  for (const file of heroes) {
    const scene = skeleton(file), own = idle(), clips = beatClips(scene, own); scene.updateMatrixWorld(true);
    assert.equal(beatClips(scene, own), clips, 'fitted once'); assert.equal(clips.length, 2 * Object.keys(MOTION_BEATS.clips).length);
    const soles = ['footL', 'toeL', 'footR', 'toeR'], rest = soles.map(s => at(scene, s).y), stand = at(scene, 'hips').y, mixer = new AnimationMixer(scene);
    for (const clip of clips) {
      mixer.stopAllAction(); mixer.clipAction(clip).play(); let deep = Infinity, last = null;
      for (let t = 0; t < clip.duration; t += 1 / 30) {
        mixer.setTime(t); scene.updateMatrixWorld(true);
        const low = Math.min(...soles.map((s, i) => at(scene, s).y - rest[i])); assert.ok(low > -.03 && low < .05, `${file} ${clip.name} ${t.toFixed(2)} sole ${low.toFixed(3)}`);
        for (const side of ['L', 'R']) {
          const hip = at(scene, `thigh${side}`), knee = at(scene, `shin${side}`), foot = at(scene, `foot${side}`), toe = at(scene, `toe${side}`), axis = foot.clone().sub(hip);
          const out = knee.clone().sub(hip).sub(axis.clone().multiplyScalar(knee.clone().sub(hip).dot(axis) / axis.lengthSq()));
          assert.ok(out.length() < .03 || out.dot(toe.sub(foot)) > 0, `${file} ${clip.name} ${t.toFixed(2)} knee ${side} bends back`);
        }
        const q = scene.getObjectByName('spine2')?.getWorldQuaternion(new Quaternion()); if (q && last) assert.ok(q.angleTo(last) < .5, `${file} ${clip.name} jumps at ${t}`); last = q;
        deep = Math.min(deep, at(scene, 'hips').y / stand);
      }
      if (clip.name.startsWith('land_hard')) assert.ok(deep < .9 && deep > .6, `${file} crouches to ${deep}`);
    }
  }
});

test('the other foot is the same beat in a mirror', async () => {
  await loadPerformances(); await loadBeats();
  const scene = skeleton('oath-04-ninja.glb'), clips = beatClips(scene, [new AnimationClip('idle', 1, [])]), mixer = new AnimationMixer(scene), seen = {};
  for (const name of ['run_stop', 'run_stop~']) { mixer.stopAllAction(); mixer.clipAction(clips.find(c => c.name === name)).play(); mixer.setTime(.15); scene.updateMatrixWorld(true); seen[name] = [at(scene, 'footL'), at(scene, 'footR')]; }
  const [l, r] = seen.run_stop, [ml, mr] = seen['run_stop~'];
  assert.ok(Math.abs(l.z - mr.z) < .03 && Math.abs(r.z - ml.z) < .03 && Math.abs(l.x + mr.x) < .03); assert.ok(r.z > l.z + .2, 'the right foot is planted ahead');
});

const body = (over = {}) => ({ speed: 0, forward: 1, yawVel: 0, ...over });
function pace(watch, g, from, to, seconds, free = true) { const said = []; for (let t = 0; t <= seconds; t += 1 / 60) { g.speed = from + (to - from) * Math.min(1, t / seconds); const a = watch.step(1 / 60, g, free); if (a) said.push(a.name); } return said; }

test('a run that ends at once is braked; slowing down, walking, backing off and fighting are not', () => {
  const run = (...a) => { const w = new BeatWatch(), g = body(a[3]); pace(w, g, a[0], a[0], .3, a[4]); return pace(w, g, a[0], 0, a[1], a[4]).concat(pace(w, g, 0, 0, a[2], a[4])); };
  assert.deepEqual(run(6.2, .15, .3), ['run_stop']); assert.deepEqual(run(6.2, .9, .3), []); assert.deepEqual(run(2, .1, .3), []);
  assert.deepEqual(run(6.2, .15, .3, { forward: -1 }), []); assert.deepEqual(run(6.2, .15, .3, {}, false), []);
});

test('a beat never holds the legs of a body that moves on', () => {
  const w = new BeatWatch(); assert.ok(w.leaves({ kind: 'run_stop', t: .1 }, 2.5)); assert.ok(!w.leaves({ kind: 'run_stop', t: .1 }, .5));
  assert.ok(!w.leaves({ kind: 'stumble_b', t: .2 }, 8)); assert.ok(w.leaves({ kind: 'stumble_b', t: .6 }, 4));
});

async function hero() {
  const { AnimGraph } = await import('./anim-graph.js'); await loadPerformances(); await loadBeats();
  const scene = skeleton('oath-04-ninja.glb'), clip = (name, d) => new AnimationClip(name, d, [new QuaternionKeyframeTrack('spine2.quaternion', [0, d], [0, 0, 0, 1, 0, 0, 0, 1])]);
  const clips = [['idle', 2], ['walk', 1], ['run', .7], ['sprint', .6], ['jump_start', .3], ['jump_loop', 1], ['land', .4], ['dodge', .6], ['attack_1', .6], ['death', 1]].map(([n, d]) => clip(n, d));
  const g = new AnimGraph(scene, { scene, animations: clips }, { kind: 'player', identity: 'oath-04-ninja', quality: 'low', ground: () => 0 });
  return { g, go(seconds, speed = 0) { for (let t = 0; t < seconds; t += 1 / 60) { g.speed = speed; g.forward = 1; g.update(1 / 60); } } };
}

test('in the graph: a brake shows and is gone the moment the body runs, strikes or jumps', async () => {
  for (const [what, act] of [['run', h => h.go(.15, 5)], ['strike', h => { h.g.playAnim('attack_1'); h.go(.15); }], ['jump', h => { h.g.setState('jump'); h.go(.15); }]]) {
    const h = await hero(); h.go(.5, 6); h.go(.2, 0); assert.equal(h.g.beat?.kind, 'run_stop', what); assert.ok(h.g.beat.w > .9);
    act(h); assert.equal(h.g.beat, null, `${what} took the legs back`);
  }
  const h = await hero(); h.go(.5, 6); h.go(1.2, 0); assert.equal(h.g.beat, null, 'and it ends by itself');
});

test('in the graph: a hard landing is its own motion, and the next plain one is plain again', async () => {
  const h = await hero(); h.g.setState('fall'); h.go(.3); h.g.hardLanding = 1; h.g.setState('land'); h.go(.1); assert.equal(h.g.landClip, 'land_hard');
  h.go(.25); assert.equal(h.g.state, 'land'); h.go(.5); assert.equal(h.g.state, 'loco');
  h.g.setState('fall'); h.go(.3); h.g.setState('land'); assert.equal(h.g.landClip, 'land');
});

test('in the graph: a shove carries on over its little hop, and dodging out of it is free', async () => {
  const h = await hero(); h.go(.3); assert.ok(h.g.shoved(0, -3)); h.go(.12, 3); h.g.setState('fall'); h.go(.25, 3); assert.ok(h.g.stumbling);
  h.g.setState('land'); assert.equal(h.g.state, 'loco'); h.go(.15, .5); assert.equal(h.g.beat.kind, 'stumble_b'); assert.ok(h.g.beat.w > .9);
  h.g.setState('dodge'); h.go(.15, 6); assert.equal(h.g.beat, null);
});

test('the real controller, run and sprint, let go: one brake at 30 and 120 frames a second; a walk has none, a U-turn plants a foot once', async () => {
  const { registerHooks } = await import('node:module');
  registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
  const { PlayerController } = await import('../actors/controller.js');
  const play = (rate, held, then, sprint = false) => {
    const position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, state = { ...held, sprint }, animator = { speed: 0, forward: 1, lateral: 0, yawVel: 0, setState() {} }, said = [], w = new BeatWatch();
    const pc = new PlayerController({ world: { heightAt: () => 0, normalAt: () => ({ x: 0, y: 1, z: 0 }) }, input: { state, consume: () => false } }, { cls: 'ninja', root: { isObject3D: true, position, rotation: { y: 0 } }, body: { animator } }, () => 0);
    const go = (t) => { for (let i = 0; i < t * rate; i++) { pc.update(1 / rate); const a = w.step(1 / rate, animator, true); if (a) said.push(a.k); } };
    go(1.5); Object.assign(state, then); go(1.5); return said;
  };
  const stop = { moveX: 0, moveY: 0 };
  for (const rate of [30, 120]) for (const sprint of [false, true]) { const said = play(rate, { moveX: 0, moveY: 1 }, stop, sprint); assert.equal(said.length, 1, `${rate} ${sprint}`); assert.ok(said[0] > .6, `${said}`); }
  assert.deepEqual(play(60, { moveX: 0, moveY: .3 }, stop), []); assert.equal(play(60, { moveX: 0, moveY: 1 }, { moveX: 0, moveY: -1 }).length, 1); // over within .15 s of moving again, see the graph test above
});
