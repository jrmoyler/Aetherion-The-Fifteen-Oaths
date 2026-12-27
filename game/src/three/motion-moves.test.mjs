import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Bone, Group, Quaternion, Vector3, AnimationClip, QuaternionKeyframeTrack, AnimationMixer, VectorKeyframeTrack } from 'three';
import { MOTION_BANK } from './motion-bank.generated.js';
import { HAND_BANK } from './character/sheets/hand-bank.generated.js';
import { performedMoves, taller, withPerformedMoves } from './motion-moves.js';
import { loadPerformances } from './performances.js';
import { COMBAT_TIMING, prepareCombatClips } from './combat-clips.js';

await loadPerformances();
const dir = new URL('../../public/assets/characters/', import.meta.url);
/** The skeleton of a shipped hero, straight from the GLB's JSON chunk. */
function skeleton(file) {
  const buffer = readFileSync(new URL(file, dir)), json = JSON.parse(buffer.subarray(20, 20 + buffer.readUInt32LE(12)));
  const nodes = json.nodes.map(n => { const b = new Bone(); b.name = (n.name ?? '').replace(/[.\s]/g, ''); if (n.translation) b.position.fromArray(n.translation); if (n.rotation) b.quaternion.fromArray(n.rotation); if (n.scale) b.scale.fromArray(n.scale); return b; });
  json.nodes.forEach((n, i) => (n.children ?? []).forEach(c => nodes[i].add(nodes[c])));
  const scene = new Group(); for (const n of nodes) if (!n.parent) scene.add(n);
  return scene;
}
const names = ['attack_1', 'attack_2', 'attack_3', 'attack_4', 'heavy_slam', 'dash_strike', 'cast_buff', 'cast_projectile', 'idle'];
const authored = () => names.map(name => new AnimationClip(name, 1, [new QuaternionKeyframeTrack('fingers01L.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])]));

test('performed moves stand on the ground and land on the combat timing for every hero', () => {
  const heroes = readdirSync(dir).filter(f => /^oath-\d\d-(ninja|sorcerer)\.glb$/.test(f)); assert.equal(heroes.length, 30);
  for (const file of heroes) {
    const cls = /ninja|sorcerer/.exec(file)[0], scene = skeleton(file), clips = authored(), out = withPerformedMoves(scene, clips, cls);
    assert.equal(withPerformedMoves(scene, clips, cls), out, 'fitted once per model');
    assert.equal(out.at(-1), clips.at(-1), 'clips without a performance are untouched');
    const soles = ['footL', 'toeL', 'footR', 'toeR'].map(n => scene.getObjectByName(n)), rest = soles.map(b => b.getWorldPosition(new Vector3()).y);
    const ready = prepareCombatClips(out), mixer = new AnimationMixer(scene);
    for (const name of Object.keys(performedMoves(cls))) {
      const clip = ready.find(c => c.name === name), timing = COMBAT_TIMING[name];
      assert.ok(Math.abs(clip.duration - timing.duration) < 1e-6);
      assert.ok(clip.tracks.some(t => t.name === 'fingers01L.quaternion'), 'fingers keep the authored grip');
      for (const t of clip.tracks) assert.ok(t.values.every(Number.isFinite) && t.times.at(-1) <= timing.duration + 1e-4, `${file} ${name} ${t.name}`);
      mixer.stopAllAction(); const action = mixer.clipAction(clip); action.play();
      for (const at of [0, .5, .98]) {
        mixer.setTime(at * timing.duration); scene.updateMatrixWorld(true);
        const low = Math.min(...soles.map((b, i) => b.getWorldPosition(new Vector3()).y - rest[i]));
        assert.ok(low > -.03, `${file} ${name} sinks ${low.toFixed(3)} at ${at}`);
        if (name !== 'heavy_slam') assert.ok(low < .04, `${file} ${name} floats ${low.toFixed(3)} at ${at}`);
      }
    }
  }
});

test('sorcerers never receive the blade moves', () => {
  assert.ok(!('attack_1' in performedMoves('sorcerer')));
  assert.ok('cast_buff' in performedMoves('sorcerer') && 'attack_1' in performedMoves('ninja'));
});

test('idle hand takes start and end relaxed, so they chain without a jump', () => {
  for (const name of ['rest', 'stretch', 'fidget']) {
    const take = HAND_BANK[name], q = new Int16Array(Uint8Array.from(Buffer.from(take.data, 'base64')).buffer);
    assert.equal(q.length, take.frames * 45);
    for (const f of [0, take.frames - 1]) for (let i = 0; i < 45; i++) assert.ok(Math.abs(q[f * 45 + i] / 32767) < .02, `${name} frame ${f}`);
  }
  for (const clip of Object.values(MOTION_BANK.clips)) assert.ok(clip.contact > .1 && clip.contact < .9);
});

test('a robed caster bends less, on the same clock and with the same arms', () => {
  const bent = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -1.2), up = new Quaternion();
  const clip = new AnimationClip('cast_aoe', 1, [new QuaternionKeyframeTrack('thighL.quaternion', [0, 1], [...up.toArray(), ...bent.toArray()]),
    new QuaternionKeyframeTrack('forearmL.quaternion', [0, 1], [...up.toArray(), ...bent.toArray()]), new VectorKeyframeTrack('hips.position', [0, 1], [0, 1, 0, 0, .7, .05])]);
  const made = taller(clip, .5), [thigh, arm, hips] = made.tracks;
  assert.ok(Math.abs(new Quaternion().fromArray(thigh.values, 4).angleTo(up) - .6) < 1e-3); assert.deepEqual([...arm.values], [...clip.tracks[1].values]);
  assert.ok(hips.values[4] > .84 && hips.values[4] < .9); assert.deepEqual([...hips.times], [0, 1]); assert.ok(Math.abs(clip.tracks[2].values[4] - .7) < 1e-6, 'the shipped clip is untouched');
});
