// What a gathered thing is for, and what comes after a finished step: one short line each, from what the traveller holds and
// what already stands at their camps. Pure: tested in node, shown by the spoils card (notify.js) and by ladder.js.
import { MATERIALS, RECIPES, STRUCTURES, structureCost, skillLevel } from '../../../shared/crafting.js';

const num = (v) => (Number.isFinite(v) ? v : 0);
const held = (you, id) => num(you?.wilds?.materials?.[id]);
const goal = (have, need, what) => (have >= need ? `Enough for ${what}` : `${have} of ${need} for ${what}`);
const a = (name) => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
/** The pieces a camp could take next, in the order they are raised. */
const open = (camp, level) => Object.entries(STRUCTURES).filter(([id, s]) => id !== 'camp' && !camp.parts.includes(id) && num(s.lvl) <= level && s.needs.every((n) => camp.parts.includes(n))).map(([id]) => id);
const mine = (you) => (you?.camp?.camps ?? []).filter((c) => c.mine && Array.isArray(c.parts));

/** What `id` is for, for this traveller now: the camp they have yet to pitch, its next piece, then the craft that uses it. '' for what is no material. */
export function useOf(id, you, level = 1) {
  if (!Object.hasOwn(MATERIALS, id)) return '';
  const camps = mine(you), have = held(you, id), kit = RECIPES['camp-kit'].in;
  if (!camps.length && !held(you, 'camp-kit') && kit[id]) return goal(have, kit[id], 'a Camp Kit');
  for (const c of camps) for (const part of open(c, level)) { const cost = structureCost(part, c.oath)[id]; if (cost) return goal(have, cost, `the ${STRUCTURES[part].name}`); }
  const skill = skillLevel(num(you?.wilds?.xp?.crafting)), uses = Object.values(RECIPES).filter((r) => r.in[id]).sort((x, y) => (x.skill > skill) - (y.skill > skill) || !!y.out.gear - !!x.out.gear || x.skill - y.skill);
  if (uses.length) return goal(have, uses[0].in[id], uses[0].name);
  const part = Object.values(STRUCTURES).find((s) => s.cost[id] || (id.startsWith('raw-') && s.cost.raw));
  return part ? `Goes into ${a(part.name)}` : '';
}

const wants = (cost, you) => Object.entries(cost).filter(([m, n]) => held(you, m) < n).map(([m, n]) => `${n - held(you, m)} ${MATERIALS[m].name}`).join(', ');
/** The line that follows a finished step, comparing what the realm said before with what it says now. '' when nothing was finished. */
export function afterStep(was, now, level = 1) {
  if (!was?.camp || !now?.camp) return '';
  const before = new Map(mine(was).map((c) => [c.id, c.parts.length]));
  for (const c of mine(now)) {
    if (before.has(c.id) && c.parts.length <= before.get(c.id)) continue;
    const next = open(c, level)[0];
    if (!next) return 'This camp is whole. Everything you know how to raise is standing.';
    const short = wants(structureCost(next, c.oath), now);
    return short ? `Next for this camp: ${STRUCTURES[next].name}. Still to bring: ${short}.` : `Next for this camp: ${STRUCTURES[next].name}. You carry all it takes.`;
  }
  if (held(now, 'camp-kit') > held(was, 'camp-kit') && !mine(now).length) return 'Now find level, open ground outside the sanctuary, and pitch it from Camp.';
  return '';
}
