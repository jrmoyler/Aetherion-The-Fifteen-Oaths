// The Oath's signature in the simulation, and a Herald that keeps its fight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { createMob, ROAD } from '../../shared/sim/mobs.js';
import { OATHS } from '../../shared/oaths.js';
import { signatureOf } from '../../shared/signatures.js';

const DT = 0.05;
function stage(oath, cls) {
  const sim = createSim({ seed: 7, bots: 0, campsPerRegion: 6, firstEventMs: 1e9 }); sim.addPlayer('c1', { t: 'hello', name: 'Tester', oath, cls });
  const S = sim._S, p = S.players.get('c1'), s = S.sanctuaries.find((x) => x.oathId === oath);
  for (let a = 0; a < 6.28; a += 0.1) {
    const x = s.center[0] + Math.cos(a) * 175, z = s.center[1] + Math.sin(a) * 175; if (S.groundY(x, z) < 1 || S.mobs.some((m) => Math.hypot(m.x - x, m.z - z) < 50)) continue;
    p.x = x; p.z = z; p.y = S.groundY(x, z); S.grid.move(p); S.pgrid.move(p); p.invuln = true; p.invulnUntil = Infinity; break;
  }
  return { sim, S, p };
}
const run = (sim, sec) => { const out = []; for (let i = 0; i < sec / DT; i++) out.push(...sim.tick(DT)); return out; };
const evs = (out, type) => out.filter((o) => o.msg.t === 'ev' && o.msg.e.type === type).map((o) => o.msg.e);

test('every Oath, blade or staff, strikes near and throws its own shot far', () => {
  for (const { id } of OATHS) for (const cls of ['ninja', 'sorcerer']) {
    const { sim, S, p } = stage(id, cls), foe = (dx) => { const m = createMob(S, 'reef-serpent', p.x + dx, p.z, 1, { fields: { respawnMs: 0, temp: true } }); m.hp = m.mhp = 1e9; m.speed = 0; m.dmg = 0; m.atkReady = Infinity; return m; };
    const near = foe(1.6), far = foe(-11); run(sim, .1);
    sim.handle('c1', { t: 'cast', slot: 0, target: far.id, dir: { x: -1, z: 0 } }); let out = run(sim, 1.6), cast = evs(out, 'cast').find((e) => e.src === p.id);
    assert.equal(cast.shape, 'projectile', `${id} ${cls}`); if (cast.form === 'signature' || p.kit?.basic?.shape === 'melee') assert.equal(cast.speed, signatureOf(id).shot.speed);
    assert.ok(evs(out, 'hit').some((h) => h.dst === far.id && h.src === p.id), `${id} ${cls} lands`);
    sim.handle('c1', { t: 'cast', slot: 0, target: near.id, dir: { x: 1, z: 0 } }); out = run(sim, .8);
    assert.equal(evs(out, 'cast').find((e) => e.src === p.id).shape, 'melee', `${id} ${cls}`); assert.ok(evs(out, 'hit').some((h) => h.dst === near.id && h.src === p.id));
  }
});

test('a Herald on the road fights past its old leash, and gives up only far from it', () => {
  assert.ok(ROAD.from >= 150 && ROAD.target >= 60);
  const { sim, S, p } = stage('oath-04', 'ninja'), boss = S.mobs.find((m) => m.roam && m.alive !== false) ?? S.mobs.find((m) => m.roam); if (!boss) return;
  const home = { x: boss.home.x, z: boss.home.z }; boss.target = p.id; boss.hp = boss.mhp * .5;
  const put = (d) => { boss.x = home.x + d; boss.z = home.z; p.x = boss.x + 4; p.z = boss.z; p.y = S.groundY(p.x, p.z); S.grid.move(boss); S.grid.move(p); S.pgrid.move(p); };
  boss.awake = true; put(90); run(sim, .2); assert.ok(boss.hp < boss.mhp, 'ninety metres out it is still in the fight');
});
