// Renown: the name each town gives a traveller for what it has seen them do. Tables and words: ../renown.js.
// State p.renown = { towns: { [oath]: town } }, a town holding the label, how fresh the trouble is, and the work owed.
//
// Limits kept here: a town judges what is done among its houses, never what anyone carries; a newcomer is told once before
// they are named; a fight that came to town is no offence; healing, shrines and the story are never refused; and every
// bad name says how it is lost. It does not wear off by waiting.
import { OATHS, OATH_BY_ID, regionAt } from '../oaths.js';
import { TICK_HZ } from '../protocol.js';
import { related, techniqueDepth } from '../covenant.js';
import { AMENDS, HEAT, LEAVE, RENOWN, clearText, elementWord, greetingFor, labelOf, ruinId, verdict, whyOf, kindOf } from '../renown.js';
import { MATERIALS } from '../crafting.js';
import { OATH_CIVICS } from './data.js';
import { CREATURES } from '../creatures.js';
import * as covenant from './covenant.js';
import * as wilds from './wilds.js';
import { addQuest, advance } from './quests.js';
import { nextCovenant } from './campaign.js';
import { SAFE_RADIUS } from './world.js';
import { clamp } from './util.js';

export const id = 'renown';

const GRACE_MS = 8000;             // after a warning, time to take a hand off the hilt
const SEEN_DAY = 40, SEEN_NIGHT = 15; // m beyond the walls that the gate can still see
const EXCUSED_MS = 6000;           // the dust of a real fight
const KINDS = ['art', 'ruin', 'brawl'];
/** What each deed is worth toward clearing a name, and toward earning a good one. */
const WORK = { mend: 3, restore: 2, bounty: 6, aid: 4, defend: 0.5, build: 1 };
const SERVICE = 24, WELCOME = 25;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d);
const realm = (oath) => `the ${OATH_BY_ID[oath].name.replace(/^The /, '')}`;
const questId = (oath) => `amends-${oath}`;

// ---------- state ----------
const blank = () => ({ id: null, grade: 1, heat: { art: 0, ruin: 0, brawl: 0 }, art: null, ruin: null, warned: false, done: 0, need: AMENDS, errand: false, serve: 0, quiet: 0 });
const live = () => ({ grace: 0, at: -Infinity, due: false });
const town = (p, oath) => (p.renown.towns[oath] ??= { ...blank(), ...live() });
const labelAt = (p, oath) => { const t = p?.renown?.towns[oath]; return t?.id ? labelOf(oath, t.id, t.grade) : null; };
const touch = (p) => { p.renown.rev++; p.youDirty = true; p.saveDirty = true; };

export function join(S, p, saved) {
  const r = p.renown = { towns: {}, rev: 0, fought: -Infinity, el: null, elAt: -Infinity, swing: -Infinity, news: new Set() };
  const raw = saved?.renown?.towns;
  if (isObj(raw)) for (const { id: oath } of OATHS) {
    const v = Object.hasOwn(raw, oath) ? raw[oath] : null;
    if (!isObj(v)) continue;
    const t = town(p, oath);
    t.grade = v.grade === 2 ? 2 : 1;
    const l = labelOf(oath, v.id, t.grade);
    t.id = l ? v.id : null;
    if (!l || l.tone >= 0) t.grade = 1;
    for (const k of KINDS) t.heat[k] = num(v.heat?.[k], 0, 100);
    if (RENOWN[oath].forbids.some((f) => f.element === v.art)) t.art = v.art;
    if (labelOf(oath, `ruin-${v.ruin}`)) t.ruin = v.ruin;
    t.warned = v.warned === true || !!(l && l.tone < 0);
    t.need = v.need === AMENDS * 2 ? AMENDS * 2 : AMENDS; t.done = num(v.done, 0, t.need - 0.5);
    t.serve = num(v.serve, 0, 1000); t.quiet = num(v.quiet, 0, 1e6);
    t.errand = v.errand === true && !!l && l.tone < 0;
  }
  // An errand is written afresh from the tables; the save is trusted only for how far it had got.
  for (const { id: oath } of OATHS) {
    const q = p.quests.get(questId(oath)), t = r.towns[oath];
    p.quests.delete(questId(oath));
    if (!t?.errand) continue;
    const def = errandOf(S, p, oath);
    def.progress = q ? Math.floor(num(q.progress, 0, def.goal - 1)) : 0; def.done = false;
    if (def.heard && Array.isArray(q?.heard)) { def.heard = def.roles.filter((x) => q.heard.includes(x)).slice(0, def.goal - 1); def.progress = def.heard.length; }
    p.quests.set(def.id, def); aim(S, p, def);
  }
}

export function save(p) {
  const r2 = (v) => Math.round(v * 100) / 100, towns = {};
  for (const [oath, t] of Object.entries(p.renown.towns)) towns[oath] = {
    id: t.id, grade: t.grade, heat: Object.fromEntries(KINDS.map((k) => [k, r2(t.heat[k])])), art: t.art, ruin: t.ruin, warned: t.warned,
    done: r2(t.done), need: t.need, errand: t.errand, serve: r2(t.serve), quiet: Math.round(t.quiet),
  };
  return { v: 1, towns };
}

export const sig = (p) => (p.renown ? `${p.renown.rev}|${Object.values(p.renown.towns).map((t) => (t.id ? Math.round(hot(t)) : '')).join()}` : '');
const hot = (t) => Math.max(t.heat.art, t.heat.ruin, t.heat.brawl);
/** A name strong enough to travel: what the kin of a town have heard, as { from, ...label }. The loudest story wins. */
export function rumour(p, oath) {
  let best = null;
  if (p?.renown) for (const from of related(oath, 'kin')) {
    const l = labelAt(p, from);
    if (l && Math.abs(l.tone) >= 0.6 && (!best || Math.abs(l.tone) > Math.abs(best.tone))) best = { from, ...l };
  }
  return best;
}
export function view(p) {
  if (!p.renown) return null;
  const towns = {}; let name = null, loud = 0;
  for (const { id: oath } of OATHS) {
    const l = labelAt(p, oath), t = p.renown.towns[oath];
    if (l) {
      towns[oath] = { label: l.label, name: l.name, tone: l.tone, heat: Math.round(hot(t)), why: whyOf(oath, l), clear: l.tone < 0 ? { text: clearText(oath, l), done: Math.floor(t.done), need: t.need } : null };
      if (Math.abs(l.tone) > loud) { loud = Math.abs(l.tone); name = l.name; }
      continue;
    }
    const h = rumour(p, oath);
    if (h) towns[oath] = { label: h.label, name: h.name, tone: Math.round(h.tone * 40) / 100, heat: 0, why: `Word of you has come from ${realm(h.from)}.`, clear: null, rumour: h.from };
  }
  return { towns, name };
}

// ---------- public: read by the covenant ----------
/** The bad name a player carries in a town, or null. */
export function shame(p, oath) { const l = labelAt(p, oath); return l && l.tone < 0 ? { ...l, grade: p.renown.towns[oath].grade } : null; }
export const infamous = (p, oath) => shame(p, oath)?.grade === 2;
/** What the townsfolk with a post there say to somebody they have a name for. */
export function greeting(p, n) {
  const l = labelAt(p, n.oath), h = l ? null : rumour(p, n.oath), said = l ?? h;
  return said ? greetingFor(n.oath, n.role, said.name, said.tone, h?.from) : null;
}
/** Refusals at the bench and the counter. Nobody else ever turns anyone away. */
export function refusal(p, n) {
  const l = shame(p, n.oath);
  if (!l) return null;
  if (n.role === 'artisan') return greetingFor(n.oath, 'artisan', l.name, l.tone);
  return l.grade === 2 && n.role === 'quartermaster' ? `"The ${l.name}, in my shop. A draught, if you are hurt. Nothing else, until the warden tells me otherwise."` : null;
}
export const clearLine = (p, oath) => { const l = shame(p, oath); return l ? `They call you ${l.name} here. ${clearText(oath, l)}` : ''; };
/** A mastered art, with the town's regard or an accord behind it, may be worked in the open. */
export function leave(p, oath, element) {
  const from = OATHS.find((o) => o.element === element)?.id;
  return !!from && covenant.foreignTier(p, from) >= LEAVE.tier && (covenant.standing(p, oath) >= LEAVE.standing || covenant.hasAccord(p, oath === p.oath ? from : oath));
}

/** Words that must be seen, not only kept in the log: the client shows them as a notice. */
function tell(S, p, oath, text, warn = true) { S.sysTo(p, text); S.evTo(p, { type: 'warden', id: p.id, oath, warn, text }); }

/**
 * The one warning a newcomer is given in a town. True when this act was answered with it, or came too soon after it to be
 * held against them.
 */
export function caution(S, p, oath, kind, v = null) {
  if (!p.renown) return false;
  const t = town(p, oath);
  if (S.t < t.grace) return true;
  if (t.warned) return false;
  t.warned = true; t.grace = S.t + GRACE_MS; t.at = S.t;
  t.heat[kind] = clamp(t.heat[kind], HEAT.warn + 5, 20);
  const el = v && elementWord(v.element), ban = v?.rule === 'forbidden' ? `${el} is forbidden here. ${v.why}` : '';
  tell(S, p, oath, `A warden of ${realm(oath)} raises a hand. "${{
    ruin: `Not among the houses. We will not ask twice.${ban && ` And ${ban}`}`,
    art: ban ? `${ban} You are new, so this is a warning. Next time you will be given a name for it.` : `We would rather you did not work ${el} like that here. ${v?.why ?? ''}`,
    brawl: 'Put it away. There is nobody here to fight. Keep on and people will have a name for you.',
  }[kind]}"`);
  touch(p);
  return true;
}

// ---------- what is seen ----------
const nearest = (x, z) => { const o = regionAt(x, z); return { oath: o.id, d: Math.hypot(o.center[0] - x, o.center[1] - z) }; };
const dark = (S) => { const h = S.timeOfDay(); return h < 5.5 || h >= 20; };
/** The town that would see something done at a place, or null: its streets at any hour, and its approaches as far as the light allows. */
export function witnesses(S, x, z) {
  const at = nearest(x, z);
  return at.d < SAFE_RADIUS + (dark(S) ? SEEN_NIGHT : SEEN_DAY) ? { ...at, street: at.d < SAFE_RADIUS } : null;
}
/** A real enemy here, or one only just dealt with. */
export function fighting(S, p, x, z) {
  if (covenant.fightNear(S, p, x, z)) { p.renown.fought = S.t; return true; }
  return S.t - p.renown.fought < EXCUSED_MS;
}

function add(S, p, oath, kind, n, element = null, cap = 100) {
  const t = town(p, oath);
  if (S.t < t.grace || n <= 0) return;
  if (t.heat[kind] < cap) t.heat[kind] = Math.min(cap, t.heat[kind] + n);
  if (element && kind !== 'brawl') t[kind] = element;
  if (t.id && t.done > 0 && shame(p, oath)) t.done = Math.max(0, t.done - 1); // amends are not made with one hand
  t.at = S.t; t.quiet = 0; t.due = true;
  p.saveDirty = true;
}

export function cast(S, p, ab, slot, aim) {
  const r = p.renown, kind = kindOf(ab);
  if (!r || !kind || p.duel) return;
  if (ab.damage > 0 && ab.element) {
    // Property may have broken a moment before we hear what broke it.
    if (r.broke?.at === S.t) { const t = r.towns[r.broke.oath]; if (t) t.ruin = ruinEl(r.broke.oath, ab.element); }
    r.el = ab.element; r.elAt = S.t;
  }
  const x = Number.isFinite(aim?.x) ? aim.x : p.x, z = Number.isFinite(aim?.z) ? aim.z : p.z;
  const at = witnesses(S, p.x, p.z) ?? witnesses(S, x, z);
  if (!at || fighting(S, p, x, z)) return;
  if (ab.kind === 'basic') { // a weapon swung at nothing: a habit first, a nuisance in the end
    if (at.street && S.t - r.swing > 1000 && !(at.oath === p.oath && p.lvl < 3)) { r.swing = S.t; brawl(S, p, at.oath, 1); }
    return;
  }
  const v = verdict(at.oath, ab);
  if (v && !(v.rule === 'forbidden' && leave(p, at.oath, v.element))) {
    const n = (v.rule === 'forbidden' ? 12 : 5) * (1 + 0.15 * (Math.max(1, techniqueDepth(ab.id)) - 1)) * (slot === 5 ? 1.5 : 1) * (at.street ? 1 : 0.6);
    if (!caution(S, p, at.oath, 'art', v)) add(S, p, at.oath, 'art', n, v.rule === 'forbidden' ? v.element : null, v.rule === 'jars' ? HEAT.jarCap : 100);
  } else if (v) mastered(S, p, at.oath);
  else if (at.street && kind === 'bolt' && !(at.oath === p.oath && p.lvl < 3)) brawl(S, p, at.oath, 5);
}
function brawl(S, p, oath, n) {
  const t = town(p, oath);
  if (S.t < t.grace) return;
  if (!t.warned && t.heat.brawl + n >= HEAT.warn) return caution(S, p, oath, 'brawl');
  add(S, p, oath, 'brawl', n);
}
const ruinEl = (oath, el) => (ruinId(oath, el) === 'ruin' ? null : el);

/** Deeds are weighed for the covenant first (shared/sim/covenant.js), which also gives the warning for ruin. */
export function deed(S, p, d) {
  if (!p.renown || !RENOWN[d.oath]) return;
  const w = num(d.weight, 0, 5, 1), oath = d.oath;
  if (d.kind === 'harm' || d.kind === 'wreck') {
    const r = p.renown, el = S.t - r.elAt < EXCUSED_MS ? r.el : null;
    r.broke = { at: S.t, oath };
    const n = d.kind === 'harm' ? 30 * w : 11 * w * (d.detail?.defending || fighting(S, p, d.x, d.z) ? 0.25 : 1);
    add(S, p, oath, 'ruin', n);
    town(p, oath).ruin = ruinEl(oath, el);
    return;
  }
  const n = Object.hasOwn(WORK, d.kind) ? WORK[d.kind] * w : 0;
  if (!n) return;
  const q = p.quests.get(questId(oath)), step = q && Object.hasOwn(q.deed ?? {}, d.kind) ? q.deed[d.kind] : 0;
  if (step) { advance(S, p, q, step); finished(S, p, oath); }
  work(S, p, oath, n);
}
export function kill(S, p, mob) {
  if (!p.renown || mob.wild) return;
  const at = nearest(mob.x, mob.z), q = p.quests.get(questId(at.oath));
  // The approaches need clearing whatever the hunter's level.
  if (q?.work === 'defend' && at.d < covenant.DEFEND_RADIUS) advance(S, p, q);
  for (const oath in p.renown.towns) finished(S, p, oath);
}

/** Honest work: it clears a bad name, or adds up to a good one. */
function work(S, p, oath, n) {
  const t = town(p, oath);
  if (!shame(p, oath)) { t.serve = Math.min(1000, t.serve + n); p.saveDirty = true; return; }
  t.done += n;
  if (t.done >= t.need) return name(S, p, oath, 'redeemed');
  if (t.grade === 2 && t.done >= AMENDS) { const was = labelAt(p, oath).name; t.grade = 1; t.heat = blank().heat; told(S, p, oath, was); }
  touch(p);
}
/** The Oathkeeper took coin and an apology. */
export const atoned = (S, p, oath) => work(S, p, oath, 4);

// ---------- names ----------
function told(S, p, oath, was) {
  const l = labelAt(p, oath);
  p.renown.news.add(oath);
  S.evTo(p, { type: 'label', id: p.id, oath, label: l?.label ?? null, name: l?.name ?? null, tone: l?.tone ?? 0, was: was ?? null, why: l ? whyOf(oath, l) : `${OATH_BY_ID[oath].name} no longer has a name for you.` });
  touch(p);
}
function name(S, p, oath, label, grade = 1) {
  const t = town(p, oath), before = labelAt(p, oath);
  if (t.id === label && t.grade === grade) return;
  const bad = labelOf(oath, label, grade).tone < 0, wasBad = before && before.tone < 0;
  t.id = label; t.grade = grade;
  if (bad) {
    if (!wasBad) { t.done = 0; t.serve = 0; }
    t.need = grade === 2 ? AMENDS * 2 : wasBad ? t.need : AMENDS;
    t.warned = true;
  } else {
    if (wasBad) { t.heat = blank().heat; t.serve = 0; t.warned = false; t.done = 0; t.need = AMENDS; }
    if (t.errand) { t.errand = false; p.quests.delete(questId(oath)); }
  }
  const l = labelAt(p, oath), place = OATH_BY_ID[oath].name;
  told(S, p, oath, before?.name);
  if (bad) covenant.adjust(S, p, oath, grade === 2 ? -10 : -6, `${place} has begun to call you ${l.name}`);
  else if (wasBad) covenant.adjust(S, p, oath, 6, label === 'redeemed' ? `You put right what you did in ${realm(oath)}, and they call you ${l.name} now` : `${place} has stopped calling you ${before.name}. The name is ${l.name} now`);
  else covenant.adjust(S, p, oath, 2, `${place} has begun to call you ${l.name}`);
}
const RANK = ['redeemed', 'restraint', 'service', 'craft', 'master'];
/** A better name replaces a lesser one, never the other way round. */
function honour(S, p, oath, label) { const t = town(p, oath); if (RANK.indexOf(label) > RANK.indexOf(t.id)) name(S, p, oath, label); }

function mastered(S, p, oath) { const l = shame(p, oath); if (!l) honour(S, p, oath, 'master'); else if (l.kind === 'art') name(S, p, oath, 'master'); }

/** Is what they have seen enough for a name? */
function judge(S, p, oath, t) {
  t.due = false;
  if (!t.warned || S.t < t.grace) return;
  const worst = KINDS.filter((k) => k !== 'art' || t.art).sort((a, b) => t.heat[b] - t.heat[a])[0], now = shame(p, oath);
  if (t.heat[worst] < HEAT.label) return;
  const label = worst === 'art' ? `art-${t.art}` : worst === 'ruin' ? ruinId(oath, t.ruin) : 'brawl';
  if (t.heat[worst] >= HEAT.notorious) name(S, p, oath, label, 2);
  else if (!now) name(S, p, oath, label);
  else if (now.grade === 1 && now.kind !== worst) name(S, p, oath, label);
}

// ---------- the errand that makes it right ----------
function errandOf(S, p, oath) {
  const e = RENOWN[oath].errand, i = OATH_BY_ID[oath].index - 1;
  const q = { id: questId(oath), title: e.title, text: `${e.text}.`, kind: 'amends', work: e.work, oath, goal: e.goal ?? 1, reward: { xpf: 0.3 } };
  if (e.work === 'bring') Object.assign(q, { kind: 'bring', deed: e.deed ?? {}, mat: e.mat, n: e.n, text: `${e.text} (${e.n} at a time).` });
  if (e.work === 'kill') Object.assign(q, { kind: 'kill', targets: CREATURES.filter((c) => c.oath === oath && c.role !== 'boss').map((c) => c.id) });
  if (e.work === 'visit') Object.assign(q, { roles: [...e.roles], heard: [], goal: e.roles.length });
  if (e.work === 'letter') {
    const to = nextCovenant(S.sanctuaries[i]);
    Object.assign(q, { kind: 'talk', role: 'chronicler', oath: to.id, text: `${e.text} to ${OATH_CIVICS[to.index - 1]}, chronicler of ${to.name}.`,
      dialogue: `From ${realm(oath)}, and by your hand? Then they have trusted you with something. I will write back and say it arrived.` });
  }
  return q;
}
/** Point the compass at the next useful thing. */
function aim(S, p, q) {
  const from = q.id.slice(7), npc = (role) => S.ents.get(`n-${from}-${role}`), c = OATH_BY_ID[from].center;
  const close = (list) => list.reduce((b, e) => { const d = (e.x - c[0]) ** 2 + (e.z - c[1]) ** 2; return !b || d < b.d ? { e, d } : b; }, null)?.e;
  let e = null, label = '';
  if (q.work === 'bring') {
    if (wilds.count(p, q.mat) >= q.n) e = npc('warden');
    else { e = close(S.wilds.nodes.filter((n) => n.oath === from && n.uses > 0 && n.pub.sub === q.mat)); label = e ? `${MATERIALS[q.mat].name}: ${e.name}` : ''; }
  } else if (q.work === 'vigil') { e = S.sanctuaries.find((s) => s.oathId === from).shrine; label = `${OATH_BY_ID[from].name} shrine`; }
  else if (q.work === 'visit') e = npc(q.roles.find((x) => !q.heard.includes(x)));
  else if (q.work === 'defend') { e = close(S.camps.filter((k) => k.oath === from && !k.storyEncounter)); label = `The approaches of ${OATH_BY_ID[from].name}`; }
  if (!e) { delete q.at; return; }
  if (q.at?.x === e.x && q.at.z === e.z) return;
  q.at = { x: e.x, z: e.z, label: label || e.name }; p.sentQ = null; p.youDirty = true;
}
function finished(S, p, oath) {
  const t = p.renown.towns[oath];
  if (!t?.errand || p.quests.has(questId(oath))) return;
  t.errand = false;
  if (shame(p, oath)) work(S, p, oath, AMENDS);
}

export function options(S, p, n) {
  if (!p.renown || (n.role !== 'warden' && n.role !== 'oathkeeper') || !shame(p, n.oath)) return [];
  const q = p.quests.get(questId(n.oath)), out = [];
  if (!q) out.push({ id: 'ren-errand', label: `How do I put this right? (${RENOWN[n.oath].errand.title})` });
  else if (q.work === 'bring' && wilds.count(p, q.mat) >= q.n) out.push({ id: 'ren-give', label: `Hand over ${MATERIALS[q.mat].name}` });
  else out.push({ id: 'ren-errand', label: `What was it you asked of me? (${q.progress}/${q.goal})` });
  return out;
}
export function choose(S, p, n, opt) {
  if (!opt.startsWith('ren-') || !p.renown || !p.alive || (n.role !== 'warden' && n.role !== 'oathkeeper') || !shame(p, n.oath)) return null;
  const oath = n.oath, held = p.quests.get(questId(oath));
  if (opt === 'ren-errand') {
    if (held) return `"${held.text}"`;
    const q = addQuest(S, p, errandOf(S, p, oath));
    town(p, oath).errand = true; aim(S, p, q); touch(p);
    return `"${RENOWN[oath].errand.giver}"`;
  }
  if (opt !== 'ren-give' || held?.work !== 'bring') return null;
  const times = Math.min(held.goal - held.progress, Math.floor(wilds.count(p, held.mat) / held.n));
  if (times < 1 || !wilds.spend(p, { [held.mat]: times * held.n })) return `"That is not enough to be worth carrying over. ${held.n} at a time."`;
  advance(S, p, held, times); finished(S, p, oath);
  return shame(p, oath) ? (p.quests.has(questId(oath)) ? '"Good. That helps. There is a little more to do."' : '"Good. That is the worst of it answered. Keep going and we will have a better name for you."')
    : `"Good. Then it is done, and I will say so at the gate. We have another name for you now: ${labelAt(p, oath).name}."`;
}
const HEARD = {
  artisan: '"I spent two nights putting right what you did. I wanted you to know what two nights feels like. ... There. Now you do."',
  quartermaster: '"People were frightened. They bought candles, and rope. I do not like selling rope to frightened people. ... Thank you for standing there."',
  chronicler: '"I wrote down what I saw. I will write down that you came back, too. It is the same book."',
  trainer: '"I looked after somebody who was only walking past. They are well. They asked me who you were, and I said I would ask you."',
};
export function talk(S, p, n, option) {
  const q = p.renown && !option ? p.quests.get(questId(n.oath)) : null;
  if (q?.work !== 'visit' || !q.roles.includes(n.role) || q.heard.includes(n.role)) return null;
  q.heard.push(n.role); advance(S, p, q); finished(S, p, n.oath);
  return HEARD[n.role];
}

export const price = (S, p, n) => {
  const l = p.renown && (n.role === 'quartermaster' || n.role === 'artisan') ? labelAt(p, n.oath) : null;
  return !l ? 1 : l.tone <= -0.7 ? 1.25 : l.tone < 0 ? 1.1 : l.tone >= 0.5 ? 0.95 : 1;
};

// ---------- the gate, and once a second ----------
/** What is said at the gate to somebody with a name; null when they have none. Called by the covenant's gate. */
export function gateLine(p, oath) {
  const l = labelAt(p, oath), h = l ? null : rumour(p, oath);
  if (h) return `${OATH_BY_ID[oath].name} has heard of you: ${h.name}, they say in ${realm(h.from)}.`;
  return !l ? null : l.tone < -0.7 ? `They call you ${l.name} here. Two wardens fall in beside you. "The shrine and the trainer are open to you. Walk straight."`
    : l.tone < 0 ? `They call you ${l.name} here. A warden watches your hands. "Ask me how to be rid of it."` : `They call you ${l.name} here. The warden stands aside to let you through.`;
}
/** Their name has changed since the gate last spoke. */
export const fresh = (p, oath) => p.renown.news.delete(oath);
export { tell };

export function tick(S) {
  const second = S.tickN % TICK_HZ === 11;
  for (const p of S.players.values()) {
    const r = p.renown;
    if (p.bot || !r) continue;
    for (const oath in r.towns) {
      const t = r.towns[oath];
      if (t.due) judge(S, p, oath, t);
      if (!second) continue;
      if (S.t - t.at > 30000) for (const k of KINDS) if (t.heat[k] > 0) t.heat[k] = Math.max(0, t.heat[k] - 0.05); // three a minute
      const l = labelAt(p, oath);
      if (t.warned && !(l?.tone < 0) && !hot(t)) t.warned = false; // forgotten, and the next newcomer's mistake is forgiven again
      if (l && l.tone > 0 && covenant.standing(p, oath) < (l.label === 'restraint' || l.label === 'redeemed' ? -25 : 0)) { t.id = null; t.serve = 0; told(S, p, oath, l.name); }
      else if (l?.kind === 'art' && l.tone < 0 && leave(p, oath, l.element)) name(S, p, oath, 'master');
      finished(S, p, oath);
      const q = t.errand && p.quests.get(questId(oath));
      if (q) aim(S, p, q);
    }
    if (!second || !p.alive) continue;
    const at = nearest(p.x, p.z);
    if (at.d >= SAFE_RADIUS) continue;
    const oath = at.oath, q = p.quests.get(questId(oath));
    if (q?.work === 'vigil' && Math.hypot(q.at.x - p.x, q.at.z - p.z) < 14 && S.t - r.elAt > 5000) { advance(S, p, q); finished(S, p, oath); }
    if (shame(p, oath)) continue;
    const abroad = oath !== p.oath, banned = abroad && RENOWN[oath].forbids.some((f) => f.element === OATH_BY_ID[p.oath].element);
    if (banned) { town(p, oath).quiet++; }
    const t = r.towns[oath], regard = covenant.standing(p, oath);
    if (regard >= WELCOME) {
      const deep = covenant.foreignTier(p, oath);
      if (abroad ? deep >= 2 && covenant.lessonsFrom(p, oath) >= 2 : deep >= 3 && regard >= 45) honour(S, p, oath, 'craft');
      if (t?.serve >= SERVICE) honour(S, p, oath, 'service');
    }
    if (banned && t.quiet >= 480 && t.serve >= 4) honour(S, p, oath, 'restraint');
  }
}

/** Offline QA: /renown oath-06 ruin 60 fire (heat), /renown oath-06 label art-earth 2, /renown oath-06 clear. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'renown' || !p.renown) return false;
  const [oath, what, a, b] = rest.split(/\s+/);
  if (!RENOWN[oath]) S.sysTo(p, 'Usage: /renown oath-06 ruin 60 fire | label art-earth 2 | clear');
  else if (what === 'clear') { p.quests.delete(questId(oath)); delete p.renown.towns[oath]; told(S, p, oath, null); }
  else if (what === 'label' && labelOf(oath, a)) name(S, p, oath, a, b === '2' && labelOf(oath, a).tone < 0 ? 2 : 1);
  else if (KINDS.includes(what)) { const t = town(p, oath); t.warned = true; t.grace = 0; add(S, p, oath, what, num(Number(a), 0, 100), b ?? null); }
  return true;
}
