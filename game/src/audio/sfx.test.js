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
