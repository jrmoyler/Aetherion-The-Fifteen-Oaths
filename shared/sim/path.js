// The Path (shared/path.js holds the tables). This half counts what a hero really does and plays what it opens.
// Nothing is learned from a cast that finds no worthy foe and no one in need. State: p.path, view: you.path.
import { ABILITY_BY_ID, ABILITIES_BY_OATH } from '../abilities.js';
import { MAX_LEARNED, RANKS as CLAN_RANKS, attuneTier, learnRequirements, oathOfAbility, relation, XP_PER_LEVEL } from '../covenant.js';
import { skillLevel } from '../crafting.js';
import { isEteruId } from '../eteru/index.js';
import { OATHS } from '../oaths.js';
import {
  ASPECTS, ASPECT_BY_ID, ASPECT_XP, ECHO_SHARE, HOLD, LADDER, MAX_TIER, RIDERS, TECH_XP, UNLOCK_BY_ID, aspectTier, callingName, callingText,
  chooseCalling, pairKey, rankTexts, rankView, techniqueRank, turnOf, unlockedBy,
} from '../path.js';
import { WORLD_HALF } from '../terrain.js';
import { applyStatus, hasStatus, heal, hostile, removeStatus, schedule } from './combat.js';
import { adjust, rank as clanRank } from './covenant.js';
import { ELEMENT_STATUS } from './data.js';
import { speak } from './identity.js';
import { computeStats } from './items.js';
import { isBoss, isWarden } from './records.js';
import { clamp } from './util.js';
import { grantCharge } from './ultimates.js';
import { give } from './wilds.js';

export const id = 'path';
const IDS = ASPECTS.map((a) => a.id), XP_CAP = 9999, MAX_TECHS = 160, CELL = 104, SIDE = Math.ceil(2 * WORLD_HALF / CELL);
const CLOSE = 4.5, FAR = 9, BUFFS = new Set(['haste', 'empower', 'shield', 'regen', 'stance', 'counter']);
const has = (p, u) => p.path.open.has(u);
const zeros = () => Object.fromEntries(IDS.map((a) => [a, 0]));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const num = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, v) : 0);
const technique = (i) => typeof i === 'string' && i.length <= 100 && (Object.hasOwn(ABILITY_BY_ID, i) || isEteruId(i));

// ---------- state ----------
export function init(S) {
  // Blows and healing are read where every client reads them, so nothing in combat has to know about the Path.
  const ev = S.ev;
  S.ev = function (e, x, z, global) { try { if (e?.type === 'hit') landed(S, e); else if (e?.type === 'heal') mended(S, e); } catch { /* a tally never stops the realm */ } return ev.call(this, e, x, z, global); };
}

export function join(S, p, saved) {
  const from = obj(saved).path, s = obj(from), x = p.path = { xp: zeros(), lean: zeros(), tech: {}, held: [], rank: 0, bosses: [], cells: new Uint8Array(Math.ceil(SIDE * SIDE / 8)), unlocks: [], open: new Set(), v: 0 };
  for (const a of IDS) { x.xp[a] = num(obj(s.xp)[a], XP_CAP); x.lean[a] = num(obj(s.lean)[a], XP_CAP); }
  for (const [t, v] of Object.entries(obj(s.tech)).slice(0, MAX_TECHS)) if (technique(t) && num(v, 1)) x.tech[t] = num(v, XP_CAP);
  x.rank = Number.isInteger(s.rank) ? clamp(s.rank, 0, LADDER.length - 1) : 0;
  if (Array.isArray(s.held)) x.held = [...new Set(s.held.filter((a) => IDS.includes(a)))].slice(0, 2);
  if (Array.isArray(s.bosses)) x.bosses = [...new Set(s.bosses.filter((b) => typeof b === 'string' && b.length <= 64))].slice(0, 60);
  if (typeof s.cells === 'string' && s.cells.length <= x.cells.length * 2 && /^[0-9a-f]*$/.test(s.cells)) for (let i = 0; i * 2 + 1 < s.cells.length; i++) x.cells[i] = parseInt(s.cells.slice(i * 2, i * 2 + 2), 16);
  if (from === undefined && saved && typeof saved === 'object') seed(p, saved);
  p.pathLive = { pend: new Map(), met: new Set(), often: {}, skills: skills(p), shrines: p.discovered.size, blowAt: 0, petAt: 0, healAt: 0, tickAt: 0, checkAt: 0, cuts: 0, own: 0, made: 0, sealAt: 0, fallAt: 0, lastOwn: 0, lastFar: 0 };
  walk(p); refresh(p); settle(S, p, true);
}
export function save(p) {
  const x = p.path, whole = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  return { xp: whole(x.xp), lean: whole(x.lean), tech: whole(x.tech), held: x.held, rank: x.rank, bosses: x.bosses, cells: [...x.cells].map((b) => b.toString(16).padStart(2, '0')).join('') };
}
const skills = (p) => ({ ...(p.wilds?.xp ?? { hunting: 0, gathering: 0, crafting: 0 }) });

/** A hero from before the Path is read from what they already have, short of the deepest tier, and without a word said. */
function seed(p, saved) {
  const x = p.path, c = p.covenant, w = skills(p), set = (a, v) => { x.xp[a] = Math.min(ASPECT_XP[4], Math.round(v)); x.lean[a] = x.xp[a]; };
  const past = Math.max(0, p.lvl - 1);
  set(p.cls === 'ninja' ? 'edge' : 'reach', past * 28); set(p.cls === 'ninja' ? 'reach' : 'edge', past * 6);
  set('vow', (c?.attune[p.oath] ?? 0) * 0.35 + past * 10);
  let far = 0, kind = 0, harm = 0;
  for (const o of OATHS) if (o.id !== p.oath && c) { far += (c.attune[o.id] ?? 0) * 0.5; const s = c.standing[o.id] ?? 0; if (s > 0) kind += s; else harm -= s; }
  set('heresy', far); set('mercy', kind * 2 + Math.max(0, c?.loyalty ?? 0)); set('ruin', harm * 1.5 + (c?.suspicion ?? 0) * 0.5);
  x.bosses = [...new Set(Object.keys(obj(p.records?.bosses)).map((k) => k.slice(k.lastIndexOf(':') + 1)))].slice(0, 60);
  set('hunt', w.hunting + x.bosses.length * 50); set('craft', w.gathering + w.crafting); set('road', p.discovered.size * 40 + (p.riftClears ?? 0) * 25);
  const ids = Array.isArray(saved.loadout) ? saved.loadout : [];
  for (const t of new Set([...ids, ...(c?.learned ?? [])])) if (technique(t) && past) x.tech[t] = Math.min(TECH_XP[3], (ids.includes(t) ? 5 : 2) * past);
}

const refresh = (p) => { p.path.unlocks = unlockedBy(p.path.xp); p.path.open = new Set(p.path.unlocks); };
const touch = (p, now = true) => { p.saveDirty = true; if (now) { p.path.v++; p.youDirty = true; } };
const say = (S, p, e) => S.evTo(p, { type: 'path', id: p.id, ...e });
const share = (steps, xp, n) => (n >= steps.length - 1 ? 1 : (xp - steps[n]) / (steps[n + 1] - steps[n]));
const mark = (steps, xp) => { const n = steps === TECH_XP ? techniqueRank(xp) : aspectTier(xp); return n * 20 + Math.floor(share(steps, xp, n) * 20); };

/** Practise an aspect. The calling leans with the last thousand or so points of what was done, whatever came before. */
export function gain(S, p, aspect, n) {
  const x = p.path;
  if (!x || !(n > 0) || !ASPECT_BY_ID[aspect]) return;
  const before = x.xp[aspect], after = x.xp[aspect] = Math.min(XP_CAP, before + n), fade = Math.max(0, 1 - n / 1200);
  for (const a of IDS) x.lean[a] *= fade;
  x.lean[aspect] += n;
  touch(p, mark(ASPECT_XP, before) !== mark(ASPECT_XP, after));
  if (aspectTier(after) <= aspectTier(before)) return;
  const had = new Set(x.unlocks);
  refresh(p); computeStats(p);
  p.pathLive.checkAt = 0;
  for (const u of x.unlocks) if (!had.has(u)) { const d = UNLOCK_BY_ID[u]; say(S, p, { kind: 'unlock', unlock: u, aspect: d.aspect, tier: d.tier, name: d.name, text: d.text }); }
}
/** The same small deed over and over teaches less and less; it recovers with time. */
function fresh(S, p, kind) {
  const o = (p.pathLive.often[kind] ??= { n: 0, t: S.t });
  o.n = Math.max(0, o.n - (S.t - o.t) / 120000); o.t = S.t;
  return Math.max(0.15, 0.8 ** o.n++);
}

/** A technique did its work in earnest. */
function practise(S, p, ab, part) {
  const x = p.path, before = x.tech[ab.id] ?? 0;
  if (!before && Object.keys(x.tech).length >= MAX_TECHS) return;
  const after = x.tech[ab.id] = Math.min(XP_CAP, before + part), rank = techniqueRank(after);
  touch(p, mark(TECH_XP, before) !== mark(TECH_XP, after));
  const rel = ab.foreign ? relation(p.oath, ab.foreign) : 'own';
  if (rel === 'own') gain(S, p, 'vow', 0.6 * part); else gain(S, p, 'heresy', { kin: 0.7, neutral: 1.1, opposed: 1.9 }[rel] * part);
  if (rank >= 5 && ab.mana) { p.mp = Math.min(p.mmp, p.mp + ab.mana * 0.2); p.youDirty = true; }
  if (rank > techniqueRank(before)) { p.pathLive.checkAt = 0; say(S, p, { kind: 'technique', ability: ab.id, rank, name: ab.name, text: rankTexts(ab)[rank - 1] }); }
}

// ---------- what practice does to a technique ----------
/** A copy of the technique as this hero's hands have shaped it, or the technique itself (index.js castFor). */
export function tuned(p, ab) {
  const r = techniqueRank(p.path.tech[ab.id] ?? 0), foreign = !!ab.foreign, hits = ab.damage > 0 && ab.shape !== 'self';
  const thrift = has(p, foreign ? 'heresy-2' : 'vow-2'), long = has(p, 'reach-2') && ab.shape !== 'self' && ab.shape !== 'summon';
  if (!r && !thrift && !long) return ab;
  const mana = (r >= 1 ? 0.94 : 1) * (r >= 2 && !hits ? 0.96 : 1) * (thrift ? (foreign ? 0.92 : 0.95) : 1), wide = r >= 3 && turnOf(ab) === 'wide';
  const out = { ...ab, mana: Math.round((ab.mana ?? 0) * mana * 10) / 10 };
  if (r >= 2 && hits) out.damage = ab.damage * 1.02;
  if (r >= 4 && ab.cooldown) out.cooldown = ab.cooldown * 0.97;
  if (ab.range && (long || wide)) out.range = ab.range * (long ? 1.08 : 1) * (wide ? 1.1 : 1);
  if (ab.radius && wide) out.radius = ab.radius * 1.12;
  return out;
}

const worthy = (p, e) => e.k === 'm' && !e.own && !e.inert && e.lvl >= p.lvl - 7;
const inEarnest = (S, p) => p.combatUntil > S.t && S.grid.any(p.x, p.z, 35, (e) => e.alive && hostile(p, e) && worthy(p, e));
/** Lay a status only where none of its kind stands: a small gift never stretches a great one. */
function lay(S, dst, st, dur, mag, src, pool) {
  if (hasStatus(dst, st)) return;
  applyStatus(S, dst, st, dur, mag, src);
  if (pool) { const s = hasStatus(dst, st); if (s) s.pool = Math.round(pool); }
}

export function cast(S, p, ab, slot) {
  if (!p.path || slot === 0 || ab.kind === 'basic') return;
  const v = p.pathLive, c = p.covenant, part = Math.max(0.3, 1 - (c?.rep === ab.id ? c.repN : 0) * 0.15), r = techniqueRank(p.path.tech[ab.id] ?? 0);
  if (ab.shape === 'self') {
    if (r >= 3) for (const s of p.st) if (BUFFS.has(s.id) && s.until > S.t && s.held !== s.until) s.held = s.until += (s.until - S.t) * HOLD;
    if (ab.healing && has(p, 'mercy-2')) heal(S, p, p, p.mhp * 0.02);
  }
  if (ab.shape === 'self' || ab.shape === 'summon') {
    if (inEarnest(S, p)) {
      practise(S, p, ab, part);
      if (ab.shape === 'summon') gain(S, p, 'command', 3 * part);
      else if (p.hp < p.mhp * 0.95 && (ab.healing || hasStatus(p, 'shield') || hasStatus(p, 'regen'))) gain(S, p, 'mercy', 1.5 * part);
    }
  } else v.pend.set(ab.id, { ab, part, until: S.t + 8000 });
  if (!ab.foreign && has(p, 'vow-3') && ++v.own % 3 === 0) p.cds[slot] -= Math.max(0, p.cds[slot] - S.t) * 0.1;
}

const TAGS = { cut: 'Second cut', echo: 'Echo' };
const again = (S, p, dst, amount, e, tag, delay) => schedule(S, delay, { kind: 'hit', src: p.id, team: p.team, dst: dst.id, amount, element: e.element, ability: e.ability, opts: { followup: true, noStatus: true, noCrit: true, tag } });

function landed(S, e) {
  const src = e.src != null && !e.dot ? S.ents.get(e.src) : null, dst = src && S.ents.get(e.dst);
  if (!dst || dst.k !== 'm' || dst.own || dst.inert) return;
  if (src.own) {
    const q = S.players.get(src.own);
    if (q?.path && worthy(q, dst) && S.t >= q.pathLive.petAt) { q.pathLive.petAt = S.t + 1200; gain(S, q, 'command', 0.7); }
    return;
  }
  if (src.k !== 'p' || src.bot || !src.path || e.rx === TAGS.cut || e.rx === TAGS.echo || /^(ult|mob\/|lava)/.test(e.ability)) return;
  const p = src, v = p.pathLive, real = worthy(p, dst), d = Math.hypot(dst.x - p.x, dst.z - p.z) - (dst.radius ?? 0.5), close = d <= CLOSE, far = d >= FAR;
  if (v.met.size > 300) v.met.clear();
  const first = !v.met.has(dst.id); v.met.add(dst.id);
  if (S.t >= v.blowAt) {
    v.blowAt = S.t + 900;
    if (real && (close || d >= CLOSE + 1.5)) gain(S, p, close ? 'edge' : 'reach', 0.5);
    if (close && has(p, 'edge-3') && ++v.cuts % 5 === 0) again(S, p, dst, (e.amount + (e.absorbed ?? 0)) * 0.2 / (p.stats.power || 1), e, TAGS.cut, 0.18);
    if (far && has(p, 'reach-5') && p.mp < p.mmp) { p.mp = Math.min(p.mmp, p.mp + p.mmp * 0.006); p.youDirty = true; }
  }
  if (first && far && has(p, 'reach-3')) lay(S, dst, 'slow', 2, 0.25, p);
  if (first && has(p, 'ruin-2')) lay(S, dst, 'weaken', 4, 0.08, p);
  const job = v.pend.get(e.ability);
  if (!job) return;
  v.pend.delete(e.ability);
  if (S.t > job.until) return;
  const { ab, part } = job, turn = techniqueRank(p.path.tech[ab.id] ?? 0) >= 3 ? turnOf(ab) : null;
  if (real) practise(S, p, ab, part);
  if (turn === 'echo') again(S, p, dst, ab.damage * ECHO_SHARE, e, TAGS.echo, 0.7);
  // The element settles on the foe just after this word goes out, so its stay is stretched a moment later.
  if (turn === 'linger') schedule(S, 0, { kind: 'call', src: p.id, team: p.team, fn: () => { const s = hasStatus(dst, ELEMENT_STATUS[ab.element]?.[0]); if (s && s.held !== s.until) s.held = s.until += Math.max(0, s.until - S.t) * HOLD; } });
  if (has(p, 'hunt-3') && isBoss(dst) && S.t >= v.sealAt) { v.sealAt = S.t + 20000; lay(S, dst, 'sunder', 6, 0.12, p); }
  if (ab.foreign) v.lastFar = S.t; else { v.lastOwn = S.t; if (real && has(p, 'vow-5')) grantCharge(S, p, 0.6, 'vow'); }
  if (has(p, 'heresy-5') && Math.abs(v.lastOwn - v.lastFar) < 5000 && S.t - Math.min(v.lastOwn, v.lastFar) < 5000) lay(S, p, 'empower', 5, 0.05, p);
}

/** Healing another player who needed it. */
function mended(S, e) {
  if (e.src === e.dst) return;
  const p = S.players.get(e.src), q = S.players.get(e.dst);
  if (!p?.path || !q || q.combatUntil + 8000 < S.t || q.hp - e.amount > q.mhp * 0.85) return;
  if (has(p, 'mercy-3')) lay(S, q, 'shield', 4, 0.05, p, q.mhp * 0.05);
  if (S.t < p.pathLive.healAt) return;
  p.pathLive.healAt = S.t + 1500; gain(S, p, 'mercy', 1.5);
}

// ---------- deeds, kills and the road ----------
const DEEDS = { aid: ['mercy', 25], defend: ['mercy', 6], restore: ['mercy', 14], mend: ['mercy', 14], bounty: ['hunt', 25], story: ['mercy', 12], build: ['craft', 15], harm: ['ruin', 16], wreck: ['ruin', 12], overhunt: ['ruin', 10], trespass: ['ruin', 12], riftClear: ['road', 35] };
export function deed(S, p, d) {
  const w = p.path && Object.hasOwn(DEEDS, d.kind) ? DEEDS[d.kind] : null;
  if (w) gain(S, p, w[0], w[1] * clamp(Number.isFinite(d.weight) ? d.weight : 1, 0.25, 3) * fresh(S, p, d.kind));
}
export function kill(S, p, mob) {
  if (!p.path) return;
  if (mob.wild) { gain(S, p, 'hunt', 5 * fresh(S, p, 'beast')); if (has(p, 'hunt-2')) { heal(S, p, p, p.mhp * 0.04); p.mp = Math.min(p.mmp, p.mp + p.mmp * 0.04); } }
  else if ((isBoss(mob) || isWarden(mob)) && worthy(p, mob)) {
    const key = String(mob.def?.id ?? mob.model ?? mob.name).slice(0, 64), known = p.path.bosses.includes(key);
    if (!known && p.path.bosses.length < 60) { p.path.bosses.push(key); p.pathLive.checkAt = 0; if (has(p, 'hunt-5')) computeStats(p); }
    gain(S, p, 'hunt', known ? 25 * fresh(S, p, 'boss') : 70);
  }
  if (!p.alive || mob.wild) return;
  if (has(p, 'edge-5') && Math.hypot(mob.x - p.x, mob.z - p.z) - (mob.radius ?? 0.5) <= CLOSE) heal(S, p, p, p.mhp * 0.04);
  if (has(p, 'ruin-3')) lay(S, p, 'empower', 5, 0.05, p);
}
/** Ground is new once. True when this step was onto some. */
function walk(p) {
  const i = clamp(Math.floor((p.x + WORLD_HALF) / CELL), 0, SIDE - 1) + SIDE * clamp(Math.floor((p.z + WORLD_HALF) / CELL), 0, SIDE - 1), b = p.path.cells;
  if (b[i >> 3] & (1 << (i & 7))) return false;
  b[i >> 3] |= 1 << (i & 7);
  return true;
}

export function tick(S) {
  for (const p of S.players.values()) {
    if (p.bot || !p.path || S.t < p.pathLive.tickAt) continue;
    const x = p.path, v = p.pathLive; v.tickAt = S.t + 200;
    if (p.alive) {
      if (walk(p)) gain(S, p, 'road', 3);
      if (has(p, 'road-5')) for (const s of p.st) if ((s.id === 'root' || s.id === 'slow' || s.id === 'chill' || s.id === 'gravity' || s.id === 'soak') && s.freed !== s.until && s.until > S.t) { s.freed = s.until -= (s.until - S.t) / 3; p.fxVer++; }
      if (has(p, 'mercy-5') && p.hp < p.mhp * 0.2 && p.combatUntil > S.t && S.t >= v.fallAt) { v.fallAt = S.t + 180000; heal(S, p, p, p.mhp * 0.15); S.sysTo(p, 'Not yet. You find your feet.'); }
      if (has(p, 'road-3') && p.combatUntil <= S.t && p.hp < p.mhp) { p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.002); p.youDirty = true; }
    }
    for (const m of p.pets ?? []) if (m.alive && !m.kept) {
      m.kept = true;
      const stay = (has(p, 'command-2') ? 1.25 : 1) * (techniqueRank(x.tech[m.ab] ?? 0) >= 3 ? 1 + HOLD : 1);
      m.expires += (m.expires - S.t) * (stay - 1);
      if (has(p, 'command-3')) { m.mhp = Math.round(m.mhp * 1.25); m.hp = Math.round(m.hp * 1.25); }
      if (has(p, 'command-5')) m.dmg *= 1.15;
    }
    if (p.discovered.size > v.shrines) { gain(S, p, 'road', 40 * (p.discovered.size - v.shrines)); v.checkAt = 0; }
    v.shrines = p.discovered.size;
    const now = p.wilds?.xp;
    if (now) {
      for (const k of ['hunting', 'gathering', 'crafting']) {
        const more = now[k] - v.skills[k];
        if (more > 0) { gain(S, p, k === 'hunting' ? 'hunt' : 'craft', more); if (k === 'crafting' && has(p, 'craft-2') && ++v.made % 3 === 0) give(S, p, 'ore', 1); }
        v.skills[k] = now[k];
      }
    }
    if (S.t >= v.checkAt) { v.checkAt = S.t + 3000; settle(S, p); }
  }
}

// ---------- calling and ladder ----------
function facts(p) {
  const x = p.path;
  return {
    aspects: IDS.map((a) => aspectTier(x.xp[a])), ranks: Object.values(x.tech).map(techniqueRank), bosses: x.bosses.length, shrines: p.discovered.size,
    attune: p.covenant ? attuneTier((p.covenant.attune[p.oath] ?? 0) + (p.lvl - 1) * XP_PER_LEVEL, true) : 0, clan: CLAN_RANKS.findIndex((r) => r.id === clanRank(p).id),
    skill: Math.max(...Object.values(skills(p)).map(skillLevel)), ruin: aspectTier(x.xp.ruin), heresy: aspectTier(x.xp.heresy),
  };
}
const callingOf = (p) => {
  const [a, b] = p.path.held, x = p.path.xp;
  return { id: a ? pairKey(a, b) : 'novice', name: callingName(p.oath, a, b), tier: a ? Math.min(aspectTier(x[a]), b ? aspectTier(x[b]) : MAX_TIER) : 0, ...(a && { lead: a }), ...(b && { second: b }) };
};
/** Read the name and the rung again. Quiet when a hero has only just arrived. */
function settle(S, p, quiet = false) {
  const x = p.path, was = pairKey(...x.held), next = chooseCalling(x.lean, x.xp, x.held);
  if (next.join() !== x.held.join() && next.length) {
    x.held = next; touch(p);
    if (!quiet && pairKey(...next) !== was) say(S, p, { kind: 'calling', calling: pairKey(...next), name: callingName(p.oath, ...next), text: callingText(...next) });
  }
  const r = rankView(facts(p), x.rank), key = JSON.stringify(r);
  if (r.index > x.rank) {
    x.rank = r.index; computeStats(p); touch(p);
    if (!quiet) say(S, p, { kind: 'rank', rank: r.id, index: r.index, name: r.name, text: r.next ? `Next: ${r.next.name}.` : 'There is no higher name.' });
  }
  if (key !== x.ladderKey) { x.ladder = r; x.ladderKey = key; x.v++; p.youDirty = true; }
}
export const sig = (p) => p.path?.v ?? 0;
export function view(p) {
  const x = p.path, row = (xp) => Math.round(xp * 10) / 10;
  if (!x) return null;
  return {
    calling: callingOf(p), rank: x.ladder,
    aspects: Object.fromEntries(IDS.map((a) => { const t = aspectTier(x.xp[a]); return [a, { xp: row(x.xp[a]), tier: t, next: ASPECT_XP[t + 1] ?? null }]; })),
    techniques: Object.fromEntries(Object.entries(x.tech).map(([t, xp]) => [t, { xp: row(xp), rank: techniqueRank(xp) }])),
    unlocks: [...x.unlocks],
  };
}

// ---------- what the calling adds to the Oath Ultimate ----------
const RIDER = {
  edge: (S, p) => lay(S, p, 'empower', 6, 0.08, p),
  reach: (S, p) => lay(S, p, 'haste', 6, 0.18, p),
  mercy: (S, p) => { for (const q of S.players.values()) if (q.alive && (q === p || (!q.bot && !hostile(p, q) && Math.hypot(q.x - p.x, q.z - p.z) < 14))) heal(S, p, q, q.mhp * 0.08); },
  hunt: (S, p, near) => near((e) => lay(S, e, 'sunder', 6, 0.12, p)),
  craft: (S, p) => lay(S, p, 'shield', 8, 0.1, p, p.mhp * 0.1),
  road: (S, p) => { for (const s of ['root', 'slow', 'chill', 'gravity', 'soak']) removeStatus(S, p, s); lay(S, p, 'haste', 5, 0.25, p); },
  ruin: (S, p, near) => near((e) => lay(S, e, 'weaken', 6, 0.15, p)),
  vow: (S, p) => speak(S, p, 4000),
  heresy: (S, p) => { p.mp = Math.min(p.mmp, p.mp + p.mmp * 0.2); },
  command: (S, p) => { for (const m of p.pets ?? []) if (m.alive) { m.hp = m.mhp; m.expires += 10000; } },
};
export function rider(S, p, rec) {
  const lead = p.path?.held[0];
  if (!lead || aspectTier(p.path.xp[lead]) < 2 || !p.alive) return false;
  const at = Number.isFinite(rec?.x) ? rec : p, seen = new Set();
  RIDER[lead](S, p, (fn) => { for (const c of [p, at]) S.grid.forEachNear(c.x, c.z, 12, (e) => { if (!seen.has(e.id) && e.alive && e.k === 'm' && hostile(p, e)) { seen.add(e.id); fn(e); } }); });
  p.youDirty = true;
  S.sysTo(p, `${callingName(p.oath, ...p.path.held)}. ${RIDERS[lead]}`);
  return true;
}

// ---------- doors that open ----------
export const price = (S, p) => (p.path && has(p, 'road-2') ? 0.96 : 1);
/** The quiet lesson: the lightest technique of this realm the hero has not learned, never one of the deep ones. */
function lesson(p, n) {
  if (!p.path || !has(p, 'heresy-3') || n.role !== 'trainer' || n.oath === p.oath || !p.covenant || !ABILITIES_BY_OATH[n.oath]) return null;
  const all = ABILITIES_BY_OATH[n.oath].filter((a) => !p.covenant.learned.includes(a.id) && oathOfAbility(a.id) === n.oath).map((a) => ({ a, req: learnRequirements(p.oath, a.id) })).filter((o) => o.req && o.req.depth <= 2);
  all.sort((a, b) => a.req.depth - b.req.depth);
  return all[0] ? { ...all[0], gold: all[0].req.gold * 2 } : null;
}
export function options(S, p, n) {
  const l = lesson(p, n);
  return l ? [{ id: 'path-lesson', label: `Ask for the quiet lesson: ${l.a.name} (${l.gold}g)` }] : [];
}
export function choose(S, p, n, option) {
  if (option !== 'path-lesson') return null;
  const l = lesson(p, n), c = p.covenant;
  if (!l || !p.alive) return '"I have nothing more to show you."';
  if (p.combatUntil > S.t) return '"Not with that at your back."';
  if (c.learned.length >= MAX_LEARNED) return '"Your hands are full of other people’s work. Forget something first."';
  if (p.gold < l.gold) return `"${l.gold} gold. A closed door costs more than an open one."`;
  p.gold -= l.gold; c.learned.push(l.a.id); c.attune[n.oath] = (c.attune[n.oath] ?? 0) + 40; c.rev++;
  adjust(S, p, p.oath, l.req.relation === 'opposed' ? -8 : -4, 'You took a lesson behind a closed door');
  p.youDirty = p.saveDirty = true; S.persist(p);
  S.sysTo(p, `You have learned ${l.a.name}. Set it in one of your technique slots.`);
  return `"${l.a.name}. Watch once. If anyone asks, you worked it out alone."`;
}

/** Offline only: /path <aspect> <xp>, or /path all <xp>. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'path' || !p.path) return false;
  const [what, n] = rest.split(/\s+/), xp = clamp(Number(n) || 0, 0, XP_CAP);
  if (what === 'tech') { for (const ab of p.hotbar.slice(1)) practise(S, p, ab, xp); return true; }
  for (const a of what === 'all' ? IDS : IDS.includes(what) ? [what] : []) gain(S, p, a, xp);
  return true;
}
