// Adaptive layered music. Each Oath owns a mode, root, two tempos (explore / combat), a lead
// timbre, an arp timbre and a percussion kit. A 16th-note scheduler drives eight layers whose
// gains are crossfaded by the music director (adaptive.js):
//   drone · pad · melody · bells            — exploration identity (slow, modal, spacious)
//   arp · bass · perc                        — combat drive (ostinato, kit percussion)
//   rift                                     — rift intensity (brass stabs, toms, risers, crash)
// Layers whose level is ~0 are not scheduled at all, and nothing is scheduled while music is muted.
import { LAYERS, LAYER_MIX } from './adaptive.js';

export const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], locrian: [0, 1, 3, 5, 6, 8, 10],
  hirajoshi: [0, 2, 3, 7, 8], insen: [0, 1, 5, 7, 10], pentaMajor: [0, 2, 4, 7, 9], whole: [0, 2, 4, 6, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11], doubleHarmonic: [0, 1, 4, 5, 7, 8, 11],
};

// lead: melody voice · arp: ostinato timbre · kit: percussion flavour · prog: chord degrees per bar
export const PROFILES = {
  title: { mode: 'lydian', root: 48, tempo: 56, ctempo: 56, lead: 'bowed', arp: 'glass', kit: 'hand', density: 0.35, bells: 0.5, prog: [0, 4, 5, 3] },
  'oath-01': { mode: 'phrygian', root: 38, tempo: 64, ctempo: 132, lead: 'brass', arp: 'saw', kit: 'taiko', density: 0.4, bells: 0.1, prog: [0, 1, 0, 6] }, // fire
  'oath-02': { mode: 'aeolian', root: 40, tempo: 54, ctempo: 120, lead: 'glass', arp: 'glass', kit: 'ice', density: 0.35, bells: 0.6, prog: [0, 5, 2, 6] }, // frost
  'oath-03': { mode: 'lydian', root: 41, tempo: 72, ctempo: 150, lead: 'pluck', arp: 'square', kit: 'electro', density: 0.5, bells: 0.3, prog: [0, 1, 4, 1] }, // storm
  'oath-04': { mode: 'dorian', root: 45, tempo: 60, ctempo: 116, lead: 'flute', arp: 'mallet', kit: 'hand', density: 0.4, bells: 0.3, prog: [0, 3, 6, 4] }, // water
  'oath-05': { mode: 'harmonicMinor', root: 36, tempo: 62, ctempo: 112, lead: 'mallet', arp: 'mallet', kit: 'taiko', density: 0.45, bells: 0.4, prog: [0, 5, 3, 4] }, // earth
  'oath-06': { mode: 'pentaMajor', root: 43, tempo: 68, ctempo: 128, lead: 'flute', arp: 'pluck', kit: 'hand', density: 0.45, bells: 0.2, prog: [0, 3, 1, 4] }, // wind
  'oath-07': { mode: 'mixolydian', root: 38, tempo: 66, ctempo: 124, lead: 'pluck', arp: 'pluck', kit: 'hand', density: 0.45, bells: 0.25, prog: [0, 6, 3, 0] }, // nature
  'oath-08': { mode: 'locrian', root: 35, tempo: 56, ctempo: 116, lead: 'reed', arp: 'square', kit: 'metal', density: 0.3, bells: 0.15, prog: [0, 1, 4, 1] }, // poison
  'oath-09': { mode: 'ionian', root: 48, tempo: 60, ctempo: 120, lead: 'bowed', arp: 'pluck', kit: 'taiko', density: 0.35, bells: 0.5, prog: [0, 4, 5, 3] }, // light
  'oath-10': { mode: 'whole', root: 39, tempo: 52, ctempo: 108, lead: 'glass', arp: 'sine', kit: 'electro', density: 0.3, bells: 0.7, prog: [0, 2, 4, 1] }, // cosmic
  'oath-11': { mode: 'insen', root: 37, tempo: 50, ctempo: 112, lead: 'bowed', arp: 'saw', kit: 'metal', density: 0.25, bells: 0.2, prog: [0, 1, 0, 3] }, // shadow
  'oath-12': { mode: 'doubleHarmonic', root: 38, tempo: 58, ctempo: 126, lead: 'reed', arp: 'saw', kit: 'taiko', density: 0.35, bells: 0.15, prog: [0, 1, 3, 4] }, // blood
  'oath-13': { mode: 'hirajoshi', root: 42, tempo: 62, ctempo: 124, lead: 'mallet', arp: 'glass', kit: 'hand', density: 0.4, bells: 0.5, prog: [0, 3, 1, 4] }, // arcane
  'oath-14': { mode: 'dorian', root: 45, tempo: 76, ctempo: 140, lead: 'pluck', arp: 'square', kit: 'electro', density: 0.55, bells: 0.35, prog: [0, 6, 3, 4] }, // time
  'oath-15': { mode: 'aeolian', root: 40, tempo: 70, ctempo: 136, lead: 'brass', arp: 'saw', kit: 'metal', density: 0.45, bells: 0.1, prog: [0, 5, 6, 4] }, // tech
};

const KITS = {
  taiko: { kick: 'taiko', snare: 'rim', hat: 'shaker', tom: 1 },
  ice: { kick: 'soft', snare: 'clap', hat: 'glass', tom: 0.6 },
  electro: { kick: 'sub', snare: 'snare', hat: 'hat', tom: 0.7 },
  hand: { kick: 'soft', snare: 'clap', hat: 'shaker', tom: 0.9 },
  metal: { kick: 'kick', snare: 'snare', hat: 'metal', tom: 0.8 },
};

// 16-step patterns (1 = hit, fractional = accent level)
const P = {
  kickC: [1, 0, 0, 0, 0, 0, 0.7, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  kickR: [1, 0, 0, 0.7, 0, 0, 0.8, 0, 1, 0, 0.7, 0, 0, 0, 0.8, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
  bassC: [1, 0, 0.6, 0, 0.8, 0, 0.6, 0.5, 1, 0, 0.6, 0, 0.8, 0, 0.6, 0],
  bassR: [1, 0.5, 0.7, 0.5, 0.9, 0.5, 0.7, 0.6, 1, 0.5, 0.7, 0.5, 0.9, 0.6, 0.8, 0.7],
};
const ARP_SHAPE = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 1, 3, 2];
const R = (a, b) => a + Math.random() * (b - a);

export function createMusic(E) {
  let prof = PROFILES.title, pending = null;
  let timer = null, nextT = 0, step = 0, bar = 0, chordIdx = 0, degree = 4, tempo = prof.tempo;
  let state = 'title', target = { ...LAYER_MIX.title };
  let bus = null, pad = null, drone = null;
  const L = {};
  let stabQueued = null;

  const ac = () => E.ac;
  const scaleNote = (p, deg, oct = 0) => {
    const m = MODES[p.mode]; const n = m.length;
    const o = Math.floor(deg / n); const i = ((deg % n) + n) % n;
    return p.root + 12 * (o + oct) + m[i];
  };
  const chordNotes = (oct = 0) => [0, 2, 4].map((d) => scaleNote(prof, chordIdx + d, oct));
  const layerOn = (k) => (target[k] ?? 0) > 0.02 || (L[k] && L[k].gain.value > 0.02);

  // ---------- tiny synth helpers (every voice disconnects itself when its source ends)
  function vout(dest, wet = 0) {
    const g = ac().createGain(); g.gain.value = 0; g.connect(dest);
    const nodes = [g];
    if (wet > 0) { const w = ac().createGain(); w.gain.value = wet; g.connect(w); w.connect(E.musicSend || E.reverbSend); nodes.push(w); }
    return { g, nodes };
  }
  const cleanup = (src, nodes) => { src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch { /* ignore */ } } }; };
  function osc(type, f, t, end, dest, det = 0, nodes) {
    const o = ac().createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
    o.connect(dest); o.start(t); o.stop(end); nodes?.push(o); return o;
  }
  function nsrc(kind, t, end, dest, nodes) {
    const s = ac().createBufferSource(); s.buffer = E.noise[kind] || E.noise.white;
    s.connect(dest); s.start(t, Math.random() * 3); s.stop(end); nodes?.push(s); return s;
  }
  function filt(type, f, q, dest, nodes) { const b = ac().createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); nodes?.push(b); return b; }
  function env(p, t, a, peak, d) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(0.0001, t + a + d); }

  // ---------- melodic voices
  function lead(note, t, dur, vel, kind, dest) {
    const f = E.mtof(note);
    const { g: out, nodes } = vout(dest, 0.5);
    let attack = 0.02, release = dur;
    const lp = filt('lowpass', 2000, 0.7, out, nodes);
    const srcs = [];
    const end = t + dur * 2 + 0.6;
    const o = (type, freq, det = 0) => { const x = osc(type, freq, t, end, lp, det, nodes); srcs.push(x); return x; };
    switch (kind) {
      case 'pluck': { o('triangle', f); const s = osc('square', f, t, end, (() => { const g2 = ac().createGain(); g2.gain.value = 0.15; g2.connect(lp); nodes.push(g2); return g2; })(), 4, nodes); srcs.push(s);
        lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.4); attack = 0.004; release = Math.min(dur, 1.4); break; }
      case 'mallet': { o('sine', f); const g2 = ac().createGain(); g2.gain.setValueAtTime(0.4, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.15); g2.connect(lp); nodes.push(g2);
        srcs.push(osc('sine', f * 3.99, t, end, g2, 0, nodes)); lp.frequency.value = 5000; attack = 0.003; release = Math.min(dur, 1.2); break; }
      case 'glass': { o('sine', f); const g2 = ac().createGain(); g2.gain.value = 0.25; g2.connect(lp); nodes.push(g2); srcs.push(osc('sine', f * 2.01, t, end, g2, 0, nodes));
        lp.frequency.value = 6000; attack = 0.05; release = dur * 1.4; break; }
      case 'flute': { const x = o('sine', f); const vib = osc('sine', 5.2, t, end, (() => { const vg = ac().createGain(); vg.gain.value = f * 0.006; vg.connect(x.frequency); nodes.push(vg); return vg; })(), 0, nodes); srcs.push(vib);
        const ng = ac().createGain(); ng.gain.value = 0.05; ng.connect(lp); nodes.push(ng); srcs.push(nsrc('white', t, end, filt('bandpass', f * 2, 2, ng, nodes), nodes));
        lp.frequency.value = f * 6; attack = 0.12; break; }
      case 'reed': { o('sawtooth', f); const g2 = ac().createGain(); g2.gain.value = 0.2; g2.connect(lp); nodes.push(g2); srcs.push(osc('square', f * 0.5, t, end, g2, -6, nodes));
        lp.frequency.value = f * 3; lp.Q.value = 5; attack = 0.08; break; }
      case 'brass': { o('sawtooth', f); o('sawtooth', f, 9);
        lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.linearRampToValueAtTime(f * 4, t + 0.25); lp.frequency.linearRampToValueAtTime(f * 2, t + dur); attack = 0.1; break; }
      default: { o('sawtooth', f, -5); o('sawtooth', f, 5); lp.frequency.value = f * 2.5; attack = 0.35; release = dur * 1.3; } // bowed
    }
    const peak = vel * 0.11;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(peak, t + attack);
    out.gain.setTargetAtTime(peak * 0.7, t + attack, dur * 0.3);
    out.gain.setTargetAtTime(0.0001, t + Math.max(attack, release * 0.6), release * 0.35);
    cleanup(srcs[0], nodes);
  }

  function bell(note, t, vel, dest) {
    const f = E.mtof(note);
    const { g: out, nodes } = vout(dest, 0.7); out.gain.value = 1;
    let first = null;
    for (const [mul, gm, d] of [[1, 1, 3.2], [2.76, 0.35, 1.6], [5.4, 0.15, 0.8]]) {
      const g = ac().createGain(); g.connect(out); nodes.push(g); env(g.gain, t, 0.004, vel * 0.05 * gm, d);
      const o = osc('sine', f * mul, t, t + 3.3, g, 0, nodes); first = first || o;
    }
    cleanup(first, nodes);
  }

  /** Short ostinato note (arp / bass). */
  function pluck(note, t, dur, vel, kind, dest, wet = 0.2) {
    const f = E.mtof(note);
    const { g: out, nodes } = vout(dest, wet);
    const end = t + dur + 0.08;
    const lp = filt('lowpass', f * 6, kind === 'saw' ? 3 : 1, out, nodes);
    let src;
    switch (kind) {
      case 'saw': src = osc('sawtooth', f, t, end, lp, R(-6, 6), nodes); osc('sawtooth', f, t, end, lp, 7, nodes); lp.frequency.setValueAtTime(f * 9, t); lp.frequency.exponentialRampToValueAtTime(f * 1.4, t + dur * 0.8); break;
      case 'square': src = osc('square', f, t, end, lp, 0, nodes); lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + dur * 0.7); vel *= 0.8; break;
      case 'glass': { src = osc('sine', f, t, end, lp, 0, nodes); const g2 = ac().createGain(); g2.gain.value = 0.35; g2.connect(lp); nodes.push(g2); osc('sine', f * 3.01, t, end, g2, 0, nodes); lp.frequency.value = 9000; break; }
      case 'mallet': { src = osc('sine', f, t, end, lp, 0, nodes); const g2 = ac().createGain(); g2.gain.setValueAtTime(0.5, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.08); g2.connect(lp); nodes.push(g2); osc('sine', f * 3.99, t, end, g2, 0, nodes); lp.frequency.value = 6000; break; }
      case 'sine': src = osc('sine', f, t, end, lp, 0, nodes); osc('triangle', f * 2, t, end, lp, 3, nodes); lp.frequency.value = f * 4; vel *= 1.2; break;
      case 'bass': { src = osc('sawtooth', f, t, end, lp, 0, nodes); const sub = ac().createGain(); sub.gain.value = 0.8; sub.connect(out); nodes.push(sub); osc('sine', f, t, end, sub, 0, nodes);
        lp.frequency.setValueAtTime(Math.min(4000, f * 10), t); lp.frequency.exponentialRampToValueAtTime(f * 1.8, t + Math.min(dur, 0.18)); break; }
      default: { src = osc('triangle', f, t, end, lp, 0, nodes); const g2 = ac().createGain(); g2.gain.value = 0.18; g2.connect(lp); nodes.push(g2); osc('square', f, t, end, g2, 5, nodes);
        lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.25); } // pluck
    }
    env(out.gain, t, 0.003, vel, dur);
    cleanup(src, nodes);
  }

  // ---------- percussion (all at fixed pitches; `v` = velocity 0..1)
  const DR = {
    kick(t, v, dest, kind) {
      const { g, nodes } = vout(dest); const big = kind === 'taiko', sub = kind === 'sub', soft = kind === 'soft';
      const d = big ? 0.55 : sub ? 0.5 : soft ? 0.28 : 0.32;
      env(g.gain, t, 0.001, v * (soft ? 0.45 : 0.62), d);
      const o = osc('sine', big ? 125 : sub ? 150 : 140, t, t + d + 0.05, g, 0, nodes);
      o.frequency.exponentialRampToValueAtTime(big ? 58 : sub ? 42 : 48, t + (sub ? 0.22 : 0.1));
      if (big) { const n = vout(dest, 0.25); env(n.g.gain, t, 0.002, v * 0.22, 0.25); const s = nsrc('brown', t, t + 0.3, filt('lowpass', 500, 1, n.g, n.nodes), n.nodes); cleanup(s, n.nodes); }
      if (!soft) { const c = vout(dest); env(c.g.gain, t, 0.0005, v * 0.12, 0.01); const s = nsrc('white', t, t + 0.03, filt('highpass', 3000, 0.7, c.g, c.nodes), c.nodes); cleanup(s, c.nodes); }
      cleanup(o, nodes);
    },
    snare(t, v, dest) {
      const n = vout(dest, 0.15); env(n.g.gain, t, 0.001, v * 0.3, 0.16);
      const s = nsrc('white', t, t + 0.2, filt('bandpass', 1900, 0.7, n.g, n.nodes), n.nodes); cleanup(s, n.nodes);
      const b = vout(dest); env(b.g.gain, t, 0.001, v * 0.22, 0.07); const o = osc('triangle', 195, t, t + 0.1, b.g, 0, b.nodes); o.frequency.exponentialRampToValueAtTime(150, t + 0.07); cleanup(o, b.nodes);
    },
    clap(t, v, dest) {
      const n = vout(dest, 0.25); const g = n.g.gain; g.setValueAtTime(0, t);
      for (let i = 0; i < 3; i++) { const ti = t + i * 0.011; g.linearRampToValueAtTime(v * 0.26, ti + 0.001); g.exponentialRampToValueAtTime(v * 0.04, ti + 0.01); }
      g.linearRampToValueAtTime(v * 0.2, t + 0.034); g.exponentialRampToValueAtTime(0.0001, t + 0.2);
      const s = nsrc('white', t, t + 0.22, filt('bandpass', 1300, 1.2, n.g, n.nodes), n.nodes); cleanup(s, n.nodes);
    },
    rim(t, v, dest) {
      const n = vout(dest, 0.1); env(n.g.gain, t, 0.0005, v * 0.2, 0.04);
      const o = osc('square', 820, t, t + 0.06, filt('bandpass', 1700, 3, n.g, n.nodes), 0, n.nodes); cleanup(o, n.nodes);
      DR.tom(t, v * 0.6, dest, 160);
    },
    hat(t, v, dest, open = false) {
      const n = vout(dest); env(n.g.gain, t, 0.0005, v * 0.11, open ? 0.16 : 0.035);
      const s = nsrc('white', t, t + (open ? 0.2 : 0.06), filt('highpass', 7500, 0.8, n.g, n.nodes), n.nodes); cleanup(s, n.nodes);
    },
    shaker(t, v, dest) {
      const n = vout(dest); env(n.g.gain, t, 0.012, v * 0.08, 0.05);
      const s = nsrc('white', t, t + 0.09, filt('bandpass', 5500, 1.5, n.g, n.nodes), n.nodes); cleanup(s, n.nodes);
    },
    glass(t, v, dest) {
      const n = vout(dest, 0.3); env(n.g.gain, t, 0.0005, v * 0.045, 0.09);
      const o = osc('sine', 6200 + R(-200, 200), t, t + 0.12, n.g, 0, n.nodes); cleanup(o, n.nodes);
      DR.hat(t, v * 0.4, dest);
    },
    metal(t, v, dest) {
      const n = vout(dest, 0.2); env(n.g.gain, t, 0.0005, v * 0.06, 0.07);
      const hp = filt('highpass', 4000, 1, n.g, n.nodes);
      const c = osc('square', 1180, t, t + 0.1, hp, 0, n.nodes); osc('square', 1663, t, t + 0.1, hp, 0, n.nodes);
      cleanup(c, n.nodes);
    },
    tom(t, v, dest, f = 140) {
      const { g, nodes } = vout(dest, 0.25); env(g.gain, t, 0.001, v * 0.4, 0.3);
      const o = osc('sine', f, t, t + 0.35, g, 0, nodes); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.25); cleanup(o, nodes);
    },
    crash(t, v, dest) {
      const n = vout(dest, 0.4); env(n.g.gain, t, 0.002, v * 0.09, 1.6);
      const s = nsrc('white', t, t + 1.7, filt('highpass', 4500, 0.5, n.g, n.nodes), n.nodes); cleanup(s, n.nodes);
    },
    riser(t, dur, v, dest) {
      const n = vout(dest, 0.4); const g = n.g.gain; g.setValueAtTime(0, t); g.linearRampToValueAtTime(v * 0.08, t + dur * 0.95); g.linearRampToValueAtTime(0, t + dur);
      const bp = filt('bandpass', 400, 2, n.g, n.nodes); bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(6000, t + dur);
      const s = nsrc('pink', t, t + dur + 0.02, bp, n.nodes); cleanup(s, n.nodes);
    },
    boom(t, v, dest) {
      DR.kick(t, v, dest, 'taiko');
      const n = vout(dest, 0.6); env(n.g.gain, t, 0.005, v * 0.18, 1.2);
      const s = nsrc('brown', t, t + 1.3, filt('lowpass', 220, 1, n.g, n.nodes), n.nodes); cleanup(s, n.nodes);
    },
  };

  /** Brass/chord stab on the current chord (rift accents, combat entry). */
  function stab(t, v, dest, dur = 0.5) {
    for (const n of chordNotes(1)) {
      const f = E.mtof(n); const { g, nodes } = vout(dest, 0.45);
      const lp = filt('lowpass', f * 2, 2, g, nodes); lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.exponentialRampToValueAtTime(f * 6, t + 0.05); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + dur);
      const o = osc('sawtooth', f, t, t + dur + 0.1, lp, -7, nodes); osc('sawtooth', f, t, t + dur + 0.1, lp, 7, nodes);
      env(g.gain, t, 0.01, v * 0.07, dur); cleanup(o, nodes);
    }
  }

  // ---------- sustained beds: drone + pad
  function startDrone(t) {
    const old = drone;
    const g = ac().createGain(); g.gain.value = 0; g.connect(L.drone);
    const lp = ac().createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 1.2; lp.connect(g);
    const lfo = ac().createOscillator(); lfo.frequency.value = 0.05 + Math.random() * 0.04; const lg = ac().createGain(); lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t);
    const r = prof.root >= 44 ? prof.root - 12 : prof.root;
    const oscs = [['sine', r, 0, 0.6], ['sawtooth', r, -4, 0.25], ['triangle', r + 7, 3, 0.25]].map(([type, n, det, lvl]) => {
      const o = ac().createOscillator(); o.type = type; o.frequency.value = E.mtof(n); o.detune.value = det;
      const og = ac().createGain(); og.gain.value = lvl; o.connect(og); og.connect(lp); o.start(t); return o;
    });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 3);
    drone = { g, oscs, lfo };
    if (old) fadeBed(old, t, 3);
  }
  function startPad(t, fade) {
    const old = pad;
    const g = ac().createGain(); g.gain.value = 0; g.connect(L.pad);
    const w = ac().createGain(); w.gain.value = 0.6; g.connect(w); w.connect(E.musicSend || E.reverbSend);
    const lp = ac().createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.6; lp.connect(g);
    const lfo = ac().createOscillator(); lfo.frequency.value = 0.07; const lg = ac().createGain(); lg.gain.value = 350; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t);
    const oscs = [];
    chordNotes(1).forEach((n, i) => {
      for (const det of [-7, 6]) { const o = ac().createOscillator(); o.type = i === 0 ? 'sawtooth' : 'triangle'; o.frequency.value = E.mtof(n); o.detune.value = det; o.connect(lp); o.start(t); oscs.push(o); }
    });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + fade);
    pad = { g, oscs, lfo, w };
    if (old) fadeBed(old, t, fade);
  }
  function fadeBed(b, t, d) {
    b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(0, t + d);
    const end = t + d + 0.1;
    b.oscs.forEach((o) => o.stop(end)); b.lfo.stop(end);
    b.oscs[0].onended = () => { try { b.g.disconnect(); b.w?.disconnect(); } catch { /* ignore */ } };
  }

  // ---------- scheduler
  const tempoFor = () => (state === 'combat' ? prof.ctempo : state === 'rift' ? prof.ctempo * 1.05 : prof.tempo);
  const stepDur = () => 60 / tempo / 4;

  function onBar(t) {
    const sameProfile = !pending;
    if (pending) { prof = pending; pending = null; startDrone(t); }
    tempo = tempoFor();
    const fast = state === 'combat' || state === 'rift';
    const every = fast ? 1 : 2;
    if (!sameProfile || bar % every === 0 || !pad) {
      chordIdx = prof.prog[Math.floor(bar / every) % prof.prog.length];
      startPad(t, fast ? 0.5 : 2.5);
    }
    bar++;
  }

  function stepAt(t) {
    const s = step % 16;
    if (s === 0) onBar(t);
    if (!E.audible('music')) return;
    const spb = 60 / tempo, sd = stepDur();
    const kit = KITS[prof.kit] || KITS.hand;
    const fast = state === 'combat' || state === 'rift';
    const rift = state === 'rift';

    if (stabQueued && s % 2 === 0) { stab(t, 1, L.stab, 0.6); DR.boom(t, 0.9, L.stab); if (stabQueued === 'rift') DR.crash(t, 1, L.stab); stabQueued = null; }

    // melody: random walk on the mode, on 8ths
    if (layerOn('melody') && s % 2 === 0 && Math.random() < prof.density * (s === 0 ? 0.9 : 0.4) * (fast ? 0.5 : 1)) {
      degree += [-2, -1, -1, 0, 1, 1, 2, 3][Math.floor(Math.random() * 8)];
      if (degree < 2) degree += 2; if (degree > 13) degree -= 3;
      const dur = spb * [1, 1, 2, 2, 3, 4][Math.floor(Math.random() * 6)];
      lead(scaleNote(prof, degree + chordIdx, 1), t, dur, 0.5 + Math.random() * 0.4, prof.lead, L.melody);
    }
    if (layerOn('bells') && s % 4 === 2 && Math.random() < prof.bells * 0.1) bell(scaleNote(prof, chordIdx + [0, 2, 4, 7][Math.floor(Math.random() * 4)], 3), t, 0.6, L.bells);

    // arp: 8ths with gaps in exploration, driving 16ths in combat
    if (layerOn('arp')) {
      const play = fast ? (prof.ctempo >= 130 ? s % 2 === 0 || Math.random() < 0.35 : true) : (s % 2 === 0 && Math.random() < 0.45);
      if (play) {
        const tones = [0, 2, 4, 7];
        const deg = chordIdx + tones[ARP_SHAPE[(s + bar * 3) % 16]];
        const accent = s % 4 === 0 ? 1 : 0.7;
        const vel = (fast ? 0.12 : 0.08) * accent;
        pluck(scaleNote(prof, deg, fast ? 1 : 2), t, fast ? sd * 1.6 : spb * 0.9, vel, prof.arp, L.arp, fast ? 0.15 : 0.35);
        if (rift && s % 4 === 0) pluck(scaleNote(prof, deg, 2), t, sd * 1.2, vel * 0.6, prof.arp, L.rift, 0.25);
      }
    }
    // bass ostinato on the chord root
    if (layerOn('bass') && fast) {
      const pv = (rift ? P.bassR : P.bassC)[s];
      if (pv > 0) {
        let n = scaleNote(prof, chordIdx, 0); while (n > 45) n -= 12; while (n < 31) n += 12;
        const oct = rift && s % 8 === 6 ? 12 : 0;
        pluck(n + oct, t, sd * (pv >= 1 ? 1.8 : 1.1), 0.2 * pv, 'bass', L.bass, 0);
      }
    }
    // percussion
    if (layerOn('perc') && fast) {
      const kv = (rift ? P.kickR : P.kickC)[s];
      if (kv > 0) DR.kick(t, kv, L.perc, kit.kick);
      if (P.snare[s] > 0) DR[kit.snare](t, 0.9, L.perc);
      if (!rift && bar % 4 === 0 && s >= 14) DR[kit.snare](t, 0.45, L.perc); // pickup into the next phrase
      const hv = rift ? (s % 2 === 0 ? 0.9 : 0.55) : (s % 2 === 0 ? (s % 4 === 2 ? 1 : 0.7) : (Math.random() < 0.3 ? 0.35 : 0));
      if (hv > 0) DR[kit.hat](t, hv, L.perc, kit.hat === 'hat' && s === 14);
    }
    // rift layer: toms, stabs, risers, crash
    if (layerOn('rift') && rift) {
      const phrase = bar % 4; // bar was incremented in onBar → phrase 1 = first bar of a 4-bar phrase
      if (phrase === 1 && s === 0) { DR.crash(t, 0.8, L.rift); stab(t, 0.8, L.rift, 0.4); }
      if (phrase === 3 && s === 8) stab(t, 0.6, L.rift, 0.25);
      if (phrase === 0 && s === 0) DR.riser(t, spb * 4, 1, L.rift);
      if (phrase === 0 && s >= 12) DR.tom(t, 0.8 * kit.tom, L.rift, [220, 180, 150, 120][s - 12]);
      if (s === 4 || s === 12) DR.tom(t, 0.35, L.rift, 110);
    }
  }

  function tick() {
    if (!E.ready || !E.ac || E.ac.state !== 'running') return;
    const now = E.now();
    if (nextT < now - 0.25) nextT = now + 0.05; // resumed after suspend / tab hidden
    const ahead = now + 0.25;
    let guard = 0;
    while (nextT < ahead && guard++ < 32) { stepAt(nextT); nextT += stepDur(); step++; }
  }

  function applyLevels(tc) {
    if (!bus) return;
    const t = E.now();
    for (const k of LAYERS) L[k]?.gain.setTargetAtTime(target[k] ?? 0, t, tc);
  }

  return {
    start() {
      if (!E.ready || timer) return;
      bus = ac().createGain(); bus.gain.value = 1; bus.connect(E.music);
      for (const k of [...LAYERS, 'stab']) { L[k] = ac().createGain(); L[k].gain.value = k === 'stab' ? 1 : (target[k] ?? 0); L[k].connect(bus); }
      // the layer gains are pre-balanced so a full combat mix peaks around 0.5 before the music bus
      bus.gain.value = 1;
      nextT = E.now() + 0.15; step = 0; bar = 0; tempo = tempoFor();
      startDrone(nextT);
      timer = setInterval(() => { try { tick(); } catch (e) { console.warn('[audio] music', e); } }, 50);
    },
    /** Queue a profile (Oath) change; lands on the next bar. */
    setProfile(key) { const p = PROFILES[key]; if (p && p !== prof && p !== pending) pending = p; },
    /** Set the music state and layer levels (from the director). */
    setState(s, levels) {
      const prev = state;
      state = s; target = { ...LAYER_MIX[s], ...(levels || {}) };
      const intoAction = (s === 'combat' || s === 'rift') && prev !== s && prev !== 'rift';
      if (intoAction) stabQueued = s;
      // fast in, slow out
      applyLevels(s === 'combat' || s === 'rift' ? 0.25 : s === 'silent' ? 0.3 : 1.4);
    },
    get state() { return state; },
    /** Current key for stingers: {root, intervals}. */
    key() { const p = pending || prof; return { root: p.root, intervals: MODES[p.mode] }; },
    /** Exposed for offline level tests. */
    _tick: tick,
    stop() {
      clearInterval(timer); timer = null;
      const t = E.ac ? E.now() : 0;
      try { if (pad) fadeBed(pad, t, 0.3); if (drone) fadeBed(drone, t, 0.3); } catch { /* ignore */ }
      pad = drone = null;
    },
  };
}
