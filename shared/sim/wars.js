// Matches over ground that can be held: the castle siege, the node war and the three-way war (shared/wars.js: the grounds
// and their rules). One match a ground at a time; the realm owns sides, score, clocks, stock and the settlement.
//
// Contract
//   message  {t:'war', op:'join'|'ready'|'leave'|'aim'|'look'|'watch'|'work', id:ground, n:side, pledge, practice, option}
//   entity   k 'o', pub {obj:'war', sub:'board'|'gate'|'wall'|'engine'|'store'|'depot'|'node'|'banner'|'heart', f:ground, stage, hp 0..100, side, n}
//   you.wars {grounds:[...], match|null, watch|null, won, fought}   see view()
//   event    {type:'war', op, f, ...}: 'call' 'phase' 'act' 'shot' 'hit' 'breach' 'take' 'load' 'wave' 'end'; 'book' (answer to 'look': past results, seasons, own record)
//   ledger   {leases:{ground:{...}}, owed:[receipt], past:[result], seasons:[{n, f:{ground:{m, by:{holder:wins}}}}], n}   kept with the world (sim.wars()); offline in the hero's own save
//
// Nobody enters a match without asking. Whoever did not is never a target here, and every door is open to them.
// A reward is a receipt with an id. It is paid when the hero's save takes that id, and a save takes an id once.
import { OATHS, OATH_BY_ID, CLASSES, xpForLevel, wildXp } from '../oaths.js';
import { GROUNDS, GROUND_BY_ID, LIVE, NODE, PHASES, STAKES, STANDING, WALLS, WARS, WORK, WORKS, groundAt, payFor, ranking, seasonOf, sheltered, stageOf, standingShift, walled, wayPoint } from '../wars.js';
import { opens, UNLOCK_BY_ID } from '../unlocks.js';
import { schedule, dealDamage, hostile, isStunned, creditOf } from './combat.js';
import { allow, give, makeObject, spend } from './wilds.js';
import { dismount } from './motion.js';
import { masteryEvent } from './rifts.js';
import { recruit, walk, strike } from './bots.js';
import { clamp, q2 } from './util.js';
import { landOk } from './world.js';

export const id = 'wars';
const BEAT = 250, REACH = 4.6, TAU = Math.PI * 2;
const ACTS = { crew: 2600, mend: 4200, patch: 5000, break: 5000 };
const ENGINE = { reload: 7000, flight: 2600, force: 34, broken: 25000, blast: 4.5 };
const MEND = .14, MEND_CAP = .42; // share of a piece one load sets right, and the most that may be set right in one assault
const BLOW = 1.05; // one point of force (property.js) against gate and wall
const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const wall = (S, t = S.t) => Math.round(S.wall0 + t);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// ------------------------------------------------------------------------------------------------ the world's side
export function init(S, opts) {
  const ledger = soundLedger(opts.wars);
  S.wars = { ledger, grounds: new Map(), rev: 1, shared: opts.wars !== undefined, changed: opts.onWars ?? null };
  for (const g of GROUNDS) {
    const f = { g, match: null, restUntil: 0, parts: new Map(), list: [] };
    const put = (sub, key, name, x, z, pub = {}, ry = 0) => {
      const e = makeObject(S, { id: `war-${g.id}-${key}`, name, oath: g.oath, x: g.x + x, z: g.z + z, ry, radius: 1.2, pub: { obj: 'war', sub, f: g.id, oath: g.oath, ...pub } });
      e.war = { f, sub, key }; f.parts.set(key, e); f.list.push(e); return e;
    };
    const [bx, bz] = g.heart ? [20, 30] : [g.rallies[0][0][0] * .82 + 9, g.rallies[0][0][1] * .82 + 9];
    put('board', 'board', `${g.name}: the muster stone`, bx, bz);
    put('banner', 'banner', g.name, g.heart ? g.heart.x : g.nodes.length > 3 ? 7 : 0, g.heart ? g.heart.z - 11 : g.nodes.length > 3 ? 7 : -11, { side: null, holder: null });
    for (const w of WALLS[g.id]) if (g.pieces?.[w.kind]) put(w.kind, w.kind, w.kind === 'gate' ? 'the gate' : 'the cracked wall', (w.ax + w.bx) / 2 - g.x, (w.az + w.bz) / 2 - g.z, { stage: 'open', hp: 100 }, w.turn);
    if (g.heart) put('heart', 'heart', 'the hourglass', g.heart.x, g.heart.z, { side: null, hp: 0 });
    if (g.engine) put('engine', 'engine', 'the trebuchet', ...g.engine, { stage: 'idle', n: 0 }, Math.PI);
    (g.stores ?? []).forEach(([x, z], i) => put('store', `store${i}`, i ? 'the mason’s yard' : 'the stone pile', x, z, { side: i, n: 0 }));
    (g.depots ?? []).forEach(([x, z], i) => put('depot', `depot${i}`, 'a supply cart', x, z, { side: g.depotOf?.[i] ?? null, n: 0 }));
    for (const n of g.nodes ?? []) put('node', n.id, n.name, n.x, n.z, { side: null, hp: 0, own: n.own ?? null });
    S.wars.grounds.set(g.id, f);
    hang(S, f);
  }
  // Two doors into this module for code that must not import it back.
  S.warBlow = (src, x, z, reach, force, covers, once) => blow(S, src, x, z, reach, force, covers, once);
  S.warThink = (b, dt) => think(S, b, dt);
  S.warFell = (p, killer) => fell(S, p, killer);
  S.warWork = (id, x, z) => worked(S, id, x, z);
}
function soundLedger(raw) {
  const out = { leases: {}, owed: [], past: [], seasons: [], n: 0 };
  if (!raw || typeof raw !== 'object') return out;
  out.n = Number.isInteger(raw.n) && raw.n >= 0 ? raw.n : 0;
  for (const g of GROUNDS) { const l = raw.leases && own(raw.leases, g.id) ? soundLease(raw.leases[g.id], g.id) : null; if (l) out.leases[g.id] = l; }
  if (Array.isArray(raw.owed)) out.owed = raw.owed.filter((r) => r && typeof r.id === 'string' && typeof r.token === 'string' && own(GROUND_BY_ID, r.f) && ['won', 'draw', 'lost'].includes(r.result) && isNum(r.deed)).slice(-64);
  return Object.assign(out, soundBook(raw));
}
const PAST = 24, SEASONS = 3, NAMES = 16, words = (v, n = 60) => String(v ?? '').slice(0, n), whole = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
/** The part of the ledger that is only there to be read. */
function soundBook(raw) {
  const past = (Array.isArray(raw?.past) ? raw.past : []).filter((r) => r && typeof r === 'object' && own(GROUND_BY_ID, r.f) && isNum(r.at) && Number.isInteger(r.winner)).slice(-PAST)
    .map((r) => ({ f: r.f, at: r.at, season: whole(r.season), winner: clamp(r.winner, -1, 2), holder: r.holder ? words(r.holder) : null }));
  const seasons = (Array.isArray(raw?.seasons) ? raw.seasons : []).filter((s) => s && Number.isInteger(s.n) && s.f && typeof s.f === 'object').slice(-SEASONS)
    .map((s) => ({ n: s.n, f: Object.fromEntries(GROUNDS.filter((g) => own(s.f, g.id) && s.f[g.id]?.by && typeof s.f[g.id].by === 'object').map((g) => [g.id, { m: whole(s.f[g.id].m), by: Object.fromEntries(Object.entries(s.f[g.id].by).slice(0, NAMES).map(([k, v]) => [words(k, 40), whole(v)])) }])) }));
  return { past, seasons };
}
function write(L, f, now, winner, holder, lead) {
  const n = seasonOf(now); L.past.push({ f, at: now, season: n, winner, holder }); if (L.past.length > PAST) L.past.shift();
  let s = L.seasons.find((q) => q.n === n); if (!s) { L.seasons.push(s = { n, f: {} }); if (L.seasons.length > SEASONS) L.seasons.shift(); }
  const b = s.f[f] ??= { m: 0, by: {} }; b.m++;
  if (lead && (own(b.by, lead) || Object.keys(b.by).length < NAMES)) b.by[lead] = (own(b.by, lead) ? b.by[lead] : 0) + 1;
}
function soundLease(l, f) {
  if (!l || typeof l !== 'object' || typeof l.id !== 'string' || !isNum(l.from) || !isNum(l.until) || !Array.isArray(l.tokens)) return null;
  return { id: l.id.slice(0, 64), f, season: Number.isInteger(l.season) ? l.season : 0, n: Number.isInteger(l.n) ? l.n : 0, from: l.from, until: Math.min(l.until, l.from + WARS.leaseMs),
    oath: OATH_BY_ID[l.oath] ? l.oath : 'oath-09', holder: String(l.holder ?? 'Someone').slice(0, 60), tokens: l.tokens.filter((t) => typeof t === 'string').slice(0, 16), work: WORKS.some((k) => k.id === l.work) ? l.work : null };
}
/** What the world keeps between runs. */
export const warLedger = (S) => S.wars.ledger;
const leaseOf = (S, f) => { const l = S.wars.ledger.leases[f.g.id]; return l && l.until > wall(S) ? l : null; };
function hang(S, f) {
  const l = leaseOf(S, f), b = f.parts.get('banner');
  const holder = l?.holder ?? null, oath = l?.oath ?? null;
  if (b.pub.holder === holder && b.pub.colours === oath) return;
  Object.assign(b.pub, { holder, colours: oath }); S.republish(b);
}
function kept(S) { S.wars.rev++; for (const p of S.players.values()) if (!p.bot) p.youDirty = true; S.wars.changed?.(); }

// ------------------------------------------------------------------------------------------------ the hero's side
export function join(S, p, saved) {
  const r = saved?.wars && typeof saved.wars === 'object' ? saved.wars : {};
  const w = p.wars = {
    paid: Array.isArray(r.paid) ? r.paid.filter((x) => typeof x === 'string').slice(-40) : [], won: whole(r.won), fought: whole(r.fought),
    day: r.day && typeof r.day === 'object' && Number.isInteger(r.day.d) ? { d: r.day.d, n: whole(r.day.n) } : { d: 0, n: 0 }, lease: null,
    pledge: r.pledge && typeof r.pledge.id === 'string' && ['stone', 'timber'].includes(r.pledge.kind) && whole(r.pledge.n) ? { id: r.pledge.id, kind: r.pledge.kind, n: Math.min(WARS.pledgeMax * WARS.perPledge, r.pledge.n) } : null,
    back: r.back && isNum(r.back.x) && isNum(r.back.z) ? { x: r.back.x, z: r.back.z } : null,
    standing: isNum(r.standing) ? clamp(Math.round(r.standing), STANDING.min, STANDING.max) : STANDING.start, drawn: whole(r.drawn), best: Math.min(200, whole(r.best)),
    by: Object.fromEntries(GROUNDS.map((g) => { const b = r.by && typeof r.by === 'object' && own(r.by, g.id) && Array.isArray(r.by[g.id]) ? r.by[g.id] : []; return [g.id, [whole(b[0]), whole(b[1])]]; })),
    season: r.season && Number.isInteger(r.season.n) ? { n: r.season.n, fought: whole(r.season.fought), won: whole(r.season.won) } : { n: 0, fought: 0, won: 0 },
    book: S.wars.shared ? null : S.wars.ledger, // alone, the book travels in the hero's save
  };
  p.warWatch = null;
  if (!S.wars.shared && r.book && !S.wars.ledger.past.length) Object.assign(S.wars.ledger, soundBook(r.book));
  // Alone, the hero's own save is the world's memory: what they hold is set back where the world has nothing newer.
  const l = !S.wars.shared && r.lease && own(GROUND_BY_ID, r.lease.f) ? soundLease(r.lease, r.lease.f) : null;
  if (l && l.until > wall(S) && !S.wars.ledger.leases[l.f]) { l.tokens = [p.token]; S.wars.ledger.leases[l.f] = l; hang(S, S.wars.grounds.get(l.f)); S.wars.rev++; }
  const m = matchOf(S, p.token);
  if (m) return sit(S, p, m);
  refund(S, p); // the match ended, or the world restarted under it
  if (w.back) { if (groundAt(p.x, p.z, 30)) { p.x = w.back.x; p.z = w.back.z; p.y = S.groundY(p.x, p.z); } w.back = null; p.saveDirty = true; }
  for (const o of S.wars.ledger.owed.filter((o) => o.token === p.token)) schedule(S, 1.5, { kind: 'call', src: p.id, team: p.team, fn: () => { if (S.players.get(p.id) === p) pay(S, p, o); } });
}
export function save(p) {
  const w = p.wars, held = w.lease;
  return { paid: w.paid, won: w.won, fought: w.fought, drawn: w.drawn, best: w.best, standing: w.standing, by: w.by, season: w.season, day: w.day, ...(w.book?.past.length && { book: { past: w.book.past, seasons: w.book.seasons } }), ...(w.pledge && { pledge: w.pledge }), ...(w.back && { back: w.back }), ...(held && { lease: held }) };
}
function matchOf(S, token) { for (const f of S.wars.grounds.values()) { const s = f.match?.seats.get(token); if (s && !s.gone) return f.match; } return null; }
export function leave(S, p) {
  p.warWatch = null;
  const m = matchOf(S, p.token), s = m?.seats.get(p.token); if (!s) return;
  if (m.phase === 'registration') return drop(S, m, s);
  spill(S, p); s.pid = null; s.away = S.t; p.match = null; m.rev++;
}
/** A hero who was cut off finds their place, and their own side, kept. */
function sit(S, p, m) {
  const s = m.seats.get(p.token); s.pid = p.id; s.away = 0;
  p.match = m.phase === 'registration' ? null : { id: m.id, f: m.f.g.id, side: s.side };
  if (p.match) { const at = rally(S, m, s.side); p.x = at.x; p.z = at.z; p.y = S.groundY(at.x, at.z); }
  trim(S, m); m.rev++;
}

export const price = (S, p, n) => { let k = 1; for (const g of GROUNDS) if (g.between.includes(n.oath)) { const l = leaseOf(S, S.wars.grounds.get(g.id)); if (l) k = Math.min(k, l.tokens.includes(p.token) ? WARS.discount : workOf(l) === 'stalls' ? WORK.stalls : 1); } return k; };
const workOf = (l) => l.work ?? WORKS[0].id;
/** Is this work done for everybody at this place? Read by gathering (wilds.js) and the road (roads.js). */
function worked(S, id, x, z) {
  for (const g of GROUNDS) if ((g.x - x) ** 2 + (g.z - z) ** 2 < WORK.reach ** 2) { const l = leaseOf(S, S.wars.grounds.get(g.id)); if (l && workOf(l) === id) return true; }
  return false;
}
export const sig = (p, S) => { const m = p.wars && (p.match || p.warWatch ? S.wars.grounds.get(p.match?.f ?? p.warWatch)?.match : null); return `${S.wars.rev}|${m ? m.rev : ''}|${p.wars?.fought}`; };
export function view(p, S) {
  const grounds = [];
  for (const f of S.wars.grounds.values()) {
    const m = f.match, l = leaseOf(S, f);
    grounds.push({ id: f.g.id, phase: m?.phase ?? null, until: m ? wall(S, m.until) : null, rest: f.restUntil > S.t ? wall(S, f.restUntil) : null, practice: !!m?.practice,
      seats: m ? [...m.seats.values()].filter((s) => !s.gone).map((s) => ({ name: s.name, side: s.side, ready: s.ready, me: s.token === p.token })) : [],
      lease: l ? { holder: l.holder, until: l.until, oath: l.oath, mine: l.tokens.includes(p.token), work: workOf(l), pick: !l.work && l.tokens[0] === p.token } : null });
  }
  return { grounds, match: p.match ? matchView(S, p) : null, watch: p.warWatch && S.wars.grounds.get(p.warWatch).match ? openView(S, S.wars.grounds.get(p.warWatch).match) : null, won: p.wars.won, fought: p.wars.fought, full: today(S, p) < WARS.fullPay, open: opens('wars', p.lvl) };
}
/** What anybody may see of a match: the score, the clock and the walls. No names, no supplies, nothing either side would hide. */
function openView(S, m) {
  return {
    f: m.f.g.id, side: null, phase: m.phase, until: wall(S, m.until), practice: m.practice, over: m.over, hold: m.g.heart ? q2(m.hold) : null, need: m.g.heart?.needS ?? null,
    sides: m.sides.map((x) => ({ score: Math.floor(x.score), up: x.up, all: x.all, held: x.held })), pieces: m.pieces && Object.fromEntries(Object.entries(m.pieces).map(([k, v]) => [k, { hp: Math.ceil(v.hp / v.max * 100), stage: v.stage }])),
    result: m.result && { winner: m.result.winner, why: m.result.why },
  };
}
function matchView(S, p) {
  const m = S.wars.grounds.get(p.match.f).match, s = m.seats.get(p.token), me = s.side;
  return {
    id: m.id, f: m.f.g.id, side: me, phase: m.phase, until: wall(S, m.until), practice: m.practice, over: m.over, eyes: m.eyes ?? 0,
    sides: m.sides.map((x) => ({ score: Math.floor(x.score), up: x.up, all: x.all, stock: x.stock ?? null, held: x.held })),
    hold: m.g.heart ? q2(m.hold) : null, need: m.g.heart?.needS ?? null, pieces: m.pieces && Object.fromEntries(Object.entries(m.pieces).map(([k, v]) => [k, { hp: Math.ceil(v.hp / v.max * 100), stage: v.stage, left: Math.max(0, Math.round((MEND_CAP - v.mended) / MEND)) }])),
    aim: m.aim ?? null, load: !!p.warLoad, deed: Math.round(s.deed), wave: p.alive ? null : wall(S, m.sides[me].wave), fallback: !!m.sides[me].fallback,
    act: p.warAct ? { kind: p.warAct.kind, until: wall(S, p.warAct.until), ms: ACTS[p.warAct.kind] } : null, shield: p.warShield > S.t, result: m.result && { winner: m.result.winner, why: m.result.why },
  };
}

// ------------------------------------------------------------------------------------------------ signing up
export const messages = {
  war(S, p, msg) {
    if (!allow(S, p)) return;
    const f = typeof msg.id === 'string' && own(GROUND_BY_ID, msg.id) ? S.wars.grounds.get(msg.id) : null;
    switch (msg.op) {
      case 'look': p.sentSystems && delete p.sentSystems.wars; p.youDirty = true; return S.evTo(p, book(S, p));
      case 'watch': if (f) watch(S, p, f); return;
      case 'work': if (f) pick(S, p, f, msg.option); return;
      case 'join': if (f) enlist(S, p, f, msg); return;
      case 'ready': { const m = matchOf(S, p.token), s = m?.seats.get(p.token); if (s && m.phase === 'registration') { s.ready = true; m.rev++; S.wars.rev++; dirty(S); } return; }
      case 'leave': return p.warWatch ? unwatch(S, p) : withdraw(S, p);
      case 'aim': { const m = live(S, p); if (m?.pieces && p.match.side === 0 && own(m.pieces, String(msg.option)) && m.pieces[msg.option].stage !== 'breached') { m.aim = msg.option; m.rev++; } return; }
      default:
    }
  },
};
function book(S, p) {
  const L = S.wars.ledger, w = p.wars, n = seasonOf(wall(S));
  return { type: 'war', op: 'book', season: n, ends: (n + 1) * WARS.seasonMs, past: L.past.slice(-8).reverse(), seasons: [...L.seasons].reverse(),
    me: { standing: w.standing, fought: w.fought, won: w.won, drawn: w.drawn, best: w.best, by: w.by, season: w.season.n === n ? w.season : { n, fought: 0, won: 0 } } };
}
/** The one who did most for the winners picks what the lease does for everybody, once. */
function pick(S, p, f, k) {
  const l = leaseOf(S, f); if (!l || l.tokens[0] !== p.token || !WORKS.some((q) => q.id === k)) return;
  if (l.work) return S.sysTo(p, 'The work is chosen already.');
  l.work = k; p.saveDirty = true; kept(S); S.evTo(p, book(S, p));
  S.system(`${p.name} has chosen for ${f.g.name}: ${WORKS.find((q) => q.id === k).name.toLowerCase()}.`);
}
// ---------- looking on: from a place outside the ring, where nobody can touch the match or be touched by it
/** A spot on the rim, on dry ground, as far from any camp and creature as the rim allows. */
function lookout(S, f) {
  const { g } = f; if (f.look) return f.look;
  let best = { x: g.x, z: g.z + g.r + 9 }, bd = -1;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU, x = g.x + Math.sin(a) * (g.r + 9), z = g.z + Math.cos(a) * (g.r + 9); if (landOk(x, z) == null) continue;
    let d = 1e9; for (const c of S.camps) d = Math.min(d, Math.hypot(c.x - x, c.z - z)); for (const c of S.mobs) { const h = c.home ?? c; d = Math.min(d, Math.hypot(h.x - x, h.z - z)); }
    if (d > bd) { bd = d; best = { x, z, clear: d }; }
  }
  return (f.look = best);
}
function watch(S, p, f) {
  const m = f.match, no = refusal(S, p); if (p.warWatch || matchOf(S, p.token)) return;
  if (no) return S.sysTo(p, no);
  if (!m || m.phase === 'registration' || m.over) return S.sysTo(p, 'There is no match to watch there now.');
  if (p.mount) dismount(S, p, 'war'); if (p.casting) S.interrupt(p, 'travel');
  p.wars.back = { x: q2(p.x), z: q2(p.z) }; p.warWatch = f.g.id;
  const at = lookout(S, f); S.place(p, at.x, at.z, 'travel'); p.ry = Math.atan2(f.g.x - p.x, f.g.z - p.z); p.youDirty = p.saveDirty = true;
  S.sysTo(p, `You look on at ${f.g.name}. Both sides can see how many are watching.`);
}
function unwatch(S, p, home = true) {
  const b = p.wars.back; p.warWatch = null; p.wars.back = null; if (home && b) S.place(p, b.x, b.z, 'travel'); p.youDirty = p.saveDirty = true;
}
const dirty = (S) => { for (const q of S.players.values()) if (!q.bot) q.youDirty = true; };
const live = (S, p) => { const m = p.match ? S.wars.grounds.get(p.match.f)?.match : null; return m && m.id === p.match.id ? m : null; };
function refusal(S, p) {
  if (!opens('wars', p.lvl)) return `The war grounds open at level ${UNLOCK_BY_ID.wars.level}.`;
  if (!p.alive) return 'Get up first.';
  if (p.duel) return 'Finish your duel first.';
  if (p.trade) return 'Finish your trade first.';
  if (p.combatUntil > S.t || p.storyFightUntil > S.t) return 'You cannot sign up in the middle of a fight.';
  return null;
}
function enlist(S, p, f, msg) {
  const { g } = f, now = matchOf(S, p.token), no = refusal(S, p);
  if (no) return S.sysTo(p, no);
  if (now && now.f !== f) return S.sysTo(p, `You are already signed up at ${now.g.name}.`);
  let m = f.match;
  const side = Number.isInteger(msg.n) && msg.n >= 0 && msg.n < g.sides.length ? msg.n : null;
  if (side == null) return S.sysTo(p, 'Choose a side.');
  if (p.warWatch) unwatch(S, p);
  if (!m) {
    if (f.restUntil > S.t) return S.sysTo(p, `${g.name} is being set right. Try again in ${Math.ceil((f.restUntil - S.t) / 1000)} s.`);
    m = f.match = {
      id: `${g.id}-${wall(S).toString(36)}-${++S.wars.ledger.n}`, f, g, phase: 'registration', until: S.t + WARS.registerMs, practice: msg.practice === true, rev: 1, over: false,
      seats: new Map(), bots: [], settled: false, result: null, hold: 0, lvl: p.lvl, at: 0, beat: 0, emptyAt: 0,
      sides: g.sides.map((_, i) => ({ score: 0, held: 0, at: Infinity, up: 0, all: 0, wave: 0, fallback: false, stock: g.stock ? g.stock[i] : null, used: 0, pledged: 0 })),
    };
    if (!m.practice) S.system(`The muster bell rings at ${g.name}: ${g.title.toLowerCase()}. Whoever wishes may sign up under War grounds.`);
  }
  const was = m.seats.get(p.token), others = [...m.seats.values()].filter((s) => !s.gone && s.token !== p.token && s.side === side).length;
  if (m.phase !== 'registration') {
    // Late, or back again. Whoever fought for a side before may only fight for that side.
    if (!LIVE.has(m.phase)) return S.sysTo(p, 'This match is over. The next one opens soon.');
    if (was && was.side !== side) return S.sysTo(p, `You already stood with the ${g.sides[was.side]} in this match.`);
  }
  if (others >= g.team) return S.sysTo(p, 'That side is full.');
  const s = was ?? { token: p.token, name: p.name, oath: p.oath, deed: 0, downs: 0 };
  if (was) unpledge(S, m, s, p);
  Object.assign(s, { side, pid: p.id, ready: false, gone: false, away: 0 });
  m.seats.set(p.token, s);
  if (!m.practice && m.phase === 'registration') pledge(S, m, s, p, msg.pledge);
  if (m.phase !== 'registration') { bring(S, p, m); trim(S, m); }
  m.rev++; S.wars.rev++; dirty(S);
  S.sysTo(p, m.phase === 'registration' ? `You stand with the ${g.sides[side]} at ${g.name}. ${m.practice ? 'This is practice: nothing is won or lost.' : STAKES.leave}` : `You join the ${g.sides[side]}.`);
}
/** Supplies are only ever a hero's own, and come back unless they were used. */
function pledge(S, m, s, p, n) {
  const loads = Number.isInteger(n) ? clamp(n, 0, WARS.pledgeMax) : 0, kind = s.side === 0 && m.g.heart ? 'stone' : 'timber';
  if (!loads || !m.g.stock) return;
  if (!spend(p, { [kind]: loads * WARS.perPledge })) return S.sysTo(p, `You do not carry ${loads * WARS.perPledge} ${kind}. Nothing was pledged.`);
  p.wars.pledge = { id: m.id, kind, n: loads * WARS.perPledge }; s.loads = loads; m.sides[s.side].stock += loads; m.sides[s.side].pledged += loads;
  p.saveDirty = true; S.persist(p);
}
function unpledge(S, m, s, p) {
  if (!s.loads) return;
  m.sides[s.side].stock -= s.loads; m.sides[s.side].pledged -= s.loads; s.loads = 0; refund(S, p);
}
function refund(S, p, share = 1) {
  const g = p.wars.pledge; if (!g) return;
  const here = S.players.get(p.id) === p; // a save still being read is written once it is whole
  p.wars.pledge = null; const n = Math.floor(g.n * share); if (n > 0) { give(S, p, g.kind, n); S.sysTo(p, `${n} ${g.kind} of your pledge comes back to you.`); }
  p.saveDirty = true; if (here) S.persist(p);
}
function drop(S, m, s) { // out of the list before anything began
  const p = s.pid && S.players.get(s.pid); if (p) unpledge(S, m, s, p); else if (s.loads) { m.sides[s.side].stock -= s.loads; m.sides[s.side].pledged -= s.loads; }
  m.seats.delete(s.token);
  if (!m.seats.size) { m.f.match = null; }
  S.wars.rev++; dirty(S);
}
export function withdraw(S, p, home = true) {
  const m = matchOf(S, p.token), s = m?.seats.get(p.token); if (!m) return;
  if (m.phase === 'registration') { drop(S, m, s); return S.sysTo(p, 'You take your name off the stone.'); }
  spill(S, p); s.gone = true; s.pid = null;
  const side = m.sides[s.side], left = Math.max(0, side.stock ?? 0), share = s.loads ? Math.min(1, left / Math.max(1, side.pledged)) : 1;
  if (s.loads) { side.stock -= Math.min(left, s.loads); side.pledged -= s.loads; s.loads = 0; }
  refund(S, p, share); release(S, p, home);
  S.sysTo(p, m.over ? 'You leave the war ground.' : 'You withdraw. Nothing is taken from you, and a friendly blade takes your place.');
  m.rev++; S.wars.rev++; dirty(S);
}
function release(S, p, home) {
  const back = p.wars?.back; p.match = null; p.warAct = null; p.warLoad = false; p.warShield = 0;
  if (!p.alive) { p.alive = true; p.hp = p.mhp; p.mp = p.mmp; p.anim = 'idle'; }
  p.combatUntil = 0; p.pvpCombatUntil = 0; p.lastPvpAttacker = null;
  if (p.wars) p.wars.back = null;
  if (home && back) S.place(p, back.x, back.z, 'travel');
  p.youDirty = true; p.saveDirty = true;
}
function bring(S, p, m) {
  const s = m.seats.get(p.token), at = rally(S, m, s.side); s.standing = p.wars.standing;
  p.wars.back = { x: q2(p.x), z: q2(p.z) };
  if (p.mount) dismount(S, p, 'war'); if (p.casting) S.interrupt(p, 'travel');
  p.match = { id: m.id, f: m.g.id, side: s.side }; p.warLoad = false; p.warAct = null; p.warShield = 0;
  p.hp = p.mhp; p.mp = p.mmp;
  S.place(p, at.x, at.z, 'travel'); p.ry = Math.atan2(m.g.x - p.x, m.g.z - p.z); p.saveDirty = true;
}
function rally(S, m, side) {
  const [x, z] = m.g.rallies[side][m.sides[side].fallback ? 1 : 0], a = S.rng() * TAU, r = 1 + S.rng() * 4;
  return { x: m.g.x + x + Math.cos(a) * r, z: m.g.z + z + Math.sin(a) * r };
}

// ------------------------------------------------------------------------------------------------ the phases
const humans = (S, m) => [...m.seats.values()].filter((s) => !s.gone && s.pid && S.players.has(s.pid));
const fighters = (S, m) => [...humans(S, m).map((s) => S.players.get(s.pid)), ...m.bots.map((b) => S.players.get(b)).filter(Boolean)];
function phase(S, m, name, ms) {
  m.phase = name; m.until = S.t + ms; m.rev++; S.wars.rev++; dirty(S);
  for (const s of humans(S, m)) S.evTo(S.players.get(s.pid), { type: 'war', op: 'phase', f: m.g.id, phase: name, until: wall(S, m.until), side: s.side });
}
function muster(S, m) {
  m.lvl = Math.round(humans(S, m).reduce((n, s) => n + S.players.get(s.pid).lvl, 0) / Math.max(1, humans(S, m).length));
  for (const s of [...m.seats.values()]) { const p = s.pid && S.players.get(s.pid); if (!p || refusal(S, p)) { if (p) S.sysTo(p, `The muster left without you: ${refusal(S, p)}`); drop(S, m, s); } }
  if (!m.seats.size) return;
  for (const s of m.seats.values()) bring(S, S.players.get(s.pid), m);
  for (const [k, def] of Object.entries(m.g.pieces ?? {})) (m.pieces ??= {})[k] = { hp: def.hp, max: def.hp, stage: 'intact', mended: 0 };
  if (m.g.engine) Object.assign(m, { aim: 'gate', engine: { ready: 0, broken: 0 } });
  if (m.g.depots) m.depots = m.g.depots.map(() => m.g.depotLoads);
  if (m.g.nodes) m.nodes = m.g.nodes.map((n) => ({ ...n, side: -1, who: -1, t: 0 }));
  fill(S, m); show(S, m);
  phase(S, m, PHASES[m.g.mode][1], WARS.musterMs);
}
/** Empty places are taken by adventurers of the same level as the heroes who came. */
function fill(S, m) {
  for (let side = 0; side < m.sides.length; side++) {
    let n = count(S, m, side);
    while (n < m.g.team) { const at = rally(S, m, side), b = recruit(S, m.lvl, m.g.between[side % 2], at.x, at.z); b.match = { id: m.id, f: m.g.id, side }; b.post = n; b.warShield = 0; m.bots.push(b.id); n++; }
  }
}
const count = (S, m, side) => [...m.seats.values()].filter((s) => !s.gone && s.side === side && (s.pid || S.t - s.away < WARS.seatMs)).length + m.bots.filter((b) => S.players.get(b)?.match?.side === side).length;
/** A hero takes an adventurer's place, never a comrade's. */
function trim(S, m) {
  for (let side = 0; side < m.sides.length; side++) for (let over = count(S, m, side) - m.g.team; over > 0; over--) {
    const id = m.bots.find((b) => S.players.get(b)?.match?.side === side); if (!id) break;
    m.bots.splice(m.bots.indexOf(id), 1); S.removePlayer(id);
  }
}
function start(S, m) {
  m.at = S.t; for (const s of m.sides) s.wave = S.t + WARS.waveMs;
  phase(S, m, PHASES[m.g.mode][2], m.g.contestMs);
}
function breach(S, m, k) {
  const p = m.pieces[k]; p.hp = 0; p.stage = 'breached'; show(S, m);
  tell(S, m, { op: 'breach', piece: k });
  if (m.phase !== 'assault') return;
  m.aim = Object.keys(m.pieces).find((q) => m.pieces[q].stage !== 'breached') ?? m.aim;
  m.assaultLeft = m.until - S.t; // what was left of the assault is added to the time for the courtyard
  phase(S, m, 'occupation', m.g.occupyMs + Math.max(0, m.assaultLeft) * .5);
}
function finish(S, m, winner, why) {
  if (m.settled) return; // one outcome, whatever else arrives
  m.settled = true; m.over = true; m.result = { winner, why, at: wall(S) };
  for (const p of fighters(S, m)) { p.warAct = null; p.warLoad = false; if (!p.alive) revive(S, m, p); }
  if (!m.practice && why !== 'empty') settle(S, m, winner);
  for (const s of m.seats.values()) {
    const p = s.pid && S.players.get(s.pid); if (s.gone || !p) continue;
    const side = m.sides[s.side]; refund(S, p, s.loads ? Math.min(1, Math.max(0, side.stock) / Math.max(1, side.pledged)) : 1); s.loads = 0;
    S.evTo(p, { type: 'war', op: 'end', f: m.g.id, winner, side: s.side, why, practice: m.practice, ...(s.paid && { paid: s.paid }), deed: Math.round(s.deed) });
  }
  if (m.g.mode !== 'siege' && why !== 'empty') phase(S, m, PHASES[m.g.mode][3], 6000); else rebuild(S, m);
}
/** One lease and one receipt a hero. A receipt waits in the ledger for whoever is away. */
function settle(S, m, winner) {
  const L = S.wars.ledger, now = wall(S), list = [...m.seats.values()].filter((s) => s.deed >= WARS.minDeed && !s.gone), won = list.filter((s) => s.side === winner);
  delete L.leases[m.g.id];
  if (won.length) {
    won.sort((a, b) => b.deed - a.deed);
    const lead = won[0];
    L.leases[m.g.id] = { id: m.id, f: m.g.id, season: seasonOf(now), work: null, n: L.n, from: now, until: now + WARS.leaseMs, oath: lead.oath, holder: won.length > 1 ? `${lead.name} and ${won.length - 1} more` : lead.name, tokens: won.map((s) => s.token) };
  }
  if (list.length) write(L, m.g.id, now, winner, L.leases[m.g.id]?.holder ?? null, won[0]?.name ?? null);
  const means = m.sides.map((_, i) => { const came = list.filter((s) => s.side === i), places = Math.max(m.g.team, came.length); return (came.reduce((n, s) => n + (s.standing ?? STANDING.start), 0) + (places - came.length) * STANDING.start) / places; });
  for (const s of list) {
    const o = { id: m.id, token: s.token, f: m.g.id, result: winner < 0 ? 'draw' : s.side === winner ? 'won' : 'lost', deed: Math.round(s.deed), at: now, shift: standingShift(s.standing ?? STANDING.start, means, s.side, winner) };
    if (!L.owed.some((q) => q.id === o.id && q.token === o.token)) L.owed.push(o);
  }
  L.owed = L.owed.filter((o) => now - o.at < 14 * 864e5).slice(-64);
  for (const s of list) { const p = s.pid && S.players.get(s.pid), o = L.owed.find((q) => q.id === m.id && q.token === s.token); if (p && o) s.paid = pay(S, p, o); }
  for (const p of S.players.values()) if (!p.bot && p.wars?.lease?.f === m.g.id && p.wars.lease.id !== m.id) { p.wars.lease = null; p.saveDirty = true; }
  hang(S, m.f); kept(S);
}
const today = (S, p) => { const d = Math.floor((wall(S) + (Number.isInteger(p.tz) ? p.tz : 0) * 60000) / 864e5); return p.wars.day.d === d ? p.wars.day.n : 0; };
export function pay(S, p, o) {
  const L = S.wars.ledger, clear = () => { L.owed = L.owed.filter((q) => !(q.id === o.id && q.token === o.token)); S.wars.changed?.(); };
  if (p.token !== o.token) return null;
  if (p.wars.paid.includes(o.id)) { clear(); return null; } // the save already has it
  const n = today(S, p), due = payFor({ result: o.result, deed: o.deed, level: p.lvl, today: n }), lease = L.leases[o.f];
  p.wars.paid = [...p.wars.paid, o.id].slice(-40); p.wars.fought++; if (o.result === 'won') p.wars.won++; else if (o.result === 'draw') p.wars.drawn++;
  const w = p.wars, by = w.by[o.f], sn = seasonOf(isNum(o.at) ? o.at : wall(S)); by[0]++; if (o.result === 'won') by[1]++; w.best = Math.max(w.best, Math.min(200, o.deed));
  if (w.season.n !== sn && !(w.season.n > sn)) w.season = { n: sn, fought: 0, won: 0 }; if (w.season.n === sn) { w.season.fought++; if (o.result === 'won') w.season.won++; }
  const shift = Number.isInteger(o.shift) ? clamp(o.shift, -STANDING.k, STANDING.k) : 0; w.standing = clamp(w.standing + shift, STANDING.min, STANDING.max);
  p.wars.day = { d: Math.floor((wall(S) + (Number.isInteger(p.tz) ? p.tz : 0) * 60000) / 864e5), n: n + 1 };
  if (lease?.id === o.id && lease.tokens.includes(p.token)) p.wars.lease = lease;
  p.gold += due.gold; if (due.shards) { p.mastery.shards += due.shards; S.evTo(p, masteryEvent(p)); }
  const xp = Math.round(xpForLevel(p.lvl) * wildXp(p.lvl) * due.xp); S.giveXp(p, xp);
  S.evTo(p, { type: 'loot', id: p.id, gold: due.gold, items: [] });
  S.sysTo(p, `${GROUND_BY_ID[o.f].name}: ${o.result === 'won' ? 'your side won' : o.result === 'draw' ? 'nobody won' : 'your side lost'}. ${due.gold} gold, ${due.shards} Weave Shards.`);
  p.youDirty = true; p.saveDirty = true; S.persist(p); clear();
  return { ...due, xp, result: o.result, standing: w.standing, shift };
}
function rebuild(S, m) {
  for (const k of Object.keys(m.pieces ?? {})) { m.pieces[k].stage = 'repaired'; }
  show(S, m); phase(S, m, 'reconstruction', WARS.rebuildMs);
}
function close(S, f) {
  const m = f.match; f.match = null; f.restUntil = S.t + WARS.restMs;
  for (const b of m.bots) S.removePlayer(b);
  for (const s of m.seats.values()) { const p = s.pid && S.players.get(s.pid); if (p?.match?.id === m.id) release(S, p, true); }
  for (const p of S.players.values()) if (p.warWatch === f.g.id) unwatch(S, p);
  show(S, m, true); S.wars.rev++; dirty(S);
}
const tell = (S, m, e) => S.ev({ type: 'war', f: m.g.id, ...e }, m.g.x, m.g.z);

/** Put the state of the match on the things that stand there. */
function show(S, m, done = false) {
  const set = (key, pub) => { const e = m.f.parts.get(key); if (!e) return; let diff = false; for (const k in pub) if (e.pub[k] !== pub[k]) { e.pub[k] = pub[k]; diff = true; } if (diff) S.republish(e); };
  for (const [k, v] of Object.entries(m.pieces ?? {})) set(k, { stage: done ? 'open' : v.stage, hp: done ? 100 : Math.ceil(v.hp / v.max * 20) * 5 });
  if (m.g.heart) set('heart', { side: done || !m.hold ? null : 0, hp: done ? 0 : Math.floor(m.hold / m.g.heart.needS * 20) * 5 });
  if (m.engine) set('engine', { stage: done ? 'idle' : m.engine.broken > S.t ? 'broken' : m.engine.ready > S.t ? 'loading' : 'idle', n: done ? 0 : m.sides[0].stock });
  for (let i = 0; i < 2 && m.g.stores; i++) set(`store${i}`, { n: done ? 0 : Math.min(9, m.sides[i].stock) });
  (m.depots ?? []).forEach((n, i) => set(`depot${i}`, { n: done ? 0 : n }));
  for (const n of m.nodes ?? []) set(n.id, { side: done || n.side < 0 ? null : n.side, hp: done ? 0 : Math.round(n.t / NODE.takeS * 10) * 10, who: done || n.who < 0 ? null : n.who });
}

// ------------------------------------------------------------------------------------------------ the beat of a match
export function tick(S, dt) {
  for (const f of S.wars.grounds.values()) { const m = f.match; if (m) { if (S.t >= m.beat) { m.beat = S.t + BEAT; beat(S, f, m, BEAT / 1000); } } }
  if (S.tickN % 600 === 0) for (const f of S.wars.grounds.values()) { const l = S.wars.ledger.leases[f.g.id]; if (l && l.until <= wall(S)) { delete S.wars.ledger.leases[f.g.id]; hang(S, f); kept(S); } }
  ready(S);
}
function beat(S, f, m, sec) {
  if (m.phase === 'registration') {
    const list = [...m.seats.values()];
    if (list.length && (S.t >= m.until || list.every((s) => s.ready))) muster(S, m);
    return;
  }
  m.beats = (m.beats ?? 0) + 1;
  if (m.beats % 4 === 0) {
    m.eyes = 0;
    for (const p of S.players.values()) if (p.warWatch === m.g.id) { if (Math.hypot(p.x - m.g.x, p.z - m.g.z) > WARS.farOut) unwatch(S, p, false); else { m.eyes++; p.youDirty = true; } }
  }
  for (const s of m.seats.values()) {
    const p = s.pid && S.players.get(s.pid); if (!p || s.gone) continue;
    if (Math.hypot(p.x - m.g.x, p.z - m.g.z) > WARS.farOut) { withdraw(S, p, false); continue; } // walking away is leaving
    if (m.beats % 2) p.youDirty = true;
  }
  if (!humans(S, m).length) { m.emptyAt ||= S.t; if (!m.over && S.t - m.emptyAt > WARS.emptyMs) return finish(S, m, -1, 'empty'); } else m.emptyAt = 0;
  m.rev++;
  if (m.phase === 'routing' || m.phase === 'muster') { if (S.t >= m.until) start(S, m); return; }
  if (m.phase === 'settlement' || m.phase === 'resolution') { if (S.t >= m.until) rebuild(S, m); return; }
  if (m.phase === 'reconstruction') { if (S.t >= m.until) close(S, f); return; }
  const all = fighters(S, m);
  tally(S, m, all); waves(S, m, all); channels(S, m, all);
  if (m.g.heart) courtyard(S, m, all, sec); else posts(S, m, all, sec);
  if (f.match === m && LIVE.has(m.phase)) { if (S.t >= m.fillAt || !m.fillAt) { m.fillAt = S.t + 5000; fill(S, m); } show(S, m); }
}
function tally(S, m, all) {
  m.sides.forEach((s) => { s.up = 0; s.all = 0; });
  for (const p of all) { const s = m.sides[p.match.side]; s.all++; if (p.alive) s.up++; }
}
function waves(S, m, all) {
  m.sides.forEach((s, i) => {
    // A camp with enemies sitting on it is given up for the second one until they are gone.
    const [x, z] = m.g.rallies[i][0], near = all.filter((p) => p.alive && p.match.side !== i && dist(p, m.g.x + x, m.g.z + z) < WARS.campR * (m.g.heart && i === 1 ? .8 : 1)).length, was = s.fallback;
    s.fallback = near >= WARS.campers;
    if (S.t < s.wave) return;
    s.wave = S.t + WARS.waveMs * (i === 1 && m.phase === 'occupation' ? WARS.lateWave : 1); let n = 0; // the wardens wake beside the courtyard, so they wake less often
    for (const p of all) if (!p.alive && p.match.side === i) { revive(S, m, p); n++; }
    if (n) for (const p of all) if (!p.bot && p.match.side === i) S.evTo(p, { type: 'war', op: 'wave', f: m.g.id, n, fallback: s.fallback, moved: was !== s.fallback });
  });
  for (const p of all) if (p.warShield && (S.t >= p.warShield || p.gcd > p.warGcd || p.casting || p.cds[0] > p.warSwing)) { p.warShield = 0; p.invuln = false; } // a blow ends the shelter
}
function revive(S, m, p) {
  p.warWave = true; S.respawn(p); p.warWave = false;
  p.hp = p.mhp; p.mp = p.mmp; p.invuln = true; p.invulnUntil = S.t + WARS.shieldMs; p.warShield = S.t + WARS.shieldMs; p.warGcd = p.gcd; p.warSwing = Math.max(S.t, p.cds[0]); p.brainless = 0;
}
/** May one mend or shield the other? In a match, their own side only; and nobody from outside helps either. */
export const alongside = (a, b) => (!a.match && !b.match) || (!!a.match && !!b.match && a.match.id === b.match.id && a.match.side === b.match.side);
/** What others see of a fighter: their side, and '+' while they carry a load. */
export const warTag = (p) => (p.match ? `${p.match.side}${p.warLoad ? '+' : ''}` : '');
/** The fallen of a match wake with their side, never at a shrine. */
export function respawnAt(S, p) { const m = live(S, p); return m ? rally(S, m, p.match.side) : null; }
/** Asking to rise early does nothing: everybody waits for the wave. */
export const held = (S, p) => !!(p.match && !p.warWave && live(S, p) && !live(S, p).over);

// ------------------------------------------------------------------------------------------------ who may hurt whom
/** null when neither is in a match; else whether they may fight now. */
export function matchHostile(a, b) {
  const x = a.match, y = b.match; if (!x && !y) return null;
  if (!x || !y || x.id !== y.id || x.side === y.side || !x.live || !y.live) return false;
  const g = GROUND_BY_ID[x.f];
  return !sheltered(g, x.side, x.live.sides[x.side].fallback, a.x, a.z) && !sheltered(g, y.side, x.live.sides[y.side].fallback, b.x, b.z) && !walled(g.id, x.live.shut, x.side, a.x, a.z, b.x, b.z, true);
}
function fell(S, p, killer) {
  const m = live(S, p); if (!m) return false;
  spill(S, p); p.warAct = null;
  const s = killer && m.seats.get(killer.token); if (s && !killer.bot) { deed(m, s, s.downs++ < 12 ? 6 : 1); }
  // Help counts as much as the last blow.
  for (const q of fighters(S, m)) if (!q.bot && q !== killer && q.alive && q.match.side === killer?.match?.side && q.tgt === p.id) { const t = m.seats.get(q.token); if (t) deed(m, t, 4); }
  return true;
}
const deed = (m, s, n) => { if (s) s.deed = Math.min(200, s.deed + n); };
const seat = (m, p) => (p.bot ? null : m.seats.get(p.token));

// ------------------------------------------------------------------------------------------------ gate, wall and engine
const shutOf = (m) => m.shut; // {gate, wall}: still standing
function blow(S, src, x, z, reach, force, covers, once) {
  const p = creditOf(S, src), m = p?.match && live(S, p); if (!m?.pieces || p.match.side !== 0 || !LIVE.has(m.phase)) return;
  for (const k of ['gate', 'wall']) {
    const v = m.pieces[k]; if (v.stage === 'breached' || once?.has(`war-${k}`)) continue;
    const w = WALLS[m.g.id].find((q) => q.kind === k); let hit = false;
    for (let i = 0; i <= 4 && !hit; i++) { const at = { x: w.ax + (w.bx - w.ax) * i / 4, z: w.az + (w.bz - w.az) * i / 4 }; hit = Math.hypot(at.x - x, at.z - z) <= reach + 1 && covers(at, 1); }
    if (!hit) continue;
    once?.add(`war-${k}`); wear(S, m, k, force * BLOW * (k === 'wall' ? .8 : 1), p);
  }
}
function wear(S, m, k, n, p) {
  const v = m.pieces[k]; if (v.stage === 'breached') return;
  v.hp -= n; deed(m, p && seat(m, p), n * .25);
  const stage = stageOf(v.hp, v.max);
  if (stage === 'breached') return breach(S, m, k);
  if (stage !== v.stage) { v.stage = stage; tell(S, m, { op: 'hit', piece: k, stage }); }
}
function loose(S, m, p) {
  const k = m.pieces[m.aim]?.stage !== 'breached' ? m.aim : Object.keys(m.pieces).find((q) => m.pieces[q].stage !== 'breached'); if (!k) return;
  m.sides[0].stock--; m.sides[0].used++; m.engine.ready = S.t + ENGINE.reload; deed(m, seat(m, p), 7);
  const e = m.f.parts.get(k), at = { x: e.x, z: e.z }, from = m.f.parts.get('engine');
  // The stone is in the air long enough to be seen and stepped away from.
  tell(S, m, { op: 'shot', piece: k, from: [q2(from.x), q2(from.z)], to: [q2(at.x), q2(at.z)], ms: ENGINE.flight });
  S.ev({ type: 'cast', src: null, ability: 'world/meteor', slot: -1, aim: { x: q2(at.x), y: q2(S.groundY(at.x, at.z)), z: q2(at.z) }, dir: { x: 0, z: 1 }, castTime: ENGINE.flight / 1000, radius: ENGINE.blast, shape: 'zone', element: 'earth', telegraph: true }, at.x, at.z);
  schedule(S, ENGINE.flight / 1000, { kind: 'call', src: p.id, team: p.team, fn: () => {
    if (live(S, p) !== m || m.over) return;
    tell(S, m, { op: 'land', piece: k, to: [q2(at.x), q2(at.z)] });
    for (const q of fighters(S, m)) if (q.alive && q.match.side === 1 && dist(q, at.x, at.z) < ENGINE.blast && !q.invuln && !sheltered(m.g, 1, m.sides[1].fallback, q.x, q.z)) dealDamage(S, null, q, q.mhp * .3, 'earth', 'war/stone', { raw: true });
    wear(S, m, k, ENGINE.force, p);
  } });
}

// ------------------------------------------------------------------------------------------------ hands on things
export function interact(S, p, id) {
  const e = S.ents.get(id); if (!e?.war) return false;
  const no = use(S, p, e); if (no) S.sysTo(p, no);
  return true;
}
function use(S, p, e) {
  const m = live(S, p), { sub, key, f } = e.war, side = p.match?.side;
  if (sub === 'board' || sub === 'banner') return null; // the client opens the war grounds
  if (!m || m.f !== f) return 'This belongs to a match you are not in.';
  if (!LIVE.has(m.phase)) return 'Not yet.';
  if (!p.alive || isStunned(p) || dist(p, e.x, e.z) > REACH + (sub === 'gate' || sub === 'wall' ? 2.4 : 0) || p.warAct) return null;
  const begin = (kind) => { p.warAct = { kind, e, until: S.t + ACTS[kind], x: p.x, z: p.z, hp: p.hp }; if (!p.bot) S.evTo(p, { type: 'war', op: 'act', f: f.g.id, kind, ms: ACTS[kind], id: e.id }); m.rev++; p.youDirty = true; return null; };
  if (sub === 'engine') {
    if (side === 1) return m.engine.broken > S.t ? 'It is already broken.' : begin('break');
    if (m.engine.broken > S.t) return begin('patch');
    if (m.sides[0].stock < 1) return 'No stones left. Bring some from a supply cart.';
    if (m.engine.ready > S.t) return 'The arm is still coming down.';
    if (Object.values(m.pieces).every((v) => v.stage === 'breached')) return 'Both ways in are open.';
    return begin('crew');
  }
  if (sub === 'gate' || sub === 'wall') {
    const v = m.pieces[key];
    if (side !== 1) return 'Strike it, or turn the trebuchet on it.';
    if (v.stage === 'breached') return 'It is down, and cannot be raised while they are at it.';
    if (v.hp >= v.max) return 'It stands whole.';
    if (v.mended >= MEND_CAP) return 'It has taken all the mending it can.';
    if (m.sides[1].stock < 1) return 'Nothing left to mend with. Bring timber from a supply cart.';
    return begin('mend');
  }
  if (sub === 'depot') {
    const i = Number(key.slice(5)), whose = m.g.depotOf?.[i];
    if (p.warLoad) return 'You already carry a load.';
    if (whose != null && whose !== side) return 'This cart belongs to the other road.';
    if (m.depots[i] < 1) return 'The cart is empty.';
    m.depots[i]--; p.warLoad = true; m.rev++; p.youDirty = true; tell(S, m, { op: 'load', id: p.id, on: true }); return null;
  }
  if (sub === 'store') {
    if (Number(key.slice(5)) !== side) return 'That is their store.';
    if (!p.warLoad) return 'Bring a load from a supply cart.';
    lay(S, p); m.sides[side].stock += m.g.loadGives[side]; deed(m, seat(m, p), 14); return null;
  }
  if (sub === 'node' && m.g.loadScore) {
    const n = m.nodes.find((q) => q.id === key); if (!p.warLoad) return null;
    if (n.side !== side) return 'Your side must hold this post first.';
    lay(S, p); score(S, m, side, m.g.loadScore); deed(m, seat(m, p), 14); return null;
  }
  return null;
}
function lay(S, p) { const m = live(S, p); p.warLoad = false; p.youDirty = true; if (m) { m.rev++; tell(S, m, { op: 'load', id: p.id, on: false, kept: true }); } }
function spill(S, p) { // a load that falls goes back to its cart, so that stopping a carrier costs them the walk and nothing else
  if (!p.warLoad) return; const m = live(S, p); p.warLoad = false;
  if (m?.depots) { let best = -1, n = Infinity; m.depots.forEach((v, i) => { if ((m.g.depotOf?.[i] ?? p.match.side) === p.match.side && v < n) { n = v; best = i; } }); if (best >= 0) m.depots[best]++; tell(S, m, { op: 'load', id: p.id, on: false }); }
}
function channels(S, m, all) {
  for (const p of all) {
    const a = p.warAct; if (!a) continue;
    if (!p.alive || isStunned(p) || p.casting || dist(p, a.x, a.z) > 1.2 || p.hp < a.hp - p.mhp * .03) { p.warAct = null; p.youDirty = true; if (!p.bot) S.evTo(p, { type: 'war', op: 'act', f: m.g.id, kind: null }); continue; }
    a.hp = Math.max(a.hp, p.hp); p.combatUntil = Math.max(p.combatUntil, S.t + 500);
    if (S.t < a.until) continue;
    p.warAct = null; p.youDirty = true;
    const s = seat(m, p), { key } = a.e.war;
    if (a.kind === 'crew') { if (m.sides[0].stock > 0 && m.engine.ready <= S.t && m.engine.broken <= S.t) loose(S, m, p); }
    else if (a.kind === 'patch') { m.engine.broken = 0; deed(m, s, 10); }
    else if (a.kind === 'break') { m.engine.broken = S.t + ENGINE.broken; deed(m, s, 16); tell(S, m, { op: 'engine' }); }
    else if (a.kind === 'mend') {
      const v = m.pieces[key]; if (v.stage === 'breached' || v.mended >= MEND_CAP || m.sides[1].stock < 1) continue;
      m.sides[1].stock--; m.sides[1].used++; v.mended += MEND; v.hp = Math.min(v.max, v.hp + v.max * MEND); v.stage = stageOf(v.hp, v.max); deed(m, s, 12);
    }
  }
}

// ------------------------------------------------------------------------------------------------ holding ground
/** Who stands there and counts: awake, unsheltered, and on foot in the match. */
function presence(m, all, x, z, r) { const n = m.sides.map(() => []); for (const p of all) if (p.alive && !p.invuln && dist(p, x, z) < r && !sheltered(m.g, p.match.side, m.sides[p.match.side].fallback, p.x, p.z)) n[p.match.side].push(p); return n; }
function courtyard(S, m, all, sec) {
  if (m.phase === 'occupation') {
    const h = m.g.heart, [us, them] = presence(m, all, m.g.x + h.x, m.g.z + h.z, h.r);
    if (us.length && !them.length) { m.hold += sec; for (const p of us) deed(m, seat(m, p), sec * 1.6); } else if (!us.length && them.length) m.hold = Math.max(0, m.hold - sec * .2);
    for (const p of them) if (us.length) deed(m, seat(m, p), sec * 2);
    if (m.hold >= h.needS) return finish(S, m, 0, 'held');
    if (S.t >= m.until) {
      // The glass runs on only while somebody of theirs is still in the ring.
      if (us.length && S.t < m.until + m.g.overtimeMs) { if (!m.extra) { m.extra = true; tell(S, m, { op: 'overtime' }); } return; }
      finish(S, m, 1, 'time');
    }
  } else if (S.t >= m.until) finish(S, m, 1, 'time');
}
function score(S, m, side, n) { const s = m.sides[side]; s.score += n; s.at = S.t; }
function posts(S, m, all, sec) {
  for (const s of m.sides) s.held = 0;
  for (const n of m.nodes) {
    const here = presence(m, all, m.g.x + n.x, m.g.z + n.z, NODE.r), sides = here.map((l, i) => (l.length ? i : -1)).filter((i) => i >= 0);
    if (sides.length === 1 && sides[0] !== n.side) {
      const i = sides[0]; if (n.who !== i) { n.who = i; n.t = 0; tell(S, m, { op: 'taking', node: n.id, side: i }); }
      n.t += sec * (1 + .25 * Math.min(2, here[i].length - 1));
      for (const p of here[i]) deed(m, seat(m, p), sec * 1.5);
      if (n.t >= NODE.takeS) { n.side = i; n.who = -1; n.t = 0; for (const p of here[i]) deed(m, seat(m, p), 8); tell(S, m, { op: 'take', node: n.id, side: i }); }
    } else if (!sides.length || (sides.length === 1 && sides[0] === n.side)) { n.t = Math.max(0, n.t - sec); if (!n.t) n.who = -1; if (sides.length) for (const p of here[n.side]) deed(m, seat(m, p), sec * .4); }
    if (n.side >= 0) m.sides[n.side].held++;
  }
  if (S.t >= (m.scoreAt ??= S.t + NODE.everyS * 1000)) { m.scoreAt = S.t + NODE.everyS * 1000; for (const n of m.nodes) if (n.side >= 0) score(S, m, n.side, n.own === n.side ? 2 : 1); }
  if (m.sides.some((s) => s.score >= m.g.goal) || S.t >= m.until) { const r = ranking(m.sides); finish(S, m, r.winner, m.sides.some((s) => s.score >= m.g.goal) ? 'goal' : 'time'); }
}

// ------------------------------------------------------------------------------------------------ the adventurers
const spot = (m, e) => ({ x: e.x, z: e.z });
/** Where this one should be and what it does there. Roles go by place in the line, so every side has a crew and a carrier. */
function orders(S, m, b) {
  const { side } = b.match, part = (k) => m.f.parts.get(k), i = b.post;
  if (b.warLoad && m.g.stores) return { e: part(`store${side}`), use: true };
  if (m.g.heart) {
    const open = m.phase === 'occupation', heart = { at: { x: m.g.x + m.g.heart.x + Math.cos(i * 1.9) * 3.5, z: m.g.z + m.g.heart.z + Math.sin(i * 1.9) * 3.5 }, guard: 14 };
    const cart = () => { let best = -1, bd = Infinity; m.depots.forEach((n, k) => { const e = part(`depot${k}`), d = dist(b, e.x, e.z); if (n > 0 && d < bd) { bd = d; best = k; } }); return best < 0 ? null : { e: part(`depot${best}`), use: true }; };
    if (side === 0) {
      if (i === 0 && m.sides[0].stock > 0 && !open) return { e: part('engine'), use: true, calm: true };
      if (i <= 1 && !open && m.sides[0].stock < 8) { const c = cart(); if (c) return { ...c, calm: true }; }
      if (open) return heart;
      return { piece: part(i % 3 === 2 && m.pieces.wall.stage !== 'breached' ? 'wall' : 'gate') };
    }
    if (open) return heart;
    const worst = ['gate', 'wall'].map((k) => ({ k, v: m.pieces[k] })).filter(({ v }) => v.stage !== 'breached' && v.hp < v.max * .7 && v.mended < MEND_CAP).sort((a, c) => a.v.hp - c.v.hp)[0];
    if (i <= 2 && worst && m.sides[1].stock > 0) return { e: part(worst.k), use: true, inside: true, calm: true };
    if (i === 2 && m.sides[1].stock < 2) { const c = cart(); if (c) return { ...c, calm: true }; }
    if (i === 5 && m.engine.broken <= S.t && S.t - m.at > 40000) return { e: part('engine'), use: true };
    if (i >= 3) { const e = part(i === 4 ? 'wall' : 'gate'), ry = e.ry; return { at: { x: e.x + Math.sin(ry) * 6, z: e.z + Math.cos(ry) * 6 }, guard: 18 }; }
    return { at: { x: m.g.x + (i ? -6 : 6), z: m.g.z + m.g.heart.z + 10 }, guard: 14 };
  }
  // Every side has one adventurer who carries, heroes or none: a hero who would sooner fight does not cost their side the loads.
  if (b.warLoad) { const mine = m.nodes.filter((n) => n.side === side).sort((a, c) => dist(b, m.g.x + a.x, m.g.z + a.z) - dist(b, m.g.x + c.x, m.g.z + c.z))[0]; if (mine) return { e: part(mine.id), use: true, calm: true }; }
  else if (m.depots && b.id === m.bots.find((id) => S.players.get(id)?.match.side === side) && m.nodes.some((n) => n.side === side)) { const k = m.g.depotOf.indexOf(side); if (m.depots[k] > 0) return { e: part(`depot${k}`), use: true, calm: true }; }
  // The post most worth walking to: not ours, near, and not already crowded with our own.
  let best = null, bw = -Infinity;
  for (const [k, n] of m.nodes.entries()) {
    let friends = 0; for (const id of m.bots) { const q = S.players.get(id); if (q && q !== b && q.match.side === side && q.warGoal === n.id) friends++; }
    const w = (n.side === side ? -1 : 2.2) + (n.own === side ? 1.2 : 0) - dist(b, m.g.x + n.x, m.g.z + n.z) / 26 - friends * 1.1 + ((i * 7 + (n.own == null ? k : 1 + (n.own - side + 3) % 3) * 3) % 5) * .15; // tastes differ by place in the line, and alike on every side
    if (w > bw) { bw = w; best = n; }
  }
  b.warGoal = best.id;
  return { at: { x: m.g.x + best.x + Math.cos(i * 2.1) * 2.6, z: m.g.z + best.z + Math.sin(i * 2.1) * 2.6 }, guard: 13 };
}
function foeOf(S, m, b, r) {
  let best = null, bw = Infinity;
  for (const q of m.now) {
    if (!q.alive || q.invuln || q.match?.side === b.match.side) continue;
    const d = Math.hypot(q.x - b.x, q.z - b.z); if (d > r) continue;
    let on = 0; for (const o of m.now) if (o !== b && o.tgt === q.id && o.match?.side === b.match.side) on++;
    const w = d + on * 5 + (q.warLoad ? -4 : 0) + (q.bot ? 0 : on > 1 ? 14 : 0); // nobody is hunted by a whole company
    if (w < bw && hostile(b, q)) { bw = w; best = q; }
  }
  return best;
}
function think(S, b, dt) {
  const m = live(S, b); if (!m || !b.alive || b.casting || isStunned(b)) return;
  if (!LIVE.has(m.phase)) { b.anim = 'idle'; return; }
  const br = b.brain, shut = shutOf(m);
  if (S.t >= (br.next ?? 0)) {
    br.next = S.t + 500 + S.rng() * 300; br.order = orders(S, m, b);
    const o = br.order, at = o.at ?? o.e ?? o.piece;
    const t = foeOf(S, m, b, o.calm ? 7 : o.piece ? 10 : o.guard ?? 12);
    b.tgt = t && !(o.calm && b.warAct) && (!o.guard || dist(t, at.x, at.z) < o.guard + 4) ? t.id : null;
  }
  if (b.warAct) { b.anim = 'interact'; if (!b.tgt) return; }
  const go = (x, z, stop, run) => { const q = wayPoint(m.g, shut, b.match.side, b.x, b.z, x, z); if (!q) { b.anim = 'idle'; return Infinity; } const there = q.x === x && q.z === z; const d = walk(S, b, q.x, q.z, dt, there ? stop : .3, run); return there ? d : Infinity; };
  const t = b.tgt ? S.ents.get(b.tgt) : null;
  if (t?.alive && !t.invuln && hostile(b, t)) { strike(S, b, t, (x, z, stop) => go(x, z, stop, false)); return; }
  b.tgt = null; const o = br.order; if (!o) return;
  if (o.piece) {
    const k = o.piece.war.key; if (m.pieces[k].stage === 'breached') { br.next = 0; return; }
    const lane = (b.post % 4 - 1.5) * 1.7, ry = o.piece.ry, off = b.cls === 'ninja' ? 1.7 : 6, x = o.piece.x + Math.sin(ry) * off + Math.cos(ry) * lane, z = o.piece.z + Math.cos(ry) * off - Math.sin(ry) * lane;
    if (go(x, z, .6, true) > 1.2) return;
    b.ry = ry + Math.PI; b.anim = 'idle';
    if ((S.tickN + b.idn) % 4 === 0 && b.cds[0] <= S.t) S.castFor(b, { t: 'cast', slot: 0, aim: { x: x - Math.sin(ry) * (off + .5), y: b.y, z: z - Math.cos(ry) * (off + .5) }, dir: { x: -Math.sin(ry), z: -Math.cos(ry) } });
    return;
  }
  if (o.e) {
    let { x, z } = o.e; if (o.inside) { x -= Math.sin(o.e.ry) * 2.4; z -= Math.cos(o.e.ry) * 2.4; }
    if (go(x, z, o.inside ? .6 : 2.2, true) < 3 && o.use) { b.anim = 'interact'; if (!b.warAct) { use(S, b, o.e); br.next = Math.min(br.next, S.t + 400); } }
    return;
  }
  if (go(o.at.x, o.at.z, 1, dist(b, o.at.x, o.at.z) > 9) < 2) b.anim = 'idle';
}
/** Once a tick, for everything that happens before the next: who is here, and what still stands. */
function ready(S) {
  for (const f of S.wars.grounds.values()) {
    const m = f.match; if (!m || m.phase === 'registration') continue;
    m.now = fighters(S, m); m.shut = { gate: !!m.pieces && ['intact', 'damaged'].includes(m.pieces.gate.stage), wall: !!m.pieces && ['intact', 'damaged'].includes(m.pieces.wall.stage) };
    const on = LIVE.has(m.phase) ? m : null; for (const p of m.now) p.match.live = on;
  }
}
/** A step that would pass through a standing wall is refused, for those the wall is there for. */
export function barred(S, p, x, z) { const m = live(S, p); return !!m && !!m.g.heart && !!m.shut && !!walled(m.g.id, m.shut, p.match.side, p.x, p.z, x, z); }

/** Offline only, for checks by hand: /war keep 0, /war skip, /war breach. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'war') return false;
  const [a, b] = String(rest ?? '').split(' '), m = matchOf(S, p.token);
  if (own(GROUND_BY_ID, a)) { p.lvl = Math.max(p.lvl, WARS.level); enlist(S, p, S.wars.grounds.get(a), { n: Number(b) || 0, practice: false }); messages.war(S, p, { op: 'ready' }); }
  else if (a === 'skip' && m) m.until = S.t; else if (a === 'breach' && m?.pieces) breach(S, m, b === 'wall' ? 'wall' : 'gate');
  return true;
}
