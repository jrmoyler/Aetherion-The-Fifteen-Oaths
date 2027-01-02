// What a returning player has done, and what they decided, in one line each. Pure: it reads the state the realm
// sends (you) and the tables the story itself is written from. Tested over every Oath and every step.
import { ORIGINS } from '../../../shared/sim/origins.js';
import { OATH_CIVICS, OATH_LEADERS, SEATS } from '../../../shared/sim/data.js';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { theOath } from './words.js';

/** The campaign's place as one number: 1 to 7 in the first act, 8 to 15 for the return's eight steps, 16 when it is over. */
function placeOf(you, quests) {
  if (you.campaignComplete) return 16;
  const chain = quests.find((q) => /^chain-/.test(q.id ?? ''));
  if (chain) return 7 + (chain.step ?? 1);
  return you.campaignStep >= 1 && you.campaignStep <= 7 ? you.campaignStep : 0;
}

/** The last tale finished, and the last decision made in one: {title, choice}. lore: shared/saga/index.js. */
function lastTale(saga, lore) {
  const done = saga?.done ?? [], title = lore?.QUEST_BY_ID?.[done.at(-1)]?.title ?? null;
  let choice = null;
  for (const id of [...done].reverse()) {
    const step = lore?.QUEST_BY_ID?.[id]?.steps.find((s) => s.do === 'choose' && saga.choices?.[s.key]);
    if (step) { choice = { title: lore.QUEST_BY_ID[id].title, label: lore.CHOICES[step.key]?.opts[saga.choices[step.key]]?.label }; break; }
  }
  return { title, choice: choice?.label ? choice : null };
}

/** {happened, chose} for the hero {oath, cls} whose state is `you`. */
export function soFar({ you = {}, quests = [], oath, cls = 'ninja', lore = null }) {
  const o = ORIGINS[oath], i = OATH_BY_ID[oath]?.index - 1;
  if (!o) return { happened: '', chose: '' };
  const keeper = OATH_LEADERS[i], witness = OATH_CIVICS[i], seat = SEATS[i], relief = you.wardDecision === 'relief', at = placeOf(you, quests);
  const decision = you.wardDecision ? (relief ? `You chose the people on the road: “${o.rescue}.”` : 'You chose to send the evidence, before the trail went cold.') : '';
  const tale = lastTale(you.saga, lore);
  if (tale.title || tale.choice) return {
    happened: tale.title ? `You finished the tale “${tale.title}”.` : `${keeper} and you sealed the ward at ${seat}.`,
    chose: tale.choice ? `In “${tale.choice.title}” you chose: ${tale.choice.label.replace(/[.!?]$/, '')}.` : decision || `You serve ${theOath(OATH_BY_ID[oath].name)}.`,
  };
  const happened = {
    1: `The Archivist died at Daybreak. You are the last Unbound now, and you carry the first of the Weave’s fifteen pieces. ${o.alarm.slice(o.alarm.lastIndexOf('. ') + 1).trim()}`,
    2: `You found ${witness} at the plaza and heard what went wrong on the road.`,
    3: `You cleared the road, and ${witness} gave the signal.`,
    4: `You broke the ${o.sentinel} at the breach and recovered ${o.clue}.`,
    5: `You showed ${keeper} ${o.clue}. ${o.discovery}`,
    6: relief ? `The wagons left ${seat} at first light with your order.` : `Your account of ${o.clue} went out through the shrine glass.`,
    7: 'You followed the covenant road and attuned the next sanctuary’s shrine.',
    8: relief ? 'You counted the arrivals, and learned your order had reached the wagons twice. One copy is older than the breach.' : 'A second witness saw the same mark, and their copy is older than the breach.',
    9: `${keeper} knew the marks on the seal: both were made with their own hand.`,
    10: 'You drove the pair from the broken signal and took back the pieces of the seal.',
    11: 'The wax carries a second mark, cut in reverse. Somebody made another die.',
    12: 'You took the stolen die from its carrier at the breach.',
    13: `${keeper} told you who made the die, and why one keeper could open the ward alone.`,
    14: 'You broke both living anchors, and something behind the glass answered.',
    15: 'You ended the echo beneath the ward.',
    16: `You and ${keeper} closed the breach together. ${relief ? o.aid : o.proof}`,
  }[at] ?? `You serve ${theOath(OATH_BY_ID[oath].name)}, and the road has taken you far from its gate.`;
  const chose = decision || { 1: `You took up ${theOath(OATH_BY_ID[oath].name)} as a ${cls}.`, 2: 'You promised to clear the way before anyone else is lost.', 3: 'You gave your word to follow the fragment beyond the gate.', 4: 'What to do with it is still yours to decide.' }[at] || `You took up ${theOath(OATH_BY_ID[oath].name)} as a ${cls}.`;
  return { happened, chose };
}
