// Pure rules for the long story: how a condition is read, how a line of dialogue picks its variant, and the
// small constructors the quest files are written with. No simulation state lives here.
//
// ctx = {lvl, oath, done(id), choices, standing(oath), rank (index in RANKS, 3 = Initiate), suspicion, foreign, accords,
//        ward: 'relief'|'evidence'|null, finished (the campaign is behind them), settled (count), leans: {restoration, dominion, liberation}}
//
// A condition is an object; every key must hold:
//   done: id | [ids] (all)        lvl: n              did: {choiceKey: option | [options]}
//   chose: choiceKey (any option)
//   standing: [oath, min]         rank: min index     rankBelow: index      suspicion: min
//   foreign: min tier             accords: min        ward: value           finished: true
//   vow: min step of the covenant road reached by a hero who has not been asked to swear (never for older saves)
//   settled: min count            lean: [kind, min]   any: [conds]          not: cond
import { xpForLevel } from '../oaths.js';

/** Share of a level that a quest of weight 1 is worth. */
export const XP_SHARE = 0.085;
/** A hero who walks the main road alone is carried this share of the way to each main quest's own level when it is finished. */
export const CATCH_UP = 0.3;
/** Experience for finishing quest q at a level, with xp already gathered toward the next. */
export function reward(q, lvl, xp = 0, share = XP_SHARE) {
  const past = Math.max(0.4, Math.min(1, 1 - 0.12 * (lvl - q.lvl - 2))); // small errands teach a great hero less
  const base = xpForLevel(Math.min(29, Math.max(q.lvl, Math.min(lvl, q.lvl + 4)))) * (q.xp ?? 1) * share * past;
  let gap = -xp;
  if (q.act) for (let l = lvl; l < q.lvl; l++) gap += xpForLevel(l);
  return Math.round(Math.max(base, gap * CATCH_UP));
}

const list = (v) => (Array.isArray(v) ? v : [v]);
const CHECKS = {
  done: (v, c) => list(v).every((id) => c.done(id)),
  lvl: (v, c) => c.lvl >= v,
  did: (v, c) => Object.entries(v).every(([k, want]) => list(want).includes(c.choices[k])),
  chose: (v, c) => c.choices[v] != null,
  standing: ([oath, min], c) => c.standing(oath) >= min,
  rank: (v, c) => c.rank >= v,
  rankBelow: (v, c) => c.rank < v,
  suspicion: (v, c) => c.suspicion >= v,
  foreign: (v, c) => c.foreign >= v,
  accords: (v, c) => c.accords >= v,
  ward: (v, c) => c.ward === v,
  own: (v, c) => (c.oath === v),
  vow: (v, c) => (c.vow ?? 99) >= v,
  finished: (v, c) => c.finished === v,
  settled: (v, c) => c.settled >= v,
  lean: ([kind, min], c) => c.leans[kind] >= min,
  any: (v, c) => v.some((x) => test(x, c)),
  not: (v, c) => !test(v, c),
};
export const CONDITION_KEYS = Object.keys(CHECKS);
export function test(cond, ctx) {
  if (!cond) return true;
  for (const k in cond) if (!CHECKS[k](cond[k], ctx)) return false;
  return true;
}

/** A line is a string, or [[cond, line], ..., line]: the first condition that holds speaks, the last entry always can. */
export function pick(line, ctx) {
  if (!Array.isArray(line)) return line ?? '';
  for (const e of line) { if (!Array.isArray(e)) return e; if (test(e[0], ctx)) return e[1]; }
  return '';
}
/** Every string a line can produce. */
export const variants = (line) => (Array.isArray(line) ? line.map((e) => (Array.isArray(e) ? e[1] : e)) : line ? [line] : []);

// ---------- steps ----------
// `line` is the objective in the journal, `say` what is said or seen when the step is finished.
/** Speak with an NPC role in the quest's realm (or extra.realm). */
export const talk = (npc, line, say, extra) => ({ do: 'talk', npc, line, say, ...extra });
/** Reach a named site. */
export const scout = (site, line, say, extra) => ({ do: 'scout', site, line, say, ...extra });
/** Bring down n of the realm's creatures wherever they camp. what: common | veteran | any */
export const kill = (what, n, line, say, extra) => ({ do: 'kill', what, n, line, say, ...extra });
/** Something waits at a site: the quest brings it there itself, so it is always found. */
export const hunt = (site, what, n, line, say, extra) => ({ do: 'hunt', site, what, n, line, say, ...extra });
/** Hand over materials. What creature camps have hoarded counts too, so any fighter can fill the order. */
export const bring = (npc, need, line, say, extra) => ({ do: 'bring', npc, need, line, say, ...extra });
/** Keep a place for a time. Any camp work done there (raising, resting) finishes it at once. */
export const camp = (site, secs, line, say, extra) => ({ do: 'camp', site, secs, line, say, ...extra });
/** Hold a place against what comes. Leaving pauses the count; nothing is failed. */
export const hold = (site, secs, line, say, extra) => ({ do: 'hold', site, secs, line, say, ...extra });
/** Close a rift near a site. */
export const rift = (site, line, say, extra) => ({ do: 'rift', site, line, say, ...extra });
/** Acts of help in a realm: aid, restoring, defending, building, or clearing its worse creatures off the road. */
export const help = (n, line, say, extra) => ({ do: 'help', n, line, say, ...extra });
/** Release techniques at a site. extra.foreign asks for one learned from another Oath. */
export const cast = (site, n, line, say, extra) => ({ do: 'cast', site, n, line, say, ...extra });
/** A decision, taken in front of someone. opts: {id: {label, hint, say, d: {oath: delta} | number, lean, when, confirm}} */
export const choose = (key, npc, line, ask, opts, extra) => ({ do: 'choose', key, npc, line, ask, opts, ...extra });
/** Say what the evidence shows. opts: {id: {label, hint, say, right}}: one reading holds, the others are answered kindly and asked again. */
export const check = (npc, line, ask, opts, extra) => ({ do: 'check', npc, line, ask, opts, ...extra });
/** Wait on the world: n realms with a settlement on record. */
export const attest = (n, line, say, extra) => ({ do: 'attest', n, line, say, ...extra });

/** Quest record. rest: {after: ids, when: cond, xp: weight, gold, gear: rarity, shards, lvl, realm} */
export const quest = (id, title, giver, offer, steps, rest) => ({ id, title, giver, offer, steps, ...rest });

/** An arc: fills realm and level into its quests. */
export function arc(def) {
  const quests = def.quests.map((q, i) => ({ realm: def.oath, lvl: def.lvl + Math.floor(i / 2), arc: def.id, ...q }));
  quests[0] = { ...quests[0], when: { any: [{ lvl: def.lvl }, { own: def.oath, lvl: 6 }], ...quests[0].when } };
  return { ...def, quests };
}

/** A road: one person's story carried across several realms. Givers, listeners and places are written 'arcId/name'. */
export function road(def, oathOf) {
  const at = (ref) => { const [a, name] = ref.split('/'); return { realm: oathOf[a], name }; };
  const quests = def.quests.map((q, i) => ({
    gold: 30 + def.lvl * 2, xp: 1.3, lvl: Math.min(29, def.lvl + i), ...q, road: def.id,
    giver: at(q.giver).name, realm: at(q.giver).realm,
    after: q.after ?? (i ? def.quests[i - 1].id : def.after), ...((!i || q.lvl) && { when: { lvl: q.lvl ?? def.lvl, ...q.when } }),
    steps: q.steps.map((s) => (s.npc ? { ...s, npc: at(s.npc).name, realm: at(s.npc).realm } : s.site ? { ...s, realm: at(s.site).realm } : { ...s, realm: oathOf[s.realm] })),
  }));
  return { ...def, quests };
}
