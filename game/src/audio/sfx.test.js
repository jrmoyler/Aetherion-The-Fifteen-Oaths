import test from 'node:test';
import assert from 'node:assert/strict';
import { createSfx } from './sfx.js';

function fixture() {
  const sources = [], nodes = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => {
    const n = { gain: param(), pan: param(), frequency: param(), detune: param(), Q: param(), connections: [], connect(to) { this.connections.push(to); }, disconnect() { this.disconnected = true; }, start() {}, stop() { this.stopped = true; } };
    nodes.push(n); return n;
  };
  const source = () => { const n = node(); sources.push(n); return n; };
  const E = { ready: true, ac: { createGain: node, createStereoPanner: node, createOscillator: source, createBufferSource: source, createBiquadFilter: node }, sfx: node(), sfxSend: node(), reverbSend: node(), noise: {}, now: () => 1, mtof: n => 440 * 2 ** ((n-69)/12) };
  return { E, sources, nodes };
}

test('audio voices have a hard budget and dispose every scheduled source', () => {
  const { E, sources } = fixture(), sfx = createSfx(E);
  for (let i = 0; i < 100; i++) sfx.cast('storm');
  assert.equal(sfx.activeVoices, 32);
  assert.ok(sources.some(s => s.disconnected), 'oldest voices are evicted');
  sfx.dispose();
  assert.equal(sfx.activeVoices, 0);
  assert.ok(sources.every(s => s.disconnected && s.stopped));
});

test('ended sounds disconnect their entire graph and wet sound uses SFX volume bus', () => {
  const { E, sources, nodes } = fixture(), sfx = createSfx(E);
  sfx.cast('frost');
  assert.ok(nodes.some(n => n.connections.includes(E.sfxSend)));
  for (const source of sources) source.onended();
  assert.equal(sfx.activeVoices, 0);
  assert.ok(sources.every(s => s.disconnected));
});

test('category caps: remote casts and impacts never flood the budget; stingers all build', () => {
  const { E } = fixture(), sfx = createSfx(E);
  const L = { x: 0, z: 0, heading: 0 };
  for (let i = 0; i < 40; i++) sfx.cast('fire', { x: 3, z: 3 }, L);
  assert.equal(sfx.activeVoices, 5, 'remote casts capped');
  for (let i = 0; i < 40; i++) sfx.impact('storm', { x: 1, z: 1 }, L, i % 3 === 0);
  assert.equal(sfx.activeVoices, 5 + 8, 'impacts capped');
  assert.equal(sfx.impact('fire', { x: 500, z: 0 }, L), undefined, 'out of range is silent');
  for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary']) sfx.loot(r);
  for (const s of ['riftOpen', 'riftStart', 'riftWave', 'riftClear', 'riftFail', 'mastery', 'phase']) sfx.stinger(s);
  for (const u of ['levelup', 'questDone', 'death', 'hover', 'click', 'confirm']) sfx.ui(u);
  sfx.hurt(0.3, true); sfx.kill('blood', { x: 2, z: 2 }, L, { mine: true, big: true }); sfx.heartbeat(1); sfx.combo(10); sfx.warn({ x: 1, z: 1 }, L, 1);
  assert.ok(sfx.activeVoices <= 32);
  sfx.dispose();
  assert.equal(sfx.activeVoices, 0);
});

/** Every frequency an oscillator or a filter is started at, in order. */
function pitches(run) {
  const { E } = fixture(), heard = [], make = E.ac.createOscillator;
  E.ac.createOscillator = () => { const n = make(); n.frequency.setValueAtTime = (v) => heard.push(v); return n; };
  run(createSfx(E), E); return heard;
}

test('one draw of up to 5 % moves every layer of a blow together', () => {
  const rnd = Math.random, seen = [];
  try {
    for (const value of [0, .5, .999]) {
      Math.random = () => value;
      const got = pitches((s) => s.impact('none', null, null, false, { mine: true, tier: 'finisher' })); seen.push(got);
    }
  } finally { Math.random = rnd; }
  const [low, mid, high] = seen;
  assert.ok(mid.length >= 4, 'click, body, smack and low end');
  for (let i = 0; i < mid.length; i++) { assert.ok(Math.abs(low[i] / mid[i] - .95 * .992) < 1e-6); assert.ok(high[i] / mid[i] > 1.05 && high[i] / mid[i] < 1.06); }
});

test('a kill in the instant of its blow keeps the blow\'s pitch, the next blow draws its own', () => {
  const rnd = Math.random; let calls = 0;
  try {
    Math.random = () => (calls++ % 2 ? .1 : .9);
    const { E } = fixture(); let now = 1; E.now = () => now; const freq = []; const make = E.ac.createOscillator;
    E.ac.createOscillator = () => { const n = make(); n.frequency.setValueAtTime = (v) => freq.push(v); return n; };
    const s = createSfx(E), low = (f0) => freq.findLast((v) => Math.abs(v / f0 - 1) < .07) / f0;
    s.impact('none'); const blow = low(155); s.kill('none'); assert.ok(Math.abs(low(120) / blow - 1) < .02);
    now = 2; s.impact('none'); assert.ok(low(155) > .94 && low(155) < 1.06);
  } finally { Math.random = rnd; }
});

test('every impact family has a click, a body and a low end', () => {
  const layers = (run) => {
    const { E } = fixture(), at = { click: 0, low: 0, body: 0 }, osc = E.ac.createOscillator, fil = E.ac.createBiquadFilter;
    E.ac.createOscillator = () => { const n = osc(); n.frequency.setValueAtTime = (v) => { if (v < 175) at.low++; else if (v < 2000) at.body++; }; return n; };
    E.ac.createBiquadFilter = () => { const n = fil(); n.frequency.setValueAtTime = (v) => { if (n.type === 'highpass' && v > 2400) at.click++; else if (v < 3500) at.body++; }; return n; };
    run(createSfx(E)); return at;
  };
  const families = { blow: (s) => s.impact('none'), blocked: (s) => s.impact('none', null, null, false, { block: true }), crit: (s) => s.impact('none', null, null, true), kill: (s) => s.kill('none'), 'boss kill': (s) => s.kill('none', null, null, { mine: true, big: true }),
    'light hurt': (s) => s.hurt(.02), 'heavy hurt': (s) => s.hurt(.5, true), interrupt: (s) => s.interrupt(), land: (s) => s.move('land', .5), 'hard landing': (s) => s.move('landHard'), splash: (s) => s.move('splash', .5), blast: (s) => s.blast('none', null, null, 5) };
  for (const [name, run] of Object.entries(families)) { const at = layers(run); assert.ok(at.click && at.body && at.low, `${name}: ${JSON.stringify(at)}`); }
});

test('the same interface sound twice within 40 ms is heard once', () => {
  const { E } = fixture(), sfx = createSfx(E), clock = performance.now; let t = 1000; performance.now = () => t;
  try {
    sfx.ui('click'); sfx.ui('click'); assert.equal(sfx.activeVoices, 1); t += 39; sfx.ui('click'); assert.equal(sfx.activeVoices, 1);
    sfx.ui('open'); assert.equal(sfx.activeVoices, 2, 'a different sound is not held back'); t += 2; sfx.ui('click'); assert.equal(sfx.activeVoices, 3);
  } finally { performance.now = clock; }
});

test('the giant calls once at a time and a murmur is said alike each time', () => {
  const { E } = fixture(), sfx = createSfx(E);
  sfx.giant({ x: 300, z: 0 }, { x: 0, z: 0, heading: 0 }, .7); sfx.giant(null, null, 1); assert.equal(sfx.activeVoices, 1);
  const a = pitches((s) => s.mumble('Well. That was a road.')), b = pitches((s) => s.mumble('Well. That was a road.'));
  assert.ok(a.length >= 4); assert.deepEqual(a, b);
});
