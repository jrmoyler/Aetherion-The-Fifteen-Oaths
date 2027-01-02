// Plays the rule each hero lives by (shared/oath-identity.js has the words and the numbers). dealDamage and resolveAbility
// ask here on every blow a hero strikes; wanderers and party members obey the same rules, so no hero plays a lesser game
// beside an AI ally. Everything runs on the simulation clock and nothing here rolls a die.
//
// Marks laid on a foe belong to the hero who laid them, so two heroes on one boss never spend each other's work.
import { applyStatus, dealDamage, hasStatus, heal, hostile, removeStatus, schedule } from './combat.js';
import { identityOf } from '../oath-identity.js';
import { q2 } from './util.js';
import { fed, pay } from './upkeep.js'; // what each Oath runs on

export const id = 'identity';
const AFTER = { followup: true, noStatus: true, noCrit: true };

const held = (p) => (p.vow ??= { n: 0, at: -1e9, cutT: -1, last: null, focus: null, said: -1e9, x: p.x, z: p.z });
/** This hero's mark on a foe, or undefined once it has run out. */
export function markOf(S, dst, p) {
  const m = dst.marks?.get(p.id);
  if (m && m.until > S.t) return m;
  if (m) dst.marks.delete(p.id);
  return undefined;
}
function mark(S, dst, p, ms, fresh = {}) {
  let m = markOf(S, dst, p);
  if (!m) (dst.marks ??= new Map()).set(p.id, m = { n: 0, at: S.t, ...fresh });
  m.until = S.t + ms;
  return m;
}
const unmark = (dst, p) => dst.marks?.delete(p.id);

/** A second blow in a circle, drawn with the same circle it strikes. */
function blast(S, p, x, z, r, amount, tag, ability, max = 6) {
  schedule(S, .05, { kind: 'area', src: p.id, team: p.team, x, z, r, max, amount, element: p.element, ability, opts: { ...AFTER, tag } });
  S.ev({ type: 'cast', src: p.id, ability: 'oath/burst', aim: { x: q2(x), y: q2(S.groundY(x, z)), z: q2(z) }, shape: 'zone', radius: r, element: p.element, castTime: 0 }, x, z);
}
const strikeLater = (S, p, dst, delay, amount, tag, ability) =>
  schedule(S, delay, { kind: 'hit', src: p.id, team: p.team, dst: dst.id, amount, element: p.element, ability, opts: { ...AFTER, tag } });
const near = (S, p, x, z, r) => S.grid.query(x, z, r + 2, [], (e) => e.alive && e.k !== 'n' && e.k !== 'o' && hostile(p, e) && Math.hypot(e.x - x, e.z - z) <= r + (e.radius ?? .5));
/** Extra weight as a multiplier on a blow of `base`. */
const plus = (base, extra) => 1 + extra / Math.max(1, base);
/** A word for a standing bonus is said now and then, not on every blow. */
function seldom(S, v, name) { if (S.t - v.said < 2500) return null; v.said = S.t; return name; }

/** Venom that works on its own: one tick a second while the mark lasts. */
function sicken(S, p, dst, n, m) {
  if (m.ticking) return;
  m.ticking = true;
  const pass = { kind: 'call', src: p.id, team: p.team, dst: dst.id, fn: (S2, src, it) => {
    const foe = S2.ents.get(it.dst);
    if (!src) return;
    if (!foe?.alive) return;
    const now = markOf(S2, foe, src);
    if (now !== m) return;
    dealDamage(S2, src, foe, m.n * numbers(src, S2).each * (m.fast > S2.t ? n.rush : 1), 'poison', 'status/poison', { dot: true });
    if (foe.alive) schedule(S2, 1, pass);
  } };
  schedule(S, 1, pass);
}
function spread(S, p, dst, n, stacks) {
  let left = 5;
  for (const e of near(S, p, dst.x, dst.z, n.r)) {
    if (e === dst || !left--) continue;
    const m = mark(S, e, p, n.ms); m.n = Math.max(m.n, stacks); sicken(S, p, e, n, m);
  }
}

// strike: before the blow, {mul, tag}. landed: after it, with what it did. cast: when a technique is released, {mul, tag}.
// h = { tech, cut, base, ability, first } ; `first` is true for the first body of one swing or one technique.
const RULES = {
  'oath-01/ninja': {
    strike(S, p, dst, h, n) {
      const m = h.tech && markOf(S, dst, p); if (!m) return null;
      unmark(dst, p);
      return { mul: plus(h.base, m.n * n.each), tag: `Embers x${m.n}` };
    },
    landed(S, p, dst, h, n) { if (h.cut && dst.alive) { const m = mark(S, dst, p, n.ms); m.n = Math.min(n.max, m.n + 1); } },
    meter: 'mark',
  },
  'oath-01/sorcerer': {
    strike(S, p, dst, h, n) {
      if (!h.tech) return null;
      const m = mark(S, dst, p, n.ms);
      if (++m.n < n.count) return null;
      unmark(dst, p); h.burst = true;
      return { mul: n.mul, tag: 'Detonation' };
    },
    landed(S, p, dst, h, n) { if (h.burst && h.once('blast')) blast(S, p, dst.x, dst.z, n.r, h.base * n.blast, null, h.ability); },
    meter: 'mark',
  },
  'oath-02/ninja': {
    strike(S, p, dst, h, n) {
      if (!h.cut || !markOf(S, dst, p)) return null;
      unmark(dst, p); removeStatus(S, dst, 'freeze');
      return { mul: plus(h.base, n.extra), tag: 'Shatter' };
    },
    landed(S, p, dst, h, n) { if (h.tech && dst.alive) { mark(S, dst, p, n.ms).n = 1; applyStatus(S, dst, 'freeze', .9, 1, p); } },
    meter: 'mark',
  },
  'oath-02/sorcerer': {
    strike(S, p, dst, h, n) {
      if (!h.tech || !markOf(S, dst, p)) return null;
      unmark(dst, p); removeStatus(S, dst, 'freeze'); h.burst = true;
      return { mul: n.mul, tag: 'Shatter' };
    },
    landed(S, p, dst, h, n) {
      if (h.burst) { if (h.once('blast')) blast(S, p, dst.x, dst.z, n.r, h.base * n.blast, null, h.ability); }
      else if (h.tech && dst.alive) { mark(S, dst, p, n.ms).n = 1; applyStatus(S, dst, 'freeze', .9, 1, p); }
    },
    meter: 'mark',
  },
  'oath-03/ninja': {
    landed(S, p, dst, h, n, v) {
      if (!h.cut || !h.first || ++v.n < n.count) return;
      v.n = 0;
      const others = near(S, p, dst.x, dst.z, n.r).filter((e) => e !== dst).slice(0, n.max);
      if (!others.length && dst.alive) strikeLater(S, p, dst, .08, n.lone, 'Arc', h.ability);
      for (const e of others) strikeLater(S, p, e, .08, n.hit, 'Arc', h.ability);
    },
    meter: 'own',
  },
  'oath-03/sorcerer': {
    landed(S, p, dst, h, n) {
      if (!h.tech) return;
      if (h.once('leap')) {
        const lit = near(S, p, dst.x, dst.z, n.r).filter((e) => markOf(S, e, p)).slice(0, n.max);
        for (const e of lit) strikeLater(S, p, e, .1, h.base * n.share, lit.length > 1 ? `Static x${lit.length}` : 'Static', h.ability);
      }
      if (dst.alive) mark(S, dst, p, n.ms).n = 1;
    },
    meter: 'mark',
  },
  'oath-04/ninja': {
    tick(S, p, n, v) {
      const d = Math.hypot(p.x - v.x, p.z - v.z); v.x = p.x; v.z = p.z;
      if (d < 3) v.n = p.combatUntil > S.t ? Math.min(n.metres, v.n + d) : Math.min(n.metres / 2, v.n + d);
    },
    cast(S, p, n, v) {
      if (v.n < n.least) return null;
      const share = v.n / n.metres * n.max; v.n = 0;
      return { mul: 1 + share, tag: `Current +${Math.round(share * 100)}%` };
    },
    meter: (v, n) => Math.floor(v.n / n.metres * 10),
  },
  'oath-04/sorcerer': {
    strike(S, p, dst, h, n) {
      if (!h.tech || !markOf(S, dst, p)) return null;
      h.again = true;
      const hurt = [p]; S.pgrid.forEachNear(p.x, p.z, n.r, (q) => { if (q !== p && q.alive && q.party && q.party === p.party) hurt.push(q); });
      h.hurt = hurt.filter((q) => q.hp < q.mhp * .97);
      return h.hurt.length ? null : { mul: n.mul, tag: seldom(S, held(p), 'Undertow') };
    },
    landed(S, p, dst, h, n) {
      if (!h.tech) return;
      if (h.again && h.hurt.length && h.once('mend')) for (const q of h.hurt) heal(S, p, q, q.mhp * n.heal);
      if (dst.alive) mark(S, dst, p, n.ms).n = 1;
    },
    meter: 'mark',
  },
  'oath-05/ninja': {
    tick(S, p, n, v, dt) {
      if (Math.hypot(p.x - v.x, p.z - v.z) > n.slack) { v.x = p.x; v.z = p.z; v.n = Math.floor(v.n / 2); }
      else if (p.combatUntil > S.t) v.n = Math.min(n.max, v.n + dt / n.sec);
      else v.n = 0;
    },
    cast(S, p, n, v) {
      const w = Math.floor(v.n); if (!w) return null;
      v.n = 0;
      return { mul: 1 + w * n.each, tag: w >= 3 ? `Weight x${w}` : null };
    },
    meter: 'own',
  },
  'oath-05/sorcerer': {
    cast(S, p, n, v) {
      if (v.n && !(hasStatus(p, 'shield')?.pool > 0)) v.n = 0;
      if (v.n >= n.layers) { v.n = 0; removeStatus(S, p, 'shield'); return { mul: n.mul, tag: 'Crystal Mail' }; }
      v.n++;
      applyStatus(S, p, 'shield', n.ms / 1000, 0, p);
      const s = hasStatus(p, 'shield'); if (s) s.pool = Math.round((s.pool || 0) + p.mhp * n.shield);
      return null;
    },
    tick(S, p, n, v) { if (v.n && !(hasStatus(p, 'shield')?.pool > 0)) v.n = 0; },
    meter: 'own',
  },
  'oath-06/ninja': {
    strike(S, p, dst, h, n, v) {
      if (S.t - v.at > n.ms) v.n = 0;
      return v.n ? { mul: 1 + v.n * n.each, tag: v.n === n.max ? seldom(S, v, 'Full Tempo') : null } : null;
    },
    landed(S, p, dst, h, n, v) { if (h.first && h.cut) v.n = Math.min(n.max, v.n + 1); v.at = S.t; },
    tick(S, p, n, v) { if (v.n && S.t - v.at > n.ms) v.n = 0; },
    meter: 'own',
  },
  'oath-06/sorcerer': {
    cast(S, p, n, v, ab) {
      if (ab.shape === 'self' || ab.shape === 'summon') return null;
      const shape = ab.shape === 'zone' ? 'zone' : 'line', answer = v.last && v.last !== shape && S.t - v.at < n.ms;
      v.last = shape; v.at = S.t; v.n = 1;
      return answer ? { mul: n.mul, tag: 'Harmony' } : null;
    },
    tick(S, p, n, v) { if (v.n && S.t - v.at > n.ms) v.n = 0; },
    meter: 'own',
  },
  'oath-07/ninja': {
    strike(S, p, dst, h, n) {
      const m = h.tech && markOf(S, dst, p); if (!m) return null;
      const ripe = Math.min(1, (S.t - m.at) / (n.ripe * 1000)); if (ripe < .2) return null;
      unmark(dst, p); h.ripe = ripe;
      return { mul: plus(h.base, n.extra * ripe), tag: ripe === 1 ? 'Ripe Harvest' : 'Harvest' };
    },
    landed(S, p, dst, h, n) {
      if (h.ripe && h.once('mend')) heal(S, p, p, p.mhp * n.heal * h.ripe);
      if (h.cut && dst.alive && !markOf(S, dst, p)) mark(S, dst, p, n.ms);
    },
    meter: (v, n, m, S) => (m ? Math.min(n.ripe, Math.floor((S.t - m.at) / 1000)) : 0),
  },
  'oath-07/sorcerer': {
    landed(S, p, dst, h, n) {
      if (!h.tech || h.count > n.hosts) return;
      const old = markOf(S, dst, p);
      const m = old ?? mark(S, dst, p, n.sec * 1000 + 500, { sown: 0 });
      m.n = Math.min(n.max, m.n + 1); m.sown += h.base * n.share;
      if (old) return;
      const spot = { x: dst.x, z: dst.z };
      schedule(S, n.sec, { kind: 'call', src: p.id, team: p.team, dst: dst.id, fn: (S2, src) => {
        if (!src) return;
        const foe = S2.ents.get(dst.id); if (foe?.alive) { spot.x = foe.x; spot.z = foe.z; }
        if (dst.marks?.get(p.id) === m) unmark(dst, p);
        blast(S2, src, spot.x, spot.z, n.r, m.sown * (1 + n.more * (m.n - 1)), m.n > 1 ? `Bloom x${m.n}` : 'Bloom', h.ability, 4);
      } });
    },
    meter: 'mark',
  },
  'oath-08/ninja': {
    strike(S, p, dst, h, n) {
      const m = h.tech && markOf(S, dst, p); if (!m) return null;
      m.fast = S.t + n.fast; m.until = Math.max(m.until, S.t + n.fast + 1000);
      return { mul: 1, tag: h.first ? `${m.n} doses quicken` : null };
    },
    landed(S, p, dst, h, n) { if (h.cut && dst.alive) { const m = mark(S, dst, p, n.ms); m.n = Math.min(n.max, m.n + 1); sicken(S, p, dst, n, m); } },
    meter: 'mark',
  },
  'oath-08/sorcerer': {
    strike(S, p, dst, h) { h.sick = h.tech ? markOf(S, dst, p)?.n : 0; return null; },
    landed(S, p, dst, h, n) {
      if (!h.tech) return;
      if (h.sick && h.once('spread')) spread(S, p, dst, n, h.sick);
      if (dst.alive) { const m = mark(S, dst, p, n.ms); m.n = Math.min(n.max, m.n + 1); sicken(S, p, dst, n, m); }
    },
    fell(S, p, dst, n, v, m) { if (m) spread(S, p, dst, n, m.n); },
    meter: 'mark',
  },
  'oath-09/ninja': {
    strike(S, p, dst, h, n, v) { return p.hp >= p.mhp * n.above ? { mul: n.mul, tag: seldom(S, v, 'Radiance') } : null; },
    landed(S, p, dst, h, n) { if (h.tech && p.hp < p.mhp * n.above && h.once('mend')) heal(S, p, p, p.mhp * n.heal); },
  },
  'oath-09/sorcerer': {
    strike(S, p, dst, h, n) {
      return h.tech && Math.hypot(dst.x - p.x, dst.z - p.z) >= n.from ? { mul: n.mul, tag: h.first ? 'Far Light' : null } : null;
    },
  },
  'oath-10/ninja': {
    landed(S, p, dst, h, n, v) {
      if (!h.first) return;
      if (v.focus && v.focus !== dst) unmark(v.focus, p);
      v.focus = dst;
      if (!dst.alive) { v.focus = null; return; }
      const m = mark(S, dst, p, n.ms);
      m.n += h.tech ? n.tech : 1;
      if (m.n < n.full) return;
      unmark(dst, p); v.focus = null;
      for (const e of near(S, p, dst.x, dst.z, n.r + 3)) if (e !== dst) drag(S, e, dst.x, dst.z, 3);
      blast(S, p, dst.x, dst.z, n.r, n.hit, 'Collapse', h.ability);
    },
    meter: 'mark',
  },
  'oath-10/sorcerer': {
    strike(S, p, dst, h, n) {
      if (!h.tech) return null;
      if (h.cast.caught == null) {
        let c = 0; for (const e of near(S, p, dst.x, dst.z, n.r)) c += e.role === 'boss' ? n.boss : 1;
        h.cast.caught = Math.min(n.max, c); h.cast.at = { x: dst.x, z: dst.z };
      }
      return { mul: 1 + n.each * h.cast.caught, tag: h.first && h.cast.caught > 2 ? 'Well' : null };
    },
    landed(S, p, dst, h, n) { if (h.tech && dst.alive && h.cast.at) drag(S, dst, h.cast.at.x, h.cast.at.z, n.pull); },
  },
  'oath-11/ninja': {
    strike(S, p, dst, h, n, v) {
      const dx = p.x - dst.x, dz = p.z - dst.z, l = Math.hypot(dx, dz) || 1;
      const behind = (Math.sin(dst.ry ?? 0) * dx + Math.cos(dst.ry ?? 0) * dz) / l < -.35;
      const i = p.mo?.iAt ?? -1e9, slipped = S.t - i <= n.sec * 1000 && S.t - v.at > n.sec * 1000;
      if (!behind && !slipped) return null;
      if (!behind) h.spent = true;
      return { mul: n.mul, tag: behind ? seldom(S, v, 'From behind') : 'Ambush' };
    },
    landed(S, p, dst, h, n, v) { if (h.spent) v.at = S.t; },
  },
  'oath-11/sorcerer': {
    strike(S, p, dst, h, n, v) {
      if (!h.tech) return null;
      const gone = 1 - dst.hp / dst.mhp;
      return { mul: 1 + n.max * gone, tag: gone > .5 && h.first ? seldom(S, v, 'Dusk') : null };
    },
    landed(S, p, dst, h, n) { if (!dst.alive) forward(S, p, n.back); },
  },
  'oath-12/ninja': {
    strike(S, p, dst, h, n, v) {
      const lost = 1 - p.hp / p.mhp;
      return lost > .02 ? { mul: 1 + Math.min(n.max, lost), tag: lost > .35 ? seldom(S, v, 'Open Vein') : null } : null;
    },
    landed(S, p, dst, h, n) { if (h.cut && h.first && p.hp < p.mhp / 2) heal(S, p, p, h.amount * n.drink + p.mhp * .01); },
  },
  'oath-12/sorcerer': {
    cast(S, p, n, v, ab) {
      if (ab.shape === 'self' || p.hp < p.mhp * .25) return null;
      p.hp -= p.mhp * n.cost; p.youDirty = true;
      return { mul: n.mul, tag: null };
    },
    strike(S, p, dst, h) { h.bled = h.tech && !!markOf(S, dst, p); return null; },
    landed(S, p, dst, h, n) {
      if (!h.tech) return;
      if (h.bled && h.once('mend')) heal(S, p, p, p.mhp * n.back);
      if (dst.alive) mark(S, dst, p, n.ms).n = 1;
    },
    meter: 'mark',
  },
  'oath-13/ninja': {
    cast(S, p, n, v) { v.n = n.cuts; return null; },
    landed(S, p, dst, h, n, v) {
      if (!h.cut || !h.first || !v.n) return;
      v.n--;
      if (dst.alive) strikeLater(S, p, dst, .18, h.base * n.share, 'Phantom', h.ability);
    },
    meter: 'own',
  },
  'oath-13/sorcerer': {
    landed(S, p, dst, h, n, v) {
      if (!h.tech || !h.once('encore')) return;
      const last = v.last;
      v.last = { id: h.ability, base: h.base, at: S.t }; v.n = 1; v.at = S.t;
      if (last && last.id !== h.ability && S.t - last.at < n.ms && dst.alive) strikeLater(S, p, dst, .3, last.base * n.share, 'Encore', last.id);
    },
    tick(S, p, n, v) { if (v.n && S.t - v.at > n.ms) { v.n = 0; v.last = null; } },
    meter: 'own',
  },
  'oath-14/ninja': { landed(S, p, dst, h, n) { if (h.cut && h.first) forward(S, p, n.ms); } },
  'oath-14/sorcerer': {
    landed(S, p, dst, h, n) {
      if (!h.tech || !h.once('again')) return;
      const x = dst.x, z = dst.z, r = Math.min(n.most, Math.max(n.least, h.radius));
      schedule(S, n.sec, { kind: 'call', src: p.id, team: p.team, fn: (S2, src) => { if (src?.alive) blast(S2, src, x, z, r, h.base * n.share, 'Again', h.ability); } });
    },
  },
  'oath-15/ninja': {
    cast(S, p, n, v, ab) {
      if (S.t - v.at > n.ms) v.n = 0;
      v.at = S.t;
      if (v.n < n.max) { v.n++; return null; }
      v.n = 0; return { mul: n.mul, tag: 'Vent' };
    },
    strike(S, p, dst, h, n, v) { return h.cut && v.n ? { mul: 1 + v.n * n.each, tag: null } : null; },
    tick(S, p, n, v) { if (v.n && S.t - v.at > n.ms) v.n = 0; },
    meter: 'own',
  },
  'oath-15/sorcerer': {
    landed(S, p, dst, h, n, v) {
      if (!h.tech || !h.once('point') || !dst.alive) return;
      v.focus = dst.id; v.at = S.t + n.sec * 1000;
      if (v.firing) return;
      v.firing = true;
      const shot = { kind: 'call', src: p.id, team: p.team, fn: (S2, src) => {
        const foe = S2.ents.get(v.focus);
        if (!src?.alive || !foe?.alive || S2.t > v.at || !hostile(src, foe)) { v.firing = false; return; }
        dealDamage(S2, src, foe, n.hit, src.element, 'oath/spotter', { ...AFTER, tag: null });
        schedule(S2, n.every, shot);
      } };
      schedule(S, n.every, shot);
    },
  },
};
function drag(S, e, x, z, most) {
  if (e.k !== 'm' || e.role === 'boss' || e.own) return;
  const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz);
  if (l > .8) S.pushEnt(e, dx / l * Math.min(most, l - .6), dz / l * Math.min(most, l - .6));
}
function forward(S, p, ms) {
  for (let i = 1; i < p.cds.length; i++) if (p.cds[i] > S.t) p.cds[i] = Math.max(S.t, p.cds[i] - ms);
  p.youDirty = true;
}

/** Fields of a rule that count double while the Oath is spoken aloud (mastery: spoken, unbroken). */
const TWICE = new Set(['each', 'extra', 'hit', 'lone', 'share', 'blast', 'heal', 'back', 'drink', 'shield']);
const loud = new Map();
function doubled(n) {
  let out = loud.get(n);
  if (!out) {
    out = {};
    for (const [k, v] of Object.entries(n)) out[k] = TWICE.has(k) || (k === 'max' && v <= 1) || (k === 'ms' && v < 1000) ? v * 2 : k === 'mul' ? 2 * v - 1 : v;
    loud.set(n, out);
  }
  return out;
}
/** The Oath's rule counts double for a while. */
export function speak(S, p, ms) { const v = held(p); v.loud = Math.max(v.loud ?? 0, S.t + ms); S.evTo(p, { type: 'vow', id: p.id, ms }); }
const has = (p, perk) => !!p.mastery?.perks?.[perk];

/** A technique leaves the hand: the first tier's choice. */
function tierOne(S, p, ab, slot, v) {
  if (has(p, 'answer')) v.answer = S.t + 6000;
  else if (has(p, 'slipstream') && ab.shape !== 'self') {
    const i = p.mo?.iAt ?? -1e9;
    if (S.t - i > 3000 || v.slid === i) return;
    v.slid = i;
    p.mp = Math.min(p.mmp, p.mp + (ab.mana ?? 0));
    if (p.cds[slot] > S.t) p.cds[slot] -= (p.cds[slot] - S.t) * .25;
    p.youDirty = true;
  }
}
/** A blow has landed: the choices that watch for it. */
function choices(S, p, dst, h, v) {
  if (h.cut && h.first && v.answer > S.t && has(p, 'answer')) { v.answer = 0; if (dst.alive) strikeLater(S, p, dst, .14, h.base, 'Answering Cut', h.ability); }
  if (h.tech && dst.alive && has(p, 'threefold')) {
    const all = (dst.proof ??= new Map()); let m = all.get(p.id);
    if (!m || m.until < S.t) all.set(p.id, m = { ids: new Set() });
    m.until = S.t + 10000; m.ids.add(h.ability);
    if (m.ids.size >= 3) { all.delete(p.id); applyStatus(S, dst, 'expose', 6, .15, p); h.proof = true; }
  }
  if (dst.alive) return;
  if (h.tech && has(p, 'clean') && S.t - (v.clean ?? -1e9) >= 8000) {
    const slot = p.hotbar.findIndex((a, i) => i > 0 && a.id === h.ability);
    if (slot > 0) { v.clean = S.t; p.cds[slot] = S.t; p.youDirty = true; }
  }
  if (has(p, 'unbroken')) speak(S, p, 4000);
}

const ruleOf = (p) => (p?.k === 'p' && p.hotbar ? RULES[`${p.oath}/${p.cls}`] : null);
const numbers = (p, S) => { const n = identityOf(p.oath, p.cls).n; return p.vow?.loud > S.t ? doubled(n) : n; };

/** A hero releases a technique. Returns the object every blow of that cast carries: { mul, tag, ... }. */
export function identityCast(S, p, ab, slot) {
  if (slot < 1 || p?.k !== 'p') return null;
  const r = ruleOf(p); if (!r) return null;
  const worth = pay(S, p, ab, slot);
  if (p.mastery) tierOne(S, p, ab, slot, held(p));
  const out = r.cast?.(S, p, numbers(p, S), held(p), ab);
  if (r.cast) p.youDirty = true;
  return { tag: null, ...out, mul: (out?.mul ?? 1) * worth, hits: 0, done: null, radius: ab.radius ?? 0 };
}

/** Before a hero's own blow lands: { mul, tag, h } or null when no rule speaks. */
export function identityStrike(S, p, dst, ability, base, cast) {
  const r = ruleOf(p); if (!r || !(base > 0) || typeof ability !== 'string') return null;
  const cut = ability.startsWith('basic/'), tech = !cut && !!cast;
  if (!cut && !tech) return null;
  const v = held(p);
  let first;
  if (tech) first = cast.hits++ === 0; else { first = v.cutT !== S.t; v.cutT = S.t; }
  const c = cast ?? {};
  const h = { cut, tech, base, ability, first, cast: c, count: c.hits ?? 1, radius: c.radius ?? 0,
    once: (key) => { c.done ??= {}; if (c.done[key]) return false; return c.done[key] = true; } };
  const s = r.strike?.(S, p, dst, h, numbers(p, S), v);
  return { mul: s?.mul ?? 1, tag: s?.tag ?? (first ? cast?.tag : null) ?? null, h, r, v };
}
/** After it landed. */
export function identityLanded(S, p, dst, k, amount) {
  k.h.amount = amount; if (k.h.cut && k.h.first) fed(p);
  k.r.landed?.(S, p, dst, k.h, numbers(p, S), k.v);
  if (p.mastery) choices(S, p, dst, k.h, k.v);
  if (k.r.meter) p.youDirty = true;
}
/** A creature fell: every hero whose mark it still carried may have something to say. */
export function identityFell(S, dst) {
  if (!dst.marks) return;
  for (const [pid, m] of dst.marks) {
    const p = S.players.get(pid), r = ruleOf(p);
    if (m.until > S.t) r?.fell?.(S, p, dst, numbers(p, S), held(p), m);
  }
  dst.marks = null;
}

export function tick(S, dt) {
  for (const p of S.players.values()) { const r = ruleOf(p); if (r?.tick && p.alive) r.tick(S, p, numbers(p, S), held(p), dt); }
}

function level(S, p) {
  const r = ruleOf(p); if (!r?.meter) return 0;
  const n = numbers(p, S), v = held(p);
  if (r.meter === 'own') return Math.floor(v.n);
  const foe = p.tgt ? S.ents.get(p.tgt) : null, m = foe?.alive ? markOf(S, foe, p) : null;
  return r.meter === 'mark' ? m?.n ?? 0 : r.meter(v, n, m, S);
}
/** `you.identity`: how much of the held thing there is, out of how much. */
export function view(p, S) {
  const m = identityOf(p.oath, p.cls)?.meter;
  return m ? { label: m[0], n: level(S, p), max: m[1] } : null;
}
export const sig = (p, S) => level(S, p);
