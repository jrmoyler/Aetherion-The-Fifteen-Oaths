// Mud, ice and ash take a few hundredths of a walker's pace out of doors, and nothing on a road, in a hall, in a fight or for
// a mount that is made for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, next) { return next(s.startsWith('@shared/') ? new URL('../../../shared/' + s.slice(8), import.meta.url).href : s, c); } });
const { PlayerController } = await import('./controller.js'), { OATHS, HALL_X } = await import('@shared/oaths.js'), { GROUND, paceOn } = await import('@shared/weather.js'), { rideOf } = await import('@shared/beasts.js');

function walker(oath, t, ground = {}) {
  const o = OATHS.find((x) => x.id === oath), pos = { x: o.center[0] + 200, y: 0, z: o.center[1], set(x, y, z) { Object.assign(this, { x, y, z }); } }, you = { combat: false };
  const pc = new PlayerController({ world: { heightAt: () => 0, waterLevelAt: () => -9, sampleTerrain: () => ({ h: 0, roadW: 0, plaza: 0, lava: 0, ...ground }) }, input: { state: {} }, net: { welcome: { world: { seed: 15015 } }, serverTime: () => t, you } }, { root: { position: pos, rotation: { y: 0 } }, cls: 'ninja', alive: true }, () => 0);
  pc.grounded = true; return { pc, pos, you };
}
const soaked = (oath) => { let t = 1.79e12; while (paceOn(15015, oath, t) > 1 - GROUND[oath].off * .4) t += 30000; return t; };
test('soft ground slows a walker a little, and only where it should', () => {
  for (const oath of Object.keys(GROUND)) {
    const t = soaked(oath), { pc, pos, you } = walker(oath, t), soft = pc.softness(pos); assert.ok(soft >= .95 && soft <= .989, `${oath} ${soft}`);
    you.combat = true; assert.equal(pc.softness(pos), 1, 'never in a fight'); you.combat = false;
    assert.equal(pc.softness({ ...pos, x: HALL_X + 50 }), 1, 'a hall is dry'); pc.grounded = false; assert.equal(pc.softness(pos), 1);
    for (const firm of [{ roadW: 1 }, { plaza: 1 }, { h: -1 }]) { const w = walker(oath, t, firm); assert.equal(w.pc.softness(w.pos), 1); }
  }
  const sled = walker('oath-02', soaked('oath-02')); sled.pc.mount = { ride: rideOf('archive-sled') }; assert.equal(sled.pc.softness(sled.pos), 1, 'a sled is made for it');
  const dry = walker('oath-09', 1.79e12); assert.equal(dry.pc.softness(dry.pos), 1);
  const before = walker('oath-02', soaked('oath-02')); before.pc.ctx.net = null; assert.equal(before.pc.softness(before.pos), 1);
});
