// Who lives here. Each city has its own people, in clothes that suit its weather and its work, and its dyes run through
// all of them. No one here shares a body, a face or a costume with a hero (tools/characters/folk). Pure data and functions.

/** givers: oathkeeper, quartermaster, trainer, warden, chronicler, artisan. dye: how far the city's colours reach into cloth. */
export const CITIES = {
  'oath-01': { givers: ['kaftan', 'wrap', 'poncho', 'guard', 'cane', 'welder'], folk: ['farmer', 'welder', 'poncho', 'goodwife', 'wrap', 'reaper'], dye: .5 },
  'oath-02': { givers: ['hanbokw', 'deel', 'shield', 'jarl', 'clogs', 'parka'], folk: ['parka', 'deel', 'bunad', 'shepherd', 'goodwife', 'parka'], dye: .4 },
  'oath-03': { givers: ['shepherd', 'clogs', 'poncho', 'shield', 'shamma', 'tinker'], folk: ['deel', 'bunad', 'poncho', 'clogs', 'shepherd', 'farmer'], dye: .55 },
  'oath-04': { givers: ['stola', 'fisher', 'ronin', 'guard', 'philosopher', 'kimono'], folk: ['fisher', 'stola', 'robe', 'kimono', 'elder', 'silk'], dye: .5 },
  'oath-05': { givers: ['staffking', 'striped', 'shamma', 'janissary', 'wrap', 'reaper'], folk: ['striped', 'shamma', 'reaper', 'sari', 'cane', 'robe'], dye: .3 },
  'oath-06': { givers: ['yukata', 'hanbokw', 'ronin', 'guard', 'kimono', 'cane'], folk: ['yukata', 'hanfu', 'ronin', 'hanbokw', 'kimono', 'fisher'], dye: .5 },
  'oath-07': { givers: ['silk', 'ankara', 'farmer', 'jarl', 'shepherd', 'gardener'], folk: ['gardener', 'goodwife', 'farmer', 'ankara', 'kaftan', 'shepherd'], dye: .4 },
  'oath-08': { givers: ['doctor', 'tailor', 'tinker', 'guard', 'judge', 'gardener'], folk: ['gardener', 'doctor', 'welder', 'goodwife', 'tailor', 'farmer'], dye: .5 },
  'oath-09': { givers: ['shamma', 'agbada', 'stola', 'guard', 'philosopher', 'elder'], folk: ['stola', 'agbada', 'philosopher', 'shamma', 'sari', 'elder'], dye: .55 },
  'oath-10': { givers: ['kaftan', 'silk', 'deel', 'jarl', 'yukata', 'tinker'], folk: ['silk', 'robe', 'yukata', 'kaftan', 'deel', 'kimono'], dye: .5, cloth: '#5a4a9c' },
  'oath-11': { givers: ['sari', 'clogs', 'ronin', 'guard', 'yukata', 'tailor'], folk: ['bunad', 'yukata', 'tailor', 'doctor', 'shepherd', 'clogs'], dye: .35 },
  'oath-12': { givers: ['hanbokw', 'kaftan', 'shield', 'janissary', 'cane', 'poncho'], folk: ['poncho', 'hanbokw', 'sari', 'farmer', 'kaftan', 'goodwife'], dye: .6, cloth: '#a01c2a' },
  'oath-13': { givers: ['maharaja', 'hanbokw', 'kaftan', 'ronin', 'hanfu', 'tailor'], folk: ['hanfu', 'kaftan', 'yukata', 'silk', 'hanbokw', 'striped'], dye: .5 },
  'oath-14': { givers: ['robe', 'striped', 'deel', 'janissary', 'goodwife', 'tinker'], folk: ['tailor', 'tinker', 'robe', 'striped', 'clogs', 'agbada'], dye: .55 },
  'oath-15': { givers: ['sultan', 'farmer', 'tinker', 'guard', 'goodwife', 'welder'], folk: ['welder', 'tinker', 'farmer', 'tailor', 'clogs', 'poncho'], dye: .5 },
};
const ROLES = ['oathkeeper', 'quartermaster', 'trainer', 'warden', 'chronicler', 'artisan'], home = (oath) => CITIES[oath] ?? CITIES['oath-01'];

/** The two of the company of the road with no desk of their own (shared/sim/services.js): one body and one coat wherever they stand. */
const ROAD = { wayfarer: { body: 'deel', dyes: ['#b8b3a6', '#565c63', .8] }, handler: { body: 'bunad', dyes: ['#4d6b2f', '#5d6a3c', .95] } };
/** Roles with something on their back (props.js PACKS). */
export const PACKED = new Set(['wayfarer']);
/** The body a quest giver wears. */
export const castRole = (role, oath) => ROAD[role]?.body ?? home(oath).givers[Math.max(0, ROLES.indexOf(role))];
/** What is dyed into a quest giver's clothes. */
export const roleDyes = (role, oath, palette) => ROAD[role]?.dyes ?? dyesOf(oath, castRole(role, oath), palette);
/** Two dyes and how strongly they take. Watchmen wear the city's uniform outright. */
export function dyesOf(oath, body, palette) { const city = home(oath); return [city.cloth ?? palette.accent, palette.secondary, /^(guard|janissary)/.test(body) ? .92 : city.dye]; }
/** The light body a passer-by wears. `variety` bounds how many different people one city may load. */
export function castTrade(job, oath, seed, variety = 4) {
  const { givers, folk } = home(oath), id = job === 'guard' ? givers[3] : folk[Math.abs(seed * 7 + (seed >> 3)) % Math.min(variety, folk.length)];
  return `${id}-far`;
}

const LINES = {
  porter: ['Mind the crate.', 'Heavier than it looks.', 'North gate wants this by dusk.'], minstrel: ['Any requests?', 'This one is about you.', 'Third verse is the good one.'],
  scribe: ['How do you spell your name?', 'It goes in the record either way.', 'Hold still. I am describing you.'], baker: ['Still warm.', 'Eat before you fight.', 'Last loaf. Honest.'],
  pilgrim: ['Fourteen shrines down.', 'Walk well.', 'The road is longer at night.'], courier: ['Coming through.', 'Letter for the warden.', 'Out of the lane, please.'],
  guard: ['Blades sheathed inside the walls.', 'Quiet watch. So far.', 'Eyes on the road.'], sweeper: ['I just did that step.', 'Boots, please.', 'It never ends.'],
  // People already holding the tools of their own work speak about that instead.
  fisher: ['Nets were full this morning.', 'Tide turns at noon.', 'Something big is down there.'], farmer: ['Good soil, bad neighbours.', 'Rain by evening.', 'The boars got the turnips.'], reaper: ['Row is not going to dig itself.', 'Long day. Good day.'],
  gardener: ['Do not step on that one.', 'It bites if you water it late.', 'Everything grows back.'], goodwife: ['Eggs. Fresh ones.', 'You look thin.', 'Home before dark, I said.'], shepherd: ['Lost one near the ridge.', 'They hear things before we do.'],
  doctor: ['Any cough? Any at all?', 'Do not drink from the pools.', 'You will live. Probably.'], tailor: ['That seam will not hold.', 'I can take that in.', 'Stand straight.'], cane: ['I walked that road twice.', 'Slow is also a speed.'], philosopher: ['Who taught you to hurry?', 'I wrote that down somewhere.'], judge: ['Speak clearly.', 'It will be noted.'],
};
/** What people say when something happens. {n}: the name you go by here, {el}: the element. Ten or so each. */
export const SAY = {
  notice: ['Did you hear that?', 'What was that?', 'Somebody is practising.', 'That shook the shutters.', 'Aim it at the sky, please.', 'Every week, somebody new.', 'My ears.', 'Is that allowed here?', 'Good form. Wrong place.', 'There it goes again.'],
  yield: ['Give them room.', 'Step back, step back.', 'I am moving, I am moving.', 'Mind the street!', 'Watch where that lands.', 'Not over here!', 'Wider. They need it wider.', 'Excuse me. Quickly.', 'Someone will lose a hat.', 'Round the side, come on.'],
  feared: ['That is {el}. Keep it away from us.', '{el}? Here?', 'We do not play with {el} here.', 'Put the {el} out!', 'My mother warned me about {el}.', 'Not {el}. Anything but {el}.', 'Who let {el} through the gate?', 'You know what {el} does to this place?', 'Take the {el} outside the walls.', 'I can smell the {el} from here.'],
  fight: ['Get inside!', 'Behind the wall, quick!', 'Not here!', 'Leave it, leave it, run!', 'Heads down!', 'Fetch the watch!', 'Away from the street!', 'Where is my brother?', 'Under cover, all of you!', 'Do not stop to look!'],
  boss: ['It is inside the walls!', 'Look at the size of it!', 'Run! Do not look back!', 'Out of its reach!', 'Somebody has to stop that!', 'It can see us!', 'Leave the cart!', 'To the houses! Go!', 'I thought they were only stories!', 'Keep something solid behind you!'],
  // Said to somebody who carries five pieces of the Weave or more (shared/saga/fragments.js).
  bearer: ['Is that it? In the bag?', 'My cousin says that it hums.', 'You are the last one, are you not?', 'I thought that you would be taller.', 'Do not set it down near the bread.', 'Did our piece go in quietly?', 'The Archivist stood just there, once.', 'Nobody owns you. What is that like?', 'I will not ask to see it. Could I see it?', 'The dogs knew that you were coming.'],
  hide: ['Is it still there?', 'Keep down.', 'Do not breathe so loud.', 'I cannot look.', 'Tell me when it is over.', 'Who is winning?', 'Stay behind me.', 'We should have gone to my sister\'s.', 'I can see its feet.', 'Quiet. Listen.'],
  after: ['Is it over?', 'You first.', 'Count everyone.', 'My legs are still shaking.', 'Look at the state of the street.', 'I left my basket somewhere.', 'Slowly. It may come back.', 'We are all here. We are all here.', 'I need to sit down.', 'Well. That was a morning.'],
  cheer: ['Did you see that?', 'It is down!', 'Remember that face.', 'The drinks are on my cousin!', 'They stood and it fell!', 'We owe you a supper.', 'I will tell this one badly for years.', 'The whole street thanks you!', 'You kept us whole.', 'Nobody else would have stayed.'],
  broke: ['That was ours.', 'Who is going to mend that?', 'It stood there since my father\'s time.', 'Look what you did.', 'Do you know what that cost?', 'You break it and walk on. Of course.', 'We only just painted it.', 'Somebody worked on that all winter.', 'The warden will hear of this.', 'Oh, not that one.'],
  mend: ['It looks better than before.', 'You did not have to. Thank you.', 'There. Good as it was.', 'Good hands.', 'Not many come back to fix it.', 'That holds. That holds well.', 'I will tell the others who did that.', 'Now that is a kindness.'],
  shun: ['Keep walking.', 'That is the one they talk about.', 'Eyes down. They will pass.', 'We are closed.', 'I have nothing for you.', 'Not in front of the children.', 'Someone should fetch the warden.', 'I know what you did.', 'Come away. Come away now.', 'You are not welcome at my door.'],
  shunned: ['That is the {n}.', 'Careful. {n}.', 'We know you, {n}.', 'Hide the good plates. {n}.', '{n}. Of all the days.', 'The {n} is back.', 'Mend it or leave, {n}.', 'I would not turn my back on the {n}.', 'They let the {n} walk about?', 'You heard what the {n} did?'],
  warm: ['Good to see you.', 'You are always welcome here.', 'My door is open.', 'Safe road, friend.', 'They speak well of you.', 'Come by for soup.', 'The street feels safer already.', 'You did right by us.', 'Look who it is.', 'Tell me you ate something.'],
  hailed: ['It is the {n}!', 'Walk well, {n}.', 'The {n}, on our street!', 'My son wants to be a {n}.', 'Here is to you, {n}.', '{n}! Over here!', 'We sleep better, {n}.', 'Make way for the {n}.', 'That is the {n}. The very one.', 'Anything you need, {n}.'],
  gather: ['Again! Do that again!', 'Watch the hands.', 'I could look at this all day.', 'Give them a little room, everyone.', 'See? That is how it is done.', 'My cousin does it slower.', 'Best seat in the city.', 'Oh, that was a good one.', 'Do the big one!', 'Hush. They are thinking.'],
};
export const lineFor = (job, mood, roll, body) => { const list = SAY[mood] ?? (job !== 'guard' && LINES[body] || LINES[job] || LINES.pilgrim); return list[Math.abs(Math.floor(roll)) % list.length]; };
/** A chooser that remembers: no line comes back while any of the last few is still in people's ears. */
export function makeWords(memory = 6) {
  const said = []; let at = 0;
  return (mood, roll, names = {}) => {
    const list = SAY[mood], n = list.length;
    for (let i = 0; i < n; i++) {
      const raw = list[(Math.abs(Math.floor(roll)) + i) % n]; if (said.includes(raw) || /\{(\w+)\}/.test(raw) && raw.match(/\{(\w+)\}/g).some((k) => !names[k.slice(1, -1)])) continue;
      said[at++ % memory] = raw; return raw.replace(/\{(\w+)\}/g, (_, k) => names[k]).replace(/^./, (c) => c.toUpperCase());
    }
    return null;
  };
}
