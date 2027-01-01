// When the imported spells strike by their own clock, against the simulation's. From game/: node qa/fx-pace.mjs [write]
// Casts every one in node and notes when it leaves its 'travel' phase. `write` renews the table in src/three/fx-pace.js
// (run it after a source pack changes); without it the script prints what is still out of step with the table in use.
import { readFileSync, writeFileSync } from 'node:fs';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { ABILITIES_BY_OATH } from '../../shared/abilities.js';
import { createSourceAbilities } from '../src/three/source-abilities.js';
import { moveFacts } from '../src/three/fx-facts.js';
import { PACE_OFF } from '../src/three/fx-pace.js';
const write = process.argv[2] === 'write', FILE = new URL('../src/three/fx-pace.js', import.meta.url), warn = console.warn; console.warn = () => {};
if (write) PACE_OFF.value = true;
const api = await createSourceAbilities({ scene: new Scene(), camera: new PerspectiveCamera(), world: { heightAt: () => 0 }, actors: { get: () => null }, quality: { name: 'high', particles: 1 }, addUpdate() {} });
function blow(ab, d) {
  const h = api.cast(ab, { caster: { position: new Vector3() }, target: new Vector3(0, 0, d), dir: { x: 0, z: 1 }, castTime: 0, onRigUnavailable: () => null }); if (!h?.instance) { h?.stop(); return null; }
  let t = 0; while (t < 6 && !h.done && h.instance.phase === 'travel') { api.update(1 / 60); t += 1 / 60; } h.stop(); return t;
}
const table = {}, off = []; let n = 0;
for (const ab of Object.values(ABILITIES_BY_OATH).flat()) {
  if (ab.sigil != null || !['zone', 'line'].includes(ab.shape) || /^(vfx-shots|eteru)/.test(ab.id)) continue;
  try {
    const d = ab.shape === 'line' ? ab.range : Math.min(8, ab.range), at = blow(ab, d); if (at == null) continue; n++;
    const f = moveFacts(ab, { distance: d }), due = ab.shape === 'line' ? f.sweep : f.beats[0];
    if (!write) { if (at > .05 && Math.abs(at - due) > .2) off.push(`${ab.id} ${ab.shape}: strikes at ${due.toFixed(2)}, drawn at ${at.toFixed(2)}`); continue; }
    if (at < .05 || Math.abs(at - due) <= .1) continue; // one that never travels strikes as it appears
    const near = ab.shape === 'zone' ? blow(ab, d / 2) : at, slope = Math.max(0, (at - near) / (d / 2)); table[ab.id] = [+(at - slope * d).toFixed(2), +slope.toFixed(3)];
  } catch { /* needs a browser (a canvas, a loaded rig): left alone */ }
}
console.warn = warn;
if (write) { const s = readFileSync(FILE, 'utf8'); writeFileSync(FILE, s.replace(/(const CLOCK = \{)[\s\S]*?(\n\};)/, (_, a, b) => a + Object.entries(table).map(([k, v], i) => `${i % 6 ? ' ' : '\n  '}'${k}': [${v}],`).join('') + b)); }
console.log(`${n} spells, ${write ? Object.keys(table).length + ' in the table' : off.length + ' out of step'}`); for (const l of off) console.log(l); process.exit(0);
