// Where a saved hero stands, in the words the title shows. Pure, and small enough for the title: it reads only the save.
import { MAX_LEVEL } from '../../../shared/oaths.js';

/** The first sentences of a text. */
export const opening = (text, count = 2) => (String(text ?? '').match(/[^.!?]+[.!?]+(?:["”’])?\s*/g) ?? [String(text ?? '')]).slice(0, count).join('').trim();

/** {head, text} for a save. `lore` is the saga's index (shared/saga/index.js), once somebody has fetched it. */
export function stageOf(save, lore = null) {
  const q = (Array.isArray(save?.quests) ? save.quests : []).find((k) => k?.chapter && !k.done && k.title);
  if (q) return { head: `${q.chapter}${q.storyTotal ? ` · Step ${q.storyStep} of ${q.storyTotal}` : ''}`, text: opening(q.text) || q.objective || '' };
  const saga = save?.saga, id = saga?.tracked ?? Object.keys(saga?.active ?? {})[0], tale = lore?.QUEST_BY_ID?.[id];
  if (tale) return { head: `${tale.act ? lore.ACT_TITLES?.[tale.act] ?? 'The long road' : 'A tale of the realms'} · ${tale.title}`, text: 'This tale is waiting where you left it.' };
  if (saga?.ending) return { head: 'The Work After', text: 'The long story is told. The realms carry on, and so can you.' };
  if (save?.chainStep > 8) return { head: 'Oathbound', text: 'The ward is whole again and holds two hands. The roads between the realms are open to you.' };
  return { head: 'On the road', text: 'Your hero is where you left them.' };
}
/** Whether stageOf would say more with the saga's index at hand. */
export const wantsLore = (save) => !(save?.quests ?? []).some?.((k) => k?.chapter && !k.done) && !!(save?.saga?.tracked || Object.keys(save?.saga?.active ?? {}).length);

/** "Played 3 hours ago". Nothing for saves from before the time was written down. */
export function playedAgo(at, now = Date.now()) {
  if (!(at > 0)) return '';
  const min = Math.max(0, Math.round((now - at) / 60_000)), n = (k, word) => `Played ${k} ${word}${k === 1 ? '' : 's'} ago`;
  if (min < 2) return 'Played just now';
  if (min < 60) return n(min, 'minute');
  if (min < 24 * 60) return n(Math.round(min / 60), 'hour');
  if (min < 14 * 24 * 60) return n(Math.round(min / 1440), 'day');
  return `Played ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

/** The level a list shows: a file edited past the last level is still played at the last level. */
export const levelShown = (save) => Math.min(save?.lvl ?? 1, MAX_LEVEL);
