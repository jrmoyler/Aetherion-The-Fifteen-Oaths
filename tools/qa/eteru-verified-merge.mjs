// matrix-sync: fold the parts written by eteru-render-check.mjs into docs/upgrades/eteru-verified.json, the list
// tools/build-eteru-catalog.mjs reads to decide which casts are playable.
//   node tools/qa/eteru-verified-merge.mjs <dir with result-*.json>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const dir = process.argv[2], passed = new Set(), failed = {};
let limits = null;
for (const name of readdirSync(dir).filter((n) => /^result-.*\.json$/.test(n)).sort()) {
  const r = JSON.parse(readFileSync(path.join(dir, name)));
  limits ??= r.limits;
  // A pass must have measured the source effect itself: no bounds means the elemental fallback drew instead.
  for (const n of r.passed) { if (r.metrics[n]?.span === undefined) failed[n] = 'fallback: the source effect did not load'; else passed.add(n); }
  Object.assign(failed, r.failed);
}
for (const n of Object.keys(failed)) passed.delete(Number(n));
const pin = JSON.parse(readFileSync(new URL('../../docs/upgrades/ability-source-import.json', import.meta.url))).commit;
const out = { commit: pin, stage: 'game/review.html?audit=1, production build, headless Chromium with SwiftShader, 480x300',
  checks: 'constructs through the game adapter; draws (changed pixels >= minChanged at one of three moments); no white-out; footprint under maxSpan metres; not wholly under ground; no page error',
  limits, checked: passed.size + Object.keys(failed).length, passed: [...passed].sort((a, b) => a - b), failed };
writeFileSync(new URL('../../docs/upgrades/eteru-verified.json', import.meta.url), JSON.stringify(out).replace(/,"(passed|failed)"/g, ',\n"$1"') + '\n');
console.log(`${out.checked} checked: ${out.passed.length} passed, ${Object.keys(failed).length} failed`);
