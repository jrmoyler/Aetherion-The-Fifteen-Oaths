import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { heightAt, lavaAt, waterLevelAt } from '../../shared/terrain.js';
import { FLOAT_RATIO, thermalAt } from '../../shared/environment.js';

function spawn(x, z) {
  const sim = createSim({ allowSpawnParam: true, seed: 15015, bots: 0, campsPerRegion: 0 });
  sim.addPlayer('c1', { name: 'Ember', cls: 'ninja', oath: 'oath-01', spawn: { x, z } });
  const p = sim._S.players.get('c1');
  function move(y, anim) { sim.handle('c1', { t: 'move', x, z, y, anim }); }
  function advance(ticks) {
    const events = [];
    for (let i = 0; i < ticks; i++) {
      for (const { msg } of sim.tick(.05)) if (msg.e) events.push(msg.e);
    }
    return events;
  }
  return { p, move, advance };
}

test('server spawns and restores swimmers at the local sea or marsh surface', () => {
  for (const [x, z] of [[-929.911924, -359.768403], [-105.9454, 1122.3418]]) {
    const { p, move } = spawn(x, z);
    const y = waterLevelAt(x, z) - 1.8 * FLOAT_RATIO;
    assert.equal(p.y, y);
    move(y - 12, 'swim');
    assert.equal(p.y, y);
    move(y + .05, 'swim');
    assert.equal(p.y, y + .05);
    assert.equal(p.anim, 'swim');
  }
});

test('volcanic damage follows contact time, ignores animation and move frequency, and respects immunity', () => {
  const x = -2200, z = 401, h = heightAt(x, z);
  assert.equal(lavaAt(x, z), 1);
  assert.ok(thermalAt(x, z) > 0);
  const { p, move, advance } = spawn(x, z);
  const hp = p.hp;
  for (let i = 0; i < 20; i++) move(h, 'jump');
  const warning = advance(9).filter(e => e.type === 'system' && e.text.includes('Molten'));
  assert.equal(warning.length, 1);
  assert.equal(p.hp, hp);
  move(h + 1, 'idle');
  advance(8);
  assert.equal(p.hp, hp);
  move(h, 'swim');
  advance(9);
  assert.equal(p.hp, hp);
  const hits = advance(11).filter(e => e.type === 'hit' && e.ability === 'lava');
  assert.equal(hits.length, 2);
  assert.ok(hits.every(e => e.element === 'fire' && e.dot && e.src === null && e.dst === p.id));
  assert.ok(p.hp < hp);
  p.invuln = true; p.invulnUntil = Infinity;
  assert.ok(!advance(40).some(e => e.ability === 'lava'));
  p.invuln = false;
  assert.ok(advance(300).some(e => e.type === 'death' && e.id === p.id && e.killer === null));
  assert.equal(p.alive, false);
});

test('the Kiln sanctuary remains safe', () => {
  const { p, advance } = spawn(-1980, 540);
  assert.equal(thermalAt(p.x, p.z), 0);
  advance(40);
  assert.equal(p.hp, p.mhp);
});

test('submerged lava channels do not burn swimmers or players wading on the bed', () => {
  for (const [x, z, deep] of [[-2190, 620, true], [-2182, 623, false]]) {
    assert.ok(lavaAt(x, z) > .6 && heightAt(x, z) < waterLevelAt(x, z));
    const { p, move, advance } = spawn(x, z);
    const y = deep ? waterLevelAt(x, z) - 1.8 * FLOAT_RATIO : heightAt(x, z);
    assert.equal(p.y, y);
    move(y, deep ? 'swim' : 'walk');
    const events = advance(60);
    assert.ok(!events.some(e => e.ability === 'lava' || e.text?.includes('Molten')));
    assert.equal(p.hp, p.mhp);
  }
});
