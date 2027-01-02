// The takes a person fights with (people.js dresses them). Kept apart: every body's graph reads this, and only two wear the rest.
/** What a fight asks of a body → the take a person answers with. */
const TAKES = { attack: 'attack_2', roar: 'cast_aoe', death: 'sit' };
/** Ground covered by the walk and the run in a second, and where in the blow it lands. */
export const PERSON_GAIT = [1.5, 5.2, .42];
const cast = new WeakMap();
/** A person's clips under the names every creature's fight is asked for by. */
export function personClips(raw) {
  let list = cast.get(raw);
  if (!list) {
    const taken = Object.entries(TAKES).map(([name, from]) => { const take = raw.find((clip) => clip.name === from)?.clone(); if (take) take.name = name; return take; }).filter(Boolean);
    list = [...raw.filter((clip) => !taken.some((t) => t.name === clip.name)), ...taken];
    cast.set(raw, list);
  }
  return list;
}
