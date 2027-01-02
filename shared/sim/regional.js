// Regional events on the ground: the `surge` kind of shared/sim/events.js. Where each of the fifteen stands, its phases,
// its jobs, the crew, the raiders, who gets thanked and what is left standing afterwards. Words and counts: shared/regional.js.
//
// A job is an entity of kind 'o' with obj 'work'. It is done once, by whoever gets there first, and the number of jobs never
// grows with the crowd. Nobody is flagged, charged or hurt by taking part, and raiders only come where a hero already stands.
// What is over but not yet mended lives in S.regional.after, beside the events under way in S.world.active.
import { homeGround } from '../home-ground.js';
import { OATHS, OATH_BY_ID, ROUTES } from '../oaths.js';
import { CREATURES } from '../creatures.js';
import { DISTRICTS } from '../districts.js';
import { ESTATES } from '../estates.js';
import { MATERIALS } from '../crafting.js';
import { CANON_EVENTS } from './data.js';
import { REGIONAL, REGIONAL_BY_OATH, REGIONAL_EVENTS, PHASE_MS, UNITS, goalLines } from '../regional.js';
import { skyOver } from '../weather.js';
import { aftermath, packLand, unpackLand } from './beasts.js';
import { makeRng, clamp } from './util.js';
import { SAFE_RADIUS, WAR_ZONES, WAR_ZONE_RADIUS } from './world.js';
import { allow, give, lacking, makeObject, openGround, removeObject, spend } from './wilds.js';
import { createMob } from './mobs.js';

export const id = 'regional';
const MEND_COST = { timber: 3, stone: 3 };
const MEND_ROUNDS = 3; // what a scar takes, whoever brings it
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= r * r;
const the = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const wall = (S, t) => Math.round((S.wall0 ?? 0) + t);

// ---------------------------------------------------------------------------------------------- where
/** How uneven the ground is over the whole yard, or null when part of it is water, fire or a ledge. */
function lie(x, z, loose) {
  const h = openGround(x, z, 2.4 + loose); if (h == null) return null;
  let worst = 0;
  for (const r of loose ? [5, 9] : [6, 12]) for (let i = 0; i < 8; i++) {
    const y = openGround(x + Math.cos(i * Math.PI / 4) * r, z + Math.sin(i * Math.PI / 4) * r, 3 + loose * 1.5);
    if (y == null) return null;
    worst = Math.max(worst, Math.abs(y - h));
  }
  return worst;
}
/** One yard per realm beside one of its roads, past the ward and clear of everything else that stands there. Same seed, same yards. */
function yard(S, o, loose = 0) {
  const keep = [[S.camps, 46 - loose * 8], [S.lairs, 95], [S.storyEncounters ?? [], 62 - loose * 10], [DISTRICTS, 130 - loose * 25], [ESTATES, 110], [WAR_ZONES, WAR_ZONE_RADIUS + 45], [S.places ?? [], 44 - loose * 3], [S.dungeonDoors ?? [], 34], [S.standing ??= [...S.ents.values()].filter((e) => ['rite', 'matter', 'care'].includes(e.pub?.obj)), 24 - loose * 3]];
  let best = null;
  for (const r of ROUTES) {
    if (!r.includes(o.id)) continue;
    const to = OATH_BY_ID[r[0] === o.id ? r[1] : r[0]], dx = to.center[0] - o.center[0], dz = to.center[1] - o.center[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    for (let d = SAFE_RADIUS + 55; d < Math.min(L / 2 - 20, 430); d += 11) for (const side of loose ? [22, -22, 27, -27, 34, -34] : [25, -25, 31, -31]) {
      const x = o.center[0] + ux * d - uz * side, z = o.center[1] + uz * d + ux * side;
      if (best && (d - SAFE_RADIUS) / 90 > best.score || homeGround(x, z, 17 - loose * 2) || keep.some(([list, gap]) => list.some((c) => near(c, { x, z }, gap)))) continue;
      const rough = lie(x, z, loose); if (rough == null) continue;
      const score = rough + (d - SAFE_RADIUS) / 90;
      // ry turns the yard's +z to the road.
      if (!best || score < best.score) best = { score, oath: o.id, route: r, to: to.id, x, z, road: { x: o.center[0] + ux * d, z: o.center[1] + uz * d }, along: { x: ux, z: uz }, ry: Math.atan2(uz * side, -ux * side) };
    }
  }
  return best ?? (loose < 2 ? yard(S, o, loose + 1) : null);
}
/** A spot near (x, z) where a person can stand and work, clear of the other jobs. */
function footing(x, z, taken, rng) {
  for (let i = 0; i < 40; i++) {
    const a = rng() * 6.283, d = i * .55, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (taken.some((t) => near(t, { x: px, z: pz }, 3.2))) continue;
    if (openGround(px, pz, 2.6) != null) { const at = { x: px, z: pz }; taken.push(at); return at; }
  }
  const at = { x, z }; taken.push(at); return at;
}
const local = (s, x, z) => { const c = Math.cos(s.ry), n = Math.sin(s.ry); return [s.x + x * c + z * n, s.z - x * n + z * c]; };

export function init(S) {
  S.regional = { rng: makeRng((S.seed ^ 0x3e91) >>> 0), sites: new Map(), after: new Map(), marks: new Map(), hearts: new Map(), owed: new Map(), dirty: false, keepAt: 0 };
}
/** Surveyed the first time a realm needs it: a few hundred heights, never all fifteen at once. */
export function siteOf(S, oath) {
  const at = S.regional.sites; if (!at.has(oath)) at.set(oath, yard(S, OATH_BY_ID[oath]));
  return at.get(oath);
}
/** True while this realm is still being put right, or resting. */
export const settling = (S, oath) => S.regional.after.has(oath);

// ---------------------------------------------------------------------------------------------- what stands there
function heart(S, oath, stage) {
  const R = S.regional, s = siteOf(S, oath); let e = R.hearts.get(oath);
  if (!stage) { if (e) { removeObject(S, e); R.hearts.delete(oath); } return null; }
  if (!e) { const ev = REGIONAL_BY_OATH[oath]; e = makeObject(S, { id: `reg-${ev.n}`, name: ev.name.replace(/^The /, ''), oath, x: s.x, z: s.z, ry: s.ry, radius: 2.6, pub: { obj: 'work', sub: `heart-${ev.n}`, oath, stage } }); R.hearts.set(oath, e); }
  else if (e.pub.stage !== stage) { e.pub.stage = stage; S.republish(e); }
  return e;
}
/** The road is closed to carts here: two trestles across it and a board with the way round. People walk past it. */
function closure(S, s, on) {
  const ids = ['a', 'b', 'sign'].map((k) => `reg-${REGIONAL_BY_OATH[s.oath].n}-${k}`);
  if (!on) { for (const i of ids) { const e = S.ents.get(i); if (e) removeObject(S, e); } return; }
  const ry = Math.atan2(s.along.x, s.along.z), put = (i, sub, ahead, side, name) => { if (!S.ents.has(ids[i])) makeObject(S, { id: ids[i], name, oath: s.oath, x: s.road.x + s.along.x * ahead - s.along.z * side, z: s.road.z + s.along.z * ahead + s.along.x * side, ry, pub: { obj: 'work', sub, oath: s.oath, stage: 'open' } }); };
  put(0, 'trestle', 4, 1.7, 'trestle'); put(1, 'trestle', -4, -1.7, 'trestle'); put(2, 'detour', -7, 4.4, 'way round');
}

/** Where everything goes, in the yard's own metres: the road is toward +z. `was`: a yard laid out before the world restarted. */
function lay(S, ev, was = null) {
  const R = S.regional, s = siteOf(S, ev.region), def = REGIONAL_BY_OATH[ev.region], rng = R.rng, taken = [{ x: s.x, z: s.z }], [px, pz] = local(s, 8.5, 9);
  const old = was ? [was.post, ...was.jobs, ...was.read] : null; let nth = 0;
  const spot = (x, z) => { const o = old?.[nth++]; return o ? { x: o.x, z: o.z } : footing(x, z, taken, rng); };
  ev.post = old ? { ...was.post } : footing(px, pz, taken, rng);
  const put = (x, z, sub, stage, extra, name) => {
    const at = spot(x, z), e = makeObject(S, { name, oath: ev.region, x: at.x, z: at.z, ry: Math.atan2(s.x - at.x, s.z - at.z), radius: 1, pub: { obj: 'work', sub, oath: ev.region, stage, ev: ev.id, ...extra } });
    return e;
  };
  ev.postObj = put(ev.post.x, ev.post.z, 'post', 'open', {}, def.refuge); ev.post = { x: ev.postObj.x, z: ev.postObj.z };
  ev.jobs = []; ev.read = [];
  let turn = rng() * 1.2 - 2.9;
  def.goals.forEach((g, goal) => {
    const count = g.k === 'judge' ? g.opts.length : g.n, order = g.k === 'judge' ? was?.order[goal] ?? g.opts.map((_, i) => i).sort(() => rng() - .5) : null, far = g.k === 'carry' ? 27 : 9.5;
    for (let i = 0; i < count; i++) {
      // Jobs at the heart stand round its back; what has to be brought waits farther out along the road.
      const a = g.k === 'carry' ? (i % 2 ? .35 : Math.PI - .35) + (rng() - .5) * .7 + Math.PI : (turn += 2.6 / Math.max(3, count)), d = far + rng() * 4;
      const [x, z] = g.k === 'carry' ? local(s, Math.cos(a) * d, Math.sin(a) * d * .35 + 7) : local(s, Math.sin(a) * d, Math.cos(a) * d * .9);
      const opt = order ? g.opts[order[i]] : null, e = put(x, z, g.look, 'open', { goal, act: g.k, verb: g.verb, ...(g.k !== 'judge' && { noun: g.noun }) }, opt ? opt[0] : g.noun);
      ev.jobs.push({ e, goal, act: g.k, opt, state: 'open' });
    }
    if (order) (ev.order ??= {})[goal] = order;
    turn += .25;
  });
  for (let i = 0; i < REGIONAL.posts; i++) {
    let at = null;
    for (let tries = 0; tries < 24 && !at; tries++) { const a = (i / 3) * 6.283 + rng() * 1.6, d = 46 + rng() * 26, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (openGround(x, z, 2.4) != null && !S.inSafe(x, z)) at = { x, z }; }
    at ??= { x: s.x + (i - 1) * 14, z: s.z - 16 };
    ev.read.push({ e: put(at.x, at.z, 'survey', 'open', { act: 'read' }, def.posts[i]), done: false });
  }
  // The one who published the warning stands at the post, and goes back to the capital when it is over.
  const y = S.groundY(ev.post.x, ev.post.z), [nx, nz] = [ev.post.x + (s.x - ev.post.x) * .18, ev.post.z + (s.z - ev.post.z) * .18];
  const n = { id: `n-reg-${def.n}`, k: 'n', team: 0, name: deputy(def), oath: ev.region, cls: null, model: 'npc-quartermaster', role: 'steward', lvl: 30, x: nx, y: S.groundY(nx, nz) || y, z: nz, ry: Math.atan2(s.road.x - nx, s.road.z - nz), anim: 'idle', hp: 1000, mhp: 1000, alive: true, st: [], fxVer: 0, tgt: null, radius: 0.5 };
  S.ents.delete(n.id); S.addEnt(n); ev.lead = n;
}
function clear(S, ev) {
  for (const j of ev.jobs ?? []) removeObject(S, j.e);
  for (const r of ev.read ?? []) removeObject(S, r.e);
  if (ev.postObj) removeObject(S, ev.postObj);
  if (ev.lead) { S.grid.remove(ev.lead); S.ents.delete(ev.lead.id); }
  for (const i of ev.mobs) { const m = S.ents.get(i); if (m?.alive) S.despawnMob(m); }
  for (const p of S.players.values()) if (p.regional && (p.regional.load?.length || p.regional.work)) { p.regional.load = []; p.regional.work = null; p.youDirty = true; }
  ev.jobs = []; ev.read = []; ev.postObj = ev.lead = null;
}

// ---------------------------------------------------------------------------------------------- the clock
const done = (ev) => REGIONAL_BY_OATH[ev.region].goals.map((_, g) => ev.jobs.filter((j) => j.goal === g && j.state === 'done').length);
/** What a client needs of a running event beyond the fields every world event has. */
export const facts = (S, ev) => (ev.phase ? { phase: ev.phase, name: REGIONAL_BY_OATH[ev.region].name, done: ev.tally, todo: todo(ev) } : {});
/** The one a yard belongs to stays at their own post in town, where stories look for them: a deputy runs the work. */
const deputy = (def) => `${def.lead}'s deputy`;
/** What is wanted now, in a line or two: the sign, the call, or the jobs still open. */
function todo(ev) {
  const def = REGIONAL_BY_OATH[ev.region];
  return ev.phase === 'forecast' ? [def.sign] : ev.phase === 'ready' ? [`${deputy(def)} is asking for hands`] : goalLines(def, ev.tally).filter((_, i) => ev.tally[i] < def.goals[i].n);
}
const tell = (S, ev, state) => S.ev({ type: 'world', kind: 'surge', region: ev.region, state, id: ev.id, until: wall(S, ev.until), x: Math.round(ev.x), z: Math.round(ev.z), mob: null, text: ev.text, ...facts(S, ev) }, 0, 0, true);

/** True while the sky over a realm is the one its record blames. */
export const linked = (S, oath) => REGIONAL_BY_OATH[oath].when.includes(skyOver(S.seed, oath, S.serverTime()));
/** The crew's own pace: slower under the weather that made the trouble, and never stopped by it. */
const crewPace = (S, ev, ms) => ms * (linked(S, ev.region) ? REGIONAL.foul : 1);

/** Called by startEvent once the event has its id: everything a forecast shows. */
export function begin(S, ev) {
  const def = REGIONAL_BY_OATH[ev.region], s = siteOf(S, ev.region), R = S.regional;
  const old = R.after.get(ev.region); if (old) settle(S, ev.region);
  Object.assign(ev, { x: s.x, z: s.z, phase: 'forecast', until: S.t + PHASE_MS.forecast, mobs: [], jobs: [], read: [], helpers: new Map(), arts: new Set(), hands: 0, handAt: 0, helpAt: 0, waveAt: 0, waves: 0, tally: [0, 0, 0] });
  heart(S, ev.region, 'failing');
  S.system(`${the(ev.region).replace(/^t/, 'T')}: ${def.sign}${linked(S, ev.region) ? ` ${def.why}` : ''} ${def.lead} has posted a warning by the road to ${the(s.to)}. Two minutes.`);
}
function setPhase(S, ev, phase) {
  ev.phase = phase; ev.until = S.t + PHASE_MS[phase];
  const def = REGIONAL_BY_OATH[ev.region];
  if (phase === 'ready') { lay(S, ev); S.system(`${def.name}: ${deputy(def)} is at the roadside and wants hands. Any kind.`); }
  if (phase === 'response') { ev.helpAt = S.t + REGIONAL.help; ev.waveAt = S.t + 20000; S.system(`${def.name} is under way. There is work, there are posts to read in the country round it, and something is watching the crew.`); }
  keep(S); tell(S, ev, 'phase');
}
/** Something worth keeping over a restart has changed (pack). */
const keep = (S) => { S.regional.dirty = true; };
const recount = (S, ev) => { keep(S); ev.tally = done(ev); tell(S, ev, 'phase'); };
const complete = (ev) => REGIONAL_BY_OATH[ev.region].goals.every((g, i) => ev.tally[i] >= g.n);

/** One step of a running event. Returns true or false when it has been decided, else undefined. */
export function step(S, ev) {
  if (ev.phase === 'forecast') { if (S.t >= ev.until) setPhase(S, ev, 'ready'); return undefined; }
  if (ev.phase === 'ready') { if (S.t >= ev.until) setPhase(S, ev, 'response'); return undefined; }
  if (complete(ev)) return true;
  if (S.t >= ev.until) return false;
  const live = ev.mobs.filter((i) => S.ents.get(i)?.alive);
  // Freed hands work at their own pace; left quite alone, the crew still manages a job now and then while nothing stalks it.
  if (ev.hands > 0 && S.t >= ev.handAt) { ev.handAt = S.t + crewPace(S, ev, REGIONAL.crew); if (crewJob(S, ev)) ev.hands--; }
  if (S.t >= ev.helpAt) { ev.helpAt = S.t + crewPace(S, ev, REGIONAL.help); if (!live.length) crewJob(S, ev); }
  if (S.t >= ev.waveAt && live.length < REGIONAL.raiders) { ev.waveAt = S.t + REGIONAL.wave; raid(S, ev); }
  return undefined;
}
function crewJob(S, ev) {
  const j = ev.jobs.find((x) => x.state === 'open' && (x.act !== 'judge' || x.opt[2])); if (!j) return false;
  finish(S, ev, j, null); return true;
}
function raid(S, ev) {
  const here = []; S.pgrid.forEachNear(ev.x, ev.z, REGIONAL.near, (p) => { if (p.alive && !p.bot && near(p, ev, REGIONAL.near)) here.push(p); });
  if (!here.length) return;
  const s = siteOf(S, ev.region), low = Math.min(...here.map((p) => p.lvl)), lvl = Math.max(1, low - 1), rng = S.regional.rng, a0 = Math.atan2(s.x - s.road.x, s.z - s.road.z) + (rng() - .5) * 1.6;
  const pick = (role) => CREATURES.find((c) => c.oath === ev.region && c.role === role);
  for (let i = 0; i < REGIONAL.raiders; i++) {
    const a = a0 + (i - 1) * .13, d = 40 + rng() * 5, x = ev.x + Math.sin(a) * d, z = ev.z + Math.cos(a) * d;
    if (openGround(x, z, 3) == null) continue;
    const m = createMob(S, pick(i === 0 && low >= 6 ? 'veteran' : 'common').id, x, z, lvl, { hpMul: .8, plain: low < 8, fields: { temp: true, respawnMs: 0, surge: ev.id, leash: 46 } });
    ev.mobs.push(m.id);
  }
  if (!ev.waves++) for (const p of here) S.sysTo(p, 'Raiders have stopped at the edge of the yard. They are after the crew. Leave them, lead them off or put them down: each one fewer frees a pair of hands.');
}

// ---------------------------------------------------------------------------------------------- hands
const keyOf = (p) => p.token ?? p.id;
function credit(S, ev, p, units, kind) {
  let h = ev.helpers.get(keyOf(p)); if (!h) ev.helpers.set(keyOf(p), h = { units: 0, job: 0, post: 0, raider: 0 });
  h.units = Math.min(UNITS.most, h.units + units); h[kind]++; h.pid = p.id; p.youDirty = true; keep(S);
}
/** What was carried is set down beside the post, where it can be seen to have arrived. */
function setDown(S, ev, j) {
  if (j.act !== 'carry') return;
  const n = ev.jobs.filter((x) => x.act === 'carry' && x.state === 'done').length, a = n * 1.05 + 2; // round the back of it
  j.home ??= { x: j.e.x, z: j.e.z }; j.e.x = ev.post.x + Math.sin(a) * 3.4; j.e.z = ev.post.z + Math.cos(a) * 3.4; j.e.y = S.groundY(j.e.x, j.e.z); S.grid.move(j.e);
}
export function finish(S, ev, j, p) {
  j.state = 'done'; j.by = null; j.e.pub.stage = 'done';
  setDown(S, ev, j);
  if (j.act === 'judge') for (const k of ev.jobs) if (k.goal === j.goal && k.state === 'open' && !k.opt[2] && !ev.jobs.some((x) => x.goal === j.goal && x.opt[2] && x.state !== 'done')) { k.state = 'shut'; k.e.pub.stage = 'shut'; S.republish(k.e); }
  S.republish(j.e);
  if (p) credit(S, ev, p, UNITS.job, 'job');
  recount(S, ev);
}
const running = (S) => S.world.active.filter((ev) => ev.kind === 'surge' && ev.phase === 'response');
const gesture = (S, p, e) => S.ev({ type: 'gather', id: p.id, node: e.id, obj: 'work', sub: e.pub.sub, oath: e.oath }, e.x, e.z);

function put(S, p, ev) { // everything in hand, set down at the post
  const mine = p.regional.load; if (!mine.length) return;
  p.regional.load = [];
  for (const i of mine) { const j = ev.jobs.find((x) => x.e.id === i); if (j?.state === 'held') finish(S, ev, j, p); }
  const g = REGIONAL_BY_OATH[ev.region]; S.sysTo(p, `${mine.length > 1 ? 'Both' : 'Safe'} at ${g.refuge}.`);
}
function drop(S, p) {
  for (const ev of S.world.active) for (const j of ev.jobs ?? []) if (j.state === 'held' && j.by === p.id) { j.state = 'open'; j.by = null; j.e.pub.stage = 'open'; S.republish(j.e); }
  if (p.regional) { p.regional.load = []; p.regional.work = null; }
  p.youDirty = true;
}

/**
 * A technique of the realm's own element, let go beside a job for hands, does that job: one for each hero in each yard, so
 * hands still do the rest. Carrying and choosing stay with people. True when it was spent on the work.
 */
export function artAt(S, p, element, aim, target) {
  if (p.bot || target || p.mount || !p.alive || p.combatUntil > S.t || !p.regional) return false;
  const ev = running(S).find((x) => near(x, p, 60) && OATH_BY_ID[x.region].element === element); if (!ev || ev.arts.has(keyOf(p))) return false;
  const at = aim && near(aim, p, 12) ? aim : p, reach = REGIONAL.reach;
  const hands = ev.jobs.some((x) => x.act === 'fix') ? 'fix' : 'carry'; // one yard is all carrying: there it moves a load
  const j = ev.jobs.filter((x) => x.act === hands && x.state === 'open' && (near(x.e, at, reach) || near(x.e, p, reach))).sort((a, b) => Math.hypot(a.e.x - at.x, a.e.z - at.z) - Math.hypot(b.e.x - at.x, b.e.z - at.z))[0]; if (!j) return false;
  ev.arts.add(keyOf(p)); finish(S, ev, j, p);
  const def = REGIONAL_BY_OATH[ev.region], g = def.goals[j.goal]; S.sysTo(p, `Your technique does the work of two hands. ${g.say}: ${ev.tally[j.goal]} of ${g.n}. The rest wants people.`);
  return true;
}
function useJob(S, p, ev, j) {
  const def = REGIONAL_BY_OATH[ev.region], g = def.goals[j.goal], R = p.regional;
  if (j.state !== 'open') return S.sysTo(p, j.state === 'done' ? 'That one is done.' : j.state === 'held' ? 'Somebody has that one.' : 'Not that one.');
  if (j.act === 'carry') {
    if (R.load.length >= REGIONAL.carry) return S.sysTo(p, `Your hands are full. Take them to ${def.refuge}.`);
    j.state = 'held'; j.by = p.id; j.e.pub.stage = 'held'; j.e.pub.by = p.id; S.republish(j.e); R.load.push(j.e.id); p.youDirty = true; gesture(S, p, j.e);
    return S.sysTo(p, g.look === 'folk' ? `They will follow you. Lead them to ${def.refuge}, by ${deputy(def)}.` : `Taken up. Carry it to ${def.refuge}, by ${deputy(def)}.`);
  }
  if (j.act === 'judge' && !R.read.includes(j.e.id)) { R.read.push(j.e.id); p.youDirty = true; gesture(S, p, j.e); return S.sysTo(p, `${j.opt[0]}: ${j.opt[1]}`); }
  if (S.t < (R.hush ?? 0)) return S.sysTo(p, `${deputy(def)} is still shaking their head. A moment.`);
  R.work = { id: j.e.id, until: S.t + REGIONAL.work }; p.youDirty = true; gesture(S, p, j.e);
}
function endWork(S, p) {
  const w = p.regional.work, ev = running(S).find((x) => x.jobs.some((j) => j.e.id === w.id)), j = ev?.jobs.find((x) => x.e.id === w.id);
  p.regional.work = null; p.youDirty = true;
  if (!j || j.state !== 'open') return;
  const def = REGIONAL_BY_OATH[ev.region], g = def.goals[j.goal];
  if (j.act === 'judge' && !j.opt[2]) { // a wrong answer costs a little time and nothing else
    p.regional.hush = S.t + 8000; return S.sysTo(p, `${deputy(def)}: "Read it again with me. Not that one."`);
  }
  finish(S, ev, j, p); S.sysTo(p, `${g.say}: ${ev.tally[j.goal]} of ${g.n}.`);
}

/** Setting a scar right: materials or coin, in three rounds, by anyone. */
function mend(S, p, oath) {
  const e = S.regional.hearts.get(oath), a = S.regional.after.get(oath), mark = S.regional.marks.get(oath);
  if (e.pub.stage !== 'scarred') return S.sysTo(p, `${REGIONAL_BY_OATH[oath].name}: ${REGIONAL_BY_OATH[oath].ok}`);
  if (!lacking(p, MEND_COST)) spend(p, MEND_COST);
  else if (p.gold >= REGIONAL.mendCoins) { p.gold -= REGIONAL.mendCoins; p.saveDirty = true; }
  else return S.sysTo(p, `To help rebuild, bring ${Object.entries(MEND_COST).map(([m, n]) => `${n} ${MATERIALS[m].name.toLowerCase()}`).join(' and ')}, or ${REGIONAL.mendCoins} coins. The crew will manage without.`);
  p.youDirty = true; gesture(S, p, e);
  S.deed(p, { kind: 'restore', oath, x: e.x, z: e.z, weight: .4 });
  const n = mark.rounds = (mark.rounds ?? 0) + 1; keep(S);
  if (n < MEND_ROUNDS) return S.sysTo(p, `It is taking shape. ${MEND_ROUNDS - n} more like that will finish it.`);
  Object.assign(mark, { ok: true, at: S.serverTime(), rounds: 0 }); heart(S, oath, 'mended');
  if (a) a.mendUntil = S.t;
  remember(S, p, oath, mark);
  S.system(`${REGIONAL_BY_OATH[oath].name} stands again in ${the(oath)}. ${p.name} set the last of it.`);
}

/** {t:'interact'} on anything of ours. */
export function interact(S, p, eid) {
  const e = S.ents.get(eid); if (e?.pub?.obj !== 'work') return false;
  if (!allow(S, p) || !p.regional) return true;
  if (!near(e, p, REGIONAL.reach + e.radius)) { S.sysTo(p, 'Too far away.'); return true; }
  const sub = e.pub.sub;
  if (sub === 'detour' || sub === 'trestle') { const s = siteOf(S, e.oath); S.sysTo(p, `Carts for ${the(s.to)} are going the other way round until this is mended. On foot, mind the edge and walk on.`); return true; }
  const ev = S.world.active.find((x) => x.kind === 'surge' && x.region === e.oath);
  if (sub.startsWith('heart')) { if (ev) brief(S, p, ev); else mend(S, p, e.oath); return true; }
  if (!ev) return true;
  if (sub === 'post') { if (p.regional.load.length && ev.phase === 'response') put(S, p, ev); else brief(S, p, ev); return true; }
  if (ev.phase !== 'response') { S.sysTo(p, `${deputy(REGIONAL_BY_OATH[ev.region])} will give the word.`); return true; }
  const r = ev.read.find((x) => x.e === e);
  if (r) {
    if (r.done) { S.sysTo(p, 'Already read, and written down.'); return true; }
    r.done = true; e.pub.stage = 'done'; S.republish(e); gesture(S, p, e); credit(S, ev, p, UNITS.post, 'post'); ev.hands++;
    const n = ev.read.filter((x) => x.done).length;
    S.sysTo(p, `You read ${e.name}. The crew knows where it is safe to work now.`);
    if (n === ev.read.length) { ev.hands++; S.sysTo(p, 'All three posts are read. Another pair of hands is free.'); }
    return true;
  }
  const j = ev.jobs.find((x) => x.e === e); if (j) useJob(S, p, ev, j);
  return true;
}
function brief(S, p, ev) {
  const def = REGIONAL_BY_OATH[ev.region], open = ev.read.filter((r) => !r.done);
  S.sysTo(p, ev.phase === 'response' ? `${deputy(def)}: "${goalLines(def, ev.tally).join('. ')}.${open.length ? ` Or find ${open[0].e.name}, out in the country, and read it for us.` : ''}"` : `${deputy(def)}: "${def.sign} We start soon. Look round while it is quiet."`);
}
/** Speaking to the one who posted the warning. */
export function talk(S, p, n) {
  if (!n.id.startsWith('n-reg-')) return null;
  const ev = S.world.active.find((x) => x.kind === 'surge' && x.region === n.oath); if (!ev) return null;
  const def = REGIONAL_BY_OATH[n.oath];
  return { text: ev.phase === 'response' ? `"${goalLines(def, ev.tally).join('. ')}. If tools are not your trade, read us the posts out there, or keep the raiders busy. It all frees hands. Anyone who can work ${ELEMENT_WORD[OATH_BY_ID[n.oath].element]} may do one job with it. Nobody is asked to do all of it."` : `"${def.sign} When I give the word there will be work for anyone. ${def.refuge.replace(/^t/, 'T')} is here, by me. If it goes badly the road has a way round, and we mend it."`, options: [{ id: 'bye', label: 'I will see what I can do' }] };
}
export function kill(S, p, m) {
  if (!m.surge) return;
  const ev = running(S).find((x) => x.id === m.surge); if (!ev) return;
  if (!m.surgePaid) { m.surgePaid = true; ev.hands++; }
  if (p && !p.bot) credit(S, ev, p, UNITS.raider, 'raider');
}

// ---------------------------------------------------------------------------------------------- how it ends
function thank(S, p, oath, h, ok) {
  const def = REGIONAL_BY_OATH[oath], share = clamp(h.units / 6, .25, 1) * (ok ? 1 : .4), gold = Math.round((40 + p.lvl * 5) * share), xp = Math.round((60 + p.lvl * 25) * share);
  p.gold += gold; S.giveXp(p, xp);
  const mat = `res-${def.n}`, n = ok ? give(S, p, mat, 1 + Math.floor(h.units / 5)) : 0;
  p.regional.helped[def.n] = Math.min(9999, (p.regional.helped[def.n] ?? 0) + 1);
  S.evTo(p, { type: 'loot', id: p.id, gold, items: n ? [{ id: mat, name: MATERIALS[mat].name, rarity: 'common', qty: n }] : [] });
  const ways = [[h.job, 'the work'], [h.post, 'the posts'], [h.raider, 'the raiders']].filter(([n]) => n).map(([, w]) => w);
  S.sysTo(p, `${deputy(def)} has you down for ${ways.join(' and ') || 'turning out'}. ${ok ? 'Thank you.' : 'It did not hold, and that is not on you.'}`);
  S.deed(p, { kind: ok ? 'aid' : 'defend', oath, x: p.x, z: p.z, weight: ok ? .5 + h.units / 20 : 1 });
  p.youDirty = true; p.saveDirty = true;
}
function remember(S, p, oath, m) { if (!p?.regional) return; p.regional.marks[oath] = { ok: !!m.ok, at: m.at }; p.youDirty = true; p.saveDirty = true; }

/** Called by endEvent: the thanks, the mark it leaves, the road, and the time it takes to put right. */
export function finishEvent(S, ev, ok) {
  const def = REGIONAL_BY_OATH[ev.region], R = S.regional, s = siteOf(S, ev.region), mark = { ok, at: S.serverTime(), rounds: 0 };
  const helpers = [...ev.helpers];
  clear(S, ev); keep(S);
  R.marks.set(ev.region, mark); heart(S, ev.region, ok ? 'mended' : 'scarred');
  const end = S.t + PHASE_MS.result + PHASE_MS.mend;
  R.after.set(ev.region, { ok, mendUntil: end, restUntil: end + PHASE_MS.rest, route: ok ? null : s.route });
  if (!ok) { closure(S, s, true); S.closeRoad?.(s.route, end); } else S.feedMarket?.(ev.region, REGIONAL.supply);
  aftermath(S, ev.region, ok);
  S.system(`${def.name}: ${ok ? def.ok : def.bad}`);
  for (const [key, h] of helpers) {
    const p = S.players.get(h.pid)?.token === key ? S.players.get(h.pid) : [...S.players.values()].find((x) => keyOf(x) === key);
    if (p) { thank(S, p, ev.region, h, ok); remember(S, p, ev.region, mark); } else if (R.owed.size < 500) R.owed.set(key, { oath: ev.region, h, ok, mark });
  }
}
/** The mending is over, whoever did it: the road is open. The scar may still show. */
function settle(S, oath) {
  const a = S.regional.after.get(oath); if (!a) return;
  if (a.route) { closure(S, siteOf(S, oath), false); S.openRoad?.(a.route); S.system(`The road by ${REGIONAL_BY_OATH[oath].name.replace(/^The /, 'the ')} is open to carts again.`); a.route = null; keep(S); }
}

export function tick(S) {
  if (S.tickN % 4) return;
  const R = S.regional;
  if (S.tickN % 20 === 0) for (const [oath, a] of R.after) { if (a.route && S.t >= a.mendUntil) settle(S, oath); if (S.t >= a.restUntil) { R.after.delete(oath); keep(S); } }
  if (R.dirty && S.t >= R.keepAt) { R.dirty = false; R.keepAt = S.t + KEEP; S.onRegional?.(); }
  for (const p of S.players.values()) {
    const r = p.regional; if (!r || (!r.work && !r.load.length)) continue;
    if (!p.alive || S.regionOf(p.x, p.z) == null) { drop(S, p); continue; }
    if (r.work) { const e = S.ents.get(r.work.id); if (!e || !near(e, p, REGIONAL.reach + 1.5)) { r.work = null; p.youDirty = true; } else if (S.t >= r.work.until) endWork(S, p); }
    if (r.load.length) { const ev = running(S).find((x) => x.jobs.some((j) => j.e.id === r.load[0])); if (!ev || !near(p, ev, 220)) drop(S, p); else if (near(p, ev.post, REGIONAL.post)) put(S, p, ev); }
  }
}

// ---------------------------------------------------------------------------------------------- over a restart
const KEEP = 5000;        // ms between two writes of what is going on
const STALE = 1800000;    // a yard nobody could reach for longer than this is past saving, and goes to its mending
const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const spotOk = (o) => isObj(o) && num(o.x, -4000, 4000) && num(o.z, -4000, 4000);
const q = (e) => ({ x: Math.round(e.x * 100) / 100, z: Math.round(e.z * 100) / 100 });
/** Everything the world must remember about its yards and roads, as plain data. Times under way are kept as time left. */
export function pack(S) {
  const R = S.regional, T = S.trade;
  return {
    v: 1, at: S.serverTime(), turn: S.world.turn ?? 0, next: Math.max(0, Math.round(S.world.nextAt - S.t)),
    marks: Object.fromEntries([...R.marks].map(([o, m]) => [o, { ok: m.ok, at: m.at, rounds: m.rounds ?? 0 }])),
    after: Object.fromEntries([...R.after].map(([o, a]) => [o, { ok: a.ok, mend: wall(S, a.mendUntil), rest: wall(S, a.restUntil), shut: !!a.route }])),
    owed: [...R.owed].map(([key, d]) => [key, { oath: d.oath, h: { units: d.h.units, job: d.h.job, post: d.h.post, raider: d.h.raider }, ok: d.ok, mark: d.mark }]),
    active: S.world.active.filter((e) => e.kind === 'surge').map((ev) => ({
      oath: ev.region, phase: ev.phase, left: Math.max(0, Math.round(ev.until - S.t)), arts: [...ev.arts], hands: ev.hands, waves: ev.waves,
      helpers: [...ev.helpers].map(([key, h]) => [key, { units: h.units, job: h.job, post: h.post, raider: h.raider }]),
      ...(ev.postObj && { order: ev.order ?? {}, post: q(ev.post), jobs: ev.jobs.map((j) => ({ ...q(j.home ?? j.e), s: j.state === 'held' ? 'open' : j.state })), read: ev.read.map((r) => ({ ...q(r.e), done: r.done })) }),
    })),
    land: packLand(S),
    trade: T && { closed: T.closed, stock: [...T.stock].map(([, v]) => Math.round(v * 1000) / 1000), fed: Object.fromEntries(T.fed) },
  };
}
const helperOk = (h) => isObj(h) && ['units', 'job', 'post', 'raider'].every((k) => num(h[k], 0, 1e4));
const helpersOf = (list) => (Array.isArray(list) ? list : []).filter((r) => Array.isArray(r) && typeof r[0] === 'string' && r[0].length < 100 && helperOk(r[1])).slice(0, 500);
/** Put a kept world back: {t:'…'} from pack(), or anything at all. What does not make sense is left out. */
export function unpack(S, raw) {
  if (!isObj(raw) || raw.v !== 1 || !num(raw.at, 1, S.serverTime() + 6e4)) return;
  const R = S.regional, now = S.serverTime(), known = (o) => typeof o === 'string' && Object.hasOwn(REGIONAL_BY_OATH, o), simT = (w) => w - S.wall0;
  if (Number.isInteger(raw.turn) && raw.turn > 0) S.world.turn = raw.turn;
  if (num(raw.next, 0, 6e5)) S.world.nextAt = S.t + raw.next;
  unpackLand(S, raw.land, now - raw.at);
  const T = S.trade, tr = isObj(raw.trade) ? raw.trade : {};
  if (T) {
    const keys = new Set(ROUTES.map((r) => `${r[0]}:${r[1]}`));
    for (const c of (Array.isArray(tr.closed) ? tr.closed : []).slice(-60)) if (isObj(c) && keys.has(c.key) && num(c.from, 1, now) && num(c.until, c.from, now + 36e5)) T.closed.push({ key: c.key, from: c.from, until: c.until });
    if (Array.isArray(tr.stock) && tr.stock.length === T.stock.size) { let i = 0; for (const k of T.stock.keys()) { const v = tr.stock[i++]; if (num(v, 0, 2)) T.stock.set(k, v); } }
    for (const [o, until] of Object.entries(isObj(tr.fed) ? tr.fed : {})) if (known(o) && num(until, 1, now + 36e5)) T.fed.set(o, until);
  }
  for (const [o, m] of Object.entries(isObj(raw.marks) ? raw.marks : {})) if (known(o) && isObj(m) && num(m.at, 1, now) && siteOf(S, o)) { R.marks.set(o, { ok: !!m.ok, at: m.at, rounds: num(m.rounds, 0, MEND_ROUNDS - 1) ? Math.floor(m.rounds) : 0 }); heart(S, o, m.ok ? 'mended' : 'scarred'); }
  for (const [o, a] of Object.entries(isObj(raw.after) ? raw.after : {})) {
    if (!known(o) || !isObj(a) || !num(a.mend, 1, now + 36e5) || !num(a.rest, now, now + 72e5) || !siteOf(S, o)) continue;
    const shut = !!a.shut && a.mend > now; R.after.set(o, { ok: !!a.ok, mendUntil: simT(a.mend), restUntil: simT(a.rest), route: shut ? siteOf(S, o).route : null });
    if (shut) closure(S, siteOf(S, o), true);
  }
  for (const [key, d] of (Array.isArray(raw.owed) ? raw.owed : []).slice(0, 500)) if (typeof key === 'string' && isObj(d) && known(d.oath) && helperOk(d.h) && isObj(d.mark) && num(d.mark.at, 1, now)) R.owed.set(key, { oath: d.oath, h: { ...d.h }, ok: !!d.ok, mark: { ok: !!d.ok, at: d.mark.at } });
  for (const a of (Array.isArray(raw.active) ? raw.active : []).slice(0, 2)) {
    if (!isObj(a) || !known(a.oath) || !siteOf(S, a.oath) || !['forecast', 'ready', 'response'].includes(a.phase) || S.world.active.some((e) => e.region === a.oath)) continue;
    const def = REGIONAL_BY_OATH[a.oath], jobs = def.goals.reduce((n, g) => n + (g.k === 'judge' ? g.opts.length : g.n), 0), s = siteOf(S, a.oath);
    const ev = { kind: 'surge', region: a.oath, start: S.t, id: S.nextId('w'), text: CANON_EVENTS[def.n - 1], x: s.x, z: s.z, phase: a.phase, mobs: [], jobs: [], read: [], helpers: new Map(helpersOf(a.helpers)), arts: new Set((Array.isArray(a.arts) ? a.arts : []).filter((k) => typeof k === 'string').slice(0, 500)), hands: num(a.hands, 0, 99) ? Math.floor(a.hands) : 0, handAt: 0, helpAt: S.t + REGIONAL.help, waveAt: S.t + 20000, waves: num(a.waves, 0, 999) ? a.waves : 0, tally: [0, 0, 0] };
    ev.until = S.t + (num(a.left, 0, PHASE_MS[a.phase]) ? a.left : PHASE_MS[a.phase]); heart(S, a.oath, 'failing'); S.world.active.push(ev);
    if (a.phase === 'forecast') continue;
    const order = {}; def.goals.forEach((g, i) => { const o = isObj(a.order) ? a.order[i] : null; if (g.k === 'judge' && Array.isArray(o) && o.length === g.opts.length && [...o].sort((x, y) => x - y).every((v, k) => v === k)) order[i] = o; });
    const sound = spotOk(a.post) && Array.isArray(a.jobs) && a.jobs.length === jobs && a.jobs.every(spotOk) && Array.isArray(a.read) && a.read.length === REGIONAL.posts && a.read.every(spotOk) && def.goals.every((g, i) => g.k !== 'judge' || order[i]);
    lay(S, ev, sound ? { post: a.post, jobs: a.jobs, read: a.read, order } : null);
    if (sound) {
      ev.jobs.forEach((j, i) => { if (a.jobs[i].s === 'done' || a.jobs[i].s === 'shut') { j.state = j.e.pub.stage = a.jobs[i].s; if (a.jobs[i].s === 'done') setDown(S, ev, j); S.republish(j.e); } });
      ev.read.forEach((r, i) => { if (a.read[i].done === true) { r.done = true; r.e.pub.stage = 'done'; S.republish(r.e); } });
      ev.tally = done(ev);
    }
    // Too long away: the danger is past, and what is left of its mending runs on from when it would have ended.
    if (now - raw.at > STALE) { S.world.active.splice(S.world.active.indexOf(ev), 1); finishEvent(S, ev, complete(ev)); const f = R.after.get(a.oath); f.mendUntil = Math.min(f.mendUntil, S.t); }
  }
}

// ---------------------------------------------------------------------------------------------- saves and views
const ELEMENT_WORD = { fire: 'fire', frost: 'frost', storm: 'lightning', water: 'water', earth: 'stone', wind: 'wind', nature: 'growing things', poison: 'venom', light: 'light', cosmic: 'the stars', shadow: 'shadow', blood: 'blood', arcane: 'illusion', time: 'time', tech: 'machines' };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export function join(S, p, saved) {
  const from = isObj(saved?.regional) ? saved.regional : {}, r = p.regional = { marks: {}, helped: {}, load: [], read: [], work: null, hush: 0 };
  for (const e of REGIONAL_EVENTS) {
    const m = isObj(from.marks) ? from.marks[e.oath] : null, n = isObj(from.helped) ? from.helped[e.n] : 0;
    if (Number.isInteger(n) && n > 0) r.helped[e.n] = Math.min(9999, n);
    if (!isObj(m) || typeof m.at !== 'number' || !(m.at > 0) || m.at > S.serverTime() + 6e4) continue;
    r.marks[e.oath] = { ok: !!m.ok, at: m.at };
    // What this hero helped leave behind is still there, unless the world has a later word on it.
    const now = S.regional.marks.get(e.oath);
    if (!(now?.at >= m.at) && !S.world.active.some((x) => x.kind === 'surge' && x.region === e.oath) && siteOf(S, e.oath)) { S.regional.marks.set(e.oath, { ok: !!m.ok, at: m.at, rounds: 0 }); heart(S, e.oath, m.ok ? 'mended' : 'scarred'); }
  }
  const due = S.regional.owed.get(keyOf(p));
  if (due) { S.regional.owed.delete(keyOf(p)); keep(S); thank(S, p, due.oath, due.h, due.ok); remember(S, p, due.oath, due.mark); }
}
export function leave(S, p) { drop(S, p); }
export const save = (p) => ({ marks: p.regional.marks, helped: p.regional.helped });
export const sig = (p) => { const r = p.regional; return r ? `${r.load.join()}|${r.read.length}|${r.work?.id ?? ''}|${Object.values(r.helped).join()}|${Object.values(r.marks).map((m) => m.at).join()}` : ''; };
export function view(p, S) {
  const r = p.regional; if (!r) return null;
  const g = r.load.length ? S.ents.get(r.load[0]) : null;
  return { load: r.load, what: g?.name ?? null, look: g?.pub.sub ?? null, read: r.read.slice(-12), work: r.work ? { id: r.work.id, until: wall(S, r.work.until), ms: REGIONAL.work } : null, marks: r.marks, helped: r.helped };
}
