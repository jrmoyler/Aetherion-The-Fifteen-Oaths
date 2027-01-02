// The day's board in the simulation (rules: shared/daily.js). The host passes its own wall clock in as opts.clock: simulated
// time stands still with a paused world and would lose the day.
//   message  {t:'daily', op:'claim'}   take the day's gift; the client never names a day
//            {t:'daily', op:'look'}    where the day's work is nearest, when the board is opened
//            {t:'daily', op:'read'}    the back of the notice, once the three tasks are done
//   you.daily   see view()
//   event    {type:'daily', op:'claim'|'task'|'all', ...}   to the player alone
import { OATH_BY_ID } from '../oaths.js';
import { TASKS, OFFER_RATE, claim, claimed, coinsFor, dayOf, giftFor, next, offerOn, pageOn, pageText, read, tasksOn, turn, week, zone } from '../daily.js';
import { makeConsumable } from './items.js';
import { give } from './wilds.js';
import { unlocked } from './ultimates.js';

export const id = 'daily';
const hero = (p) => ({ name: p.name, oath: p.oath, cls: p.cls, lvl: p.lvl, tears: p.riftClears ?? 0, ult: unlocked(p) });
const mark = (p) => { p.youDirty = true; p.saveDirty = true; };

export function init(S, opts) { S.clock = typeof opts.clock === 'function' ? opts.clock : () => S.serverTime(); }
export function join(S, p, saved) {
  p.daily = read(saved?.daily);
  if (p.tz !== undefined) p.daily.tz = zone(p.tz);
  p.dailyLive = { day: 0, hint: null, greet: S.t + 2500, gathers: p.wilds?.xp.gathering ?? 0, tears: p.riftClears ?? 0, bounties: p.bountiesDone ?? 0 };
}
export const save = (p) => ({ ...p.daily });

/** Bring the record to today; deals the day's tasks once. */
function today(S, p) {
  const d = p.daily, day = turn(d, dayOf(S.clock(), d.tz));
  if (d.on !== day) { d.on = day; d.tasks = tasksOn(day, hero(p)).map((k) => [k, 0]); d.hand = 0; p.dailyLive.hint = null; mark(p); }
  return p.dailyLive.day = day;
}
const done = (d) => d.tasks.length > 0 && d.tasks.every(([k, n]) => n >= TASKS[k].n);

export const sig = (p, S) => { const d = p.daily; return [p.dailyLive.day || today(S, p), d.last, d.owed, d.read, p.lvl, p.dailyLive.hint, ...d.tasks.flat()].join(); };
export function view(p, S) {
  const d = p.daily, day = today(S, p), h = hero(p), n = next(d, day), taken = claimed(d, day), all = done(d);
  return {
    day, taken, streak: taken ? d.streak : n.broke ? 0 : d.streak, best: d.best, total: d.total, week: week(d, day), owed: d.owed, back: !taken && n.broke, rested: !taken && !!n.rested,
    gift: taken ? null : giftFor(n.streak, p.lvl).text,
    tasks: d.tasks.map(([k, got]) => ({ id: k, text: TASKS[k].text(h), why: TASKS[k].why, n: got, of: TASKS[k].n })),
    pay: coinsFor(p.lvl), hint: p.dailyLive.hint, offer: offerOn(day), page: all ? { title: pageOn(day).name, text: d.read === day ? pageText(pageOn(day)) : null } : null,
    tomorrow: { gift: giftFor((taken ? d.streak : n.streak) + 1, p.lvl).text, offer: offerOn(day + 1).text, page: pageOn(day + 1).name },
  };
}

/** A piece of today's work done. The pay comes at once: there is nothing to go back and collect. */
function step(S, p, kind, n = 1) {
  const d = p.daily; today(S, p);
  const t = d.tasks.find((x) => x[0] === kind), def = TASKS[kind];
  if (!t || t[1] >= def.n) return;
  t[1] = Math.min(def.n, t[1] + n); mark(p);
  if (t[1] < def.n) return;
  const coins = d.owed ? 0 : coinsFor(p.lvl), xp = d.owed ? 0 : 20 + p.lvl * 12, left = d.tasks.filter(([k, got]) => got < TASKS[k].n).length;
  p.gold += coins; if (xp) S.giveXp(p, xp);
  S.evTo(p, { type: 'daily', op: left ? 'task' : 'all', id: p.id, text: def.text(hero(p)), gold: coins, xp, left });
  p.checkpoint = true;
}

export function kill(S, p, mob) {
  if (mob.wild) return;
  step(S, p, 'hunt');
  if (mob.role && mob.role !== 'common') step(S, p, 'fierce');
  if (p.alive && p.hp >= p.mhp * .6) step(S, p, 'clean');
  const c = mob.camp;
  if (c && !c.storyEncounter && !c.cleared && c.mobs.every((m) => !m.alive)) step(S, p, 'camp');
}
export function cast(S, p, ab, slot) {
  if (slot === 5) return step(S, p, 'ult');
  if (!(slot >= 1 && slot <= 4)) return;
  const bit = 1 << (slot - 1), d = p.daily; today(S, p);
  if (!d.tasks.some(([k]) => k === 'hand') || d.hand & bit) return;
  d.hand |= bit; step(S, p, 'hand');
}
/** Called whenever a dialogue opens, which is how the board knows who was spoken with. It never adds a choice. */
export function options(S, p, npc) { if (npc.role === 'chronicler') step(S, p, 'word'); return []; }
/** The vendor named on the board honours the day's gift once it is taken; whoever leaves the board alone pays the ordinary price. */
export const price = (S, p, npc) => { if (p.bot || !p.daily) return 1; const day = p.dailyLive.day || today(S, p); return claimed(p.daily, day) && offerOn(day).role === npc.role ? OFFER_RATE : 1; };

export const messages = {
  daily(S, p, msg) {
    const d = p.daily; if (!d) return;
    const day = today(S, p);
    if (msg.op === 'claim') {
      const was = d.streak, c = claim(d, day, p.lvl);
      if (!c) return;
      if (c.gift) hand(S, p, c.gift);
      S.evTo(p, { type: 'daily', op: 'claim', id: p.id, streak: c.streak, gift: c.gift?.text ?? null, back: c.broke, was, rested: !!c.rested, best: d.best });
      mark(p); p.checkpoint = true;
    } else if (msg.op === 'read') { if (done(d) && d.read !== day) { d.read = day; mark(p); } }
    else if (msg.op === 'look') { const h = hint(S, p); if (h !== p.dailyLive.hint) { p.dailyLive.hint = h; p.youDirty = true; } }
  },
};
function hand(S, p, g) {
  if (g.gold) p.gold += g.gold;
  // A full bag or pouch is paid out in coin, so a gift is never lost.
  if (g.item && !S.giveItem(p, makeConsumable(S.rng, g.item, g.n))) p.gold += 5 * g.n;
  for (const [m, n] of Object.entries(g.mats ?? {})) p.gold += 3 * (n - give(S, p, m, n));
}
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** The nearest ground that suits the hero, in the words a chronicler would use. */
function hint(S, p) {
  let best = null, bd = Infinity;
  for (const c of S.camps) if (Math.abs(c.level - p.lvl) <= 3) { const q = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (q < bd) { bd = q; best = c; } }
  if (!best) return null;
  const turnTo = Math.atan2(best.x - p.x, best.z - p.z) * 180 / Math.PI;
  return `Nearest creatures of your strength: ${Math.max(10, Math.round(Math.sqrt(bd) / 10) * 10)} m ${WINDS[Math.round(((turnTo + 360) % 360) / 45) % 8]}, ${OATH_BY_ID[best.oath].name.replace(/^The /, 'the ')}.`;
}

export function tick(S) {
  if (S.tickN % 10) return;
  for (const p of S.players.values()) {
    if (p.bot || !p.daily) continue;
    const L = p.dailyLive, was = L.day, day = today(S, p);
    if (was && was !== day) p.youDirty = true;
    if (L.greet && S.t >= L.greet) {
      L.greet = 0;
      if (next(p.daily, day).broke) S.sysTo(p, `Welcome back, ${p.name}. Everything is as you left it.`);
    }
    // Counters other systems keep: read them rather than reach into those systems.
    const g = p.wilds?.xp.gathering ?? 0, r = p.riftClears ?? 0, b = p.bountiesDone ?? 0;
    if (g > L.gathers) step(S, p, 'gather');
    if (r > L.tears) step(S, p, 'tear');
    if (b > L.bounties) step(S, p, 'bounty');
    L.gathers = g; L.tears = r; L.bounties = b;
  }
}
