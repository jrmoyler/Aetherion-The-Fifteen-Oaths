// The long story, assembled: fifteen regional arcs, fifteen roads that cross them, the civic reviews, Acts II to IV and the clan thread. Pure data.
import kiln from './arcs/01-kiln.js';
import rime from './arcs/02-rime.js';
import storm from './arcs/03-storm.js';
import tidal from './arcs/04-tidal.js';
import fault from './arcs/05-fault.js';
import reed from './arcs/06-reed.js';
import graft from './arcs/07-graft.js';
import glass from './arcs/08-glass.js';
import dawn from './arcs/09-daybreak.js';
import star from './arcs/10-star.js';
import court from './arcs/11-court.js';
import blood from './arcs/12-blood.js';
import mask from './arcs/13-mask.js';
import clock from './arcs/14-clock.js';
import gear from './arcs/15-impulse.js';
import { road } from './rules.js';
import near from './roads/near.js';
import middle from './roads/middle.js';
import far from './roads/far.js';
import company from './company.js';
import between from './between.js';
import { MAIN, MAIN_SITES } from './acts.js';
import { REVIEW_QUESTS } from './reviews.js';
import { LOYALTY, HOME_SITES } from './loyalty.js';
import { VOWS } from './vows.js';

export const ARCS = [kiln, rime, storm, tidal, fault, reed, graft, glass, dawn, star, court, blood, mask, clock, gear];
export const ARC_BY_OATH = Object.fromEntries(ARCS.map((a) => [a.oath, a]));
const OATH_OF = Object.fromEntries(ARCS.map((a) => [a.id, a.oath]));
/** Fifteen journeys that cross the realms, each following one person the arcs have already introduced. */
export const ROADS = [...near, ...middle, ...far].map((d) => road(d, OATH_OF));
/** Four people with work of their own, and what they keep open afterwards (services.js). Written and walked like the roads. */
export const COMPANY = company.map((d) => road(d, OATH_OF));
/** Errands between two realms that deal with each other: one quest each, kept with the roads in the journal. */
export const BETWEEN = between.map((d) => road(d, OATH_OF));
export { MAIN, MAIN_SITES, REVIEW_QUESTS, LOYALTY, VOWS, HOME_SITES };

/** Every quest, the main story first: this is also the order offers are listed in. */
export const QUESTS = [...MAIN, ...ARCS.flatMap((a) => a.quests), ...ROADS.flatMap((r) => r.quests), ...COMPANY.flatMap((r) => r.quests), ...BETWEEN.flatMap((r) => r.quests), ...VOWS, ...LOYALTY, ...REVIEW_QUESTS];
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

/** {choiceKey: {quest, step, opts}} */
export const CHOICES = Object.fromEntries(QUESTS.flatMap((q) => q.steps.flatMap((s, i) => (s.do === 'choose' ? [[s.key, { quest: q.id, step: i, opts: s.opts }]] : []))));
export const ENDINGS = ['restoration', 'dominion', 'liberation'];
export const ACT_TITLES = { 1: 'The Broken Ward', 2: 'Terms of Power', 3: 'Promises at the Wardline', 4: 'The Covenant', 5: 'The Work After' };

/** The settlement on record for a realm: its arc's if there is one, else its review's. */
export const settlementOf = (choices, oath) => choices[`set-${oath.slice(5)}`] ?? choices[`rev-${oath.slice(5)}`] ?? null;
/** How many realms have answered, and which way their settlements lean. */
export function tally(choices) {
  let settled = 0;
  const leans = { restoration: 0, dominion: 0, liberation: 0 };
  for (const a of ARCS) {
    if (settlementOf(choices, a.oath)) settled++;
    const lean = CHOICES[`set-${a.oath.slice(5)}`].opts[choices[`set-${a.oath.slice(5)}`]]?.lean;
    if (lean) leans[lean]++;
  }
  return { settled, leans };
}
/** Named places a quest's steps refer to, as {name, d, a, oath}. `home` is the player's own Oath. */
export function siteOf(q, key, home) {
  if (q.sites === 'home') return { ...HOME_SITES[key], oath: home, key: `home:${key}:${home}` };
  if (q.act) return { ...MAIN_SITES[key], key: `main:${key}` };
  if (key.includes('/')) { // a road names its places in full
    const [arc, k] = key.split('/'), oath = OATH_OF[arc], s = ARC_BY_OATH[oath]?.sites[k];
    return s && { ...s, oath, key: `${oath}:${k}` };
  }
  const oath = q.realm, s = ARC_BY_OATH[oath].sites[key];
  return s && { ...s, oath, key: `${oath}:${key}` };
}
