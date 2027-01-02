import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { MENU_MESSAGES, QUIET_MESSAGES } from '../../net/menuMessages.js';
import { createHost } from '../../net/simHost.js';
import * as K from './keybinds.js';
import { LESSONS, MAX_SHOWINGS, dismiss, learn, nextLesson, readCoach, writeCoach, TOUCH_BRIEF } from './coachLogic.js';
import { applyWorldEvent, callToAction, compass, describe, eventMarkers } from './eventData.js';
import { achievementRows, bossRows, fmtTime, pace, riftRows, shareLine } from './recordsView.js';
import { PALETTES, luminance, paletteVars } from './palette.js';
import { createSim } from '../../../../shared/sim/index.js';
import { activeEvents, startEvent } from '../../../../shared/sim/events.js';
import { ACHIEVEMENTS } from '../../../../shared/sim/records.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = new URL('../', import.meta.url);

test('every message a window sends while the offline world is paused is on the allowlist', async () => {
  const files = ['charpanel.js', 'loadout.js', 'rifts.js', 'settings.js', 'worldmap.js', 'quests.js', 'connect/recordsScreen.js', 'connect/settingsExtra.js',
    ...(await readdir(new URL('openworld/', ui))).filter((f) => f.endsWith('.js') && !f.includes('test')).map((f) => `openworld/${f}`)];
  const sent = new Set();
  for (const f of files) for (const m of (await readFile(new URL(f, ui), 'utf8')).matchAll(/\bt:\s*'([a-z]+)'/g)) sent.add(m[1]);
  sent.delete('travel'); // fast travel closes the map before it sends (worldmap.js travel)
  assert.ok(sent.size >= 8, `found ${[...sent]}`);
  for (const t of sent) assert.ok(MENU_MESSAGES.has(t), `a window sends "${t}" but a paused world would drop it`);
  for (const t of ['move', 'cast', 'respawn', 'travel', 'chat', 'hello']) assert.ok(!MENU_MESSAGES.has(t), `${t} must wait for the world`);
  for (const t of QUIET_MESSAGES) assert.ok(!MENU_MESSAGES.has(t));
});

test('a potion from the bag is drunk while the offline world is paused, and time stays still', async () => {
  const out = [];
  const host = createHost({ bots: 0, emit: (batch) => out.push(...batch) });
  try {
    host.receive({ t: 'hello', name: 'Paused', oath: 'oath-09', cls: 'ninja' });
    await wait(120);
    const S = host.sim._S, p = [...S.players.values()].find((x) => !x.bot);
    const potion = p.inventory.find((i) => i.kind === 'consumable' && i.key === 'potion');
    assert.ok(potion, 'a new hero carries a draught');
    p.hp = Math.round(p.mhp * 0.3);
    const before = { hp: p.hp, qty: potion.qty, tick: S.tickN };
    host.receive({ t: '__pause', paused: true });
    out.length = 0;
    host.receive({ t: 'use', item: potion.id });
    assert.ok(p.hp > before.hp, 'health came back');
    assert.equal(S.tickN, before.tick, 'no simulation step ran');
    const you = out.find((m) => m.t === 'you');
    assert.ok(you && you.you.hp > before.hp, 'the window is told at once');
    const x = p.x; host.receive({ t: 'move', x: p.x + 5, y: p.y, z: p.z, ry: 0, anim: 'run', seq: 1 });
    assert.equal(p.x, x, 'gameplay still waits');
    out.length = 0; host.receive({ t: 'records', op: 'board' });
    assert.ok(out.some((m) => m.t === 'ev' && m.e.type === 'records' && Array.isArray(m.e.board)));
  } finally { host.stop?.(); host.dispose?.(); }
});

const table = () => ({ forward: ['KeyW', 'ArrowUp'], jump: ['Space'], dodge: ['KeyC', 'AltLeft'], potion: ['KeyQ'], map: ['KeyM'], menu: ['Escape'], mastery: ['KeyK'] });
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('rebinding: a used key is refused until the player agrees, the loser is reported, and one key never drives two actions', () => {
  const t = table(), kb = K.createKeybinds(t, store());
  assert.deepEqual(kb.assign('potion', 0, 'KeyU'), { ok: true, with: [] });
  const clash = kb.assign('potion', 1, 'KeyM');
  assert.deepEqual([clash.ok, clash.reason, clash.with], [false, 'conflict', ['map']]);
  assert.deepEqual(t.map, ['KeyM'], 'nothing changed on a refusal');
  assert.deepEqual(kb.assign('potion', 1, 'KeyM', { replace: true }), { ok: true, with: ['map'] });
  assert.deepEqual(t.potion, ['KeyU', 'KeyM']); assert.deepEqual(K.unbound(t), ['map']);
  const all = Object.values(t).flat(); assert.equal(new Set(all).size, all.length);
  assert.equal(kb.assign('jump', 0, 'Escape').reason, 'reserved');
  assert.equal(kb.assign('jump', 0, 'F5').reason, 'reserved');
  assert.equal(kb.assign('menu', 0, 'KeyP').reason, 'locked');
  assert.deepEqual(t.menu, ['Escape']);
});

test('rebinding: only differences are stored, they survive a reload, reset restores defaults, and the live arrays are kept', () => {
  const s = store(), a = table(), forward = a.forward, kb = K.createKeybinds(a, s);
  assert.equal(s.getItem(K.KEY_STORE), null);
  kb.assign('dodge', 0, 'KeyU'); kb.clear('forward', 1);
  assert.deepEqual(JSON.parse(s.getItem(K.KEY_STORE)), { forward: ['KeyW'], dodge: ['KeyU', 'AltLeft'] });
  assert.equal(a.forward, forward, 'the input module holds these arrays');
  const b = table(), again = K.createKeybinds(b, s);
  assert.deepEqual(b.dodge, ['KeyU', 'AltLeft']); assert.deepEqual(b.forward, ['KeyW']); assert.equal(again.keys('dodge'), 'U / Alt');
  again.reset();
  assert.deepEqual(b, table()); assert.equal(s.getItem(K.KEY_STORE), null); assert.equal(again.customised, false);
});

test('rebinding: stored junk and a new default that collides with an old choice are survivable', () => {
  const d = table();
  assert.deepEqual(K.readOverrides('not json', d), {});
  assert.deepEqual(K.readOverrides(JSON.stringify({ gone: ['KeyZ'], jump: 'Space', menu: ['KeyP'], dodge: ['KeyU', 7, 'Escape', 'KeyU'] }), d), { dodge: ['KeyU'] });
  const o = K.readOverrides(JSON.stringify({ jump: ['KeyK'] }), d);
  assert.deepEqual(o, { jump: ['KeyK'], mastery: [] }, 'the player keeps K; Mastery is left unbound and listed');
});

test('every action in the real binding table has a name and a group, and the pad reaches draught, ether and guide', async () => {
  const src = await readFile(new URL('../../core/input.js', import.meta.url), 'utf8');
  const at = src.indexOf('export const BINDINGS = {'), body = src.slice(at, src.indexOf('\n};', at));
  const actions = [...body.matchAll(/(\w+):\s*\[/g)].map((m) => m[1]);
  assert.ok(actions.length >= 28 && actions.includes('mastery') && actions.includes('records'));
  assert.ok(!K.groups(Object.fromEntries(actions.map((a) => [a, ['KeyA']]))).some(([title]) => title === 'Other'), 'an action is missing from the settings groups');
  for (const a of actions) assert.ok(K.ACTION_LABELS[a], `${a} has no label`);
  const pa = src.indexOf('export const PAD_DEFAULTS'), pad = src.slice(pa, src.indexOf('});', pa));
  for (const a of ['potion', 'ether', 'guide', 'swap']) assert.match(pad, new RegExp(`${a}: 'LT\\+`));
  const binds = [...pad.matchAll(/(\w+): '([A-Z0-9+]+)'/g)].map((m) => m[2]);
  assert.equal(new Set(binds).size, binds.length, 'two pad actions share a button');
});

const scene = (over = {}) => ({ enemyNear: false, inCombat: false, hurt: false, threat: false, slots: [true, true, true, true, true, true], ultReady: false, sigReady: false,
  hp: 100, mhp: 100, mp: 100, mmp: 100, potions: 2, ethers: 1, moving: false, airborne: false, goalDistance: 0, canGlide: false, canMount: false, shrines: 1, shards: 0, bests: 0, has: () => true, ...over });

test('coach: basic attack, then the techniques not yet cast, then dodge, potion, ether and ultimate when they matter; never again once done', () => {
  const c = readCoach(null);
  assert.equal(nextLesson(c, scene()), null);
  assert.equal(nextLesson(c, scene({ enemyNear: true })).id, 'strike');
  c.cast.add(0); assert.deepEqual(learn(c, scene()), ['strike']);
  const l = nextLesson(c, scene({ enemyNear: true })), k = new Proxy({}, { get: (_, a) => `[${String(a)}]` });
  assert.equal(l.id, 'techniques');
  c.cast.add(1); c.cast.add(3);
  assert.match(l.say(k, scene({ cast: c.cast })), /Try \[slot2\], \[slot4\] — 2 of 4 learned/);
  c.cast.add(2); c.cast.add(4); learn(c, scene());
  assert.equal(nextLesson(c, scene({ enemyNear: true })), null);
  assert.equal(nextLesson(c, scene({ inCombat: true, threat: true })).id, 'dodge');
  c.did.add('dodge'); learn(c, scene());
  assert.equal(nextLesson(c, scene({ hp: 40 })).id, 'potion');
  assert.equal(nextLesson(c, scene({ hp: 40, potions: 0 })), null);
  c.did.add('potion'); learn(c, scene());
  assert.equal(nextLesson(c, scene({ mp: 10 })).id, 'ether');
  c.did.add('ether'); learn(c, scene());
  assert.equal(nextLesson(c, scene({ inCombat: true, ultReady: true })).id, 'ultimate');
  assert.equal(nextLesson(c, scene({ inCombat: true, sigReady: true })).id, 'signature');
  c.cast.add(5); c.did.add('ult'); learn(c, scene());
  assert.equal(nextLesson(c, scene({ inCombat: true, ultReady: true, threat: true, hp: 10, mp: 0 })), null);
});

test('coach: glide and mount only where the controls exist; dismissed tips give up; progress survives a reload', () => {
  const c = readCoach(null), far = scene({ moving: true, goalDistance: 500 });
  c.did.add('sprint'); learn(c, far);
  assert.equal(nextLesson(c, far), null);
  assert.equal(nextLesson(c, scene({ ...far, canGlide: true })).id, 'glide');
  // The glider has no button of its own: it is the jump button, pressed again in the air.
  assert.match(nextLesson(c, scene({ ...far, canGlide: true })).say({ jump: 'Space' }), /^Space in the air opens your glider/);
  assert.equal(nextLesson(c, scene({ ...far, canGlide: true, has: (a) => a !== 'jump' })), null);
  assert.equal(nextLesson(c, scene({ ...far, canMount: true })).id, 'mount');
  for (let i = 0; i < MAX_SHOWINGS; i++) dismiss(c, 'mount');
  assert.equal(nextLesson(c, scene({ ...far, canMount: true })), null);
  const back = readCoach(writeCoach(c));
  assert.deepEqual([...back.done], ['sprint']); assert.deepEqual(back.shown, { mount: MAX_SHOWINGS });
  for (const raw of ['{', 'null', '[]', '{"done":["nope",3],"shown":{"x":9},"cast":[9,"1"],"did":["fly"]}']) { const f = readCoach(raw); assert.equal(f.done.size + f.cast.size + f.did.size + Object.keys(f.shown).length, 0, raw); }
  for (const l of LESSONS) assert.equal(typeof l.say(new Proxy({}, { get: () => 'X' }), scene({ cast: new Set(), did: new Set() })), 'string', l.id);
});

test('coach: every lesson that can come up in a fight has a one-line form', () => {
  const long = new Proxy({}, { get: () => 'Triangle' }), s = scene({ cast: new Set(), did: new Set(), inCombat: true });
  for (const l of LESSONS.filter((x) => !/!s\.inCombat/.test(String(x.when)))) { assert.ok(l.brief, `${l.id} has no short form`); assert.ok(l.brief(long, s).length <= 44, `${l.id}: ${l.brief(long, s)}`); }
  const touch = { dodge: 'Dodge', interact: 'Interact', ...TOUCH_BRIEF };
  for (const l of LESSONS.filter((x) => x.brief)) { const said = l.brief(touch, s); assert.ok(said.length <= 44 && !/undefined/.test(said), `${l.id}: ${said}`); }
  assert.equal(LESSONS.find((l) => l.id === 'techniques').brief(touch, s), 'Try the technique keys.');
});

test('records view: a boss of the story and the same boss in its lair are told apart, and an unsplit record is left alone', () => {
  const both = { bosses: { gorgon: { name: 'Stone Gorgon', ms: 9e4, n: 1 }, 'story:gorgon': { name: 'Stone Gorgon', ms: 6e4, n: 1 }, 'herald:oath-05': { name: 'Herald', ms: 2e5, n: 1 } } };
  assert.deepEqual(bossRows(both).map((x) => x.place), ['Story', 'Lair', null]);
  assert.equal(achievementRows(both).find((f) => f.id === 'five-bosses').have, 1);
  assert.deepEqual(bossRows({ bosses: { gorgon: { name: 'Stone Gorgon', ms: 9e4, n: 1 } } }).map((x) => x.place), [null]);
});

test('coach: a finisher is taught while a foe is broken, a perfect dodge once dodging is known, style while it shows', () => {
  const c = readCoach(null); c.did.add('dodge'); c.cast.add(0); learn(c, scene());
  assert.equal(nextLesson(c, scene({ broken: true, stagger: true, inCombat: true })).id, 'finisher');
  c.did.add('finisher'); learn(c, scene());
  assert.equal(nextLesson(c, scene({ inCombat: true, stagger: true })).id, 'perfect');
  c.did.add('perfect'); learn(c, scene());
  assert.equal(nextLesson(c, scene({ inCombat: true, styled: true })).id, 'style');
  c.did.add('style'); learn(c, scene());
  assert.deepEqual(['finisher', 'perfect', 'style'].filter((id) => !readCoach(writeCoach(c)).done.has(id)), []);
});

test('world events: start adds a placed marker, end removes it, the Herald leads and is drawn where it walks', () => {
  let list = [];
  list = applyWorldEvent(list, { type: 'world', kind: 'surge', region: 'oath-03', state: 'start', id: 7, until: 100000, x: 300, z: 400 });
  list = applyWorldEvent(list, { type: 'world', kind: 'worldboss', region: 'oath-05', state: 'start', id: 8, until: 900000, x: -600, z: 0, mob: 'm9' });
  list = applyWorldEvent(list, { type: 'world', kind: 'surge', region: 'oath-03', state: 'start', id: 7, until: 120000, x: 300, z: 400 });
  assert.equal(list.length, 2);
  const opts = { now: 20000, pos: { x: 0, z: 0 }, regionName: (id) => ({ 'oath-03': 'Frostmere', 'oath-05': 'Solara' })[id], where: (id) => (id === 'm9' ? { x: -500, z: 100 } : null) };
  const m = eventMarkers(list, opts);
  assert.deepEqual(m.map((x) => x.kind), ['worldboss', 'surge']);
  assert.deepEqual([m[0].title, m[0].x, m[0].z, m[0].live], ['Herald of Solara', -500, 100, true]);
  assert.equal(compass(m[1].bearing), 'NE');
  assert.equal(describe(m[1]), 'Surge · Frostmere · 500 m NE · 1:40 left');
  assert.equal(eventMarkers(list, { ...opts, now: 130000 }).length, 1, 'an event past its time is not drawn');
  list = applyWorldEvent(list, { type: 'world', kind: 'worldboss', region: 'oath-05', state: 'end', id: 8 });
  assert.deepEqual(list.map((x) => x.kind), ['surge']);
  assert.deepEqual(eventMarkers([{ kind: 'storm', region: 'oath-03' }], { centers: { 'oath-03': [10, 20] } }).map((x) => [x.x, x.z]), [[10, 20]]);
  const mk = (kind, rank, distance) => ({ kind, rank, distance });
  assert.equal(callToAction([mk('worldboss', 0, 5000), mk('surge', 1, 800), mk('storm', 3, 10)]).kind, 'surge');
  assert.equal(callToAction([mk('worldboss', 0, 5000), mk('meteors', 2, 3000)]), null);
});

test('world events: what the simulation announces is what the client can place, for those present and for late joiners', () => {
  const S = createSim({ seed: 5, bots: 0 })._S;
  for (const kind of ['surge', 'meteors', 'worldboss']) startEvent(S, kind);
  const started = S.evq.map((q) => q.e).filter((e) => e.type === 'world' && e.state === 'start');
  assert.ok(started.length >= 1);
  let list = [];
  for (const e of started) { assert.ok(Number.isFinite(e.x) && Number.isFinite(e.z) && e.until > 0 && e.id != null, JSON.stringify(e)); list = applyWorldEvent(list, e); }
  const key = (m) => `${m.id}:${Math.round(m.x)}:${Math.round(m.z)}`;
  assert.deepEqual(eventMarkers(list, {}).map(key).sort(), eventMarkers(activeEvents(S), {}).map(key).sort());
});

test('records view: times, pace, rows, feats and the line to share', () => {
  assert.equal(fmtTime(72400), '1:12.4'); assert.equal(fmtTime(48230), '48.2 s'); assert.equal(fmtTime(0), '—');
  assert.deepEqual(pace(30000, 72400), { ahead: true, text: 'best 1:12.4 · 42.4 s to beat it' });
  assert.equal(pace(80000, 72400).ahead, false); assert.equal(pace(1000, 0), null);
  const r = { diff: 'veteran', rifts: { 1: { ms: 80000, n: 3 }, 3: { ms: 72400, n: 1, noHit: true } }, bosses: { 'herald:oath-05': { name: 'Herald of Solara', ms: 190000, n: 1 }, gorgon: { name: 'Stone Gorgon', ms: 95000, n: 2, noHit: true } },
    streaks: { life: { cur: 4, best: 31 }, seal: { cur: 2, best: 3 }, hunt: { cur: 0, best: 2 } }, ach: { 'first-seal': 5 }, prog: { dodges: 4, shrines: 3 } };
  assert.deepEqual(riftRows(r).map((x) => x.tier), [3, 1]);
  assert.deepEqual(bossRows(r).map((x) => [x.name, x.herald]), [['Stone Gorgon', false], ['Herald of Solara', true]]);
  const feats = achievementRows(r);
  assert.equal(feats.length, ACHIEVEMENTS.length);
  assert.deepEqual([feats.find((f) => f.id === 'seal-streak').have, feats.find((f) => f.id === 'seal-streak').of], [3, 5]);
  assert.equal(shareLine({ name: 'Ilse' }, r, { level: 12, oathName: 'Solara' }),
    `Ilse (level 12, Solara) · tier 3 rift in 1:12.4 untouched · 2 bosses felled, fastest Stone Gorgon in 1:35.0 untouched · 31 foes without falling · 1/${ACHIEVEMENTS.length} feats · Veteran — Aetherion: The Fifteen Oaths`);
  assert.equal(achievementRows(undefined).filter((f) => f.done).length, 0);
});

test('the colour-blind palette can be told apart by lightness alone', () => {
  assert.deepEqual(Object.keys(paletteVars('safe')), Object.keys(paletteVars('standard')));
  assert.deepEqual(paletteVars('nonsense'), paletteVars('standard'));
  const lum = Object.values(PALETTES.safe.rarity).map(luminance).sort((a, b) => a - b);
  for (let i = 1; i < lum.length; i++) assert.ok(lum[i] - lum[i - 1] > 0.03, `rarities too close in lightness: ${lum.map((v) => v.toFixed(2))}`);
});

test('a regional event is called by its name: a warning from afar, everything it wants when you are there', () => {
  const mark = (phase, todo, x) => eventMarkers(applyWorldEvent([], { type: 'world', kind: 'surge', region: 'oath-04', state: 'start', id: 1, until: 9e5, x, z: 0, phase, name: 'The Gate', todo }), { now: 0, pos: { x: 0, z: 0 }, regionName: () => 'Tidal' })[0];
  assert.deepEqual([mark('forecast', ['Water is rising.'], 400).title, mark('forecast', ['Water is rising.'], 400).sub, mark('forecast', ['Water is rising.'], 20).sub], ['The Gate', 'Warning', 'Water is rising']);
  assert.equal(mark('response', ['Clear the screens 1/3', 'Move the nursery 0/4'], 400).sub, 'Clear the screens 1/3');
  assert.equal(mark('response', ['Clear the screens 1/3', 'Move the nursery 0/4'], 20).brief, 'Clear the screens 1/3');
  assert.equal(mark('response', ['Clear the screens 1/3', 'Move the nursery 0/4'], 20).sub, 'Clear the screens 1/3 · Move the nursery 0/4');
});
