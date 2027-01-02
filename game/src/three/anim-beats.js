// When a body needs more than a gait: it stops dead from a run, or plants a foot to double back.
// Read from what the graph is fed anyway (speed, turning), so the player, other players and the
// offline world all do it alike. Presentation only: the controller never waits for a beat, and a beat lets go of the
// legs as soon as the body moves on (leaves). The motions themselves are in motion-beats.generated.js.

export const BEATS = Object.freeze({
  run: 3.6,       // m/s: slower than this there is nothing to brake
  still: 1.7,     // m/s: below this, after a run, the body has decided to stop
  forget: 14,     // m/s lost per second from the remembered pace, so that only a real brake counts
  turn: 4,        // rad/s: a body already spinning round has no foot to brake on
});

export class BeatWatch {
  constructor() { this.pace = 0; }

  /** One frame. g: { speed, forward, yawVel }. Returns the beat to play, or null. */
  step(dt, g, free) {
    const v = g.speed, B = BEATS;
    this.pace = Math.max(v, this.pace - B.forget * dt);
    if (v > B.run) g.beatsReady?.(); // fetched the first time a hero runs
    if (!free) { this.pace = v; return null; }
    if (this.pace > B.run && g.forward > .5) {
      const pace = this.pace;
      if (v < B.still && Math.abs(g.yawVel) < B.turn) { this.pace = v; return { name: 'run_stop', k: Math.min(1, .35 + (pace - B.run) * .5), foot: true }; }
    }
    return null;
  }

  /** The body has somewhere to be: a beat in flight ends. A stumble is itself carried along, so it gets its first steps. */
  leaves(beat, speed) {
    return beat.kind.startsWith('stumble') ? beat.t > .5 && speed > 2.2 : speed > 1.9 && beat.t > .05;
  }
}
