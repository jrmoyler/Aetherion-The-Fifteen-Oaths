// The company of the road in person (words and numbers: shared/saga/services.js, their tales: shared/saga/company.js).
// Tarin Esh stands near the arrival stone of every town, because he walks behind whoever is asking: two of him are never in
// sight of one another. Dessa Rowan keeps to the Graft Sanctuary. Oda Kesh and Una Brin are the chroniclers they always were.
//   state      p.company = {learned: [fault id], handy, warned, sound, asked: {oath: when}}   (times on S.t; saved as what is left)
//   you.company  {open: [service id], learned, handy, warned, sound}                          (times as server time, 0 = not now)
//   dialogue   co-records[:oath], co-care, co-send[:material], co-routing[:n], co-school, co-try:<fault>:<hand>
//   event      {type:'mark', x, z, label}   to the player alone: a place someone at a desk pointed out, for the map
import { OATHS, OATH_BY_ID, ROUTES } from '../oaths.js';
import { MATERIALS } from '../crafting.js';
import { SERVICES, TERMS, FOREWARNED, RECOLLECTION, FAULTS } from '../saga/services.js';
import { SAFE_RADIUS } from './world.js';
import { mountUnlocked } from './motion.js';
import { segDist2 } from './util.js';
import { listRifts } from './rifts.js';
import { activeEvents } from './events.js';
import * as covenant from './covenant.js';
import * as camp from './camp.js';
import { touch as wildsTouch } from './wilds.js';

export const id = 'company';
const PREFIX = 'co-';
const realm = (oath) => OATH_BY_ID[oath].name.replace(/^The /, 'the ');
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const wayTo = (a, b) => WAYS[Math.round(Math.atan2(b.x - a.x, b.z - a.z) / (Math.PI / 4) + 8) % 8]; // +Z is north, +X is east
const paces = (d) => `${Math.max(50, Math.round(d / 50) * 50)} paces`;
const minutes = (ms) => `${Math.max(1, Math.round(ms / 60000))} minute${ms < 90000 ? '' : 's'}`;

// ---------- the two who had nowhere to stand ----------
/** On the open stones round the arrival point, off the line to the shrine and on the side away from the trainer. */
function spotBy(s, ahead, side) {
  const { spawn, shrine } = s, l = Math.hypot(shrine.x - spawn.x, shrine.z - spawn.z) || 1, dx = (shrine.x - spawn.x) / l, dz = (shrine.z - spawn.z) / l;
  const t = s.npcs.find((n) => n.role === 'trainer') ?? spawn, away = (t.x - spawn.x) * dz - (t.z - spawn.z) * dx > 0 ? -1 : 1;
  const x = spawn.x + dx * ahead + dz * side * away, z = spawn.z + dz * ahead - dx * side * away;
  return { x, y: spawn.y, z, ry: Math.atan2(spawn.x - x, spawn.z - z) };
}
export function init(S) {
  const stand = (s, role, name, at) => {
    const n = { id: `n-${s.oathId}-${role}`, k: 'n', team: 0, name, oath: s.oathId, cls: null, model: `npc-${role}`, role, lvl: 30, ...at, anim: 'idle', hp: 1000, mhp: 1000, alive: true, st: [], fxVer: 0, tgt: null, radius: 0.5 };
    S.addEnt(n); S.npcs.push(n);
  };
  for (const s of S.sanctuaries) stand(s, 'wayfarer', 'Tarin Esh', spotBy(s, 7, 6));
  const graft = S.sanctuaries.find((s) => s.oathId === SERVICES.care.oath);
  stand(graft, 'handler', 'Dessa Rowan', spotBy(graft, 10, -11));
}

// ---------- what a player keeps ----------
const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const left = (S, v, most) => (Number.isFinite(v) && v > 0 ? S.t + Math.min(v, most) : 0);
export function join(S, p, saved) {
  const c = plain(plain(saved).company), learned = Array.isArray(c.learned) ? c.learned : [];
  p.company = { learned: FAULTS.filter((f) => learned.includes(f.id)).map((f) => f.id), handy: c.handy === true, warned: left(S, c.warned, FOREWARNED.ms), sound: left(S, c.sound, TERMS.small.sound), asked: {}, now: () => S.t, v: 0 };
}
export function save(p) {
  const c = p.company, t = c.now();
  return { learned: [...c.learned], handy: c.handy, warned: Math.max(0, Math.round(c.warned - t)), sound: Math.max(0, Math.round(c.sound - t)) };
}
export const open = (p, key) => !!p.company && !!p.saga?.done.has(SERVICES[key].after);
const termsOf = (p, key) => TERMS[p.saga.choices[SERVICES[key].key]] ?? TERMS[{ records: 'redact', care: 'pool', routing: 'office', school: 'open' }[key]];
export const sig = (p) => (p.company ? `${p.company.v}|${Object.keys(SERVICES).filter((k) => open(p, k)).length}` : '');
export function view(p, S) {
  const c = p.company, until = (t) => (t > S.t ? Math.round(S.wall0 + t) : 0);
  return { open: Object.keys(SERVICES).filter((k) => open(p, k)), learned: [...c.learned], handy: c.handy, warned: until(c.warned), sound: until(c.sound) };
}
function keep(p) { p.company.v++; p.youDirty = true; p.saveDirty = true; }

// ---------- at the desk ----------
/** Say something and offer these options, with a way back to the rest of the conversation. */
function speak(S, p, npc, text, options = [], back = true) {
  S.evTo(p, { type: 'npc', id: p.id, npc: npc.id, name: npc.name, role: npc.role, text, options: [...options, ...(back ? [{ id: 'sg:more', label: 'Something else' }] : []), { id: 'bye', label: 'Farewell' }] });
  return true;
}
const mark = (S, p, x, z, label) => S.evTo(p, { type: 'mark', id: p.id, x: Math.round(x), z: Math.round(z), label });
const about = (npc, key) => npc.role === SERVICES[key].role && (!SERVICES[key].oath || SERVICES[key].oath === npc.oath);

/** The towns a record can be asked for from here: the ends of the roads that leave this one. */
const roadsFrom = (oath) => ROUTES.filter((r) => r.includes(oath)).map((r) => (r[0] === oath ? r[1] : r[0]));
function readRoad(S, p, from, to) {
  const T = termsOf(p, 'records'), [ax, az] = OATH_BY_ID[from].center, [bx, bz] = OATH_BY_ID[to].center, d = Math.hypot(bx - ax, bz - az);
  const near = (o, r) => segDist2(o.x, o.z, ax, az, bx, bz) < r * r, lairs = S.camps.filter((c) => !c.storyEncounter && near(c, 80)), worst = lairs.reduce((a, c) => Math.max(a, c.level), 0), tears = S.rifts.list.filter((r) => near(r, 120)).length;
  const exact = T.round === 1, lvl = exact ? worst : Math.ceil(worst / T.round) * T.round;
  const fact = [`Fact: ${paces(d - 2 * SAFE_RADIUS)} from wall to wall, ${wayTo({ x: ax, z: az }, { x: bx, z: bz })}.`,
    !lairs.length ? 'No camp of creatures stands near the line.' : exact ? `${lairs.length} camp${lairs.length > 1 ? 's' : ''} of creatures near the line, the worst of level ${worst}.` : `Some camps of creatures near the line, none worse than level ${lvl} when this was copied.`,
    exact && tears ? `${tears === 1 ? 'A tear was' : `${tears} tears were`} open beside it this morning.` : '',
    exact ? '' : 'There is a page out. I know which one. I am not going to say.'].filter(Boolean).join(' ');
  return `"${fact} Recollection: ${RECOLLECTION[to].replace(/^I /, 'I ')}"`;
}
/** Where a doubt about a realm is properly taken: its chronicler, while the realm has no answer on record. */
const unsettled = (p, oath) => !p.saga.choices[`set-${oath.slice(5)}`] && !p.saga.choices[`rev-${oath.slice(5)}`];
function records(S, p, npc, to) {
  const T = termsOf(p, 'records'), ends = roadsFrom(npc.oath), menu = ends.slice(0, 6).map((o) => ({ id: `co-records:${o}`, label: `The road to ${realm(o)}` }));
  if (!to) return speak(S, p, npc, T.wait ? '"Which one? I shall have to send to the host before I open the book, and the host may be at lunch. But what you get will be right."' : '"Which one? You can have it straight away. It is a copy, mind you. I was tidy when I made it, and the road has been outdoors ever since."', menu);
  if (!ends.includes(to)) return '"I have only walked the ones that go out from here. Ask me for another when we are standing on it."';
  if (T.wait) {
    const at = p.company.asked[to];
    if (!(at <= S.t)) {
      if (!at) p.company.asked[to] = S.t + T.wait;
      return speak(S, p, npc, at ? '"Not yet. They are being asked. It is a good sign, they have put the kettle on."' : `"I have sent to the host on the way to ${realm(to)}. Give them a minute or two. Ask me again, here or in the next town, it is all one to me."`, menu.filter((m) => m.id !== `co-records:${to}`));
    }
    delete p.company.asked[to];
  }
  p.company.warned = S.t + FOREWARNED.ms; keep(p);
  const [x, z] = OATH_BY_ID[to].center;
  mark(S, p, x, z, OATH_BY_ID[to].name);
  const who = unsettled(p, to) ? ` If it is wrong, the one to tell is ${covenantName(S, to)}. They have a question open there, and it is the proper desk.` : ` If it is wrong, tell ${covenantName(S, to)}, and they will put it right at the desk.`;
  S.sysTo(p, `You know this road now. For ${minutes(FOREWARNED.ms)}, fewer will catch you out on any road.`);
  return speak(S, p, npc, readRoad(S, p, npc.oath, to).slice(0, -1) + who + '"', menu.filter((m) => m.id !== `co-records:${to}`));
}
const covenantName = (S, oath) => S.ents.get(`n-${oath}-chronicler`)?.name ?? 'the chronicler';

function care(S, p, npc) {
  const T = termsOf(p, 'care');
  if (!mountUnlocked(p)) return '"You have not got one yet. Come back when something has agreed to carry you."';
  if (p.combatUntil > S.t) return '"Not while you are both blowing like that. Stand still a minute."';
  const again = p.company.sound > S.t;
  p.company.sound = S.t + T.sound; keep(p);
  S.sysTo(p, `Your mount is sound. For ${minutes(T.sound)} it will keep its feet, and you your seat, through heavier blows.`);
  return again ? '"Back already? Good. Feet, please. No, his."' : T.load > 20
    ? '"Feet first. Good. This strap has been on the wrong hole for a week, and he did not like to say. There. If he stops, get down and look. He will have a reason."'
    : '"I have got time, so we will do it properly. Feet. Teeth. And now walk away from him, and see if he comes. There you are. He likes you. Do not let it go to your head."';
}
function sendLoad(S, p, npc, mat) {
  const T = termsOf(p, 'care');
  if (!p.camp?.camps.length) return '"To which camp? You have not got one. They are good, but they are not that good."';
  const have = Object.entries(p.wilds?.materials ?? {}).filter(([m, n]) => n > 0 && MATERIALS[m] && m !== 'camp-kit').sort((a, b) => b[1] - a[1]).slice(0, 6);
  const menu = have.map(([m, n]) => ({ id: `co-send:${m}`, label: `${Math.min(n, T.load)} ${MATERIALS[m].name} (${T.coins}g)` }));
  if (!mat) return speak(S, p, npc, !have.length ? '"You are not carrying anything. That is no reason to look so sorry."' : T.load > 20 ? `"Up to ${T.load} of anything, one sort to a load. It goes to the store at your camp, at a walk. ${T.coins} coins, and it says on the wall where they go."` : `"${T.load}, at the most, and one sort at a time. ${T.coins} coins. The mule will want to smell it first."`, menu);
  if (!have.some(([m]) => m === mat)) return '"You had some of that a moment ago, I am sure."';
  if (p.gold < T.coins) return '"Somebody has to pay for the bucket. Come back when you can, it will keep."';
  const n = camp.send(S, p, mat, T.load);
  if (!n) return '"There is no more room in your store. They would only have to carry it back."';
  p.gold -= T.coins; wildsTouch(p); keep(p);
  return `"${n} ${MATERIALS[mat].name}. Off they go. Nobody is to run, and that includes you."`;
}

/** Live trouble nearest to the player, from what the world itself knows. */
function sightings(S, p) {
  const at = (o) => Math.hypot(o.x - p.x, o.z - p.z);
  const tears = listRifts(S).map((r) => ({ x: r.x, z: r.z, tier: r.tier, oath: r.oath, label: 'A tear, as reported', what: 'A tear', n: 1 + (r.tier + r.id.length) % 3 }));
  const stirs = activeEvents(S).filter((e) => e.kind === 'surge' || e.kind === 'worldboss').filter((e) => Number.isFinite(e.x)).map((e) => ({ x: e.x, z: e.z, tier: 0, oath: e.region, label: e.kind === 'surge' ? 'A camp astir, as reported' : 'A Herald, as reported', what: e.kind === 'surge' ? 'A camp that has woken up' : 'A Herald on the road', n: 3 }));
  return [...tears, ...stirs].sort((a, b) => at(a) - at(b)).slice(0, termsOf(p, 'routing').shown);
}
const SEEN = ['', 'One person saw it, and was running', 'Two people saw it, and they do not know each other', 'Three people saw it, and agree on everything but the colour'];
function routing(S, p, npc, n) {
  const seen = sightings(S, p), one = termsOf(p, 'routing') === TERMS.office;
  if (!seen.length) return '"Nothing. Nobody has seen anything. I don\'t believe it for a minute, but I\'ve written it down, because that\'s what has been said."';
  const line = (s) => {
    const [cx, cz] = OATH_BY_ID[s.oath].center, c = { x: cx, z: cz }, where = `${paces(Math.hypot(s.x - cx, s.z - cz))} ${wayTo(c, s)} of ${realm(s.oath)}`;
    const deep = !s.tier ? '' : one ? `, of depth ${s.tier}` : s.n === 1 ? `. I make it depth ${s.tier}, and your lot make it ${Math.max(1, s.tier - 1) === s.tier ? s.tier + 1 : s.tier - 1}` : `. Depth ${s.tier}, and your lot say the same`;
    return `${s.what}, ${where}${deep}. ${SEEN[s.n]}.`;
  };
  if (n != null) {
    const s = seen[n];
    if (!s) return '"That one\'s gone. They do that. Ask me again."';
    mark(S, p, s.x, s.z, s.label);
    return speak(S, p, npc, `"Right, it's on your map. ${s.n === 1 ? 'I\'ve only the one pair of eyes for that, so you\'ll be the second. Look first.' : 'That one I\'d put my name to.'} And if it isn't there, then that's a finding."`, seen.map((x, i) => ({ id: `co-routing:${i}`, label: `Mark: ${x.what.toLowerCase()} by ${realm(x.oath)}` })).filter((o, i) => i !== n));
  }
  return speak(S, p, npc, `"${seen.map(line).join(' ')} What nobody knows is whether there are more. Say the word, and I'll mark one for you."`, seen.map((x, i) => ({ id: `co-routing:${i}`, label: `Mark: ${x.what.toLowerCase()} by ${realm(x.oath)}` })));
}

/** The next fault a pair of hands has not met, or, once they have met enough, any of them again. */
const nextFault = (S, p) => FAULTS.find((f) => !p.company.learned.includes(f.id)) ?? FAULTS[Math.floor(S.t / 1000) % FAULTS.length];
const faultMenu = (f) => Object.entries(f.tries).map(([k, [label]]) => ({ id: `co-try:${f.id}:${k}`, label }));
function school(S, p, npc) {
  const T = termsOf(p, 'school'), f = nextFault(S, p);
  if (T.coins) { if (p.gold < T.coins) return '"It is two coins for the stove. Well, go and get warm by it anyway, and watch somebody else."'; p.gold -= T.coins; keep(p); }
  return speak(S, p, npc, `${T.coins ? 'Two coins go in the tin for the stove. ' : ''}${f.see}`, faultMenu(f), false);
}
function tryFault(S, p, npc, which, hand) {
  const T = termsOf(p, 'school'), f = FAULTS.find((x) => x.id === which), t = f && Object.hasOwn(f.tries, hand ?? '') ? f.tries[hand] : null, c = p.company;
  if (!t) return '"Hm," says Una.';
  if (!t[1]) return speak(S, p, npc, t[2], faultMenu(f).filter((o) => o.id !== `co-try:${which}:${hand}`), false);
  let text = t[2];
  if (!c.learned.includes(which)) {
    c.learned.push(which); keep(p);
    if (!c.handy && c.learned.length >= T.lessons) {
      c.handy = true;
      text += ' She writes your name on the wall, among the others, and the date. "That will do. Now go and mend something that is not yellow."';
      S.sysTo(p, 'Taught by Una Brin: when you raise something broken in a town, it is made sound in the same go, for half the materials.');
    } else if (!c.handy) text += ` That is ${c.learned.length} of ${T.lessons}.`;
  }
  return speak(S, p, npc, text, [{ id: 'co-school', label: `Go again${T.coins ? ` (${T.coins}g)` : ''}` }]);
}

// ---------- hooks ----------
export function options(S, p, npc) {
  if (!p.company || p.bot) return [];
  const out = [];
  for (const k in SERVICES) if (about(npc, k) && open(p, k)) {
    const T = termsOf(p, k);
    out.push({ id: PREFIX + k, label: k === 'school' && T.coins ? `${SERVICES[k].ask} (${T.coins}g)` : SERVICES[k].ask });
    if (k === 'care') out.push({ id: 'co-send', label: 'Send goods to my camp' });
  }
  return out;
}
export function choose(S, p, npc, opt) {
  if (!opt.startsWith(PREFIX) || !p.company || !p.alive) return null;
  const [what, a, b] = opt.slice(PREFIX.length).split(':'), key = { send: 'care', try: 'school' }[what] ?? what;
  if (!Object.hasOwn(SERVICES, key) || !about(npc, key)) return null;
  if (!open(p, key)) return 'There is no such desk here yet.';
  switch (what) {
    case 'records': return records(S, p, npc, a && OATH_BY_ID[a] ? a : null);
    case 'care': return care(S, p, npc);
    case 'send': return sendLoad(S, p, npc, a);
    case 'routing': return routing(S, p, npc, /^\d$/.test(a ?? '') ? Number(a) : null);
    case 'school': return school(S, p, npc);
    default: return tryFault(S, p, npc, a, b);
  }
}
/** The two who came in from the road remember what was decided with them. */
export function greet(S, p, npc) {
  const s = p.saga;
  if (!s) return null;
  const did = (k, v) => s.choices[k] === v;
  if (npc.role === 'wayfarer') {
    if (open(p, 'records')) return did('way-copies', 'seal') ? '"The book is shut, and both of them are awake, so you can have it opened," says Tarin Esh. He moves his sleeve. "Sit on the good side of the table. There is a good side."'
      : '"Six towns are quarrelling over my handwriting," says Tarin Esh. He seems to be rather happy about it. "Somebody in the Theatre has corrected a bridge. They were right, too."';
    if (did('way-legend', 'correct')) return '"I went by the Waystation," says Tarin Esh. "I paid for my own supper. The little girl wanted to know about the soup again."';
    if (did('way-legend', 'audit')) return '"Nemi Or has got as far as March," says Tarin Esh. "She has found a cheese that I left out. In an inn last night I was nine feet tall. I did not say a word. It is being dealt with on paper."';
    return null;
  }
  if (npc.role === 'handler') {
    if (open(p, 'care')) return did('care-charter', 'small') ? '"Two goats, one mule, no clause nine," says Dessa Rowan. "I said no to a duke this week. He asked if I knew who he was. I said, the mule does not."'
      : '"Another one has signed," says Dessa Rowan. "They read the whole wall first, and then they asked if it was really true about the bucket."';
    if (did('care-trail', 'mend')) return '"He did the steps twice more on his own," says Dessa Rowan, "with nothing on him. I think that he was showing somebody."';
    if (did('care-trail', 'rest')) return '"Six people have got sore backs," says Dessa Rowan, "and they have all been to see him, to say that he was right. One of them brought him a turnip."';
  }
  return null;
}
