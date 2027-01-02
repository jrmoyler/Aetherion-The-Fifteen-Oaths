// The rest of a life at home, beside sim/home.js: arrangements to go back to, a line let down in a realm's own water, batches
// made for a purpose, animals that keep company with a house, and a hall held in common. Tables: shared/household.js.
// A hall belongs to its world, not to one hero's save: it is kept in S.guilds and handed to whoever keeps the world
// (createSim opts.halls, opts.onHalls, sim.halls()). The person, as in home.js, is known only by a key made from their token.
//   {t:'home', op:'keep'|'recall'|'drop', n}   op:'cast'|'line'|'net'|'wind', n   op:'herd'|'feed'|'comb', oath, n
//   {t:'home', op:'hall-found', oath} 'hall-ask' id  'hall-join' 'hall-no' 'hall-rank' n option  'hall-send' n  'hall-leave'
//   'hall-lead' n  'hall-close'  'hall-lay'|'hall-draw' kind n        a batch's purpose travels with {op:'begin', option}
import { HERD_COST, HERD_MAX, FEED_COST, FED_MS, FINISHES, FISH, HALL_DAY, HALL_LOG, HALL_MEMBERS, HALL_STORE, WATERS, WATER_BACK_MS, WATER_FULL, castPlan, finishGear, hallMay, hallRank, shedOf } from '../household.js';
import { MATERIALS } from '../crafting.js';
import { BEAST_OF, known } from '../beasts.js';
import { FOOT, HOMES, PIECES, readPieces, realmName, outOf } from '../homes.js';
import { OATHS, OATH_BY_ID } from '../oaths.js';
import { heightAt, waterLevelAt } from '../terrain.js';
import { rankOf, tradeId, goodsName } from '../trades.js';
import { partyOf } from './social.js';
import { count, give, lacking, learn, makeObject, removeObject, spend } from './wilds.js';
import * as home from './home.js';

const PLANS = 4, LINES_TAUGHT = 12 /* casts a day that teach: letting fish go is free, so it must not be a way to mastery */, BANK_REACH = 4.5, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), list = (v) => (Array.isArray(v) ? v : []), whole = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const near = (e, p, r) => (e.x - p.x) ** 2 + (e.z - p.z) ** 2 < r * r;

export function init(S, opts = {}) {
  S.waters = {}; for (const [oath, [x, z, ry, down]] of Object.entries(WATERS)) S.waters[oath] = { left: WATER_FULL, at: 0, e: makeObject(S, { id: `bank-${oath}`, name: 'Angler\'s Stand', oath, x, z, ry, y: heightAt(x, z), radius: 1, pub: { obj: 'bank', sub: 'bank', oath, run: down, stage: 'open', owner: null } }) };
  const halls = new Map(); for (const h of readHalls(opts.halls)) halls.set(h.id, h);
  S.guilds = { all: halls, shared: opts.halls !== undefined, changed: opts.onHalls ?? null, asks: new Map(), made: 0 };
}

// ---------------------------------------------------------------------------------------------- arrangements kept
/** What a kept arrangement would still want if it were set out now: pieces neither on the floor nor put by. */
function shortOf(rec, store, plan) { const have = { ...store }; for (const [k] of rec.pieces) have[k] = (have[k] ?? 0) + 1; let short = 0; for (const [k] of plan.pieces) { if (have[k] > 0) have[k]--; else short++; } return short; }
function keep(S, p, m) {
  const b = home.bench(S, p, { id: m.id }); if (!b) return; if (b.host !== p) return S.sysTo(p, 'Only the owner keeps an arrangement.');
  if (!b.rec.pieces.length) return S.sysTo(p, 'There is nothing standing here to remember.');
  const n = Math.min(m.n ?? PLANS, b.rec.plans.length); if (n >= PLANS) return S.sysTo(p, `You keep ${PLANS} arrangements of this home already. Write over one, or let one go.`);
  b.rec.plans[n] = { pieces: b.rec.pieces.map((q) => [...q]) }; home.changed(S, p); S.persist(p); S.sysTo(p, `Arrangement ${n + 1} is kept: ${b.rec.pieces.length} pieces, each where it stands now.`);
}
function recall(S, p, m) {
  const b = home.bench(S, p, { id: m.id }), plan = b?.rec.plans[m.n]; if (!b) return; if (!plan) return S.sysTo(p, 'No arrangement is kept under that number.');
  const short = shortOf(b.rec, b.host.home.store, plan), was = home.keepsake(b.rec); for (const q of b.rec.pieces) home.stock(b.host, q[0], 1);
  b.rec.pieces = plan.pieces.filter((q) => { if (!(b.host.home.store[q[0]] > 0)) return false; home.stock(b.host, q[0], -1); return true; }).map((q) => [...q]);
  home.done(S, b, was); S.sysTo(p, `The home stands as it did in arrangement ${m.n + 1}.${short ? ` ${short} ${short > 1 ? 'pieces are' : 'piece is'} no longer yours, and ${short > 1 ? 'their places are' : 'its place is'} left open.` : ''} What you had here is put by. Undo brings it back.`);
}
function drop(S, p, m) { const b = home.bench(S, p, { id: m.id }); if (!b || b.host !== p || !b.rec.plans[m.n]) return; b.rec.plans.splice(m.n, 1); home.changed(S, p); S.sysTo(p, 'That arrangement is let go. Nothing in the house has moved.'); }

// ---------------------------------------------------------------------------------------------- a line in the water
const water = (S, oath) => { const w = S.waters[oath], now = S.clock(); if (!w.at || w.left >= WATER_FULL) { w.at = now; return w; } const n = Math.floor((now - w.at) / WATER_BACK_MS); if (n > 0) { w.left = Math.min(WATER_FULL, w.left + n); w.at += n * WATER_BACK_MS; } return w; };
export const bankAt = (S, p) => Object.keys(S.waters).find((o) => near(S.waters[o].e, p, BANK_REACH)) ?? null;
function cast(S, p) {
  if (!home.ready(S, p)) return; const oath = bankAt(S, p); if (!oath) return S.sysTo(p, 'Lines are let down from an angler\'s stand, at the water.');
  if (p.home.job?.paid) return S.sysTo(p, 'Finish the batch on the bench first.');
  p.home.cast = { oath, seed: home.nextSeed(p), step: 0, clean: true, out: [], said: '' }; home.changed(S, p);
}
const lineAt = (S, p) => { const c = p.home.cast; if (!c || !home.ready(S, p)) return null; if (bankAt(S, p) !== c.oath) { p.home.cast = null; S.sysTo(p, 'You wind the line in and leave the stand.'); home.changed(S, p); return null; } return c; };
function answer(S, p, m) {
  const c = lineAt(S, p); if (!c || c.step > 2) return; const s = castPlan(c.oath, c.seed).steps[c.step]; if (!(m.n in s.acts) || c.out.includes(m.n)) return;
  if (m.n !== s.act) {
    c.clean = false; c.out.push(m.n);
    if (c.step === 2 && c.out.length > 1) { p.home.cast = null; S.sysTo(p, `It slips the hook and is gone, none the worse. ${s.sign} ${s.acts[s.act]}: that was the answer.`); return home.changed(S, p); }
    c.said = c.step === 2 ? 'Not that. The line complains, and you feel it in time. Look once more.' : 'Nothing comes to it. You wind in, and look again.'; return home.changed(S, p);
  }
  c.step++; c.out = []; c.said = ['A good place. Now what are they feeding on?', 'Something takes it. Now mind the line: there is no hurry.', ''][c.step - 1] ?? '';
  if (c.step === 3) { const id = castPlan(c.oath, c.seed).fish, first = !p.home.fish[id]; c.fish = id; c.first = first; p.home.fish[id] = Math.min(9999, (p.home.fish[id] ?? 0) + 1); if (p.home.lines[0] !== day(S)) p.home.lines = [day(S), 0]; if (p.home.lines[1]++ < LINES_TAUGHT) learn(S, p, 'gathering', c.clean ? 6 : 4); p.saveDirty = true; }
  home.changed(S, p);
}
/** In the net: n 1 to keep it, 0 to let it go. A water that is resting gives nothing to keep, and nobody is the poorer for it. */
function net(S, p, m) {
  const c = lineAt(S, p); if (!c || c.step !== 3) return; const w = water(S, c.oath), name = FISH[c.fish].name;
  if (m.n && !w.left) { c.said = 'This water has given what it can for now. Let this one go.'; return home.changed(S, p); }
  if (m.n && !give(S, p, 'meat', 1)) { c.said = 'Your pouch will hold no more.'; return home.changed(S, p); }
  p.home.cast = null; if (m.n) { if (w.left === WATER_FULL) w.at = S.clock(); w.left--; S.sysTo(p, `You keep the ${name}. It cooks as any meat does.`); } else S.sysTo(p, `You let the ${name} go. It hangs in the water a moment, and then it is not there.`); home.changed(S, p);
}
function wind(S, p) { if (p.home.cast) { p.home.cast = null; home.changed(S, p); } }

// ---------------------------------------------------------------------------------------------- made for a purpose
/** The finish a batch is begun with; null for an ordinary one. */
export const finishWanted = (S, p, oath, want) => (own(FINISHES, want) && rankOf(p.home.xp[tradeId(oath, 'make')] ?? 0) >= 2 ? want : null);
/** For wilds.js: an attuned piece just made takes up the finish its realm's last careful batch left. */
export function attune(p, oath, item) { const f = p.home?.finish?.[oath]; if (!f || !item) return item; finishGear(item, f, p.name); if (item.finish) { delete p.home.finish[oath]; p.home.v++; p.saveDirty = p.youDirty = true; } return item; }

// ---------------------------------------------------------------------------------------------- animals about the house
const spotsOf = (site) => { const h = HOMES[site.oath], run = Math.max(2.2, site.plot[4] * .6), s = h.door > 0 ? -1 : 1; return [[h.door + s * 5.2, FOOT.hd + run], [h.door - s * 4.6, FOOT.hd + run + 1.4], [h.door + s * 8.2, FOOT.hd + run - .8]]; };
/** Bodies for the animals of a home that stands. They are ordinary animals of the realm: nothing can harm them. */
export function flock(S, site) {
  const n = site.rec.herd?.n ?? 0, have = site.herd ??= []; while (have.length > n) removeObject(S, have.pop());
  for (let i = have.length; i < n; i++) { const [lx, lz] = spotsOf(site)[i], [x, z] = outOf(site.plot, lx, lz), kind = BEAST_OF[site.oath]; have.push(makeObject(S, { id: `o-${site.e.id}-${i}`, name: kind.name, oath: site.oath, x, z, ry: site.plot[2] + [2.2, -2, .6][i], y: Math.max(heightAt(x, z), waterLevelAt(x, z)), anim: 'feed', radius: .5, pub: { obj: 'beast', sub: kind.id, oath: site.oath } })); }
}
export function unflock(S, site) { for (const e of site.herd ?? []) removeObject(S, e); site.herd = []; }
function herd(S, p, m) {
  const rec = home.mineIn(S, p, m.oath); if (!rec || !home.ready(S, p)) return; const site = home.siteAt(S, p); if (site?.owner !== p.id || site.oath !== m.oath) return S.sysTo(p, 'Stand at the home they are to live beside.');
  const kind = BEAST_OF[m.oath], now = S.clock(), h = rec.herd ?? { n: 0, at: now, fed: now };
  if (!m.n) { if (!h.n) return; rec.herd = null; flock(S, site); home.changed(S, p); return S.sysTo(p, 'You open the way, and they go back to their band. They will know you if you ask again.'); }
  if (known(p.beasts, m.oath) < 3) return S.sysTo(p, `They do not know you yet. Watch the ${kind.name} in the wild until you have written three things about it.`);
  if (h.n >= HERD_MAX) return S.sysTo(p, 'That is as many as this ground can feed.'); const miss = lacking(p, HERD_COST); if (miss) return S.sysTo(p, `You are short ${miss}.`);
  spend(p, HERD_COST); if (!h.n) h.at = h.fed = now; h.n++; rec.herd = h; flock(S, site); home.changed(S, p); S.persist(p); S.sysTo(p, `A ${kind.name} follows you home. It may leave when it likes, and so far it likes it here.`);
}
function feed(S, p, m) {
  const rec = home.mineIn(S, p, m.oath); if (!rec?.herd?.n || !home.ready(S, p)) return; if (home.siteAt(S, p)?.rec !== rec) return S.sysTo(p, 'Go home to feed them.');
  const now = S.clock(); if (now - rec.herd.fed < FED_MS / 4) return S.sysTo(p, 'They have eaten, and want nothing.'); const miss = lacking(p, FEED_COST); if (miss) return S.sysTo(p, `You are short ${miss}.`);
  const had = shedOf(rec.herd, now); spend(p, FEED_COST); rec.herd.at = now - had * 3600000; rec.herd.fed = now; home.changed(S, p); S.sysTo(p, 'They come to your hand. For a day they will leave more on the fence.');
}
function comb(S, p, m) {
  const rec = home.mineIn(S, p, m.oath); if (!rec?.herd?.n) return; if (home.siteAt(S, p)?.rec !== rec) return S.sysTo(p, 'It waits for you at home.');
  const n = shedOf(rec.herd, S.clock()), got = n ? give(S, p, 'fibre', n) : 0; if (!got) return S.sysTo(p, n ? 'Your pouch will hold no more of that.' : 'There is nothing on the fence yet.'); rec.herd.at = S.clock(); home.changed(S, p); S.sysTo(p, `You gather ${got} ${goodsName('fibre')} from the fence. They never miss it.`);
}

// ---------------------------------------------------------------------------------------------- a hall held in common
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
function readHalls(raw) {
  const out = []; for (const r of list(raw).slice(0, 500)) {
    const h = obj(r), members = list(h.members).filter((q) => /^[a-z0-9]{4,20}$/.test(q?.key) && typeof q.name === 'string').slice(0, HALL_MEMBERS).map((q) => ({ key: q.key, name: q.name.slice(0, 24), rank: hallRank(q.rank).id, day: whole(q.day, 1e6), took: whole(q.took, 999) }));
    if (!/^hall-[a-z0-9]{4,24}$/.test(h.id) || !own(HOMES, h.oath) || !members.length) continue; const chief = members.findIndex((q) => q.rank === 'founder'); members.forEach((q, i) => { if (q.rank === 'founder' && i !== chief) q.rank = 'keeper'; }); if (chief < 0) members[0].rank = 'founder';
    out.push({ id: h.id, name: text(h.name, 40) || 'A Hall', oath: h.oath, members, store: Object.fromEntries(Object.entries(obj(h.store)).filter(([k, n]) => own(MATERIALS, k) && whole(n, HALL_STORE) > 0).map(([k, n]) => [k, whole(n, HALL_STORE)])), log: list(h.log).filter((t) => typeof t === 'string').slice(-HALL_LOG).map((t) => t.slice(0, 120)) });
  } return out;
}
export const hallsOf = (S) => [...S.guilds.all.values()];
const seatOf = (S, p) => { const key = home.keyOf(p); for (const h of S.guilds.all.values()) { const me = h.members.find((q) => q.key === key); if (me) return { h, me }; } return null; };
/** Members may come in, and keepers arrange, when the home is the founder's and is given over to the hall. */
export function hallLeave(S, site, p) { if (!site.rec.hall || !S.guilds.all.size) return null; const host = S.players.get(site.owner), s = host && seatOf(S, p); return s && s.h.oath === site.oath && seatOf(S, host)?.h === s.h && seatOf(S, host).me.rank === 'founder' ? s.me.rank : null; }
/** The store is opened in the hall's room, or at the steward's board of its realm while the founder is away. */
const atStore = (S, p, h) => { const s = home.siteAt(S, p); return (!!s && s.oath === h.oath && !!hallLeave(S, s, p)) || home.yardAt(S, p) === h.oath; };
function tell(S, h, line) { if (line) h.log = [...h.log, line].slice(-HALL_LOG); for (const q of S.players.values()) if (q.home && h.members.some((w) => w.key === home.keyOf(q))) home.changed(S, q); S.guilds.changed?.(); }
function found(S, p, m) {
  if (!S.guilds.shared) return S.sysTo(p, 'A hall is held in common. Found one in a world you share with others.');
  const rec = home.mineIn(S, p, m.oath); if (!rec || !home.ready(S, p)) return; if (seatOf(S, p)) return S.sysTo(p, 'You belong to a hall already.'); if (home.siteAt(S, p)?.rec !== rec) return S.sysTo(p, 'Stand in the home that is to be its room.');
  if (S.guilds.all.size >= 500) return S.sysTo(p, 'The stewards can keep no more halls in this world.');
  const h = { id: `hall-${home.keyOf(p).slice(0, 16)}`, name: `${p.name}'s Hall`.slice(0, 40), oath: m.oath, members: [{ key: home.keyOf(p), name: p.name, rank: 'founder', day: 0, took: 0 }], store: {}, log: [] };
  S.guilds.all.set(h.id, h); rec.hall = true; tell(S, h, `${p.name} founded the hall.`); S.persist(p); S.sysTo(p, `${h.name} has its room. The house is still yours: what is held in common is only what members lay in the store.`);
}
function ask(S, p, m) {
  const s = seatOf(S, p), q = S.players.get(m.id); if (!s || !hallMay(s.me.rank, 'ask')) return S.sysTo(p, 'Its keepers ask others in.'); if (!q?.home || q.bot || q === p || !p.party || !partyOf(S, p)?.members.includes(q.id)) return S.sysTo(p, 'Ask somebody you travel with.');
  if (seatOf(S, q)) return S.sysTo(p, `${q.name} belongs to a hall already.`); if (s.h.members.length >= HALL_MEMBERS) return S.sysTo(p, 'The hall is full.'); S.guilds.asks.set(q.id, { id: s.h.id, by: p.name }); home.changed(S, q); S.sysTo(p, `You ask ${q.name} into ${s.h.name}.`); S.sysTo(q, `${p.name} asks you into ${s.h.name}. Your answer waits under Home.`);
}
function join_(S, p) { const a = S.guilds.asks.get(p.id), h = a && S.guilds.all.get(a.id); S.guilds.asks.delete(p.id); if (!h || seatOf(S, p) || h.members.length >= HALL_MEMBERS) { home.changed(S, p); return S.sysTo(p, 'That offer has lapsed.'); } h.members.push({ key: home.keyOf(p), name: p.name, rank: 'member', day: 0, took: 0 }); tell(S, h, `${p.name} came in.`); S.sysTo(p, `You belong to ${h.name} now. Its room is in ${realmName(h.oath)}.`); }
function refuse(S, p) { if (S.guilds.asks.delete(p.id)) { home.changed(S, p); S.sysTo(p, 'You thank them, and decline.'); } }
function rank(S, p, m) { const s = seatOf(S, p), q = s?.h.members[m.n]; if (!q || !hallMay(s.me.rank, 'rank') || q === s.me || !['member', 'keeper'].includes(m.option)) return; q.rank = m.option; tell(S, s.h, `${p.name} made ${q.name} a ${hallRank(q.rank).name.toLowerCase()}.`); }
function send(S, p, m) { const s = seatOf(S, p), q = s?.h.members[m.n]; if (!q || !hallMay(s.me.rank, 'send') || q === s.me) return; const who = [...S.players.values()].find((w) => w.home && home.keyOf(w) === q.key); s.h.members.splice(m.n, 1); tell(S, s.h, `${p.name} sent ${q.name} away.`); if (who) { home.changed(S, who); S.sysTo(who, `You no longer belong to ${s.h.name}.`); } }
function part(S, p) { const s = seatOf(S, p); if (!s) return; if (s.me.rank === 'founder') return S.sysTo(p, s.h.members.length > 1 ? 'Hand the hall on first.' : 'Close the hall, once its store is empty.'); s.h.members.splice(s.h.members.indexOf(s.me), 1); tell(S, s.h, `${p.name} left.`); home.changed(S, p); S.sysTo(p, `You leave ${s.h.name}. What you laid in its store stays there.`); }
/** Handed on: the room goes with it only when the new founder has a home in the same realm. The old founder's house stays their own. */
function handOn(S, p, m) {
  const s = seatOf(S, p), q = s?.h.members[m.n]; if (!q || s.me.rank !== 'founder' || q === s.me) return; const who = [...S.players.values()].find((w) => w.home && home.keyOf(w) === q.key); if (!who) return S.sysTo(p, 'They must be here to take it.');
  const rec = Object.values(who.home.homes), o = who.home.homes[s.h.oath] ? s.h.oath : Object.keys(who.home.homes)[0]; if (!rec.length) return S.sysTo(p, `${q.name} has no home for its room.`);
  s.me.rank = 'keeper'; q.rank = 'founder'; if (p.home.homes[s.h.oath]) p.home.homes[s.h.oath].hall = false; s.h.oath = o; who.home.homes[o].hall = true; tell(S, s.h, `${p.name} handed the hall to ${q.name}.`); S.persist(p); S.persist(who); S.sysTo(who, `${s.h.name} is in your care now. Its room is your home in ${realmName(o)}.`);
}
function close(S, p) { const s = seatOf(S, p); if (!s || !hallMay(s.me.rank, 'close')) return; if (Object.keys(s.h.store).length) return S.sysTo(p, 'The store is not empty. Share out what is in it first.'); S.guilds.all.delete(s.h.id); if (p.home.homes[s.h.oath]) p.home.homes[s.h.oath].hall = false; tell(S, s.h, ''); S.persist(p); S.sysTo(p, `${s.h.name} is closed. The house is yours, as it always was.`); }
const day = (S) => Math.floor(S.clock() / 86400000), leftToday = (S, me) => (hallRank(me.rank).take === Infinity ? null : me.day === day(S) ? Math.max(0, HALL_DAY - me.took) : HALL_DAY);
function lay(S, p, m) {
  const s = seatOf(S, p); if (!s || !own(MATERIALS, m.kind) || !home.ready(S, p)) return; if (!atStore(S, p, s.h)) return S.sysTo(p, `Its store is in the hall, and at the steward's board in ${realmName(s.h.oath)}.`);
  const n = Math.min(Math.max(1, m.n ?? 1), count(p, m.kind), HALL_STORE - (s.h.store[m.kind] ?? 0)); if (n < 1) return S.sysTo(p, count(p, m.kind) ? 'The store has all of that it can hold.' : 'You carry none of that.');
  if (!spend(p, { [m.kind]: n })) return; s.h.store[m.kind] = (s.h.store[m.kind] ?? 0) + n; tell(S, s.h, `${p.name} laid in ${n} ${goodsName(m.kind)}.`); S.persist(p);
}
function draw(S, p, m) {
  const s = seatOf(S, p); if (!s || !own(s.h.store, m.kind) || !home.ready(S, p)) return; if (!atStore(S, p, s.h)) return S.sysTo(p, `Its store is in the hall, and at the steward's board in ${realmName(s.h.oath)}.`);
  const left = leftToday(S, s.me); if (left === 0) return S.sysTo(p, 'You have taken your share for today. A keeper may take more for you.');
  const got = give(S, p, m.kind, Math.min(Math.max(1, m.n ?? 1), s.h.store[m.kind], left ?? Infinity)); if (!got) return S.sysTo(p, 'Your pouch will hold no more of that.'); if (!(s.h.store[m.kind] -= got)) delete s.h.store[m.kind];
  if (left != null) { s.me.took = HALL_DAY - left + got; s.me.day = day(S); } tell(S, s.h, `${p.name} took ${got} ${goodsName(m.kind)}.`); S.persist(p);
}

// ---------------------------------------------------------------------------------------------- for home.js
export const OPS = { keep, recall, drop, cast, line: answer, net, wind, herd, feed, comb, 'hall-found': found, 'hall-ask': ask, 'hall-join': join_, 'hall-no': refuse, 'hall-rank': rank, 'hall-send': send, 'hall-leave': part, 'hall-lead': handOn, 'hall-close': close, 'hall-lay': lay, 'hall-draw': draw };
/** What a save may say of one home, beyond what home.js reads. */
export function readRec(S, oath, r) {
  const now = S.clock(), h = obj(r.herd), t = (v) => (Number.isFinite(v) ? Math.min(v, now) : now);
  return { plans: list(r.plans).slice(0, PLANS).map((q) => ({ pieces: readPieces(oath, obj(q).pieces).pieces })).filter((q) => q.pieces.length), herd: whole(h.n, HERD_MAX) ? { n: whole(h.n, HERD_MAX), at: t(h.at), fed: t(h.fed) } : null, hall: r.hall === true };
}
export const saveRec = (r) => ({ ...(r.plans.length && { plans: r.plans }), ...(r.herd && { herd: r.herd }), ...(r.hall && { hall: true }) });
export const readOwn = (s) => ({ cast: null, lines: [whole(list(s.lines)[0], 1e6), whole(list(s.lines)[1], 999)], fish: Object.fromEntries(Object.entries(obj(s.fish)).filter(([k, n]) => own(FISH, k) && whole(n, 9999)).map(([k, n]) => [k, whole(n, 9999)])), finish: Object.fromEntries(Object.entries(obj(s.finish)).filter(([k, f]) => own(HOMES, k) && own(FINISHES, f))) });
export const saveOwn = (h) => ({ ...(Object.keys(h.fish).length && { fish: { ...h.fish }, lines: [...h.lines] }), ...(Object.keys(h.finish).length && { finish: { ...h.finish } }) });
/** Joined: a room given to a hall that is gone, or that somebody else now leads, is an ordinary home again. */
export function joined(S, p) { const s = seatOf(S, p); if (s) s.me.name = p.name; for (const [o, r] of Object.entries(p.home.homes)) r.hall = !!s && s.me.rank === 'founder' && s.h.oath === o; }
export const planView = (rec, store) => rec.plans.map((q) => [q.pieces.length, shortOf(rec, store, q)]);
export const herdView = (S, p, oath, rec) => ({ n: rec.herd?.n ?? 0, shed: shedOf(rec.herd, S.clock()), fed: !!rec.herd && S.clock() - rec.herd.fed < FED_MS, known: known(p.beasts, oath) });
export function view(S, p) {
  const c = p.home.cast, s = seatOf(S, p), a = S.guilds.asks.get(p.id), q = c && c.step < 3 ? castPlan(c.oath, c.seed).steps[c.step] : null;
  return {
    cast: c && { oath: c.oath, step: c.step, clean: c.clean, said: c.said, out: c.out, ...(q ? { sign: q.sign, acts: q.acts } : { fish: c.fish, first: c.first, left: water(S, c.oath).left }) }, fish: { ...p.home.fish }, finish: { ...p.home.finish }, shared: S.guilds.shared,
    ask: a ? { name: S.guilds.all.get(a.id)?.name ?? '', by: a.by } : null,
    hall: s && { name: s.h.name, oath: s.h.oath, rank: s.me.rank, left: leftToday(S, s.me), open: atStore(S, p, s.h), store: { ...s.h.store }, log: s.h.log.slice(-8), members: s.h.members.map((w) => ({ name: w.name, rank: w.rank, me: w === s.me })) },
  };
}
/** Once in a while each animal does something else. Seeded by the count of ticks, so every watcher sees the same. */
export function tick(S) {
  if (S.tickN % 90) return; for (const sites of S.homes.sites.values()) for (const s of sites) (s.herd ?? []).forEach((e, i) => { e.anim = ['feed', 'feed', 'idle', 'feed', 'shelter', 'idle'][(Math.floor(S.tickN / 90) * (i + 2) + i) % 6]; });
  for (const id of S.guilds.asks.keys()) if (!S.players.has(id)) S.guilds.asks.delete(id);
}
