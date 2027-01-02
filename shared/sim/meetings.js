// Elements that meet (../meetings.js): fifteen kinds of answering matter stand by the camps of every realm. A technique of any
// element that covers a piece wakes it once, whoever aimed at what: the piece answers for a few seconds within four metres,
// rests, and is ready again. Nothing else in the world reacts, and no dice are rolled.
//
//   entity  k 'o', pub {obj:'matter', sub, oath, stage:'ready'|'met'|'spent', el, kind}
//   event   {type:'meet', id, sub, by, el, kind, first, x, z}; {type:'meet', op:'stop', id, x, z} when a screen takes a bolt
//   state   p.meetings = {met: Set of codes}; you.meetings = {met:[...]}
// Guards kept from the canon: only foes of the striker are hindered (friends, townsfolk and strangers never); the hold and the
// stop go through applyStatus and its shared ceiling; movement goes through the knock budget; one answer never starts another.
import { homeGround } from '../home-ground.js';
import { OATHS } from '../oaths.js';
import { roadInfo } from '../terrain.js';
import { onApproach } from '../road-approaches.js';
import { inWard } from '../ward-plan.js';
import { ABILITY_BY_ID } from '../abilities.js';
import { MATTER, MEET, answer, code, indexOf } from '../meetings.js';
import { STATUSES } from './data.js';
import { applyStatus, creditOf, hasStatus, heal, hostile, removeStatus, TEAM_PLAYER } from './combat.js';
import { knock } from './combat-knock.js';
import { makeObject, openGround } from './wilds.js';
import { SAFE_RADIUS } from './world.js';
import { makeRng, segDist2, q2 } from './util.js';

export const id = 'meetings';
const HARM = new Set(['dot', 'slow', 'root', 'stun', 'weaken', 'expose', 'sunder']);
const AT_ONCE = 'HTPU';

export function init(S) {
  S.meetings = { all: [], live: new Set(), screens: [] };
  for (const o of OATHS) {
    const [cx, cz] = o.center, rng = makeRng(S.seed * 131 + o.index * 2003);
    const camps = S.camps.filter((c) => c.oath === o.id && !c.storyEncounter).map((c) => [Math.hypot(c.x - cx, c.z - cz), c]).sort((a, b) => a[0] - b[0]).slice(0, 15);
    camps.forEach(([d, c], k) => {
      const m = MATTER[(o.index - 1 + k * 4) % 15], home = Math.atan2(cx - c.x, cz - c.z);
      // On the side a hero comes from, so the fight can be led to it.
      for (let t = 0; t < 160; t++) {
        const a = home + (rng() - .5) * (1 + t * .14), r = 8.5 + rng() * (4 + Math.max(0, t - 40) * .07), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, y = openGround(x, z, 1.5);
        if (y != null && steep(S, x, z, y, t < 90 ? 1.3 : 1.8)) continue; // level enough to fight on and to be seen from
        if (y == null || homeGround(x, z, 2) || S.places?.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 18 * 18) || roadInfo(x, z).d < 6 || onApproach(x, z) || inWard(x, z) || Math.hypot(x - cx, z - cz) < SAFE_RADIUS + 6 || S.wilds?.nodes.some((n) => (n.x - x) ** 2 + (n.z - z) ** 2 < 36)) continue;
        put(S, m, o.id, x, z, y, a + Math.PI, `mx-${o.id.slice(5)}-${k}`); break;
      }
    });
  }
}
/** Ground that climbs or drops more than `most` within four metres. */
const steep = (S, x, z, y, most) => { for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r = k % 2 ? 2 : 4; if (Math.abs(S.groundY(x + Math.sin(a) * r, z + Math.cos(a) * r) - y) > most) return true; } return false; };
export function put(S, m, oath, x, z, y, ry = 0, name = S.nextId('mx')) {
  const e = makeObject(S, { id: name, name: m.name, oath, x, y, z, ry, radius: m.r, pub: { obj: 'matter', sub: m.sub, oath, stage: 'ready' } });
  Object.assign(e, { matter: m.i, until: 0, next: 0, by: null, kind: null, got: null });
  S.meetings.all.push(e);
  return e;
}

export function join(S, p, saved) {
  const met = new Set(), raw = saved?.meetings?.met;
  if (Array.isArray(raw)) for (const n of raw.slice(0, 400)) if (Number.isInteger(n) && n >= 0 && n < 225) met.add(n);
  p.meetings = { met };
}
export const save = (p) => ({ v: 1, met: [...p.meetings.met] });
export const sig = (p) => p.meetings?.met.size ?? '';
export const view = (p) => (p.meetings ? { met: [...p.meetings.met] } : null);

/** A technique, never a basic strike: waking a piece is something a hero means to do. */
const meant = (tag) => typeof tag === 'string' && !!tag && ABILITY_BY_ID[tag]?.kind !== 'basic' && !tag.startsWith('basic') && !tag.startsWith('status/') && !tag.startsWith('pet/');

/** Called for every resolved blow (property.js `smash`): which pieces does it cover? */
export function touched(S, src, x, z, reach, element, covers, tag) {
  const M = S.meetings, i = M ? indexOf(element) : -1;
  if (i < 0 || !src) return;
  const p = creditOf(S, src);
  if (p?.k !== 'p' || p.bot || !p.meetings || !meant(tag)) return;
  S.grid.any(x, z, reach + 1.2, (e) => {
    if (e.matter == null || e.pub.stage !== 'ready') return false;
    const half = e.radius * .8, r = reach + half;
    if ((e.x - x) ** 2 + (e.z - z) ** 2 <= r * r && covers(e, half)) wake(S, p, e, i);
    return false;
  });
}

const near = (e, o, r = MEET.r) => (o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= (r + (o.radius ?? .5)) ** 2 && Math.abs((o.y ?? e.y) - e.y) < 5;
const foes = (S, p, e) => S.grid.query(e.x, e.z, MEET.r + 3, [], (o) => o.alive && (o.k === 'm' || o.k === 'p') && near(e, o) && hostile(p, o));
/** Friends: the striker, and any hero the striker cannot harm. The vow bowl serves only the one who gave to it. */
const friends = (S, p, e) => S.pgrid.query(e.x, e.z, MEET.r + 2, [], (o) => o.alive && o.k === 'p' && near(e, o) && (o === p || (e.pub.sub !== 'bowl' && !hostile(p, o))));

function wake(S, p, e, i) {
  const kind = answer(i, e.matter), first = !p.meetings.met.has(code(i, e.matter));
  e.kind = kind; e.by = p.id; e.got = new Set(); e.next = S.t;
  e.until = S.t + (AT_ONCE.includes(kind) ? MEET.brief : MEET.life);
  Object.assign(e.pub, { stage: 'met', el: i, kind });
  S.meetings.live.add(e); if (kind === 'S') S.meetings.screens.push(e);
  S.republish(e);
  if (i === 11) { p.hp = Math.max(1, p.hp - Math.round(p.mhp * MEET.toll)); p.youDirty = true; } // Blood is spent, never borrowed: their own, and never the last of it
  if (first) { p.meetings.met.add(code(i, e.matter)); p.youDirty = true; p.saveDirty = true; }
  S.ev({ type: 'meet', id: e.id, sub: e.pub.sub, by: p.id, el: i, kind, first, x: q2(e.x), z: q2(e.z) }, e.x, e.z);
  if (AT_ONCE.includes(kind)) for (const o of foes(S, p, e)) {
    if (kind === 'H') applyStatus(S, o, 'root', MEET.hold, 1, p);
    else if (kind === 'T') applyStatus(S, o, 'stun', MEET.stop, 1, p);
    else if (o.k === 'm') { // heroes are never thrown about by a piece of furniture
      const d = Math.hypot(o.x - e.x, o.z - e.z);
      knock(S, kind === 'P' ? e : { x: 2 * o.x - e.x, z: 2 * o.z - e.z }, o, 0, kind === 'P' ? MEET.shove : Math.max(0, Math.min(MEET.shove, d - 1.4)));
    }
  }
}

function once(S, p, e) {
  const k = e.kind;
  if (k === 'L') { for (const o of foes(S, p, e)) applyStatus(S, o, 'slow', .8, MEET.slow, p); return; }
  if (k === 'K') { for (const o of foes(S, p, e)) if (!e.got.has(o.id)) { e.got.add(o.id); applyStatus(S, o, 'weaken', 4, MEET.weaken, p); } return; }
  if (k === 'S' || AT_ONCE.includes(k)) return;
  for (const o of friends(S, p, e)) {
    if (k === 'M') { heal(S, p, o, o.mhp * MEET.mend); continue; }
    if (e.got.has(o.id)) continue;
    e.got.add(o.id);
    if (k === 'Q') applyStatus(S, o, 'haste', 4, MEET.haste, p);
    else if (k === 'G') o.mp = Math.min(o.mmp, o.mp + o.mmp * MEET.power);
    else if (k === 'C') { for (const s of [...o.st]) if (HARM.has(STATUSES[s.id]?.kind)) removeStatus(S, o, s.id); }
    else if (k === 'W') { applyStatus(S, o, 'shield', 6, MEET.ward, p); const s = hasStatus(o, 'shield'); if (s) s.pool = Math.max(s.pool || 0, Math.round(o.mhp * MEET.ward)); }
    else if (k === 'D' && o.cds) for (let n = 1; n < o.cds.length; n++) o.cds[n] = Math.max(S.t, o.cds[n] - MEET.sooner);
    o.youDirty = true;
  }
}

export function tick(S) {
  const M = S.meetings;
  for (const e of M.live) {
    if (e.pub.stage === 'met') {
      const p = S.players.get(e.by);
      if (S.t >= e.until || !p) { // the striker may leave; what they woke leaves with them
        e.pub.stage = 'spent'; e.until = S.t + MEET.rest; e.by = null; e.got = null; delete e.pub.el; delete e.pub.kind;
        const i = M.screens.indexOf(e); if (i >= 0) M.screens.splice(i, 1);
        S.republish(e);
      } else if (S.t >= e.next) { e.next = S.t + 500; once(S, p, e); }
    } else if (S.t >= e.until) { e.pub.stage = 'ready'; M.live.delete(e); S.republish(e); }
  }
}

/** Does a raised screen stop this bolt on its way from a to b? One loosed from inside it gets out: step through, and it is no screen. */
export function screened(S, src, it, ax, az, bx, bz) {
  for (const e of S.meetings?.screens ?? []) {
    const p = S.players.get(e.by), r = MEET.screen;
    if (!p || (src ? !hostile(src, p) : it.team === TEAM_PLAYER) || (ax - e.x) ** 2 + (az - e.z) ** 2 <= r * r || segDist2(e.x, e.z, ax, az, bx, bz) > r * r) continue;
    S.ev({ type: 'meet', op: 'stop', id: e.id, x: q2(e.x), z: q2(e.z) }, e.x, e.z);
    return true;
  }
  return false;
}

/** Offline only, for looking at them: `/meet <piece>` sets one before you. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'meet') return false;
  const m = MATTER.find((k) => k.sub === rest) ?? MATTER[p.oath.slice(5) - 1], x = p.x + Math.sin(p.ry) * 5, z = p.z + Math.cos(p.ry) * 5;
  put(S, m, S.regionOf(x, z), x, z, S.groundY(x, z), p.ry + Math.PI);
  return true;
}
