import test from 'node:test';
import assert from 'node:assert/strict';
import { STUFF, hourLight, lightOn, noise } from './objects.js';

const lum = (c) => { const f = c.slice(0, 3).map((n) => { n /= 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const WARM = [241, 234, 216], STONE = [184, 178, 167], INK = [42, 26, 12], BLUE = [23, 54, 95], RED = [154, 28, 16];
const every = (stuff, fn) => { for (let y = 0; y < 160; y += 3) for (let x = 0; x < 160; x += 3) fn(STUFF[stuff](x / 160, y / 160)); };

test('words keep AA contrast on the lightest and darkest grain of each stuff', () => {
  every('oak', (c) => { assert.ok(ratio(WARM, c) >= 4.5); assert.ok(ratio(STONE, c) >= 4.5); });
  every('slate', (c) => { assert.ok(ratio(WARM, c) >= 4.5); assert.ok(ratio(STONE, c) >= 4.5); });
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
