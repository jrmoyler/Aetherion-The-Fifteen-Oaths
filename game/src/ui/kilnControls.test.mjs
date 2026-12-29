import test from 'node:test';
import assert from 'node:assert/strict';
import { PAD_DEFAULTS } from '../core/input.js';
import { bindingSVG, glyphSVG } from './kilnControls.js';
import { masteryMedal } from './masteryMedal.js';
import { kilnIcon } from './painted-icons.js';

test('both controller families use their own painted cells with text underneath', () => {
  const buttons = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'];
  const ps = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2'];
  for (const [i, button] of buttons.entries()) {
    assert.ok(glyphSVG(button).includes(kilnIcon('button/' + button)));
    assert.ok(glyphSVG(button, 'ps').includes(kilnIcon('button/' + ps[i])));
  }
  const belt = bindingSVG(PAD_DEFAULTS.potion, 'ps');
  assert.equal(belt.replace(/<[^>]*>/g, ''), 'L2+□');
  assert.match(belt, /aria-label="L2".*ae-pg-plus.*aria-label="Square"/);
  assert.match(bindingSVG('LT+UP'), /aria-label="LT".*ae-pg-plus.*↑/);
  assert.doesNotMatch(glyphSVG('BACK', 'ps'), /ae-painted-icon/);
  assert.equal(bindingSVG(null), '');
  assert.doesNotMatch(bindingSVG('<script>'), /<script>/);
});

test('the six mastery medals advance on tier gates, then thirds of remaining ranks', () => {
  const medals = ['apprentice', 'journeyman', 'expert', 'master', 'grandmaster', 'exalted'];
  const start = [0, 5, 12, 20, 28, 36];
  for (let i = 0; i < medals.length; i++) {
    const id = 'medal/' + medals[i];
    assert.equal(masteryMedal(start[i]), id);
    assert.ok(kilnIcon(id));
    if (i) assert.equal(masteryMedal(start[i] - 1), 'medal/' + medals[i - 1]);
  }
});
