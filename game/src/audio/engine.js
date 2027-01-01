// WebAudio core: context (created on first user gesture), buses, procedural noise and reverb.
//
// Signal flow
//   music → musicDuck → musicTone(lowpass) ┐
//   sfx ───────────────────────────────────┼→ master → glue comp → limiter → soft clip → trim → out
//   amb ───────────────────────────────────┘
//   reverbSend → convolver → master
// Gain staging: individual voices are written to peak well below 1.0; the glue compressor
// (-18 dB, 3:1) evens out the mix, the limiter (-3 dB, 20:1, 1 ms) catches transients and the
// tanh soft clip (unity slope, saturates at ±0.95) guarantees the output never hard-clips.
import { createDucker } from './adaptive.js';

export function createEngine() {
  const E = {
    ac: null, master: null, music: null, sfx: null, amb: null, reverb: null, reverbSend: null, comp: null, limiter: null,
    musicDuck: null, musicTone: null,
    noise: {}, ready: false, vol: { master: 0.8, music: 0.55, sfx: 0.8, ambience: 0.7 },
  };

  function makeNoise(ac, kind, seconds = 4) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.5;
        else if (kind === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown
      }
    }
    return buf;
  }

  function makeIR(ac, seconds = 2.8, decay = 3.2) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < 80 ? i / 80 : 1); }
    }
    return buf;
  }

  function makeClipCurve(n = 2048) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = 0.95 * Math.tanh(x / 0.95); }
    return c;
  }

  /** Build the bus graph on an existing context (also used for OfflineAudioContext level tests). */
  E.build = (ac, destination = ac.destination) => {
    E.ac = ac;
    const comp = ac.createDynamicsCompressor(); // glue
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.22;
    const lim = ac.createDynamicsCompressor(); // brickwall-ish limiter
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    const makeup = ac.createGain(); makeup.gain.value = 1.35; // ≈ +2.6 dB after the glue
    const clip = ac.createWaveShaper(); clip.curve = makeClipCurve(); clip.oversample = '2x';
    const trim = ac.createGain(); trim.gain.value = 0.98;
    E.comp = comp; E.limiter = lim;
    E.master = ac.createGain();
    E.master.connect(comp); comp.connect(makeup); makeup.connect(lim); lim.connect(clip); clip.connect(trim); trim.connect(destination);
    E.music = ac.createGain(); E.sfx = ac.createGain(); E.amb = ac.createGain();
    E.musicDuck = ac.createGain(); E.musicTone = ac.createBiquadFilter(); E.musicTone.type = 'lowpass'; E.musicTone.frequency.value = 20000; E.musicTone.Q.value = 0.5;
    // Keep the warning dry and immediate. A separate envelope leaves the
    // stinger envelope intact even when a phase change coincides with a slam.
    E.bed = ac.createGain(); E.bed.connect(E.master);
    E.crowd = ac.createGain(); E.crowd.connect(E.sfx);
    E.music.connect(E.musicDuck); E.musicDuck.connect(E.musicTone); E.musicTone.connect(E.bed);
    E.sfx.connect(E.master); E.amb.connect(E.bed);
    E.reverb = ac.createConvolver(); E.reverb.buffer = makeIR(ac);
    E.reverbSend = ac.createGain(); E.reverbSend.gain.value = 0.9;
    E.sfxSend = ac.createGain(); E.sfxSend.connect(E.reverbSend);
    E.musicSend = ac.createGain(); E.musicSend.connect(E.reverbSend);
    E.ambSend = ac.createGain(); E.ambSend.connect(E.reverbSend);
    E.reverbSend.connect(E.reverb); E.reverb.connect(E.master);
    E.noise.white = makeNoise(ac, 'white'); E.noise.pink = makeNoise(ac, 'pink'); E.noise.brown = makeNoise(ac, 'brown');
    E.applyVolumes(true);
    E.ready = true;
    return E;
  };

  E.unlock = () => {
    try {
      if (!E.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        E.build(new AC({ latencyHint: 'interactive' }));
      }
      if (E.ac.state === 'suspended') E.ac.resume();
      return true;
    } catch (err) { console.warn('[audio] unlock failed', err); return false; }
  };

  E.setVolumes = (v) => { Object.assign(E.vol, v); E.applyVolumes(); };
  const sq = (x) => Math.max(0, Math.min(1, Number(x) || 0)) ** 1.6; // perceptual curve
  E.level = (k) => sq(E.vol[k]);
  /** True when the user can hear this bus at all (used to skip scheduling while muted). */
  E.audible = (k) => E.vol.master > 0.001 && (k == null || E.vol[k] > 0.001);
  E.applyVolumes = (instant = false) => {
    if (!E.ac) return;
    const t = E.ac.currentTime;
    const set = (p, v) => (instant ? (p.value = v) : p.setTargetAtTime(v, t, 0.05));
    set(E.master.gain, sq(E.vol.master));
    set(E.music.gain, sq(E.vol.music) * 0.8);
    set(E.musicSend.gain, sq(E.vol.music) * 0.8);
    set(E.sfx.gain, sq(E.vol.sfx));
    set(E.sfxSend.gain, sq(E.vol.sfx));
    set(E.amb.gain, sq(E.vol.ambience) * 0.7);
    set(E.ambSend.gain, sq(E.vol.ambience) * 0.7);
  };

  // Repeated threats extend the hold. Never change the saved slider gains.
  let holdUntil = 0;
  E.focusWarning = duration => {
    const t = E.now();
    holdUntil = Math.max(holdUntil, t + duration);
    for (const [node, level] of [[E.bed, .58], [E.crowd, .38]]) {
      const g = node.gain;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
      else { const start = g.value; g.cancelScheduledValues(t); g.setValueAtTime(start, t); }
      g.linearRampToValueAtTime(level, t + .035);
      g.setValueAtTime(level, holdUntil);
      g.linearRampToValueAtTime(1, holdUntil + .36);
    }
  };

  const ducker = createDucker();
  const follow = (t, before) => {
    const g = E.musicDuck.gain, { to, down, up, end } = ducker.path();
    g.cancelScheduledValues(t); g.setValueAtTime(before, t);
    if (t < down) g.linearRampToValueAtTime(to, down);
    g.setValueAtTime(to, up); g.linearRampToValueAtTime(1, end);
  };
  /** Duck the music by `depth` (0..1) for stingers / big moments. */
  E.duck = (depth = 0.5, hold = 0.6, release = 0.8) => {
    if (!E.musicDuck) return;
    const t = E.now(), before = ducker.at(t);
    if (ducker.push(t, Math.max(0.05, 1 - depth), hold, release)) follow(t, before);
  };
  /** A heavy blow: about -6 dB for a moment. While a warning already holds the bed down, only what is missing to -6 dB. */
  E.hitDuck = (level = .5) => {
    if (!E.musicDuck || !E.audible('sfx')) return;
    const t = E.now(), before = ducker.at(t);
    if (ducker.hit(t, t < holdUntil ? Math.min(1, level / .58) : level)) follow(t, before);
  };
  /** Briefly muffle the music (player took a heavy hit). */
  E.muffle = (freq = 900, dur = 0.35) => {
    if (!E.musicTone) return;
    const f = E.musicTone.frequency, t = E.now();
    f.cancelScheduledValues(t); f.setValueAtTime(Math.min(f.value, 20000), t);
    f.exponentialRampToValueAtTime(Math.max(200, freq), t + 0.03);
    f.setTargetAtTime(20000, t + 0.03 + dur * 0.3, dur * 0.6);
  };

  /** Looping noise source. */
  E.noiseSrc = (kind = 'pink') => {
    const s = E.ac.createBufferSource(); s.buffer = E.noise[kind] || E.noise.pink; s.loop = true;
    s.loopStart = Math.random(); s.loopEnd = s.buffer.duration;
    return s;
  };
  E.dispose = () => { E.ready = false; E.ac?.close?.().catch?.(() => {}); E.ac = null; };
  E.now = () => (E.ac ? E.ac.currentTime : 0);
  E.mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  return E;
}
