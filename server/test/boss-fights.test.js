// Every boss fought end to end by a scripted solo hero at the level its lair is tuned for (server/test/bossBot.js).
// The one who reads the telegraphs and answers the signature wins; the one who only attacks does not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_SCRIPTS, MIN_WIND } from '../../shared/sim/bosses.js';
import { fightBoss } from './bossBot.js';

for (const [id, sc] of Object.entries(BOSS_SCRIPTS)) {
  test(`${id}: a hero who plays the fight wins it, through every phase, with every blow telegraphed`, () => {
    const r = fightBoss(id, { skilled: true });
    assert.ok(r.won, `${id} beaten (boss at ${r.bossHp.toFixed(2)} after ${r.seconds}s, died: ${r.died})`);
    assert.equal(r.ops[0], 'intro');
    assert.equal(r.ops.filter((op) => op === 'phase').length, sc.phases.length - 1, 'each phase began');
    assert.equal(r.ops.at(-1), 'down');
    assert.ok(r.seconds > 60, `${id} is not a pushover (${r.seconds}s)`);
    for (const e of r.casts) {
      assert.ok(e.move && e.as && typeof e.wind === 'number', `${id} cast carries move, as and wind`);
      assert.ok(e.wind >= MIN_WIND || e.locked, `${id}/${e.move} wind ${e.wind}`);
      const mv = sc.moves[e.move] ?? (e.move === sc.basic.id ? sc.basic : null);
      if (mv && ['circle', 'ring', 'cone', 'line'].includes(mv.shape)) assert.ok(e.telegraph && e.aim && e.radius > 0, `${id}/${e.move} paints its shape`);
    }
  });
  test(`${id}: a hero who only attacks loses`, () => {
    const r = fightBoss(id, { skilled: false });
    assert.equal(r.won, false);
    assert.ok(r.died, `${id} kills a hero who ignores it (boss at ${r.bossHp.toFixed(2)})`);
    assert.ok(r.seconds > 20, `${id} takes more than a few mistakes to kill (${r.seconds}s)`);
  });
  test(`${id}: the same is true at blade's reach`, () => {
    const r = fightBoss(id, { cls: 'ninja', skilled: true });
    assert.ok(r.won, `${id} beaten by a ninja (boss at ${r.bossHp.toFixed(2)} after ${r.seconds}s, died: ${r.died})`);
    assert.ok(r.seconds > 60 && r.finished >= 1, `${id}: ${r.seconds}s, ${r.finished} finishers`);
    const seen = r.casts.filter((c) => !c.i && !c.locked && c.move !== 'intro' && c.move !== sc.basic.id).map((c) => c.move);
    assert.ok(seen.filter((m, i) => m === seen[i - 1]).length <= seen.length * 0.1, `${id} rarely repeats itself`);
    const idle = fightBoss(id, { cls: 'ninja', skilled: false });
    assert.ok(idle.died && !idle.won && idle.seconds > 20, `${id} kills a ninja who only attacks`);
  });
}
