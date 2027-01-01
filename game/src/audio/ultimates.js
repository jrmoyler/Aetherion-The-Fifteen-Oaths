// Procedural voices for the Oath Ultimates. Everything is synthesised (no samples) and joins the SFX bus,
// so it passes the same glue compressor, limiter and soft clip as every other effect (audio/engine.js).
// `ultimateCue` is pure and unit tested; `createUltimateAudio` plays a cue on a live context.

import { spread } from './adaptive.js';

// f: root in Hz, wave: oscillator, ratio: second partial, noise: colour of the texture, q: band sharpness, sweep: +1 rises, -1 falls
const V = (f, wave, ratio, noise, q, sweep) => ({ f, wave, ratio, noise, q, sweep });
export const ULT_VOICE = Object.freeze({
  fire: V(73, 'sawtooth', 1.5, 'brown', 0.8, 1), frost: V(196, 'triangle', 2.76, 'white', 6, -1), storm: V(98, 'square', 2, 'white', 1.2, 1), water: V(110, 'sine', 1.5, 'pink', 1.5, -1),
  earth: V(55, 'triangle', 1.33, 'brown', 0.7, -1), wind: V(147, 'sine', 2, 'pink', 2.5, 1), nature: V(131, 'triangle', 1.25, 'pink', 2, 1), poison: V(104, 'sawtooth', 1.06, 'pink', 4, -1),
  light: V(220, 'sine', 1.5, 'white', 5, 1), holy: V(165, 'sine', 2, 'white', 6, 1), cosmic: V(65, 'sine', 2.4, 'brown', 1, -1), gravity: V(41, 'sine', 1.5, 'brown', 0.6, -1),
  shadow: V(87, 'triangle', 1.19, 'brown', 1.5, -1), void: V(49, 'sine', 1.41, 'brown', 0.9, -1), blood: V(78, 'sawtooth', 1.2, 'brown', 1.2, -1), arcane: V(175, 'triangle', 1.68, 'white', 4, 1),
  illusion: V(233, 'sine', 1.89, 'white', 7, 1), time: V(123, 'triangle', 2, 'pink', 5, -1), tech: V(92, 'square', 3, 'white', 3, 1), crystal: V(262, 'sine', 2.76, 'white', 9, 1),
  sound: V(110, 'sine', 3, 'pink', 8, 1), motion: V(185, 'sawtooth', 2, 'white', 2, 1), force: V(62, 'square', 1.5, 'brown', 0.8, -1),
});
/** Stages that are the payoff of an ultimate; every other stage gets the short accent. */
export const PEAK_STAGES = new Set(['quench', 'erupt', 'verdict', 'collapse', 'breaker', 'tide', 'heave', 'slam', 'crescendo', 'rest', 'bloom', 'due', 'spent', 'sweep', 'impact', 'removed', 'sentence', 'nova', 'fold', 'recall', 'shot', 'stroke', 'open', 'rise', 'raise', 'dark', 'grow', 'borrow', 'sworn', 'enter']);
export const ULT_GAIN_CEILING = 0.9;

/**
 * The layers of one cue. kind: 'ready' | 'windup' | 'peak' | 'stage' | 'end'. Times in seconds, gains linear.
 * The summed gain of a cue never passes ULT_GAIN_CEILING; another player's ultimate is played at 0.45.
 */
export function ultimateCue(def, kind, { self = true } = {}) {
  const v = ULT_VOICE[def?.school] ?? ULT_VOICE[def?.element] ?? ULT_VOICE.arcane, w = Math.max(0.25, Math.min(1.6, def?.windup || 0.5));
  let layers;
  if (kind === 'ready') layers = [{ type: 'tone', wave: 'sine', f0: v.f * 4, f1: v.f * 4, t: 0, d: 0.22, g: 0.16 }, { type: 'tone', wave: 'sine', f0: v.f * 6, f1: v.f * 6, t: 0.12, d: 0.4, g: 0.16 }];
  else if (kind === 'windup') layers = [
    { type: 'tone', wave: v.wave, f0: v.f * (v.sweep > 0 ? 1 : 2), f1: v.f * (v.sweep > 0 ? 2 : 1), t: 0, d: w, g: 0.2, attack: w * 0.8 },
    { type: 'noise', color: v.noise, f0: 300, f1: 2400 * (v.sweep > 0 ? 1.6 : 0.6), q: v.q, t: 0, d: w, g: 0.22, attack: w * 0.9 },
    { type: 'tone', wave: 'sine', f0: v.f * v.ratio * 2, f1: v.f * v.ratio * 2.02, t: w * 0.3, d: w * 0.7, g: 0.1, attack: w * 0.5 }];
  else if (kind === 'peak') layers = [
    { type: 'tone', wave: 'sine', f0: Math.max(70, v.f * 1.6), f1: 36, t: 0, d: 0.5, g: 0.34 },               // the drop
    { type: 'noise', color: 'white', f0: 5200, f1: 3400, q: .7, t: 0, d: 0.035, g: 0.16, attack: .001 },                 // the crack that starts it
    { type: 'noise', color: v.noise, f0: 3200, f1: 240, q: Math.min(2, v.q), t: 0, d: 0.42, g: 0.24 },         // the body
    { type: 'tone', wave: v.wave, f0: v.f * 2, f1: v.f * 2 * (v.sweep > 0 ? 1.01 : 0.97), t: 0.01, d: 0.9, g: 0.14 }, // the school's note
    { type: 'tone', wave: 'sine', f0: v.f * 2 * v.ratio, f1: v.f * 2 * v.ratio, t: 0.03, d: 1.1, g: 0.1 }];    // and its colour
  else if (kind === 'stage') layers = [{ type: 'tone', wave: v.wave, f0: v.f * 3, f1: v.f * 3 * (v.sweep > 0 ? 1.2 : 0.8), t: 0, d: 0.12, g: 0.12 }, { type: 'noise', color: v.noise, f0: 1800, f1: 900, q: v.q, t: 0, d: 0.1, g: 0.1 }];
  else layers = [{ type: 'tone', wave: 'sine', f0: v.f * 2, f1: v.f, t: 0, d: 0.7, g: 0.12 }, { type: 'noise', color: v.noise, f0: 900, f1: 200, q: 1, t: 0, d: 0.6, g: 0.08 }];
  const scale = self ? 1 : 0.45, sum = layers.reduce((s, l) => s + l.g, 0), fit = Math.min(1, ULT_GAIN_CEILING / sum) * scale;
  for (const l of layers) l.g = +(l.g * fit).toFixed(4);
  return { kind, layers, gain: +(sum * fit).toFixed(4), length: Math.max(...layers.map((l) => l.t + l.d)), reverb: kind === 'peak' ? 0.35 : kind === 'windup' ? 0.15 : 0.1 };
}

export function createUltimateAudio(audio, { maxVoices = 10 } = {}) {
  let live = 0, lastStage = 0; const buffers = {};
  const noise = (ac, color) => { if (buffers[color]) return buffers[color]; const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (color === 'white') d[i] = w * 0.5; else if (color === 'pink') { last = 0.92 * last + 0.08 * w; d[i] = last * 2.2; } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } } return (buffers[color] = b); };
  function play(def, kind, opts) {
    const ac = audio?.context, bus = audio?.sfxBus; if (!ac || !bus || ac.state !== 'running') return false;
    if (kind === 'stage') { if (ac.currentTime - lastStage < 0.08) return false; lastStage = ac.currentTime; }
    const cue = ultimateCue(def, kind, opts); if (live + cue.layers.length > maxVoices && kind !== 'peak') return false;
    const now = ac.currentTime + 0.005, pitch = kind === 'peak' || kind === 'stage' ? spread(.05) : 1, out = ac.createGain(); out.gain.value = 1; out.connect(bus);
    if (audio.reverbSend) { const send = ac.createGain(); send.gain.value = cue.reverb; out.connect(send); send.connect(audio.reverbSend); }
    for (const l of cue.layers) {
      const g = ac.createGain(), t0 = now + l.t, a = Math.min(l.d * 0.9, l.attack ?? 0.008); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, l.g), t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + l.d);
      let src;
      if (l.type === 'tone') { src = ac.createOscillator(); src.type = l.wave; src.frequency.setValueAtTime(l.f0 * pitch, t0); src.frequency.exponentialRampToValueAtTime(Math.max(20, l.f1 * pitch), t0 + l.d); src.connect(g); }
      else { src = ac.createBufferSource(); src.buffer = noise(ac, l.color); src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = l.q; f.frequency.setValueAtTime(l.f0 * pitch, t0); f.frequency.exponentialRampToValueAtTime(Math.max(40, l.f1 * pitch), t0 + l.d); src.connect(f); f.connect(g); }
      g.connect(out); live++; src.onended = () => { live--; g.disconnect(); }; src.start(t0); src.stop(t0 + l.d + 0.03);
    }
    setTimeout(() => out.disconnect(), (cue.length + 0.3) * 1000);
    return true;
  }
  return { play, get voices() { return live; } };
}
