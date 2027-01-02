// How each capital works: its own institution and the three posts it staffs, with the hours the trades keep. The work is
// shown by townsfolk at the posts (game/src/three/workposts.js) and the hours are written on each one and in the road book.
// Nothing is ever shut to a traveller: shops, shrines and quest givers keep no hours, and a post out of hours has a deputy.
// Canon: 21 NPC_CIVILIZATION_SYSTEM, "Fifteen local work patterns" and "Daily schedule and priority".
import { OATHS } from './oaths.js';
import { propertyOf } from './property.js';
import { GIFTS, piecesOf } from './gifts.js';

/** A post: what is done there, the thing it is done at (openworld/regional.js), from and to hour, and what the crew says. */
const post = (name, at, from, to, say, show = false) => ({ name, at, from, to, say, show });
const WORK = [
  ['the workshop assemblies', post('Vent inspection', 'vent', 5, 10, 'Vents first, furnaces after.'), post('Apprentice repairs', 'valve', 10, 15, 'Break it, mend it, learn it.'), post('The furnace shift', 'canister', 17, 23, 'We ate in the cool court. Now the hot work.')],
  ['the collection councils', post('Insulation repairs', 'valve', 10, 14, 'Quick, while the thaw holds.'), post('Copying', 'board', 14, 19, 'The vault is shut. The reading is not.'), post('The reading room', 'jars', 19, 24, 'Come in and get warm.')],
  ['the tower cooperative', post('The dawn cable check', 'rod', 4, 9, 'Every cable, every dawn.'), post('The courier desk', 'satchel', 9, 14, 'Urgent letters go before paid ones.'), post('Listening hours', 'gauge', 17, 22, 'Sit in. You can hear it coming.')],
  ['the harbour assembly', post('The flow record', 'gauge', 5, 9, 'Tide first. Then the boats.'), post('Canal upkeep', 'sluice', 9, 15, 'Dry hours, so we dig.'), post('The water share', 'basket', 16, 21, 'Water goes round, lock or no lock.')],
  ['the terrace council', post('The quiet survey', 'gauge', 4, 9, 'Hush. We are listening to the rock.'), post('Stair repairs', 'beam', 9, 15, 'Mind the third step.'), post('The load map', 'board', 16, 21, 'Anyone may check our sums.')],
  ['the performance commons', post('The reed garden', 'patch', 6, 11, 'The next song is growing here.'), post('The weaving', 'baffle', 11, 16, 'The notices are written as well as sung.'), post('The evening performance', 'banner', 18, 23, 'Sit anywhere. The ground is as good as a seat.', true)],
  ['the tending circle', post('Graft inspection', 'plug', 6, 11, 'It has taken. Look.'), post('Fruit picking', 'basket', 11, 16, 'One for the basket, one for the bees.'), post('The common meal', 'folk', 17, 21, 'There is always one more bowl.')],
  ['the open laboratory', post('The water test', 'jars', 6, 11, 'Clear. Write it down anyway.'), post('The filter change', 'canister', 11, 16, 'Old one out. Do not smell it.'), post('The second sample', 'jars', 17, 21, 'Somebody else checks. That is the rule.')],
  ['the sanctuary council', post('The clinic', 'board', 5, 12, 'Who was first? No, who is worst?'), post('The meadow', 'patch', 12, 17, 'Mind the nests.'), post('The ward lamps', 'lamp', 17, 21, 'Low light after this. Things sleep here.')],
  ['the research circle', post('Supply receipt', 'crate', 8, 13, 'Count it twice.'), post('Roost watch', 'nest', 13, 18, 'They were here before the lenses.'), post('The dry-sky watch', 'gauge', 20, 3, 'Ask us anything but the time.')],
  ['the bench', post('The registry', 'board', 6, 12, 'I can tell you it is open. Not who came.'), post('The public counter', 'satchel', 12, 17, 'The address never moves. We checked.'), post('The hearing', 'folk', 18, 22, 'Both sides, then supper.')],
  ['the kin assembly', post('The pasture turn', 'patch', 5, 10, 'This field rests now. So do we.'), post('Packing and fibre', 'crate', 10, 15, 'Warm things, for whoever is cold.'), post('The kin table', 'folk', 17, 22, 'Nobody has to give. Everybody eats.')],
  ['the troupe', post('Carpentry', 'beam', 7, 12, 'This door is a real one.'), post('The plain-route check', 'board', 12, 17, 'The way out is where it says.'), post('The performance', 'baffle', 19, 23, 'The exits stay open. We insist.', true)],
  ['the route commune', post('The clock check', 'clock', 5, 9, 'Late is allowed. Unsafe is not.'), post('Cargo dispatch', 'crate', 9, 15, 'They have rested. Now they go.'), post('The wildlife crossing', 'screen', 17, 22, 'Everybody stops for deer.')],
  ['the works council', post('The machine check', 'valve', 5, 10, 'Look first. Then switch it on.'), post('Salvage sorting', 'crate', 10, 15, 'Nothing here is rubbish yet.'), post('The hand shift', 'brake', 17, 22, 'So we remember how.')],
];
export const INSTITUTIONS = Object.freeze(OATHS.map((o, i) => Object.freeze({ oath: o.id, name: WORK[i][0], posts: Object.freeze(WORK[i].slice(1)) })));
export const INSTITUTION = Object.freeze(Object.fromEntries(INSTITUTIONS.map((x) => [x.oath, x])));

/** Whether a post is staffed at this hour of the day; a watch may run past midnight. */
export const staffed = (p, hour) => (p.from < p.to ? hour >= p.from && hour < p.to : hour >= p.from || hour < p.to);
/** Hours until a post next opens, or 0 while it is staffed. */
export const opensIn = (p, hour) => (staffed(p, hour) ? 0 : (p.from - hour + 24) % 24);
/** Which post the town is at now (its index), or -1 while it rests. */
export const shift = (oath, hour) => INSTITUTION[oath].posts.findIndex((p) => staffed(p, hour));
const bell = (h) => (h % 24 === 0 ? 'midnight' : h % 24 === 12 ? 'noon' : `${h % 12} ${h % 24 < 12 ? 'in the morning' : h < 18 ? 'in the afternoon' : 'in the evening'}`);
/** The hours as they are written on a post. */
export const hoursOf = (p, hour) => (staffed(p, hour) ? `${p.name}. Working until ${bell(p.to)}.` : `${p.name}. Opens at ${bell(p.from)}. A deputy answers until then.`);
/** A line for the road book: what the town is at, and what comes next. */
export function working(oath, hour) {
  const { name, posts } = INSTITUTION[oath], i = shift(oath, hour), next = posts.filter((p) => !staffed(p, hour)).sort((a, b) => opensIn(a, hour) - opensIn(b, hour))[0], who = name[0].toUpperCase() + name.slice(1);
  return `${who} ${/s$/.test(name) && !/commons$/.test(name) ? 'are' : 'is'} ${i < 0 ? 'resting' : `at work: ${posts[i].name.toLowerCase()}, until ${bell(posts[i].to)}`}. Next, ${next.name.toLowerCase()} at ${bell(next.from)}.`;
}

/** Where a post may stand, as angle and distance from the arrival stone, first that fits. The way to the shrine stays clear. */
const ANGLES = [-.62, .62, -.3, .3, -.95, .95, -1.35, 1.35, -1.8, 1.8, 2.3, -2.3], RINGS = [19, 23, 27, 15, 31];
export function choosePosts(city, free) {
  const { spawn } = city, out = [], theirs = [...propertyOf(city.oathId), ...GIFTS.flatMap((g) => piecesOf(city.oathId, g.id))]; // what the town owns, or may be given
  const ok = (x, z) => free(x, z) && out.every((p) => Math.hypot(p.x - x, p.z - z) > 11) && Math.hypot(city.shrine.x - x, city.shrine.z - z) > 8 && city.npcs.every((n) => Math.hypot(n.x - x, n.z - z) > 6) && theirs.every((e) => Math.hypot(e.x - x, e.z - z) > 3.6);
  for (const r of RINGS) for (const a of ANGLES) {
    if (out.length === 3) return out;
    const yaw = spawn.ry + Math.PI + a, x = spawn.x + Math.sin(yaw) * r, z = spawn.z + Math.cos(yaw) * r;
    if (ok(x, z)) out.push({ x, z, ry: Math.atan2(spawn.x - x, spawn.z - z) });
  }
  return out;
}
/** Where a watchman is on the round of these points at time t (seconds): a walk, and a halt at each. */
export function round(points, t, out = {}) {
  const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q.x - p.x, q.z - p.z) / 1.15 + 9; }), all = legs.reduce((a, b) => a + b, 0); let k = ((t % all) + all) % all, i = 0;
  while (k >= legs[i]) k -= legs[i++];
  const p = points[i], q = points[(i + 1) % points.length], f = Math.max(0, (k - 9) / (legs[i] - 9)); out.x = p.x + (q.x - p.x) * f; out.z = p.z + (q.z - p.z) * f; out.halt = f === 0; return out;
}
