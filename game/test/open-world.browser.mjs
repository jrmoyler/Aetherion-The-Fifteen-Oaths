/** The open world's natural path through the real interface: gather, craft, pitch, light, rest, hunt, dress, cook, eat, learn, cast;
 * and one arc of the saga from the first request to its first decision.
 * Run one piece at a time (each is about a minute in a software browser):
 *   node game/test/open-world.browser.mjs gather|camp|hunt|lesson|saga|tale|choice
 * Optional: PLAYWRIGHT_CHROMIUM_EXECUTABLE, AETHERION_BASE (a running client), AETHERION_CAPTURES (directory), AETHERION_DPR (pixel ratio).
 * Travel between places is skipped by where the traveller stands when the piece begins; everything done there is real input.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { createSim } from '../../shared/sim/index.js';
import { groundRefusal } from '../../shared/sim/camp.js';
import { learnRequirements } from '../../shared/covenant.js';
import { WILDLIFE } from '../../shared/creatures.js';
import { ABILITIES_BY_OATH } from '../../shared/abilities.js';

const piece = process.argv[2] ?? 'gather', tale = ['saga', 'tale', 'choice'].includes(piece), oath = tale ? 'oath-02' : 'oath-07', name = 'Rowan', cls = 'ninja', captures = process.env.AETHERION_CAPTURES;
const root = fileURLToPath(new URL('../', import.meta.url));

/** The same world the browser will build, to know where things stand and to write the save a piece starts from. */
function prepare(edit, spawn) {
  let kept = null;
  const sim = createSim({ seed: 15015, campaign: true, firstEventMs: 75_000, allowSpawnParam: true, persistence: { load: () => null, save: (_t, d) => { kept = d; } } });
  sim.addPlayer('t', { t: 'hello', name, oath, cls, spawn });
  const S = sim._S, p = S.players.get('t');
  edit?.(S, p); sim.saveAll();
  return { S, p, save: JSON.parse(JSON.stringify(kept)) };
}
const beside = (e, d = 9) => ({ x: e.x + d, z: e.z });

let server, browser, page, enter;
const errors = [];
async function open(save, spawn) {
  let base = process.env.AETHERION_BASE;
  if (!base) { server = await createServer({ root, server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] } } }); await server.listen(); base = `http://127.0.0.1:${server.httpServer.address().port}`; }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  page = await browser.newPage({ viewport: { width: 800, height: 560 }, deviceScaleFactor: Number(process.env.AETHERION_DPR ?? 1), serviceWorkers: 'block' });
  page.setDefaultTimeout(90_000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (save) await page.addInitScript(({ save, key }) => { if (!localStorage.getItem(key)) { localStorage.setItem(key, 'tale'); localStorage.setItem('aeth.save.tale', JSON.stringify(save)); } }, { save, key: `aeth.tok.offline.local.${name}|${oath}|${cls}` });
  enter = async (spawn) => { await page.goto(`${base}/?offline=1&q=low&bots=0&cinematic=0&nointro=1&oath=${oath}&cls=${cls}&name=${name}${spawn ? `&spawn=${spawn.x},${spawn.z}` : ''}`);
  await page.waitForFunction(() => window.__aetherion?.ui?.state?.inGame && window.__aetherion.input.gameplayEnabled && window.__aetherion.openworld, null, { timeout: 150_000 }); };
  await enter(spawn);
}
const you = () => page.evaluate(() => { const y = window.__aetherion.net.you, p = window.__aetherion.actors.player.position; return { ...JSON.parse(JSON.stringify(y)), at: { x: p.x, z: p.z } }; });
const until = (fn, arg, timeout = 90_000) => page.waitForFunction(fn, arg, { timeout, polling: 120 });
const prompt = (re, timeout) => until((s) => { const el = document.querySelector('.ae-interact'); return el && !el.hidden && new RegExp(s).test(el.textContent); }, re.source, timeout);
const said = (re) => until((s) => [...document.querySelectorAll('.ae-ow__said, .ae-toasts, .ae-chat')].some((el) => new RegExp(s).test(el.textContent)), re.source);
const shot = async (label) => { if (captures) await page.screenshot({ path: join(captures, `path-${label}.png`), timeout: 60_000 }); };
const material = (id, n) => until(({ id, n }) => (window.__aetherion.net.you.wilds?.materials?.[id] ?? 0) >= n, { id, n });

/** Turn the camera to the place and hold W until it is close, as a player would. */
async function walkTo(x, z, near = 3.2) {
  await page.evaluate(({ x, z, near }) => {
    const c = window.__aetherion; window.__there = false;
    window.__walk = () => { const p = c.actors.player.position; c.actors.orbit.yaw = Math.atan2(x - p.x, z - p.z); window.__there = Math.hypot(x - p.x, z - p.z) < near; };
    if (!window.__walking) { window.__walking = true; c.addUpdate(() => window.__walk?.(), 1); }
  }, { x, z, near });
  await page.keyboard.down('KeyW');
  try { await until(() => window.__there, null, 120_000); } finally { await page.keyboard.up('KeyW'); await page.evaluate(() => { window.__walk = null; }); }
}
/** Work the thing at hand with F until its stage changes from what it was. */
async function work(id, times) {
  for (let i = 0; i < times; i++) {
    const before = await page.evaluate((k) => window.__aetherion.openworld.get(k)?.stage + JSON.stringify(window.__aetherion.net.you.wilds.materials), id);
    // A hand needs a moment between strokes, and the world's clock is slow in software: press again as a player would.
    for (let k = 0; ; k++) {
      await page.waitForTimeout(900); await page.keyboard.press('KeyF', { delay: 120 });
      const done = await until(({ id, before }) => window.__aetherion.openworld.get(id)?.stage + JSON.stringify(window.__aetherion.net.you.wilds.materials) !== before, { id, before }, 6000).then(() => true, () => false);
      if (done) break; if (k > 12) throw new Error('the node never gave');
    }
  }
}
const game = WILDLIFE.map((c) => c.name);
/** Close on the nearest creature and use the techniques on the bar. */
async function strike(spare = []) {
  const t = await page.evaluate((spare) => { const c = window.__aetherion, p = c.actors.player.position; let b = null, bd = 70; c.ui.state.forEachEntity((a) => { if (a.kind !== 'mob' || a.dead || a.alive === false || !a.position || spare.includes(a.name)) return; const d = Math.hypot(a.position.x - p.x, a.position.z - p.z); if (d < bd) { bd = d; b = { x: a.position.x, z: a.position.z }; } }); return b; }, spare);
  if (!t) return page.waitForTimeout(800);
  await walkTo(t.x, t.z, 7).catch(() => {});
  await page.keyboard.press('Tab', { delay: 60 });
  for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit1', 'Digit1']) { await page.keyboard.press(k, { delay: 80 }); await page.waitForTimeout(300); }
}
const saga = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__aetherion.net.you.saga)));
/** Do the tale's present step where the marker points, coming in from ten metres out. */
async function step(id) {
  const q = (await saga()).active.find((k) => k.id === id); if (!q) return false;
  console.log(' step', id, q.step, q.kind, '-', q.objective);
  const here = (await you()).at;
  if (Math.hypot(q.waypoint.x - here.x, q.waypoint.z - here.z) > 60) {
    // Check the persisted step without depending on JSON key order.
    await until(({ id, step, key }) => {
      const raw = localStorage.getItem(`aeth.save.${localStorage.getItem(key)}`);
      return raw && JSON.parse(raw)?.saga?.active?.[id]?.step === step;
    }, { id, step: q.step, key: `aeth.tok.offline.local.${name}|${oath}|${cls}` }, 120_000);
    await enter({ x: q.waypoint.x + 9, z: q.waypoint.z + 4 });
  }
  if (q.kind === 'kill') { // the count, or the last of them, moves the tale on
    const moved = async () => { const k = (await saga()).active.find((t) => t.id === id); return k?.step !== q.step || k.progress > q.progress; };
    for (let i = 0; i < 60 && !(await moved()); i++) await strike(game);
    assert.ok(await moved(), 'a kill counts toward the tale'); return true;
  }
  // Scouting can finish as soon as the world loads inside the search radius.
  if ((await saga()).active.find(k => k.id === id)?.step !== q.step) return true;
  await walkTo(q.waypoint.x, q.waypoint.z, q.kind === 'talk' ? 5 : q.kind === 'scout' ? 12 : 2.6);
  if (q.kind === 'choose') return true;
  if (q.kind === 'talk') { // the world holds its breath while a window is open: hear them out, then look at the tale
    // Someone who also has the campaign's news gives that first; a second greeting carries the tale.
    const on = () => page.waitForFunction(({ id, step }) => window.__aetherion.net.you.saga.active.find((k) => k.id === id)?.step !== step, { id, step: q.step }, { timeout: 20_000 }).then(() => true, () => false);
    for (let i = 0; i < 3; i++) {
      await prompt(/./); await page.keyboard.press('KeyF', { delay: 120 }); await page.locator('.ae-dialog').waitFor({ state: 'visible' });
      await shot(`saga-said-${id}-${q.step}${i ? `-${i}` : ''}`); await page.keyboard.press('Escape'); await page.locator('.ae-dialog').waitFor({ state: 'hidden' });
      if (await on()) break;
    }
  }
  await until(({ id, step }) => window.__aetherion.net.you.saga.active.find((k) => k.id === id)?.step !== step, { id, step: q.step }, 60_000);
  await page.waitForTimeout(700); await page.locator('.ae-dialog').waitFor({ state: 'visible', timeout: 8000 }).then(() => shot(`saga-said-${id}-${q.step}`)).catch(() => {});
  for (let i = 0; i < 4 && await page.locator('.ae-dialog').isVisible(); i++) { await page.locator('.ae-dialog .ae-opt').last().click(); await page.waitForTimeout(500); }
  return true;
}
const journal = async () => { await page.keyboard.press('KeyJ'); await page.locator('.ae-saga').waitFor({ state: 'visible' }); };
const inJournal = (k) => page.locator(`.ae-saga [data-key="${k}"]`);
const windowOpen = (id) => page.locator(`.ae-ow--${id}`).waitFor({ state: 'visible' });
const key = (k) => page.locator(`.ae-ow:not([hidden]) [data-key="${k}"]`);

const pieces = {
  async gather() {
    // Timber and fibre that stand close together, as a player would choose them.
    const { S } = prepare(), of = (kind) => S.wilds.nodes.filter((n) => n.pub.sub === kind && n.oath === oath), fibre = of('fibre');
    const [, wood, reed] = of('timber').flatMap((w) => fibre.map((f) => [Math.hypot(w.x - f.x, w.z - f.z), w, f])).sort((a, b) => a[0] - b[0])[0];
    await open(null, beside(wood));
    await page.locator('.ae-ow-hint', { hasText: 'The land gives' }).waitFor({ timeout: 200_000 }); // three seconds of the world's own clock
    await page.locator('.ae-ow-hint__x').click(); await page.locator('.ae-ow-hint').waitFor({ state: 'hidden' }); // the next hint then waits eight seconds, not twenty-four
    await walkTo(wood.x, wood.z); await prompt(/Timber|timber|Cut/); await shot('1-node');
    await work(wood.id, 3); await material('timber', 6);
    console.log('gathered', JSON.stringify((await you()).wilds.materials), 'stage', await page.evaluate((k) => window.__aetherion.openworld.get(k).stage, wood.id));
    await page.keyboard.press('KeyL'); await windowOpen('wilds');
    assert.equal(await key('make-camp-kit').isDisabled(), true, 'no kit without fibre');
    await shot('2-craft-short'); await page.keyboard.press('Escape');
    await page.locator('.ae-ow--wilds').waitFor({ state: 'hidden' });
    const from = (await you()).at; console.log('fibre is', Math.round(Math.hypot(reed.x - from.x, reed.z - from.z)), 'm away');
    await walkTo(reed.x, reed.z); await prompt(/Cut (?!Windfall)/); await work(reed.id, 2);
    await page.locator('.ae-ow-hint', { hasText: 'Enough for a camp' }).waitFor({ timeout: 200_000 });
    await page.keyboard.press('KeyL'); await windowOpen('wilds');
    await key('make-camp-kit').click(); await material('camp-kit', 1); await shot('3-craft-kit');
    assert.equal((await you()).wilds.materials.timber, 2);
  },
  async camp() {
    const { S, p: who } = prepare(); let at = null;
    for (let i = 60; i < 4000 && !at; i += 3) { const x = who.x + Math.cos(i) * i * .15, z = who.z + Math.sin(i) * i * .15; let ok = true; for (let k = 0; k < 9 && ok; k++) ok = !groundRefusal(S, x + (k ? Math.cos(k * .785) * 6 : 0), z + (k ? Math.sin(k * .785) * 6 : 0)); if (ok) at = { x, z }; }
    const { save } = prepare((s, p) => { s.command(p, '/give timber 40'); s.command(p, '/give fibre 40'); s.command(p, '/give stone 40'); s.command(p, '/give camp-kit 1'); });
    await open(save, at);
    await page.keyboard.press('KeyH'); await windowOpen('camp'); await shot('4-camp-none');
    await key('pitch').click(); await prompt(/Pitch camp here|ground|slope|steep|level|close|water|tree|road|room/); await shot('5-ghost');
    for (let i = 0; i < 10 && !/Pitch camp here/.test(await page.locator('.ae-interact').textContent()); i++) { console.log('refused:', await page.locator('.ae-interact').textContent()); const p = (await you()).at; await walkTo(p.x + 12 * Math.cos(i * 1.3), p.z + 12 * Math.sin(i * 1.3), 4); await page.waitForTimeout(500); }
    await page.keyboard.press('KeyF', { delay: 120 });
    await until(() => window.__aetherion.net.you.camp?.camps?.length === 1); await until(() => !window.__aetherion.openworld.placing);
    await prompt(/[Cc]amp/); await page.waitForTimeout(500); await page.keyboard.press('KeyF', { delay: 120 }); await windowOpen('camp');
    await key('raise-fire').click(); await until(() => window.__aetherion.net.you.camp.camps[0].parts.includes('fire')); await key('raise-rack').click();
    await until(() => window.__aetherion.net.you.camp.camps[0].parts.includes('rack')); await shot('6-camp');
    await key('put-stone').click(); await until(() => window.__aetherion.net.you.camp.storage?.stone > 0);
    await key('rest').click(); await page.locator('.ae-ow--camp').waitFor({ state: 'hidden' }); await until(() => window.__aetherion.net.you.camp.rested > 0); await page.waitForTimeout(1500); await shot('7-rested');
    const y = await you(); console.log('camp', JSON.stringify(y.camp.camps[0]), 'boons', JSON.stringify(y.wilds.boons ?? y.camp.rested ?? null));
    await page.keyboard.press('KeyH'); await windowOpen('camp'); await key('strike').click(); await key('strike-yes').click(); await until(() => window.__aetherion.net.you.camp.camps.length === 0);
    assert.equal((await you()).wilds.materials['camp-kit'], 1);
  },
  async hunt() {
    const { S } = prepare(), herd = S.wilds.herds.find((h) => h.oath === oath); console.log('herd', herd.def.name, herd.def.temper, herd.lvl);
    const { save } = prepare((s, p) => { p.lvl = 6; s.command(p, '/give timber 10'); });
    await open(save, beside(herd, 14));
    let body = null;
    for (let tries = 0; tries < 40 && !body; tries++) {
      await strike();
      body = await page.evaluate(() => { let b = null; window.__aetherion.openworld.forEach((e) => { if (e.obj === 'carcass') b = { id: e.id, x: e.x, z: e.z }; }); return b; });
    }
    assert.ok(body, 'a beast was taken'); await page.waitForTimeout(1200); await shot('8-carcass');
    await walkTo(body.x, body.z, 2.5); await prompt(/[Dd]ress/); await page.keyboard.press('KeyF', { delay: 120 }); await material('meat', 1);
    console.log('dressed', JSON.stringify((await you()).wilds.materials)); await shot('9-dressed');
    await page.evaluate(() => window.__aetherion.net.send({ t: 'chat', text: '/camp all' })); await until(() => window.__aetherion.net.you.camp.camps[0]?.parts.includes('fire'));
    await page.keyboard.press('KeyL'); await windowOpen('wilds'); await key('make-roast').click(); await material('roast', 1); await shot('10-cooked');
    await key('mat-roast').click(); await key('eat-roast').click(); await until(() => !(window.__aetherion.net.you.wilds.materials.roast > 0)); await page.locator('.ae-ow', { hasText: 'Upon you' }).first().waitFor(); await shot('11-eaten');
  },
  async lesson() {
    const kin = ['oath-01', 'oath-02', 'oath-03', 'oath-04', 'oath-05', 'oath-06', 'oath-08', 'oath-09', 'oath-10', 'oath-11', 'oath-12', 'oath-13', 'oath-14', 'oath-15'].find((o) => learnRequirements(oath, ABILITIES_BY_OATH[o][0].id)?.relation === 'kin');
    const { S, save } = prepare((s, p) => { p.lvl = 12; p.gold = 900; s.command(p, `/covenant standing ${kin} 20`); s.command(p, '/covenant loyalty 60'); });
    const teacher = S.ents.get(`n-${kin}-trainer`); await open(save, { x: teacher.x + 4, z: teacher.z });
    await page.locator('.ae-ow-hint', { hasText: "Another clan's teacher" }).waitFor(); await walkTo(teacher.x, teacher.z, 3); await prompt(/./); await page.keyboard.press('KeyF', { delay: 120 });
    const talk = page.locator('.ae-dialog'); await talk.waitFor({ state: 'visible' }); await shot('12-trainer');
    await talk.locator('.ae-opt', { hasText: /^3?.*Teach me/ }).click(); await talk.locator('.ae-opt', { hasText: /\(\d+g\)/ }).first().waitFor(); await shot('12b-lessons'); await talk.locator('.ae-opt', { hasText: /\(\d+g\)/ }).first().click();
    await talk.locator('.ae-opt', { hasText: 'Take the lesson' }).click(); await talk.getByText('It is yours now').waitFor();
    await page.keyboard.press('Escape'); await talk.waitFor({ state: 'hidden' }); await until(() => window.__aetherion.net.you.covenant.learned.length === 1); const { learned } = (await you()).covenant;
    await page.keyboard.press('KeyI'); await page.locator('.ae-char__tabs button', { hasText: /techniques/i }).click();
    const select = page.locator('.ae-loadout select, .ae-character select').first(); await select.selectOption(learned[0]); await shot('13-grimoire'); await page.getByRole('button', { name: 'Equip techniques' }).first().click();
    await until((id) => window.__aetherion.net.you.loadout.includes(id), learned[0]); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
    const mp = (await you()).mp; await page.keyboard.press('Digit2', { delay: 120 }); await until((mp) => window.__aetherion.net.you.mp < mp || Object.keys(window.__aetherion.net.you.cds ?? {}).length > 0, mp);
    await shot('14-cast'); await page.keyboard.press('KeyO'); await windowOpen('covenant'); await shot('15-covenant');
    // Freshly cast, it cannot be let go yet: the window must say why, and offer the choice again.
    await key(`forget-${learned[0]}`).click(); await key(`forget-yes-${learned[0]}`).click();
    await page.locator('.ae-ow--covenant .ae-ow__said', { hasText: 'Let go of a technique at rest' }).waitFor(); await key(`forget-${learned[0]}`).waitFor();
  },
  async saga() {
    const { S, save } = prepare((_, p) => { p.lvl = 18; });
    await open(save, beside(S.ents.get('n-' + oath + '-quartermaster')));
    await until(() => window.__aetherion.net.you.saga?.available?.some((q) => q.id === 'rime-1'));
    await journal(); const take = inJournal('accept-rime-1'); if (!await take.isVisible()) await page.locator('.ae-saga__book > summary', { hasText: 'The Uncatalogued Sleeper' }).click();
    await shot('16-journal'); await take.click(); await until(() => window.__aetherion.net.you.saga.active.some((q) => q.id === 'rime-1'));
    await inJournal('follow-rime-1').click(); await page.locator('.ae-saga__tale.is-led').waitFor(); await shot('17-journal-following'); await page.keyboard.press('Escape');
    assert.match(await page.locator('.ae-story-objective, .ae-quests').first().textContent(), /./);
    for (let i = 0; i < 2; i++) await step('rime-1'); // asked, and searched
    await until(() => { const q = window.__aetherion.net.you.saga.active.find((k) => k.id === 'rime-1'); return q.kind === 'kill' && q.waypoint; }); await shot('18-tale-hunt');
  },
  async tale() { // the same tale from its last wolf to its last word
    const { save } = prepare((_, p) => { p.lvl = 4; p.saga.active.set('rime-1', { step: 2, n: 5, got: {} }); p.saga.tracked = 'rime-1'; }); await open(save);
    await until(() => window.__aetherion.net.you.saga?.active?.[0]?.waypoint);
    while (await step('rime-1')) if (!(await saga()).active.some((q) => q.id === 'rime-1')) break;
    await until(() => window.__aetherion.net.you.saga.done.includes('rime-1')); await shot('18-tale-told');
  },
  async choice() {
    const { save } = prepare((_, p) => { p.lvl = 18; p.saga.done.add('rime-1'); }); await open(save);
    await until(() => window.__aetherion.net.you.saga?.available?.some((q) => q.id === 'rime-3'));
    await journal(); const take = inJournal('accept-rime-3'); if (!await take.isVisible()) await page.locator('.ae-saga__book > summary', { hasText: 'The Uncatalogued Sleeper' }).click();
    await take.click(); await until(() => window.__aetherion.net.you.saga.active.some((q) => q.id === 'rime-3')); await page.keyboard.press('Escape');
    await step('rime-3'); await journal(); await page.locator('.ae-saga__meet', { hasText: 'face to face with' }).waitFor(); assert.equal(await page.locator('.ae-saga__choice').count(), 0); await shot('19-choice-far'); await page.keyboard.press('Escape');
    await step('rime-3'); await until(() => window.__aetherion.net.you.saga.active[0]?.choice); await journal(); await page.locator('.ae-saga__choice .ae-ow-btn').first().waitFor(); await shot('20-choice');
    await page.keyboard.press('Escape'); await prompt(/./); await page.keyboard.press('KeyF', { delay: 120 }); await page.locator('.ae-dialog').waitFor({ state: 'visible' }); await shot('21-choice-spoken');
    await page.locator('.ae-dialog .ae-opt').first().click(); await until(() => Object.keys(window.__aetherion.net.you.saga.choices).length === 1); console.log('chose', JSON.stringify((await saga()).choices)); await page.waitForTimeout(1200); await shot('22-chosen');
  },
};
try {
  if (!pieces[piece]) throw new Error(`Unknown piece ${piece}: ${Object.keys(pieces).join(', ')}`);
  await pieces[piece](); assert.deepEqual(errors, []); console.log(`PASS ${piece}`);
} catch (e) { console.error(`FAIL ${piece}`, e); if (page) { await shot(`fail-${piece}`).catch(() => {}); console.log(await page.evaluate(() => ({ prompt: document.querySelector('.ae-interact')?.textContent, at: window.__aetherion?.actors?.player?.position, mats: window.__aetherion?.net?.you?.wilds?.materials })).catch(() => null), errors); } process.exitCode = 1; }
finally { await browser?.close(); await server?.close(); }
