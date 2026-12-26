import { atHall, tradeAt, trades } from '../ward-plan.js';
import { STORIES } from '../district-stories.js';
// A private ledger per traveller. Co-op players can explore the same road without inheriting
// a host's decisions, invites, cargo or rewards. All authoritative mutation lives here.
import { DISTRICTS } from '../districts.js';
import { DISTRICT_RANGE, DEPARTURE_RANGE, WATCH_MS, SOCIETIES, districtStatus, trails, favorOf, societyOf } from '../district-life.js';

export const id = 'districts';
const bounded = (x, hi) => Number.isSafeInteger(x) && x >= 0 && x <= hi ? x : 0;
const validPlate = (n) => Number.isInteger(n) && n >= 1 && n <= DISTRICTS.length;
const within = (p, d, r) => (p.x - d.x) ** 2 + (p.z - d.z) ** 2 <= r * r;

export function restore(raw) {
  const state = { watch: bounded(raw?.watch, 1e9), visits: {}, progress: [], members: [], cargo: null };
  for (const { n } of DISTRICTS) {
    const v = raw?.visits?.[n];
    if (!v || typeof v !== 'object' || Array.isArray(v) || v.seen !== true) continue;
    const choice = ['keep', 'share'].includes(v.choice) ? v.choice : null;
    const returned = !!choice && v.returned === true;
    state.visits[n] = {
      seen: true, choice, returned, ...(choice && bounded(v.work,15) ? {work:v.work} : {}), departed: !!choice && !returned && v.departed === true,
      deliveries: bounded(v.deliveries, 5), watch: state.watch,
      flow: v.watch === state.watch && Number.isInteger(v.flow) && Math.abs(v.flow) <= 5 ? v.flow : 0,
    };
  }
  for (const [i, { steps }] of trails().entries()) {
    let progress = 0;
    const limit = bounded(raw?.progress?.[i], steps.length);
    while (progress < limit && state.visits[steps[progress]]?.choice) progress++;
    state.progress.push(progress);
  }
  for (const group of SOCIETIES.keys()) {
    if (Array.isArray(raw?.members) && raw.members.includes(group) && favorOf(state, group) >= 3) state.members.push(group);
  }
  if (validPlate(raw?.cargo) && state.visits[raw.cargo]) state.cargo = raw.cargo;
  return state;
}

function touch(p, checkpoint = true) {
  p.districtClock.revision++;
  p.youDirty = p.saveDirty = true;
  if (checkpoint) p.checkpoint = true;
}

export function join(S, p, saved) {
  p.districts = restore(saved?.districts);
  const elapsed = bounded(saved?.districts?.elapsed, WATCH_MS - 1);
  p.districtClock = { start: S.t - elapsed, elapsed, revision: 0, pollAt: S.t };
  approach(S, p);
}

export const sig = (p) => p.districtClock.revision;
// Detach even for in-thread offline play, which has no JSON serialization boundary.
export const save = (p) => ({ ...structuredClone(p.districts), elapsed: p.districtClock.elapsed });
export const view = (p, S) => ({ ...structuredClone(p.districts), watchStart: Math.round(S.wall0 + p.districtClock.start) });

function approach(S, p) {
  const state = p.districts;
  for (const d of DISTRICTS) {
    const v = state.visits[d.n];
    if (!v && within(p, d, DISTRICT_RANGE)) {
      state.visits[d.n] = { seen: true, choice: null, returned: false, departed: false, deliveries: 0, watch: state.watch, flow: 0 };
      S.sysTo(p, 'Discovered ' + d.name + ' · ' + d.title);
      touch(p);
    } else if (v?.choice && !v.departed && !v.returned && !within(p, d, DEPARTURE_RANGE)) {
      v.departed = true;
      touch(p);
    }
  }
}

export function tick(S) {
  for (const p of S.players.values()) {
    const c = p.districtClock;
    if (!c) continue;
    const watches = Math.floor((S.t - c.start) / WATCH_MS);
    if (watches > 0) {
      c.start += watches * WATCH_MS;
      p.districts.watch += watches;
      for (const v of Object.values(p.districts.visits)) { v.watch = p.districts.watch; v.flow = 0; }
      touch(p, false);
    }
    c.elapsed = Math.round(S.t - c.start);
    if (!p.alive || S.t < c.pollAt) continue;
    c.pollAt = S.t + 200;
    approach(S, p);
  }
}

// Allies honour the traveller's seals in other settlements. Keep the multiplier separate
// from Covenant pricing so existing service restrictions and story access stay intact.
export function price(S, p, npc) {
  if (!p.districts?.members.length) return 1;
  const region = Number(npc.oath?.split('-')[1]);
  return DISTRICTS.some((d) => d.ids.includes(region) && p.districts.members.includes(societyOf(d.n))) ? 0.92 : 1;
}

function advanceTrail(S, p, n) {
  for (const [i, t] of trails(p.districts).entries()) {
    if (t.steps[t.progress] !== n) continue;
    const finished = ++p.districts.progress[i] === t.steps.length;
    if (finished) p.gold += 24;
    S.sysTo(p, t.name + ' · ' + trails(p.districts)[i].text + (finished ? ' +24g' : ''));
  }
}

function district(S, p, { op, n, quote }) {
  if (!p.alive || !validPlate(n)) return;
  const d = DISTRICTS[n - 1];
  if (op === 'work') {
    const room = atHall(p,n);
    const visit = p.districts.visits[n];
    if (room < 0 || !visit?.choice || p.trade || p.duel || p.combatUntil > S.t) return;
    const bit = 1 << room;
    if (visit.work & bit) return;
    visit.work = (visit.work || 0) | bit;
    const pay = visit.work === 15 ? 9 : 2;
    p.gold += pay;
    touch(p);
    return S.sysTo(p,d.name+' · '+trades[tradeAt(n,room)]+' · +'+pay+'g'+
      (visit.work === 15 ? ' · All four guilds have hung your colours.' : ''));
  }
  if (!within(p, d, DISTRICT_RANGE)) return S.sysTo(p, 'Move closer to ' + d.name + '.');
  // The local menu may pause the simulation just before the next proximity check.
  if (op === 'visit') return approach(S, p);
  if (p.trade || p.duel || p.combatUntil > S.t) return S.sysTo(p, 'Finish your fight or trade before speaking to the district.');
  const state = p.districts, v = state.visits[n], status = districtStatus(state, n);
  if (!v || !status.actions.some((action) => action.op === op)) return;
  switch (op) {
    case 'keep':
    case 'share': {
      v.choice = op;
      // One award per site, not a repeatable source of campaign objectives.
      const realm = op === 'keep' ? d.ids[0] : d.ids.at(-1);
      S.deed(p, { kind: 'story', oath: 'oath-' + String(realm).padStart(2, '0'),
        detail: { delta: 2, text: status.contact + ' remembers your choice at ' + d.name + '.' } });
      S.sysTo(p, d.name + ' · ' + STORIES[n].secret);
      advanceTrail(S, p, n);
      break;
    }
    case 'return':
      v.returned = true;
      v.departed = false;
      S.sysTo(p, d.name + ' · ' + STORIES[n].returnVisit);
      break;
    case 'join':
      state.members.push(societyOf(n));
      S.sysTo(p, status.society + ' recognise your seal. Their allies offer 8% off sanctuary purchases.');
      break;
    case 'buy':
      if (quote !== status.price) return S.sysTo(p, 'A caravan has changed the price. Check the new offer.');
      if (p.gold < status.price) return S.sysTo(p, 'You need ' + status.price + ' gold for this cargo.');
      p.gold -= status.price;
      state.cargo = n;
      v.flow--;
      S.sysTo(p, 'Carry ' + status.goods + ' to ' + DISTRICTS[status.next - 1].name + '.');
      break;
    case 'deliver':
      p.gold += status.payout;
      state.cargo = null;
      v.deliveries = Math.min(5, v.deliveries + 1);
      v.flow = Math.min(5, v.flow + 1);
      S.sysTo(p, status.contact + ' accepted the delivery. +' + status.payout + 'g');
      break;
    case 'trace':
      advanceTrail(S, p, n);
      break;
    default: return;
  }
  touch(p);
}

export const messages = { district };

// The chroniclers are an independent entry point to the atlas. They report changes on
// either side of a border, so returning to the other sanctuary carries the same history.
export function options(S, p, npc) {
  return p.districts && npc.role === 'chronicler' ? [{ id: 'road-news', label: 'Any news from the roads?' }] : [];
}

export function choose(S, p, npc, option) {
  if (!p.alive || !p.districts || option !== 'road-news' || npc.role !== 'chronicler') return null;
  const state = p.districts;
  if (state.cargo) {
    const source = districtStatus(state, state.cargo), dest = DISTRICTS[source.next - 1];
    const buyer = districtStatus(state, source.next);
    return 'I recognise those ' + source.goods + '. Find ' + buyer.contact + ' at ' + dest.name +
      '. The offer this watch is ' + buyer.payout + ' gold. You can mark the way in All Roads.';
  }
  const region = Number(npc.oath.split('-')[1]);
  const roads = DISTRICTS.filter((d) => d.ids.includes(region));
  if (!roads.length) return null;
  const known = roads.filter((d) => state.visits[d.n]?.choice);
  const d = known.length ? known[state.watch % known.length] : roads[state.watch % roads.length];
  const s = districtStatus(state, d.n);
  if (!s.choice) return 'Look for ' + s.contact + ' at ' + d.name + '. The All Roads journal has the route. Ask for “' + d.title + '”.';
  if (!s.returned) return s.contact + ' has sent word from ' + d.name + '. They remember your decision. Call on them next time you pass.';
  return 'News from ' + s.contact + ' at ' + d.name + '. ' + s.outcome +
    (s.member ? ' The traders here will honour your seal.' : '');
}
