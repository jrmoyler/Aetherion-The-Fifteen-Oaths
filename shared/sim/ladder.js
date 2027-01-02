// What the unlock table (shared/unlocks.js) promises and no older system already keeps: the familiar, the night watch, the
// old camp, and how far up the ladder a traveller has been shown. The camp pieces it opens are raised by sim/camp.js.
//
//   you.ladder   {told, familiar: {home, oath}, found, watch, standing: null | {wave, waves}, watchAt}
//   client -> { t:'ladder', op:'seen' }                            the card for everything up to this level was shown
//             { t:'ladder', op:'familiar', option:'home'|'walk' }  send it home, or call it
//             { t:'ladder', op:'familiar', option:'shape', oath }  its shape, from level 24: a realm whose shrine is attuned
//             { t:'ladder', op:'watch', id }                       keep the watch at a camp of one's own, from level 18
//
// Everything is decided by the level as it stands, so nothing here can be taken back and an old save is owed nothing.
import { MAX_LEVEL, OATH_BY_ID, xpForLevel } from '../oaths.js';
import { CREATURES, CREATURE_BY_ID, petModel } from '../creatures.js';
import { opens } from '../unlocks.js';
import { MATERIALS } from '../crafting.js';
import { atHand } from './camp.js';
import { allow, give, makeObject, openGround } from './wilds.js';
import { createMob, engage } from './mobs.js';
import { makeRng } from './util.js';

export const id = 'ladder';
const near2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const touch = (p) => { p.ladder.v++; p.youDirty = true; p.saveDirty = true; };

/** Far from every road and sanctuary, on level ground (held to both by the test). Nobody raised it and nobody can strike it. */
export const OLD_CAMP = Object.freeze({ x: -2112, z: -432, ry: 0.6, find: 14 });
const OLD_PARTS = ['fire', 'shelter', 'rack', 'bench'];

export const WATCH = Object.freeze({
  again: 600000, leash: 50, lone: 8000, breath: 6000, ring: 22, // ms, m
  waves: Object.freeze([['common', 'common'], ['common', 'common', 'veteran'], ['veteran', 'veteran', 'common']]),
  pay: Object.freeze({ ore: 3, hide: 3, bone: 2, raw: 2 }),
});

export function init(S) {
  S.ladder = { rng: makeRng((S.seed ^ 0x1add) >>> 0) }; // its own dice: no other system's stream moves for it
  const oath = S.regionOf(OLD_CAMP.x, OLD_CAMP.z), rec = { id: 'old-camp', x: OLD_CAMP.x, z: OLD_CAMP.z, ry: OLD_CAMP.ry, oath, parts: OLD_PARTS };
  const e = makeObject(S, { id: 'old-camp', name: 'The Old Camp', oath, x: rec.x, z: rec.z, ry: rec.ry, radius: 2, pub: oldPub(oath, false) });
  S.oldCamp = { owner: 'world', rec, e, foundry: null, lit: false };
}
const oldPub = (oath, lit) => ({ obj: 'camp', sub: 'camp', oath, stage: lit ? 5 : 1, owner: 'world', parts: lit ? [...OLD_PARTS] : OLD_PARTS.slice(1) });

export function join(S, p, saved) {
  const s = obj(obj(saved).ladder), f = obj(s.familiar), n = (v, max) => (Number.isInteger(v) && v > 0 ? Math.min(v, max) : 0);
  // A new hero has nothing to be told; a save older than the ladder is told once of all it holds (told 0).
  p.ladder = {
    v: 0, told: saved ? Math.min(n(s.told, MAX_LEVEL), p.lvl) : p.lvl, found: s.found === true, watch: n(s.watch, 999),
    home: f.home === true, oath: OATH_BY_ID[f.oath] ? f.oath : null, pet: null, stillAt: S.t, stand: null, again: n(s.again, WATCH.again), coldAt: 0,
  };
  p.ladder.watchAt = S.t + p.ladder.again; // what was left of the quiet when they went
}
export const save = (p) => { const l = p.ladder; return { told: l.told, found: l.found, watch: l.watch, again: l.again, familiar: { home: l.home, oath: l.oath } }; };
export function leave(S, p) { dismiss(S, p); quit(S, p); }
export const sig = (p) => String(p.ladder.v);
export function view(p) {
  const l = p.ladder;
  return { told: l.told, found: l.found, watch: l.watch, watchAt: l.watchAt, familiar: { home: l.home, oath: l.oath }, standing: l.stand ? { wave: l.stand.wave, waves: WATCH.waves.length } : null };
}

// ---------------------------------------------------------------------------------------------- the familiar
/** Its body and size for a level: small when it joins, taller once grown. */
export function familiarOf(p) {
  const o = OATH_BY_ID[opens('shapes', p.lvl) && p.ladder.oath && p.discovered.has(p.ladder.oath) ? p.ladder.oath : p.oath];
  return { model: petModel({ element: o.element }, o.id)[0], element: o.element, oath: o.id, sc: opens('grown', p.lvl) ? 0.5 : 0.34 };
}
function dismiss(S, p) { const e = p.ladder?.pet; if (e && S.ents.has(e.id)) S.despawnMob(e); if (p.ladder) p.ladder.pet = null; }
/** A little behind and to the right, where the camera behind a traveller can see it. */
const beside = (p, back = 1.1, side = 1.5) => [p.x - Math.sin(p.ry) * back - Math.cos(p.ry) * side, p.z - Math.cos(p.ry) * back + Math.sin(p.ry) * side];
function call(S, p) {
  const f = familiarOf(p), [x, z] = beside(p);
  const def = CREATURE_BY_ID[f.model];
  // A creature in form only. Team 0: nobody's foe, so no blow, bolt or sight ever finds it, and it is on no fighter's list, and it is not one of the pets a technique calls.
  const e = {
    id: `fam-${p.id}`, k: 'm', team: 0, own: p.id, ownerEnt: p, name: `${p.name}'s familiar`, oath: f.oath, cls: null, model: f.model, def, role: 'pet',
    pub: { sc: f.sc, familiar: true }, lvl: p.lvl, element: f.element, x, y: S.groundY(x, z), z, ry: p.ry, anim: 'idle', hp: 1, mhp: 1, alive: true, st: [], fxVer: 0,
    tgt: null, radius: 0.3, headY: 0.7, invuln: true, inert: true, threat: new Map(), credit: new Map(), combatUntil: 0, stunImmune: 0, key: JSON.stringify(f),
  };
  S.addEnt(e);
  p.ladder.pet = e;
}
/** Wherever a small creature has no business being, it waits out of sight. */
const away = (S, p) => p.ladder.home || !p.alive || p.mount || p.duel || (p.hov ?? 0) > 1.5 || !opens('familiar', p.lvl) || (!S.inSafe(p.x, p.z) && openGround(p.x, p.z, 6) == null); // 6: a hillside is fine, a cliff, lava or deep water is not
function follow(S, p, dt) {
  const l = p.ladder, e = l.pet;
  if (S.tickN % 10 === p.idn % 10) {
    const moved = l.x == null || Math.hypot(p.x - l.x, p.z - l.z) > 0.4;
    l.x = p.x; l.z = p.z;
    if (moved || p.combatUntil > S.t) { l.stillAt = S.t; l.nose = null; }
    if (away(S, p)) { if (e) dismiss(S, p); return; }
    if (!e) return call(S, p);
    if (e.key !== JSON.stringify(familiarOf(p))) { dismiss(S, p); return call(S, p); } // grown, or given another shape
    // Grown, it walks to what its traveller could gather while they stand and look about.
    if (!l.nose && S.t - l.stillAt > 2500 && opens('grown', p.lvl) && !S.inSafe(p.x, p.z)) {
      let bd = 20 * 20;
      for (const n of S.wilds.nodes) if (n.uses > 0) { const d = near2(n, p); if (d < bd && d > 9) { bd = d; l.nose = n; } }
    }
  }
  if (!e || l.home) return;
  let [gx, gz] = p.combatUntil > S.t ? beside(p, 5, 1) : beside(p);
  if (l.nose) { const n = l.nose, d = Math.hypot(n.x - p.x, n.z - p.z) || 1; gx = n.x + (p.x - n.x) / d * 1.4; gz = n.z + (p.z - n.z) / d * 1.4; }
  const dx = gx - e.x, dz = gz - e.z, d = Math.hypot(dx, dz);
  if (d > 30) { e.x = gx; e.z = gz; } else if (d > (e.anim === 'idle' ? 1.6 : 0.35)) {
    const step = Math.min(d, Math.min(15, 2.5 + d * 1.6) * dt);
    e.x += dx / d * step; e.z += dz / d * step; e.ry = Math.atan2(dx, dz); e.anim = step / dt > 3.4 ? 'run' : 'walk';
  } else { if (e.anim !== 'idle') e.anim = 'idle'; if (l.nose) e.ry = Math.atan2(l.nose.x - e.x, l.nose.z - e.z); return; }
  e.y = S.groundY(e.x, e.z);
  S.grid.move(e);
}

// ---------------------------------------------------------------------------------------------- the night watch
function quit(S, p) { const w = p.ladder?.stand; if (!w) return; for (const m of w.mobs) if (m.alive && S.ents.has(m.id)) S.despawnMob(m); p.ladder.stand = null; touch(p); }
/** Why no watch can be kept here and now, or null. */
export function watchRefusal(S, p, cid) {
  if (!opens('watch', p.lvl)) return 'Nobody would trust you with a night watch yet.';
  if (p.ladder.stand) return 'You are keeping the watch already.';
  if (!p.alive || p.trade || p.duel || p.mount || p.casting) return 'This is not the moment.';
  if (p.combatUntil > S.t) return 'Not while blades are drawn.';
  const site = atHand(S, p).find((c) => c.owner === p.id && (!cid || c.rec.id === cid));
  if (!site) return 'Stand at a camp of your own.';
  if (!site.rec.parts.includes('fire')) return 'There is no fire here to keep.';
  if (S.t < p.ladder.watchAt) return `The dark is quiet for now. Ask again in ${Math.ceil((p.ladder.watchAt - S.t) / 60000)} min.`;
  return null;
}
function begin(S, p, cid) {
  const no = watchRefusal(S, p, cid);
  if (no) return S.sysTo(p, no);
  const { rec } = atHand(S, p).find((c) => c.owner === p.id && (!cid || c.rec.id === cid));
  p.ladder.stand = { at: { x: rec.x, z: rec.z }, oath: rec.oath, wave: 0, next: S.t + 4000, mobs: [], seen: S.t };
  touch(p);
  S.sysTo(p, 'You feed the fire and turn your back to it. Three waves. Stay close.');
}
function stand(S, p) {
  const w = p.ladder.stand;
  if (near2(p, w.at) < WATCH.leash ** 2) w.seen = S.t;
  if (!p.alive || S.t - w.seen > WATCH.lone) { const fell = !p.alive; quit(S, p); p.ladder.watchAt = S.t + WATCH.again / 5; return S.sysTo(p, fell ? 'The fire burns low. Nothing was taken but the night.' : 'You left the fire, and the watch is over.'); }
  w.mobs = w.mobs.filter((m) => m.alive && S.ents.has(m.id));
  if (w.mobs.length) { w.next = S.t + WATCH.breath; return; }
  if (S.t < w.next) return;
  if (w.wave >= WATCH.waves.length) {
    const pay = Object.entries(WATCH.pay).map(([m, n]) => [m === 'raw' ? `raw-${OATH_BY_ID[w.oath].index}` : m, n]);
    const got = pay.map(([m, n]) => [m, give(S, p, m, n)]).filter(([, n]) => n);
    p.ladder.watch++; p.ladder.stand = null; p.ladder.watchAt = S.t + WATCH.again; touch(p);
    S.evTo(p, { type: 'loot', id: p.id, gold: 0, items: got.map(([m, n]) => ({ id: m, name: MATERIALS[m].name, rarity: 'common', qty: n, key: m, kind: 'material' })) });
    S.evTo(p, { type: 'watch', id: p.id, n: p.ladder.watch, pay: Object.fromEntries(got) });
    return S.sysTo(p, 'Morning. The fire is still yours, and they left things behind.');
  }
  const roles = WATCH.waves[w.wave], turn = S.ladder.rng() * Math.PI * 2;
  roles.forEach((role, i) => {
    let at = null;
    for (let k = 0; k < 8 && !at; k++) { const a = turn + i * 0.5 + k * 0.8, x = w.at.x + Math.sin(a) * WATCH.ring, z = w.at.z + Math.cos(a) * WATCH.ring; if (openGround(x, z, 3) != null) at = { x, z }; }
    at ??= { x: w.at.x + Math.sin(turn + i) * 8, z: w.at.z + Math.cos(turn + i) * 8 };
    const m = createMob(S, CREATURES.find((c) => c.oath === w.oath && c.role === role).id, at.x, at.z, Math.max(1, p.lvl - 1), {
      hpMul: 0.8, fields: { temp: true, respawnMs: 0, leash: 70, scope: { company: p.party ?? p.id } },
    });
    m.home = { ...w.at };
    w.mobs.push(m); engage(S, m, p);
  });
  w.wave++; touch(p);
  S.sysTo(p, ['Eyes at the edge of the light.', 'More of them, and something heavier behind.', 'The last of the dark comes all at once.'][w.wave - 1]);
}

// ---------------------------------------------------------------------------------------------- hooks
export const messages = {
  ladder(S, p, m) {
    if (!allow(S, p)) return;
    const l = p.ladder;
    if (m.op === 'seen') { if (l.told !== p.lvl) { l.told = p.lvl; touch(p); } return; }
    if (m.op === 'watch') return begin(S, p, m.id);
    if (m.op !== 'familiar') return S.sysTo(p, 'You consider it, and do nothing.');
    if (!opens('familiar', p.lvl)) return S.sysTo(p, 'Nothing answers yet.');
    if (m.option === 'shape') {
      if (!opens('shapes', p.lvl)) return S.sysTo(p, 'It knows only the one shape so far.');
      if (m.oath !== p.oath && !p.discovered.has(m.oath)) return S.sysTo(p, 'Attune the shrine of that realm first.');
      l.oath = m.oath === p.oath ? null : m.oath; l.home = false;
    } else if (m.option === 'home' || m.option === 'walk') l.home = m.option === 'home';
    else return;
    if (l.home) dismiss(S, p);
    touch(p);
  },
};

/** Offline helper for checks: /level N earns what is missing, by the same road as any other experience. */
export function command(S, p, cmd, rest) {
  if (cmd !== 'level') return false;
  const to = Math.min(MAX_LEVEL, Math.floor(Number(rest)) || 0);
  for (let guard = 0; p.lvl < to && guard < MAX_LEVEL; guard++) S.giveXp(p, xpForLevel(p.lvl) - p.xp);
  return true;
}

export function tick(S, dt) {
  for (const p of S.players.values()) {
    if (p.bot || !p.ladder) continue;
    follow(S, p, dt);
    if (p.ladder.stand && S.tickN % 5 === 0) stand(S, p);
  }
  if (S.tickN % 20) return;
  const old = S.oldCamp; let lit = false;
  for (const p of S.players.values()) {
    const l = p.ladder; if (p.bot || !l) continue;
    l.again = Math.round(Math.max(0, l.watchAt - S.t));
    if (p.alive && near2(p, OLD_CAMP) < OLD_CAMP.find ** 2) {
      if (!l.found && opens('old-camp', p.lvl)) {
        l.found = true; touch(p);
        S.evTo(p, { type: 'found', id: p.id, place: 'old-camp' });
        S.sysTo(p, 'The ash takes light under your hand. Sleep, cook and work here as if it were yours.');
      } else if (!l.found && S.t >= l.coldAt) { l.coldAt = S.t + 120000; S.sysTo(p, 'A ring of cold stones, older than the Oaths. It will not light for you yet.'); }
    }
    lit ||= l.found;
  }
  if (lit !== old.lit) { old.lit = lit; old.e.pub = oldPub(old.rec.oath, lit); S.republish(old.e); }
}
