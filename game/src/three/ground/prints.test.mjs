import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve(specifier, context, next) { return next(specifier.startsWith('@shared/') ? new URL(`../../../../shared/${specifier.slice(8)}`, import.meta.url).href : specifier, context); } });
const THREE = await import('three');
const { PrintField, PRINT_TIERS, HOLD, LIFE, printFade, wearRate, createPrintMap, printUniforms } = await import('./prints.js');
const { TREADS, treadOf, walk, footAt, strikeBetween, groundUnder, YIELD } = await import('./footfall.js');
const { createGroundMarks, wildTread } = await import('./marks.js');
const { clodsFor } = await import('./clods.js');
const { OATH_BY_ID } = await import('@shared/oaths.js');
const { heightAt, sampleTerrain, normalAt, waterLevelAt } = await import('@shared/terrain.js');
const field = (tier = 'medium') => { const f = new PrintField(PRINT_TIERS[tier]); f.centre(0, 0); return f; }, draw = (f) => { while (f.jobs.length) f.pump(1e6); };

test('a boot sinks, throws up a lip, and is drawn where it stood however far the window moves', () => {
  const f = field('high'); assert.ok(f.texel <= .05 && PRINT_TIERS.medium.span / PRINT_TIERS.medium.size <= .05);
  f.stamp({ x: 3.2, z: -4.1, kind: 'foot', size: .3, depth: .05 }); draw(f);
  assert.ok(f.heightAt(3.2, -4.05) < -.03, `ball ${f.heightAt(3.2, -4.05)}`); let lip = 0; for (let u = -.2; u < .2; u += .01) lip = Math.max(lip, f.heightAt(3.2 + u, -4.05)); assert.ok(lip > .004, `lip ${lip}`);
  assert.equal(f.heightAt(3.7, -4.1), 0);
  const was = f.heightAt(3.2, -4.05); f.centre(5, 3); assert.equal(f.heightAt(3.2, -4.05), was);
  // Walk right away and back round the wrap: nothing of it may turn up in another place.
  for (let x = 5; x < 45; x += 1) f.centre(x, 3); assert.equal(f.heightAt(3.2 + f.span, -4.05), 0);
});
test('prints hold for a minute, then soften; snowfall and rain fill them sooner', () => {
  assert.ok(HOLD >= 60); assert.equal(printFade(60), 1); assert.ok(printFade((HOLD + LIFE) / 2) < .6); assert.equal(printFade(LIFE), 0);
  const f = field(); f.stamp({ x: 0, z: 0, depth: .05 }); draw(f); const deep = f.heightAt(0, .05); for (let t = 0; t < 60; t += .5) f.tick(.5); assert.equal(f.heightAt(0, .05), deep); for (let t = 0; t < 120; t += .5) f.tick(.5);
  assert.ok(Math.abs(f.heightAt(0, .05)) < 1e-9); for (let t = 0; t < 300; t += .25) f.tick(.25); assert.equal(f.used.reduce((n, v) => n + v, 0), 0, 'faded tiles are cleared before the clock comes round');
  assert.equal(wearRate({ kind: 'clear', intensity: 0 }, 2), 1); assert.ok(wearRate({ kind: 'snow', intensity: 1 }) > 2); assert.ok(wearRate({ kind: 'rain', intensity: 1 }) > wearRate(null, 9));
});
test('each tread has its own outline, a skid runs along its way, and a crater is spread over frames', () => {
  for (const kind of ['hoof', 'paw', 'claw']) { const f = field('high'); f.stamp({ x: 0, z: 0, kind, size: .3, depth: .05 }); draw(f); let low = 0; for (let x = -.2; x < .2; x += .01) for (let z = -.2; z < .2; z += .01) low = Math.min(low, f.heightAt(x, z)); assert.ok(low < -.025, kind); }
  const hoof = field('high'); hoof.stamp({ x: 0, z: 0, kind: 'hoof', size: .3, depth: .05 }); draw(hoof); assert.ok(hoof.heightAt(.06, 0) < hoof.heightAt(0, .02), 'a hoof is cloven');
  const f = field(); f.stamp({ x: 0, z: 0, yaw: Math.PI / 2, kind: 'skid', size: 1.2, depth: .05 }); draw(f); assert.ok(f.heightAt(.4, 0) < -.02 && f.heightAt(0, .4) === 0);
  const c = field('high'); c.stamp({ x: 0, z: 0, kind: 'crater', size: 1.5, depth: .1 }); c.pump(30000); assert.ok(c.jobs.length, 'not all in one frame'); draw(c); assert.ok(c.heightAt(0, 0) < -.06);
  for (const bad of [{ x: NaN, z: 0 }, { x: 0, z: 0, kind: 'nonsense' }, { x: 500, z: 0 }]) assert.equal(f.stamp(bad), false);
});
test('only the rows that changed are sent, and losing the context sends everything', () => {
  const m = createPrintMap('medium'); m.field.centre(0, 0); m.sync(); assert.equal(printUniforms.uPrintMap.value, m.map); m.map.onUpdate(); m.field.stamp({ x: 0, z: 0 }); draw(m.field);
  const sent = m.map.updateRanges.reduce((n, r) => n + r.count, 0); assert.ok(sent > 0 && sent < 4 * 4000, `${sent}`); const rowOf = (i) => Math.floor(i / 4 / m.field.size); for (const r of m.map.updateRanges) assert.equal(rowOf(r.start), rowOf(r.start + r.count - 1));
  m.restore(); assert.equal(m.map.updateRanges.length, 0); m.dispose(); assert.notEqual(printUniforms.uPrintMap.value, m.map); assert.equal(printUniforms.uPrintRect.value.w, 0);
});
test('feet alternate at the stride, the right one on the right, four feet in diagonal pairs', () => {
  const steps = [], s = {}; for (let z = 0; z < 10; z += .05) walk(s, TREADS.person, 0, z, 0, 1.4, 1, (x, zz, yaw, side) => steps.push({ x, z: zz, side }));
  assert.ok(Math.abs(steps.length - 10 / (TREADS.person.walk / 2)) <= 1, `${steps.length}`); for (let i = 1; i < steps.length; i++) assert.equal(steps[i].side, -steps[i - 1].side);
  for (const p of steps) assert.ok(p.x * p.side < 0, 'facing +z, the right hand is towards -x');
  let n = 0; const q = {}; walk(q, TREADS.stag, 0, 0, 0, 2, 1, () => n++); walk(q, TREADS.stag, 0, 1, 0, 2, 1, () => n++); assert.equal(n, 2); assert.equal(walk(q, TREADS.stag, 0, 90, 0, 2, 1, () => n++), 0, 'a teleport leaves no trail');
  footAt(0, 0, Math.PI / 2, 1, .1, .5, (x, z) => { assert.ok(Math.abs(x - .5) < 1e-9); assert.ok(z > .09); });
  assert.equal(strikeBetween(.9, .05), -1); assert.equal(strikeBetween(.45, .55), 1); assert.equal(strikeBetween(.1, .2), 0); assert.equal(strikeBetween(null, .6), 0);
  assert.equal(treadOf('wisp'), null); assert.equal(wildTread('red-squirrel'), null); assert.equal(wildTread('friesian')[0].kind, 'hoof'); assert.equal(wildTread('wolf')[0].kind, 'paw');
});
const at = (id, dx, dz) => { const o = OATH_BY_ID[id].center; return [o[0] + dx, o[1] + dz]; };
test('sand and snow take a foot; paving does not, until snow lies on it', () => {
  const snow = (c) => c.setRGB(.8, .84, .9), plain = null; assert.equal(groundUnder(...at('oath-11', -288, 192), null, plain).kind, 'sand'); assert.equal(groundUnder(...at('oath-02', -288, -288), null, snow).kind, 'snow');
  assert.equal(groundUnder(...at('oath-11', 0, 0)).kind, 'none'); assert.equal(groundUnder(...at('oath-11', 0, 0), { snow: .8 }).kind, 'snow'); assert.equal(YIELD.none.depth, 0);
});
test('every soft realm takes a print right outside its city, where players start', async () => {
  const { OATHS } = await import('@shared/oaths.js'), { paintGround } = await import('../realmGround.js');
  for (const o of OATHS) {
    if (['volcanic', 'industrial', 'alpine'].includes(o.biome)) continue; // stone
    let open = 0, soft = 0; for (let i = 0; i < 160; i++) { const a = i * 2.39996, x = o.center[0] + Math.cos(a) * 205, z = o.center[1] + Math.sin(a) * 205, s = sampleTerrain(x, z, {}); if (s.roadW > .4 || s.lava > .05 || s.h - waterLevelAt(x, z) < .1 || normalAt(x, z, 1.5)[1] < .8) continue; open++; if (groundUnder(x, z, null, paintGround).kind !== 'none') soft++; }
    assert.ok(open < 10 || soft / open > .9, `${o.biome}: ${soft} of ${open}`);
  }
});
test('marks follow events and bodies, throw clods only at a run, and clean up after themselves', () => {
  const handlers = {}, scene = new THREE.Scene(), [x, z] = at('oath-11', -288, 192), root = new THREE.Object3D(); let animator = { state: 'loco', speed: 1.4, phase: .4 }; root.position.set(x, heightAt(x, z), z);
  const player = { alive: true, body: { animator }, position: root.position, root, controller: { grounded: true, groundSpeed: 1.4 } };
  const ctx = { scene, quality: { name: 'high' }, bus: { on(name, fn) { handlers[name] = fn; return () => delete handlers[name]; } }, world: { heightAt }, actors: { player, forEach(fn) { fn(player); } }, addUpdate: () => () => {} }, marks = createGroundMarks(ctx);
  marks.update(.016); const near = (dx, dz) => { let low = 0; for (let i = -.3; i < .3; i += .02) for (let j = -.3; j < .3; j += .02) low = Math.min(low, marks.field.heightAt(x + dx + i, z + dz + j)); return low; };
  for (let i = 0; i < 40; i++) { root.position.z += 1.4 / 30; root.position.y = heightAt(x, root.position.z); marks.update(1 / 30); } assert.ok(marks.stats().prints >= 2); assert.equal(marks.stats().clods, 0, 'a stroll throws nothing');
  handlers['ground:stamp']({ x: x + 2, z, yaw: 0, kind: 'crater', size: .8 }); handlers['ground:stamp']({ x, z, kind: 'nonsense' }); handlers['ground:stamp'](null); for (let i = 0; i < 20; i++) marks.update(.016); assert.ok(near(2, 0) < -.02); assert.ok(marks.stats().clods > 0);
  // In the air nothing is pressed.
  const before = marks.stats().prints; player.controller.grounded = false; for (let i = 0; i < 40; i++) { root.position.z += .2; marks.update(1 / 30); } assert.equal(marks.stats().prints, before);
  assert.equal(clodsFor(1.5, 1), 0); assert.ok(clodsFor(7, 1) > clodsFor(4, 1)); assert.ok(clodsFor(99, 1, 9) <= 14); assert.ok(clodsFor(7, 1, 1, 'low') < clodsFor(7, 1)); assert.equal(clodsFor(8, 0), 0);
  marks.dispose(); assert.equal(Object.keys(handlers).length, 0); assert.equal(scene.children.length, 0);
});
test('a hero leaves a print under the ankle whose heel strikes, and a roll leaves skids where it ends', () => {
  const scene = new THREE.Scene(), [x, z] = at('oath-02', -288, -288), root = new THREE.Object3D(), foot = (dx, dz) => { const o = new THREE.Object3D(); o.position.set(dx, .08, dz); root.add(o); return o; }; root.position.set(x, heightAt(x, z), z);
  const animator = { state: 'loco', phase: .4, rig: { legs: { L: { foot: foot(.1, 0) }, R: { foot: foot(-.1, .35) } } } }, player = { alive: true, body: { animator }, position: root.position, root, controller: { grounded: true, groundSpeed: 2 } };
  const ctx = { scene, quality: { name: 'high' }, world: { heightAt }, actors: { player, forEach(fn) { fn(player); } }, surface: null }, marks = createGroundMarks(ctx, { sample: () => ({ snow: 1 }) }), pressed = (px, pz) => marks.field.heightAt(px, pz) < -.02;
  marks.update(.016); animator.phase = .52; marks.update(.016); marks.update(.016); assert.equal(marks.stats().prints, 1); assert.ok(pressed(x - .1, z + .46), 'right foot, where the ankle is'); assert.ok(!pressed(x + .1, z + .1));
  animator.phase = .9; marks.update(.016); animator.phase = .04; marks.update(.016); marks.update(.016); assert.equal(marks.stats().prints, 2); assert.ok(pressed(x + .1, z + .11), 'then the left');
  animator.state = 'dodge'; marks.update(.016); root.position.z += 3; animator.state = 'loco'; marks.update(.016); assert.equal(marks.stats().prints, 4); assert.ok(marks.stats().clods > 0); marks.dispose();
});
