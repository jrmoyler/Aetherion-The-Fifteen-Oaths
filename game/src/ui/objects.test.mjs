import test from 'node:test';
import assert from 'node:assert/strict';
import { STUFF, createSceneLight, hourLight, lightOn, noise } from './objects.js';

const lum = (c) => { const f = c.slice(0, 3).map((n) => { n /= 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const WARM = [241, 234, 216], STONE = [184, 178, 167], MUTED = [157, 150, 134], INK = [42, 26, 12], BLUE = [23, 54, 95], RED = [154, 28, 16];
const every = (stuff, fn) => { for (let y = 0; y < 160; y += 3) for (let x = 0; x < 160; x += 3) fn(STUFF[stuff](x / 160, y / 160)); };

test('words keep AA contrast on the lightest and darkest grain of each stuff', () => {
  every('oak', (c) => { assert.ok(ratio(WARM, c) >= 4.5); assert.ok(ratio(STONE, c) >= 4.5); });
  every('slate', (c) => { assert.ok(ratio(MUTED, c) >= 4.5); assert.ok(ratio(WARM, c) >= 4.5); assert.ok(ratio(STONE, c) >= 4.5); });
  every('paper', (c) => { for (const ink of [INK, BLUE, RED]) assert.ok(ratio(ink, c) >= 4.5, `${ink} on ${c}`); });
});
test('a tile has no seam', () => {
  for (const [fx, fy] of [[2, 26], [9, 80]]) for (let t = 0; t < 1; t += .07) { assert.ok(Math.abs(noise(0, t, fx, fy, 1) - noise(1, t, fx, fy, 1)) < 1e-9); assert.ok(Math.abs(noise(t, 0, fx, fy, 1) - noise(t, 1, fx, fy, 1)) < 1e-9); }
});
test('the edges take the colour and the side of the sun', () => {
  const sky = [.5, .6, .9], dusk = lightOn({ color: [1, .5, .3], strength: 2, sky, toward: 1.2 }), night = lightOn({ color: [1, .5, .3], strength: 2, sky, dark: 1, toward: -1.2 });
  const [r, , b] = dusk.rgb.split(' ').map(Number), [nr, , nb] = night.rgb.split(' ').map(Number);
  assert.ok(r > b && nb > nr, 'warm at dusk, blue at night'); assert.ok(dusk.x > 0 && night.x < 0); assert.ok(night.level < dusk.level && night.level > 0);
});
test('a small drift of the sun changes nothing', () => {
  const at = (toward) => JSON.stringify(lightOn({ color: [1, .9, .8], strength: 2, sky: [.5, .6, .9], toward }));
  assert.equal(at(.4), at(.43));
});
test('every hour has a light', () => { for (let t = 0; t < 24; t += .5) { const l = hourLight(t); assert.ok(l.color.every((n) => n >= 0 && n <= 1) && l.dark >= 0 && l.dark <= .91, String(t)); } assert.ok(hourLight(13).dark < .1 && hourLight(1).dark > .8); });
test('the HUD is told a few times a second, and only what is new', () => {
  const put = [], root = { style: { setProperty: (k, v) => put.push(k + v) } }, v = (x, y, z) => ({ x, y, z });
  const sun = { color: { toArray: () => [1, .9, .7] }, intensity: 2, position: v(10, 20, 0), target: { position: v(0, 0, 0) } }, hemi = { color: { toArray: () => [.5, .6, .9] } };
  const ctx = { render: { sun, hemi, dark: 0 }, camera: { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, step = createSceneLight(ctx, root);
  step(.016); assert.equal(put.length, 2); assert.match(put[0], /^--scene-lightrgb\(255 /); assert.equal(put[1], '--scene-x-1px', 'sun on the right lights right edges');
  for (let i = 0; i < 60; i++) step(.016); assert.equal(put.length, 2);
  sun.position.x = -10; for (let i = 0; i < 20; i++) step(.016); assert.equal(put.at(-1), '--scene-x1px');
});
