// The never-dropped list. Whatever a tier saves on, these are there: people, creatures, gathering places, buildings,
// landmarks, water, telegraphs and the way to the next task. test/quality-presence.browser.mjs looks at the pixels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIERS } from '../src/core/quality.js';
import { ACTOR_CAPS, GAMEPLAY_DISTANCE, actorShown, fadeStep, poseInterval } from '../src/three/actorVisibility.js';
import { fxTier, FX_TIERS, tierCount } from '../src/three/fx-palette.js';

for (const [name, tier] of Object.entries(TIERS)) {
  test(`${name}: nobody inside gameplay distance is culled, however thick the crowd`, () => {
    const caps = ACTOR_CAPS[name]; assert.ok(caps, 'a tier without actor caps');
    for (let rank = 0; rank < 200; rank++) for (const visible of [true, false]) assert.ok(actorShown({ dist: GAMEPLAY_DISTANCE - .1, visible }, rank, caps, 180));
    assert.ok(caps.visible >= 18, 'the far crowd thins, it does not vanish');
    assert.ok(actorShown({ dist: 150, visible: false }, 199, caps, 180, true), 'the chosen target stays in sight');
    assert.ok(!actorShown({ dist: 400, visible: true }, 0, caps, 180, true));
  });
  test(`${name}: figures do not blink at the edge of the budget`, () => {
    const caps = ACTOR_CAPS[name], edge = { dist: 120, visible: false };
    for (const [rank, dist] of [[caps.visible, 120], [0, 180.5], [500, GAMEPLAY_DISTANCE + 1]]) {
      assert.equal(actorShown({ ...edge, dist }, rank, caps, 180), false); assert.equal(actorShown({ dist, visible: true }, rank, caps, 180), true);
    }
  });
  test(`${name}: every body goes on moving, and arrives at full opacity even at three frames a second`, () => {
    for (const dist of [2, 12, 30, 70, 170]) for (const rank of [0, 40, 150]) assert.ok(poseInterval(dist, rank, ACTOR_CAPS[name]) <= 1 / 8 + 1e-9);
    assert.equal(poseInterval(6, 150, ACTOR_CAPS[name]), 0);
    let fade = 0; for (let i = 0; i < 2; i++) fade = fadeStep(fade, true, .05, .33); assert.equal(fade, 1);
    for (let i = 0; i < 3; i++) fade = fadeStep(fade, false, .05, .33); assert.equal(fade, 0);
  });
  test(`${name}: spell effects keep at least one of everything`, () => {
    const fx = fxTier(tier); assert.ok(Object.values(FX_TIERS).includes(fx));
    for (const n of [1, 2, 5, 40]) assert.ok(tierCount(n, fx) >= 1, `${n} became ${tierCount(n, fx)}`);
  });
}

test('floors are laid in order: ground under city paving under border under plaza', () => {
  const kit = readFileSync(new URL('../src/three/architecture/kit.js', import.meta.url), 'utf8'), ground = readFileSync(new URL('../src/three/realmGround.js', import.meta.url), 'utf8');
  const step = (re, text) => Number(re.exec(text)?.[1]);
  const terrain = step(/polygonOffsetFactor = ([\d.]+)/, ground), paving = -step(/overlayOf\(Mx\.ground, (-?[\d.]+)\)/, kit), border = -step(/overlayOf\(Mx\.border, (-?[\d.]+)\)/, kit);
  assert.ok(terrain > paving && paving > border && border > 0, `${terrain} > ${paving} > ${border} > 0`);
});

test('every tier plants the same trees and boulders', () => {
  const world = readFileSync(new URL('../src/three/world.js', import.meta.url), 'utf8');
  assert.match(world, /const count=\d+;\s*for\(let i=0;i<count;i\+\+\)\{/, 'the number of planting spots does not depend on the tier');
});
