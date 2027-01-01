// Synthesized SFX: UI sounds, per-element casts / impacts, kills, player-hurt, footsteps and
// musical stingers (level-up, quest, loot by rarity, rift omen / start / wave / clear / fail).
//
// Every sound is a "voice": one gain → panner chain (plus optional reverb send) that owns its
// sources and tears its whole graph down when the last source ends. Voices go through a priority
// voice limiter (adaptive.js) with a 32-voice global budget and per-category caps, so a 20-mob
// brawl never stacks more than a handful of impacts. Each voice gets a small random pitch offset.
//
// A blow is three layers at the same instant: a sharp click, a body, a low thump. One draw of ±5 % moves all of them together
// (`blow`), and each then strays by less than 1 % (`stray`), so no two blows are alike and none falls apart.
//
// Level plan (pre-bus peak): UI ≤ 0.15 · footsteps ≤ 0.12 · impacts ≈ 0.45 (crit ≈ 0.7) ·
// kill ≈ 0.6 · hurt ≈ 0.6 · stingers ≈ 0.4–0.6 (and they duck the music). The master limiter
// in engine.js catches the sum.
import { createVoiceLimiter, jitter, rarityRank, spread } from './adaptive.js';

const R = (a, b) => a + Math.random() * (b - a);
const CAPS = { impact: 8, blast: 3, voice: 1, giant: 1, 'cast-remote': 5, foot: 2, ui: 4, stinger: 4, kill: 3, hurt: 2, warn: 2, misc: 6, move: 3 };
const PRIO = { foot: 0, voice: 1, giant: 3, blast: 2, move: 2, 'cast-remote': 1, impact: 2, ui: 2, misc: 2, cast: 3, kill: 3, warn: 3, hurt: 4, stinger: 5 };

// Loudness trims in dB, set from qa/audio-probe.mjs (loudest 100 ms, A-weighted). Written by ear, the same family used to
// spread over 20 dB: a blood cast vanished where a light cast rang. Targets: casts -33, swings -40, steps -42, UI ticks -46.
const TRIM = {
  cast: { fire: 9, frost: 2, storm: 9, water: 2, earth: 8, wind: 8, nature: 8, poison: 3, light: -4, cosmic: 1, blood: 12, arcane: -2, time: 2, tech: 7, basic_ninja: 10, basic_sorcerer: 6 },
  foot: { stone: 15, sand: 9, snow: 13, water: -3, earth: 17, grass: 12, wood: 14, metal: 7 },
  move: { jump: 12, dodge: 2, land: 11, landHard: 10, glideOpen: 2, glideClose: 6, mount: -6, perfectDodge: -6, stepIn: 15, splash: 4 },
  ui: { hover: 14, click: 14, open: 11, close: 15, error: 4, chat: 18, target: 17, equip: 4, levelup: -3 },
};
const level = (group, name) => 10 ** ((TRIM[group][name] ?? 0) / 20);

export function createSfx(E) {
  const out = () => E.sfx;
  const voices = new Set();
  const limiter = createVoiceLimiter({ max: 32, caps: CAPS });
  const byId = new Map();
  let cur = null; // voice currently being built
  let side = 1, air = null; // which foot; the glide loop
  let trim = 1; // loudness trim of the sound being built
  let pm = 1; // pitch multiplier for the voice being built
  let stray = 0; // how far one layer may leave the voice's pitch
  let blow = { at: -1, pitch: 1 }; // the latest blow's draw: a kill or a hurt in the same instant belongs to it
  const clicked = new Map(); // UI sound -> when it last played
  const strike = (joins = false) => { const t = E.now(); if (!joins || !(t - blow.at < .05)) blow = { at: t, pitch: spread(.05) }; stray = .008; pm = blow.pitch; };
  let key = { root: 48, intervals: [0, 2, 4, 5, 7, 9, 11] };

  function reg(source, nodes) {
    const v = cur; if (!v) return;
    v._sources.add(source);
    source.onended = () => {
      for (const node of [source, ...nodes]) { try { node.disconnect(); } catch { /* ignore */ } }
      v._sources.delete(source);
      if (v._sources.size === 0) v._dispose();
    };
  }

  /** Create a voice. Returns its input gain, or null when the limiter refuses it. */
  function chain(dest, pan = 0, gain = 1, wet = 0, cat = 'misc', prio = PRIO[cat] ?? 2, pitchCents = 35) {
    if (E.audible && !E.audible('sfx')) return null;
    const slot = limiter.acquire(cat, prio);
    if (!slot) return null;
    for (const id of slot.evict) byId.get(id)?._dispose();
    const g = E.ac.createGain(); g.gain.value = gain * trim;
    const nodes = []; g._sources = new Set();
    let disposed = false;
    g._dispose = () => {
      if (disposed) return; disposed = true;
      for (const source of g._sources) { try { source.stop(); source.disconnect(); } catch { /* ignore */ } }
      g._sources.clear();
      for (const node of [g, ...nodes]) { try { node.disconnect(); } catch { /* ignore */ } }
      voices.delete(g); byId.delete(slot.id); limiter.release(slot.id);
    };
    voices.add(g); byId.set(slot.id, g);
    const p = E.ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p); p.connect(dest || out()); nodes.push(p);
    if (wet > 0) { const w = E.ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(E.sfxSend || E.reverbSend); nodes.push(w); }
    cur = g; pm = pitchCents > 0 ? jitter(pitchCents) : 1;
    return g;
  }
  /** Sub-mix gain inside the current voice (e.g. a quieter element tail). */
  function sub(dest, gain) { const g = E.ac.createGain(); g.gain.value = gain; g.connect(dest); return g; }

  function tone(dest, { type = 'sine', f0, f1 = f0, t = E.now(), a = 0.005, d = 0.2, g = 0.2, det = 0, curve = 'exp', fixed = false }) {
    const k = fixed ? 1 : pm * (stray ? spread(stray) : 1);
    const o = E.ac.createOscillator(); o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f0 * k, t);
    if (f1 !== f0) curve === 'exp' ? o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * k), t + a + d) : o.frequency.linearRampToValueAtTime(f1 * k, t + a + d);
    const e = E.ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    reg(o, [e]); o.connect(e); e.connect(dest); o.start(t); o.stop(t + a + d + 0.05);
    return o;
  }
  function noise(dest, { kind = 'white', type = 'bandpass', f0 = 1000, f1 = f0, q = 1, t = E.now(), a = 0.005, d = 0.2, g = 0.2 }) {
    const s = E.ac.createBufferSource(); s.buffer = E.noise[kind];
    const f = E.ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0 * pm, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pm), t + a + d);
    const e = E.ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    reg(s, [f, e]); s.connect(f); f.connect(e); e.connect(dest); s.start(t, Math.random() * 2); s.stop(t + a + d + 0.05);
  }
  function fm(dest, { f, ratio = 2, index = 2, t = E.now(), a = 0.005, d = 0.5, g = 0.15, fixed = false }) {
    const k = fixed ? 1 : pm * (stray ? spread(stray) : 1);
    const c = E.ac.createOscillator(); const m = E.ac.createOscillator(); const mg = E.ac.createGain();
    c.frequency.value = f * k; m.frequency.value = f * k * ratio; mg.gain.setValueAtTime(f * k * index, t); mg.gain.exponentialRampToValueAtTime(f * k * 0.05, t + d);
    m.connect(mg); mg.connect(c.frequency);
    const e = E.ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    reg(c, [e]); reg(m, [mg]); c.connect(e); e.connect(dest); c.start(t); m.start(t); c.stop(t + a + d + 0.05); m.stop(t + a + d + 0.05);
  }
  /** Filtered detuned-saw "brass" note with a swelling filter. */
  function brass(dest, { f, t = E.now(), a = 0.03, d = 0.6, g = 0.06, bright = 5, hold = 0 }) {
    const lp = E.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.5;
    lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.exponentialRampToValueAtTime(f * bright, t + a + 0.06); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + a + hold + d);
    const e = E.ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a);
    if (hold > 0) e.gain.setValueAtTime(g, t + a + hold);
    e.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
    const end = t + a + hold + d + 0.05;
    const o1 = E.ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f; o1.detune.value = -8;
    const o2 = E.ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f; o2.detune.value = 8;
    o1.connect(lp); o2.connect(lp); lp.connect(e); e.connect(dest);
    reg(o1, [lp, e]); reg(o2, []); o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
  }
  const crackle = (dest, n, t, dur, f = 3000, g = 0.08) => { for (let i = 0; i < n; i++) noise(dest, { f0: f * R(0.7, 1.4), q: 4, t: t + Math.random() * dur, a: 0.001, d: 0.015, g: g * R(0.5, 1) }); };
  const boom = (c, t, g = 0.45, f = 90) => { tone(c, { f0: f, f1: f * 0.4, t, a: 0.002, d: 0.6, g, fixed: true }); noise(c, { kind: 'brown', type: 'lowpass', f0: 400, f1: 80, t, a: 0.004, d: 0.9, g: g * 0.6 }); };
  const crash = (c, t, g = 0.08, d = 1.6) => noise(c, { kind: 'white', type: 'highpass', f0: 5000, q: 0.5, t, a: 0.002, d, g });

  // music key helpers: semitone offsets from the current music root (kept in a bright register)
  const kroot = () => { let r = key.root; while (r < 57) r += 12; while (r > 68) r -= 12; return r; };
  const kf = (semi, oct = 0) => E.mtof(kroot() + semi + 12 * oct);
  const kdeg = (deg, oct = 0) => { const m = key.intervals, n = m.length; const o = Math.floor(deg / n); return kf(m[((deg % n) + n) % n] + 12 * o, oct); };

  // ---------------- UI + stingers
  const UI = {
    hover: () => { const c = chain(null, 0, 1, 0, 'ui', 1, 60); if (c) tone(c, { f0: 2600, f1: 2400, d: 0.03, g: 0.022 }); },
    click: () => { const c = chain(null, 0, 1, 0, 'ui'); if (!c) return; tone(c, { type: 'triangle', f0: 1400, f1: 900, d: 0.05, g: 0.08 }); noise(c, { f0: 4000, q: 2, d: 0.02, g: 0.04 }); },
    open: () => { const c = chain(null, 0, 1, 0.2, 'ui'); if (c) noise(c, { kind: 'pink', f0: 300, f1: 2400, q: 1.2, a: 0.02, d: 0.22, g: 0.12 }); },
    close: () => { const c = chain(null, 0, 1, 0.1, 'ui'); if (c) noise(c, { kind: 'pink', f0: 2000, f1: 300, q: 1.2, a: 0.01, d: 0.18, g: 0.1 }); },
    confirm: () => { const c = chain(null, 0, 1, 0.3, 'ui', 2, 0); if (!c) return; const t = E.now(); tone(c, { type: 'triangle', f0: kf(7, 0), t, d: 0.4, g: 0.1 }); tone(c, { type: 'triangle', f0: kf(12, 0), t: t + 0.09, d: 0.6, g: 0.09 }); },
    error: () => { const c = chain(null, 0, 1, 0, 'ui'); if (!c) return; const t = E.now(); tone(c, { type: 'square', f0: 140, t, d: 0.08, g: 0.05 }); tone(c, { type: 'square', f0: 120, t: t + 0.11, d: 0.1, g: 0.05 }); },
    chat: () => { const c = chain(null, 0, 1, 0, 'ui'); if (c) tone(c, { f0: 1800, f1: 2200, d: 0.05, g: 0.03 }); },
    target: () => { const c = chain(null, 0, 1, 0, 'ui'); if (!c) return; const t = E.now(); tone(c, { type: 'triangle', f0: 1200, f1: 1600, t, d: 0.05, g: 0.05 }); tone(c, { f0: 180, f1: 120, t, d: 0.06, g: 0.08 }); },
    quest: () => { const c = chain(null, 0, 1, 0.4, 'stinger', 3, 0); if (!c) return; const t = E.now(); [0, 4, 7].forEach((s, i) => tone(c, { type: 'triangle', f0: kf(s, 1), t: t + i * 0.12, d: 0.5, g: 0.07 })); },
    questDone: () => {
      const c = chain(null, 0, 1, 0.5, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.45, 0.8, 1);
      [0, 4, 7, 12].forEach((s, i) => fm(c, { f: kf(s, 1), ratio: 3.5, index: 1, t: t + i * 0.1, d: 1.3, g: 0.07, fixed: true }));
      [0, 4, 7].forEach((s) => brass(c, { f: kf(s, -1), t: t + 0.32, a: 0.08, hold: 0.25, d: 1, g: 0.035, bright: 4 }));
      tone(c, { f0: kf(0, -2), t: t + 0.32, a: 0.01, d: 0.5, g: 0.2, fixed: true });
    },
    levelup: () => {
      const c = chain(null, 0, 1, 0.55, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.65, 1.6, 1.4);
      // da-da-DAAA fanfare in the current music key (major triad over the region root)
      brass(c, { f: kf(0), t, a: 0.015, d: 0.12, g: 0.07, bright: 6 });
      brass(c, { f: kf(0), t: t + 0.14, a: 0.015, d: 0.12, g: 0.07, bright: 6 });
      brass(c, { f: kf(7), t: t + 0.28, a: 0.02, d: 0.25, g: 0.075, bright: 6 });
      [0, 4, 7, 12].forEach((s) => brass(c, { f: kf(s), t: t + 0.5, a: 0.04, hold: 0.5, d: 1.2, g: 0.05, bright: 7 }));
      brass(c, { f: kf(0, -1), t: t + 0.5, a: 0.04, hold: 0.5, d: 1.2, g: 0.06, bright: 4 });
      boom(c, t + 0.5, 0.45, 80); crash(c, t + 0.5, 0.07, 2);
      [12, 16, 19, 24, 28, 31].forEach((s, i) => fm(c, { f: kf(s), ratio: 2.76, index: 0.6, t: t + 0.6 + i * 0.06, d: 1.1, g: 0.03, fixed: true }));
      noise(c, { kind: 'pink', type: 'highpass', f0: 4000, t: t + 0.45, a: 0.4, d: 1.6, g: 0.04 });
    },
    /** Gear goes on: a buckle, leather, and a small ring in key. */
    equip: () => { const c = chain(null, 0, 1, 0.15, 'ui'); if (!c) return; const t = E.now(); noise(c, { kind: 'pink', f0: 900, f1: 1700, q: 1, t, a: 0.01, d: 0.09, g: 0.2 }); tone(c, { type: 'triangle', f0: 1250, f1: 900, t: t + 0.07, a: 0.001, d: 0.04, g: 0.1 }); fm(c, { f: kf(12, 0), ratio: 2.76, index: 0.7, t: t + 0.09, d: 0.4, g: 0.05, fixed: true }); },
    loot: () => api.loot('common'),
    region: () => { const c = chain(null, 0, 1, 0.9, 'stinger', 3, 0); if (!c) return; const t = E.now(); fm(c, { f: 65, ratio: 1.41, index: 2.5, t, a: 0.01, d: 3.5, g: 0.12, fixed: true }); noise(c, { kind: 'pink', type: 'highpass', f0: 3000, t: t + 0.2, a: 1, d: 2, g: 0.03 }); },
    death: () => {
      const c = chain(null, 0, 1, 0.8, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.8, 2.5, 2);
      boom(c, t, 0.5, 70);
      tone(c, { type: 'sawtooth', f0: 110, f1: 40, t, a: 0.2, d: 3, g: 0.06, fixed: true }); tone(c, { type: 'sine', f0: 220, f1: 80, t, a: 0.1, d: 2.5, g: 0.06, fixed: true });
      [7, 3, 0, -1].forEach((s, i) => brass(c, { f: kf(s, -1), t: t + 0.3 + i * 0.35, a: 0.06, d: 0.7, g: 0.04, bright: 3 }));
    },
    travel: () => { const c = chain(null, 0, 1, 0.8, 'stinger', 3, 0); if (!c) return; const t = E.now(); noise(c, { kind: 'pink', f0: 200, f1: 6000, q: 2, t, a: 0.6, d: 0.9, g: 0.12 }); [84, 88, 91].forEach((n, i) => tone(c, { f0: E.mtof(n), t: t + 0.4 + i * 0.08, d: 1, g: 0.04 })); },
  };

  const STINGERS = {
    /** A rift tears open nearby: low dissonant swell, boom, tolling bell. */
    riftOpen(gain = 1) {
      const c = chain(null, 0, gain, 0.8, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.5 * gain, 1.8, 1.5);
      noise(c, { kind: 'pink', type: 'bandpass', f0: 200, f1: 2400, q: 2, t, a: 1.1, d: 0.25, g: 0.14 }); // reverse-style swell
      boom(c, t + 1.2, 0.5, 60);
      for (const s of [0, 1, 6]) brass(c, { f: kf(s, -2), t: t + 1.15, a: 0.3, hold: 0.5, d: 1.6, g: 0.05, bright: 3 }); // minor 2nd + tritone cluster
      for (let i = 0; i < 2; i++) fm(c, { f: kf(1, 0), ratio: 1.41, index: 3, t: t + 1.25 + i * 0.9, d: 1.8, g: 0.05, fixed: true });
    },
    /** Rift begins: war horn + three taiko hits. */
    riftStart() {
      const c = chain(null, 0, 1, 0.6, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.6, 1.2, 0.8);
      brass(c, { f: kf(0, -2), t, a: 0.25, hold: 0.5, d: 0.8, g: 0.09, bright: 5 });
      brass(c, { f: kf(7, -2), t: t + 0.8, a: 0.1, hold: 0.4, d: 1, g: 0.09, bright: 6 });
      brass(c, { f: kf(0, -1), t: t + 0.8, a: 0.1, hold: 0.4, d: 1, g: 0.06, bright: 6 });
      [0, 0.3, 0.8].forEach((dt, i) => boom(c, t + dt, i === 2 ? 0.5 : 0.35, 85));
      crash(c, t + 0.8, 0.07, 1.8);
    },
    /** New wave: boom + rising stab (higher each wave). */
    riftWave(wave = 1, waves = 3) {
      const c = chain(null, 0, 1, 0.4, 'stinger', 4, 0); if (!c) return; const t = E.now(); E.duck?.(0.35, 0.3, 0.6);
      const up = Math.min(7, Math.round((wave / Math.max(1, waves)) * 7));
      boom(c, t, 0.42, 90);
      [0, 7].forEach((s) => brass(c, { f: kf(s + up, -1), t, a: 0.01, d: 0.45, g: 0.06, bright: 7 }));
      noise(c, { kind: 'white', type: 'highpass', f0: 3000, f1: 8000, t, a: 0.002, d: 0.3, g: 0.06 });
    },
    /** Rift cleared: rising triumphant progression, crash and bell cascade. */
    riftClear() {
      const c = chain(null, 0, 1, 0.6, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.8, 2.6, 2);
      const prog = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]];
      prog.forEach((ch, i) => { const ti = t + i * 0.3; const last = i === prog.length - 1;
        ch.forEach((s) => brass(c, { f: kf(s, -1), t: ti, a: 0.02, hold: last ? 0.8 : 0.05, d: last ? 1.6 : 0.25, g: 0.045, bright: 7 })); });
      brass(c, { f: kf(0, -2), t: t + 0.9, a: 0.03, hold: 0.8, d: 1.6, g: 0.07, bright: 4 });
      boom(c, t, 0.35, 85); boom(c, t + 0.9, 0.5, 75); crash(c, t + 0.9, 0.09, 2.4);
      for (let i = 0; i < 10; i++) fm(c, { f: kdeg(i + 7, 0), ratio: 2.76, index: 0.5, t: t + 1 + i * 0.07, d: 1.2, g: 0.028, fixed: true });
    },
    /** Rift failed: falling minor line into a low wash. */
    riftFail() {
      const c = chain(null, 0, 1, 0.8, 'stinger', 5, 0); if (!c) return; const t = E.now(); E.duck?.(0.8, 2, 2.2);
      [7, 3, 1, 0].forEach((s, i) => brass(c, { f: kf(s, -1), t: t + i * 0.32, a: 0.04, d: i === 3 ? 1.8 : 0.4, hold: i === 3 ? 0.4 : 0, g: 0.055, bright: 3 }));
      brass(c, { f: kf(0, -2), t: t + 0.96, a: 0.2, hold: 0.5, d: 2, g: 0.06, bright: 2 });
      boom(c, t + 0.96, 0.5, 55);
      noise(c, { kind: 'brown', type: 'lowpass', f0: 900, f1: 120, t: t + 0.9, a: 0.1, d: 2.6, g: 0.25 });
    },
    mastery() {
      const c = chain(null, 0, 1, 0.6, 'stinger', 4, 0); if (!c) return; const t = E.now();
      [0, 7, 12, 16, 19].forEach((s, i) => fm(c, { f: kf(s, 1), ratio: 3.01, index: 0.7, t: t + i * 0.05, d: 1.2, g: 0.04, fixed: true }));
    },
    /** Boss phase shift. */
    phase() {
      const c = chain(null, 0, 1, 0.6, 'stinger', 4, 0); if (!c) return; const t = E.now(); E.duck?.(0.4, 0.6, 0.8);
      boom(c, t, 0.5, 65); [0, 1, 6].forEach((s) => brass(c, { f: kf(s, -1), t, a: 0.02, d: 0.9, g: 0.05, bright: 6 }));
    },
  };

  // ---------------- elements: cast (release) & impact tails
  // What a weapon class sounds like when it lands (feel.sfx in shared/weapon-classes.js): fetched with the first blow.
  let WEAPON_VOICE = {}, voicesAsked = false;
  const weaponVoice = (kind) => {
    if (kind && !voicesAsked) { voicesAsked = true; import('./weapon-voice.js').then((mod) => { WEAPON_VOICE = mod.weaponVoices({ tone, noise, fm }); }).catch(() => {}); }
    return WEAPON_VOICE[kind];
  };
  const CAST = {
    fire: (c, t, k) => { noise(c, { kind: 'pink', type: 'bandpass', f0: 300, f1: 1800, q: 0.8, t, a: 0.05, d: 0.45 * k, g: 0.22 }); crackle(c, 10, t, 0.4, 2500, 0.06); tone(c, { type: 'sawtooth', f0: 90, f1: 60, t, d: 0.4, g: 0.05 }); },
    frost: (c, t, k) => { fm(c, { f: R(1800, 2400), ratio: 3.01, index: 1.4, t, d: 0.6 * k, g: 0.06 }); noise(c, { f0: 6000, f1: 3000, q: 3, t, d: 0.3, g: 0.08 }); },
    storm: (c, t, k) => { tone(c, { type: 'sawtooth', f0: 1800, f1: 80, t, a: 0.002, d: 0.18 * k, g: 0.1 }); crackle(c, 16, t, 0.25, 4500, 0.09); noise(c, { kind: 'white', f0: 2000, q: 0.5, t, a: 0.002, d: 0.12, g: 0.1 }); },
    water: (c, t, k) => { noise(c, { kind: 'pink', type: 'lowpass', f0: 400, f1: 2400, q: 4, t, a: 0.08, d: 0.4 * k, g: 0.2 }); for (let i = 0; i < 5; i++) tone(c, { f0: R(500, 900), f1: R(1200, 1800), t: t + i * 0.05, d: 0.06, g: 0.04 }); },
    earth: (c, t, k) => { tone(c, { f0: 80, f1: 40, t, a: 0.005, d: 0.35 * k, g: 0.25 }); noise(c, { kind: 'brown', type: 'lowpass', f0: 600, f1: 120, t, d: 0.5, g: 0.3 }); crackle(c, 6, t + 0.05, 0.2, 1200, 0.06); },
    wind: (c, t, k) => noise(c, { kind: 'pink', type: 'bandpass', f0: 400, f1: 3000, q: 1.6, t, a: 0.12, d: 0.45 * k, g: 0.2 }),
    nature: (c, t, k) => { tone(c, { type: 'triangle', f0: 330, f1: 300, t, d: 0.25, g: 0.08 }); noise(c, { kind: 'pink', f0: 3000, q: 0.8, t, a: 0.05, d: 0.3 * k, g: 0.08 }); },
    poison: (c, t, k) => { for (let i = 0; i < 7; i++) tone(c, { f0: R(200, 400), f1: R(600, 1000), t: t + i * 0.045, d: 0.07, g: 0.05 }); noise(c, { kind: 'pink', type: 'lowpass', f0: 800, t, d: 0.4 * k, g: 0.1 }); },
    light: (c, t, k) => { [76, 83, 88].forEach((n, i) => tone(c, { type: 'triangle', f0: E.mtof(n), t: t + i * 0.02, a: 0.02, d: 0.8 * k, g: 0.05 })); noise(c, { kind: 'white', type: 'highpass', f0: 6000, t, a: 0.05, d: 0.5, g: 0.04 }); },
    cosmic: (c, t, k) => { tone(c, { f0: 220, f1: 55, t, a: 0.05, d: 0.7 * k, g: 0.14 }); fm(c, { f: 880, ratio: 1.5, index: 3, t, d: 0.6, g: 0.03 }); },
    shadow: (c, t, k) => { tone(c, { type: 'sawtooth', f0: 70, f1: 140, t, a: 0.25, d: 0.35 * k, g: 0.08 }); noise(c, { kind: 'brown', type: 'bandpass', f0: 200, f1: 600, q: 2, t, a: 0.25, d: 0.3, g: 0.2 }); },
    blood: (c, t, k) => { tone(c, { f0: 120, f1: 50, t, d: 0.25, g: 0.2 }); noise(c, { kind: 'pink', type: 'lowpass', f0: 1200, f1: 300, q: 6, t, d: 0.35 * k, g: 0.15 }); },
    arcane: (c, t, k) => { for (let i = 0; i < 5; i++) tone(c, { f0: E.mtof(84 + [0, 3, 7, 10, 14][i]), t: t + i * 0.035, d: 0.4 * k, g: 0.035, det: R(-15, 15) }); },
    time: (c, t, k) => { for (let i = 0; i < 4; i++) noise(c, { f0: i % 2 ? 2400 : 3400, q: 14, t: t + i * 0.09, a: 0.001, d: 0.03, g: 0.12 }); fm(c, { f: 660, ratio: 2, index: 1, t: t + 0.36, d: 0.4 * k, g: 0.05 }); },
    tech: (c, t, k) => { tone(c, { type: 'square', f0: 220, f1: 880, t, a: 0.01, d: 0.18, g: 0.05 }); noise(c, { kind: 'white', type: 'bandpass', f0: 1200, q: 3, t: t + 0.12, d: 0.25 * k, g: 0.12 }); tone(c, { f0: 60, f1: 40, t: t + 0.12, d: 0.3, g: 0.2 }); },
    basic_ninja: (c, t) => noise(c, { kind: 'pink', type: 'bandpass', f0: 1200, f1: 4000, q: 1.5, t, a: 0.02, d: 0.14, g: 0.16 }),
    basic_sorcerer: (c, t) => { tone(c, { type: 'triangle', f0: 600, f1: 1400, t, d: 0.15, g: 0.06 }); noise(c, { f0: 2500, q: 2, t, d: 0.15, g: 0.05 }); },
  };
  // whoosh colour per element: [start Hz, end Hz, Q]
  const WHOOSH = {
    fire: [250, 1400, 0.9], frost: [1500, 5000, 2], storm: [800, 6000, 1.2], water: [300, 1200, 1.5], earth: [120, 500, 1],
    wind: [400, 3500, 1.8], nature: [600, 2600, 1], poison: [300, 900, 3], light: [2000, 7000, 1.2], cosmic: [150, 900, 2.5],
    shadow: [1200, 200, 2], blood: [200, 800, 2], arcane: [900, 4500, 3], time: [3000, 900, 4], tech: [500, 3000, 2.5],
    basic_ninja: [900, 4200, 1.4], basic_sorcerer: [600, 2600, 1.6],
  };
  const whoosh = (c, t, el, k = 1) => { const [a, b, q] = WHOOSH[el] || WHOOSH.arcane; noise(c, { kind: 'pink', type: 'bandpass', f0: a, f1: b, q, t, a: 0.05, d: 0.2 * k, g: 0.16 }); };

  const OWN = { light: 2.4, heavy: 2.6, finisher: 2.7 }; // your own blows sit above the music, and grow along a chain
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** pos -> {pan, gain} relative to listener, or null when too far. */
  function spatial(pos, listener, range = 90) {
    if (!pos || !listener) return { pan: 0, gain: 1 };
    const dx = pos.x - listener.x, dz = pos.z - listener.z; const d = Math.hypot(dx, dz);
    if (d > range) return null;
    const rel = Math.atan2(dx, dz) - listener.heading;
    return { pan: clamp(Math.sin(rel) * 0.8, -1, 1), gain: 1 / (1 + d / 14) };
  }
  const safe = (fn) => { try { fn(); } catch { /* ignore */ } finally { cur = null; trim = 1; stray = 0; } };
  const tail = (el, c, gain, t, k) => { const fn = CAST[el]; if (fn) { stray = 0; fn(sub(c, gain), t, k); } }; // the element's own colour, in tune with itself

  const api = {
    dispose() { api.wind(0); for (const voice of [...voices]) voice._dispose(); limiter.clear(); },
    get activeVoices() { return voices.size; },
    /** Current music key so stingers sit in the region's harmony. */
    setKey(k) { if (k?.root != null && Array.isArray(k.intervals)) key = k; },
    /** Two controls answering one tap, or a wheel over a list, must not stutter: the same sound waits 40 ms. */
    ui(name) {
      if (!E.ready) return;
      const now = performance.now(); if (now - (clicked.get(name) ?? -Infinity) < 40) return; clicked.set(name, now);
      safe(() => { trim = level('ui', name); (UI[name] || STINGERS[name])?.(); });
    },
    stinger(name, ...args) { if (!E.ready) return; safe(() => STINGERS[name]?.(...args)); },
    cast(element, pos, listener, scale = 1) {
      if (!E.ready) return; const s = spatial(pos, listener); if (!s) return;
      const remote = !!(pos && listener);
      safe(() => {
        trim = level('cast', element);
        const c = chain(remote ? E.crowd : null, s.pan, s.gain * (remote ? .55 : .9), remote ? .12 : .25, remote ? 'cast-remote' : 'cast'); if (!c) return;
        const t = E.now() + 0.01;
        if (!remote || s.gain > 0.4) whoosh(c, t, element, scale);
        (CAST[element] || CAST.arcane)(c, t, scale);
      });
    },
    /**
     * Layered impact: transient click + body thump + element-coloured tail. Crits are louder,
     * brighter and longer. opts.mine = the local player dealt it (gets priority).
     */
    impact(element, pos, listener, crit = false, opts = {}) {
      if (!E.ready) return; const s = spatial(pos, listener); if (!s) return;
      safe(() => {
        const prio = opts.mine ? 3 : 1;
        const remote = pos && listener && !opts.mine;
        const c = chain(remote ? E.crowd : null, s.pan, s.gain * (crit ? 1 : .75) * (remote ? .48 : opts.mine ? OWN[opts.tier] ?? OWN.light : 1), remote ? .08 : crit ? .3 : .16, 'impact', prio, 0); if (!c) return;
        const t = E.now() + 0.005; strike(!!opts.joins);
        // transient
        noise(c, { kind: 'white', type: 'highpass', f0: crit ? 4500 : 3500, q: 0.7, t, a: 0.0005, d: 0.014, g: crit ? 0.38 : 0.26 });
        tone(c, { type: 'triangle', f0: 2600, f1: 700, t, a: 0.0005, d: 0.022, g: 0.1 });
        // body
        tone(c, { f0: crit ? 200 : 155, f1: 46, t, a: 0.001, d: crit ? 0.24 : 0.15, g: crit ? 0.5 : 0.4 });
        noise(c, { kind: 'pink', type: 'lowpass', f0: crit ? 3200 : 2200, f1: 280, t, a: 0.001, d: crit ? 0.14 : 0.09, g: 0.22 });
        if (opts.mine) { // the smack: what a laptop speaker can carry
          const k = { heavy: 1.35, finisher: 1.8 }[opts.tier] ?? 1; tone(c, { type: 'triangle', f0: 720, f1: 210, t, a: .001, d: .055 + .02 * k, g: .3 * k }); noise(c, { kind: 'white', f0: 1700, f1: 700, q: .7, t, a: .001, d: .06, g: .3 * k }); }
        // weapon voice: what struck (blade ring, blunt thud, pierce, arrow, shot, whip crack, arcane chime)
        weaponVoice(opts.weapon)?.(c, t, crit ? 1.25 : 1);
        // Heavier blows of a chain carry more low end; the finisher cracks and rings on.
        if (opts.tier === 'heavy') tone(c, { f0: 120, f1: 44, t, a: .001, d: .2, g: .3 });
        else if (opts.tier === 'finisher') { tone(c, { f0: 98, f1: 34, t, a: .001, d: .36, g: .5 }); noise(c, { kind: 'pink', type: 'lowpass', f0: 3600, f1: 260, t, a: .001, d: .2, g: .34 }); crackle(c, 5, t + .015, .09, 1900, .16); }
        if (opts.block) { tone(c, { type: 'square', f0: 620, f1: 410, t, a: 0.001, d: 0.09, g: 0.16 }); fm(c, { f: 930, ratio: 1.41, index: 2.2, t, a: 0.001, d: 0.22, g: 0.1 }); }
        if (crit) {
          fm(c, { f: 1800, ratio: 2.41, index: 3, t, a: 0.001, d: 0.3, g: 0.07 });
          noise(c, { kind: 'white', type: 'highpass', f0: 6500, t: t + 0.005, a: 0.001, d: 0.12, g: 0.12 });
          tone(c, { f0: 75, f1: 34, t, a: 0.002, d: 0.32, g: 0.28 });
        }
        tail(element, c, crit ? 0.7 : 0.5, t + 0.012, crit ? 0.7 : 0.4);
      });
    },
    /** A marked blow comes down: crack, burst, boom, then what it threw up. `size` is its radius in metres. */
    blast(element, pos, listener, size = 4) {
      if (!E.ready) return; const s = spatial(pos, listener, 70); if (!s) return;
      const k = clamp(size / 8, .35, 1);
      safe(() => {
        const c = chain(null, s.pan, s.gain * (1.1 + k * .9), .22, 'blast', s.gain > .5 ? 3 : 2, 0); if (!c) return;
        const t = E.now() + .005; strike();
        noise(c, { kind: 'white', type: 'highpass', f0: 3200, t, a: .0005, d: .018, g: .34 });
        noise(c, { kind: 'pink', type: 'lowpass', f0: 2600, f1: 220, t, a: .002, d: .16 + .18 * k, g: .5 }); tone(c, { type: 'triangle', f0: 320, f1: 90, t, a: .001, d: .12, g: .24 });
        tone(c, { f0: 108 - 30 * k, f1: 32, t, a: .002, d: .3 + .35 * k, g: .5 }); noise(c, { kind: 'brown', type: 'lowpass', f0: 320, f1: 70, t, a: .004, d: .5 + .4 * k, g: .3 });
        crackle(c, 7, t + .05, .28, 1500, .1);
        tail(element, c, .4, t + .02, .7);
      });
    },
    /**
     * Something very large is on its way: two slow breaths, felt before they are heard. The lowest partials are for those with a
     * subwoofer; the pair at 62 and 93 Hz and the breath over them carry it on a telephone. strength 0..1 is how near it is.
     */
    giant(pos, listener, strength = .5) {
      if (!E.ready) return; const k = clamp(strength, 0, 1), s = spatial(pos, listener, 1e4);
      safe(() => {
        const c = chain(null, s.pan * .6, .35 + k * .65, .6, 'giant', 3, 60); if (!c) return;
        const t = E.now() + .02, lp = E.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180 + 160 * k; lp.connect(c);
        for (const [at, d, up] of [[0, 2.6, 1], [2.9, 3.4, .84]]) {
          tone(c, { f0: 33 * up, f1: 27 * up, t: t + at, a: d * .45, d: d * .8, g: .34 }); tone(lp, { type: 'triangle', f0: 62 * up, f1: 51 * up, t: t + at, a: d * .4, d: d * .75, g: .3 });
          tone(lp, { type: 'sawtooth', f0: 92.6 * up, f1: 77 * up, t: t + at + .1, a: d * .45, d: d * .6, g: .12, det: 6 }); tone(lp, { type: 'sawtooth', f0: 93.4 * up, f1: 76 * up, t: t + at + .1, a: d * .45, d: d * .6, g: .12, det: -7 });
          noise(c, { kind: 'brown', type: 'lowpass', f0: 90, f1: 240 * up, t: t + at, a: d * .5, d: d * .7, g: .3 });
        }
      });
    },
    /** A murmur under a companion's words: a throat and two formants a syllable, no language. Seeded by the line, so it is always said alike. */
    mumble(text = '') {
      if (!E.ready) return; const line = String(text); let h = 2166136261; for (let i = 0; i < line.length; i++) h = Math.imul(h ^ line.charCodeAt(i), 16777619);
      const rnd = () => ((h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296), n = clamp(Math.round(line.length / 9), 2, 8);
      safe(() => {
        const c = chain(null, .12, .6, .04, 'voice', 1, 0); if (!c) return; let t = E.now() + .02;
        for (let i = 0; i < n; i++) {
          const open = rnd(), d = .07 + rnd() * .07, f = (126 - 26 * i / n) * (1 + (rnd() - .5) * .16) * (line.endsWith('?') && i === n - 1 ? 1.22 : 1);
          for (const [hz, q, g] of [[330 + open * 360, 5, 1], [1000 + (1 - open) * 900, 8, .5]]) { const b = E.ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; b.connect(c); tone(b, { type: 'sawtooth', f0: f, f1: f * .93, t, a: .018, d, g: .2 * g, fixed: true }); }
          t += d + .03 + (rnd() > .78 ? .09 : 0);
        }
      });
    },
    /** The local player got hit. frac = damage / max hp (0..1). */
    hurt(frac = 0.1, crit = false) {
      if (!E.ready) return;
      const f = clamp(frac, 0, 1);
      safe(() => {
        const c = chain(null, 0, (0.75 + f * 0.6) * 2.3, 0.12, 'hurt', 4, 0); if (!c) return;
        const t = E.now() + 0.005; strike();
        tone(c, { f0: 105, f1: 38, t, a: 0.002, d: 0.26, g: 0.45 });
        noise(c, { kind: 'brown', type: 'lowpass', f0: 900, f1: 140, t, a: 0.002, d: 0.22, g: 0.35 });
        noise(c, { kind: 'pink', type: 'bandpass', f0: 1400, f1: 500, q: 2.5, t, a: 0.004, d: 0.16, g: 0.5 }); // "oof" formant
        tone(c, { type: 'triangle', f0: 430, f1: 150, t, a: 0.002, d: 0.11, g: 0.32 + f * 0.2 }); // the part small speakers carry
        noise(c, { kind: 'white', type: 'highpass', f0: crit || f > .2 ? 5000 : 3800, t, a: 0.0005, d: 0.016, g: crit || f > .2 ? .24 : .13 });
      });
      E.muffle?.(1500 - 900 * f, 0.25 + f * 0.6);
    },
    /** Low-health heartbeat (two thumps). */
    weave(arrival) {
      if (!E.ready) return;
      safe(() => {
        const c = chain(null, arrival ? 0 : R(-.5, .5), 1, .55, 'misc', 0, 0);
        if (!c) return;
        const start = E.now() + .01;
        const notes = arrival ? [0, 4, 7] : [Math.random() < .5 ? 4 : 7];
        notes.forEach((degree, i) => tone(c, {
          type: 'sine', f0: kdeg(degree, 1), t: start + .23*i,
          a: .035, d: 1.8, g: arrival ? .038 : .016, fixed: true,
        }));
      });
    },
    heartbeat(level = 1) {
      if (!E.ready) return;
      safe(() => {
        const c = chain(null, 0, 0.5 + 0.4 * level, 0, 'hurt', 3, 0); if (!c) return; const t = E.now() + 0.01;
        tone(c, { f0: 62, f1: 40, t, a: 0.004, d: 0.14, g: 0.5, fixed: true });
        tone(c, { type: 'triangle', f0: 190, f1: 96, t, a: 0.004, d: 0.09, g: 0.3, fixed: true }); tone(c, { type: 'triangle', f0: 170, f1: 88, t: t + 0.24, a: 0.004, d: 0.1, g: 0.22, fixed: true }); // small speakers hear only this part
        tone(c, { f0: 56, f1: 38, t: t + 0.24, a: 0.004, d: 0.18, g: 0.38, fixed: true });
      });
    },
    /** Kill "crunch": bone crackle + low drop + element tail + a bright confirm tick. */
    kill(element, pos, listener, { mine = false, big = false } = {}) {
      if (!E.ready) return; const s = spatial(pos, listener, 110); if (!s) return;
      safe(() => {
        const c = chain(null, s.pan, s.gain * (big ? 1.1 : 0.9) * (mine ? 1.6 : 1), 0.35, 'kill', mine ? 4 : 2, 0); if (!c) return;
        const t = E.now() + 0.01; strike(true);
        noise(c, { kind: 'white', type: 'highpass', f0: 4200, t, a: .0005, d: .014, g: .3 });
        for (let i = 0; i < 9; i++) noise(c, { kind: 'white', type: 'bandpass', f0: R(900, 3200), q: 5, t: t + i * 0.008 + Math.random() * 0.01, a: 0.0005, d: 0.02, g: R(0.12, 0.22) });
        tone(c, { f0: big ? 95 : 120, f1: 30, t, a: 0.002, d: big ? 0.5 : 0.32, g: 0.5 });
        noise(c, { kind: 'pink', type: 'lowpass', f0: 2000, f1: 180, t, a: 0.002, d: 0.3, g: 0.28 });
        tail(element, c, .45, t + .03, .8);
        if (mine) fm(c, { f: kf(12, 1), ratio: 2.76, index: 0.6, t: t + 0.06, d: 0.45, g: 0.045, fixed: true });
        if (big) { boom(c, t, 0.4, 70); crash(c, t, 0.06, 1.4); }
      });
      if (!mine) return;
      if (big) E.hitDuck?.(); else E.duck?.(.2, .08, .35);
    },
    /** Combo milestone: a rising pluck in key (count drives pitch). */
    combo(count = 1) {
      if (!E.ready) return;
      safe(() => {
        const c = chain(null, 0, 1, 0.3, 'misc', 2, 0); if (!c) return; const t = E.now() + 0.005;
        const deg = Math.min(14, Math.floor(count / 2));
        tone(c, { type: 'triangle', f0: kdeg(deg, 0), t, a: 0.002, d: 0.18, g: 0.07, fixed: true });
        tone(c, { type: 'sine', f0: kdeg(deg + 2, 1), t: t + 0.04, a: 0.002, d: 0.22, g: 0.04, fixed: true });
      });
    },
    /** Incoming telegraphed attack near the player: a rising warning whine over `dur` seconds. */
    warn(pos, listener, dur = 1) {
      if (!E.ready) return; const s = spatial(pos, listener, 40); if (!s) return;
      safe(() => {
        const d = clamp(dur, 0.3, 2);
        const c = chain(null, s.pan, Math.min(1, s.gain * 1.6), 0.08, 'warn', 5, 0); if (!c) return; const t = E.now() + 0.01;
        E.focusWarning?.(d);
        // The rising tone used to peak just before impact. Sound the
        // first beat on cast start, in a register a phone can reproduce.
        tone(c, { type: 'triangle', f0: 880, f1: 1320, t, a: .009, d: .18, g: .17, fixed: true });
        tone(c, { f0: 1320, f1: 1100, t: t + .095, a: .008, d: .14, g: .09, fixed: true });
        tone(c, { type: 'sawtooth', f0: 220, f1: 660, t, a: d * 0.85, d: d * 0.15 + 0.05, g: 0.025, curve: 'lin', fixed: true });
        noise(c, { kind: 'pink', type: 'bandpass', f0: 500, f1: 4000, q: 3, t, a: d * 0.9, d: 0.08, g: 0.08 });
      });
    },
    /** Boss roar. */
    roar(pos, listener) {
      if (!E.ready) return; const s = spatial(pos, listener, 140); if (!s) return;
      safe(() => {
        const c = chain(null, s.pan, Math.min(1, s.gain * 2), 0.5, 'stinger', 4, 30); if (!c) return; const t = E.now() + 0.01;
        fm(c, { f: 68, ratio: 1.5, index: 6, t, a: 0.15, d: 1.4, g: 0.22 });
        noise(c, { kind: 'brown', type: 'bandpass', f0: 300, f1: 160, q: 1.5, t, a: 0.12, d: 1.3, g: 0.4 });
        noise(c, { kind: 'pink', type: 'bandpass', f0: 1200, f1: 700, q: 3, t, a: 0.1, d: 1, g: 0.1 });
      });
    },
    heal(pos, listener) {
      if (!E.ready) return; const s = spatial(pos, listener, 40); if (!s) return;
      safe(() => {
        const c = chain(null, s.pan, s.gain, 0.5, 'misc', 1, 0); if (!c) return; const t = E.now() + 0.01;
        [0, 4, 7].forEach((st, i) => tone(c, { type: 'sine', f0: kf(st, 1), t: t + i * 0.05, a: 0.03, d: 0.5, g: 0.035, fixed: true }));
      });
    },
    interrupt() {
      if (!E.ready) return;
      safe(() => {
        const c = chain(null, 0, 3, 0.1, 'misc', 3, 0); if (!c) return; const t = E.now() + 0.005; strike();
        tone(c, { f0: 140, f1: 52, t, a: .001, d: .14, g: .15 }); noise(c, { kind: 'white', type: 'highpass', f0: 5200, t, a: .0005, d: .012, g: .09 });
        tone(c, { type: 'square', f0: 600, f1: 120, t, a: 0.002, d: 0.15, g: 0.05 }); noise(c, { kind: 'white', type: 'highpass', f0: 3000, f1: 800, t, d: 0.12, g: 0.08 });
      });
    },
    /** Loot pickup, escalating by rarity; legendary gets a long shimmer. */
    loot(rarity = 'common') {
      if (!E.ready) return;
      const r = rarityRank(rarity);
      safe(() => {
        const c = chain(null, 0, 1, 0.3 + r * 0.12, 'stinger', 3 + Math.min(2, r), 0); if (!c) return; const t = E.now() + 0.005;
        // coin tick (every rarity)
        tone(c, { type: 'triangle', f0: 1900 * jitter(60), t, a: 0.001, d: 0.06, g: 0.06, fixed: true });
        tone(c, { type: 'triangle', f0: 2550 * jitter(60), t: t + 0.05, a: 0.001, d: 0.09, g: 0.05, fixed: true });
        if (r >= 1) [7, 12, 16].forEach((s, i) => fm(c, { f: kf(s, 1), ratio: 2.76, index: 0.8, t: t + 0.08 + i * 0.06, d: 0.7, g: 0.04, fixed: true }));
        if (r >= 2) [0, 4, 7, 12, 16].forEach((s, i) => tone(c, { type: 'triangle', f0: kf(s, 1), t: t + 0.12 + i * 0.05, a: 0.003, d: 0.6, g: 0.035, fixed: true }));
        if (r >= 3) {
          E.duck?.(0.4 + 0.2 * (r - 3), 0.8 + r * 0.3, 1);
          [0, 4, 7].forEach((s) => brass(c, { f: kf(s, -1), t: t + 0.25, a: 0.12, hold: 0.3, d: 1.2, g: 0.035, bright: 5 }));
          tone(c, { f0: kf(0, -2), t: t + 0.25, a: 0.01, d: 0.6, g: 0.22, fixed: true });
        }
        if (r >= 4) { // legendary shimmer: a dense, slowly beating cloud of high partials + sparkle
          for (let i = 0; i < 10; i++) {
            const st = [0, 4, 7, 11, 12, 14, 16, 19, 23, 24][i];
            tone(c, { type: 'sine', f0: kf(st, 1) * jitter(12), t: t + 0.35 + i * 0.04, a: 0.4, d: 2.4, g: 0.018, fixed: true });
          }
          noise(c, { kind: 'white', type: 'highpass', f0: 7000, t: t + 0.3, a: 0.6, d: 2, g: 0.05 });
          crackle(c, 14, t + 0.4, 1.6, 6000, 0.05);
          boom(c, t + 0.25, 0.35, 70);
        }
      });
    },
    /**
     * One foot: the heel takes the weight, the ball rolls off a moment later. Left and right differ in pan, pitch and
     * timing, and every layer is drawn fresh, so a run never sounds like one sample on repeat.
     */
    footstep(surface, speed = 1) {
      if (!E.ready) return;
      safe(() => {
        side = -side; trim = level('foot', surface);
        const k = clamp(speed, .4, 1.5), c = chain(null, side * R(.05, .16), (.62 + k * .34) * R(.86, 1.08), surface === 'stone' || surface === 'metal' ? .05 : 0, 'foot', 0, 110); if (!c) return;
        const t = E.now() + .005, roll = t + R(.05, .075) / k, f = side > 0 ? 1.06 : .95;
        const grit = (n, f0, g, at = roll) => { for (let i = 0; i < n; i++) noise(c, { f0: f0 * R(.7, 1.45), q: 3, t: at + R(0, .05), a: .001, d: R(.008, .022), g: g * R(.4, 1) }); };
        const heel = (f0, d, g) => tone(c, { f0: f0 * f, f1: f0 * f * .52, t, a: .002, d, g });
        switch (surface) {
          case 'snow': heel(130, .06, .1); noise(c, { kind: 'pink', f0: 1500 * f, f1: 2600, q: .8, t, a: .012, d: .1, g: .26 }); grit(6, 2700, .13); break;
          case 'sand': heel(105, .06, .12); noise(c, { kind: 'pink', type: 'bandpass', f0: 1100 * f, f1: 600, q: .5, t, a: .012, d: .12, g: .24 }); noise(c, { kind: 'pink', f0: 2300, q: .7, t: roll, a: .02, d: .08, g: .12 }); break;
          case 'water': heel(150, .07, .1); noise(c, { kind: 'pink', type: 'bandpass', f0: 700 * f, f1: 2100, q: 1.3, t, a: .01, d: .13, g: .27 }); for (let i = 0; i < 3; i++) tone(c, { f0: R(520, 900), f1: R(1100, 1700), t: roll + i * R(.018, .035), a: .003, d: .035, g: .035 }); break;
          case 'grass': heel(120, .06, .13); noise(c, { kind: 'pink', f0: 1900 * f, f1: 2900, q: .7, t, a: .014, d: .09, g: .17 }); noise(c, { kind: 'pink', f0: 2600, q: .8, t: roll, a: .015, d: .06, g: .1 }); break;
          case 'metal': heel(170, .06, .13); fm(c, { f: 410 * f * R(.94, 1.06), ratio: 2.76, index: 1.1, t, a: .001, d: .16, g: .05 }); noise(c, { f0: 2400, q: 2, t: roll, a: .001, d: .02, g: .13 }); break;
          case 'wood': heel(200, .07, .2); tone(c, { type: 'triangle', f0: 420 * f, f1: 300, t, a: .001, d: .04, g: .08 }); noise(c, { kind: 'pink', f0: 1100, q: 1.2, t: roll, a: .002, d: .03, g: .12 }); break;
          case 'stone': heel(190, .05, .16); noise(c, { kind: 'pink', type: 'bandpass', f0: 1700 * f, q: 1.1, t, a: .001, d: .035, g: .26 }); noise(c, { f0: 2300 * f, q: 1.6, t: roll, a: .001, d: .022, g: .13 }); grit(2, 2600, .06); break;
          default: heel(115, .07, .17); noise(c, { kind: 'pink', type: 'lowpass', f0: 1500 * f, t, a: .003, d: .07, g: .2 }); grit(4, 1900, .1);
        }
      });
    },
    /** What the body does between the blows. `force` 0..1 scales a landing. */
    move(name, force = .5) {
      if (!E.ready) return;
      const wet = name === 'perfectDodge' ? .45 : name.startsWith('glide') || name === 'mount' ? .2 : .06;
      safe(() => {
        trim = level('move', name);
        const c = chain(null, 0, 1, wet, 'move', name === 'perfectDodge' ? 4 : 2, 60); if (!c) return;
        if (name.startsWith('land') || name === 'splash') strike();
        const t = E.now() + .003, cloth = (f0, f1, d, g, at = t, a = .02) => noise(c, { kind: 'pink', f0, f1, q: .9, t: at, a, d, g });
        switch (name) {
          case 'jump': tone(c, { f0: 150, f1: 80, t, a: .002, d: .06, g: .16 }); cloth(500, 1700, .16, .24); break;
          case 'dodge': cloth(420, 2400, .1, .4, t, .025); cloth(1500, 420, .2, .3, t + .11, .03); tone(c, { f0: 120, f1: 62, t: t + .2, a: .004, d: .09, g: .2 }); break;
          case 'stepIn': tone(c, { f0: 135, f1: 70, t, a: .002, d: .06, g: .15 }); cloth(700, 1900, .09, .2, t, .012); break;
          case 'land': { const k = .45 + force * .8; noise(c, { kind: 'white', type: 'highpass', f0: 3600, t, a: .0005, d: .012, g: .16 * k }); tone(c, { f0: 128, f1: 46, t, a: .002, d: .1 + force * .12, g: .3 * k }); noise(c, { kind: 'pink', type: 'lowpass', f0: 1300 + force * 900, f1: 260, t, a: .002, d: .1 + force * .08, g: .4 * k }); cloth(1500, 700, .12, .14 * k, t + .03); break; }
          case 'landHard': noise(c, { kind: 'white', type: 'highpass', f0: 3800, t, a: .0005, d: .016, g: .3 }); tone(c, { f0: 105, f1: 34, t, a: .002, d: .34, g: .5 }); noise(c, { kind: 'pink', type: 'lowpass', f0: 2000, f1: 160, t, a: .002, d: .24, g: .5 }); crackle(c, 7, t + .02, .16, 1700, .12); break;
          case 'splash': { const k = .35 + force * .65; // the slap, the gulp under it, and the spray coming down
            noise(c, { kind: 'white', type: 'highpass', f0: 2600, t, a: .001, d: .03, g: .2 * k }); tone(c, { f0: 150 - force * 40, f1: 48, t, a: .003, d: .16 + force * .2, g: .42 * k });
            noise(c, { kind: 'pink', type: 'lowpass', f0: 1350, f1: 420, t, a: .008, d: .25 + force * .32, g: .42 * k }); noise(c, { kind: 'white', f0: 3200, q: .7, t: t + .03, a: .05, d: .3 + force * .25, g: .1 * k });
            for (let i = 0; i < 4; i++) tone(c, { f0: R(420, 800), f1: R(900, 1500), t: t + .14 + i * R(.05, .09), a: .003, d: .04, g: .05 * k }); break; }
          case 'glideOpen': for (let i = 0; i < 3; i++) cloth(700 - i * 90, 1500, .05, .42 - i * .1, t + i * .055, .006); tone(c, { f0: 95, f1: 60, t, a: .004, d: .14, g: .22 }); cloth(400, 1500, .5, .16, t + .12, .15); break;
          case 'glideClose': cloth(1500, 380, .2, .3, t, .01); tone(c, { f0: 140, f1: 90, t: t + .1, a: .002, d: .05, g: .12 }); break;
          case 'mount': [0, 7, 12].forEach((s, i) => tone(c, { type: 'triangle', f0: kf(s, 0), t: t + i * .07, a: .012, d: .32, g: .07, fixed: true })); [.1, .22, .3].forEach((d, i) => { tone(c, { f0: 150 - i * 14, f1: 66, t: t + d, a: .002, d: .07, g: .22 }); noise(c, { kind: 'pink', f0: 1100, q: 1, t: t + d, a: .001, d: .035, g: .2 }); }); break;
          case 'perfectDodge': // time draws in, then a clear bell a fifth over the key: the cue to strike back
            noise(c, { kind: 'pink', f0: 3400, f1: 380, q: 1.5, t, a: .008, d: .2, g: .34 }); tone(c, { f0: 95, f1: 42, t: t + .03, a: .004, d: .4, g: .3, fixed: true });
            [7, 12, 19].forEach((s, i) => fm(c, { f: kf(s, i === 2 ? 0 : 1), ratio: 3.01, index: .8, t: t + .05 + i * .035, a: .002, d: .75, g: .085, fixed: true }));
            break;
        }
      });
      if (name === 'perfectDodge') E.duck?.(.45, .22, .5);
    },
    /** Air over the wing: one loop that follows the flight speed. speed <= 0 lets it fade and frees it. */
    wind(speed) {
      if (!E.ready || (E.audible && !E.audible('sfx'))) speed = 0;
      if (!(speed > 0)) { if (air) { const old = air; air = null; const t = E.now(); old.g.gain.setTargetAtTime(0, t, .12); try { old.src.stop(t + .7); } catch { /* ended */ } } return; }
      if (!air) {
        const src = E.noiseSrc('pink'), bp = E.ac.createBiquadFilter(), g = E.ac.createGain(); bp.type = 'bandpass'; bp.Q.value = .7; g.gain.value = 0;
        src.connect(bp); bp.connect(g); g.connect(out()); src.onended = () => { for (const n of [src, bp, g]) try { n.disconnect(); } catch { /* gone */ } }; src.start(); air = { src, bp, g };
      }
      const t = E.now(), k = clamp(speed / 24, 0, 1); air.bp.frequency.setTargetAtTime(320 + k * 1500, t, .15); air.g.gain.setTargetAtTime(.1 + k * k * .5, t, .18);
    },
  };
  return api;
}
