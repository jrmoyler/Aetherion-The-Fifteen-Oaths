// Breakable town property (shared/property.js: what stands where): any blow whose real footprint covers a piece wears it,
// cracks it, then breaks it. Damage code calls the four shapes below where a hit is resolved; nothing here targets, blocks
// or gives experience.
//
// Contract
//   entity   k 'o', pub {obj:'prop', sub, oath, stage:'whole'|'cracked'|'broken'}
//   event    {type:'prop', op:'hit'|'break'|'mend', id, sub, oath, src, el, stage, x, z}   to everyone near; src null = the town itself
//   deed     wreck {weight, detail:{text, element, defending, n}}   once per technique, for what it broke, players only
//            mend  {weight, detail:{text, own, beast}}              to every hand that helped, once the piece is whole
//   mending  {t:'interact', id} beside a damaged piece: one round per stage, each paid in materials or MEND_COINS
import { OATH_BY_ID } from '../oaths.js';
import { MATERIALS } from '../crafting.js';
import { PROPERTY, TOWN_STOCK, MEND_COINS, bite, propertyOf } from '../property.js';
import { SAFE_RADIUS } from './world.js';
import { segDist2, q2, clamp } from './util.js';
import { creditOf, hostile } from './combat.js';
import { allow, lacking, makeObject, spend } from './wilds.js';
import { touched } from './meetings.js'; // answering matter out in the country
import { struck } from './rites.js'; // what a keeper leans on

export const id = 'property';
/** The town sets a piece right itself when nobody has touched it for this long. */
export const TOWN_REPAIR_MS = 600000;
const REACH = 3.4, DEFENCE = 35, GUARD = 6000;
/** One technique is one deed: its breaks are gathered until it has been quiet this long, or has gone on this long. */
const QUIET = 700, LONGEST = 2600;

export function init(S) {
  const towns = [];
  for (const oath of Object.keys(TOWN_STOCK)) {
    const [x, z] = OATH_BY_ID[oath].center;
    towns.push({ oath, x, z, list: propertyOf(oath).map((p) => stand(S, p)) });
  }
  S.property = { towns, worn: new Set(), acts: new Map(), guard: new Map() };
}
function stand(S, p) {
  const e = makeObject(S, { id: p.id, name: p.name, oath: p.oath, x: p.x, y: p.y, z: p.z, ry: p.ry, radius: PROPERTY[p.sub].r, pub: { obj: 'prop', sub: p.sub, oath: p.oath, stage: 'whole' } });
  return Object.assign(e, { wear: 0, touched: 0, beast: false, breaker: null, hands: null });
}
/** A town gains a piece (gifts.js). It breaks and is mended like any other. */
export function raise(S, piece) {
  const town = S.property.towns.find((t) => t.oath === piece.oath);
  if (!town || S.ents.has(piece.id)) return null;
  const e = stand(S, piece); town.list.push(e); return e;
}
export function leave(S, p) { S.property.acts.delete(p.id); S.property.guard.delete(p.id); }

const stageOf = (e, def) => (e.wear >= def.blows ? 'broken' : e.wear >= def.blows * .5 ? 'cracked' : 'whole');
const realm = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const say = (S, op, e, src, el) => S.ev({ type: 'prop', op, id: e.id, sub: e.pub.sub, oath: e.oath, src: src?.id ?? null, el: el ?? null, stage: e.pub.stage, x: q2(e.x), z: q2(e.z) }, e.x, e.z);

/**
 * Everything `covers(e, half)` within `reach` of (x, z) takes a blow of `force` (a basic strike is about .7, a heavy
 * technique 2 to 4, an ultimate 5). `once` is a Set for blows that sweep over several ticks.
 */
export function smash(S, src, x, z, reach, force, element, covers, tag, once) {
  const P = S.property;
  if (!(force > 0)) return;
  touched(S, src, x, z, reach, element, covers, tag); struck(S, src, x, z, reach, force, covers);
  if (!P) return;
  S.warBlow?.(src, x, z, reach, force, covers, once); // a gate under siege (wars.js) takes the same blows
  for (const town of P.towns) {
    const span = SAFE_RADIUS + reach;
    if ((town.x - x) ** 2 + (town.z - z) ** 2 > span * span) continue;
    const by = creditOf(S, src);
    if (by?.bot) return;
    for (const e of town.list) {
      const half = e.radius * .8, r = reach + half;
      if (e.pub.stage === 'broken' || (e.spare > S.t && by?.id === e.spareOf) || (e.x - x) ** 2 + (e.z - z) ** 2 > r * r || once?.has(e.id) || !covers(e, half)) continue;
      once?.add(e.id);
      hurt(S, e, by, force, element, tag);
    }
    return;
  }
}
const everywhere = () => true;
/** A circle. */
export const blast = (S, src, x, z, r, force, element, tag, once) => smash(S, src, x, z, r, force, element, everywhere, tag, once);
/** A corridor `half` metres to each side of a segment. */
export const sweep = (S, src, x0, z0, x1, z1, half, force, element, tag, once) =>
  smash(S, src, (x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + half, force, element, (e, pad) => segDist2(e.x, e.z, x0, z0, x1, z1) <= (half + pad) ** 2, tag, once);
/** A fan before `at`, facing d; `cos` of its half angle. */
export const fan = (S, src, at, d, reach, cos, force, element, tag) =>
  smash(S, src, at.x, at.z, reach, force, element, (e, pad) => {
    const dx = e.x - at.x, dz = e.z - at.z, l = Math.hypot(dx, dz);
    return l < pad + .8 || (dx * d.x + dz * d.z) / l >= cos;
  }, tag);
/** What a blow is worth against timber and stone. Players: by the technique's own damage; beasts: by their standing, whatever their level. */
export const forceOf = (src, amount) => !src || src.k === 'm' ? { boss: 3.5, elite: 2.2 }[src?.role ?? 'boss'] ?? 1 : clamp(amount / 14, .5, 4.5);

function hurt(S, e, by, force, element, tag) {
  const def = PROPERTY[e.pub.sub], was = e.pub.stage, player = by?.k === 'p' ? by : null;
  e.wear = Math.min(def.blows, e.wear + force * bite(def.mat, element));
  e.touched = S.t; e.hands = null;
  S.property.worn.add(e);
  const now = stageOf(e, def);
  if (now !== was) { e.pub.stage = now; e.beast = !player; e.breaker = player?.id ?? null; S.republish(e); }
  if (now === 'broken') {
    say(S, 'break', e, by, element);
    if (player) blame(S, player, e, def, element, tag);
  } else if (now !== was || !(S.t - e.saidAt < 250)) { e.saidAt = S.t; say(S, 'hit', e, by, element); }
}

function blame(S, p, e, def, element, tag) {
  const acts = S.property.acts;
  let a = acts.get(p.id);
  if (a && (a.tag !== tag || a.oath !== e.oath)) { settle(S, p, a); a = null; }
  if (!a) acts.set(p.id, a = { tag, oath: e.oath, t0: S.t, n: 0, weight: 0, worst: null, top: 0, element: element ?? null, defending: false, x: e.x, z: e.z });
  a.at = S.t; a.n++; a.weight += def.weight;
  if (def.weight > a.top) { a.top = def.weight; a.worst = e.name; a.x = e.x; a.z = e.z; }
  a.defending ||= threatened(S, p, e) || S.t - (S.property.guard.get(p.id) ?? -Infinity) < GUARD;
}
const threatened = (S, p, at) => S.grid.any(at.x, at.z, DEFENCE, (o) => o.alive && o.k === 'm' && !o.wild && hostile(p, o));
function settle(S, p, a) {
  S.property.acts.delete(p.id);
  const more = a.n > 2 ? ` and ${a.n - 1} other things` : a.n === 2 ? ' and one other thing' : '';
  S.deed(p, { kind: 'wreck', oath: a.oath, x: a.x, z: a.z, weight: Math.min(5, a.weight), detail: { text: `You broke the ${a.worst}${more} in ${realm(a.oath)}.`, element: a.element, defending: a.defending, n: a.n } });
}

export function interact(S, p, eid) {
  const e = S.ents.get(eid);
  if (e?.pub?.obj !== 'prop') return false;
  if (!allow(S, p)) return true;
  if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 > (REACH + e.radius) ** 2) { S.sysTo(p, 'Too far away.'); return true; }
  const def = PROPERTY[e.pub.sub];
  if (e.pub.stage === 'whole') { S.sysTo(p, `The ${e.name} needs no mending.`); return true; }
  if (p.wilds && !lacking(p, def.mend)) spend(p, def.mend);
  else if (p.gold >= MEND_COINS) { p.gold -= MEND_COINS; p.youDirty = true; p.saveDirty = true; }
  else { S.sysTo(p, `To mend the ${e.name}, bring ${costText(def.mend)} or ${MEND_COINS} coins. Left alone, the town will see to it.`); return true; }
  return mendRound(S, p, e);
}
/** One round of mending, already paid for: in stock, in coins, or by a technique (arts.js). */
export function mendRound(S, p, e) {
  const def = PROPERTY[e.pub.sub];
  e.hands ??= new Map();
  const twice = p.company?.handy && e.pub.stage === 'broken'; // taught at Una Brin's school: raised and made sound in one go
  e.hands.set(p.id, (e.hands.get(p.id) ?? 0) + (twice ? 2 : 1));
  e.touched = S.t;
  e.pub.stage = e.pub.stage === 'broken' && !twice ? 'cracked' : 'whole';
  e.wear = e.pub.stage === 'cracked' ? def.blows * .5 : 0;
  S.republish(e);
  say(S, 'mend', e, p);
  if (e.pub.stage === 'cracked') { S.sysTo(p, `The ${e.name} stands again. Once more to make it sound.`); return true; }
  for (const [pid, rounds] of e.hands) {
    const h = S.players.get(pid), own = e.breaker === pid;
    if (h) S.deed(h, { kind: 'mend', oath: e.oath, x: e.x, z: e.z, weight: def.weight * rounds * .5 * (e.beast ? 1.5 : own ? .5 : 1), detail: { text: `You mended the ${e.name} in ${realm(e.oath)}.`, own, beast: e.beast } });
  }
  whole(S, e);
  return true;
}
const costText = (cost) => Object.entries(cost).map(([m, n]) => `${n} ${MATERIALS[m].name.toLowerCase()}`).join(' and ');
function whole(S, e) { e.wear = 0; e.beast = false; e.breaker = null; e.hands = null; e.art = false; S.property.worn.delete(e); }

export function tick(S) {
  const P = S.property;
  for (const [pid, a] of P.acts) {
    if (S.t - a.at < QUIET && S.t - a.t0 < LONGEST) continue;
    const p = S.players.get(pid);
    if (p) settle(S, p, a); else P.acts.delete(pid);
  }
  // The blow that fells the last raider may bring a stall down a moment later: that is still a defence.
  if (S.tickN % 5 === 0) for (const p of S.players.values()) if (!p.bot && P.towns.some((t) => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < SAFE_RADIUS * SAFE_RADIUS) && threatened(S, p, p)) P.guard.set(p.id, S.t);
  if (S.tickN % 20) return;
  for (const e of P.worn) {
    if (S.t - e.touched < TOWN_REPAIR_MS) continue;
    const seen = e.pub.stage !== 'whole';
    e.pub.stage = 'whole'; whole(S, e);
    if (seen) { S.republish(e); say(S, 'mend', e, null); }
  }
}
