// Pure (WebAudio-free) logic for the adaptive soundscape: combat-state hysteresis, the music
// state machine (title / explore / combat / rift → per-layer mix levels) and a priority voice
// limiter. Everything takes explicit `now` seconds so it can be unit-tested with node --test.

/**
 * Combat detector with hysteresis. Player-involved events add "heat" which decays exponentially.
 * Combat starts as soon as heat reaches `enter`; it only ends when heat has fallen below `exitHeat`,
 * nothing has happened for `calm` seconds AND combat has lasted at least `minDwell` seconds — so a
 * single stray hit cannot flicker the music in and out.
 */
export function createCombatTracker({ enter = 1, exitHeat = 0.3, calm = 6, minDwell = 6, halfLife = 2.5, maxHeat = 6 } = {}) {
  let heat = 0, last = -Infinity, enteredAt = -Infinity, at = 0, active = false;
  const decay = (now) => {
    if (now > at) heat *= Math.pow(0.5, (now - at) / halfLife);
    at = Math.max(at, now);
  };
  return {
    get inCombat() { return active; },
    get heat() { return heat; },
    /** Register combat activity of weight w. Returns 'enter' when this event starts combat. */
    add(w, now) {
      decay(now);
      heat = Math.min(maxHeat, heat + Math.max(0, w));
      last = now;
      if (!active && heat >= enter) { active = true; enteredAt = now; return 'enter'; }
      return null;
    },
    /** Call regularly. Returns 'exit' on the tick combat ends. */
    update(now) {
      decay(now);
      if (active && heat < exitHeat && now - last >= calm && now - enteredAt >= minDwell) { active = false; return 'exit'; }
      return null;
    },
    /** Force out of combat (e.g. the player died or teleported). */
    reset(now = at) { heat = 0; at = now; if (active) { active = false; return 'exit'; } return null; },
  };
}

/** Per-layer mix levels (0..1) for each music state. */
export const LAYER_MIX = {
  title: { drone: 0.55, pad: 1, melody: 0.9, bells: 1, arp: 0, bass: 0, perc: 0, rift: 0 },
  explore: { drone: 0.7, pad: 1, melody: 0.8, bells: 0.8, arp: 0.4, bass: 0, perc: 0, rift: 0 },
  combat: { drone: 0.45, pad: 0.5, melody: 0.3, bells: 0.25, arp: 1, bass: 1, perc: 1, rift: 0 },
  rift: { drone: 0.6, pad: 0.4, melody: 0.2, bells: 0.15, arp: 1, bass: 1, perc: 1, rift: 1 },
  silent: { drone: 0, pad: 0, melody: 0, bells: 0, arp: 0, bass: 0, perc: 0, rift: 0 },
};
export const LAYERS = Object.keys(LAYER_MIX.title);

/**
 * Music state machine. Inputs: scene ('title'|'game'), combat flag, rift lifecycle and player death.
 * Output: `state` and `levels()`. Rift intensity grows with wave progress. A rift that never reports
 * an end is dropped after its time limit plus a grace period.
 */
export function createMusicDirector({ riftGrace = 20, defaultRiftTime = 240, deadHold = 4 } = {}) {
  let scene = 'title', combat = false, rift = null, deadUntil = -Infinity;
  const d = {
    get scene() { return scene; },
    get rift() { return rift; },
    setScene(s) { scene = s === 'title' ? 'title' : 'game'; return d.state; },
    setCombat(on) { combat = !!on; return d.state; },
    riftStart(id, now, { waves = 1, timeLimit = defaultRiftTime } = {}) {
      rift = { id, wave: 0, waves: Math.max(1, waves | 0 || 1), until: now + (Number(timeLimit) > 0 ? Number(timeLimit) : defaultRiftTime) + riftGrace };
      return d.state;
    },
    riftWave(id, wave, waves, now) {
      if (!rift || (id != null && rift.id != null && id !== rift.id)) return d.state;
      rift.wave = Math.max(rift.wave, Number(wave) || 0);
      if (Number(waves) > 0) rift.waves = waves;
      rift.until = Math.max(rift.until, now + riftGrace);
      return d.state;
    },
    /** End the rift (clear or fail). Returns true when it ended the active rift. */
    riftEnd(id) {
      if (!rift || (id != null && rift.id != null && id !== rift.id)) return false;
      rift = null; return true;
    },
    died(now) { deadUntil = now + deadHold; combat = false; },
    update(now) { if (rift && now > rift.until) rift = null; d._now = now; return d.state; },
    _now: 0,
    get state() {
      if (scene === 'title') return 'title';
      if (d._now < deadUntil) return 'silent';
      if (rift) return 'rift';
      return combat ? 'combat' : 'explore';
    },
    /** 0..1 progress through the rift's waves. */
    get riftProgress() { return rift ? Math.min(1, rift.wave / rift.waves) : 0; },
    levels() {
      const st = d.state; const base = { ...LAYER_MIX[st] };
      if (st === 'rift') { const p = d.riftProgress; base.rift = 0.65 + 0.35 * p; base.perc = 0.9 + 0.1 * p; }
      return base;
    },
  };
  return d;
}

/**
 * Voice limiter: a global budget plus per-category caps. acquire() returns the id of the new voice
 * and the ids that must be stolen to make room (lowest priority first, then oldest), or null when
 * the new voice loses (it is lower priority than everything playing).
 */
export function createVoiceLimiter({ max = 32, caps = {} } = {}) {
  const live = new Map(); // id -> {cat, prio, seq}
  let seq = 0;
  const pickVictim = (filter, prio) => {
    let best = null;
    for (const [id, v] of live) {
      if (!filter(v)) continue;
      if (v.prio > prio) continue;
      if (!best || v.prio < best.v.prio || (v.prio === best.v.prio && v.seq < best.v.seq)) best = { id, v };
    }
    return best?.id ?? null;
  };
  return {
    get size() { return live.size; },
    count(cat) { let n = 0; for (const v of live.values()) if (v.cat === cat) n++; return n; },
    acquire(cat = 'misc', prio = 1) {
      const evict = [];
      const gone = new Set();
      const cap = caps[cat];
      if (cap != null) {
        let n = 0; for (const v of live.values()) if (v.cat === cat) n++;
        while (n >= cap) {
          const id = pickVictim((v) => v.cat === cat && !gone.has(v), prio);
          if (id == null) return null;
          gone.add(live.get(id)); evict.push(id); n--;
        }
      }
      while (live.size - evict.length >= max) {
        const id = pickVictim((v) => !gone.has(v), prio);
        if (id == null) return null;
        gone.add(live.get(id)); evict.push(id);
      }
      for (const id of evict) live.delete(id);
      const id = ++seq;
      live.set(id, { cat, prio, seq: id });
      return { id, evict };
    },
    release(id) { return live.delete(id); },
    clear() { live.clear(); },
  };
}

/** Random multiplicative pitch jitter of ±cents (default ±40 cents ≈ ±2.3%). */
export const jitter = (cents = 40, rnd = Math.random) => Math.pow(2, ((rnd() * 2 - 1) * cents) / 1200);

/** Best rarity among loot items. */
const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
export function bestRarity(items) {
  let best = null, r = -1;
  for (const it of items || []) { const k = RARITY_RANK[it?.rarity] ?? -1; if (k > r) { r = k; best = it.rarity; } }
  return best;
}
export const rarityRank = (r) => RARITY_RANK[r] ?? 0;

/** Rate limiter: allow(key, now, gap) is true at most once per `gap` seconds per key. */
export function createThrottle() {
  const last = new Map();
  return { allow(key, now, gap) { const t = last.get(key); if (t != null && now - t < gap) return false; last.set(key, now); return true; } };
}
