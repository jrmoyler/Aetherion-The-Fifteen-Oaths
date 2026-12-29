import test from 'node:test';
import assert from 'node:assert/strict';
import { dangerMarker, questMarker } from './kiln-markers.js';
import { KILN_CELLS } from './kiln-cells.js';
import { sagaObjective } from './openworldView.js';
import { declutter } from '../three/nameplates.js';

test('tracked saga steps retain their specific badge when routed as visits', () => {
  for (const [step, badge] of [
    [{ kind:'bring', progress:2, need:3 }, 'gather'], [{ kind:'bring', progress:3, need:3 }, 'delivery'],
    [{ kind:'scout' }, 'explore'], [{ kind:'hold' }, 'defend'], [{ kind:'hunt' }, 'hunt'],
    [{ id:'hesk-1', step:3, kind:'scout' }, 'escort'], [{ id:'kiln-4b', step:2, kind:'talk' }, 'secret'],
    [{ kind:'talk', arc:'main' }, 'main-story'], [{ kind:'talk', arc:'road' }, 'side-story'],
  ]) {
    const q = { id:'test', waypoint:{x:10,z:20}, ...step };
    const tracked = sagaObjective({ active:[q], tracked:q.id });
    assert.equal(questMarker(tracked), 'quest/' + badge);
    assert.ok(KILN_CELLS.has(questMarker(tracked)));
  }
  assert.equal(questMarker({kind:'bounty'}), 'quest/bounty');
  assert.equal(questMarker({district:1,chapter:'All Roads'}), 'quest/explore');
});

test('cast warnings distinguish a break window, safe inner ring and attack shape', () => {
  for (const [event, badge] of [
    [{move:'caldera-burst', as:'nova', shape:'ring', breakable:.028}, 'interrupt'],
    [{move:'collapse', as:'nova', shape:'ring'}, 'stack-together'],
    [{move:'repulse-after', as:'nova', shape:'zone'}, 'spread-out'],
    [{move:'falling-stars', as:'bolt', shape:'zone'}, 'falling-meteors'],
    [{as:'sweep', shape:'cone'}, 'cleave'], [{as:'charge', shape:'line'}, 'charge'],
    [{as:'slam', shape:'zone'}, 'ground-slam'], [{as:'breath', shape:'cone'}, 'breath-cone'],
  ]) {
    assert.equal(dangerMarker(event), 'danger/' + badge);
    assert.ok(KILN_CELLS.has(dangerMarker(event)));
  }
  assert.equal(dangerMarker({move:'strafing-run', as:'breath', shape:'line'}), null);
  assert.equal(dangerMarker({move:'unknown'}), null);
});

test('the destination plate wins a crowded sightline', () => {
  const target = { x: 115, y: 120, h: 21, w: 84, d: 3, target: true };
  const guide = { ...target, d: 8, target: false, guide: true };
  assert.deepEqual([...declutter([target,guide])], [guide]);
});

test('a quest giver is named once when their ordinary plate falls just below the guide', () => {
  const npc = { x: 100, y: 130, w: 80, h: 16, d: 8, p: { actor: { kind: 'npc', name: 'Ivo Serr' } } };
  const guide = { ...npc, guide: true, y: 105, h: 66, p: { actor: { name: 'Ivo Serr' } } };
  assert.deepEqual([...declutter([npc, guide])], [guide]);
  assert.deepEqual([...declutter([npc])], [npc]);
});
