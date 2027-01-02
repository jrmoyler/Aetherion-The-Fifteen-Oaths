// Covenant system (docs/upgrades/OPEN_WORLD.md): mastery of your own element, lessons in foreign ones,
// loyalty and suspicion in your clan, and the regard of the other fourteen realms.
// Tables and pure rules live in ../covenant.js. State: p.covenant (see fresh()).
//
// Canon limits kept here: no element is villainy by itself, nobody is attacked for what they carry,
// healing, shrines and the story are never refused, and every low state has a way back.
import { OATHS, OATH_BY_ID, regionAt } from '../oaths.js';
import { TICK_HZ } from '../protocol.js';
import { ABILITIES_BY_OATH, ABILITY_BY_ID } from '../abilities.js';
import {
  relation, related, rankOf, RANKS, RANK_BY_ID, standingTier, startStanding, HIGH_STANDING, ATTUNE_TIERS, attuneTier, nextTierXp,
  XP_PER_LEVEL, MAX_LEARNED, oathOfAbility, techniqueDepth, learnRequirements, unmetTerms, lessonSuspicion, accordTerms, MAX_ACCORDS,
  accordShare, suspicionCeiling, priceFactor, rankPerks,
} from '../covenant.js';
import { CONSUMABLES } from './data.js';
import { hostile } from './combat.js';
import { computeStats, makeConsumable } from './items.js';
import { foreignSlots, ownInstead, restoreLoadout } from './loadout.js';
import { SAFE_RADIUS } from './world.js';
import { clamp } from './util.js';
import { verdict } from '../renown.js';
import * as renown from './renown.js'; // the name each town gives you: read here for prices, refusals and greetings

export const id = 'covenant';

const START_LOYALTY = 15;
const LOG_MAX = 12;
export const DEFEND_RADIUS = SAFE_RADIUS + 170; // the approaches: camps up to about level 6
const HARM_GAP_MS = 20000;
const USE_GAP_MS = 8000;       // suspicion is weighed at most this often while casting
const QUIET_MS = 600000;       // foreign techniques unused this long: talk begins to fade
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d);
const realm = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const element = (oath) => OATH_BY_ID[oath].elementLabel;
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** What a deed is worth: loyalty when it touches your own realm, standing when it touches another. */
const DEEDS = {
  aid: { loyalty: 1, standing: 4, text: (r) => `You helped the people of ${r}` },
  defend: { loyalty: 0.35, standing: 0.6, text: (r) => `You cut down a threat on the approaches of ${r}` },
  restore: { loyalty: 1.4, standing: 5, text: (r) => `You mended what was broken in ${r}` },
  build: { loyalty: 0.8, standing: 1.5, text: (r) => `You raised a shelter in ${r} that others may use` },
  bounty: { loyalty: 1.5, standing: 5, text: (r) => `You settled a bounty for ${r}` }, // internal: a warden's board
  harm: { loyalty: -3, standing: -8, text: (r) => `You loosed destruction inside ${r}` },
  wreck: { loyalty: -1, standing: -2.5, text: (r) => `You broke what belongs to ${r}` },          // property: weight 1 a small thing, 3 a stall or a shrine lantern
  mend: { loyalty: 0.6, standing: 2, text: (r) => `You mended what was broken in ${r}, with your own hands` },
  overhunt: { loyalty: -1, standing: -3, text: (r) => `You took more from the land of ${r} than it can renew` },
  trespass: { loyalty: -2, standing: -6, text: (r) => `You built where ${r} had not given you leave` },
  story: { text: (r) => `Your choice was remembered in ${r}` },
};

/** How each clan speaks to its own: [proud, wary]. */
const VOICE = {
  'oath-01': ['The kiln is hot and your place by it is kept.', 'Set your hands where the light falls on them. We know scorched work when we see it.'],
  'oath-02': ['Your page in the Archive is clean, and it is read aloud.', 'Your page has corrections in the margin. We are still deciding whether to bind it.'],
  'oath-03': ['The line carries your name without a crackle.', 'There is noise on the line whenever you are near. Ground yourself.'],
  'oath-04': ['The water rises to meet you. Sit, tell us of the road.', 'The water has gone cloudy around you. We will wait for it to settle.'],
  'oath-05': ['The stone rings true when you cross it.', 'We hear a flaw when you walk. Stone forgives, but it does not forget.'],
  'oath-06': ['Every reed on the wall knows your step.', 'You come in off the note. Listen before you speak.'],
  'oath-07': ['The roots are glad of you. So are we.', 'Something in you has stopped growing toward us. Come into the light and be looked at.'],
  'oath-08': ['Measured, labelled, trusted. We should all be kept so well.', 'We test everything that enters the Guild. Today that includes you.'],
  'oath-09': ['Dawn finds you standing where you promised to stand.', 'We leave the lamp lit for you. We would rather you had not needed it.'],
  'oath-10': ['Your course holds. We have set instruments by it.', 'Your orbit has drifted, and we can all measure it.'],
  'oath-11': ['The Court keeps your seat, and keeps it empty for no one else.', 'The Court has noticed your absences. It notices little else.'],
  'oath-12': ['What you gave was given freely. The Covenant remembers its own.', 'A vow is a pulse. Yours has been skipping.'],
  'oath-13': ['Every mask in the house turns when you enter, and every one is smiling.', 'We know a second face when we see one. We taught you how to wear it.'],
  'oath-14': ['You arrive when you say you will. There is no higher praise here.', 'You are running to another clock. We can hear it.'],
  'oath-15': ['The load is shared, and you carry your share.', 'Something of yours has been fitted from another maker. We will want to see the drawing.'],
};

// ---------- state ----------
function fresh(p) {
  return {
    loyalty: START_LOYALTY, suspicion: 0, standing: Object.fromEntries(OATHS.filter((o) => o.id !== p.oath).map((o) => [o.id, startStanding(p.oath, o.id)])),
    accords: [], attune: { [p.oath]: 0 }, learned: [], weight: {}, log: [], heat: {},
    seen: { chain: 1, campaign: 0, tier: 0 },
  };
}

/** Heat: a memory of recent repetition that halves every `half` seconds. Returns the share a repeat still earns. */
function ease(S, c, key, half = 900, k = 0.3) {
  const h = (c.heat[key] ??= { n: 0, at: S.t });
  h.n *= 0.5 ** ((S.t - h.at) / 1000 / half); h.at = S.t;
  const share = 1 / (1 + k * h.n);
  h.n = Math.min(60, h.n + 1);
  return share;
}

function restore(S, p, raw) {
  const c = fresh(p);
  if (!isObj(raw)) {
    // A character from before clan ranks keeps the credit of the story it has already told.
    c.seen.chain = p.chainStep | 0; c.seen.campaign = p.campaignStep | 0;
    c.loyalty = Math.min(35, START_LOYALTY + Math.max(0, c.seen.chain - 1) * 2 + Math.max(0, c.seen.campaign - 1));
    return c;
  }
  c.loyalty = num(raw.loyalty, 0, 100, c.loyalty); c.suspicion = num(raw.suspicion, 0, 100, 0);
  if (isObj(raw.standing)) for (const o in c.standing) c.standing[o] = num(raw.standing[o], -100, 100, c.standing[o]);
  if (isObj(raw.attune)) for (const o of OATHS) if (Object.hasOwn(raw.attune, o.id)) c.attune[o.id] = num(raw.attune[o.id], 0, 1e6, 0);
  if (Array.isArray(raw.learned)) for (const a of raw.learned) {
    const from = typeof a === 'string' ? oathOfAbility(a) : null;
    if (from && from !== p.oath && !c.learned.includes(a) && c.learned.length < MAX_LEARNED) { c.learned.push(a); c.attune[from] ??= 0; c.weight[a] = num(raw.weight?.[a], 0, 20, 0); }
  }
  if (Array.isArray(raw.accords)) for (const o of raw.accords) if (typeof o === 'string' && Object.hasOwn(c.standing, o) && !c.accords.includes(o) && c.accords.length < MAX_ACCORDS) c.accords.push(o);
  if (Array.isArray(raw.log)) for (const e of raw.log.slice(0, LOG_MAX)) {
    if (isObj(e) && typeof e.text === 'string' && OATH_BY_ID[e.oath]) c.log.push({ at: num(e.at, 0, 1e15, 0), text: e.text.slice(0, 240), oath: e.oath, delta: num(e.delta, -200, 200, 0), stat: ['loyalty', 'suspicion', 'accord'].includes(e.stat) ? e.stat : 'standing' });
  }
  if (isObj(raw.heat)) for (const k of Object.keys(raw.heat).slice(0, 200)) if (/^[a-z]+:[a-z0-9-]{2,20}$/.test(k)) c.heat[k] = { n: num(raw.heat[k], 0, 60, 0), at: S.t };
  if (isObj(raw.seen)) for (const k in c.seen) c.seen[k] = num(raw.seen[k], 0, 1000, c.seen[k]);
  return c;
}

export function join(S, p, saved) {
  const c = p.covenant = restore(S, p, saved?.covenant);
  // Transient, never saved.
  Object.assign(c, { rev: 0, tokens: 6, tokenT: S.t, rep: null, repN: 0, usedAt: -Infinity, weighedAt: -Infinity, used: {}, harmAt: -Infinity, greeted: {}, inside: undefined, board: new Set(), bounties: p.bountiesDone ?? 0, namedAt: -Infinity });
  c.seen.tier = Math.max(c.seen.tier, isObj(saved?.covenant) ? 0 : tierOf(p, p.oath));
  c.named = rankOfPlayer(p).id;
  c.perks = perkKey(p);
  board(p, c);
  if (c.learned.length && saved?.loadout) p.hotbar = restoreLoadout(p.oath, p.cls, saved.loadout, p);
}

export function save(p) {
  const c = p.covenant, r1 = (v) => Math.round(v * 1000) / 1000, map = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r1(v)]));
  return {
    v: 1, loyalty: r1(c.loyalty), suspicion: r1(c.suspicion), standing: map(c.standing), accords: [...c.accords], attune: map(c.attune),
    learned: [...c.learned], weight: map(c.weight), log: c.log.map((e) => ({ at: e.at, text: e.text, oath: e.oath, delta: e.delta, stat: e.stat })),
    heat: Object.fromEntries(Object.entries(c.heat).filter(([, h]) => h.n > 0.2).map(([k, h]) => [k, r1(h.n)])), seen: { ...c.seen },
  };
}

const ownXp = (p) => p.covenant.attune[p.oath] + (p.lvl - 1) * XP_PER_LEVEL;
/** Practice as clients see it. Own practice counts levels; steps of five keep casts from resending the view. */
const shownXp = (p, oath) => Math.floor((oath === p.oath ? ownXp(p) : p.covenant.attune[oath] ?? 0) / 5) * 5;
const tierOf = (p, oath) => attuneTier(oath === p.oath ? ownXp(p) : p.covenant.attune[oath] ?? 0, oath === p.oath);
const rankOfPlayer = (p) => rankOf(Math.round(p.covenant.loyalty), Math.round(p.covenant.suspicion));
const perkKey = (p) => { const k = rankPerks(p.covenant.loyalty, p.covenant.suspicion); return `${k.hpPct}|${k.dmgPct}`; };

export const sig = (p) => (p.covenant ? `${p.covenant.rev}|${p.lvl}` : '');
export function view(p) {
  const c = p.covenant;
  if (!c) return null;
  const r = rankOfPlayer(p);
  return {
    loyalty: Math.round(c.loyalty), suspicion: Math.round(c.suspicion), rank: { id: r.id, name: r.name, index: r.index },
    standing: Object.fromEntries(OATHS.map((o) => [o.id, standing(p, o.id)])), accords: [...c.accords],
    attune: Object.fromEntries(Object.keys(c.attune).map((o) => [o, { xp: shownXp(p, o), tier: tierOf(p, o), next: nextTierXp(tierOf(p, o), o === p.oath) }])),
    learned: [...c.learned], foreignSlots: foreignSlots(p), log: c.log.map((e) => ({ ...e })),
  };
}

// ---------- public API ----------
/** Regard of a realm, -100..100. Your own realm's is what loyalty is left once suspicion has been weighed. */
export function standing(p, oath) {
  const c = p?.covenant;
  if (!c) return 0;
  return Math.round(oath === p.oath ? clamp(c.loyalty - c.suspicion, -100, 100) : c.standing[oath] ?? 0);
}
/** Techniques a player has been taught by a realm. */
export const lessonsFrom = (p, oath) => p.covenant.learned.filter((a) => oathOfAbility(a) === oath).length;
export const hasAccord = (p, oath) => !!p?.covenant?.accords.includes(oath);
export const foreignTier = (p, oath) => (p?.covenant && OATH_BY_ID[oath] ? tierOf(p, oath) : 0);
/** Both sides content: a realm that thinks well of you, and an accord from your own clan. */
export const sanctioned = (p, oath) => hasAccord(p, oath) && standing(p, oath) >= HIGH_STANDING;
export const rank = (p) => (p?.covenant ? rankOfPlayer(p) : RANK_BY_ID.initiate);
export const priceMul = (p, oath) => (!p?.covenant ? 1 : priceFactor(oath === p.oath ? { rank: rank(p) } : { standing: standing(p, oath) }));

function touch(p) { p.covenant.rev++; p.youDirty = true; p.saveDirty = true; }

/** One plain sentence per change. A repeat of a recent sentence adds to it instead of burying the rest. */
function note(S, p, oath, stat, delta, text) {
  const c = p.covenant, at = S.serverTime();
  const i = c.log.findIndex((e) => e.text === text && e.oath === oath && e.stat === stat && at - e.at < 3600000);
  const e = i >= 0 ? c.log.splice(i, 1)[0] : { text, oath, stat, delta: 0 };
  e.at = at; e.delta = Math.round((e.delta + delta) * 100) / 100;
  c.log.unshift(e);
  if (c.log.length > LOG_MAX) c.log.length = LOG_MAX;
  touch(p);
}
const sentence = (t) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 200).replace(/[.\s]+$/, ''); return s || 'Word of you has travelled'; };

/** Loyalty and suspicion in your own clan. `delta` in the log is the change in how the clan regards you. */
function clan(S, p, { loyalty = 0, suspicion = 0 }, text) {
  const c = p.covenant, l0 = c.loyalty, s0 = c.suspicion;
  if (loyalty > 0) loyalty *= 1 - c.loyalty / 125; // the last steps are the slowest
  c.loyalty = clamp(l0 + loyalty, 0, 100); c.suspicion = clamp(s0 + suspicion, 0, 100);
  const dl = c.loyalty - l0, ds = c.suspicion - s0;
  if (!dl && !ds) return;
  const s = sentence(text);
  note(S, p, p.oath, dl ? 'loyalty' : 'suspicion', dl || -ds, dl > 0 && ds < 0 ? `${s}, and the clan's doubts eased.` : dl < 0 && ds > 0 ? `${s}, and the clan has begun to wonder.` : `${s}.`);
  const k = perkKey(p);
  if (k !== c.perks) { c.perks = k; computeStats(p); }
}

/**
 * Change a realm's regard by `delta` for `reason` (one sentence). Gains slow as standing climbs; kin of the
 * realm share a little of any change, and those opposed to it cool slightly when it is pleased.
 * For the player's own realm, `delta` is weighed as loyalty at half value.
 */
export function adjust(S, p, oath, delta, reason) {
  const c = p?.covenant;
  if (!c || !OATH_BY_ID[oath] || !Number.isFinite(delta) || !delta) return;
  delta = clamp(delta, -100, 100);
  if (oath === p.oath) return clan(S, p, { loyalty: delta / 2, suspicion: delta > 0 ? -Math.min(c.suspicion, delta / 2) : 0 }, reason);
  const before = c.standing[oath];
  if (delta > 0 && before > 0) delta *= 1 - before / 125;
  c.standing[oath] = clamp(before + delta, -100, 100);
  const moved = c.standing[oath] - before, heard = [];
  if (Math.abs(delta) >= 1) {
    const ripple = (kind, d) => { for (const o of related(oath, kind)) if (o !== p.oath) { c.standing[o] = clamp(c.standing[o] + d, -100, 100); if (kind === 'kin') heard.push(realm(o)); lapse(S, p, o); } };
    ripple('kin', delta * 0.15);
    if (delta > 0) ripple('opposed', -delta * 0.08);
  }
  note(S, p, oath, 'standing', moved, `${sentence(reason)}${heard.length ? `, and word of it reached ${list(heard)}` : ''}.`);
  lapse(S, p, oath);
}

/** An accord needs someone on the other side of it. */
function lapse(S, p, oath) {
  const c = p.covenant;
  if (!c.accords.includes(oath) || standing(p, oath) >= 20) return;
  c.accords = c.accords.filter((o) => o !== oath);
  note(S, p, oath, 'accord', 0, `The accord over ${element(oath)} lapsed, because ${realm(oath)} no longer speaks for you.`);
  S.sysTo(p, `Your accord with ${realm(oath)} has lapsed.`);
}

// ---------- deeds ----------
export function deed(S, p, d) {
  const c = p.covenant, def = Object.hasOwn(DEEDS, d.kind) ? DEEDS[d.kind] : null;
  if (!c || !def || !OATH_BY_ID[d.oath]) return;
  const weight = num(d.weight, 0, 5, 1), own = d.oath === p.oath;
  const text = typeof d.detail?.text === 'string' ? d.detail.text : def.text(realm(d.oath));
  if (d.kind === 'story') return adjust(S, p, d.oath, num(d.detail?.delta, -40, 40, 0) * weight, text);
  let v = (own ? def.loyalty : def.standing) * weight;
  if (d.kind === 'wreck') { // what breaks in a real fight counts for little, and a newcomer's first mistake for nothing
    if (renown.fighting(S, p, d.x, d.z)) v *= 0.25;
    else if (renown.caution(S, p, d.oath, 'ruin')) return;
  }
  if (v > 0) v *= ease(S, c, `${d.kind}:${d.oath}`); // the same kindness in the same place, again
  if (own) clan(S, p, { loyalty: v, suspicion: v > 0 ? -Math.min(c.suspicion, v) : 0 }, text);
  else adjust(S, p, d.oath, v, text);
}

function nearestSanctuary(S, x, z) { const o = regionAt(x, z); return { oath: o.id, d: Math.hypot(o.center[0] - x, o.center[1] - z) }; }
const ROLE = { common: 1, veteran: 1.5, elite: 2.5, boss: 5 };

export function kill(S, p, mob) {
  const c = p.covenant;
  if (!c || mob.lvl < p.lvl - 7) return;
  const role = ROLE[mob.role] ?? 1;
  // Whatever you fought with, you understand a little better.
  practise(S, p, p.oath, 2 * role);
  for (const o in c.used) if (o !== p.oath && S.t - c.used[o] < 12000) practise(S, p, o, 2 * role);
  const at = nearestSanctuary(S, mob.x, mob.z);
  if (!mob.wild && at.d < DEFEND_RADIUS) S.deed(p, { kind: 'defend', oath: at.oath, x: mob.x, z: mob.z, weight: role });
}

/** A fight that is really happening: something hostile that has chosen whom to attack, has got in among the houses, or is all but upon them. A creature idling beyond the wall is not one. */
export function fightNear(S, p, x, z) {
  const f = (e) => e.alive && e !== p && e.k !== 'n' && hostile(p, e) && (e.k === 'p' ? e.combatUntil > S.t : !!e.target || (!e.wild && Math.min(Math.hypot(e.x - p.x, e.z - p.z), Math.hypot(e.x - x, e.z - z)) < 18) || (!e.wild && nearestSanctuary(S, e.x, e.z).d < SAFE_RADIUS));
  return S.grid.any(p.x, p.z, 45, f) || S.grid.any(x, z, 45, f);
}
/** A living enemy worth fighting, close to the caster or the aim. */
function enemyNear(S, p, x, z, r, worthy) {
  const f = (e) => e.alive && e !== p && e.k !== 'n' && hostile(p, e) && (!worthy || (e.k === 'm' && e.lvl >= p.lvl - 7));
  return S.grid.any(p.x, p.z, r, f) || S.grid.any(x, z, r, f);
}

export function cast(S, p, ab, slot, aim) {
  const c = p.covenant;
  if (!c) return;
  const x = Number.isFinite(aim?.x) ? aim.x : p.x, z = Number.isFinite(aim?.z) ? aim.z : p.z;
  if (p.combatUntil > S.t && enemyNear(S, p, x, z, 35, true)) {
    const oath = ab.foreign ?? p.oath, basic = ab.kind === 'basic';
    // Repeating one technique teaches less each time; varying them teaches most.
    if (c.rep === ab.id) c.repN = Math.min(6, c.repN + 1); else { c.rep = ab.id; c.repN = 0; }
    practise(S, p, oath, (basic ? 0.25 : 1) * Math.max(0.3, 1 - c.repN * 0.15));
    if (!basic) c.used[oath] = S.t;
  }
  if (ab.foreign) { c.usedAt = S.t; witness(S, p, ab); }
  if (ab.shape === 'zone' && ab.damage > 0) ruin(S, p, ab, slot, x, z);
}

/** Practice in an element; the deeper tiers of your own please the clan. */
function practise(S, p, oath, xp) {
  const c = p.covenant;
  if (oath !== p.oath && relation(p.oath, oath) === 'opposed') xp *= 0.75;
  const t0 = tierOf(p, oath), x0 = shownXp(p, oath);
  c.attune[oath] = Math.min(1e6, (c.attune[oath] ?? 0) + xp);
  p.saveDirty = true;
  if (shownXp(p, oath) !== x0) touch(p);
  const t = tierOf(p, oath);
  if (oath !== p.oath && t > t0) S.sysTo(p, `Your ${element(oath)} is now ${ATTUNE_TIERS[t]}.`);
}

/**
 * A realm receives a hero, or thanks them for its work (rites.js): practice without a fight. `atLeast` lifts foreign practice to
 * a first footing and never lowers what is already there; the rest is loyalty at home, or standing abroad.
 */
export function welcome(S, p, oath, { xp = 0, atLeast = 0, loyalty = 0, standing: regard = 0, text = '' }) {
  const c = p?.covenant; if (!c || !OATH_BY_ID[oath]) return;
  const have = c.attune[oath] ?? 0, need = Math.max(0, atLeast - have);
  if (need > 0) practise(S, p, oath, relation(p.oath, oath) === 'opposed' && oath !== p.oath ? need / 0.75 : need);
  if (xp > 0) practise(S, p, oath, xp);
  if (loyalty) clan(S, p, { loyalty }, text);
  if (regard) adjust(S, p, oath, regard, text);
}

/** Your clan weighs a foreign technique used in the open, most of all on its own ground. */
function witness(S, p, ab) {
  const c = p.covenant, oath = ab.foreign, rel = relation(p.oath, oath);
  if (S.t - c.weighedAt < USE_GAP_MS) return;
  c.weighedAt = S.t;
  const pact = sanctioned(p, oath);
  if (pact && rel !== 'opposed') return;
  const same = c.learned.map(oathOfAbility).filter((o) => relation(p.oath, o) === rel);
  const deepest = Math.max(0, ...same.map((o) => tierOf(p, o)));
  const room = suspicionCeiling(rel, same.length, deepest, pact) - c.suspicion;
  if (room <= 0) return;
  const base = { kin: 0.02, neutral: 0.06, opposed: 0.14 }[rel];
  const seen = S.regionOf(p.x, p.z) === p.oath ? 1.5 : 0.75;
  clan(S, p, { suspicion: Math.min(room, base * seen * (1 + 0.15 * (techniqueDepth(ab.id) - 1)) * (pact ? accordShare(rel) : 1)) },
    `You were seen using ${element(oath)}, which ${realm(p.oath)} ${rel === 'opposed' ? 'has always stood against' : rel === 'kin' ? 'counts as kin' : 'did not teach you'}`);
}

/** Area destruction inside a sanctuary. A fight that has come to the plaza is never an offence. */
function ruin(S, p, ab, slot, x, z) {
  const c = p.covenant;
  if (S.t - c.harmAt < HARM_GAP_MS || p.duel) return;
  const at = nearestSanctuary(S, x, z);
  if (at.d >= SAFE_RADIUS || (p.renown ? renown.fighting(S, p, x, z) : fightNear(S, p, x, z))) return;
  c.harmAt = S.t;
  if (renown.caution(S, p, at.oath, 'ruin', verdict(at.oath, ab))) return;
  const bitter = relation(at.oath, ab.foreign ?? p.oath) === 'opposed';
  S.deed(p, { kind: 'harm', oath: at.oath, x, z, weight: (slot === 5 ? 1.5 : 1) * (bitter ? 1.5 : 1), detail: { text: `You loosed ${ab.name} inside ${realm(at.oath)}` } });
  S.sysTo(p, `${OATH_BY_ID[at.oath].name} will remember that.`);
}

// ---------- once a second ----------
function board(p, c) { c.board.clear(); for (const q of p.quests.values()) if (q.kind === 'bounty') c.board.add(q.id.slice(7)); }

export function tick(S) {
  if (S.tickN % TICK_HZ !== 7) return;
  for (const p of S.players.values()) {
    const c = p.covenant;
    if (p.bot || !c) continue;
    // Work for the clan: story steps, and bounties settled anywhere.
    const chain = p.chainStep | 0, act = p.campaignStep | 0;
    if (chain > c.seen.chain) { const n = chain - c.seen.chain; c.seen.chain = chain; clan(S, p, { loyalty: 2.5 * n, suspicion: -3 * n }, `You finished what ${realm(p.oath)} asked of you`); }
    if (act > c.seen.campaign) { const n = act - c.seen.campaign; c.seen.campaign = act; clan(S, p, { loyalty: 1.5 * n, suspicion: -2 * n }, `You carried the ward's business for ${realm(p.oath)}`); }
    const done = p.bountiesDone ?? 0;
    if (done > c.bounties) for (const o of c.board) if (OATH_BY_ID[o] && !p.quests.has(`bounty-${o}`)) S.deed(p, { kind: 'bounty', oath: o });
    c.bounties = done; board(p, c);
    const tier = tierOf(p, p.oath);
    if (tier > c.seen.tier) {
      const n = tier - c.seen.tier; c.seen.tier = tier;
      clan(S, p, { loyalty: 4 * n }, `Your ${element(p.oath)} is now ${ATTUNE_TIERS[tier]}, and ${realm(p.oath)} takes pride in it`);
      S.sysTo(p, `Your ${element(p.oath)} is now ${ATTUNE_TIERS[tier]}.`);
    }
    if (c.suspicion > 0 && S.t - c.usedAt > QUIET_MS && S.t >= (c.fadeAt ?? 0)) {
      if (c.fadeAt) clan(S, p, { suspicion: -Math.min(c.suspicion, 0.25) }, 'You kept to your own element, and the talk about you faded');
      c.fadeAt = S.t + 60000;
    }
    const r = rankOfPlayer(p);
    if (r.id !== c.named && S.t - c.namedAt > 15000) {
      const up = r.index > RANK_BY_ID[c.named].index;
      c.named = r.id; c.namedAt = S.t;
      S.sysTo(p, r.low && !up ? `Your clan now calls you ${r.name}. The Oathkeeper of ${realm(p.oath)} will tell you the way back.` : `${OATH_BY_ID[p.oath].name} names you ${r.name}. ${r.perk}`);
    }
    guards(S, p, c);
  }
}

/** The gate notices who comes in. */
function guards(S, p, c) {
  const at = nearestSanctuary(S, p.x, p.z), inside = at.d < SAFE_RADIUS ? at.oath : null, was = c.inside;
  c.inside = inside;
  if (!inside || inside === was || was === undefined || (S.t < (c.greeted[inside] ?? 0) && !renown.fresh(p, inside))) return;
  const named = renown.gateLine(p, inside);
  if (named) { renown.fresh(p, inside); c.greeted[inside] = S.t + 600000; return renown.tell(S, p, inside, named, false); }
  let line = null;
  if (inside === p.oath) {
    const r = rankOfPlayer(p);
    if (r.id === 'oathbreaker') line = 'The gate wardens fall silent as you pass. "You may walk here. Do not mistake that for welcome."';
    else if (r.low) line = 'A gate warden watches your hands. "The Oathkeeper has been asking after you."';
    else if (r.index >= RANK_BY_ID.steward.index) line = `The gate wardens straighten. "${r.name}. The road is better for you."`;
  } else {
    const t = standingTier(standing(p, inside));
    if (t.index <= 1) line = 'A gate warden keeps pace with you. "The shrine is open to everyone. The market is another matter."';
    else if (t.index >= 5) line = `A gate warden lifts the bar before you reach it. "${OATH_BY_ID[inside].name} knows you. Go on through."`;
  }
  if (!line) return;
  c.greeted[inside] = S.t + 600000;
  S.sysTo(p, line);
}

// ---------- townsfolk ----------
export const price = (S, p, n) => (n.role === 'quartermaster' || n.role === 'artisan' ? priceMul(p, n.oath) : 1);

/** Who will not deal with this player. Trainers (healing), shrines, wardens, Oathkeepers and chroniclers always will. */
export function service(S, p, n) {
  if (!p.covenant || (n.role !== 'quartermaster' && n.role !== 'artisan')) return null;
  const named = renown.refusal(p, n);
  if (named) return named;
  if (n.oath === p.oath) {
    const r = rankOfPlayer(p);
    if (r.id === 'oathbreaker') return n.role === 'artisan' ? '"I put our mark on everything I mend. I will not put it on that. Speak to the Oathkeeper."' : '"The stores are for the clan. Draughts I will sell to anyone who bleeds, at the door, and for more than you would like."';
    if (r.id === 'suspect' && n.role === 'artisan') return '"Not until the Oathkeeper is satisfied. I have an apprentice to think of."';
    return null;
  }
  const t = standingTier(standing(p, n.oath));
  if (t.id === 'reviled') return n.role === 'artisan' ? `"You know what you did to ${realm(n.oath)}. Take your blade and your coin elsewhere."` : `"I sell to ${realm(n.oath)} and its friends. A draught, if you are hurt. Nothing else."`;
  if (t.id === 'distrusted' && n.role === 'artisan') return '"We have no quarrel I wish to sharpen. Make amends first."';
  return null;
}

export function greet(S, p, n) {
  const c = p.covenant;
  if (!c) return null;
  const named = renown.greeting(p, n);
  if (named) return named;
  if (n.oath === p.oath) {
    const r = rankOfPlayer(p), [proud, wary] = VOICE[n.oath];
    if (n.role === 'oathkeeper') return r.low ? `${n.name} does not rise. "${wary}"` : r.index >= RANK_BY_ID.adept.index ? `${n.name} comes to meet you. "${proud}"` : null;
    if (n.role === 'trainer' && r.low) return '"Your wounds I will close. That was never a question. The rest is between you and the Oathkeeper."';
    if (n.role === 'warden' && r.low) return '"There is work beyond the ring, and it does not care what they call you. Neither do I, once it is done."';
    if (n.role === 'warden' && r.index >= RANK_BY_ID.steward.index) return `"${r.name}. The approaches have been quieter since you took an interest. There is always more."`;
    return null;
  }
  const t = standingTier(standing(p, n.oath)), rel = relation(n.oath, p.oath);
  if (n.role === 'oathkeeper') {
    if (t.index <= 1) return `${n.name} waits for you to speak first. "${OATH_BY_ID[n.oath].name} keeps accounts. Yours is overdue, and it can still be paid."`;
    if (t.index >= 5) return `${n.name} makes room beside the glass. "You were not born to ${element(n.oath)}, and you have stood up for it. That is the rarer thing."`;
    return null;
  }
  if (n.role === 'trainer') {
    if (t.index <= 1) return '"Sit. I mend whoever is hurt. I do not teach whoever is hurt."';
    if (rel === 'opposed') return `"You carry ${element(p.oath)}. Our work and yours undo each other, and that is no reason to be rude. If you want to learn what we know, earn it, and think of what they will say at home."`;
    if (rel === 'kin') return `"${element(p.oath)}. We have always worked well beside your people. Rest here, or ask me what ${element(n.oath)} can teach you."`;
    return `"An outsider's hands, but steady. Rest here, or ask me what ${element(n.oath)} can teach you."`;
  }
  if (n.role === 'quartermaster' && t.index >= 4) return `"I heard what you did for us. You will find that ${realm(n.oath)} has a second price list."`;
  if (n.role === 'quartermaster' && (t.index === 1 || t.index === 2)) return '"Coin is coin. Yours just weighs a little less today."';
  return null;
}

export function options(S, p, n) {
  const c = p.covenant, out = [];
  if (!c) return out;
  const home = n.oath === p.oath;
  if (n.role === 'trainer') {
    if (home) out.push({ id: 'cov-depth', label: `How deep is my ${element(p.oath)}?` });
    else out.push({ id: 'cov-p-0', label: `Teach me ${element(n.oath)}` });
  }
  if (n.role === 'oathkeeper') {
    out.push({ id: 'cov-regard', label: home ? 'How does the clan regard me?' : `How does ${realm(n.oath)} regard me?` });
    if (home) for (const o of candidates(p)) out.push({ id: `cov-accord-${o}`, label: `Ask for an accord over ${element(o)} (${accordTerms(p.oath, o).gold}g)` });
    const fine = penance(S, p, n.oath);
    if (fine) out.push({ id: 'cov-atone', label: `Make amends (${fine}g)` });
  }
  if (n.role === 'quartermaster' && service(S, p, n)) out.push({ id: 'cov-draught', label: `Buy a ${CONSUMABLES.potion.name} at the door (${CONSUMABLES.potion.price * 2}g)` });
  return out;
}

const TEACH_PAGE = 6;
const INFAMOUS = '"I will close your wounds. I will not put another weapon in your hands, not with that name on you. Speak to the warden first."';
export function choose(S, p, n, opt) {
  if (!p.covenant || !opt.startsWith('cov-') || !p.alive) return null;
  const c = p.covenant, home = n.oath === p.oath;
  if (opt === 'cov-draught' && n.role === 'quartermaster' && service(S, p, n)) {
    const cost = CONSUMABLES.potion.price * 2;
    if (p.gold < cost) return '"Then sit with the trainer. That costs nothing, for anyone."';
    if (!S.giveItem(p, makeConsumable(S.rng, 'potion', 1))) return '"You have nowhere to put it."';
    p.gold -= cost; return '"There. Drink it on the road."';
  }
  if (n.role === 'oathkeeper') {
    if (opt === 'cov-regard') return regard(S, p, n);
    if (opt === 'cov-atone') return atone(S, p, n.oath);
    if (home && opt.startsWith('cov-accord-')) return accord(S, p, opt.slice(11));
    return null;
  }
  if (n.role !== 'trainer') return null;
  if (home) {
    if (opt !== 'cov-depth') return null;
    const t = tierOf(p, p.oath), next = nextTierXp(t, true), slots = foreignSlots(p);
    return `"${element(p.oath)}: ${ATTUNE_TIERS[t]}. ${next ? `You are ${Math.max(1, Math.round(next - ownXp(p)))} steps of practice from ${ATTUNE_TIERS[t + 1]}. Fight with it, and vary your hand.` : 'There is nothing left that I can show you.'} With a root that deep you could carry ${slots} foreign technique${slots === 1 ? '' : 's'}, if you must."`;
  }
  if (renown.infamous(p, n.oath)) return INFAMOUS;
  const catalog = ABILITIES_BY_OATH[n.oath], [, kind, i] = opt.split('-'), at = Number(i);
  if (!Number.isInteger(at) || at < 0) return null;
  if (kind === 'p') {
    const lessons = catalog.map((a, k) => ({ a, k, req: learnRequirements(p.oath, a.id) })).filter((l) => !c.learned.includes(l.a.id)).sort((a, b) => a.req.depth - b.req.depth || a.k - b.k);
    const page = at * TEACH_PAGE < lessons.length ? at : 0, rows = lessons.slice(page * TEACH_PAGE, (page + 1) * TEACH_PAGE);
    const opts = rows.map((l) => ({ id: `cov-t-${l.k}`, label: `${l.a.name} (${l.req.gold}g${unmetTerms(l.req, have(p, l.a.id)).length ? ', not yet' : ''})` }));
    if ((page + 1) * TEACH_PAGE < lessons.length) opts.push({ id: `cov-p-${page + 1}`, label: 'What else?' });
    return say(S, p, n, `"${{ kin: 'Your people will hardly mind.', neutral: 'Your people may ask why.', opposed: 'Your people will mind, and you should know that before you pay me.' }[relation(p.oath, n.oath)]} Your ${element(n.oath)} is ${ATTUNE_TIERS[tierOf(p, n.oath)].toLowerCase()}. Which?"`, opts);
  }
  const a = catalog[at];
  if (!a) return null;
  if (kind === 't') {
    const req = learnRequirements(p.oath, a.id), unmet = unmetTerms(req, have(p, a.id));
    const back = { id: 'cov-p-0', label: 'Show me the others' };
    if (unmet.length) return say(S, p, n, `"${a.name}. Not yet." ${unmet.join(' ')}`, [back]);
    const pact = sanctioned(p, n.oath);
    return say(S, p, n, `"${a.name}. ${req.gold} gold, and an hour of falling over." ${pact && req.relation !== 'opposed' ? `Your accord covers this. ${OATH_BY_ID[p.oath].name} will not object.` : { kin: `${OATH_BY_ID[p.oath].name} will barely remark on it.`, neutral: `${OATH_BY_ID[p.oath].name} will grow a little more suspicious of you.`, opposed: `${OATH_BY_ID[p.oath].name} will take this badly. Suspicion will rise${pact ? ', though your accord softens it' : ''}, and it will rise again each time you are seen using it.` }[req.relation]}`,
      [{ id: `cov-l-${at}`, label: `Take the lesson (${req.gold}g)` }, back]);
  }
  return kind === 'l' ? learn(S, p, a.id) : null;
}
function say(S, p, n, text, opts) { S.evTo(p, { type: 'npc', id: p.id, npc: n.id, name: n.name, role: n.role, text, options: [...opts, { id: 'bye', label: 'Farewell' }] }); return true; }

function regard(S, p, n) {
  const c = p.covenant, called = renown.clearLine(p, n.oath), way = called && ` ${called}`;
  if (n.oath !== p.oath) {
    const v = standing(p, n.oath), t = standingTier(v);
    return `"${t.name}, at ${v}. ${v < 0 ? 'Help our people, keep our approaches clear, or pay what is owed.' : v < HIGH_STANDING ? 'Help our people and settle the warden\'s bounties, and that will change.' : 'If your own clan would put it in writing, no one would question you for carrying both.'}${way}"`;
  }
  const r = rankOfPlayer(p), next = RANKS[r.index + 1], loyal = Math.round(c.loyalty), sus = Math.round(c.suspicion);
  const more = r.low ? 'Clear our approaches, settle our bounties, make amends in coin, or give up what you learned elsewhere. Any of these is a way back.'
    : next ? `${next.name} is earned at ${next.min} loyalty.` : 'There is no higher place to give you.';
  return `"We call you ${r.name}. Loyalty ${loyal}, suspicion ${sus}. ${more}${way}"`;
}

// ---------- requests ----------
const have = (p, abilityId) => { const o = oathOfAbility(abilityId); return { level: p.lvl, gold: p.gold, standing: standing(p, o), tier: tierOf(p, o), accord: hasAccord(p, o) }; };
const atRest = (S, p) => p.alive && !p.casting && p.combatUntil <= S.t && !p.duel;

function learn(S, p, abilityId) {
  const c = p.covenant, req = learnRequirements(p.oath, abilityId);
  if (!req) return oathOfAbility(abilityId) === p.oath ? 'That technique already belongs to your Oath.' : 'No one here knows that technique.';
  const a = ABILITY_BY_ID[abilityId];
  if (c.learned.includes(abilityId)) return `You already know ${a.name}.`;
  if (!S.nearNpc(p, `n-${req.oath}-trainer`)) return `Only the trainer of ${realm(req.oath)} can teach you ${a.name}. Go and stand before them.`;
  if (renown.infamous(p, req.oath)) return INFAMOUS;
  if (!atRest(S, p)) return 'Catch your breath before you ask for a lesson.';
  if (c.learned.length >= MAX_LEARNED) return 'You are carrying too many borrowed techniques. Forget one first.';
  const unmet = unmetTerms(req, have(p, abilityId));
  if (unmet.length) return unmet.join(' ');
  p.gold -= req.gold;
  c.learned.push(abilityId);
  c.attune[req.oath] = (c.attune[req.oath] ?? 0) + 40;
  const pact = sanctioned(p, req.oath), sus = lessonSuspicion(req.relation, req.depth) * (pact ? accordShare(req.relation) : 1), s0 = c.suspicion;
  if (sus) clan(S, p, { suspicion: sus, loyalty: req.relation === 'opposed' && !pact ? -1 : 0 }, `You took a lesson in ${element(req.oath)} from ${realm(req.oath)}`);
  c.weight[abilityId] = c.suspicion - s0;
  touch(p); S.persist(p);
  S.sysTo(p, `You have learned ${a.name}. Set it in one of your technique slots.`);
  return `"${a.name}. Again, slower. There. It is yours now, and so is whatever they say about it."`;
}

function forget(S, p, abilityId) {
  const c = p.covenant, i = c.learned.indexOf(abilityId);
  if (i < 0) return 'You have not learned that technique.';
  if (!atRest(S, p) || p.cds.some((cd) => cd > S.t)) return 'Let go of a technique at rest: leave combat and wait for your cooldowns.';
  const from = oathOfAbility(abilityId), rel = relation(p.oath, from), count = () => c.learned.filter((a) => relation(p.oath, oathOfAbility(a)) === rel).length;
  c.learned.splice(i, 1);
  if (!c.learned.some((a) => oathOfAbility(a) === from)) c.attune[from] = Math.round((c.attune[from] ?? 0) / 2); // hands forget too
  const slot = p.hotbar.findIndex((a, k) => k && a.id === abilityId);
  if (slot > 0) p.hotbar = p.hotbar.map((a, k) => (k === slot ? ownInstead(p.oath, p.cls, slot - 1, p.hotbar.slice(1)) : a));
  // Part of what the lesson cost you is forgiven, and use can no longer hold suspicion above the new ceiling.
  const tier = Math.max(0, ...c.learned.map(oathOfAbility).filter((o) => relation(p.oath, o) === rel).map((o) => tierOf(p, o)));
  const over = rel === 'opposed' ? Math.max(0, c.suspicion - Math.max(10, suspicionCeiling(rel, count(), tier))) * 0.5 : 0;
  const relief = Math.min(c.suspicion, Math.max((c.weight[abilityId] ?? 0) * 0.75, over));
  delete c.weight[abilityId];
  const name = ABILITY_BY_ID[abilityId].name;
  if (relief > 0) clan(S, p, { suspicion: -relief }, `You gave up ${name}`);
  touch(p); S.persist(p);
  return `You let go of ${name}. Your hands will forget it within the week.`;
}

/** Realms far enough along that an accord is worth offering in dialogue. */
const candidates = (p) => OATHS.map((o) => o.id).filter((o) => o !== p.oath && !hasAccord(p, o) && standing(p, o) >= accordTerms(p.oath, o).standing).slice(0, 4);

function accord(S, p, oath) {
  const c = p.covenant, t = typeof oath === 'string' ? accordTerms(p.oath, oath) : null;
  if (!t) return 'Name a realm other than your own.';
  if (hasAccord(p, oath)) return `You already hold an accord over ${element(oath)}.`;
  if (!S.nearNpc(p, `n-${p.oath}-oathkeeper`)) return `Only the Oathkeeper of ${realm(p.oath)} can grant an accord. Go and stand before them.`;
  if (c.accords.length >= MAX_ACCORDS) return `${OATH_BY_ID[p.oath].name} will sanction no more than ${MAX_ACCORDS} accords.`;
  if (t.relation === 'opposed' && c.accords.some((o) => relation(p.oath, o) === 'opposed')) return 'Your clan has already swallowed one accord with an opposed element. It will not swallow two.';
  if (c.suspicion >= t.suspicion) return `Your clan will not put its name beside yours while suspicion stands at ${Math.round(c.suspicion)}. Bring it under ${t.suspicion}.`;
  if (Math.round(c.loyalty) < t.loyalty) return `The clan grants such an accord at ${t.loyalty} loyalty. You are at ${Math.round(c.loyalty)}.`;
  if (standing(p, oath) < t.standing) return `${OATH_BY_ID[oath].name} must hold you at ${t.standing} standing. You are at ${standing(p, oath)}.`;
  if (p.gold < t.gold) return `The witnesses and the seal cost ${t.gold} gold.`;
  p.gold -= t.gold;
  c.accords.push(oath);
  if (t.loyaltyCost) clan(S, p, { loyalty: -t.loyaltyCost }, `You asked ${realm(p.oath)} to accept ${element(oath)}, and it cost you friends`);
  note(S, p, oath, 'accord', 0, t.relation === 'opposed' ? `${OATH_BY_ID[p.oath].name} signed an accord that softens its suspicion of your ${element(oath)}.` : `${OATH_BY_ID[p.oath].name} signed an accord that lets you carry ${element(oath)} openly.`);
  S.persist(p);
  return t.relation === 'opposed' ? `"Both seals are on it. It will not make them like it. It will make them hesitate, and that is worth ${t.gold} gold."`
    : `"Both seals are on it. While ${realm(oath)} speaks well of you, no one here will question your ${element(oath)}."`;
}

/** Gold asked for amends, or 0 when nothing is owed. Repeated purchase grows dearer. */
function penance(S, p, oath) {
  const c = p.covenant, own = oath === p.oath, r = rankOfPlayer(p);
  const debt = Math.max(own ? Math.max(Math.round(c.suspicion), r.low ? 10 : 0) : Math.max(0, -standing(p, oath)), renown.shame(p, oath) ? 15 : 0);
  if (debt < 5) return 0;
  const h = c.heat[`atone:${oath}`], again = h ? h.n * 0.5 ** ((S.t - h.at) / 1000 / 2400) : 0;
  return Math.round((40 + 8 * p.lvl + 3 * debt) * (1 + again));
}
function atone(S, p, oath) {
  const c = p.covenant;
  if (!OATH_BY_ID[oath]) return 'Name the realm you would make amends to.';
  if (!S.nearNpc(p, `n-${oath}-oathkeeper`)) return `Amends are made in person, to the Oathkeeper of ${realm(oath)}.`;
  const gold = penance(S, p, oath);
  if (!gold) return `${OATH_BY_ID[oath].name} holds nothing against you that needs amends.`;
  if (p.gold < gold) return `Amends would cost ${gold} gold. If you have no coin, clear the approaches of ${realm(oath)}: deeds are counted too.`;
  p.gold -= gold;
  ease(S, c, `atone:${oath}`, 2400);
  if (oath === p.oath) clan(S, p, { suspicion: -Math.min(c.suspicion, 15), loyalty: c.loyalty < 25 ? 3 : 0 }, `You made amends to ${realm(oath)}`);
  else { const v = c.standing[oath]; c.standing[oath] = Math.max(v, Math.min(0, v + 15)); note(S, p, oath, 'standing', c.standing[oath] - v, `You made amends to ${realm(oath)}.`); }
  renown.atoned(S, p, oath);
  S.persist(p);
  return '"It is written down, and so is what it answers. Go on. Give us no cause to turn back a page."';
}

const OPS = { learn: (S, p, m) => learn(S, p, m.id), forget: (S, p, m) => forget(S, p, m.id), accord: (S, p, m) => accord(S, p, m.oath), atone: (S, p, m) => atone(S, p, m.oath ?? p.oath) };
export const messages = {
  covenant(S, p, m) {
    const c = p.covenant;
    if (!c) return;
    c.tokens = Math.min(6, c.tokens + (S.t - c.tokenT) / 500); c.tokenT = S.t;
    if (c.tokens < 1) { if (c.tokens >= 0) { c.tokens = -1; S.sysTo(p, 'One thing at a time.'); } return; }
    c.tokens -= 1;
    const run = typeof m.op === 'string' && Object.hasOwn(OPS, m.op) ? OPS[m.op] : null;
    const answer = !run ? 'The covenant has no such request.' : !p.alive ? 'Not until you are on your feet.' : run(S, p, m);
    if (answer) S.sysTo(p, answer);
    p.youDirty = true;
  },
};

/** Offline QA: /covenant loyalty|suspicion n, /covenant standing|xp oath-01 n. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'covenant' || !p.covenant) return false;
  const [what, a, b] = rest.split(/\s+/), c = p.covenant;
  if (what === 'loyalty' || what === 'suspicion') c[what] = num(Number(a), 0, 100, c[what]);
  else if (what === 'standing' && Object.hasOwn(c.standing, a)) c.standing[a] = num(Number(b), -100, 100, 0);
  else if (what === 'xp' && OATH_BY_ID[a]) c.attune[a] = num(Number(b), 0, 1e6, 0);
  else { S.sysTo(p, 'Usage: /covenant loyalty 50 | suspicion 40 | standing oath-01 60 | xp oath-01 400'); return true; }
  c.perks = perkKey(p); computeStats(p); touch(p);
  return true;
}
