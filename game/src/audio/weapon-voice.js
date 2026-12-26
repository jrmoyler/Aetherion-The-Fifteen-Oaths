// What a weapon class sounds like when it lands (feel.sfx in shared/weapon-classes.js). `k` scales a crit.
// Built from the sound engine's own tone / noise / fm voices, handed in by sfx.js.
export function weaponVoices({ tone, noise, fm }) {
  return {
    blade: (c, t, k) => { fm(c, { f: 2100, ratio: 2.76, index: 2.4, t, a: 0.0005, d: 0.16 * k, g: 0.08 * k }); noise(c, { kind: 'white', type: 'bandpass', f0: 5200, f1: 2400, q: 2.2, t, a: 0.0005, d: 0.05, g: 0.2 }); },
    blunt: (c, t, k) => { tone(c, { f0: 110, f1: 38, t, a: 0.001, d: 0.2 * k, g: 0.5 * k, fixed: true }); noise(c, { kind: 'pink', type: 'lowpass', f0: 900, f1: 160, t, a: 0.001, d: 0.12, g: 0.3 }); },
    pierce: (c, t, k) => { noise(c, { kind: 'white', type: 'highpass', f0: 6000, q: 0.8, t, a: 0.0005, d: 0.03, g: 0.24 * k }); tone(c, { type: 'triangle', f0: 1500, f1: 420, t: t + 0.004, a: 0.0005, d: 0.05, g: 0.14 }); },
    arrow: (c, t, k) => { noise(c, { kind: 'white', type: 'bandpass', f0: 3200, f1: 900, q: 3, t, a: 0.0005, d: 0.04, g: 0.2 * k }); tone(c, { f0: 240, f1: 120, t: t + 0.006, a: 0.001, d: 0.09, g: 0.22 }); },
    shot: (c, t, k) => { noise(c, { kind: 'white', type: 'lowpass', f0: 7000, f1: 500, t, a: 0.0005, d: 0.07, g: 0.3 * k }); tone(c, { type: 'square', f0: 180, f1: 60, t, a: 0.0005, d: 0.08, g: 0.16 }); },
    whip: (c, t, k) => { noise(c, { kind: 'white', type: 'highpass', f0: 8000, q: 0.6, t, a: 0.0003, d: 0.018, g: 0.4 * k }); noise(c, { kind: 'pink', type: 'bandpass', f0: 1800, f1: 600, q: 1.5, t: t + 0.01, a: 0.001, d: 0.08, g: 0.12 }); },
    arcane: (c, t, k) => { fm(c, { f: 1240, ratio: 1.5, index: 1.6, t, a: 0.001, d: 0.22 * k, g: 0.08 }); tone(c, { f0: 2480, f1: 1860, t, a: 0.001, d: 0.12, g: 0.05 }); },
  };
}
