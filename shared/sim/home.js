// Homes and trades. A home is its owner's for good: nothing here takes one back, asks rent, or wears it out. The record in
// p.home is the truth and travels with the save; what stands in the world is its shape while the owner is present.
//   you.home    see view()
//   {t:'home', op, ...}    see messages below; positions inside a home are in the home's own metres (shared/homes.js)
// Forms, furnishing and ground: shared/homes.js. The thirty trades: shared/trades.js. Canon: 15_HOUSING, 14_LIFE_SKILLS.
import { OATHS, OATH_BY_ID } from '../oaths.js';
import { MATERIAL_CAP } from '../crafting.js';
import { opens, UNLOCK_BY_ID } from '../unlocks.js';
import {
  FINE_STANDING, FOOT, HOMES, HOME_PLOTS, HOME_PRICE, PIECES, PIECE_MAX, TURNS, abroad, gateOf, inRoom, into, onPlot, outOf, pieceKnown, readPieces, realmName, refusal, settle, writeKit,
} from '../homes.js';
import { hallMay } from '../household.js';
import { CALLS, CLEAN_XP, SERVICE_XP, TRADES, TRADE_RANKS, WORK, batchOf, batchPlan, freshness, goodsName, rankOf, servicePlan, tradeId } from '../trades.js';
import { heal } from './combat.js';
import { partyOf } from './social.js';
import * as covenant from './covenant.js';
import * as camp from './camp.js';
import * as household from './household.js';
import { allow, cleanse, count, give, isNum, lacking, makeObject, removeObject, setBoon, spend } from './wilds.js';

export const id = 'home';
const YARD_REACH = 7, EDITORS = 12, UNDO = 20, KIND_MAX = 60;
const PRENTICE_MS = 1800000, PRENTICE_MAX = 6, AGAIN_MS = 1800000, REST_AGAIN_MS = 30000;
export const TEND = 8, TEND_COST = (oath) => ({ timber: 2, [batchOf(oath).raw]: 1 }); // a stocked workshop teaches faster for so many batches; an empty one works as well as ever
const DOORS = ['closed', 'party', 'open'];
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const dist = (x, z, p) => Math.hypot(x - p.x, z - p.z);
/** A name for a hero that outlives the session and says nothing of their token. */
export function keyOf(p) { let a = 2166136261, b = 5381; for (const c of `hearth:${p.token}`) { a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; b = (Math.imul(b, 33) ^ c.charCodeAt(0)) >>> 0; } return a.toString(36) + b.toString(36); }

export function init(S, opts) {
  household.init(S, opts);
  S.homes = { sites: new Map(), taken: {}, yards: [] }; // sites: owner id -> [{owner, oath, rec, plot, e}]
  for (const o of OATHS) {
    const at = HOME_PLOTS[o.id]; S.homes.taken[o.id] = at.plots.map(() => null);
    const [x, z, ry, y] = at.yard; S.homes.yards.push(makeObject(S, { id: `yard-${o.id}`, name: WORK[o.id].station, oath: o.id, x, z, ry, y, radius: 1.5, pub: { obj: 'yard', sub: 'yard', oath: o.id, stage: 'open', owner: null } }));
  }
}

// ---------------------------------------------------------------------------------------------- standing in the world
const pubOf = (p, oath, rec) => ({ obj: 'home', sub: 'home', oath, stage: rec.on ? 'set' : 'rest', owner: p.id, kit: writeKit(rec.pieces), door: rec.door, shop: rec.shop, rev: rec.rev });
/** Stand a home on its own plot, or the next one free. With every plot taken it waits, whole, until one is. */
function raise(S, p, oath) {
  const rec = p.home.homes[oath], taken = S.homes.taken[oath], list = S.homes.sites.get(p.id) ?? [];
  if (list.some((s) => s.oath === oath)) return true;
  const n = taken[rec.plot] == null ? rec.plot : taken.indexOf(null); if (n < 0) return false;
  const plot = HOME_PLOTS[oath].plots[n]; taken[n] = p.id;
  const [x, z, ry, y] = plot;
  list.push({ owner: p.id, oath, rec, n, plot, e: makeObject(S, { name: `${p.name}'s Home`, oath, x, z, ry, y, radius: 2, pub: { ...pubOf(p, oath, rec), run: plot[4] } }) });
  household.flock(S, list.at(-1)); S.homes.sites.set(p.id, list); return true;
}
function show(S, p, site) { site.e.pub = { ...pubOf(p, site.oath, site.rec), run: site.plot[4] }; S.republish(site.e); }
const everySite = function* (S) { for (const list of S.homes.sites.values()) yield* list; };
/** The home whose ground (ramp and all) this player stands on. */
export function siteAt(S, p) {
  for (const s of everySite(S)) { if (Math.abs(s.plot[0] - p.x) > 27 || Math.abs(s.plot[1] - p.z) > 27 || Math.abs(s.plot[3] - p.y) > 9) continue; const [u, v] = into(s.plot, p.x, p.z); if (onPlot(u, v, .6) || (Math.abs(u - HOMES[s.oath].door) < 3 && v > 0 && v < FOOT.hd + s.plot[4] + 2)) return s; }
  return null;
}
const isEditor = (S, site, p) => site.owner === p.id || !!S.players.get(site.owner)?.home.editors.some((e) => e.key === keyOf(p)) || hallMay(household.hallLeave(S, site, p), 'arrange');
const mayEnter = (S, site, p) => isEditor(S, site, p) || site.rec.door === 'open' || !!household.hallLeave(S, site, p) || (site.rec.door === 'party' && !!p.party && partyOf(S, p)?.members.includes(site.owner));
/** What a home offers this player's hands: everything to its owner, the workshop to a guest who has been given the use of it. */
const mayWork = (S, site, p) => site.owner === p.id || (site.rec.shop && mayEnter(S, site, p)) || !!household.hallLeave(S, site, p);
const STATIONS = ['fire', 'rack', 'bench', 'foundry'];
/** For wilds.js, by way of camp.js: is this kind of work to be done in the home the player stands in? Always from their own pouch. */
export function stationNear(S, p, station, oath) { const s = p.home && siteAt(S, p); return !!s && STATIONS.includes(station) && (!oath || s.oath === oath) && mayWork(S, s, p); }
export function stationsHere(S, p) { const s = p.home && siteAt(S, p); return s && mayWork(S, s, p) ? { oath: s.oath, stations: STATIONS } : null; }
export const atOwn = (S, p) => !!p.home && siteAt(S, p)?.owner === p.id;
/** The realm whose own station is in reach, and whose it is. */
function postAt(S, p) {
  const s = siteAt(S, p); if (s) return mayWork(S, s, p) ? { oath: s.oath, by: s.owner === p.id ? 'home' : 'guest' } : null;
  const y = S.homes.yards.find((e) => dist(e.x, e.z, p) < YARD_REACH); return y ? { oath: y.oath, by: 'yard' } : null;
}
export const yardAt = (S, p) => S.homes.yards.find((e) => dist(e.x, e.z, p) < YARD_REACH)?.oath ?? null;

// ---------------------------------------------------------------------------------------------- having a home
export const ready = (S, p) => {
  if (!p.alive || p.trade || p.duel) { S.sysTo(p, 'This is not the moment.'); return false; }
  if (p.combatUntil > S.t) { S.sysTo(p, 'Not while blades are drawn.'); return false; }
  return true;
};
export const priceOf = (p) => (Object.keys(p.home.homes).length ? HOME_PRICE : 0);
/** Why this hero may not take a home in a realm now, or null. Asked once, when it is taken; never again. */
export function claimRefusal(S, p, oath) {
  if (!own(HOMES, oath)) return 'There is no such ground.';
  if (p.home.homes[oath]) return 'You have a home here already.';
  if (!opens('home', p.lvl)) return `The stewards give ground from level ${UNLOCK_BY_ID.home.level}.`;
  const standing = oath === p.oath ? 0 : covenant.standing?.(p, oath) ?? 0;
  if (standing <= -25 && !covenant.hasAccord?.(p, oath)) return `${OATH_BY_ID[oath].name} will not have you as a neighbour yet. Mend your name there first.`;
  if (p.gold < priceOf(p)) return `Another home asks ${HOME_PRICE} gold, once. You carry ${p.gold}.`;
  return null;
}
function claim(S, p, m) {
  if (!ready(S, p)) return;
  const oath = m.oath ?? yardAt(S, p), no = claimRefusal(S, p, oath); if (no) return S.sysTo(p, no);
  if (yardAt(S, p) !== oath) return S.sysTo(p, `Ground is given at the steward's board in ${realmName(oath)}, beside the ${WORK[oath].station}.`);
  const first = !Object.keys(p.home.homes).length; p.gold -= priceOf(p);
  const mine = HOME_PLOTS[oath].plots.map((q, i) => [dist(q[0], q[1], p), i]).sort((a, b) => a[0] - b[0]).find(([, i]) => S.homes.taken[oath][i] == null);
  p.home.homes[oath] = { plot: mine?.[1] ?? 0, pieces: [], lost: [], on: false, door: 'party', shop: false, rev: 1, hired: S.clock(), plans: [], herd: null, hall: false };
  p.home.wake ??= oath;
  if (first) for (const k of ['bed', 'table', 'chair', 'chair', 'lamp', 'rug', 'chest']) stock(p, k, 1); // the realm's welcome: enough to sit down and sleep
  raise(S, p, oath); S.deed(p, { kind: 'build', oath, x: p.x, z: p.z, weight: 1, detail: { text: `You made a home in ${realmName(oath)}` } });
  S.sysTo(p, `This ground is yours, and stays yours. Your ${HOMES[oath].form.toLowerCase()} stands ready.${first ? ' The neighbours have left a few things inside the door.' : ''}`);
  S.ev({ type: 'home', op: 'claim', id: p.id, oath }, p.x, p.z); changed(S, p); S.persist(p);
}
/** The same house on other ground of the same realm. The new plot is held before the old is let go, and nothing in the house is touched. */
function resettle(S, p, m) {
  const rec = mineIn(S, p, m.oath); if (!rec || !ready(S, p)) return; if (yardAt(S, p) !== m.oath) return S.sysTo(p, `Ask at the steward's board in ${realmName(m.oath)}.`);
  const list = S.homes.sites.get(p.id) ?? [], s = list.find((q) => q.oath === m.oath), taken = S.homes.taken[m.oath], n = s ? taken.findIndex((_, i) => taken[(s.n + 1 + i) % taken.length] == null) : -1;
  if (n < 0) return S.sysTo(p, 'There is no other ground free here just now. Your home stays where it is.');
  const from = s.n, to = (from + 1 + n) % taken.length; taken[to] = p.id; rec.plot = to; list.splice(list.indexOf(s), 1); household.unflock(S, s); removeObject(S, s.e); taken[from] = null; taken[to] = null; raise(S, p, m.oath);
  const now = (S.homes.sites.get(p.id) ?? []).find((q) => q.oath === m.oath); S.sysTo(p, `Your home stands on other ground now, ${Math.round(dist(now.plot[0], now.plot[1], p))} m from this board, with everything in it as it was.`); changed(S, p); S.persist(p);
}
export const mineIn = (S, p, oath) => { const rec = own(p.home.homes, oath) ? p.home.homes[oath] : null; if (!rec) S.sysTo(p, 'You have no home there.'); return rec; };
function setDoor(S, p, m) { const rec = mineIn(S, p, m.oath); if (!rec || !DOORS.includes(m.option)) return; rec.door = m.option; refreshSite(S, p, m.oath); S.sysTo(p, { closed: 'The door is closed to all but you and those who may arrange the house.', party: 'Those you travel with may come in.', open: 'The door stands open to anyone.' }[m.option]); }
function setShop(S, p, m) { const rec = mineIn(S, p, m.oath); if (!rec) return; rec.shop = !!m.n; refreshSite(S, p, m.oath); S.sysTo(p, rec.shop ? 'Your guests may work here. They use what they carry, never what is yours.' : 'The workshop is yours alone again.'); }
function refreshSite(S, p, oath) { const s = (S.homes.sites.get(p.id) ?? []).find((q) => q.oath === oath); if (s) { s.rec.rev++; show(S, p, s); } changed(S, p); }

function invite(S, p, m) {
  const q = S.players.get(m.id); if (!q?.home || q === p || q.bot || !p.party || !partyOf(S, p)?.members.includes(q.id)) return S.sysTo(p, 'Ask somebody you travel with.');
  const key = keyOf(q); if (p.home.editors.some((e) => e.key === key)) return S.sysTo(p, `${q.name} may already arrange your homes.`);
  if (p.home.editors.length >= EDITORS) return S.sysTo(p, 'That is as many hands as a house can bear.');
  p.home.editors.push({ key, name: q.name }); S.sysTo(p, `${q.name} may now come in and arrange your furnishing. Your stores stay closed to them.`); S.sysTo(q, `${p.name} trusts you to arrange their homes.`); changed(S, p); changed(S, q);
}
function dismiss(S, p, m) { const [e] = p.home.editors.splice(m.n ?? -1, Number.isInteger(m.n) ? 1 : 0); if (e) { S.sysTo(p, `${e.name} is a guest again, and no more than that.`); changed(S, p); } }

/** A guest whose leave has ended, or anyone who cannot find the way out, stands at the gate again. */
function toGate(S, p, site, text) { const [x, z] = gateOf(site.plot, site.oath); S.place(p, x, z, 'home'); S.sysTo(p, text); }

// ---------------------------------------------------------------------------------------------- furnishing
export const stock = (p, kind, n) => { const s = p.home.store, v = Math.min(999, (s[kind] ?? 0) + n); if (v > 0) s[kind] = v; else delete s[kind]; };
/** What this hero knows how to make: the common pieces, a realm's own once it trusts or taught them, a mark for a master. */
export function pieceRefusal(S, p, kind) {
  if (!pieceKnown(kind)) return 'Nobody here knows how to make that.';
  const d = PIECES[kind], rank = d.oath ? rankOf(p.home.xp[tradeId(d.oath, 'make')] ?? 0) : 0;
  if (d.mark && rank < 4) return `Only a master of ${TRADES[tradeId(d.oath, 'make')].name} may raise this.`;
  if (d.fine && rank < 2 && !p.home.fine.includes(d.oath)) return `${OATH_BY_ID[d.oath].name} shows this to friends (standing ${FINE_STANDING}) and to its journeymen.`;
  return null;
}
function make(S, p, m) {
  if (!ready(S, p)) return; const no = pieceRefusal(S, p, m.kind); if (no) return S.sysTo(p, no);
  if (!postAt(S, p) && !camp.stationNear(S, p, 'bench')) return S.sysTo(p, 'Furnishing is made at a workbench: in your home, at a realm\'s yard, or at a camp that has one.');
  const d = PIECES[m.kind], n = Math.max(1, Math.min(10, m.n ?? 1)); let made = 0;
  if ((p.home.store[m.kind] ?? 0) >= KIND_MAX) return S.sysTo(p, 'You have put by as many of those as you could ever use.');
  while (made < n && !lacking(p, d.cost)) { spend(p, d.cost); stock(p, m.kind, 1); made++; }
  S.sysTo(p, made ? `Made: ${d.name}${made > 1 ? ` x${made}` : ''}. It waits with your furnishing.` : `You are short ${lacking(p, d.cost)}.`); if (made) changed(S, p);
}
/** The home being arranged, if this hero may arrange it and is standing in it, and has seen it as it is now. */
export function bench(S, p, m) {
  const site = siteAt(S, p), host = site && S.players.get(site.owner);
  if (!site || (m.id && site.e.id !== m.id)) { S.sysTo(p, 'Stand in the home you mean to arrange.'); return null; }
  if (!isEditor(S, site, p)) { S.sysTo(p, 'Only its owner, and those they trust, may move things here.'); return null; }
  if (m.option != null && m.option !== String(site.rec.rev)) { S.sysTo(p, 'Somebody has moved something. Look again.'); show(S, host, site); return null; }
  return { site, host, rec: site.rec };
}
export const keepsake = (rec) => ({ pieces: rec.pieces.map((q) => [...q]) });
export function done(S, b, was) { b.rec.undo = [...(b.rec.undo ?? []), was].slice(-UNDO); b.rec.redo = []; settled(S, b); }
function settled(S, { site, host, rec }) { rec.rev++; show(S, host, site); changed(S, host); host.saveDirty = true; }
function place(S, p, m) {
  const b = bench(S, p, m); if (!b) return; const { rec, host, site } = b;
  if (!pieceKnown(m.kind) || !(host.home.store[m.kind] > 0)) return S.sysTo(p, 'There is none of that put by.');
  const q = settle(m.kind, m.x, m.z, m.ry ?? 0), no = refusal(site.oath, rec.pieces, q); if (no) return S.sysTo(p, no);
  const was = keepsake(rec); stock(host, m.kind, -1); rec.pieces.push(q); done(S, b, was);
}
function move(S, p, m) {
  const b = bench(S, p, m), old = b?.rec.pieces[m.n]; if (!b) return; if (!old) return S.sysTo(p, 'It is not there any more.');
  const q = settle(old[0], m.x, m.z, m.ry ?? old[3]), no = refusal(b.site.oath, b.rec.pieces, q, m.n); if (no) return S.sysTo(p, no);
  const was = keepsake(b.rec); b.rec.pieces[m.n] = q; done(S, b, was);
}
function lift(S, p, m) {
  const b = bench(S, p, m), old = b?.rec.pieces[m.n]; if (!b) return; if (!old) return S.sysTo(p, 'It is not there any more.');
  const was = keepsake(b.rec); b.rec.pieces.splice(m.n, 1); stock(b.host, old[0], 1); done(S, b, was);
}
function clear(S, p, m) {
  const b = bench(S, p, m); if (!b || !b.rec.pieces.length) return; const was = keepsake(b.rec);
  for (const q of b.rec.pieces) stock(b.host, q[0], 1); b.rec.pieces = []; done(S, b, was); S.sysTo(p, 'Everything is put by. Nothing is lost: take the step back and it all stands again.');
}
/** Steps back and forward move pieces only between floor and store, so nothing is made or lost by them. */
function step(S, p, m, from, to) {
  const b = bench(S, p, m); if (!b) return; const { rec, host } = b, then = rec[from]?.pop(); if (!then) return S.sysTo(p, from === 'undo' ? 'There is nothing to take back.' : 'There is nothing to do again.');
  (rec[to] ??= []).push(keepsake(rec));
  for (const q of rec.pieces) stock(host, q[0], 1); // floor to store, then store to floor for what stood there
  rec.pieces = then.pieces.filter((q) => { if (!(host.home.store[q[0]] > 0)) return false; stock(host, q[0], -1); return true; }); settled(S, b);
}

// ---------------------------------------------------------------------------------------------- the answer, rest, and waking
function answer(S, p, m) {
  if (!ready(S, p)) return; const b = bench(S, p, { id: m.id }); if (!b) return; const a = HOMES[b.site.oath].answer;
  b.rec.on = !b.rec.on; settled(S, b); S.ev({ type: 'home', op: 'answer', id: b.site.e.id, on: b.rec.on, oath: b.site.oath }, p.x, p.z);
  S.sysTo(p, b.rec.on ? a.why : `${a.name}: as they were. Nothing here will come to harm for it.`);
}
export const restMinutes = (rec, oath, hour) => 30 + (rec.on && abroad(oath, hour) ? 15 : 0);
function rest(S, p, m) {
  if (!ready(S, p) || p.casting) return; const s = siteAt(S, p); if (!s || !mayEnter(S, s, p)) return S.sysTo(p, 'There is no bed for you here.');
  if (S.t < p.home.restAt) return S.sysTo(p, 'You have only just risen.'); p.home.restAt = S.t + REST_AGAIN_MS;
  const a = HOMES[s.oath].answer, hour = S.timeOfDay(), minutes = restMinutes(s.rec, s.oath, hour), out = abroad(s.oath, hour);
  cleanse(S, p); setBoon(p, 'rested', { hp: .05, mp: .08, until: S.t + minutes * 60000 }); heal(S, p, p, p.mhp); p.hp = p.mhp; p.mp = p.mmp; if (s.owner === p.id) p.home.wake = s.oath;
  S.ev({ type: 'rest', id: p.id, camp: s.e.id, night: false }, p.x, p.z);
  S.sysTo(p, out ? (s.rec.on ? `There is ${a.sky} abroad, and none of it in here. You sleep the longer for it.` : `You sleep well enough. There is ${a.sky} abroad: with the ${a.name.toLowerCase()} set you would sleep longer.`) : 'You sleep under your own roof. The road feels shorter.'); changed(S, p);
}
/** The fallen wake at home when it is nearer than any shrine they know. */
export function respawnAt(S, p, shrineDistance) { const s = p.home && !p.duel && (S.homes.sites.get(p.id) ?? []).find((q) => q.oath === p.home.wake); if (!s || dist(s.plot[0], s.plot[1], p) >= shrineDistance) return null; const [x, z] = gateOf(s.plot, s.oath); return { x, z }; }

// ---------------------------------------------------------------------------------------------- the making trades
export const nextSeed = (p) => (p.home.seed = (Math.imul(p.home.seed, 1664525) + 1013904223) >>> 0);
function learn(S, p, trade, xp) {
  const was = rankOf(p.home.xp[trade] ?? 0), now = Math.min(5000, (p.home.xp[trade] ?? 0) + Math.max(1, Math.round(xp))); p.home.xp[trade] = now; const r = rankOf(now);
  if (r > was) { S.evTo(p, { type: 'trade-rank', id: p.id, trade, rank: r }); S.sysTo(p, `${TRADES[trade].name}: they call you ${TRADE_RANKS[r].name} now. ${TRADE_RANKS[r].gives}`); }
}
/** Somebody who has mastered the trade is working beside you. */
const teacher = (S, p, trade) => { for (const q of S.players.values()) if (q !== p && !q.bot && q.home && dist(q.x, q.z, p) < 14 && rankOf(q.home.xp[trade] ?? 0) >= 4) return q; return null; };
const fresh = (S, p, trade) => { const a = p.home.again; if (a.trade !== trade || S.t - a.t > AGAIN_MS) { a.trade = trade; a.n = 0; } a.t = S.t; return freshness(a.n++); };
function begin(S, p, m) {
  if (!ready(S, p)) return; const at = postAt(S, p); if (!at) return S.sysTo(p, 'Each realm\'s work is done at its own station: in its yard, or in a home there.');
  if (p.home.job?.paid) return S.sysTo(p, 'Finish the batch on the bench first.');
  const b = batchOf(at.oath), lesson = !p.home.lessons.includes(at.oath);
  // The realm lends a newcomer everything for one batch, so that no first step waits on somebody else's market.
  const miss = lesson ? null : lacking(p, b.in); if (miss) return S.sysTo(p, `You are short ${miss}.`);
  if (count(p, b.out) + b.n > MATERIAL_CAP) return S.sysTo(p, 'Your pouch will hold no more of that.');
  p.home.job = { oath: at.oath, seed: nextSeed(p), step: 0, clean: true, caught: false, lesson, paid: false, finish: lesson ? null : household.finishWanted(S, p, at.oath, m.option), said: lesson ? 'The steward lays out everything for your first batch.' : '' }; changed(S, p);
}
const jobAt = (S, p, step) => { const j = p.home.job; if (!j || j.step !== step) return null; if (!ready(S, p)) return null; if (postAt(S, p)?.oath !== j.oath) { S.sysTo(p, 'The batch is on the bench. Go back to it, or leave it.'); return null; } return j; };
function pickLot(S, p, m) {
  const j = jobAt(S, p, 0); if (!j) return; const plan = batchPlan(j.oath, j.seed); if (!(m.n in plan.lots)) return;
  if (m.n !== plan.sound) { j.clean = false; j.out = [...(j.out ?? []), m.n]; j.said = `You look again and put it back. ${plan.lots[m.n]} That would have failed later.`; } else { j.step = 1; j.said = 'Sound stock. Now watch what the work tells you.'; } changed(S, p);
}
function act(S, p, m) {
  const j = jobAt(S, p, 1); if (!j) return; const plan = batchPlan(j.oath, j.seed), b = batchOf(j.oath), trade = tradeId(j.oath, 'make'); if (!(m.n in plan.acts)) return;
  if (m.n !== plan.act) {
    j.clean = false; j.tried = [...(j.tried ?? []), m.n];
    if (!j.caught && rankOf(p.home.xp[trade] ?? 0) >= 1) { j.caught = true; j.said = 'Your hands stop before you do. Not that. Read the work once more.'; return changed(S, p); }
    // The goods from abroad were never committed; one of the two local bundles is saved.
    if (!j.lesson) spend(p, { [b.raw]: 1 }); else { j.step = 0; j.seed = nextSeed(p); j.out = j.tried = undefined; j.said = `That spoils it. ${plan.sign} ${capital(plan.acts[plan.act])}: that was the answer. The steward clears the bench and lays out another.`; return changed(S, p); }
    p.home.job = null; learn(S, p, trade, 4); S.sysTo(p, `The batch is spoiled: one ${goodsName(b.raw)} is gone, the rest is saved. ${plan.sign} ${capital(plan.acts[plan.act])}: that was the answer.`); return changed(S, p);
  }
  if (!j.lesson) { const miss = lacking(p, b.in); if (miss) { p.home.job = null; S.sysTo(p, `You are short ${miss}.`); return changed(S, p); } spend(p, b.in); }
  j.paid = true; j.step = 2; j.said = 'It comes right. Put it on the gauge before you label it.'; p.saveDirty = true; changed(S, p);
}
const capital = (s) => s[0].toUpperCase() + s.slice(1);
function finish(S, p, n, clean) {
  const j = p.home.job, b = batchOf(j.oath), w = WORK[j.oath], trade = tradeId(j.oath, 'make'); p.home.job = null; if (j.lesson) p.home.lessons.push(j.oath);
  give(S, p, b.out, n); give(S, p, w.scrap, 1); const by = teacher(S, p, trade), tended = p.home.tend[j.oath] > 0 && atOwn(S, p); if (tended && !--p.home.tend[j.oath]) delete p.home.tend[j.oath];
  learn(S, p, trade, (clean ? CLEAN_XP : CLEAN_XP * .6) * fresh(S, p, trade) * (by ? 1.5 : 1) * (tended ? 1.25 : 1)); p.home.made[j.oath] = Math.min(9999, (p.home.made[j.oath] ?? 0) + 1);
  return { b, w, by };
}
function call(S, p, m) {
  const j = jobAt(S, p, 2); if (!j || !(m.n in CALLS)) return; const plan = batchPlan(j.oath, j.seed), right = m.n === plan.call, { b, w, by } = finish(S, p, right ? 4 : 3, right && j.clean);
  if (right && j.finish) p.home.finish[j.oath] = j.finish;
  const said = right ? ['It carries its full rating.', 'It goes out under the lower mark, and nobody will be misled.', 'You rework it until it is fit to label.'][plan.call] : `The label was wrong. It read ${plan.reading} against ${plan.rating}: ${CALLS[plan.call].split('. ')[1].toLowerCase()}. One is set aside.`;
  S.sysTo(p, `Made: ${goodsName(b.out)} x${right ? 4 : 3}, and 1 ${goodsName(w.scrap)} from the offcuts. ${said}${by ? ` ${by.name} watched your hands.` : ''}${j.finish ? right ? ' It is made for its purpose: the next attuned piece you make from this realm will carry it.' : ' Its purpose is lost with the label. The goods are as good as any.' : ''}`);
  S.ev({ type: 'home', op: 'made', id: p.id, oath: j.oath }, p.x, p.z); changed(S, p); S.persist(p);
}
/** Leave the bench. Nothing was taken yet, unless the batch already came right: then it is finished as it stands. */
function leaveBench(S, p) { const j = p.home.job; if (!j) return; if (j.paid) { const { b } = finish(S, p, 3, false); S.sysTo(p, `You leave it on the gauge. The steward sends on what is fit: ${goodsName(b.out)} x3.`); } else p.home.job = null; changed(S, p); }
function tend(S, p, m) {
  const rec = mineIn(S, p, m.oath); if (!rec || !ready(S, p)) return; if (!atOwn(S, p) || siteAt(S, p).oath !== m.oath) return S.sysTo(p, 'Stand in the home you mean to stock.');
  const cost = TEND_COST(m.oath), miss = lacking(p, cost); if (p.home.tend[m.oath] >= TEND) return S.sysTo(p, 'The workshop has all it can use.'); if (miss) return S.sysTo(p, `You are short ${miss}.`);
  spend(p, cost); p.home.tend[m.oath] = TEND; S.sysTo(p, `The workshop is stocked. Your next ${TEND} batches here teach you more.`); changed(S, p);
}
/** What the prentice has gathered: a little, up to a handful, waiting as long as it must. */
const gathered = (S, p, oath) => (rankOf(p.home.xp[tradeId(oath, 'make')] ?? 0) >= 3 ? Math.max(0, Math.min(PRENTICE_MAX, Math.floor((S.clock() - p.home.homes[oath].hired) / PRENTICE_MS))) : 0);
function collect(S, p, m) {
  const rec = mineIn(S, p, m.oath); if (!rec) return; if (!atOwn(S, p) || siteAt(S, p).oath !== m.oath) return S.sysTo(p, 'It waits for you at home.');
  const n = gathered(S, p, m.oath), got = n ? give(S, p, batchOf(m.oath).raw, n) : 0; if (!got) return S.sysTo(p, n ? 'Your pouch will hold no more of that.' : 'Your prentice has nothing for you yet.');
  rec.hired = S.clock(); S.sysTo(p, `Your prentice has put by ${got} ${goodsName(batchOf(m.oath).raw)}.`); changed(S, p);
}

// ---------------------------------------------------------------------------------------------- the serving trades
function errand(S, p) {
  if (!ready(S, p)) return; const at = postAt(S, p); if (!at) return S.sysTo(p, 'Work for the town is given out at the realm\'s yard.');
  if (p.home.errand) return S.sysTo(p, 'You carry one piece of work already.'); const w = WORK[at.oath], good = batchOf(at.oath).out;
  if (!spend(p, { [good]: 1 })) return S.sysTo(p, `That takes one ${goodsName(good)}. Make a batch first, here at the station.`);
  p.home.errand = { oath: at.oath, seed: nextSeed(p), missed: false }; S.sysTo(p, `${w.service}: take it to the ${w.who} of ${realmName(at.oath)}.`); changed(S, p); p.saveDirty = true;
}
function layDown(S, p) { const e = p.home.errand; if (!e) return; p.home.errand = null; give(S, p, batchOf(e.oath).out, 1); S.sysTo(p, 'You give the work back, and the goods with it.'); changed(S, p); }
const waits = (p, npc) => p.home?.errand && npc.oath === p.home.errand.oath && npc.role === WORK[npc.oath].who;
export function options(S, p, npc) {
  if (!waits(p, npc)) return []; const e = p.home.errand;
  return p.home.page === npc.id ? servicePlan(e.oath, e.seed).acts.map((a, i) => ({ id: `mend:${i}`, label: a })) : [{ id: 'mend', label: WORK[e.oath].service }];
}
export function choose(S, p, npc, opt) {
  if (!p.home || !/^mend(:\d)?$/.test(opt) || !waits(p, npc)) { if (p.home) p.home.page = null; return null; }
  const e = p.home.errand, plan = servicePlan(e.oath, e.seed), trade = tradeId(e.oath, 'serve'); if (opt === 'mend') { p.home.page = npc.id; return `"So they sent you. Look for yourself." ${plan.sign}`; }
  const n = Number(opt.slice(5)); if (!(n in plan.acts)) return null;
  if (n !== plan.act) { e.missed = true; return `"Would that answer it? Look again." ${plan.sign}`; } // nobody is harmed by asking twice
  p.home.errand = null; p.home.page = null; learn(S, p, trade, SERVICE_XP * (e.missed ? .6 : 1) * fresh(S, p, trade) * (teacher(S, p, trade) ? 1.5 : 1));
  S.deed(p, { kind: 'aid', oath: e.oath, x: npc.x, z: npc.z, weight: e.missed ? .6 : 1, detail: { text: `${WORK[e.oath].service}: you saw to it in ${realmName(e.oath)}` } }); p.home.served[e.oath] = Math.min(9999, (p.home.served[e.oath] ?? 0) + 1);
  changed(S, p); S.persist(p); return `"${plan.acts[plan.act]}. Yes. That is how it should have been done the first time." They will remember who came.`;
}

// ---------------------------------------------------------------------------------------------- messages
const OPS = {
  claim, resettle, door: setDoor, shop: setShop, invite, dismiss, make, place, move, lift, clear, answer, rest, tend, collect, errand, lay: layDown, begin, lot: pickLot, act, call, leave: leaveBench,
  undo: (S, p, m) => step(S, p, m, 'undo', 'redo'), redo: (S, p, m) => step(S, p, m, 'redo', 'undo'),
  gate: (S, p) => { const s = siteAt(S, p); if (s && ready(S, p)) toGate(S, p, s, 'You stand at the gate again.'); },
};
export const messages = { home(S, p, m) { if (!p.home || !allow(S, p)) return; if (own(OPS, m.op)) OPS[m.op](S, p, m); else if (own(household.OPS, m.op)) household.OPS[m.op](S, p, m); else S.sysTo(p, 'You consider it, and do nothing.'); } };
export function interact(S, p, eid) {
  const e = S.ents.get(eid); if (e?.k !== 'o' || (e.pub.obj !== 'home' && e.pub.obj !== 'yard')) return false;
  S.sysTo(p, e.pub.obj === 'yard' ? `The ${e.name}. Work is done here, and ground is given to those who ask.` : e.name); return true;
}

// ---------------------------------------------------------------------------------------------- lifecycle
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), list = (v) => (Array.isArray(v) ? v : []);
const whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const counts = (v, ok, max) => Object.fromEntries(Object.entries(obj(v)).filter(([k, n]) => ok(k) && whole(n, max) > 0).map(([k, n]) => [k, whole(n, max)]));
const strange = (k) => /^[a-z0-9-]{1,24}$/.test(k) && !pieceKnown(k);
export function changed(S, p) { p.home.v++; p.youDirty = true; p.saveDirty = true; }
export function join(S, p, saved) {
  const s = obj(obj(saved).home), h = p.home = {
    homes: {}, store: counts(s.store, pieceKnown, 999), odd: { ...counts(s.odd, strange, 999), ...counts(s.store, strange, 999) }, // `odd`: furnishing of a newer world, kept aside by name and number
    editors: list(s.editors).filter((e) => typeof e?.key === 'string' && /^[a-z0-9]{4,20}$/.test(e.key) && typeof e.name === 'string').slice(0, EDITORS).map((e) => ({ key: e.key, name: e.name.slice(0, 24) })),
    fine: list(s.fine).filter((o) => own(HOMES, o)).slice(0, 15), xp: counts(s.xp, (k) => own(TRADES, k), 5000), lessons: [...new Set(list(s.lessons).filter((o) => own(HOMES, o)))], made: counts(s.made, (k) => own(HOMES, k), 9999), served: counts(s.served, (k) => own(HOMES, k), 9999),
    tend: counts(s.tend, (k) => own(HOMES, k), TEND), wake: null, job: null, errand: own(HOMES, obj(s.errand).oath) ? { oath: s.errand.oath, seed: whole(s.errand.seed, 2 ** 32), missed: !!s.errand.missed } : null,
    seed: whole(s.seed, 2 ** 32 - 1) || (S.seed ^ Math.imul(p.idn || 1, 2654435761)) >>> 0, again: { trade: null, n: 0, t: 0 }, restAt: 0, page: null, v: 1, seenSig: '', ...household.readOwn(s),
  };
  for (const [k, n] of Object.entries(counts(s.odd, pieceKnown, 999))) stock(p, k, n); // and given back once it is known here
  for (const [oath, raw] of Object.entries(obj(s.homes))) {
    if (!own(HOMES, oath)) continue; const r = obj(raw), { pieces, loose, lost } = readPieces(oath, r.pieces); for (const k of loose) stock(p, k, 1);
    for (const q of list(r.lost)) if (Array.isArray(q) && pieceKnown(q[0])) stock(p, q[0], 1);
    h.homes[oath] = { plot: Math.min(HOME_PLOTS[oath].plots.length - 1, whole(r.plot, 99)), pieces, lost: [...lost, ...list(r.lost).filter((q) => Array.isArray(q) && typeof q[0] === 'string' && !pieceKnown(q[0]))].slice(0, PIECE_MAX), on: !!r.on, door: DOORS.includes(r.door) ? r.door : 'party', shop: !!r.shop, rev: 1, hired: isNum(r.hired) ? Math.min(r.hired, S.clock()) : S.clock(), ...household.readRec(S, oath, r) };
  }
  if (own(h.homes, s.wake)) h.wake = s.wake;
  if (own(HOMES, s.owed)) { give(S, p, batchOf(s.owed).out, 3); if (!h.lessons.includes(s.owed) && s.owedLesson) h.lessons.push(s.owed); } // a batch that had come right when the world went away
  household.joined(S, p); for (const oath of Object.keys(h.homes)) raise(S, p, oath);
}
export function leave(S, p) { if (p.home?.job) leaveBench(S, p); for (const s of S.homes.sites.get(p.id) ?? []) { household.unflock(S, s); removeObject(S, s.e); S.homes.taken[s.oath][s.n] = null; } S.homes.sites.delete(p.id); }
export function save(p) {
  const h = p.home, j = h.job;
  return {
    homes: Object.fromEntries(Object.entries(h.homes).map(([o, r]) => [o, { plot: r.plot, pieces: r.pieces, ...(r.lost.length && { lost: r.lost }), on: r.on, door: r.door, shop: r.shop, hired: r.hired, ...household.saveRec(r) }])), store: { ...h.store }, odd: { ...h.odd }, editors: h.editors, fine: h.fine, xp: { ...h.xp },
    lessons: h.lessons, made: { ...h.made }, served: { ...h.served }, tend: { ...h.tend }, wake: h.wake, errand: h.errand, seed: h.seed, ...household.saveOwn(h), ...(j?.paid && { owed: j.oath, owedLesson: j.lesson }),
  };
}
function jobView(j) {
  if (!j) return null; const p = batchPlan(j.oath, j.seed), base = { oath: j.oath, step: j.step, lesson: j.lesson, finish: j.finish, said: j.said, clean: j.clean };
  return j.step === 0 ? { ...base, lots: p.lots, out: j.out ?? [] } : j.step === 1 ? { ...base, sign: p.sign, acts: p.acts, out: j.tried ?? [] } : { ...base, reading: p.reading, rating: p.rating };
}
/** Everything of the moment that the player's own record does not say: where they stand and what they may do there. */
function here(S, p) {
  const s = siteAt(S, p), post = postAt(S, p), [u, v] = s ? into(s.plot, p.x, p.z) : [0, 0];
  return { site: s && { id: s.e.id, oath: s.oath, mine: s.owner === p.id, who: S.players.get(s.owner)?.name ?? '', edit: isEditor(S, s, p), enter: mayEnter(S, s, p), inside: inRoom(HOMES[s.oath], u, v), abroad: abroad(s.oath, S.timeOfDay()), steps: [s.rec.undo?.length ?? 0, s.rec.redo?.length ?? 0], store: s.owner !== p.id && isEditor(S, s, p) ? { ...S.players.get(s.owner).home.store } : null, plans: isEditor(S, s, p) ? household.planView(s.rec, S.players.get(s.owner).home.store) : [] }, bank: household.bankAt(S, p), post, yard: yardAt(S, p), teacher: post ? teacher(S, p, tradeId(post.oath, 'make'))?.name ?? null : null };
}
export const sig = (p) => `${p.home.v}|${p.home.seenSig}`;
export function view(p, S) {
  const h = p.home, sites = S.homes.sites.get(p.id) ?? [];
  return {
    homes: Object.fromEntries(Object.entries(h.homes).map(([oath, r]) => { const s = sites.find((q) => q.oath === oath); return [oath, { id: s?.e.id ?? null, x: s?.plot[0] ?? null, z: s?.plot[1] ?? null, on: r.on, door: r.door, shop: r.shop, pieces: r.pieces.length, aside: r.lost.length, gathered: gathered(S, p, oath), tended: h.tend[oath] ?? 0, hall: r.hall, herd: household.herdView(S, p, oath, r) }]; })),
    store: { ...h.store }, editors: h.editors.map((e) => e.name), fine: [...h.fine], xp: { ...h.xp }, lessons: [...h.lessons], wake: h.wake, price: priceOf(p), job: jobView(h.job), errand: h.errand && { oath: h.errand.oath }, here: h.seen ?? here(S, p), ...household.view(S, p),
  };
}
export function tick(S) {
  household.tick(S);
  for (const p of S.players.values()) {
    if (p.bot || !p.home || (S.tickN + p.idn) % 10) continue;
    const site = siteAt(S, p);
    if (site && !p.duel && p.alive && !mayEnter(S, site, p)) { const [u, v] = into(site.plot, p.x, p.z); if (inRoom(HOMES[site.oath], u, v, -.2)) toGate(S, p, site, `${S.players.get(site.owner)?.name ?? 'The owner'} keeps this door closed for now.`); }
    if (p.home.job && !p.alive) leaveBench(S, p);
    // A realm that has come to trust you shows you its own furnishing, and does not ask for it back.
    if ((S.tickN + p.idn) % 40 === 0) for (const o of OATHS) if (!p.home.fine.includes(o.id) && (o.id === p.oath ? p.covenant?.loyalty : covenant.standing?.(p, o.id)) >= FINE_STANDING) { p.home.fine.push(o.id); changed(S, p); }
    for (const oath of Object.keys(p.home.homes)) raise(S, p, oath); // one that waited for room
    const seen = here(S, p), s = JSON.stringify(seen) + Object.keys(p.home.homes).map((o) => [gathered(S, p, o), household.herdView(S, p, o, p.home.homes[o]).shed]); if (s !== p.home.seenSig) { p.home.seen = seen; p.home.seenSig = s; p.youDirty = true; }
  }
}
/** Offline QA: "/home oath-NN" gives a home there and stands at its door; "/home fill" furnishes the one you are in. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'home') return false;
  if (rest === 'fill') {
    const s = siteAt(S, p); if (s?.owner !== p.id) return S.sysTo(p, 'Stand in a home of yours.'), true;
    for (const k of Object.keys(PIECES)) for (let i = 0, r = S.tickN % TURNS; i < 400; i++) { const q = settle(k, Math.sin(i * 2.4 + k.length) * (1 + i / 55), Math.cos(i * 2.4 + k.length) * (1 + i / 65) - .5, (i % 4) * 6 + (r && 0)); if (PIECES[k].oath && PIECES[k].oath !== s.oath) break; if (!refusal(s.oath, s.rec.pieces, q)) { s.rec.pieces.push(q); break; } }
    s.rec.rev++; show(S, p, s); changed(S, p); return true;
  }
  const oath = own(HOMES, rest) ? rest : p.oath; p.combatUntil = 0;
  if (!p.home.homes[oath]) { const [x, z, ry] = HOME_PLOTS[oath].yard; S.place(p, x + Math.sin(ry) * 2.5, z + Math.cos(ry) * 2.5, 'home'); p.lvl = Math.max(p.lvl, UNLOCK_BY_ID.home.level); p.gold = Math.max(p.gold, HOME_PRICE); claim(S, p, { oath }); }
  const s = (S.homes.sites.get(p.id) ?? []).find((q) => q.oath === oath); if (s) { const [x, z] = outOf(s.plot, HOMES[oath].door, FOOT.hd + s.plot[4] + 2); S.place(p, x, z, 'home'); }
  return true;
}
