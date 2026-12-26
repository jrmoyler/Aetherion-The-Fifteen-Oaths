import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from '../../../shared/districts.js';
import { trackDistrict, storyHeading, trackedObjective } from './questNavigation.js';

test('all district pins guide to the survey gate and leave the underlying quest list intact', () => {
  const quests = new Map([['chapter', { chapter: 'Covenant', waypoint: { x: 13, z: 24 } }]]);
  const before = structuredClone(quests);
  for (const site of DISTRICTS) {
    const [x, z] = site.from;
    trackDistrict(quests, site);
    const target = trackedObjective(quests);
    assert.equal(target.district, site.n);
    assert.deepEqual(target.waypoint, { x: site.x, z: site.z, label: site.name });
    assert.equal(storyHeading({ x, z }, quests), Math.atan2(site.x - x, site.z - z));
    assert.equal(storyHeading(site, quests), null);
  }
  assert.deepEqual(quests, before);
  trackDistrict(quests, null);
  assert.equal(trackedObjective(quests), quests.get('chapter'));
});

test('two players can pin different roads and return to the latest saga after a snapshot', () => {
  const a = new Map(), b = new Map();
  trackDistrict(a, DISTRICTS[8]);
  trackDistrict(b, DISTRICTS[9]);
  const tale = { saga: true, follow: true, waypoint: { x: 1, z: 2 } };
  a.set('new', tale);
  assert.equal(trackedObjective(a).district, 9);
  assert.equal(trackedObjective(b).district, 10);
  trackDistrict(a, null);
  assert.equal(trackedObjective(a), tale);
  assert.equal(trackedObjective(b).district, 10);
  trackDistrict(b, null);
  assert.equal(trackedObjective(b), null);
});
