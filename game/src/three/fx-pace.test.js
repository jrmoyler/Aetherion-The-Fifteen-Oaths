import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { ABILITIES_BY_OATH } from '../../../shared/abilities.js';
import { createSourceAbilities } from './source-abilities.js';
import { moveFacts } from './fx-facts.js';
import { LEAST } from './fx-pace.js';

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
