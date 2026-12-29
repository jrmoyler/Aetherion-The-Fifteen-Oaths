// The Path: what a hero becomes by what they do. Pure tables and rules, shared by the simulation (shared/sim/path.js) and
// the Path screen (game/src/ui/pathScreen.js). Nothing here is bought. No act closes a road: practice only ever adds, and
// a calling follows what you have been doing lately, so it can always change.

// ---------- aspects ----------
/** Ten ways of being in the world. `known` finishes "You are known for". */
export const ASPECTS = [
  { id: 'edge', name: 'Edge', how: 'Strike worthy foes from arm’s length.', known: 'your blade', icon: 'combat' },
  { id: 'reach', name: 'Reach', how: 'Strike worthy foes from far off.', known: 'your long aim', icon: 'target' },
  { id: 'mercy', name: 'Mercy', how: 'Heal and ward those who need it. Aid, defend, restore and mend.', known: 'your mercy', icon: 'health' },
  { id: 'hunt', name: 'Hunt', how: 'Track beasts, use what they leave, and bring down guardians.', known: 'your hunting', icon: 'trail' },
  { id: 'craft', name: 'Craft', how: 'Gather, cook, forge, and raise a camp.', known: 'the work of your hands', icon: 'smith' },
  { id: 'road', name: 'Road', how: 'Walk ground you have never walked. Wake shrines and close tears.', known: 'the roads you have walked', icon: 'travel' },
  { id: 'ruin', name: 'Ruin', how: 'Break what others built, and leave harm behind you.', known: 'what you have broken', icon: 'skull' },
  { id: 'vow', name: 'Vow', how: 'Use the techniques of your own Oath on worthy foes.', known: 'the vow you keep', icon: 'covenant' },
  { id: 'heresy', name: 'Heresy', how: 'Use the techniques of other Oaths. Opposed ones count for most.', known: 'arts that are not your own', icon: 'spellbook' },
  { id: 'command', name: 'Command', how: 'Call helpers, and let them strike.', known: 'those who answer you', icon: 'horn' },
];
export const ASPECT_BY_ID = Object.fromEntries(ASPECTS.map((a) => [a.id, a]));
export const ASPECT_XP = [0, 30, 160, 600, 1900, 5000];
export const MAX_TIER = 5;
export const TIER_NAMES = ['Untried', 'Begun', 'Practised', 'Known', 'Masterly', 'Complete'];
const stepOf = (steps, xp) => { let n = 0; while (n < steps.length - 1 && xp >= steps[n + 1]) n++; return n; };
export const aspectTier = (xp) => stepOf(ASPECT_XP, xp);

// ---------- techniques ----------
export const TECH_XP = [0, 8, 35, 100, 240, 500];
export const techniqueRank = (xp) => stepOf(TECH_XP, xp);
/** Rank three changes how a technique behaves, by its shape and element. */
const LINGERS = new Set(['poison', 'blood', 'nature', 'frost', 'water', 'shadow']), WIDE = new Set(['earth', 'wind', 'cosmic']);
export function turnOf(ab) {
  if (ab.shape === 'self') return 'hold';
  if (ab.shape === 'summon') return 'stay';
  if (LINGERS.has(ab.element)) return 'linger';
  return WIDE.has(ab.element) && (ab.shape === 'zone' || ab.shape === 'line') ? 'wide' : 'echo';
}
export const TURNS = {
  hold: 'What it gives you lasts a quarter longer.',
  stay: 'What it calls stays a quarter longer.',
  linger: 'What it leaves on a foe lasts a quarter longer.',
  wide: 'It opens wider and reaches further.',
  echo: 'The first foe it strikes is struck again, more softly, a breath later.',
};
/** What each rank gives, in the words the player reads. Index 0 is rank one. */
export const rankTexts = (ab) => ['It costs 6% less mana.', ab.damage > 0 && ab.shape !== 'self' ? 'It strikes 2% harder.' : 'It costs 4% less mana again.', TURNS[turnOf(ab)], 'It comes back 3% sooner.', 'When it does its work in earnest, a fifth of its mana returns.'];
export const ECHO_SHARE = 0.06, HOLD = 0.25;

// ---------- unlocks ----------
/** Thirty things that open by doing: every aspect at tiers two, three and five. `stat` is added in computeStats. */
export const UNLOCKS = [
  { id: 'edge-2', name: 'Stand Close', text: 'You have 2% more health.', stat: { hpPct: 0.02 } },
  { id: 'edge-3', name: 'Second Cut', text: 'Every fifth blow you land up close cuts again for a fifth of its strength.' },
  { id: 'edge-5', name: 'Last Word', text: 'A foe felled at arm’s length gives you back 4% of your health.' },
  { id: 'reach-2', name: 'Long Sight', text: 'Your techniques reach 8% further.' },
  { id: 'reach-3', name: 'Leading Shot', text: 'The first time you strike a foe from afar, it slows for two seconds.' },
  { id: 'reach-5', name: 'Far Quiet', text: 'Each blow you land from afar gives you back a little mana.' },
  { id: 'mercy-2', name: 'Steady Hands', text: 'Your healing techniques restore 2% more of your health.' },
  { id: 'mercy-3', name: 'Shared Ward', text: 'When you heal someone who needs it, a light ward closes over them.' },
  { id: 'mercy-5', name: 'No One Falls', text: 'Once every three minutes, when a fight has nearly ended you, you recover 15% of your health.' },
  { id: 'hunt-2', name: 'Clean Kill', text: 'A beast you bring down gives you back 4% of your health and mana.' },
  { id: 'hunt-3', name: 'Find the Seam', text: 'Your technique opens a guardian’s armour for six seconds, once every twenty.' },
  { id: 'hunt-5', name: 'Trophies', text: 'Each different guardian you have felled gives you half a percent more health, up to 4%.' },
  { id: 'craft-2', name: 'Spare Nothing', text: 'Every third time you work, you find a lump of ore worth keeping.' },
  { id: 'craft-3', name: 'Your Own Mending', text: 'What you wear turns blows 4% better.', stat: { armorPct: 0.04 } },
  { id: 'craft-5', name: 'Master’s Temper', text: 'You strike 2% harder, whatever you carry.', stat: { dmgPct: 0.02 } },
  { id: 'road-2', name: 'Known on the Road', text: 'Everyone who trades asks 4% less of you.' },
  { id: 'road-3', name: 'Second Wind', text: 'Out of a fight your health comes back faster.' },
  { id: 'road-5', name: 'Nothing Holds You', text: 'Whatever slows or roots you lets go a third sooner.' },
  { id: 'ruin-2', name: 'Ill Name', text: 'The first time you strike a foe, it loses heart and hits 8% softer for four seconds.' },
  { id: 'ruin-3', name: 'Ruin Feeds', text: 'A foe you fell leaves you 5% stronger for five seconds.' },
  { id: 'ruin-5', name: 'Nothing Left Standing', text: 'You find the weak place 2% more often.', stat: { crit: 0.02 } },
  { id: 'vow-2', name: 'Kept Word', text: 'Techniques of your own Oath cost 5% less mana.' },
  { id: 'vow-3', name: 'Three Times Spoken', text: 'Every third technique of your own Oath comes back a tenth sooner.' },
  { id: 'vow-5', name: 'The Oath Answers', text: 'Techniques of your own Oath that land bring your ultimate closer.' },
  { id: 'heresy-2', name: 'Borrowed Breath', text: 'Foreign techniques cost 8% less mana.' },
  { id: 'heresy-3', name: 'The Quiet Lesson', text: 'A Trainer abroad will teach you a lesser technique behind a closed door, whatever their clan thinks of you. It costs double, and some trust at home.' },
  { id: 'heresy-5', name: 'Two Laws', text: 'Land your own art and a foreign one within five seconds and you strike 5% harder for five more.' },
  { id: 'command-2', name: 'Longer Service', text: 'Helpers you call stay a quarter longer.' },
  { id: 'command-3', name: 'Sturdy Company', text: 'Helpers you call have a quarter more health.' },
  { id: 'command-5', name: 'One Will', text: 'Helpers you call strike 15% harder.' },
].map((u) => { const [aspect, tier] = u.id.split('-'); return { ...u, aspect, tier: Number(tier) }; });
export const UNLOCK_BY_ID = Object.fromEntries(UNLOCKS.map((u) => [u.id, u]));
export const unlockedBy = (xp) => UNLOCKS.filter((u) => aspectTier(xp[u.aspect] ?? 0) >= u.tier).map((u) => u.id);
/** What an aspect opens next, or null when it has given everything. */
export const nextUnlock = (aspect, tier) => UNLOCKS.find((u) => u.aspect === aspect && u.tier > tier) ?? null;

// ---------- callings ----------
/** One word for each pair. A pair reads the same whichever aspect leads. */
const PAIRS = `edge+reach Skirmisher, edge+mercy Warden, edge+hunt Stalker, edge+craft Bladewright, edge+road Outrider, edge+ruin Reaver, edge+vow Champion, edge+heresy Spellblade, edge+command Captain,
reach+mercy Lampbearer, reach+hunt Longshot, reach+craft Artificer, reach+road Farseer, reach+ruin Scourge, reach+vow Invoker, reach+heresy Heretic, reach+command Summoner,
mercy+hunt Herdkeeper, mercy+craft Apothecary, mercy+road Pilgrim, mercy+ruin Penitent, mercy+vow Guardian, mercy+heresy Peacemaker, mercy+command Shepherd,
hunt+craft Trapper, hunt+road Ranger, hunt+ruin Despoiler, hunt+vow Slayer, hunt+heresy Wildspeaker, hunt+command Packleader,
craft+road Tinker, craft+ruin Wrecker, craft+vow Artisan, craft+heresy Alchemist, craft+command Shaper,
road+ruin Brigand, road+vow Envoy, road+heresy Wanderer, road+command Caravaneer,
ruin+vow Zealot, ruin+heresy Oathburner, ruin+command Warlord,
vow+heresy Reconciler, vow+command Marshal, heresy+command Conjurer`;
export const CALLINGS = Object.fromEntries(PAIRS.split(',').map((s) => s.trim().split(' ')));
Object.assign(CALLINGS, { edge: 'Blade', reach: 'Caster', mercy: 'Mender', hunt: 'Hunter', craft: 'Maker', road: 'Wayfarer', ruin: 'Breaker', vow: 'Devotee', heresy: 'Seeker', command: 'Caller' });
/** Each Oath's word, and the harder one it earns when ruin is part of the calling. */
export const OATH_WORDS = Object.fromEntries(`Kiln Cinder,Rime Black-Ice,Storm Thunder,Tidal Flood,Fault Rockfall,Reed Gale,Graft Thorn,Bitterglass Venom,Daybreak Glare,Star Eclipse,Shadow Hollow,Sanguine Scarlet,Folded Broken-Mirror,Escapement Last-Hour,Foundry Scrap-Iron`
  .split(',').map((s, i) => [`oath-${String(i + 1).padStart(2, '0')}`, s.trim().split(' ')]));
const order = (a) => ASPECTS.findIndex((x) => x.id === a);
export const pairKey = (a, b) => (!b ? a : order(a) < order(b) ? `${a}+${b}` : `${b}+${a}`);
/** 'storm' hero with ['edge','mercy'] is a Storm Warden. */
export function callingName(oath, lead, second) {
  const words = OATH_WORDS[oath] ?? ['Oathless', 'Oathless'], word = lead === 'ruin' || second === 'ruin' ? words[1] : words[0];
  return `${word.replace('-', ' ')} ${lead ? CALLINGS[pairKey(lead, second)] : 'Novice'}`;
}
export function callingText(lead, second) {
  if (!lead) return 'Nobody has a word for you yet. What you do from here will choose one.';
  return `You are known for ${ASPECT_BY_ID[lead].known}${second ? `, and for ${ASPECT_BY_ID[second].known}` : ''}.`;
}
/** A calling follows recent conduct. Another aspect must pass a held one by a clear margin before the name changes. */
export function chooseCalling(lean, xp, held = []) {
  const weight = (a) => (lean[a] ?? 0) * (held.includes(a) ? 1.2 : 1) + (held.includes(a) ? 15 : 0);
  const open = ASPECTS.map((a) => a.id).filter((a) => aspectTier(xp[a] ?? 0) >= 1 && (lean[a] ?? 0) > 0).sort((a, b) => weight(b) - weight(a) || order(a) - order(b)).slice(0, 2);
  // The one that led keeps the lead until the other is clearly ahead.
  if (open.length === 2 && held[0] === open[1] && (lean[open[1]] ?? 0) * 1.2 + 15 >= (lean[open[0]] ?? 0)) open.reverse();
  return open;
}
/** What the leading aspect adds to the Oath Ultimate from tier two (shared/sim/path.js plays them). */
export const RIDERS = {
  edge: 'You strike 8% harder for six seconds.', reach: 'You move and cast faster for six seconds.', mercy: 'You and allies near you recover 8% of your health.',
  hunt: 'The armour of foes near you opens for six seconds.', craft: 'A ward worth a tenth of your health closes over you.', road: 'Whatever slows or roots you falls away, and you run.',
  ruin: 'Foes near you hit 15% softer for six seconds.', vow: 'Your Oath’s own rule counts double for four seconds.', heresy: 'A fifth of your mana returns.', command: 'Your helpers are made whole and stay ten seconds longer.',
};

// ---------- the ladder ----------
/** facts: {aspects:[tiers], ranks:[technique ranks], attune, clan, skill, bosses, shrines, ruin, heresy} */
const count = (list, at) => list.reduce((n, v) => n + (v >= at ? 1 : 0), 0);
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const aspects = (n, t) => ({ text: `${NUM[n]} aspect${n > 1 ? 's' : ''} at ${TIER_NAMES[t]}`, need: n, have: (f) => count(f.aspects, t) });
const techs = (n, r) => ({ text: `${NUM[n]} technique${n > 1 ? 's' : ''} at rank ${NUM[r]}`, need: n, have: (f) => count(f.ranks, r) });
const attune = (t, name) => ({ text: `your own element ${name}`, need: t, have: (f) => f.attune });
const skill = (n) => ({ text: `level ${n} in hunting, gathering or crafting`, need: n, have: (f) => f.skill });
const bosses = (n) => ({ text: `${NUM[n]} different guardian${n > 1 ? 's' : ''} felled`, need: n, have: (f) => f.bosses });
const shrines = (n) => ({ text: `${NUM[n]} shrines woken`, need: n, have: (f) => f.shrines });
/** Trust at home, or a name your clan would rather not say. Neither is the better road. */
const name = (i, rank, t) => ({ text: `${rank} of your clan, or Ruin or Heresy at ${TIER_NAMES[t]}`, need: 1, have: (f) => (f.clan >= i || Math.max(f.ruin, f.heresy) >= t ? 1 : 0) });
export const LADDER = [
  { id: 'unwritten', name: 'Unwritten', wants: [] },
  { id: 'noticed', name: 'Noticed', wants: [aspects(1, 1), techs(1, 1)] },
  { id: 'marked', name: 'Marked', wants: [aspects(2, 1), techs(2, 2), attune(1, 'Acquainted')] },
  { id: 'proven', name: 'Proven', wants: [aspects(2, 2), techs(3, 2), bosses(1)] },
  { id: 'spoken', name: 'Spoken Of', wants: [aspects(3, 2), techs(2, 3), attune(2, 'Practised'), skill(3)] },
  { id: 'unshaken', name: 'Unshaken', wants: [aspects(1, 3), aspects(4, 2), techs(4, 3), name(5, 'Adept', 3)] },
  { id: 'storied', name: 'Storied', wants: [aspects(2, 3), techs(3, 4), bosses(4), shrines(8)] },
  { id: 'paragon', name: 'Paragon', wants: [aspects(1, 4), aspects(5, 2), techs(5, 4), skill(6), attune(3, 'Versed')] },
  { id: 'legend', name: 'Legend', wants: [aspects(2, 4), aspects(4, 3), techs(3, 5), bosses(8), name(6, 'Steward', 4)] },
  { id: 'living', name: 'Living Oath', wants: [aspects(1, 5), aspects(3, 4), aspects(6, 3), techs(6, 5), attune(4, 'Mastered'), skill(8)] },
];
/** Each rung is worth half a percent of health. */
export const HP_PER_RANK = 0.005;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const met = (rung, f) => rung.wants.every((w) => w.have(f) >= w.need);
/** `floor`: the rung already held. A rank once earned is never taken back. */
export function rankView(f, floor = 0) {
  let i = floor;
  while (i + 1 < LADDER.length && met(LADDER[i + 1], f)) i++;
  const up = LADDER[i + 1], needs = up?.wants.map((w) => ({ text: cap(w.text), have: Math.min(w.need, w.have(f)), need: w.need }));
  return { id: LADDER[i].id, name: LADDER[i].name, index: i, next: up ? { id: up.id, name: up.name, needs } : null, progress: up ? needs.reduce((s, n) => s + n.have / n.need, 0) / needs.length : 1 };
}

/** Everything the Path adds to a hero's own numbers (shared/sim/items.js). */
export function pathBonuses(path) {
  const b = { hpPct: 0, dmgPct: 0, armorPct: 0, crit: 0 };
  if (!path) return b;
  for (const id of path.unlocks) for (const [k, v] of Object.entries(UNLOCK_BY_ID[id].stat ?? {})) b[k] += v;
  if (path.unlocks.includes('hunt-5')) b.hpPct += Math.min(0.04, path.bosses.length * 0.005);
  b.hpPct += path.rank * HP_PER_RANK;
  return b;
}
