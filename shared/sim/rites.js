// Two ways into an Oath (../rites.js): by work, or by trial. A Trainer tells a hero of both and what either asks; the proving
// ground stands beside the road just beyond that realm's ward. Either way ends in the same welcome, given once per Oath:
// foreign hands reach the first footing (Acquainted), a hero's own Oath gains practice and loyalty. Afterwards the work can be
// done again as stewardship, for a little practice that shrinks with repetition. Nothing is bound, taken or closed by it.
//
//   entity  k 'o', pub {obj:'rite', sub:'store'|'part'|'anchor', oath, n, way}; what a part shows is the hero's own (you.rites)
//   event   {type:'rite', id:player, op:'step'|'wrong'|'done'|'begin'|'won'|'lost', oath, way, at, x, z}
//   state   p.rites = {done:{oath:'work'|'trial'}, again:{oath:n}}, and p.rite, the one in hand (never saved: it costs nothing to begin again)
import { homeGround } from '../home-ground.js';
import { OATHS, OATH_BY_ID, ROUTES } from '../oaths.js';
import { RITES, TRIAL, WELCOME, levels, shareOf, shuffled } from '../rites.js';
import { CREATURES } from '../creatures.js';
import { allow, makeObject, removeObject } from './wilds.js';
import { groundRefusal } from './camp.js';
import { createMob, engage } from './mobs.js';
import { creditOf, isStunned } from './combat.js';
import { welcome } from './covenant.js';
import { SAFE_RADIUS } from './world.js';
import { makeRng, q2 } from './util.js';

export const id = 'rites';
const REACH = 4.4, AWAY = 75, PARTS = { share: 3, order: 4, carry: 3 };
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const realm = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const near2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const company = (p) => p.party ?? p.id;

export function init(S) {
  S.rites = { yards: new Map(), trials: new Map() };
  for (const o of OATHS) {
    const rng = makeRng(S.seed * 149 + o.index * 3011), [cx, cz] = o.center, def = RITES[o.id];
    const roads = ROUTES.filter((r) => r.includes(o.id)).map((r) => OATH_BY_ID[r[0] === o.id ? r[1] : r[0]].center);
    for (let t = 0; t < 900; t++) {
      const [tx, tz] = roads[t % roads.length], L = Math.hypot(tx - cx, tz - cz), ux = (tx - cx) / L, uz = (tz - cz) / L;
      const d = SAFE_RADIUS + 22 + rng() * (30 + t / 6), side = (rng() < .5 ? -1 : 1) * (20 + rng() * (10 + t / 12));
      const x = cx + ux * d - uz * side, z = cz + uz * d + ux * side, turn = Math.atan2(uz * side, -ux * side); // it faces the road
      if (groundRefusal(S, x, z)) continue;
      if (rise(S, x, z) > (t < 600 ? 1.4 : 2.2)) continue; // open, level ground: no one should be asked to work against a cliff
      const spots = spread(PARTS[def.way]).map(([a, r]) => [x + Math.sin(turn + a) * r, z + Math.cos(turn + a) * r]);
      if (spots.some(([px, pz]) => groundRefusal(S, px, pz)) || homeGround(x, z, 14) || S.places?.some((t) => near2(t, { x, z }) < 36 * 36) || S.dungeonDoors?.some((t) => near2(t, { x, z }) < 24 * 24) || S.meetings?.all.some((e) => near2(e, { x, z }) < 14 * 14)) continue;
      const put = (sub, n, px, pz, name) => makeObject(S, { id: `rite-${o.id.slice(5)}-${n}`, name, oath: o.id, x: px, z: pz, ry: turn, radius: .8, pub: { obj: 'rite', sub, oath: o.id, n, way: def.way, stage: 'still' } });
      const yard = { oath: o.id, x, z, turn, store: put('store', 0, x, z, def.store ?? 'work bell'), parts: [] };
      spots.forEach(([px, pz], n) => yard.parts.push(put('part', n + 1, px, pz, def.way === 'carry' ? def.parts[n][1] : def.way === 'share' ? def.parts[n] : 'work post')));
      S.rites.yards.set(o.id, yard); break;
    }
  }
}
/** The most the ground climbs or falls within a yard's reach of its middle. */
function rise(S, x, z) { const c = S.groundY(x, z); let m = 0; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 6, r = k % 2 ? 6 : 11; m = Math.max(m, Math.abs(S.groundY(x + Math.sin(a) * r, z + Math.cos(a) * r) - c)); } return m; }
const spread = (n) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * (n > 3 ? .85 : 1.05), 7.5]);

export function join(S, p, saved) {
  const raw = saved?.rites, done = {}, again = {};
  for (const o of OATHS) {
    if (own(raw?.done ?? {}, o.id) && ['work', 'trial'].includes(raw.done[o.id])) done[o.id] = raw.done[o.id];
    if (own(raw?.again ?? {}, o.id) && Number.isFinite(raw.again[o.id])) again[o.id] = Math.max(0, Math.min(60, raw.again[o.id]));
  }
  p.rites = { done, again, at: S.t, v: 0 }; p.rite = null;
}
export function leave(S, p) { stop(S, p); }
export const save = (p) => ({ v: 1, done: { ...p.rites.done }, again: Object.fromEntries(Object.entries(p.rites.again).filter(([, n]) => n > .1).map(([k, n]) => [k, Math.round(n * 100) / 100])) });
export const sig = (p) => p.rites?.v ?? '';
export function view(p, S) {
  const r = p.rite, out = { done: { ...p.rites.done } };
  if (!r) return out;
  const y = S.rites.yards.get(r.oath), def = RITES[r.oath];
  out.now = { oath: r.oath, way: r.way, title: r.way === 'trial' ? `The Trial of ${OATH_BY_ID[r.oath].elementLabel}` : def.title, at: { x: q2(y.x), z: q2(y.z) }, line: line(r, def), labels: labels(r, def), parts: marks(r, def) };
  return out;
}
const touch = (p) => { p.rites.v++; p.youDirty = true; };
const ev = (S, p, op, r, at = null, where = p) => S.ev({ type: 'rite', id: p.id, op, oath: r.oath, way: r.way, at, x: q2(where.x), z: q2(where.z) }, where.x, where.z);

// ---------- what the hero reads
function line(r, def) {
  if (r.way === 'trial') return r.stage === 'call' ? 'Go to the proving ground and ring for the keeper.' : r.anchor ? `Break the ${TRIAL[r.oath]}. Go to it and strike. Until then nothing hurts the keeper.` : 'Face the keeper. Watch for what it sets up.';
  if (def.way === 'share') return `${r.left} ${r.left === 1 ? 'measure' : 'measures'} left. Fill each place to its mark, and no higher.`;
  if (def.way === 'order') return r.step ? `${cap(def.parts[r.step - 1])}: done. What comes next?` : 'Four things to do. Which comes first?';
  return r.load == null ? `Take the next load from the ${def.store}.` : `You carry the ${def.parts[r.load][0]}. ${def.parts[r.load][2]}`;
}
/** What the interact key would do at each object of the yard: [store, part, part, ...]; null where there is nothing to do. */
function labels(r, def) {
  if (r.way === 'trial') return [r.stage === 'call' ? 'Call the keeper' : null];
  if (def.way === 'share') { const l = levels(r.x); return ['Drain it and begin again', ...def.parts.map((n, i) => `Open to the ${n} (${l[i]} of ${r.marks[i]})`)]; }
  if (def.way === 'order') return ['Begin again', ...r.show.map((k) => (k < r.step ? null : cap(def.parts[k])))];
  return [r.load == null ? `Lift the ${def.parts[r.todo[0]][0]}` : `Put the ${def.parts[r.load][0]} back`, ...def.parts.map((q, i) => (r.todo.includes(i) ? (r.load == null ? null : `Set it at the ${q[1]}`) : null))];
}

/** What each part of the yard shows of the hero's own work: [filled, wanted], or 1 once it is done. */
function marks(r, def) {
  if (r.way === 'trial') return [];
  if (def.way === 'share') return levels(r.x).map((n, i) => [n, r.marks[i]]);
  return def.way === 'order' ? r.show.map((k) => +(k < r.step)) : def.parts.map((_, i) => +!r.todo.includes(i));
}

// ---------- asking for it
const open = (S, p, oath) => S.rites?.yards.has(oath) && p.rites;
export function options(S, p, n) {
  if (n.role !== 'trainer' || !open(S, p, n.oath)) return [];
  if (p.rite?.oath === n.oath) return [{ id: 'rite-stop', label: 'I will leave it for now' }];
  const el = OATH_BY_ID[n.oath].elementLabel;
  return [p.rites.done[n.oath] ? { id: 'rite-again', label: `Is there ${el} work to be done?` } : { id: 'rite-ways', label: n.oath === p.oath ? `How do I prove my ${el}?` : `How is a stranger received into ${el}?` }];
}
const tell = (S, p, n, text, options) => { S.evTo(p, { type: 'npc', id: p.id, npc: n.id, name: n.name, role: n.role, text, options }); return true; };
export function choose(S, p, n, opt) {
  if (!opt.startsWith('rite-') || n.role !== 'trainer' || !p.alive || !open(S, p, n.oath)) return null;
  const def = RITES[n.oath], mine = n.oath === p.oath, el = OATH_BY_ID[n.oath].elementLabel, no = { id: 'bye', label: 'Not today' };
  const gives = mine ? `Practice in ${el}, and the clan's trust.` : `Your first footing in ${el}, which opens our deeper lessons to you. Your own Oath stays yours.`;
  if (opt === 'rite-stop') { stop(S, p); touch(p); return '"Then it waits. It has waited for better people than either of us."'; }
  if (opt === 'rite-ways' && !p.rites.done[n.oath]) return tell(S, p, n, `"Two ways, and nobody here ranks them. By work: ${low(def.ask)} ${def.limit} By trial: face our keeper, find what it leans on, and break that first. Either gives the same. ${gives} It costs you nothing but the time, it binds you to nothing, and you may stop whenever you like."`,
    [{ id: 'rite-work', label: `By work: ${def.title}` }, { id: 'rite-trial', label: 'By trial: face the keeper' }, no]);
  if (opt === 'rite-again' && p.rites.done[n.oath]) return tell(S, p, n, `"There is always work. ${def.ask} ${def.limit} You have done it before, so it will teach you less than it did. It will help us just the same."`, [{ id: 'rite-work', label: def.title }, no]);
  if (opt === 'rite-work' || (opt === 'rite-trial' && !p.rites.done[n.oath])) {
    stop(S, p); begin(S, p, n.oath, opt.slice(5)); touch(p);
    const y = S.rites.yards.get(n.oath), c = OATH_BY_ID[n.oath].center;
    return `"The proving ground is ${Math.round(Math.hypot(y.x - c[0], y.z - c[1]) / 10) * 10} paces out, to the ${compass(y.x - c[0], y.z - c[1])}, beside the road. ${opt === 'rite-trial' ? 'Ring the bell when you are ready, and not before.' : 'Take all the time you need.'}"`;
  }
  return null;
}
const low = (s) => s[0].toLowerCase() + s.slice(1);
const compass = (x, z) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(Math.atan2(x, z) / (Math.PI / 4) + 8) % 8];

function begin(S, p, oath, way) {
  const r = p.rite = { oath, way, tries: 0 };
  if (way === 'trial') r.stage = 'call'; else deal(S, p, r);
  ev(S, p, 'begin', r);
}
/** Lay the work out afresh. The same hero meets a new arrangement each time, and the same one on the server and at home. */
function deal(S, p, r) {
  const def = RITES[r.oath]; r.art = false; let seed = S.seed * 7919 + r.oath.slice(5) * 104729 + (p.rites.again[r.oath] ? Math.ceil(p.rites.again[r.oath]) * 31 : 0);
  for (const c of p.name) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  seed = (seed ^ (seed >>> 13)) >>> 0;
  if (def.way === 'share') { const s = shareOf(seed); Object.assign(r, { x: [0, 0, 0], left: s.store, store: s.store, marks: s.marks }); } else if (def.way === 'order') Object.assign(r, { step: 0, show: shuffled(seed, 4) });
  else Object.assign(r, { load: null, todo: shuffled(seed, 3) });
}
function again(S, p, r, text) { deal(S, p, r); r.tries++; S.sysTo(p, text); ev(S, p, 'wrong', r); touch(p); }

// ---------- at the yard
export function interact(S, p, eid) {
  const e = S.ents.get(eid);
  if (e?.pub?.obj !== 'rite') return false;
  if (!allow(S, p)) return true;
  if (near2(e, p) > (REACH + e.radius) ** 2) { S.sysTo(p, 'Too far away.'); return true; }
  if (e.anchorOf) { // a hand on it counts as a blow: aim goes to the keeper by itself, and this must not
    const t = [...S.rites.trials.values()].find((k) => k.r.anchor === e && k.key === company(p));
    if (t && p.alive && !p.casting && !isStunned(p) && S.t >= (p.struckAt ?? 0)) { p.struckAt = S.t + 600; ev(S, p, 'step', t.r, null, e); wear(S, t, e, 1); }
    return true;
  }
  const r = p.rite, def = RITES[e.oath], n = e.pub.n;
  if (!r || r.oath !== e.oath) { S.sysTo(p, `${cap(realm(e.oath))} receives people here, by work or by trial. Ask the Trainer.`); return true; }
  if (p.combatUntil > S.t && !(r.way === 'trial')) { S.sysTo(p, 'Not while something is trying to kill you.'); return true; }
  if (r.way === 'trial') { if (n === 0 && r.stage === 'call') call(S, p, r); return true; }
  const step = (at) => { ev(S, p, 'step', r, at, e); touch(p); };
  if (def.way === 'share') {
    if (n === 0) { again(S, p, r, 'You let it all back into the store. Nothing is lost.'); return true; }
    if (r.left <= 0) return true;
    r.x[n - 1]++; r.left--;
    if (r.oath === 'oath-12') { p.hp = Math.max(1, p.hp - Math.round(p.mhp * .03)); p.youDirty = true; } // the one store that is the hero's own
    const l = levels(r.x);
    if (l.every((v, i) => v === r.marks[i])) return finish(S, p, r, def);
    const over = l.findIndex((v, i) => v > r.marks[i]);
    if (over >= 0) again(S, p, r, `Too much for the ${def.parts[over]}. The rest runs back, and you may begin again.`);
    else if (!r.left) again(S, p, r, 'The store is empty and a place is still short. It fills again. So may you.');
    else step(n);
  } else if (def.way === 'order') {
    if (n === 0) { again(S, p, r, 'You put everything back as you found it.'); return true; }
    const k = r.show[n - 1];
    if (k < r.step) return true;
    if (k !== r.step) { again(S, p, r, `${cap(def.parts[k])}, already? It will not hold. You put things back and think again.`); return true; }
    if (++r.step === 4) return finish(S, p, r, def);
    step(n);
  } else if (n === 0) {
    if (p.mount) { S.sysTo(p, 'You need both hands, and your feet on the ground.'); return true; }
    if (r.load == null) r.load = r.todo[0]; else r.load = null;
    step(0);
  } else {
    if (r.load == null || !r.todo.includes(n - 1)) return true;
    if (r.load !== n - 1) { S.sysTo(p, `The ${def.parts[r.load][0]} will not sit at the ${def.parts[n - 1][1]}. ${def.parts[r.load][2]}`); ev(S, p, 'wrong', r, n, e); return true; }
    r.todo = r.todo.filter((k) => k !== r.load); r.load = null;
    if (!r.todo.length) return finish(S, p, r, def);
    step(n);
  }
  return true;
}
/** The valves still short of their hidden turn. The marks give the turns away, first place to last. */
const openings = (r) => { let was = 0; return r.marks.map((m, i) => (was = (m - was) / 2, r.x[i] < was ? i : -1)).filter((i) => i >= 0); };
/** A technique of the yard's own element, released there, does one right step of the work; once for each time it is laid out. */
export function byArt(S, p) {
  const r = p.rite; if (!r || r.way !== 'work' || r.art || p.combatUntil > S.t) return null;
  const y = S.rites.yards.get(r.oath), def = RITES[r.oath]; if (near2(p, y) > 14 * 14) return null;
  let n, text;
  if (def.way === 'share') {
    // The opening a sure hand would choose next: the first that leads to the marks.
    n = openings(r)[0]; if (n == null) return null;
    r.art = true; r.x[n]++; r.left--; text = `Your technique opens the way to the ${def.parts[n]}. One measure, and the right one.`;
    if (levels(r.x).every((v, i) => v === r.marks[i])) { S.sysTo(p, text); finish(S, p, r, def); return true; }
  } else if (def.way === 'order') {
    n = r.show.indexOf(r.step); r.art = true; text = `Your technique does the next thing: ${def.parts[r.step]}.`;
    if (++r.step === 4) { S.sysTo(p, text); finish(S, p, r, def); return true; }
  } else {
    n = r.load ?? r.todo[0]; r.art = true; r.load = null; r.todo = r.todo.filter((k) => k !== n); text = `Your technique bears the ${def.parts[n][0]} to the ${def.parts[n][1]}.`;
    if (!r.todo.length) { S.sysTo(p, text); finish(S, p, r, def); return true; }
  }
  S.sysTo(p, text); ev(S, p, 'step', r, n + 1, y.parts[n]); touch(p); return true;
}
function finish(S, p, r, def) {
  const y = S.rites.yards.get(r.oath), first = !p.rites.done[r.oath];
  ev(S, p, 'done', r, null, y); S.sysTo(p, def.done);
  p.rite = null;
  if (first) received(S, p, r.oath, 'work');
  else {
    const g = p.rites; // repetition fades by the clock of the world, and is remembered between visits
    const share = 1 / (1 + .5 * (g.again[r.oath] ?? 0)); g.again[r.oath] = Math.min(60, (g.again[r.oath] ?? 0) + 1);
    welcome(S, p, r.oath, { xp: WELCOME.steward * share, atLeast: 0 });
  }
  S.deed(p, { kind: 'restore', oath: r.oath, x: y.x, z: y.z, weight: first ? 1 : .6, detail: { text: `You did the work of ${realm(r.oath)}: ${def.title}` } });
  touch(p); p.saveDirty = true;
  return true;
}
/** The one welcome, however it was come by. */
function received(S, p, oath, way) {
  p.rites.done[oath] = way; p.saveDirty = true;
  const el = OATH_BY_ID[oath].elementLabel, mine = oath === p.oath;
  welcome(S, p, oath, { xp: mine ? WELCOME.xp : 0, atLeast: mine ? 0 : WELCOME.xp, loyalty: mine ? WELCOME.loyalty : 0, standing: mine ? 0 : WELCOME.standing, text: `You were received into ${el} by ${way}` });
  S.evTo(p, { type: 'rite', id: p.id, op: 'received', oath, way, mine, name: el });
}

// ---------- the trial
function call(S, p, r) {
  const y = S.rites.yards.get(r.oath), key = company(p);
  if ([...S.rites.trials.values()].some((t) => t.oath === r.oath && t.key !== key)) { S.sysTo(p, 'The keeper is with somebody. Wait your turn, or try the work.'); return; }
  if (S.rites.trials.has(key)) { S.sysTo(p, 'One of your company already faces a keeper.'); return; }
  const def = CREATURES.find((c) => c.oath === r.oath && c.role === 'veteran') ?? CREATURES.find((c) => c.oath === r.oath && c.role === 'common');
  const x = y.x - Math.sin(y.turn) * 6, z = y.z - Math.cos(y.turn) * 6, ok = !groundRefusal(S, x, z);
  const m = createMob(S, def.id, ok ? x : y.x, ok ? z : y.z, Math.max(1, p.lvl), { name: `Keeper of ${OATH_BY_ID[r.oath].elementLabel}`, hpMul: 1.1, fields: { temp: true, respawnMs: 0, leash: 60, keeper: true, scope: { company: key } } });
  const held = m.mitigate;
  m.mitigate = (S2, src, mob, opts) => (held?.(S2, src, mob, opts) ?? 1) * (r.anchor ? .1 : 1);
  r.stage = 'fight'; r.mob = m; r.next = 0; r.anchor = null;
  S.rites.trials.set(key, { key, oath: r.oath, p: p.id, r, lone: S.t });
  engage(S, m, p); S.sysTo(p, `The keeper comes. When it sets up its ${TRIAL[r.oath]}, break that first.`);
  ev(S, p, 'call', r, null, y); touch(p);
}
function raise(S, p, r) {
  const y = S.rites.yards.get(r.oath), m = r.mob, a = Math.atan2(y.x - m.x, y.z - m.z) + (r.next % 2 ? 1 : -1);
  let x = m.x + Math.sin(a) * 5, z = m.z + Math.cos(a) * 5; if (groundRefusal(S, x, z)) { x = m.x; z = m.z; }
  r.anchor = makeObject(S, { id: S.nextId('ra'), name: TRIAL[r.oath], oath: r.oath, x, z, radius: .9, pub: { obj: 'rite', sub: 'anchor', oath: r.oath, n: 9, way: 'trial', stage: 'still' } });
  Object.assign(r.anchor, { anchorOf: p.id, wear: 0 });
  S.sysTo(p, `The keeper leans on its ${TRIAL[r.oath]}. Break it.`); ev(S, p, 'raise', r, null, r.anchor); touch(p);
}
/** Every resolved blow passes here (property.js `smash`): is it on an anchor? Any blow counts, basic strikes too. */
export function struck(S, src, x, z, reach, force, covers) {
  if (!S.rites?.trials.size || !src) return;
  const by = creditOf(S, src); if (by?.k !== 'p') return;
  for (const t of S.rites.trials.values()) {
    const e = t.r.anchor; if (!e || t.key !== company(by)) continue;
    const half = e.radius, r = reach + half;
    if ((e.x - x) ** 2 + (e.z - z) ** 2 > r * r || !covers(e, half)) continue;
    wear(S, t, e, Math.min(2, force));
  }
}
function wear(S, t, e, n) {
  e.wear += n;
  const p = S.players.get(t.p);
  if (e.wear >= 3 && p) { drop(S, t.r); S.sysTo(p, `The ${TRIAL[t.oath]} breaks. Now.`); ev(S, p, 'break', t.r, null, e); touch(p); } else if (e.pub.stage === 'still') { e.pub.stage = 'cracked'; S.republish(e); }
}
const drop = (S, r) => { if (r.anchor) { removeObject(S, r.anchor); r.anchor = null; } };
function stop(S, p) {
  const r = p.rite; p.rite = null;
  if (r?.way !== 'trial') return;
  drop(S, r); if (r.mob?.alive && S.ents.has(r.mob.id)) S.despawnMob(r.mob);
  for (const [k, t] of S.rites.trials) if (t.p === p.id) S.rites.trials.delete(k);
}
export function tick(S) {
  for (const [key, t] of S.rites.trials) {
    const p = S.players.get(t.p), r = t.r, m = r.mob;
    if (!p || p.rite !== r) { drop(S, r); if (m?.alive && S.ents.has(m.id)) S.despawnMob(m); S.rites.trials.delete(key); continue; }
    if (!m.alive) { // felled, by whoever's hand in the company: the trial was asked for by one, and is given to that one
      drop(S, r); S.rites.trials.delete(key); p.rite = null;
      ev(S, p, 'won', r, null, m); received(S, p, r.oath, 'trial'); touch(p); continue;
    }
    if (!p.alive || near2(p, S.rites.yards.get(r.oath)) > AWAY * AWAY || (m.state === 'return')) {
      drop(S, r); S.despawnMob(m); S.rites.trials.delete(key); r.stage = 'call'; r.mob = null;
      S.sysTo(p, 'The keeper steps back. Nothing is held against you: ring again when you like, or take the work.'); ev(S, p, 'lost', r); touch(p); continue;
    }
    if (!r.anchor && r.next < 2 && m.hp <= m.mhp * (r.next ? .35 : .7)) { raise(S, p, r); r.next++; }
  }
  if (S.tickN % 10) return;
  for (const p of S.players.values()) {
    const r = p.rite; if (!r || p.bot) continue;
    // A load is put down when trouble comes, or when its bearer rides off or walks away with it. It finds its own way back.
    if (r.load != null && (p.mount || p.combatUntil > S.t || !p.alive || near2(p, S.rites.yards.get(r.oath)) > 30 * 30)) { const d = RITES[r.oath].parts[r.load][0]; r.load = null; S.sysTo(p, `You set the ${d} down. It will be at the store.`); touch(p); }
  }
  if (S.tickN % 200 === 0) for (const p of S.players.values()) if (p.rites) { const g = p.rites; for (const k in g.again) g.again[k] *= .5 ** ((S.t - g.at) / 1000 / WELCOME.stewardHalf); g.at = S.t; }
}
/** Offline only: `/rite` goes to the proving ground of this realm; `/rite work|trial` begins one there. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'rite') return false;
  const oath = S.regionOf(p.x, p.z), y = S.rites.yards.get(oath); if (!y) return true;
  S.place(p, y.x + Math.sin(y.turn) * 3, y.z + Math.cos(y.turn) * 3, 'rite');
  if (rest === 'work' || rest === 'trial') { stop(S, p); begin(S, p, oath, rest); touch(p); }
  return true;
}
