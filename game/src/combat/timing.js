/** A press this many ms before its action is ready is kept and fired on the first frame it can be. */
export const PRESS_BUFFER_MS = 150;
// One-slot buffer, in monotonic milliseconds. Never turns a tap into auto-fire.
export class ActionBuffer {
  constructor(windowMs = 180) { this.windowMs = windowMs; this.pending = null; }
  /** `wait`: ms until the action is ready. A slow frame (or a hit stop) between that moment and the next read of the input must not lose the press. */
  push(slot, now, wait = 0) { this.pending = { slot, expires: now + Math.max(this.windowMs, wait + 100) }; }
  clear() { this.pending = null; }
  take(now, ready) {
    const p = this.pending;
    if (!p) return null;
    if (now > p.expires) { this.clear(); return null; }
    if (!ready(p.slot)) return null;
    this.clear(); return p.slot;
  }
}

// The sim resolves a blow the moment it hears of the swing; the blade arrives later. Everything the blow causes
// (numbers, sound, flinch, sparks, death) waits here for the contact, so it all speaks on one frame.
const PASS = new Set(['cast', 'teleport', 'interrupt', 'fail', 'dodged', 'opening', 'chat', 'system', 'ult', 'boss']);
export const MAX_HOLD_MS = 330;
export class ContactGate {
  constructor(isSelf) { this.isSelf = isSelf; this.queue = []; this.until = -Infinity; this.releasing = false; }
  /** A swing left the hand at `now` and lands `contactMs` later. */
  swing(now, contactMs) { this.until = now + Math.min(MAX_HOLD_MS, Math.max(0, contactMs)); }
  /** True when the event was kept for later. Order is preserved: what follows a held blow waits behind it. */
  hold(e, now) {
    if (this.releasing || !e?.type || PASS.has(e.type)) return false;
    if (this.isSelf(e.dst) || (e.type === 'death' && this.isSelf(e.id))) return false; // what happens to you is never late
    const blow = e.type === 'hit' && !e.dot && this.isSelf(e.src) && String(e.ability ?? '').startsWith('basic/') && now < this.until;
    if (!blow && !this.queue.length) return false;
    this.queue.push({ e, at: blow ? this.until : this.queue.at(-1).at });
    return true;
  }
  /** A creature the snapshot calls dead still stands until the blow that killed it lands. */
  awaits(id) { return this.queue.some(q => q.e.dst === id || q.e.id === id); }
  release(now, emit) {
    if (!this.queue.length || now < this.queue[0].at) return;
    const due = [];
    while (this.queue.length && now >= this.queue[0].at) due.push(this.queue.shift().e);
    this.releasing = true;
    try { for (const e of due) emit(e); } finally { this.releasing = false; }
  }
  flush(emit) { this.release(Infinity, emit); }
}

/** Translate authoritative server cooldowns into the client's monotonic clock.
 * An unacknowledged prediction is preserved across snapshots sent before the tap.
 */
export function reconcileCooldown(serverUntil, serverNow, localNow, predictedUntil, pending = false) {
  if (!Number.isFinite(serverUntil) || !Number.isFinite(serverNow) || serverNow <= 0) return predictedUntil;
  const remaining = Math.max(0, serverUntil - serverNow);
  if (remaining > 600000 || (pending && remaining === 0)) return predictedUntil;
  return remaining > 0 ? localNow + remaining : 0;
}
