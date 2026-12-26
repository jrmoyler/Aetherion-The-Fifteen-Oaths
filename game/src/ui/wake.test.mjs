import test from 'node:test';
import assert from 'node:assert/strict';
import { OATHS } from '../../../shared/oaths.js';

// wake.js imports through the Vite alias; load it with the alias resolved.
import { readFile } from 'node:fs/promises';
const src = (await readFile(new URL('./wake.js', import.meta.url), 'utf8')).replace("'@shared/oaths.js'", JSON.stringify(new URL('../../../shared/oaths.js', import.meta.url).href));
const { wakePlace } = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);

test('the death screen names the nearest attuned shrine, the home shrine when none is known, or a nearer camp', () => {
  const [a, b] = OATHS, at = { x: b.center[0] + 30, z: b.center[1] };
  const w = wakePlace({ pos: at, shrines: new Set([a.id, b.id]), home: a.id });
  assert.deepEqual([w.kind, w.oath, Math.round(w.distance), w.label], ['shrine', b.id, 30, `Return to the ${b.name} shrine`]);
  assert.equal(wakePlace({ pos: at, shrines: new Set([a.id]), home: a.id }).oath, a.id, 'an unattuned shrine is never promised');
  assert.equal(wakePlace({ pos: at, shrines: new Set(), home: a.id }).oath, a.id);
  const camps = [{ x: at.x + 5, z: at.z, wake: false }, { x: at.x + 10, z: at.z, wake: true }];
  assert.deepEqual([wakePlace({ pos: at, shrines: new Set([b.id]), home: a.id, camps }).kind, Math.round(wakePlace({ pos: at, shrines: new Set([b.id]), home: a.id, camps }).distance)], ['camp', 10]);
  assert.equal(wakePlace({ pos: at, shrines: new Set([b.id]), home: a.id, camps, duel: true }).kind, 'shrine');
  assert.equal(wakePlace({ pos: at, shrines: new Set([b.id]), home: a.id, camps: [{ x: at.x + 900, z: at.z, wake: true }] }).kind, 'shrine', 'a camp farther than the shrine is not where you wake');
});
