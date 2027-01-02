import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { ABILITIES_BY_OATH } from '../../../shared/abilities.js';
import { createSourceAbilities } from './source-abilities.js';
import { moveFacts } from './fx-facts.js';
import { LEAST, keepPace, leadOf, paceOf } from './fx-pace.js';

test('every imported spell that can be cast here strikes with the simulation', async () => {
  const api = await createSourceAbilities({ scene: new Scene(), camera: new PerspectiveCamera(), world: { heightAt: () => 0 }, actors: { get: () => null }, quality: { name: 'high', particles: 1 }, addUpdate() {} });
  let n = 0; const late = [];
  for (const ab of Object.values(ABILITIES_BY_OATH).flat()) {
    if (ab.sigil != null || !['zone', 'line'].includes(ab.shape) || /^(vfx-shots|eteru)/.test(ab.id)) continue;
    const d = ab.shape === 'line' ? ab.range : Math.min(5, ab.range); let h;
    try { h = api.cast(ab, { caster: { position: new Vector3() }, target: new Vector3(0, 0, d), dir: { x: 0, z: 1 }, castTime: 0, onRigUnavailable: () => null }); if (!h?.instance) { h?.stop(); continue; } let t = 0; while (t < 5 && !h.done && h.instance.phase === 'travel') { api.update(1 / 60); t += 1 / 60; } h.stop(); n++; const f = moveFacts(ab, { distance: d }), due = Math.max(LEAST, f.kind === 'lane' ? f.sweep : f.beats[0]); if (t - due > .17) late.push(`${ab.id} ${(t - due).toFixed(2)}`); }
    catch { h?.stop(); } // needs a canvas
  }
  assert.ok(n > 370, String(n)); assert.deepEqual(late, []);
});

test('with a windup the slow ones start early, on marked ground only, and still strike on time', async () => {
  const all = Object.values(ABILITIES_BY_OATH).flat(); let early = 0;
  for (const ab of all) { if (!['zone', 'line'].includes(ab.shape)) continue; const lead = leadOf(ab, 6, .5); assert.ok(lead >= 0 && lead <= .5); if (ab.shape === 'line') assert.equal(lead, 0, ab.id); else if (lead) { early++; assert.ok(paceOf(ab, 6, lead) <= paceOf(ab, 6) + 1e-9, ab.id); } }
  assert.ok(early > 40, String(early));
  for (const ab of all.filter((a) => a.id.startsWith('vfx-shots'))) { // the staged shots: a stand-in with the same clock
    const shot = { t: 0, update(dt) { this.t += dt; } }, lead = leadOf(ab, 6, .5); keepPace(ab, shot, 6, lead); let at = null;
    for (let t = 1 / 60; t < 3; t += 1 / 60) { shot.update(1 / 60); if (at === null && shot.t >= shot.blowAt) at = t; }
    assert.ok(Math.abs(at - (lead + .25)) < .05, `${ab.id}: strikes at ${at}, due ${lead + .25}`);
  }
});
