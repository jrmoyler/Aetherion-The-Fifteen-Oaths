// Open-world system: the long story. The tale itself is data (shared/saga); this file only walks it, per player.
// State p.saga = {done: Set, active: Map(id -> {step, n, got}), choices, ending, tracked, favor, v}.
import { CREATURES, CREATURE_BY_ID } from '../creatures.js';
import { OATHS, OATH_BY_ID } from '../oaths.js';
import { ABILITIES_BY_OATH } from '../abilities.js';
import { waterLevelAt, heightAt, lavaAt } from '../terrain.js';
import { SWIM_DEPTH, MOLTEN_THRESHOLD } from '../environment.js';
import { QUESTS, QUEST_BY_ID, CHOICES, ENDINGS, ARCS, ARC_BY_OATH, ROADS, COMPANY, BETWEEN, ACT_TITLES, tally, siteOf, settlementOf, HOME_SITES, MAIN_SITES } from '../saga/index.js';
import { fragmentsOf, HANDED, SENT, NOTICED, PIECES } from '../saga/fragments.js';
import { test, pick, reward } from '../saga/rules.js';
import { CLAN } from '../saga/loyalty.js';
import { GOODS } from '../saga/goods.js';
import { landOk, SAFE_RADIUS } from './world.js';
import { createMob, engage } from './mobs.js';
import { partyMembers, PARTY_RANGE } from './social.js';
import { openRift, findRiftSpot } from './rifts.js';
import { giveQuestLoot } from './items.js';
import { OATH_LEADERS, OATH_CIVICS, SEATS } from './data.js';
import { campaignFinished } from './campaign.js';
import * as covenant from './covenant.js';
import * as wilds from './wilds.js';
import { held as keepersAt } from './roads.js';

export const id = 'saga';
const REACH = 9;              // m, to the NPC a decision is taken in front of
const SITE_R = { scout: 14, camp: 14, hold: 32, cast: 30, rift: 70, hunt: 75 };
const HUNT_RETRY = 12000, WAVE_MS = 16000, IDLE_MS = 45000;
const HP_MUL = { common: 1, veteran: 0.85, elite: 0.6, boss: 0.38 }; // for one pair of hands
/** Every further player at the place when a creature comes adds half its health again. */
const crowd = (S, site, owner) => { let n = 0; S.pgrid.forEachNear(site.x, site.z, 60, (o) => { if (o.alive && !o.bot && (!S.sharedStory || (o.party ?? o.id) === (owner.party ?? owner.id)) && near2(o, site) < 60 * 60) n++; }); return 1 + 0.5 * Math.min(7, Math.max(0, n - 1)); };
const HELP_KINDS = new Set(['aid', 'restore', 'defend', 'build']);
const PREFIX = 'sg:';
const near2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const realmOf = (p, r) => (r === 'own' ? p.oath : r);
const roster = (oath, role) => CREATURES.find((c) => c.oath === oath && c.role === role);

// ---------- places ----------
function dryLine(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 6);
  for (let i = 0; i <= n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
    if (waterLevelAt(x, z) - heightAt(x, z) > SWIM_DEPTH || lavaAt(x, z) > MOLTEN_THRESHOLD) return false;
  }
  return true;
}
/** Find dry, open, quiet ground close to where a place is meant to be. Deterministic for a given world. */
function placeSite(S, def, taken) {
  const [cx, cz] = OATH_BY_ID[def.oath].center;
  let fallback = null;
  for (let i = 0; i < 500; i++) {
    // Widen the search around the nominal bearing, alternating sides.
    const a = (def.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 4 % 360) * Math.PI / 180;
    const d = Math.max(SAFE_RADIUS + 45, def.d + ((i * 37) % 11 - 5) * Math.min(24, 2 + i));
    const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, y = landOk(x, z);
    if (y == null || lavaAt(x, z) > 0.2 || S.regionOf(x, z) !== def.oath) continue;
    if (![[14, 0], [-14, 0], [0, 14], [0, -14]].every(([ox, oz]) => landOk(x + ox, z + oz) != null)) continue;
    if (taken.some((t) => near2(t, { x, z }) < 70 * 70)) continue;
    const spot = { x, y, z };
    fallback ??= spot;
    if (S.camps.some((c) => near2(c, spot) < 60 * 60) || S.lairs.some((l) => near2(l, spot) < 110 * 110) || S.storyEncounters.some((c) => near2(c, spot) < 60 * 60)) continue;
    if (!dryLine(cx, cz, x, z)) continue;
    return spot;
  }
  return fallback;
}

export function init(S) {
  const sites = S.sagaSites = new Map(), taken = [];
  const put = (key, def) => {
    const spot = placeSite(S, def, taken);
    if (!spot) throw new Error(`No ground for ${key}`);
    taken.push(spot); sites.set(key, { ...spot, name: def.name, oath: def.oath });
  };
  for (const a of ARCS) for (const [k, s] of Object.entries(a.sites)) put(`${a.oath}:${k}`, { ...s, oath: a.oath });
  for (const [k, s] of Object.entries(MAIN_SITES)) put(`main:${k}`, s);
  for (const o of OATHS) for (const [k, s] of Object.entries(HOME_SITES)) put(`home:${k}:${o.id}`, { ...s, oath: o.id });
  S.sagaScenes = new Map(); // quest-owned creatures: `${quest}:${step}:${site}` -> {mobs, seen, next}
}

// ---------- what a player's record says ----------
const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
export function join(S, p, saved) {
  const raw = plain(saved?.saga);
  const st = p.saga = { done: new Set(), active: new Map(), choices: {}, ending: null, tracked: null, favor: {}, v: 0, scenes: [], offers: [] };
  for (const [k, v] of Object.entries(plain(raw.choices))) if (Object.hasOwn(CHOICES, k) && typeof v === 'string' && Object.hasOwn(CHOICES[k].opts, v)) st.choices[k] = v;
  for (const q of Array.isArray(raw.done) ? raw.done : []) if (typeof q === 'string' && Object.hasOwn(QUEST_BY_ID, q)) st.done.add(q);
  // A hero with a record and no mark of it was made before the swearing was written: they have sworn, and are not asked.
  st.vow = raw.vow === 1 || !(saved?.saga || saved?.quests?.length || saved?.lvl > 1);
  for (const [q, a] of Object.entries(plain(raw.active))) {
    if (!Object.hasOwn(QUEST_BY_ID, q) || st.done.has(q)) continue;
    const step = Number.isInteger(a?.step) && a.step >= 0 && a.step < QUEST_BY_ID[q].steps.length ? a.step : 0;
    const got = {};
    for (const [m, n] of Object.entries(plain(a?.got))) if (Object.hasOwn(GOODS, m) && Number.isInteger(n) && n > 0) got[m] = Math.min(n, 99);
    const n = Number.isFinite(a?.n) && a.n > 0 ? Math.min(a.n, 999) : 0;
    const goal = goalOf(QUEST_BY_ID[q].steps[step]);
    const ease = Number.isInteger(a?.ease) ? Math.min(12, Math.max(0, a.ease)) : 0;
    const active = { step, n: n < goal ? n : Math.max(0, goal - 1), got, ease };
    // Camp objects belong to this world. Rebind the waypoint before the first
    // welcome snapshot, without replaying a step or clearing earned progress.
    bindCamp(S, p, QUEST_BY_ID[q], active);
    st.active.set(q, active);
  }
  for (const o of OATHS) { const n = plain(raw.favor)[o.id]; if (Number.isFinite(n)) st.favor[o.id] = Math.max(-100, Math.min(100, n)); }
  if (ENDINGS.includes(raw.ending)) st.ending = raw.ending;
  if (st.active.has(raw.tracked)) st.tracked = raw.tracked;
  refresh(S, p);
}
export function save(p) {
  const s = p.saga;
  return { ...(s.vow && { vow: 1 }), done: [...s.done], active: Object.fromEntries([...s.active].map(([k, a]) => [k, { step: a.step, n: a.n, got: { ...a.got }, ...(a.ease && { ease: a.ease }) }])),
    choices: { ...s.choices }, ending: s.ending, tracked: s.tracked, favor: { ...s.favor } };
}

/** What conditions are read against (shared/saga/rules.js). Other systems are asked, never assumed. */
export function contextOf(S, p) {
  const s = p.saga, cov = covenant.view?.(p, S) ?? {};
  let foreign = 0;
  for (const [oath, a] of Object.entries(plain(cov.attune))) if (oath !== p.oath && a?.tier > foreign) foreign = a.tier;
  const { settled, leans } = tally(s.choices);
  return {
    lvl: p.lvl, vow: p.saga.vow ? p.chainStep ?? 1 : 0, oath: p.oath, choices: s.choices, done: (q) => s.done.has(q), active: (q) => s.active.has(q), settled, leans, foreign,
    standing: (oath) => covenant.standing?.(p, oath) ?? s.favor[oath] ?? 0,
    rank: cov.rank?.index ?? 3, suspicion: cov.suspicion ?? 0, accords: cov.accords?.length ?? 0,
    ward: p.wardDecision ?? null,
    // Characters who never had the offline campaign step into the later acts once they have seen something of the world.
    finished: campaignFinished(p) || (p.campaignStep == null && (p.chainStep > 8 || p.lvl >= 12)),
  };
}
// Standing can change while an accepted branch is in progress.
const offered = (q, ctx) => (!q.alternative || (!ctx.active(q.alternative) && !ctx.done(q.alternative)))
  && [].concat(q.after ?? []).every(ctx.done) && test(q.when, ctx);
const say = (line, ctx) => pick(line, ctx).replace(/\{(\w+)\}/g, (m, k) => ({ ...CLAN[ctx.oath], leader: OATH_LEADERS[OATH_BY_ID[ctx.oath].index - 1], seat: SEATS[OATH_BY_ID[ctx.oath].index - 1] })[k] ?? m);

function touch(p) { p.saga.v++; p.youDirty = true; p.saveDirty = true; }
/** Recount what is on offer; true when the list changed. */
function refresh(S, p) {
  const s = p.saga, ctx = contextOf(S, p);
  const offers = QUESTS.filter((q) => !s.done.has(q.id) && !s.active.has(q.id) && offered(q, ctx)).map((q) => q.id);
  if (offers.length === s.offers.length && offers.every((x, i) => x === s.offers[i])) return false;
  s.offers = offers; s.v++;
  return true;
}

// ---------- steps ----------
const goalOf = (step) => step.n ?? step.secs ?? (step.need ? Object.values(step.need).reduce((a, b) => a + b, 0) : 1);
const ROVER = 'wayfarer'; // Tarin Esh walks behind the player: he is spoken to in whichever town they are in, and every mark for him is the nearest
const npcIn = (S, oath, role, near = null) => (role === ROVER && near ? S.npcs.filter((n) => n.role === ROVER).reduce((a, b) => (near2(b, near) < near2(a, near) ? b : a)) : S.ents.get(`n-${oath}-${role}`));
const isFor = (npc, role, realm) => npc.role === role && (role === ROVER || npc.oath === realm);
const nameOf = (S, oath, role) => (role === 'oathkeeper' ? OATH_LEADERS : role === 'chronicler' ? OATH_CIVICS : null)?.[OATH_BY_ID[oath].index - 1] ?? npcIn(S, oath, role)?.name ?? role;
const stepRealm = (p, q, step) => realmOf(p, step.realm ?? q.realm);
const siteFor = (S, p, q, step) => (step.site ? S.sagaSites.get(siteOf(q, step.site, p.oath).key) : null);
const held = (p, a, m) => (wilds.count?.(p, m) ?? 0) + (a.got[m] ?? 0);
const progressOf = (p, step, a) => Math.floor(step.need ? Object.entries(step.need).reduce((s, [m, n]) => s + Math.min(n, held(p, a, m)), 0)
  : step.do === 'attest' ? Math.min(step.n, tally(p.saga.choices).settled) : a.n);

/** The camp a hunter should be sent to: a little below their own level, and further below after each fall there. */
function huntingGround(S, p, oath, what, ease = 0) {
  const want = Math.max(1, p.lvl - 2 - ease);
  let best = null, bs = Infinity;
  for (const c of S.camps) {
    if (c.oath !== oath || c.storyEncounter || (what !== 'any' && !c.mobs.some((m) => m.role === what))) continue;
    const s = Math.abs(c.level - want) * 60 + (c.level > want + 2 ? 600 : 0) + Math.sqrt(near2(c, p)) * 0.25 + (c.mobs.some((m) => m.alive) ? 0 : 400);
    if (s < bs) { bs = s; best = c; }
  }
  return best;
}
/** The nearest realm still without an answer: go and speak with its chronicler. */
function nextUnsettled(S, p) {
  let best = null, bd = Infinity;
  for (const x of S.sanctuaries) {
    if (settlementOf(p.saga.choices, x.oathId)) continue;
    const n = npcIn(S, x.oathId, 'chronicler'), d = near2(n, p);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
const tearNear = (S, site) => S.rifts.list.find((r) => near2(r, site) < 150 * 150);
function waypointOf(S, p, q, step, a) {
  const oath = stepRealm(p, q, step);
  let at = null;
  if (step.do === 'rift') at = tearNear(S, siteFor(S, p, q, step)) ?? siteFor(S, p, q, step);
  else if (step.site) at = siteFor(S, p, q, step);
  else if (step.do === 'attest') at = nextUnsettled(S, p);
  else if (step.do === 'kill' || step.do === 'help') at = a.camp;
  else if (step.npc && !(step.do === 'bring' && progressOf(p, step, a) < goalOf(step) && a.camp)) at = npcIn(S, oath, step.npc, p);
  else at = a.camp;
  return at ? { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 } : null;
}
const needList = (p, step, a) => Object.entries(step.need).map(([m, n]) => `${GOODS[m]} ${Math.min(n, held(p, a, m))}/${n}`).join(', ');
function objectiveOf(S, p, q, step, a, ctx) {
  const line = say(step.line, ctx);
  if (step.do === 'bring') {
    const who = nameOf(S, stepRealm(p, q, step), step.npc);
    return progressOf(p, step, a) >= goalOf(step) ? `${line}. Hand it to ${who}` : `${line}: ${needList(p, step, a)}. Gather it, make it, or take it back from the creature camps`;
  }
  return line;
}
const choiceNear = (S, p, q, step) => {
  if (step.do !== 'choose') return false;
  const n = npcIn(S, stepRealm(p, q, step), step.npc, p);
  return !!n && near2(n, p) < REACH * REACH;
};
const optionList = (step, ctx) => Object.entries(step.opts).filter(([, o]) => test(o.when, ctx));

/** A line of narration away from anybody: shown as soon as the player is out of the fight. */
function scene(p, q, title, text) { if (text) p.saga.scenes.push({ title, text, quest: q.title }); }

/** Move past steps whose condition does not hold, then set up the one we land on. */
function enter(S, p, q, a) {
  // Commit steps, decisions and rewards together at the end of this tick.
  p.checkpoint = true;
  const ctx = contextOf(S, p);
  while (a.step < q.steps.length && !test(q.steps[a.step].if, ctx)) a.step++;
  if (a.step >= q.steps.length) return complete(S, p, q);
  a.n = 0; a.got = {}; a.camp = null; a.ease = 0; a.campAt = 0;
  bindCamp(S, p, q, a);
  touch(p);
}

function bindCamp(S, p, q, a) {
  const step = q.steps[a.step];
  if (step.do !== 'kill' && step.do !== 'help' && step.do !== 'bring') return;
  a.camp = huntingGround(S, p, stepRealm(p, q, step), step.what === 'veteran' ? 'veteran' : 'any', a.ease);
  a.campT = S.tickN;
}
function advance(S, p, q, a) { a.step++; enter(S, p, q, a); }

function begin(S, p, q) {
  const a = { step: 0, n: 0, got: {} };
  p.saga.active.set(q.id, a);
  if (!p.saga.tracked || q.act) p.saga.tracked = q.id;
  enter(S, p, q, a);
  refresh(S, p);
}
function complete(S, p, q) {
  const s = p.saga;
  s.active.delete(q.id); s.done.add(q.id);
  if (q.ending) s.ending = q.ending;
  giveQuestLoot(S, p, { gold: q.gold, rarity: q.gear });
  if (q.shards && p.mastery) p.mastery.shards += q.shards;
  S.giveXp(p, reward(q, p.lvl, p.xp));
  S.sysTo(p, `Finished: ${q.title}`);
  if (s.tracked === q.id) s.tracked = [...s.active.keys()][0] ?? null;
  refresh(S, p); touch(p);
}

function decide(S, p, q, a, key, option) {
  const step = q.steps[a.step], o = step.opts[option], ctx = contextOf(S, p);
  const text = say(o.say, ctx);
  if (o.back) { // thought better of it: return to the decision itself
    delete p.saga.choices[o.back];
    a.step = q.steps.findIndex((x) => x.key === o.back);
    enter(S, p, q, a);
    return text;
  }
  const held = fragmentsOf(p.saga.choices).length, last = /^(set|rev)-(\d\d)$/.exec(key), before = last && settlementOf(p.saga.choices, `oath-${last[2]}`);
  p.saga.choices[key] = option;
  const delta = typeof o.d === 'number' ? { [stepRealm(p, q, step)]: o.d } : o.d ?? {};
  for (const [oath, d] of Object.entries(delta)) {
    if (!d) continue;
    p.saga.favor[oath] = Math.max(-100, Math.min(100, (p.saga.favor[oath] ?? 0) + d));
    S.deed(p, { kind: 'story', oath, detail: { delta: d, quest: q.id, choice: key, option } });
  }
  advance(S, p, q, a);
  // A realm that has settled its quarrel parts with its piece of the Weave (saga/fragments.js).
  if (!last || before) return text;
  const now = fragmentsOf(p.saga.choices).length;
  if (now > held) { S.sysTo(p, `The Weave fragment: ${now} of ${PIECES} pieces.`); if (NOTICED[now]) S.sysTo(p, NOTICED[now]); }
  if (now === held && last[1] === 'rev') return text; // the piece the Archivist carried was this realm's own
  return `${text} ${last[1] === 'set' ? HANDED[`oath-${last[2]}`] : SENT}`;
}

/** Credit a step. Nearby party members on the same step of the same quest share it. */
function credit(S, p, q, a, n, share) {
  const step = q.steps[a.step], goal = goalOf(step), before = Math.floor(a.n), at = a.step;
  a.n += n;
  if (a.n >= goal) {
    scene(p, q, siteFor(S, p, q, step)?.name ?? q.title, say(step.say, contextOf(S, p)));
    advance(S, p, q, a);
  } else if (Math.floor(a.n) !== before) { p.saga.v++; p.youDirty = true; p.saveDirty = true; }
  if (share && p.party) for (const m of partyMembers(S, p)) {
    const b = m !== p && m.saga?.active.get(q.id);
    if (b && m.alive && b.step === at && near2(m, p) < PARTY_RANGE * PARTY_RANGE && b.shared !== S.tickN) { b.shared = S.tickN; credit(S, m, q, b, n, false); }
  }
}

// ---------- creatures the story brings with it ----------
const sceneKey = (S, p, q, a) => `${q.id}:${a.step}:${siteOf(q, q.steps[a.step].site, p.oath).key}${S.sharedStory ? `|${p.party ?? p.id}` : ''}`;
function spawnAt(S, p, q, site, sc, key, what, count, step, hostile) {
  const def = step.mob ? CREATURE_BY_ID[step.mob] : roster(stepRealm(p, q, step), what);
  const lvl = Math.max(1, Math.min(p.lvl, q.lvl + 5) - (p.saga.active.get(q.id)?.ease ?? 0));
  const tough = HP_MUL[what] * crowd(S, site, p);
  for (let i = 0; i < count; i++) {
    const t = S.rng() * Math.PI * 2, d = hostile ? 24 + S.rng() * 6 : what === 'boss' ? 0 : 5 + S.rng() * 4;
    let x = site.x + Math.cos(t) * d, z = site.z + Math.sin(t) * d;
    if (landOk(x, z) == null) { x = site.x + Math.cos(t) * 8; z = site.z + Math.sin(t) * 8; }
    const m = createMob(S, def.id, x, z, lvl, {
      hpMul: tough, name: step.name, role: what,
      fields: { temp: true, respawnMs: 0, saga: key, leash: 70, ...(S.sharedStory && { scope: { company: p.party ?? p.id } }), ...(what === 'boss' && { echo: true }) },
    });
    m.home = { x: site.x, z: site.z };
    sc.mobs.push(m);
    if (hostile) engage(S, m, p);
  }
}
function sceneOf(S, key) {
  let sc = S.sagaScenes.get(key);
  if (!sc) S.sagaScenes.set(key, sc = { mobs: [], seen: 0, next: 0 });
  sc.mobs = sc.mobs.filter((m) => m.alive && S.ents.has(m.id));
  sc.seen = S.t;
  return sc;
}

function tickStep(S, p, q, a, dt) {
  const step = q.steps[a.step], site = siteFor(S, p, q, step), d2 = site ? near2(site, p) : 0;
  const inside = site && d2 < SITE_R[step.do] ** 2;
  switch (step.do) {
    case 'scout': if (!keepersAt(S, p, site, `${q.id}:${a.step}`) && inside) credit(S, p, q, a, 1, true); break;
    case 'camp':
      if (inside) {
        const rested = p.boons?.rested?.until; // set by shared/sim/camp.js on lying down
        if (a.campAt && rested && rested !== a.campAt) a.n = step.secs;
        a.campAt = rested || 1;
        credit(S, p, q, a, dt, false);
      }
      break;
    case 'attest': if (tally(p.saga.choices).settled >= step.n) credit(S, p, q, a, step.n); break;
    case 'hunt': if (d2 < SITE_R.hunt ** 2) {
      const sc = sceneOf(S, sceneKey(S, p, q, a));
      if (!sc.mobs.length && S.t >= sc.next) { sc.next = S.t + HUNT_RETRY; spawnAt(S, p, q, site, sc, sceneKey(S, p, q, a), step.what, Math.min(3, step.n - Math.floor(a.n)), step, false); }
    } break;
    case 'hold': if (inside) {
      const key = sceneKey(S, p, q, a), sc = sceneOf(S, key);
      if (S.t >= sc.next && sc.mobs.length < 2) { sc.next = S.t + WAVE_MS; spawnAt(S, p, q, site, sc, key, p.lvl >= 10 && S.rng() < 0.3 ? 'veteran' : 'common', p.lvl >= 8 ? 2 : 1, step, true); }
      credit(S, p, q, a, dt, false);
    } break;
    case 'rift':
      if (!S.rifts.enabled) { if (inside) credit(S, p, q, a, dt / 60, false); break; } // a world without tears: standing watch serves
      if (inside && S.t >= (a.riftAt ?? 0)) {
        a.riftAt = S.t + 6000;
        if (!tearNear(S, site)) { const spot = findRiftSpot(S, p); if (spot) openRift(S, spot, p, Math.max(1, Math.min(p.lvl, q.lvl + 4) - 1 - (a.ease ?? 0))); }
      }
      break;
    default:
  }
}

export function tick(S) {
  if (S.tickN % 5) return; // four times a second
  const dt = 0.25;
  for (const p of S.players.values()) {
    if (p.bot || !p.saga) continue;
    const s = p.saga;
    if (S.tickN % 20 === p.idn % 4 * 5) { // once a second
      if (refresh(S, p)) p.youDirty = true;
      let at = '';
      for (const [k, a] of s.active) {
        const q = QUEST_BY_ID[k], step = q.steps[a.step];
        if (choiceNear(S, p, q, step)) at += `${k};`;
        if (step.do === 'rift') at += tearNear(S, siteFor(S, p, q, step))?.id ?? 'r';
        if (step.do === 'kill' || step.do === 'help' || step.do === 'bring') {
          if (!a.camp || (S.tickN - (a.campT ?? 0) > 200 && near2(a.camp, p) < 40 * 40 && !a.camp.mobs.some((m) => m.alive))) { bindCamp(S, p, q, a); at += k; }
          if (step.do === 'bring') at += `${progressOf(p, step, a)},`;
        }
      }
      if (s.near !== at) { s.near = at; s.v++; p.youDirty = true; }
    }
    if (!p.alive) {
      if (!s.fell) {
        s.fell = true;
        for (const [k, a] of s.active) {
          const at = siteFor(S, p, QUEST_BY_ID[k], QUEST_BY_ID[k].steps[a.step]) ?? a.camp;
          if (at && near2(at, p) < 100 * 100) { a.ease = Math.min(12, (a.ease ?? 0) + 2); a.camp = null; touch(p); }
        }
      }
      continue;
    }
    s.fell = false;
    for (const [k, a] of [...s.active]) if (s.active.get(k) === a) tickStep(S, p, QUEST_BY_ID[k], a, dt);
    if (s.scenes.length && p.combatUntil <= S.t) {
      const n = s.scenes.shift();
      S.evTo(p, { type: 'npc', id: p.id, npc: 'saga', name: n.quest, role: n.title === n.quest ? '' : n.title, text: n.text, options: [{ id: 'bye', label: 'Go on' }] });
    }
  }
  if (S.tickN % 40 === 0) for (const [key, sc] of S.sagaScenes) if (S.t - sc.seen > IDLE_MS) {
    for (const m of sc.mobs) if (m.alive && S.ents.has(m.id)) S.despawnMob(m);
    S.sagaScenes.delete(key);
  }
}

// ---------- hooks ----------
export function kill(S, p, mob) {
  if (!p.saga || mob.k !== 'm') return;
  for (const [k, a] of [...p.saga.active]) {
    const q = QUEST_BY_ID[k], step = q.steps[a.step], oath = stepRealm(p, q, step);
    if (p.saga.active.get(k) !== a) continue;
    if (step.do === 'hunt') { if (mob.saga === sceneKey(S, p, q, a)) credit(S, p, q, a, 1); }
    else if (mob.oath !== oath) continue;
    else if (mob.wild && step.do !== 'bring') continue; // game is meat and hide, not a menace
    else if (step.do === 'kill') { if (step.what === 'any' || mob.role === step.what || mob.role !== 'common') credit(S, p, q, a, 1); }
    else if (step.do === 'help') { if (mob.role !== 'common') credit(S, p, q, a, 1); else credit(S, p, q, a, 0.34); }
    else if (step.do === 'bring') {
      let left = mob.role === 'common' ? 1 : 2; // what the camp had hoarded
      for (const [m, n] of Object.entries(step.need)) while (left > 0 && held(p, a, m) < n) { a.got[m] = (a.got[m] ?? 0) + 1; left--; touch(p); }
    }
  }
}
export function cast(S, p, ability, slot) {
  if (!p.saga || !slot) return; // the basic strike is not a technique
  for (const [k, a] of [...p.saga.active]) {
    const q = QUEST_BY_ID[k], step = q.steps[a.step];
    if (step.do !== 'cast' || near2(siteFor(S, p, q, step), p) > SITE_R.cast ** 2) continue;
    // A foreign technique may have been given up since: showing one's own then takes longer, and still serves.
    credit(S, p, q, a, step.foreign && ABILITIES_BY_OATH[p.oath].some((x) => x.id === ability.id) ? 0.5 : 1, true);
  }
}
export function deed(S, p, d) {
  if (!p.saga || (!HELP_KINDS.has(d.kind) && d.kind !== 'riftClear')) return;
  for (const [k, a] of [...p.saga.active]) {
    const q = QUEST_BY_ID[k], step = q.steps[a.step];
    if (d.kind === 'riftClear') {
      // Only the participants rewarded at this tear can close the local objective.
      if (step.do === 'rift' && near2(siteFor(S, p, q, step), d) < 150 * 150) credit(S, p, q, a, 1);
    } else if (step.do === 'help' && d.oath === stepRealm(p, q, step)) credit(S, p, q, a, 1);
    else if (step.do === 'camp' && (d.kind === 'build' || d.kind === 'restore') && near2(siteFor(S, p, q, step), { x: d.x ?? p.x, z: d.z ?? p.z }) < 60 * 60) credit(S, p, q, a, step.secs, true);
  }
}

// ---------- conversation ----------
/** Steps and offers this NPC has for the player: [{q, a?}] */
function business(S, p, npc) {
  const s = p.saga, out = [];
  for (const [k, a] of s.active) {
    const q = QUEST_BY_ID[k], step = q.steps[a.step];
    if (isFor(npc, step.npc, stepRealm(p, q, step))) out.push({ q, a, step });
  }
  for (const k of s.offers) { const q = QUEST_BY_ID[k]; if (isFor(npc, q.giver, realmOf(p, q.realm))) out.push({ q }); }
  return out;
}
export function options(S, p, npc) {
  if (!p.saga) return [];
  // The main story and running business first; never more than a hand can count.
  return business(S, p, npc).slice(0, 5).map(({ q, a, step }) => ({
    id: PREFIX + q.id, label: !a ? q.title : step.do === 'bring' ? `${q.title}: hand over what is asked for` : `${q.title}: go on`,
  }));
}
const more = (S, p, npc) => [...options(S, p, npc), { id: `${PREFIX}more`, label: 'Something else' }, { id: 'bye', label: 'Farewell' }];

/** Play one step in front of an NPC. Returns {text, options} or null when the step is not theirs or not ready. */
function play(S, p, npc, q, a) {
  const step = q.steps[a.step], ctx = contextOf(S, p);
  if (!isFor(npc, step.npc, stepRealm(p, q, step))) return null;
  if (step.do === 'talk') { const text = say(step.say, ctx); advance(S, p, q, a); return { text, options: more(S, p, npc) }; }
  if (step.do === 'choose' || step.do === 'check') return {
    text: say(step.ask, ctx),
    options: [...optionList(step, ctx).map(([k, o]) => ({ id: `${PREFIX}${q.id}:${k}`, label: o.label, hint: o.hint })), { id: 'bye', label: 'I need to think' }],
  };
  if (step.do === 'bring') {
    if (progressOf(p, step, a) < goalOf(step)) return { text: `Not yet. Still wanted: ${needList(p, step, a)}. Gather it, make it at a camp, or take it back from the creature camps. They hoard everything.`, options: more(S, p, npc) };
    const due = Object.fromEntries(Object.entries(step.need).map(([m, n]) => [m, Math.max(0, n - (a.got[m] ?? 0))]).filter(([, n]) => n > 0));
    if (Object.keys(due).length && !wilds.spend?.(p, due)) return null;
    const text = say(step.say, ctx); advance(S, p, q, a); return { text, options: more(S, p, npc) };
  }
  return null;
}
export function talk(S, p, npc) {
  if (!p.saga) return null;
  // Greeting someone who is waiting for you carries straight on. An unfinished errand never blocks the shop.
  const due = business(S, p, npc).find(({ q, a, step }) => a && (step.do !== 'bring' || progressOf(p, step, a) >= goalOf(step)) && q);
  return due ? play(S, p, npc, due.q, due.a) : null;
}
// A direct invitation to this hero's own arc at the handover. Recheck
// eligibility on selection so a stale dialogue can never restart a quest.
function homeLead(S, p, npc) {
  if (!p.alive || !p.saga || !campaignFinished(p) || npc.oath !== p.oath || npc.role !== 'oathkeeper') return null;
  const ctx = contextOf(S, p);
  return ARC_BY_OATH[p.oath].quests.find(q => !ctx.done(q.id) && !ctx.active(q.id) && offered(q, ctx));
}
export function homeOffer(S, p, npc) {
  const q = homeLead(S, p, npc);
  return q && { id: `${PREFIX}home:${q.id}`, label: `Follow ${q.title}`, hint: ARC_BY_OATH[p.oath].title };
}
export function choose(S, p, npc, option) {
  if (!p.saga || !option.startsWith(PREFIX)) return null;
  if (option === `${PREFIX}more`) return 'Yes? What else?';
  const [quest, pickd] = option.slice(PREFIX.length).split(':');
  if (quest === 'home') {
    const lead = homeLead(S, p, npc);
    if (!lead || pickd !== lead.id) return 'That invitation is no longer open.';
    const ctx = contextOf(S, p);
    begin(S, p, lead);
    p.saga.tracked = lead.id;
    const request = say(lead.offer, ctx);
    const text = lead.giver === npc.role ? request : `${nameOf(S, p.oath, lead.giver)} sent word. “${request}”`;
    S.evTo(p, { type: 'npc', id: p.id, npc: npc.id, name: npc.name, role: npc.role, text, options: [{ id: 'bye', label: 'Continue' }] });
    return true;
  }
  if (!Object.hasOwn(QUEST_BY_ID, quest)) return null;
  const q = QUEST_BY_ID[quest], a = p.saga.active.get(quest);
  let r = null;
  if (a && pickd) {
    const step = q.steps[a.step];
    if (!step.opts || !isFor(npc, step.npc, stepRealm(p, q, step)) || !optionList(step, contextOf(S, p)).some(([k]) => k === pickd)) return 'That has already been settled.';
    if (step.do === 'check') {
      const o = step.opts[pickd], text = say(o.say, contextOf(S, p));
      if (o.right) { advance(S, p, q, a); r = { text, options: more(S, p, npc) }; }
      else r = { ...play(S, p, npc, q, a), text }; // the same question again, with what was wrong about the answer
    } else r = { text: decide(S, p, q, a, step.key, pickd), options: more(S, p, npc) };
  } else if (a) r = play(S, p, npc, q, a);
  else if (!p.saga.done.has(quest) && offered(q, contextOf(S, p)) && isFor(npc, q.giver, realmOf(p, q.realm))) {
    if (pickd === 'yes') {
      begin(S, p, q);
      const b = p.saga.active.get(quest), step = q.steps[b.step];
      r = (step.do !== 'bring' && play(S, p, npc, q, b)) || { text: `Then we understand each other. ${objectiveOf(S, p, q, step, b, contextOf(S, p))}.`, options: more(S, p, npc) };
    }
    else r = { text: say(q.offer, contextOf(S, p)), options: [{ id: `${PREFIX}${q.id}:yes`, label: 'I will see to it' }, { id: `${PREFIX}more`, label: 'Not today' }] };
  }
  if (!r) return 'There is nothing more to say about that just now.';
  S.evTo(p, { type: 'npc', id: p.id, npc: npc.id, name: npc.name, role: npc.role, ...r });
  return true;
}

// ---------- messages ----------
export const messages = {
  saga(S, p, m) {
    const s = p.saga, q = Object.hasOwn(QUEST_BY_ID, m.id ?? '') ? QUEST_BY_ID[m.id] : null;
    if (!s) return;
    if (!q) return S.sysTo(p, 'No such tale is known.');
    const a = s.active.get(q.id);
    if (m.op === 'accept') {
      if (a || s.done.has(q.id)) return S.sysTo(p, a ? 'You have already agreed to that.' : 'That is behind you.');
      refresh(S, p);
      if (!s.offers.includes(q.id)) return S.sysTo(p, 'Nobody has asked that of you yet.');
      begin(S, p, q);
      return S.sysTo(p, `Begun: ${q.title}`);
    }
    if (m.op === 'track') {
      if (!a) return S.sysTo(p, 'You are not following that.');
      s.tracked = q.id; return touch(p);
    }
    if (m.op === 'choose') {
      const step = a && q.steps[a.step];
      if (step?.do !== 'choose') return S.sysTo(p, 'There is nothing to decide there now.');
      if (!p.alive || !choiceNear(S, p, q, step)) return S.sysTo(p, `Say it to ${nameOf(S, stepRealm(p, q, step), step.npc)}, face to face.`);
      const ctx = contextOf(S, p);
      if (!optionList(step, ctx).some(([k]) => k === m.option)) return S.sysTo(p, 'That is not one of the choices.');
      const npc = npcIn(S, stepRealm(p, q, step), step.npc, p);
      const text = decide(S, p, q, a, step.key, m.option);
      return S.evTo(p, { type: 'npc', id: p.id, npc: npc.id, name: npc.name, role: npc.role, text, options: more(S, p, npc) });
    }
    S.sysTo(p, 'That cannot be done with a tale.');
  },
};

// ---------- the client's view ----------
/** Which part of the story a quest belongs to, and the name that part goes by. */
const roadOf = (q) => ROADS.find((r) => r.id === q.road) ?? COMPANY.find((r) => r.id === q.road) ?? BETWEEN.find((r) => r.id === q.road);
const arcOf = (q) => (q.act ? 'main' : q.road ? (COMPANY.some((c) => c.id === q.road) ? 'company' : 'road') : q.arc ?? (q.clan ? 'clan' : 'review'));
const bookOf = (q) => (q.act ? ACT_TITLES[q.act] : q.road ? roadOf(q).title : q.arc ? ARCS.find((a) => a.id === q.arc).title : null);
export const sig = (p) => p.saga?.v ?? null;
export function view(p, S) {
  const s = p.saga;
  if (!s) return { act: 1, active: [], available: [], done: [], choices: {}, fragments: fragmentsOf(), ending: null, tracked: null };
  const ctx = contextOf(S, p);
  const actNow = s.ending ? 5 : Math.max(ctx.finished ? 2 : 1, ...[...s.active.keys(), ...s.done].map((k) => Math.min(4, QUEST_BY_ID[k].act ?? 1)));
  return {
    act: actNow,
    active: [...s.active].map(([k, a]) => {
      const q = QUEST_BY_ID[k], step = q.steps[a.step];
      return {
        id: k, title: q.title, realm: realmOf(p, q.realm), arc: arcOf(q), book: bookOf(q), lvl: q.lvl,
        step: a.step, kind: step.do, objective: objectiveOf(S, p, q, step, a, ctx), waypoint: waypointOf(S, p, q, step, a),
        progress: Math.min(goalOf(step), progressOf(p, step, a)), need: goalOf(step),
        ...(step.npc && { who: nameOf(S, stepRealm(p, q, step), step.npc), at: step.npc === ROVER ? npcIn(S, null, ROVER, p).oath : stepRealm(p, q, step) }),
        ...(choiceNear(S, p, q, step) && { choice: { text: say(step.ask, ctx), options: optionList(step, ctx).map(([o, v]) => ({ id: o, label: v.label, hint: v.hint })) } }),
      };
    }),
    available: s.offers.map((k) => {
      const q = QUEST_BY_ID[k], realm = realmOf(p, q.realm);
      const home = q.arc && realm === p.oath;
      return { id: k, title: q.title, realm, giver: nameOf(S, realm, q.giver), lvl: q.lvl, arc: arcOf(q), book: bookOf(q),
        ...(home && { home: true }), ...((home || q.giver === ROVER) && { request: say(q.offer, ctx) }) }; // he asks as he walks
    }),
    done: [...s.done], choices: { ...s.choices }, fragments: fragmentsOf(s.choices), ending: s.ending, tracked: s.tracked,
  };
}
