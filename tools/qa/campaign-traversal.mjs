// node tools/qa/campaign-traversal.mjs [--low] [--run]
// Exercise the actual Three.js city colliders, terrain, water and movement controller.
// No GPU, combat, AI, tree streaming or network. The only teleport is the spawn.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Group } from '../../game/node_modules/three/build/three.module.js';
import { createSim } from '../../shared/sim/index.js';
import { campaignQuest, CAMPAIGN_END } from '../../shared/sim/campaign.js';
import { questWaypoint } from '../../shared/sim/quests.js';
import * as world from '../../shared/terrain.js';
import { OATHS } from '../../shared/oaths.js';
import { routedWaypoint } from '../../game/src/ui/questNavigation.js';

registerHooks({
  resolve(id, ctx, next) {
    return next(
      id.startsWith('@shared/') ? new URL('../../shared/' + id.slice(8), import.meta.url).href : id,
      ctx,
    );
  },
});
const { buildSanctuaries } = await import('../../game/src/three/worldArchitecture.js');
const { CollisionWorld } = await import('../../game/src/core/collision.js');
const { PlayerController } = await import('../../game/src/actors/controller.js');
const sim = createSim({ campaign: true, seed: 15015, campsPerRegion: 0 });
const collision = new CollisionWorld();
const quality = { name: process.argv.includes('--low') ? 'low' : 'high' };
const sprint = !process.argv.includes('--run');
// Use the production streamed plan. It builds every collider before the
// corresponding city's visual meshes and textures are requested.
const cities = buildSanctuaries({ scene: new Group(), collision, quality }, { stream: true });
assert.equal(cities.sanctuaries.length, OATHS.length);
assert.ok(collision.count > 4000, 'Missing sanctuary collision data');

function walk(oath, cls, decision) {
  const id = [oath, cls, decision].join('-');
  const { you } = sim.addPlayer(id, { oath, cls, name: 'Traveler' });
  const root = new Group(),
    pos = root.position;
  const input = { state: { moveX: 0, moveY: 1, sprint }, consume: () => false };
  let yaw,
    meters = 0;
  const pc = new PlayerController({ world, collision, input }, { root, cls, alive: true }, () => yaw);
  pc.teleport(you.x, you.y, you.z, you.ry);
  function frame() {
    const { x, z } = pos;
    pc.update(1 / 30);
    meters += Math.hypot(pos.x - x, pos.z - z);
    assert.ok(Number.isFinite(meters + pos.y), 'Invalid controller position');
  }
  for (let i = 1; i < CAMPAIGN_END; i++) {
    const q = campaignQuest(sim._S, oath, i, decision, cls);
    const point = questWaypoint(sim._S, { oath }, q);
    const range = q.kind === 'kill' ? 5 : q.kind === 'discover' ? 11.5 : 6.4;
    const remaining = () => Math.hypot(point.x - pos.x, point.z - pos.z);
    const last = pos.clone();
    let ticks = 0;
    while (remaining() > range) {
      const goal = routedWaypoint(pos, point);
      yaw = Math.atan2(goal.x - pos.x, goal.z - pos.z);
      frame();
      if (++ticks % 60 === 0) {
        if (pos.distanceTo(last) < 0.5 || ticks > 18000) {
          throw Error(
            `Step ${i} (${point.label}) stalled at ${pos.toArray().map((v) => v.toFixed(2))}, ${remaining().toFixed(2)}m to go`,
          );
        }
        last.copy(pos);
      }
    }
    // Let controller inertia settle before checking the actual interaction radius.
    input.state.moveY = 0;
    for (let tick = 0; tick < 15; tick++) frame();
    input.state.moveY = 1;
    if (q.kind === 'talk') {
      assert.ok(sim._S.nearNpc(pos, `n-${q.oath}-${q.role}`), `Cannot reach ${point.label}`);
    } else if (q.kind === 'kill') {
      assert.ok(remaining() < 5, `Cannot reach ${point.label}`);
    } else {
      assert.ok(remaining() < 12, `Outside server discovery range at ${point.label}`);
      assert.equal(cities.shrineAt(pos.x, pos.z)?.oathId, q.shrine, 'Missing client shrine prompt');
    }
  }
  return meters;
}

const failures = [];
let passed = 0,
  distance = 0;
for (const { id } of OATHS) {
  for (const cls of ['ninja', 'sorcerer']) {
    for (const decision of ['evidence', 'relief']) {
      try {
        distance += walk(id, cls, decision);
        passed++;
      } catch (error) {
        failures.push({ id, cls, decision, error: error.message });
      }
    }
  }
}
console.log(
  JSON.stringify(
    {
      quality: quality.name,
      colliders: collision.count,
      sprint,
      passed,
      legs: passed * (CAMPAIGN_END - 1),
      meters: Math.round(distance),
      failures,
    },
    null,
    2,
  ),
);
if (failures.length) process.exitCode = 1;
