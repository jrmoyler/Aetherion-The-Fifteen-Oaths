// Open-world systems plugged into the authoritative simulation. Each module owns its own state,
// messages, tick and save data, so index.js stays a dispatcher. See docs/upgrades/OPEN_WORLD.md.
//
// A system may export any of:
//   id                         string: key in PlayerState (`you[id]`) and in the save file
//   init(S, opts)              once, after the world is populated
//   join(S, p, saved)          restore p[id] from saved?.[id]; must accept undefined and garbage
//   leave(S, p)                the player left the world
//   save(p)                    plain JSON for the save file
//   sig(p) / view(p, S)        change signature and public state for the 'you' message
//   world(S)                   merged into welcome.world
//   messages                   {type: (S, p, msg) => void}
//   tick(S, dt)
//   kill(S, p, mob)            p was credited with mob
//   cast(S, p, ability, slot, aim)   p released a technique
//   deed(S, p, deed)           a consequential act (see S.deed)
//   talk(S, p, npc, option)    first claim on an NPC; string | {text, options} | null
//   homeOffer(S, p, npc)      regional lead when the home ward is sealed
//   options(S, p, npc)         extra dialogue options [{id, label}]
//   choose(S, p, npc, option)  handle one of them; string reply, or null when it is not yours
//   greet(S, p, npc)           opening line of ordinary dialogue, or null for the default
//   price(S, p, npc)           multiplier on this NPC's asking price
//   service(S, p, npc)         string refusal when this NPC will not serve the player, else null
//   interact(S, p, id)         {t:'interact'} on anything that is not a shrine or NPC; true when handled
//   answer(S, p, id, option)  a choice at something that is no NPC, such as a cart; true when handled
//   respawnAt(S, p, shrineDistance)   {x, z} when the fallen player wakes somewhere nearer than the shrine
//   command(S, p, cmd, rest)   offline-only chat command; true when handled
import * as districts from './districts.js';
import * as property from './property.js'; // breakable, mendable street property
import * as ladder from './ladder.js'; // unlocks: the familiar, the night watch, the old camp
import * as covenant from './covenant.js';
import * as wilds from './wilds.js';
import * as camp from './camp.js';
import * as saga from './saga.js';
import * as records from './records.js'; // connect: best times, streaks, achievements, difficulty

import * as ult from './ultimates.js'; // ultimates: charge meter and the thirty Oath Ultimates

import * as prowess from './prowess.js'; // stagger meters, finishers and the style rank

import * as roads from './roads.js'; // stakes: who waits on the road between two pages of the story

import * as spellbook from './spellbook.js'; // matrix-sync: Eteru casts in the loadout

import * as identity from './identity.js'; // the rule each of the thirty heroes lives by

import * as path from './path.js'; // what a hero becomes by what they do: aspects, technique ranks, calling, ladder

import * as renown from './renown.js'; // the name each town gives you

import * as dungeons from './dungeons.js'; // the fifteen named dungeons

import * as places from './places.js'; // the towns, villages and watch houses between the capitals

import * as rescue from './rescue.js'; // who is stuck, and the little help offered

export const SYSTEMS = [covenant, wilds, camp, saga, records, ult, spellbook, prowess, roads, identity, path, renown, dungeons /* after the saga, whose places its doors stand beside */, places];

/** Call a hook on every system. */
export function each(hook, ...args) { for (const s of SYSTEMS) s[hook]?.(...args); }
/** First non-null, non-false answer wins. */
export function first(hook, ...args) {
  for (const s of SYSTEMS) { const r = s[hook]?.(...args); if (r) return r; }
  return null;
}
export const messageHandler = (type) => { for (const s of SYSTEMS) if (s.messages && Object.hasOwn(s.messages, type)) return s.messages[type]; return null; };

// Registered separately so additions to the core list remain independent.
SYSTEMS.push(districts);
SYSTEMS.push(property);
SYSTEMS.push(ladder); // after camp: it asks who may use what
SYSTEMS.push(rescue); // after records: a helped win is still marked when the records look at it

import * as gifts from './gifts.js'; // economy: what heroes give the towns
import * as daily from './daily.js'; // daily loop: the day's board
SYSTEMS.push(gifts, daily);
import * as home from './home.js'; // homes that are kept, and the thirty trades
SYSTEMS.push(home);

import * as regional from './regional.js'; // the fifteen regional events: yards, jobs, crews, marks
SYSTEMS.push(regional);
import * as trade from './trade.js'; // goods on the roads: carts, stock, prices
SYSTEMS.push(trade);
import * as coach from './coach.js'; // the public cars on eight of the roads
SYSTEMS.push(coach);

import * as services from './services.js'; // Tarin Esh and Dessa Rowan in person, and the four desks their company keeps
SYSTEMS.push(services);
import * as beasts from './beasts.js'; // the animals nobody fights, the realms' mounts and borrowed shapes
SYSTEMS.push(beasts); // after wilds: it uses its ground, its pouch limit and its skills
import * as meetings from './meetings.js'; // elements that meet: what answering matter does when a technique covers it
import * as rites from './rites.js'; // two ways into an Oath: by work and by trial
import * as upkeep from './upkeep.js'; // what each Oath runs on
SYSTEMS.push(meetings, rites, upkeep);
import * as wars from './wars.js'; // matches over ground that can be held
SYSTEMS.push(wars);
import * as town from './town.js'; // the capitals' rooms, their quarters' own things, the practice yards
import * as divert from './divert.js'; // leading a great guardian away instead of fighting it
SYSTEMS.push(town, divert); // last: their yards and posts keep off the ground everything else has taken
