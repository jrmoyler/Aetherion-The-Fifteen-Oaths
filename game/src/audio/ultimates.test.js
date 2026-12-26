import test from 'node:test';
import assert from 'node:assert/strict';
import { ULTIMATES } from '../../../shared/ultimates.js';
import { SCHOOL_IDS } from '../../../shared/ability-elements.js';
import { ULT_VOICE, ULT_GAIN_CEILING, PEAK_STAGES, ultimateCue, createUltimateAudio } from './ultimates.js';

test('every school has a voice of its own', () => {
  for (const id of SCHOOL_IDS) assert.ok(ULT_VOICE[id], `${id} has a voice`);
  assert.equal(new Set(SCHOOL_IDS.map((id) => `${ULT_VOICE[id].f}|${ULT_VOICE[id].wave}|${ULT_VOICE[id].ratio}`)).size, SCHOOL_IDS.length);
});

test('every cue of every ultimate is bounded in gain, pitch and length', () => {
  for (const def of ULTIMATES) for (const kind of ['ready', 'windup', 'peak', 'stage', 'end']) {
    const cue = ultimateCue(def, kind); assert.ok(cue.layers.length >= 2 && cue.layers.length <= 4);
    assert.ok(cue.gain <= ULT_GAIN_CEILING + 1e-6, `${def.id} ${kind} gain ${cue.gain}`); assert.ok(cue.length <= 2, `${def.id} ${kind} length`);
    for (const l of cue.layers) { assert.ok(l.g > 0 && l.d > 0 && l.f0 >= 20 && l.f0 <= 8000 && l.f1 >= 20 && l.f1 <= 8000, `${def.id} ${kind} layer in range`); }
    const other = ultimateCue(def, kind, { self: false }); assert.ok(other.gain <= cue.gain * 0.46, 'a teammate\'s ultimate is quieter');
  }
  assert.ok(ultimateCue(ULTIMATES[0], 'peak').gain > ultimateCue(ULTIMATES[0], 'stage').gain);
  assert.ok(PEAK_STAGES.has('erupt') && !PEAK_STAGES.has('track'));
});

test('playing without a running context is a quiet no-op', () => {
  assert.equal(createUltimateAudio(null).play(ULTIMATES[0], 'peak'), false);
  assert.equal(createUltimateAudio({ context: { state: 'suspended' }, sfxBus: {} }).play(ULTIMATES[0], 'peak'), false);
});
