// Fifteen Oaths, fifteen ways to throw and to strike: no two may share a shape, a path, a body or a chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { Scene, Vector3, Color } from 'three';
registerHooks({ resolve: (id, ctx, next) => next(id.startsWith('@shared/') ? new URL('../../../shared/' + id.slice(8), import.meta.url).href : id, ctx) });
const { SIGNATURES, basicFor, strikeClips, SHOT } = await import('@shared/signatures.js');
const { OATHS } = await import('@shared/oaths.js');
const { CLIP_IMPACT } = await import('./combat-clips.js').then((m) => ({ CLIP_IMPACT: m.contactTime }));
const { SHOTS, STRIKES, sculptor, eruption } = await import('./signature-shapes.js');
const { flightAt, bodyMotion, maulMotion } = await import('./signature-flight.js');
const { createSignatures, paintOf } = await import('./signature-fx.js');
const { createStrikeWarnings } = await import('../combat/strike-warning.js');

const distinct = (list) => new Set(list).size === list.length;

test('every Oath has its own named shot, strike, flight, body and chain', () => {
  assert.equal(SIGNATURES.length, OATHS.length);
  for (const pick of [(s) => s.shot.name, (s) => s.shot.flight, (s) => s.strike.name, (s) => s.strike.body, (s) => SHOTS[s.element], (s) => STRIKES[s.element], (s) => String(SHOTS[s.element]), (s) => String(STRIKES[s.element])]) assert.ok(distinct(SIGNATURES.map(pick)));
  for (const s of SIGNATURES) for (const c of [...s.strike.clips, ...s.strike.quick]) assert.ok(c === 'cast_release' || CLIP_IMPACT(c) > 0, c);
});

test('the fifteen shots fly fifteen paths, and all of them arrive', () => {
  const tracks = SIGNATURES.map(({ shot }) => {
    const track = []; for (let i = 0; i <= 24; i++) { const f = flightAt(shot.flight, i / 24, 14, i * .02, .37, {}); for (const v of Object.values(f)) assert.ok(typeof v !== 'number' || Number.isFinite(v), shot.flight); track.push([f.side, f.up, f.back, f.spread, f.roll, f.tumble].map((v) => (+v || 0).toFixed(2)).join()); }
    const end = flightAt(shot.flight, 1, 14, .5, .37, {}); assert.ok(Math.hypot(end.side, end.up) < .3 && end.ground < .01, `${shot.flight} lands on its mark`);
    return track.join('|');
  });
  assert.ok(distinct(tracks));
});

test('fifteen bodies move fifteen ways and come back to rest; a creature gathers, then falls on the beat', () => {
  const seen = SIGNATURES.map(({ strike }) => {
    const track = []; let most = 0;
    for (let i = 0; i <= 40; i++) { const m = bodyMotion(strike.body, i / 40 * .8, .3, .8, 1, {}); for (const v of Object.values(m)) { assert.ok(Number.isFinite(v)); most = Math.max(most, Math.abs(v)); } track.push(Object.values(m).map((v) => v.toFixed(2)).join()); }
    assert.ok(most > .08, `${strike.body} can be seen`);
    const end = bodyMotion(strike.body, .7999, .3, .8, 1, {}); assert.ok(Math.abs(end.up) < .05 && Math.abs(end.fwd) < .05 && Math.abs(end.pitch) < .05 && Math.abs(Math.sin(end.yaw / 2)) < .05, `${strike.body} rests`);
    return track.join('|');
  });
  assert.ok(distinct(seen));
  const early = { ...maulMotion('rear', .8, 1.2, 1.7) }, late = { ...maulMotion('rear', 1.2, 1.2, 1.7) };
  assert.ok(early.pitch < -.15 && late.pitch > .15); assert.ok(Math.abs(maulMotion('rear', 1.699, 1.2, 1.7).pitch) < .02);
});

test('shapes are finite, solid and light enough for a phone', () => {
  for (const { element } of SIGNATURES) for (const make of [(p) => SHOTS[element](p), (p) => STRIKES[element](p, 1, true), (p) => eruption(p, element, { kind: 'zone', reach: 4, detail: 1 })]) {
    const s = sculptor(); make(s.pen); const g = s.build();
    const a = g.attributes.position; assert.ok(a.count > 20 && a.count < 9000, `${element}: ${a.count}`); for (const v of a.array) assert.ok(Number.isFinite(v));
  }
});

test('an unseen signature costs nothing, a seen one lives on the pool, and no two Oaths wear one colour', () => {
  for (const name of ['low', 'high']) {
    const root = new Scene(), fx = createSignatures(root, { name }); assert.equal(fx.group.visible, false);
    for (const { element } of SIGNATURES) { fx.strike(element, { x: 0, y: 0, z: 0, yaw: 0, size: 1 }); fx.erupt(element, new Vector3(), 0, { kind: 'zone', reach: 3 }); }
    assert.ok(fx.group.visible && fx.inUse <= 23); const pooled = fx.group.children.length;
    for (let i = 0; i < 200; i++) fx.update(.05); assert.equal(fx.inUse, 0); assert.equal(fx.group.visible, false);
    for (const { element } of SIGNATURES) fx.strike(element, { x: 0, y: 0, z: 0, yaw: 0, size: 1 });
    assert.equal(fx.group.children.length, pooled); fx.dispose();
  }
  assert.ok(distinct(SIGNATURES.map((s) => JSON.stringify(paintOf(s.element)))));
});

test('distance picks the half of the signature; the weapon keeps its rhythm', () => {
  const blade = { id: 'basic/katana', kind: 'basic', shape: 'melee', range: 2.5, damage: 1, cooldown: .8 }, staff = { ...blade, id: 'basic/staff', shape: 'projectile', range: 20, speed: 30 };
  assert.equal(basicFor(blade, 'oath-01', 2), blade); assert.equal(basicFor(staff, 'oath-01', 12), staff);
  const thrown = basicFor(blade, 'oath-01', 9), struck = basicFor(staff, 'oath-01', 1.5);
  assert.equal(thrown.shape, 'projectile'); assert.equal(thrown.range, SHOT.range); assert.equal(thrown.cooldown, blade.cooldown); assert.ok(thrown.damage < blade.damage);
  assert.equal(struck.shape, 'melee'); assert.deepEqual(struck.clips, strikeClips('oath-01', .8));
  assert.equal(basicFor({ ...blade, form: 'deploy' }, 'oath-01', 9).shape, 'melee'); assert.equal(basicFor(blade, 'none', 9), blade);
});

test('a heavy blow tears the ground where it was warned; a broken one does not', async () => {
  const fell = [], handlers = {}, boss = { kind: 'mob', creature: { archetype: 'boar', oath: 'oath-02' }, position: { x: 0, y: 0, z: 0 }, root: { rotation: { y: 0 } } };
  const ctx = { scene: new Scene(), bus: { on: (n, fn) => { handlers[n] = fn; return () => {}; }, emit() {} }, vfx: { erupt: (el, at) => fell.push([el, at]) }, actors: { get: () => boss, player: { id: 'me', alive: true, position: { x: 0, z: 3 } } } };
  const warnings = createStrikeWarnings(ctx, () => 0); await new Promise((r) => setTimeout(r, 30));
  const slam = { type: 'cast', src: 'b', move: 'nova', wind: .9, dir: { x: 0, z: 1 }, aim: { x: 0, y: 0, z: 4 }, radius: 5 };
  handlers['net:ev'](slam); warnings.update(.5); assert.equal(fell.length, 0); warnings.update(.5);
  assert.equal(fell.length, 1); assert.equal(fell[0][0], OATHS.find((o) => o.id === 'oath-02').element); assert.ok(fell[0][1].reach > 3);
  handlers['net:ev'](slam); warnings.clear('b'); warnings.update(1); assert.equal(fell.length, 1);
});
