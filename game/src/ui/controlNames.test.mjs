import test from 'node:test';
import assert from 'node:assert/strict';
import { createControlNames } from './controlNames.js';
import { BINDINGS, PAD_DEFAULTS } from '../core/input.js';
import { HINTS } from './openworld/hints.js';
import { LOADING_TIPS } from './hud-feedback.js';

const input = (device, style = 'xbox', pad = {}) => ({ device, BINDINGS, pad: { style }, padBindings: { ...PAD_DEFAULTS, ...pad } });
test('a control is named as it is printed on the device in hand', () => {
  assert.equal(createControlNames(input('kbm')).name('interact'), 'F');
  assert.equal(createControlNames(input('gamepad')).name('slot0'), 'X');
  const ps = createControlNames(input('gamepad', 'ps'));
  assert.deepEqual(['slot0', 'dodge', 'ult', 'menu'].map((a) => ps.name(a)), ['Square', 'Circle', 'L2 + R1', 'Options']);
  assert.equal(createControlNames(input('gamepad', 'ps', { interact: 'Y' })).name('interact'), 'Triangle', 'a rebound button is named by where it is now');
  assert.equal(createControlNames(input('gamepad', 'xbox'), () => 'ps').name('slot0'), 'Square', 'the setting wins over the pad');
  assert.equal(createControlNames(input('touch')).name('interact'), null);
});
test('no loading tip or first-time hint shown to a pad player names a key, and none names a control that does not exist', () => {
  for (const [device, style] of [['gamepad', 'ps'], ['gamepad', 'xbox'], ['kbm']]) {
    const c = createControlNames(input(device, style));
    const said = [...LOADING_TIPS[device].map((t) => c.fill(t)), ...HINTS.map((k) => k.text(device, c.name))];
    for (const text of said) {
      assert.doesNotMatch(text, /its control|undefined|null|[{}]/, text);
      if (device === 'gamepad') assert.doesNotMatch(text, /WASD|Shift|\bTab\b|mouse/i, text);
      if (style === 'ps') assert.doesNotMatch(text, /\b(LT|RT|LB|RB)\b/, text);
    }
  }
});
