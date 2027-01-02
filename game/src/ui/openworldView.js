// What the Covenant, Craft and Camp screens and the saga journal say, as plain data: no DOM, no clock of its own, no network.
// The words of a refusal come from the same tables the simulation refuses with (shared/covenant.js, shared/crafting.js).
import { warAction } from './warsView.js';
import { questMarker } from './kiln-markers.js';
import { MAX_LEVEL, OATHS, OATH_BY_ID } from '../../../shared/oaths.js';
import { UNLOCK_BY_ID, campsFor } from '../../../shared/unlocks.js';
import { ABILITY_BY_ID } from '../../../shared/abilities.js';
import {
  ATTUNE_TIERS, HIGH_STANDING, MAX_ACCORDS, MAX_LEARNED, RANKS, RANK_BY_ID, STANDING_TIERS, accordShare, accordTerms, foreignSlotsFor,
  learnRequirements, nextTierXp, relation, standingTier, unmetTerms, tooManyOaths, TWO_OATHS,
} from '../../../shared/covenant.js';
import {
  CAMP_MAX, MATERIALS, RECIPES, SKILL_MAX, STORAGE_MAX, STRUCTURES, skillXpFor, structureCost,
} from '../../../shared/crafting.js';
import { RENOWN, elementWord } from '../../../shared/renown.js';
import { MEND_COINS, PROPERTY } from '../../../shared/property.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const span = (v, a, b) => (b > a ? Math.max(0, Math.min(1, (v - a) / (b - a))) : 1);
const realmName = (id) => OATH_BY_ID[id]?.name ?? 'an unknown realm';
/** What a recipe still waits for: "Still needed: 2 Herbs and 1 Stone." */
const wanting = (short) => `Still needed: ${list(short.map((i) => { const n = i.need - i.have; return `${n} ${n === 1 ? i.name.replace(/^Herbs$/, 'Herb') : i.name}`; }))}.`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

// ---------------------------------------------------------------------------------------------- covenant
export const RELATION_WORDS = {
  own: { name: 'Your Oath', text: 'The clan you are sworn to.' },
  kin: { name: 'Kin', text: 'Works the same material as your clan. Lessons come easily and raise little suspicion.' },
  neutral: { name: 'Unbound', text: 'Neither kin nor rival. Your clan will want to know why you study there.' },
  opposed: { name: 'Opposed', text: 'Undoes the work of your clan. A lesson here costs trust at home.' },
};

/** The name a town has given you (you.renown), with its mark: a bad name, a good one, or only talk from next door. */
function nameIn(town) {
  if (!town?.name) return null;
  return { name: town.name, mark: town.rumour ? 'told' : town.tone < 0 ? 'ill' : 'well', why: town.why ?? '', clear: town.clear ? { text: town.clear.text, done: num(town.clear.done), need: num(town.clear.need, 10) } : null };
}
/** What a town will not have worked among its houses, and what only grates there. */
const customsOf = (id) => [...RENOWN[id].forbids.map((f) => ({ what: elementWord(f.element), rule: 'Forbidden', why: f.why })),
  ...RENOWN[id].jars.map((j) => ({ what: j.kind === 'ground' ? `${elementWord(j.element)} left on the ground` : elementWord(j.element), rule: 'Unwelcome', why: j.why }))];
/** The words shown when a town gives, changes or lifts a name (event 'label'). */
export function labelNotice(e) {
  const at = realmName(e.oath);
  if (!e.name) return { kicker: at, title: `No longer ${e.was}`, sub: 'They have no name for you now.', good: true };
  return { kicker: `${at} ${e.was ? 'now calls you' : 'calls you'}`, title: e.name, sub: e.why, good: e.tone >= 0 };
}
/** The second line of the arrival banner, or '' where nobody has a name for you. */
export const arrivalLine = (renown, id) => { const t = renown?.towns?.[id]; return !t?.name ? '' : t.rumour ? `They have heard of ${t.name}` : `They call you ${t.name}`; };

/** The rank above, with what still stands in the way in one sentence. */
function nextRank(rank, loyalty, suspicion) {
  if (rank.low) {
    // The way back: the first rank above that these numbers would no longer hold you under.
    const need = [];
    if (suspicion >= rank.suspicion) need.push(`suspicion below ${rank.suspicion} (it is ${suspicion})`);
    if (rank.loyalty && loyalty < rank.loyalty) need.push(`loyalty of ${rank.loyalty} (it is ${loyalty})`);
    const up = RANKS[rank.index + 1];
    return { name: up.name, perk: up.perk, need: `Return to it with ${list(need) || 'a little more service'}.`, share: Math.min(span(100 - suspicion, 0, 100 - rank.suspicion), rank.loyalty ? span(loyalty, 0, rank.loyalty) : 1) };
  }
  const up = RANKS[rank.index + 1];
  if (!up) return null;
  return { name: up.name, perk: up.perk, need: `${up.min - loyalty} more loyalty.`, share: span(loyalty, rank.min, up.min) };
}

function amends(own, rank, loyalty, suspicion) {
  const home = realmName(own);
  const out = [];
  if (suspicion >= 10 || rank.low) {
    out.push(`Speak with the Oathkeeper of ${home} and offer amends.`);
    out.push('Use the techniques of your own Oath, and leave foreign ones out of your slots for a while.');
  }
  if (suspicion >= 30) out.push('An accord with a realm you learn from quiets the suspicion those lessons raise.');
  if (loyalty < 45) out.push(`Serve the ${home}: drive off what threatens it, help its people, restore what was picked bare.`);
  return out;
}

const since = (at, now) => {
  const m = Math.max(0, Math.round((now - at) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

/** cov = you.covenant. `now` is server time in epoch ms. Returns null until the realm has told us anything. */
export function covenantView(cov, own, { now = 0, level = 1, gold = 0, renown = null } = {}) {
  if (!cov || !OATH_BY_ID[own]) return null;
  const loyalty = Math.round(num(cov.loyalty)), suspicion = Math.round(num(cov.suspicion));
  const rank = RANK_BY_ID[cov.rank?.id] ?? RANK_BY_ID.initiate;
  const accords = cov.accords ?? [];
  const realms = OATHS.map((o) => {
    const rel = relation(own, o.id), standing = Math.round(num(cov.standing?.[o.id])), tier = standingTier(standing);
    const a = cov.attune?.[o.id] ?? { xp: 0, tier: 0 }, isOwn = rel === 'own';
    const next = isOwn || a.tier < 4 ? a.next ?? nextTierXp(a.tier, isOwn) : null;
    const terms = accordTerms(own, o.id), up = STANDING_TIERS[tier.index + 1] ?? null;
    const wants = terms && !accords.includes(o.id) ? [
      loyalty < terms.loyalty && `loyalty ${terms.loyalty}`, standing < terms.standing && `standing ${terms.standing} here`,
      suspicion >= terms.suspicion && `suspicion below ${terms.suspicion}`, gold < terms.gold && `${terms.gold} gold`, accords.length >= MAX_ACCORDS && `one of your ${MAX_ACCORDS} accords to lapse`,
    ].filter(Boolean) : [];
    return {
      id: o.id, name: o.name, element: o.elementLabel, accent: o.accent, relation: rel, relationName: RELATION_WORDS[rel].name, relationText: RELATION_WORDS[rel].text,
      standing, tier: tier.id, tierName: tier.name, price: tier.price, nextTier: up && { name: up.name, at: up.min }, share: (standing + 100) / 200,
      attune: { tier: a.tier, name: ATTUNE_TIERS[a.tier], xp: Math.round(num(a.xp)), next, share: next ? span(num(a.xp), a.tier ? nextTierXp(a.tier - 1, isOwn) : 0, next) : 1 },
      accord: accords.includes(o.id), accordText: isOwn ? '' : accords.includes(o.id)
        ? accordShare(rel) ? 'Your clan has sanctioned this study. Suspicion is softened, not silenced.' : 'Your clan has sanctioned this study. It raises no suspicion.'
        : wants.length ? `An accord asks ${list(wants)}.` : `Your Oathkeeper would hear a request for an accord (${terms.gold} gold${terms.loyaltyCost ? `, ${terms.loyaltyCost} loyalty` : ''}).`,
      accordReady: !isOwn && !accords.includes(o.id) && !wants.length,
      learned: (cov.learned ?? []).filter((id) => learnRequirements(own, id)?.oath === o.id).length,
      called: nameIn(renown?.towns?.[o.id]), customs: customsOf(o.id),
    };
  });
  const order = { own: 0, kin: 1, neutral: 2, opposed: 3 };
  realms.sort((a, b) => order[a.relation] - order[b.relation] || b.standing - a.standing);
  return {
    loyalty, suspicion, rank: { ...rank }, next: nextRank(rank, loyalty, suspicion), realms, known: renown?.name ?? null, accords: [...accords],
    learned: (cov.learned ?? []).map((id) => foreignTechnique(id, own)).filter(Boolean), learnedMax: MAX_LEARNED, slots: num(cov.foreignSlots, 1),
    slotText: slotGrowth(cov, own, level), amends: amends(own, rank, loyalty, suspicion),
    log: (cov.log ?? []).map((l) => ({ text: l.text, when: since(num(l.at), now), good: l.stat === 'suspicion' ? l.delta < 0 : l.delta >= 0,
      change: Number.isFinite(l.delta) && l.delta !== 0 ? `${l.delta > 0 ? '+' : ''}${Math.round(l.delta * 10) / 10} ${l.stat === 'standing' && l.oath ? `with ${realmName(l.oath)}` : l.stat}` : '' })),
  };
}

function foreignTechnique(id, own) {
  const a = ABILITY_BY_ID[id], req = learnRequirements(own, id);
  if (!a || !req) return null;
  return { id, name: a.name, oath: req.oath, realm: realmName(req.oath), element: OATH_BY_ID[req.oath].elementLabel, relation: req.relation, depth: req.depth, ultimate: req.ultimate };
}

/** What would open the next foreign slot. */
export function slotGrowth(cov, own, level) {
  const slots = num(cov?.foreignSlots, 1), tier = cov?.attune?.[own]?.tier ?? 0;
  if (slots >= 3) return 'Three of your five techniques may be foreign. No clan allows more.';
  const [t, l] = slots === 2 ? [3, 20] : [2, 12];
  const need = [tier < t && `${ATTUNE_TIERS[t]} attunement with your own element`, level < l && `level ${l}`].filter(Boolean);
  return `${slots === 1 ? 'One' : 'Two'} of your five techniques may be foreign. ${need.length ? `${cap(list(need))} opens another.` : ''}`.trim();
}
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

/** Everything the loadout needs to offer foreign techniques, or null before any have been learned. */
export function foreignLoadout(you, own) {
  const cov = you?.covenant, level = num(you?.level ?? you?.lvl, 1);
  if (!cov) return null;
  const learned = (cov.learned ?? []).map((id) => foreignTechnique(id, own)).filter(Boolean).map((t) => ({ ...t, ability: ABILITY_BY_ID[t.id] }));
  const limit = num(cov.foreignSlots, foreignSlotsFor(cov.attune?.[own]?.tier ?? 0, level));
  const canUlt = (oath) => (cov.attune?.[oath]?.tier ?? 0) >= 4 && ((cov.accords ?? []).includes(oath) || num(cov.standing?.[oath]) >= HIGH_STANDING);
  return {
    learned, limit, growth: slotGrowth(cov, own, level),
    /** Why a draft of five ids cannot be equipped, or ''. */
    refuse(ids) {
      const held = ids.map((id) => learned.find((t) => t.id === id) ?? null), used = held.filter(Boolean).length;
      if (used > limit) return `You can carry ${limit} foreign technique${limit === 1 ? '' : 's'} for now, and this draft holds ${used}. ${slotGrowth(cov, own, level).split('. ').slice(1).join('. ')}`.trim();
      if (tooManyOaths(own, ids, you.loadout ?? [])) return TWO_OATHS;
      if (held[4] && !canUlt(held[4].oath)) return `${held[4].name} can be your signature only when you have mastered ${held[4].element} and hold an accord or ${HIGH_STANDING} standing with ${held[4].realm}.`;
      return '';
    },
    used: (ids) => ids.filter((id) => learned.some((t) => t.id === id)).length,
  };
}

/** What a foreign lesson still asks, for a technique the player has not learned. */
export function lessonGaps(you, own, id) {
  const req = learnRequirements(own, id), cov = you?.covenant;
  if (!req || !cov) return [];
  return unmetTerms(req, { level: num(you.level ?? you.lvl, 1), gold: num(you.gold), standing: Math.round(num(cov.standing?.[req.oath])), tier: cov.attune?.[req.oath]?.tier ?? 0, accord: (cov.accords ?? []).includes(req.oath) });
}

// ---------------------------------------------------------------------------------------------- the wilds
export const STATIONS = [
  { id: null, tile: 'crafting', name: 'By hand', where: 'Anywhere, out of combat.' },
  { id: 'fire', tile: 'fire', name: 'Fire Ring', where: 'Beside a camp with a fire ring.' },
  { id: 'rack', tile: 'rack', name: 'Drying Rack', where: 'Beside a camp with a drying rack.' },
  { id: 'bench', tile: 'bench', name: 'Workbench', where: 'Beside a camp with a workbench.' },
  { id: 'foundry', tile: 'foundry', name: 'Foundry', where: 'Beside your foundry.' },
];
export const SKILL_NAMES = { hunting: 'Hunting', gathering: 'Gathering', crafting: 'Crafting' };
const SLOT = { head: 'Head', hands: 'Hands', chest: 'Chest', legs: 'Legs', feet: 'Feet', trinket: 'Trinket', weapon: 'Weapon' };
export const materialName = (id) => MATERIALS[id]?.name ?? id;

/** One line for what food or a supply does. */
export function boonText(id) {
  const m = MATERIALS[id], pct = (v) => `${Math.round(v * 100)}%`;
  if (!m) return '';
  if (m.heal) return `Restores ${pct(m.heal)} health${m.cleanse ? ' and clears what burns or slows you' : ''}.`;
  if (!m.boon) return '';
  const words = { hp: 'health', mp: 'mana', power: 'damage', armor: 'armour' };
  return `${list(Object.entries(m.boon).map(([k, v]) => `+${pct(v)} ${words[k]}`))} for ${m.minutes} min.`;
}

function outcome(r) {
  if (r.out.mat) { const [id, n] = Object.entries(r.out.mat)[0]; return { tile: id, text: n > 1 ? `Makes ${n}. ${boonText(id) || MATERIALS[id].text}` : boonText(id) || MATERIALS[id].text }; }
  if (r.out.item) return { tile: r.out.item === 'ether' ? 'broth' : 'salve', text: r.out.item === 'ether' ? 'A flask that restores mana. Kept in your bag.' : 'A flask that restores health. Kept in your bag.' };
  if (r.out.gear) return { tile: r.out.gear.slot === 'weapon' ? 'ingot' : 'leather', text: `${cap(r.out.gear.rarity)} ${SLOT[r.out.gear.slot].toLowerCase()} gear at your level. Kept in your bag.` };
  return { tile: 'whet-kit', text: 'Raises the weapon you hold by a level, to at most two beyond your own.' };
}

/** wilds = you.wilds, camp = you.camp. */
export function wildsView(wilds, camp, { now = 0, region = null } = {}) {
  if (!wilds) return null;
  const have = wilds.materials ?? {}, hand = new Set(camp?.stations ?? []), skill = wilds.skills?.crafting ?? 1;
  const atOath = camp?.roof ?? camp?.camps?.find((c) => c.id === camp.nearCamp)?.oath ?? null;
  const recipes = Object.entries(RECIPES).map(([id, r]) => {
    const inputs = Object.entries(r.in).map(([m, n]) => ({ id: m, name: materialName(m), need: n, have: num(have[m]), ok: num(have[m]) >= n }));
    const max = Math.min(20, ...inputs.map((i) => Math.floor(i.have / i.need)));
    const near = !r.station || (hand.has(r.station) && (!r.oath || r.oath === atOath)), known = skill >= r.skill;
    const short = inputs.filter((i) => !i.ok);
    const why = !known ? `Asks crafting ${r.skill}. Yours is ${skill}.`
      : !near ? r.oath && hand.has(r.station) ? `Only a foundry raised in ${realmName(r.oath)} can work this.` : `Needs a ${STATIONS.find((s) => s.id === r.station).name.toLowerCase()} close by${r.oath ? `, raised in ${realmName(r.oath)}` : ''}.`
        : short.length ? wanting(short) : '';
    return { id, name: r.name, station: r.station ?? null, oath: r.oath ?? null, skill: r.skill, inputs, max: known && near ? Math.max(0, max) : 0, ready: known && near && max > 0, known, near, why, out: outcome(r) };
  });
  // Fifteen realms of foundry work would bury the rest: show what this foundry or this pouch can speak to.
  const relevant = (r) => !r.oath || r.oath === atOath || r.oath === region || r.inputs.some((i) => /^(raw|res)-/.test(i.id) && i.have > 0);
  const stations = STATIONS.map((s) => ({ ...s, near: !s.id || hand.has(s.id), recipes: recipes.filter((r) => r.station === s.id && relevant(r)).sort((a, b) => b.ready - a.ready || b.known - a.known || a.skill - b.skill) }));
  const kinds = [['raw', 'Gathered'], ['refined', 'Worked'], ['food', 'Food'], ['supply', 'Supplies'], ['kit', 'Kits']];
  const pouch = kinds.map(([kind, name]) => ({ kind, name, items: Object.keys(MATERIALS).filter((m) => MATERIALS[m].kind === kind && num(have[m]) > 0).map((m) => ({
    id: m, name: materialName(m), n: have[m], text: MATERIALS[m].text, use: kind === 'food' ? 'Eat' : kind === 'supply' ? 'Use' : null, effect: boonText(m) })) })).filter((g) => g.items.length);
  const running = [['food', 'Fed'], ['edge', 'Edge']].map(([k, name]) => wilds[k] && wilds[k].until > now ? { kind: k, name, item: materialName(wilds[k].id), minutes: Math.max(1, Math.ceil((wilds[k].until - now) / 60000)), text: boonText(wilds[k].id) } : null).filter(Boolean);
  if (camp?.rested > now) running.push({ kind: 'rested', name: 'Rested', item: 'A night at camp', minutes: Math.max(1, Math.ceil((camp.rested - now) / 60000)), text: '+5% health, +8% mana, and a fuller hand when you gather.' });
  return {
    pouch, stations, running, readyCount: recipes.filter((r) => r.ready).length,
    skills: Object.entries(SKILL_NAMES).map(([id, name]) => { const lv = wilds.skills?.[id] ?? 1, xp = num(wilds.xp?.[id]); return { id, name, level: lv, max: lv >= SKILL_MAX, share: lv >= SKILL_MAX ? 1 : span(xp, skillXpFor(lv), skillXpFor(lv + 1)) }; }),
    quota: Object.entries(wilds.quota ?? {}).map(([oath, q]) => ({ oath, realm: realmName(oath), taken: q.taken, limit: q.limit, over: q.taken > q.limit, near: q.taken >= q.limit - 2,
      text: q.taken > q.limit ? 'Overhunted. The realm is counting.' : q.taken >= q.limit - 2 ? 'Nearly all the realm will spare.' : 'Within what the land can spare.' })),
  };
}

// ---------------------------------------------------------------------------------------------- camp
/** pos = {x, z} for distances. */
export function campView(camp, wilds, pos = null, level = MAX_LEVEL) {
  if (!camp) return null;
  const have = wilds?.materials ?? {};
  const camps = (camp.camps ?? []).map((c) => {
    const near = c.id === camp.nearCamp, old = c.id === 'old-camp'; // nobody raised the old camp and nobody adds to it
    const parts = Object.entries(STRUCTURES).filter(([k]) => k !== 'camp' && (!old || c.parts.includes(k))).map(([id, def]) => {
      const cost = Object.entries(structureCost(id, c.oath)).map(([m, n]) => ({ id: m, name: materialName(m), need: n, have: num(have[m]), ok: num(have[m]) >= n }));
      const built = c.parts.includes(id), wants = def.needs.filter((k) => !c.parts.includes(k)).map((k) => STRUCTURES[k].name), short = cost.filter((i) => !i.ok);
      const why = built ? '' : num(def.lvl) > level ? `Opens at level ${def.lvl}.` : !c.mine ? 'Only its owner may raise this.' : wants.length ? `First raise: ${list(wants)}.` : short.length ? wanting(short) : !near ? 'Stand at the camp to build.' : '';
      return { id, name: def.name, text: def.text, cost, built, locked: !built && num(def.lvl) > level, why, ready: !built && !why };
    });
    return { id: c.id, kind: c.kind, oath: c.oath, realm: realmName(c.oath), level: c.level, mine: c.mine, old, title: old ? 'The old camp' : c.mine ? `Camp in ${realmName(c.oath)}` : `A friend's camp in ${realmName(c.oath)}`, canWatch: c.mine && near && level >= UNLOCK_BY_ID.watch.level && c.parts.includes('fire'), wake: c.wake, near, x: c.x, z: c.z, parts,
      distance: pos ? Math.round(Math.hypot(c.x - pos.x, c.z - pos.z)) : null,
      rest: `Rest restores you and lasts ${10 + (c.parts.includes('fire') ? 5 : 0) + (c.parts.includes('shelter') ? 10 : 0)} minutes.` };
  }).sort((a, b) => b.near - a.near || b.mine - a.mine || num(a.distance) - num(b.distance));
  const mine = camps.filter((c) => c.mine), store = camp.storage ?? {}, stored = Object.values(store).reduce((a, b) => a + b, 0);
  const kits = num(have['camp-kit']), most = campsFor(level, CAMP_MAX);
  return {
    camps, count: mine.length, max: most, kits, canPlace: kits > 0 && mine.length < most,
    placeText: mine.length >= most ? `You keep ${most} camps already. Strike one before you pitch another.` : kits ? `${kits} Camp Kit${kits > 1 ? 's' : ''} ready.` : 'You carry no Camp Kit. Four Timber and four Fibre make one, by hand.',
    storage: { open: camps.some((c) => c.near && c.mine), used: stored, max: STORAGE_MAX,
      rows: Object.keys(MATERIALS).filter((m) => num(store[m]) || num(have[m])).map((m) => ({ id: m, name: materialName(m), held: num(have[m]), stored: num(store[m]) })) },
  };
}

// ---------------------------------------------------------------------------------------------- saga
export const ARC_NAMES = { main: 'The long road', clan: 'Your clan', review: 'Realm reviews', road: 'Roads between realms', company: 'People you travel with' };
const BOOK_ORDER = ['main', 'clan', 'company', 'arc', 'road', 'review'];
/**
 * you.saga ready to read. Tales are gathered into books: an act, your clan, a realm's arc, a road, the reviews.
 * lore: the saga's own index (QUEST_BY_ID, CHOICES) once it has been fetched, for the names of finished tales and of choices.
 */
export function sagaView(saga, { lore = null, level = 0 } = {}) {
  if (!saga) return null;
  const shape = (q) => {
    const kind = ARC_NAMES[q.arc] ? q.arc : 'arc', over = !q.home && level > 0 && q.lvl > level + 2;
    return { ...q, realmId: q.realm, realm: OATH_BY_ID[q.realm]?.name ?? '', bookKind: kind, book: q.book ?? ARC_NAMES[q.arc] ?? OATH_BY_ID[q.realm]?.name ?? '',
      over, lvlText: q.home ? `Level ${q.lvl} · Your Oath` : q.lvl ? `Level ${q.lvl}${over ? ', beyond you yet' : ''}` : '' };
  };
  const books = (list) => {
    const by = new Map();
    for (const q of list) { const id = `${q.bookKind}:${q.book}`; if (!by.has(id)) by.set(id, { id, kind: q.bookKind, name: q.book, note: q.book === ARC_NAMES[q.bookKind] ? '' : q.bookKind === 'arc' ? q.realm : ARC_NAMES[q.bookKind], quests: [] }); by.get(id).quests.push(q); }
    return [...by.values()].sort((a, b) => Number(!!b.quests[0].home) - Number(!!a.quests[0].home) || BOOK_ORDER.indexOf(a.kind) - BOOK_ORDER.indexOf(b.kind) || a.quests[0].lvl - b.quests[0].lvl);
  };
  const active = (saga.active ?? []).map((q) => ({ ...shape(q), tracked: q.id === saga.tracked, count: q.need > 1 ? `${q.progress} of ${q.need}` : '', choice: q.choice?.options?.length ? q.choice : null,
    // A decision is spoken to a person: until the player stands before them, say who and where.
    meet: q.kind === 'check' ? `Say what you found to ${q.who ?? 'the one who asked'}${q.at ? ` in ${OATH_BY_ID[q.at]?.name}` : ''}.` : q.kind === 'choose' && !q.choice?.options?.length ? `The choice is yours to make, face to face with ${q.who ?? 'the one who asked'}${q.at ? ` in ${OATH_BY_ID[q.at]?.name}` : ''}.` : '' })).sort((a, b) => b.tracked - a.tracked);
  const available = (saga.available ?? []).map(shape);
  return {
    act: saga.act ?? 1, fragments: saga.fragments ?? null, ending: saga.ending ?? null, tracked: saga.tracked ?? null, active, available, books: books(available),
    done: [...(saga.done ?? [])].reverse().map((id) => {
      const q = lore?.QUEST_BY_ID?.[id], key = q?.steps.find((s) => s.do === 'choose' && saga.choices?.[s.key])?.key;
      return { id, title: q?.title ?? null, choice: (key && lore.CHOICES[key]?.opts[saga.choices[key]]?.label) || null };
    }),
  };
}
/** The tracked saga quest in the shape the tracker, compass, map and beacon already understand, or null. */
export function sagaObjective(saga) {
  const q = saga?.active?.find((k) => k.id === saga.tracked) ?? null;
  if (!q || !Number.isFinite(q.waypoint?.x) || !Number.isFinite(q.waypoint?.z)) return null;
  return { id: `saga:${q.id}`, title: q.title, saga: true, marker: questMarker(q), chapter: q.title, objective: q.objective, text: q.objective, progress: q.progress ?? 0, goal: q.need ?? 1, done: false,
    kind: { talk: 'talk', choose: 'talk', check: 'talk', kill: 'kill' }[q.kind] ?? 'visit', waypoint: { label: q.objective, ...q.waypoint } };
}

/** The rite a hero has taken up, set among the quests. They asked for it a moment ago, so it leads until it is done or put down. */
export function riteObjective(now) {
  if (!now || !Number.isFinite(now.at?.x) || !Number.isFinite(now.at?.z)) return null;
  return { id: 'rite:now', title: now.title, saga: true, follow: true, marker: questMarker({ kind: now.way === 'trial' ? 'kill' : 'visit' }), chapter: now.title, objective: now.line, text: now.line, progress: 0, goal: 1, done: false, kind: now.way === 'trial' ? 'kill' : 'interact', waypoint: { label: 'The proving ground', ...now.at } };
}

// ---------------------------------------------------------------------------------------------- notices
/** Moments worth a card or a line, by comparing two you.covenant states. First sight of a state says nothing. */
export function covenantNotices(prev, next, own) {
  if (!prev || !next) return [];
  const out = [];
  if (prev.rank?.id !== next.rank?.id && next.rank) {
    const up = (next.rank.index ?? 0) > (prev.rank?.index ?? 0), r = RANK_BY_ID[next.rank.id];
    out.push({ kind: 'rank', up, tile: ['rank', next.rank.id], oath: own, kicker: up ? (r?.low ? 'Trust returns' : 'Your clan names you') : 'Your clan names you', title: next.rank.name, sub: r?.perk ?? '' });
  }
  for (const id of next.accords ?? []) if (!(prev.accords ?? []).includes(id)) out.push({ kind: 'accord', up: true, tile: ['rank', 'accord'], oath: id, kicker: 'Accord granted', title: realmName(id), sub: 'Your clan sanctions the study of a second element.' });
  for (const id of prev.accords ?? []) if (!(next.accords ?? []).includes(id)) out.push({ kind: 'lapse', up: false, tile: ['rank', 'accord'], oath: id, kicker: 'Accord lapsed', title: realmName(id), sub: '' });
  for (const id of next.learned ?? []) if (!(prev.learned ?? []).includes(id)) { const t = foreignTechnique(id, own); if (t) out.push({ kind: 'learned', up: true, tile: ['verb', 'learn'], oath: t.oath, kicker: `A lesson from ${t.realm}`, title: t.name, sub: 'Set it among your techniques to use it.' }); }
  for (const o of OATHS) {
    if (o.id === own) continue;
    const a = standingTier(Math.round(num(prev.standing?.[o.id]))), b = standingTier(Math.round(num(next.standing?.[o.id])));
    if (a.index !== b.index) out.push({ kind: 'standing', up: b.index > a.index, tile: ['rank', b.id], oath: o.id, kicker: o.name, title: `${o.name} now holds you ${b.name.toLowerCase()}.`, sub: '' });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- the prompt in the world
/** The yard of a regional event (shared/sim/regional.js): the heart, the post, the posts out in the country and the jobs. */
function workAction(e, you) {
  const r = you?.regional, send = { t: 'interact', id: e.id }, say = (label) => ({ label, send }), load = num(r?.load?.length);
  if (r?.work) return { label: r.work.id === e.id ? 'Working. Stay close.' : 'You are busy with something', idle: true };
  if (e.sub.startsWith('heart')) return e.stage === 'scarred' ? say(`Help rebuild the ${e.name} (3 timber, 3 stone, or 25 coins)`) : null;
  if (e.sub === 'post') return say(load ? 'Set down what you brought' : 'Ask what is needed');
  if (e.sub === 'detour') return say('Read the way round');
  if (e.stage !== 'open' || e.sub === 'trestle') return null;
  if (e.sub === 'survey') return say(`Read ${e.name}`);
  if (e.act === 'carry') return load >= 2 ? { label: 'Your hands are full', idle: true } : say(`${e.verb} the ${e.noun}`);
  if (e.act === 'judge') return say(r?.read?.includes(e.id) ? `${e.verb}: ${e.name}` : `Look at ${e.name.replace(/^The /, 'the ')}`);
  return say(`${e.verb} the ${e.noun}`);
}
const NODE_VERB = { timber: 'Cut', fibre: 'Cut', herb: 'Pick', stone: 'Break', ore: 'Mine', vein: 'Gather' };
/** What the interact key would do with a world object: {label, op} or null when nothing useful. e is an entity with k 'o'. */
export function objectAction(e, you, now = 0) {
  if (!e || e.k !== 'o') return null;
  const seed = num(you?.wilds?.materials?.['seed-bundle']);
  if (e.obj === 'node') return e.stage !== 'spent' ? { label: `${NODE_VERB[e.sub] ?? 'Gather'} ${e.name}`, send: { t: 'wilds', op: 'gather', id: e.id } }
    : seed ? { label: `Replant ${e.name}`, send: { t: 'wilds', op: 'gather', id: e.id } } : { label: `${e.name} is picked bare`, idle: true };
  if (e.obj === 'carcass') return { label: `Dress the ${e.name}`, send: { t: 'wilds', op: 'gather', id: e.id } };
  if (e.obj === 'prop') {
    if (!e.stage || e.stage === 'whole' || !Object.hasOwn(PROPERTY, e.sub)) return null;
    const cost = Object.entries(PROPERTY[e.sub].mend), paid = cost.every(([m, n]) => num(you?.wilds?.materials?.[m]) >= n);
    return { label: `${e.stage === 'broken' ? 'Raise' : 'Mend'} the ${e.name} (${paid ? cost.map(([m, n]) => `${n} ${m}`).join(', ') : `${MEND_COINS} coins`})`, send: { t: 'interact', id: e.id } };
  }
  if (e.obj === 'work') return workAction(e, you);
  if (e.obj === 'care') return e.stage === 'worn' || !you?.beasts?.tended?.[e.oath] ? { label: e.name || 'Tend this place', send: { t: 'beasts', op: 'tend', id: e.id } } : { label: 'This place is doing well', idle: true };
  if (e.obj === 'matter') return { label: `Study the ${e.name}`, open: 'elements', about: e.sub };
  if (e.obj === 'rite') {
    const now = you?.rites?.now, label = now?.oath === e.oath ? now.labels?.[e.n] : null; if (e.sub === 'anchor') return { label: `Strike the ${e.name}`, send: { t: 'interact', id: e.id } };
    return label ? { label, send: { t: 'interact', id: e.id } } : now?.oath === e.oath || e.sub !== 'store' ? null : { label: 'Look over the proving ground', send: { t: 'interact', id: e.id } };
  }
  if (e.obj === 'war') return warAction(e, you);
  const mine = you?.camp?.camps?.some((c) => c.id === e.id || c.id === e.camp);
  if (e.obj === 'camp') return mine ? { label: 'Open camp', open: 'camp' } : { label: `${e.name}`, idle: true };
  if (e.obj === 'home') return { label: Object.values(you?.home?.homes ?? {}).some((h) => h.id === e.id) ? 'Your home' : e.name, open: 'home' };
  if (e.obj === 'bank') return { label: 'Let down a line', open: 'trades' };
  if (e.obj === 'yard') return { label: `The ${e.name}`, open: 'trades' };
  if (e.obj === 'foundry') return mine ? { label: 'Work the foundry', open: 'wilds' } : { label: e.name, idle: true };
  return null;
}
