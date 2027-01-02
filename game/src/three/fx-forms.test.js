import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three';
import { Bus } from '../core/bus.js';
import { createFxLayer } from './fx-layer.js';
import { FORM, FORM_CAP, FORM_RECIPES, createFormField , paleOf } from './fx-forms.js';
import { FX_HDR_CEILING, FX_KEYS, FX_TIERS, RIBBON_STYLE } from './fx-palette.js';

const FIFTEEN = ['fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech'];
function stage(name = 'high', extra = {}) {
  const bus = new Bus(), scene = new Scene(), camera = new PerspectiveCamera(); camera.position.set(0, 3, -8);
  const me = { id: 'me', position: new Vector3(), body: { height: 1.8, radius: .4 }, alive: true, facing: 0 }, foe = { id: 'foe', position: new Vector3(0, 0, 3), body: { height: 1.8, radius: .4 }, alive: true };
  const ctx = { scene, camera, bus, quality: { name }, character: { element: 'fire' }, actors: { player: me, get: (id) => ({ me, foe })[id], orbit: { reducedMotion: false } }, ...extra };
  const fx = createFxLayer(ctx), field = fx.systems.forms, kinds = () => new Set(Array.from({ length: field.max }, (_, i) => i).filter((i) => field.data[i * 28 + 7] > 0).map((i) => field.data[i * 28 + 14]));
  return { fx, bus, ctx, me, foe, field, kinds, draws: () => fx.root.children.filter((m) => m.visible).length };
}

test('every school throws shapes, and no two of the fifteen share a leading shape and a ground shape', () => {
  for (const key of FX_KEYS) { assert.ok(FORM_RECIPES[key]?.length >= 2, key); assert.ok(RIBBON_STYLE[key] > 0, key); }
  const signs = FIFTEEN.map((k) => FORM_RECIPES[k].map((r) => r.kind).join());
  assert.equal(new Set(signs).size, 15);
  assert.equal(new Set(FIFTEEN.map((k) => RIBBON_STYLE[k])).size, 15, 'each element cuts its own ribbon');
  assert.equal(new Set(FIFTEEN.map((k) => FORM_RECIPES[k][0].kind)).size, 15, 'and leads with its own shape');
  for (const k of FIFTEEN) assert.ok(FORM_RECIPES[k].some((r) => r.at === 'feet' && r.life >= .3), `${k} leaves a residue`);
});

test('the field is one draw with a fixed buffer, and goes quiet when its forms are over', () => {
  const root = new Group();
  for (const tier of ['low', 'medium', 'high']) {
    const f = createFormField(root, tier), before = f.data;
    for (let i = 0; i < FORM_CAP[tier] * 3; i++) f.spawn(FORM.flame, 0, i, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, .4, 0, [1, 1, 1], [1, 1, 1], 0, 0, 0, 0, .05, 0, 0);
    f.update(.1);
    assert.equal(f.data, before); assert.equal(f.max, FORM_CAP[tier]); assert.equal(f.mesh.geometry.instanceCount, FORM_CAP[tier]);
    assert.ok(f.alive <= FORM_CAP[tier]);
    f.update(.5); assert.equal(f.alive, 0); assert.equal(f.mesh.visible, false); assert.equal(f.mesh.geometry.instanceCount, 0);
    f.dispose();
  }
  assert.equal(root.children.length, 0);
});

test('a form waiting on its delay is kept until it has been seen', () => {
  const f = createFormField(new Group(), 'low');
  f.spawn(FORM.ray, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, .2, .3, [1, 1, 1], [1, 1, 1], 0, 0, 0, 0, .05, 0, 0);
  f.update(.25); assert.equal(f.alive, 1); assert.ok(f.mesh.visible); f.update(.3); assert.equal(f.alive, 0);
});

test('thirty enemies struck at once stay inside a fixed number of draws at every tier', () => {
  for (const name of ['low', 'medium', 'high']) {
    const s = stage(name); let worst = 0;
    for (let i = 0; i < 30; i++) s.fx.impact(FIFTEEN[i % 15], { x: i % 6, y: 0, z: i / 6 | 0 }, 1, { crit: i % 3 === 0 });
    const effects = s.fx.activeCount;
    for (let k = 0; k < 40; k++) { s.fx.update(1 / 60); worst = Math.max(worst, s.draws()); }
    assert.ok(worst <= 30, `${name}: ${worst} draws`);
    assert.ok(effects <= 30, `${name}: ${effects} timed effects`);
    assert.ok(s.fx.stats.forms <= FORM_CAP[name]); assert.ok(s.fx.stats.glow <= FX_TIERS[name].glow);
    for (let k = 0; k < 40; k++) s.fx.impact('fire', new Vector3(), .65); // and a flurry does not grow anything
    assert.ok(s.fx.root.children.length < 110); s.fx.dispose();
  }
});

test('one hit is a handful of draws, a critical adds its star, and colours stay under the ceiling', () => {
  for (const el of FIFTEEN) {
    const s = stage(); s.fx.impact(el, s.foe.position, .65); s.fx.update(1 / 60);
    assert.ok(s.draws() <= 8, `${el}: ${s.draws()}`); assert.ok(!s.kinds().has(FORM.star), 'a normal hit has no star');
    s.fx.stopAll(); s.field.data.fill(0); s.bus.emit('net:ev', { type: 'hit', src: 'me', dst: 'foe', crit: true }); s.fx.impact(el, s.foe.position, 1); s.fx.update(1 / 60);
    assert.ok(s.kinds().has(FORM.star), el);
    for (let i = 0; i < s.field.max; i++) for (const o of [16, 17, 18, 20, 21, 22]) assert.ok(s.field.data[i * 28 + o] <= FX_HDR_CEILING);
    s.fx.dispose();
  }
});

test('a kill pops in the school that landed it, once, and other deaths in the element of the dead', () => {
  const s = stage();
  s.bus.emit('net:ev', { type: 'hit', src: 'me', dst: 'foe', element: 'frost' }); s.fx.impact('frost', s.foe.position, .65); s.fx.update(1 / 60); s.field.data.fill(0);
  s.bus.emit('juice:kill', { id: 'foe', x: 0, y: 0, z: 3, element: 'fire' });
  assert.ok(s.kinds().has(FORM.crystal) && !s.kinds().has(FORM.flame));
  const n = s.fx.activeCount; assert.ok(s.fx.death('fire', s.foe.position)); assert.equal(s.fx.activeCount, n, 'the same death is not drawn twice');
  s.fx.death('fire', { x: 9, y: 0, z: 0 }); assert.ok(s.kinds().has(FORM.flame)); s.fx.dispose();
});

test('a dodge leaves echoes along the roll, a perfect one stops the clock, a heal climbs the body', () => {
  const s = stage(); s.bus.emit('player:dodge', {});
  for (let k = 0; k < 30; k++) { s.me.position.x += .15; s.fx.update(1 / 60); }
  assert.ok(s.kinds().has(FORM.ghost)); assert.ok(s.kinds().has(FORM.gust)); assert.equal(s.fx.activeCount, 0);
  s.fx.stopAll(); s.field.data.fill(0); s.bus.emit('net:ev', { type: 'dodged', src: 'foe', dst: 'me', perfect: true }); assert.ok(s.kinds().has(FORM.dial));
  s.field.data.fill(0); assert.ok(s.fx.heal({ caster: s.me })); assert.ok(s.kinds().has(FORM.plus)); s.fx.dispose();
});

test('reduced motion and the flash setting are honoured while an effect is running', () => {
  const s = stage('high', { flashScale: 0 }); s.ctx.actors.orbit.reducedMotion = true;
  s.fx.impact('fire', s.foe.position, 1, { crit: true }); s.fx.update(1 / 60); s.fx.update(1 / 60);
  assert.equal(s.fx.stats.distortion, 0); assert.ok(s.field.material.uniforms.uMotion.value < .5); assert.equal(s.field.material.uniforms.uFlash.value, 0);
  for (const m of s.fx.root.children) if (m.visible && m.name.startsWith('FxFlash')) assert.equal(m.material.uniforms.uIntensity.value, 0);
  s.fx.dispose();
});

test('dodge echoes lean with the movement in camera space', () => {
  for (const [yaw, expected] of [[0, 1], [Math.PI, -1]]) {
    const s = stage();
    s.ctx.camera.rotation.y = yaw;
    s.fx.dodge(s.me, 'fire');
    s.me.position.x = .4;
    s.fx.update(1/60);
    const i = s.field.data.findIndex((v, k) => k % 28 === 14 && v === FORM.ghost);
    assert.ok(i >= 0);
    assert.equal(Math.sign(s.field.data[i+1]), expected);
    s.fx.dispose();
  }
});

test('snow, ice and dry sand by day are pale ground; grass, rock and the night are not', () => {
  const rock = { r: .27, g: .22, b: .14 }, snow = { r: .74, g: .8, b: .84 };
  assert.equal(paleOf(snow, null), 1); assert.equal(paleOf(rock, { snow: 0, ice: .7 }), 1, 'ice reads as the rock below it');
  assert.ok(paleOf(rock, null) < .3); assert.equal(paleOf({ r: .05, g: .1, b: .02 }, null), 0); assert.equal(paleOf(snow, null, .1, .3), 0, 'a snowfield at night');
});
