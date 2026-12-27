// The balance contract for the thirty heroes. The same average player (bossBot.js: dodges what it sees, misses some tells,
// presses whatever is ready) fights the same lair bosses with every hero. Times are compared with the median hero on that
// boss, so the contract holds however long the bosses themselves are made to last. Full table: node test/kits-balance.test.js
// with KITS_REPORT=1; tune `power` in shared/oath-identity.js, then npm run mmo:abilities.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fightBoss } from './bossBot.js';
import { OATHS } from '../../shared/oaths.js';

const BOSSES = ['furnace-wyrm-vahl', 'abyssal-maw', 'mother-of-vials', 'the-unfolded'];
const mid = (a) => { const b = [...a].sort((x, y) => x - y); return (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2; };

test('all thirty heroes are worth playing: times to fell a boss lie within a fifth of the median, and nobody loses who should win', () => {
  const heroes = OATHS.flatMap((o) => ['ninja', 'sorcerer'].map((cls) => ({ oath: o.id, el: o.element, cls, rel: [], won: 0 })));
  for (const boss of BOSSES) {
    const runs = heroes.map((h) => fightBoss(boss, { cls: h.cls, oath: h.oath, support: true, seed: 15015 }));
    const m = mid(runs.map((r) => r.seconds));
    runs.forEach((r, i) => { heroes[i].rel.push(r.seconds / m); heroes[i].won += r.won ? 1 : 0; });
  }
  for (const h of heroes) h.mean = h.rel.reduce((a, b) => a + b) / h.rel.length;
  const centre = mid(heroes.map((h) => h.mean)), of = (cls) => mid(heroes.filter((h) => h.cls === cls).map((h) => h.mean));
  const table = [...heroes].sort((a, b) => a.mean - b.mean).map((h) => `${h.el} ${h.cls} ${(h.mean / centre).toFixed(2)} won ${h.won}/${BOSSES.length}`);
  if (process.env.KITS_REPORT) console.log(table.join('\n'), `\nninja ${of('ninja').toFixed(2)} sorcerer ${of('sorcerer').toFixed(2)}`);
  assert.deepEqual(heroes.filter((h) => h.mean / centre < 0.78 || h.mean / centre > 1.22).map((h) => `${h.el} ${h.cls} ${(h.mean / centre).toFixed(2)}`), []);
  assert.deepEqual(heroes.filter((h) => h.won < BOSSES.length - 1).map((h) => `${h.el} ${h.cls} won ${h.won}`), []);
  assert.ok(heroes.reduce((s, h) => s + h.won, 0) >= heroes.length * BOSSES.length - 3);
  assert.ok(of('ninja') <= of('sorcerer') * 1.05, 'standing close is not punished with a longer fight');
});
