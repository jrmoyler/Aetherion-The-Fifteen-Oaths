// The body and overtone share one envelope. Material controls the partials,
// while the direction and duration of the gesture identify its combat phase.
const materials = {
  fire:    { hz: 154, wave: 'triangle', partial: 2.73, mix: 0.16 },
  frost:   { hz: 493, wave: 'sine',     partial: 3.82, mix: 0.24 },
  crystal: { hz: 587, wave: 'sine',     partial: 2.37, mix: 0.32 },
  storm:   { hz: 233, wave: 'triangle', partial: 1.41, mix: 0.29 },
  water:   { hz: 294, wave: 'sine',     partial: 1.50, mix: 0.20 },
  earth:   { hz: 110, wave: 'triangle', partial: 2.14, mix: 0.17 },
  force:   { hz: 185, wave: 'triangle', partial: 2.00, mix: 0.22 },
  wind:    { hz: 392, wave: 'sine',     partial: 1.88, mix: 0.16 },
  sound:   { hz: 370, wave: 'sine',     partial: 2.99, mix: 0.30 },
  nature:  { hz: 262, wave: 'triangle', partial: 1.67, mix: 0.18 },
  poison:  { hz: 139, wave: 'triangle', partial: 1.07, mix: 0.38 },
  light:   { hz: 659, wave: 'sine',     partial: 3.01, mix: 0.19 },
  holy:    { hz: 349, wave: 'sine',     partial: 1.25, mix: 0.35 },
  cosmic:  { hz: 207, wave: 'triangle', partial: 2.61, mix: 0.23 },
  gravity: { hz: 98,  wave: 'triangle', partial: 1.03, mix: 0.36 },
  void:    { hz: 82,  wave: 'sine',     partial: 1.09, mix: 0.37 },
  blood:   { hz: 116, wave: 'triangle', partial: 1.48, mix: 0.31 },
  arcane:  { hz: 440, wave: 'sine',     partial: 2.52, mix: 0.28 },
  illusion:{ hz: 415, wave: 'sine',     partial: 1.02, mix: 0.34 },
  time:    { hz: 523, wave: 'triangle', partial: 3.98, mix: 0.22 },
  motion:  { hz: 330, wave: 'sine',     partial: 1.33, mix: 0.26 },
  tech:    { hz: 698, wave: 'triangle', partial: 2.07, mix: 0.25 },
  shadow:  { hz: 123, wave: 'sine',     partial: 1.17, mix: 0.24 }
};
const registers = { weave: 1, stance: 0.8, counter: 1.5, worldshape: 0.63, convergence: 1.2 };
// [starting ratio, ending ratio, duration in seconds, attack in seconds, level]
const gestures = {
  anticipation: [0.68, 1.06, 0.16, 0.053, 0.025],
  anchor: [1.5, 1, 0.19, 0.005, 0.054],
  'anchor-break': [1.6, 0.38, 0.20, 0.003, 0.065],
  'weave-burst': [1, 1.52, 0.20, 0.016, 0.045],
  stance: [0.65, 1, 0.30, 0.037, 0.056],
  block: [1.65, 0.82, 0.115, 0.004, 0.052],
  finisher: [1.75, 0.42, 0.42, 0.013, 0.075],
  counter: [0.95, 1.33, 0.075, 0.004, 0.032],
  reversal: [0.82, 2.15, 0.19, 0.004, 0.063],
  partial: [1.18, 0.86, 0.105, 0.005, 0.044],
  whiff: [0.9, 0.54, 0.145, 0.016, 0.023],
  worldshape: [1.36, 0.55, 0.37, 0.025, 0.07],
  'terrain-pulse': [1.12, 0.74, 0.12, 0.009, 0.027],
  convergence: [0.52, 1.55, 0.38, 0.016, 0.07]
};

export class MechanicSound {
  constructor(context) {
    this.context = context;
    this.voices = new Set();
  }

  play(phase, preset) {
    const g = gestures[phase], m = materials[preset?.element];
    if (!g || !m || this.voices.size >= 8) return;
    const ctx = this.context, now = ctx.currentTime;
    const [from, to, duration, attack, level] = g;
    const end = now + duration, hz = m.hz * registers[preset.family];
    const body = ctx.createOscillator(), partial = ctx.createOscillator();
    const mix = ctx.createGain(), envelope = ctx.createGain();
    body.type = m.wave;
    body.frequency.setValueAtTime(hz * from, now);
    body.frequency.exponentialRampToValueAtTime(hz * to, end);
    partial.frequency.setValueAtTime(hz * from * m.partial, now);
    partial.frequency.exponentialRampToValueAtTime(hz * to * m.partial, end);
    mix.gain.setValueAtTime(m.mix, now);
    mix.gain.exponentialRampToValueAtTime(0.01, end);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(level, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    body.connect(envelope);
    partial.connect(mix).connect(envelope);
    envelope.connect(ctx.destination);
    const release = () => {
      if (!this.voices.delete(release)) return;
      body.disconnect(); partial.disconnect(); mix.disconnect(); envelope.disconnect();
    };
    this.voices.add(release);
    body.onended = release;
    body.start(now); partial.start(now);
    body.stop(end); partial.stop(end);
  }

  clear() {
    for (const release of this.voices) release();
  }
}
