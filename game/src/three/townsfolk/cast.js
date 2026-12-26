// Who lives here. Each city has its own people, in clothes that suit its weather and its work, and its dyes run through
// all of them. No one here shares a body, a face or a costume with a hero (tools/characters/folk). Pure data and functions.

/** givers: oathkeeper, quartermaster, trainer, warden, chronicler, artisan. dye: how far the city's colours reach into cloth. */
export const CITIES = {
  'oath-01': { givers: ['sultan', 'wrap', 'poncho', 'guard', 'cane', 'welder'], folk: ['farmer', 'welder', 'poncho', 'goodwife', 'wrap', 'reaper'], dye: .5 },
  'oath-02': { givers: ['king', 'deel', 'shield', 'jarl', 'shepherd', 'parka'], folk: ['parka', 'deel', 'bunad', 'shepherd', 'goodwife', 'parka'], dye: .4 },
  'oath-03': { givers: ['shepherd', 'clogs', 'poncho', 'shield', 'cane', 'tinker'], folk: ['deel', 'bunad', 'poncho', 'clogs', 'shepherd', 'farmer'], dye: .55 },
  'oath-04': { givers: ['philosopher', 'fisher', 'ronin', 'guard', 'stola', 'kimono'], folk: ['fisher', 'stola', 'robe', 'kimono', 'elder', 'silk'], dye: .5 },
  'oath-05': { givers: ['staffking', 'striped', 'shamma', 'janissary', 'elder', 'reaper'], folk: ['striped', 'shamma', 'reaper', 'sari', 'cane', 'robe'], dye: .3 },
  'oath-06': { givers: ['hanfu', 'hanbokw', 'ronin', 'guard', 'yukata', 'cane'], folk: ['yukata', 'hanfu', 'ronin', 'hanbokw', 'kimono', 'fisher'], dye: .5 },
  'oath-07': { givers: ['staffking', 'ankara', 'farmer', 'jarl', 'shepherd', 'gardener'], folk: ['gardener', 'goodwife', 'farmer', 'ankara', 'kaftan', 'shepherd'], dye: .4 },
  'oath-08': { givers: ['doctor', 'tailor', 'tinker', 'guard', 'judge', 'gardener'], folk: ['gardener', 'doctor', 'welder', 'goodwife', 'tailor', 'farmer'], dye: .5 },
  'oath-09': { givers: ['maharaja', 'agbada', 'stola', 'guard', 'philosopher', 'elder'], folk: ['stola', 'agbada', 'philosopher', 'shamma', 'sari', 'elder'], dye: .55 },
  'oath-10': { givers: ['sultan', 'silk', 'deel', 'jarl', 'yukata', 'tinker'], folk: ['silk', 'robe', 'yukata', 'kaftan', 'deel', 'kimono'], dye: .5, cloth: '#5a4a9c' },
  'oath-11': { givers: ['judge', 'clogs', 'ronin', 'guard', 'yukata', 'tailor'], folk: ['bunad', 'yukata', 'tailor', 'doctor', 'shepherd', 'clogs'], dye: .35 },
  'oath-12': { givers: ['king', 'kaftan', 'shield', 'janissary', 'cane', 'poncho'], folk: ['poncho', 'hanbokw', 'sari', 'farmer', 'kaftan', 'goodwife'], dye: .6, cloth: '#a01c2a' },
  'oath-13': { givers: ['maharaja', 'hanbokw', 'kaftan', 'ronin', 'hanfu', 'tailor'], folk: ['hanfu', 'kaftan', 'yukata', 'silk', 'hanbokw', 'striped'], dye: .5 },
  'oath-14': { givers: ['robe', 'striped', 'deel', 'janissary', 'tailor', 'tinker'], folk: ['tailor', 'tinker', 'robe', 'striped', 'clogs', 'agbada'], dye: .55 },
  'oath-15': { givers: ['sultan', 'farmer', 'tinker', 'guard', 'tailor', 'welder'], folk: ['welder', 'tinker', 'farmer', 'tailor', 'clogs', 'poncho'], dye: .5 },
};
const ROLES = ['oathkeeper', 'quartermaster', 'trainer', 'warden', 'chronicler', 'artisan'], home = (oath) => CITIES[oath] ?? CITIES['oath-01'];

/** The body a quest giver wears. */
export const castRole = (role, oath) => home(oath).givers[Math.max(0, ROLES.indexOf(role))];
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
const FRIGHT = ['Get back!', 'Not here!', 'Run!'], CHEER = ['Did you see that?', 'It is down!', 'Remember that name.'];
export const lineFor = (job, mood, roll, body) => { const list = mood === 'fear' ? FRIGHT : mood === 'cheer' ? CHEER : job !== 'guard' && LINES[body] || LINES[job] || LINES.pilgrim; return list[Math.abs(Math.floor(roll)) % list.length]; };
