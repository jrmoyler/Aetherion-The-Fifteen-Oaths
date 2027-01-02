// Records: what a player has done best. Per player and kept with the save: the fastest seal of a Fracture Rift at
// each tier, every boss felled with its best time, whether either was done without taking a hit, streaks, a small
// set of achievements, and the difficulty the player chose. A system like the others (shared/sim/systems.js).
//
//   you.records   {diff, rifts:{<tier>:{ms,n,noHit}}, bosses:{<key>:{name,ms,n,noHit,rank?}}, streaks:{life,seal,hunt:{cur,best}},
//                  ach:{<id>:<server ms earned>}, prog:{dodges, reactions:[name], classes:[family], shrines}}
//   client -> { t:'records', op:'board' }                    ask for the world's leaderboard
//             { t:'records', op:'difficulty', value }        'story' | 'standard' | 'veteran', out of combat only
//   event  <- { type:'record', kind:'rift'|'boss'|'streak'|'achievement', key, ms, prev, best, noHit, name, n, rank?, prevRank?, gold?, xp?, shards? }   private
//             { type:'records', board:[{id,name,oath,lvl,rifts:{<tier>:ms},bosses,flawless,ach,streak}] }      private
//
// Other streams can report feats this file cannot see with note(S, p, 'dodge' | 'glide' | 'ride' | 'class', key).
import { isShape } from '../beasts.js';
import { helped, objectiveOf } from './rescue.js';
import { REACTIONS } from './data.js';
import { FAMILY_LABEL, arsenalEntry } from '../arsenal.js';
import { OATHS } from '../oaths.js';
import { RANKS, gradeBoss } from './prowess-rules.js';

export const id = 'records';

/**
 * Damage multipliers by chosen difficulty: `dealt` is the player's damage to creatures, `taken` is what creatures do.
 * `reward` multiplies rift shards and what a style grade pays; `loot` is added to the odds of a better piece. Never less than Standard.
 */
export const DIFFICULTY = Object.freeze({
  story: Object.freeze({ id: 'story', label: 'Story', dealt: 1.25, taken: 0.6, reward: 1, loot: 0 }),
  standard: Object.freeze({ id: 'standard', label: 'Standard', dealt: 1, taken: 1, reward: 1, loot: 0 }),
  veteran: Object.freeze({ id: 'veteran', label: 'Veteran', dealt: 0.9, taken: 1.8, reward: 1.5, loot: 0.4 }),
});
export const difficultyOf = (p) => DIFFICULTY[p?.records?.diff] ?? DIFFICULTY.standard;
/** What one blow is multiplied by. Players never scale each other, and summoned pets take ordinary damage. */
export function difficultyMul(credit, dst) {
  if (!dst) return 1;
  if (dst.k === 'p') return credit?.k === 'p' ? 1 : difficultyOf(dst).taken;
  if (dst.k === 'm' && credit?.k === 'p' && !dst.own) return difficultyOf(credit).dealt;
  return 1;
}

export const WEAPON_FAMILIES = Object.freeze(Object.keys(FAMILY_LABEL));
export const REACTION_NAMES = Object.freeze(REACTIONS.map((r) => r.name));
/** Foes felled without falling -> shards, paid the first time each length is reached. */
export const LIFE_MARKS = Object.freeze({ 10: 1, 25: 2, 50: 4, 100: 8, 250: 20 });
/** Shards a boss or a warden has paid in all once it has been graded this well. Raising a grade pays the difference. */
export const GRADE_SHARDS = Object.freeze({ D: 0, C: 1, B: 2, A: 4, S: 7 });
const SWIFT_MS = 75000;

/** id, name, what to do, the Weave Shards it pays once, and how far along (`of` is the goal when there is one). */
export const ACHIEVEMENTS = Object.freeze([
  { id: 'first-seal', shards: 2, group: 'Rifts', name: 'Mender', text: 'Seal a Fracture Rift.' },
  { id: 'swift-seal', shards: 6, group: 'Rifts', name: 'Before the Echo', text: 'Seal a rift in under 75 seconds.' },
  { id: 'clean-seal', shards: 10, group: 'Rifts', name: 'Untouched Thread', text: 'Seal a rift without taking a hit.' },
  { id: 'deep-seal', shards: 6, group: 'Rifts', name: 'Deep Weave', text: 'Seal a rift of tier 4 or higher.' },
  { id: 'seal-streak', shards: 8, group: 'Rifts', name: 'Five in the Loom', text: 'Seal five rifts in a row without losing one.', of: 5 },
  { id: 'first-boss', shards: 6, group: 'Bosses', name: 'Lairbreaker', text: 'Fell a boss in its lair.' },
  { id: 'clean-boss', shards: 12, group: 'Bosses', name: 'Not a Scratch', text: 'Fell a boss without taking a hit.' },
  { id: 'herald', shards: 12, group: 'Bosses', name: 'Road Warden', text: 'Fell a Herald on the open road.' },
  { id: 'five-bosses', shards: 15, group: 'Bosses', name: 'Five Banners', text: 'Fell the bosses of five different realms.', of: 5 },
  { id: 'veteran-boss', shards: 12, group: 'Bosses', name: 'The Hard Way', text: 'Fell a boss on Veteran difficulty.' },
  { id: 'life-25', shards: 4, group: 'Skill', name: 'Unbroken', text: 'Defeat 25 foes without falling.', of: 25 },
  { id: 'dodges', shards: 5, group: 'Skill', name: 'Hair’s Breadth', text: 'Slip ten blows with a perfect dodge.', of: 10 },
  { id: 'first-reaction', shards: 2, group: 'Skill', name: 'Catalyst', text: 'Set off an elemental reaction.' },
  { id: 'all-reactions', shards: 12, group: 'Skill', name: 'Full Spectrum', text: 'Set off every kind of elemental reaction.', of: REACTION_NAMES.length },
  { id: 'all-classes', shards: 12, group: 'Skill', name: 'Master of Arms', text: 'Wield a weapon of every class.', of: WEAPON_FAMILIES.length },
  { id: 'first-glide', shards: 2, group: 'Exploration', name: 'Reedwing', text: 'Take to the air and glide.' },
  { id: 'first-ride', shards: 2, group: 'Exploration', name: 'In the Saddle', text: 'Ride a mount.' },
  { id: 'five-shrines', shards: 6, group: 'Exploration', name: 'Wayfarer', text: 'Attune the shrines of five sanctuaries.', of: 5 },
  { id: 'all-shrines', shards: 25, group: 'Exploration', name: 'Fifteen Oaths', text: 'Attune the shrine of every sanctuary.', of: OATHS.length },
]);
export const ACHIEVEMENT_BY_ID = Object.freeze(Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])));

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const pos = (v, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.round(v)) : 0);
const streak = (v) => ({ cur: pos(obj(v).cur, 1e6), best: pos(obj(v).best, 1e6) });
export const empty = () => ({
  diff: 'standard', rifts: {}, bosses: {}, streaks: { life: streak(), seal: streak(), hunt: streak() },
  ach: {}, split: true, prog: { dodges: 0, reactions: [], classes: [], shrines: 0 }, v: 0,
});

/** Anything a save can hold becomes a well-formed record; an old save without one becomes an empty one. */
export function restore(saved) {
  const s = obj(saved), r = empty();
  if (Object.hasOwn(DIFFICULTY, s.diff)) r.diff = s.diff;
  for (const [tier, raw] of Object.entries(obj(s.rifts)).slice(0, 40)) {
    const e = obj(raw), ms = pos(e.ms);
    if (/^\d{1,2}$/.test(tier) && ms) r.rifts[tier] = { ms, n: Math.max(1, pos(e.n, 1e6)), noHit: e.noHit === true };
  }
  for (const [key, raw] of Object.entries(obj(s.bosses)).slice(0, 200)) {
    const e = obj(raw), ms = pos(e.ms);
    // Wardens used to be filed among the lair bosses with a time of one millisecond, which nothing could ever beat.
    if (/Rift Warden/.test(String(e.name)) && !key.startsWith('warden:')) continue;
    const file = s.split !== true && LAIR(key) && !key.startsWith(STORY_KEY) && ms < OLD_ECHO_MS ? STORY_KEY + key : key;
    if (file.length <= 64 && ms) r.bosses[file] = { name: String(e.name ?? key).slice(0, 60), ms, n: Math.max(1, pos(e.n, 1e6)), noHit: e.noHit === true, ...(RANKS.includes(e.rank) && { rank: e.rank }) };
  }
  for (const k of Object.keys(r.streaks)) r.streaks[k] = streak(obj(s.streaks)[k]);
  for (const [k, at] of Object.entries(obj(s.ach))) if (ACHIEVEMENT_BY_ID[k] && pos(at, 1e15)) r.ach[k] = pos(at, 1e15);
  const g = obj(s.prog);
  r.prog.dodges = pos(g.dodges, 1e6);
  r.prog.shrines = pos(g.shrines, OATHS.length);
  r.prog.reactions = (Array.isArray(g.reactions) ? g.reactions : []).filter((n, i, a) => REACTION_NAMES.includes(n) && a.indexOf(n) === i);
  r.prog.classes = (Array.isArray(g.classes) ? g.classes : []).filter((n, i, a) => typeof n === 'string' && n.length <= 32 && a.indexOf(n) === i).slice(0, 64);
  return r;
}

// ---------- system hooks ----------
export function init(S) {
  S.records = { titles: new Map(), felled: new Map() };
  // Every blow passes through S.ev before the simulation asks whether it killed. Watching here needs no change
  // to the combat code other streams own: the record keeps who was hit. Difficulty itself is applied in dealDamage.
  const ev = S.ev;
  S.ev = function (e, x, z, global) { try { observe(S, e); } catch { /* a record never stops the realm */ } return ev.call(this, e, x, z, global); };
}

export function join(S, p, saved) {
  p.records = restore(obj(saved).records);
  p.recordsLive = { hurtAt: -1, fights: new Map(), dead: !p.alive };
}
export const save = (p) => { const { v, ...rest } = p.records; return rest; };
export const sig = (p) => String(p.records.v);
export function view(p) { const { v, ...rest } = p.records; return rest; }

export const messages = {
  records(S, p, msg) {
    if (msg.op === 'board') return void S.evTo(p, { type: 'records', board: board(S, p) });
    if (msg.op === 'difficulty' && Object.hasOwn(DIFFICULTY, msg.value) && msg.value !== p.records.diff) {
      if (p.combatUntil > S.t) return void S.sysTo(p, 'Difficulty cannot change in the middle of a fight.');
      p.records.diff = msg.value; touch(p);
      S.sysTo(p, `Difficulty: ${DIFFICULTY[msg.value].label}.`);
    }
  },
};

export function tick(S) {
  for (const p of S.players.values()) {
    if (p.bot || !p.records || (S.tickN + p.idn) % 10 !== 0) continue;
    const live = p.recordsLive, r = p.records;
    if (!p.alive) {
      if (!live.dead) { live.dead = true; live.fights.clear(); if (r.streaks.life.cur || r.streaks.hunt.cur) { r.streaks.life.cur = 0; r.streaks.hunt.cur = 0; touch(p); } }
      continue;
    }
    live.dead = false;
    if (p.mo?.mode === 'glide') grant(S, p, 'first-glide');
    if (p.mount && !isShape(p.mount)) grant(S, p, 'first-ride');
    const shrines = p.discovered?.size ?? 0;
    if (shrines !== r.prog.shrines) {
      r.prog.shrines = shrines; touch(p);
      if (shrines >= 5) grant(S, p, 'five-shrines');
      if (shrines >= OATHS.length) grant(S, p, 'all-shrines');
    }
    for (const item of [p.equipment?.weapon, p.equipment?.offhand]) { // shields are carried in the off hand
      const family = familyOf(item);
      if (family && !r.prog.classes.includes(family)) note(S, p, 'class', family);
    }
  }
  if (S.tickN % 600 === 0) for (const [mob, at] of S.records.felled) if (S.t - at > 30000) S.records.felled.delete(mob);
}

export function kill(S, p, mob) {
  if (!p.records || mob.own) return;
  const life = p.records.streaks.life;
  life.cur++;
  const fresh = life.cur > life.best;
  if (fresh) life.best = life.cur;
  touch(p);
  if (fresh && LIFE_MARKS[life.cur]) S.evTo(p, { type: 'record', kind: 'streak', key: 'life', n: life.cur, best: true, shards: pay(p, LIFE_MARKS[life.cur]) });
  if (life.cur >= 25) grant(S, p, 'life-25');
  if (isBoss(mob)) fell(S, p, mob);
}

// ---------- what the realm reports ----------
export const isBoss = (m) => !!m && m.k === 'm' && (m.role === 'boss' || m.worldBoss === true);
/** A Rift Warden is an elite with a boss's script: timed and graded like one, but a tear in the field is not a lair. */
export const isWarden = (m) => !!m && m.k === 'm' && !!m.rift && !!m.script;
const LAIR = (k) => !/^(herald|warden):/.test(k);
/** The story fights an echo of a lair's boss: same body, far less of it. Its times are its own. */
export const STORY_KEY = 'story:';
/** Before the two were told apart one entry held both. Nobody fells a lair boss in under this long, so a faster best was an echo's. */
export const OLD_ECHO_MS = 60000;
const realmsFelled = (r) => new Set(Object.keys(r.bosses).filter(LAIR).map((k) => k.replace(STORY_KEY, ''))).size;
export const bossKey = (m) => (isWarden(m) ? `warden:${m.def?.id ?? m.oath}` : m.worldBoss ? `herald:${m.oath}` : `${m.echo ? STORY_KEY : ''}${m.def?.id ?? m.model ?? m.name}`);
/** The class of weapon an item is: the arsenal-sim stream's `wclass`, else the Arsenal family in its key. */
export function familyOf(item) {
  if (!item) return null;
  if (typeof item.wclass === 'string') return item.wclass;
  if (typeof item.family === 'string') return item.family;
  const entry = arsenalEntry(item.arsenal); // an elemental piece counts as the family it is built as
  if (entry?.family) return entry.family;
  const m = /^arsenal:([a-z_]+)\//.exec(String(item.arsenal ?? ''));
  return m ? m[1] : null;
}

function touch(p) { p.records.v++; p.youDirty = true; p.saveDirty = true; }

/** Weave Shards for a thing done well: they buy Mastery ranks and, at an artisan, a finer weapon. */
function pay(p, shards) { if (shards > 0 && p.mastery) p.mastery.shards += shards; return shards; }

function grant(S, p, key) {
  const r = p.records;
  if (r.ach[key] || !ACHIEVEMENT_BY_ID[key]) return false;
  r.ach[key] = S.serverTime(); touch(p);
  S.evTo(p, { type: 'record', kind: 'achievement', key, name: ACHIEVEMENT_BY_ID[key].name, shards: pay(p, ACHIEVEMENT_BY_ID[key].shards) });
  return true;
}

/** A feat reported from outside: 'dodge' (a perfect one), 'glide', 'ride', 'class' (key = weapon family), 'reaction' (key = name). */
export function note(S, p, what, key) {
  const r = p?.records; if (!r || p.bot) return;
  if (what === 'glide') grant(S, p, 'first-glide');
  else if (what === 'ride') grant(S, p, 'first-ride');
  else if (what === 'dodge') { r.prog.dodges++; touch(p); if (r.prog.dodges >= 10) grant(S, p, 'dodges'); }
  else if (what === 'reaction' && REACTION_NAMES.includes(key) && !r.prog.reactions.includes(key)) {
    r.prog.reactions.push(key); touch(p);
    grant(S, p, 'first-reaction');
    if (r.prog.reactions.length >= REACTION_NAMES.length) grant(S, p, 'all-reactions');
  } else if (what === 'class' && typeof key === 'string' && key.length <= 32 && !r.prog.classes.includes(key) && r.prog.classes.length < 64) {
    r.prog.classes.push(key); touch(p);
    if (WEAPON_FAMILIES.every((f) => r.prog.classes.includes(f))) grant(S, p, 'all-classes');
  }
}

function observe(S, e) {
  if (!e) return;
  if (e.type === 'hit') return onHit(S, e);
  if (e.type === 'boss') {
    if (e.title) S.records.titles.set(e.id, String(e.title).slice(0, 60));
    // A boss that falls by a road other than S.kill is still credited to those who fought it.
    const mob = e.op === 'down' ? S.ents.get(e.id) : null;
    if (mob && (isBoss(mob) || isWarden(mob)) && !S.records.felled.has(e.id)) {
      for (const pid of mob?.credit?.keys?.() ?? []) { const p = S.players.get(pid); if (p?.records) fell(S, p, mob); }
    }
    return;
  }
  // The motion stream's dodge, however it names a blow slipped inside the window.
  if (e.type === 'dodged' && e.perfect) { const p = S.players.get(e.dst); if (p) note(S, p, 'dodge'); }
}

function onHit(S, e) {
  const dst = S.ents.get(e.dst); if (!dst) return;
  const src = e.src != null ? S.ents.get(e.src) : null;
  const credit = src?.own ? S.ents.get(src.own) ?? src : src;
  if (dst.k === 'p' && dst.recordsLive && e.amount > 0) dst.recordsLive.hurtAt = S.t;
  if (credit?.k !== 'p' || !credit.recordsLive || dst.k !== 'm') return;
  if (e.rx) note(S, credit, 'reaction', e.rx);
  if (!isBoss(dst) && !isWarden(dst)) return;
  // The clock starts with the first blow, and starts again if the boss had recovered to full.
  const fights = credit.recordsLive.fights;
  if (!fights.has(dst.id) || dst.hp + e.amount >= dst.mhp) fights.set(dst.id, S.t);
}

function fell(S, p, mob) {
  if (S.records.felled.get(mob.id + '|' + p.id) != null) return;
  S.records.felled.set(mob.id + '|' + p.id, S.t); S.records.felled.set(mob.id, S.t);
  const r = p.records, live = p.recordsLive, key = bossKey(mob);
  const start = live.fights.get(mob.id) ?? S.t;
  live.fights.delete(mob.id);
  const ms = Math.max(1, Math.round(S.t - start)), noHit = live.hurtAt < start;
  // A ward took a share of the blows (rescue.js): the win is the hero's and is told as one, and the book stays as it was.
  if (helped(p, objectiveOf(S, mob), start)) {
    p.prowess?.fights.delete(mob.id);
    const title = S.records.titles.get(mob.id);
    S.evTo(p, { type: 'record', kind: 'boss', key, name: title ? `${mob.name}, ${title}` : mob.name, ms, prev: r.bosses[key]?.ms || null, best: false, noHit: false, n: 1, helped: true });
    if (!isWarden(mob)) grant(S, p, mob.worldBoss ? 'herald' : 'first-boss');
    return;
  }
  const e = (r.bosses[key] ??= { name: mob.name, ms: 0, n: 0, noHit: false });
  const prev = e.ms || null, best = !prev || ms < prev;
  e.n++; e.name = S.records.titles.get(mob.id) ? `${mob.name}, ${S.records.titles.get(mob.id)}` : mob.name;
  if (best) e.ms = ms;
  if (noHit) e.noHit = true;
  const grade = gradeBoss(S, p, mob, noHit), prevRank = e.rank ?? null; // null when the fight was too short to judge
  let shards = 0;
  if (grade && RANKS.indexOf(grade.rank) > RANKS.indexOf(prevRank)) {
    e.rank = grade.rank;
    if (mob.lvl >= p.lvl - 7) shards = pay(p, GRADE_SHARDS[grade.rank] - (GRADE_SHARDS[prevRank] ?? 0));
  }
  const hunt = r.streaks.hunt;
  hunt.cur++; if (hunt.cur > hunt.best) hunt.best = hunt.cur;
  touch(p);
  S.evTo(p, { type: 'record', kind: 'boss', key, name: e.name, ms, prev, best, noHit, n: e.n, ...(grade && { rank: grade.rank, prevRank, gold: grade.gold, xp: grade.xp, ...(shards && { shards }) }) });
  if (isWarden(mob)) return;
  if (mob.worldBoss) grant(S, p, 'herald'); else grant(S, p, 'first-boss');
  if (noHit) grant(S, p, 'clean-boss');
  if (difficultyOf(p).id === 'veteran') grant(S, p, 'veteran-boss');
  if (realmsFelled(r) >= 5) grant(S, p, 'five-bosses');
}

/** Called by rifts.js for each participant paid for a seal. Returns what the result card shows. */
export function recordRift(S, p, tier, ms) {
  const r = p?.records; if (!r) return null;
  ms = Math.max(1, Math.round(ms));
  const key = String(tier), noHit = p.recordsLive.hurtAt < S.t - ms;
  if (helped(p, 'rift', S.t - ms)) { grant(S, p, 'first-seal'); return null; } // sealed under a ward: no time, no streak
  const e = (r.rifts[key] ??= { ms: 0, n: 0, noHit: false });
  const prev = e.ms || null, best = !prev || ms < prev;
  e.n++; if (best) e.ms = ms; if (noHit) e.noHit = true;
  const seal = r.streaks.seal;
  seal.cur++; if (seal.cur > seal.best) seal.best = seal.cur;
  touch(p);
  S.evTo(p, { type: 'record', kind: 'rift', key, ms, prev, best, noHit, n: e.n });
  grant(S, p, 'first-seal');
  if (ms < SWIFT_MS) grant(S, p, 'swift-seal');
  if (noHit) grant(S, p, 'clean-seal');
  if (tier >= 4) grant(S, p, 'deep-seal');
  if (seal.cur >= 5) grant(S, p, 'seal-streak');
  return { ms, prev, best, noHit, streak: seal.cur };
}
/** Called by rifts.js when a rift collapses on a participant. */
export function riftLost(S, p) { const r = p?.records; if (r?.streaks.seal.cur) { r.streaks.seal.cur = 0; touch(p); } }

/** Everyone in this world, best first: highest tier sealed, then its time. */
export function board(S, me) {
  const rows = [];
  for (const p of S.players.values()) {
    if (p.bot || !p.records) continue;
    const r = p.records, tiers = Object.keys(r.rifts).map(Number), top = tiers.length ? Math.max(...tiers) : 0;
    rows.push({
      id: p.id, name: p.name, oath: p.oath, lvl: p.lvl, me: p === me, top, topMs: top ? r.rifts[top].ms : 0,
      rifts: Object.fromEntries(Object.entries(r.rifts).map(([k, e]) => [k, e.ms])),
      bosses: Object.keys(r.bosses).length, flawless: Object.values(r.bosses).filter((b) => b.noHit).length + Object.values(r.rifts).filter((b) => b.noHit).length,
      ach: Object.keys(r.ach).length, streak: r.streaks.life.best,
    });
  }
  return rows.sort((a, b) => b.top - a.top || (a.topMs || Infinity) - (b.topMs || Infinity) || b.bosses - a.bosses || b.ach - a.ach || String(a.name).localeCompare(String(b.name))).slice(0, 16);
}
