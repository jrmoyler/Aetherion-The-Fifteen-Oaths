// The small loop closes inside one sitting, in every kind of country: see loop.mjs for the minutes of each link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playLoop } from './loop.mjs';

for (const [oath, cls] of [['oath-09', 'ninja'], ['oath-04', 'sorcerer'], ['oath-13', 'ninja']]) test(`${oath} ${cls}: from bare hands to a camp and gear of one's own within a sitting`, () => {
  const r = playLoop({ oath, cls }), links = r.links.map((l) => l.link);
  assert.ok(links.includes('first gear of your own making'), `${r.stuck ?? ''} ${JSON.stringify(links)}`);
  assert.ok(r.links.find((l) => l.link === 'pitch the camp').at < 4, 'the place changes early');
  assert.ok(r.minutes <= 20, `${r.minutes} minutes`);
  assert.deepEqual(r.unused, [], 'all that was gathered had a use that can be named');
});
