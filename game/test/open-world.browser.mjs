/** The open world's natural path through the real interface: gather, craft, pitch, light, rest, hunt, dress, cook, eat, learn, cast.
 * Run one piece at a time (each is about a minute in a software browser):
 *   node game/test/open-world.browser.mjs gather|camp|hunt|lesson
 * Optional: PLAYWRIGHT_CHROMIUM_EXECUTABLE, AETHERION_BASE (a running client), AETHERION_CAPTURES (directory).
 * Travel between places is skipped by where the traveller stands when the piece begins; everything done there is real input.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { createSim } from '../../shared/sim/index.js';
import { learnRequirements } from '../../shared/covenant.js';
import { ABILITIES_BY_OATH } from '../../shared/abilities.js';

const piece = process.argv[2] ?? 'gather', oath = 'oath-07', name = 'Rowan', cls = 'ninja', captures = process.env.AETHERION_CAPTURES;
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

let server, browser, page;
const errors = [];
async function open(save, spawn) {
  let base = process.env.AETHERION_BASE;
  if (!base) { server = await createServer({ root, server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] } } }); await server.listen(); base = `http://127.0.0.1:${server.httpServer.address().port}`; }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  page = await browser.newPage({ viewport: { width: 1000, height: 640 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(45_000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (save) await page.addInitScript(({ save, key }) => { if (!localStorage.getItem(key)) { localStorage.setItem(key, 'tale'); localStorage.setItem('aeth.save.tale', JSON.stringify(save)); } }, { save, key: `aeth.tok.offline.local.${name}|${oath}|${cls}` });
  await page.goto(`${base}/?offline=1&q=low&bots=0&cinematic=0&nointro=1&oath=${oath}&cls=${cls}&name=${name}${spawn ? `&spawn=${spawn.x},${spawn.z}` : ''}`);
  await page.waitForFunction(() => window.__aetherion?.ui?.state?.inGame && window.__aetherion.input.gameplayEnabled && window.__aetherion.openworld, null, { timeout: 150_000 });
}
const you = () => page.evaluate(() => { const y = window.__aetherion.net.you, p = window.__aetherion.actors.player.position; return { ...JSON.parse(JSON.stringify(y)), at: { x: p.x, z: p.z } }; });
const until = (fn, arg, timeout = 45_000) => page.waitForFunction(fn, arg, { timeout, polling: 120 });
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
  try { await until(() => window.__there, null, 60_000); } finally { await page.keyboard.up('KeyW'); await page.evaluate(() => { window.__walk = null; }); }
}
/** Work the thing at hand with F until its stage changes from what it was. */
async function work(id, times) {
  for (let i = 0; i < times; i++) {
    const before = await page.evaluate((k) => window.__aetherion.openworld.get(k)?.stage + JSON.stringify(window.__aetherion.net.you.wilds.materials), id);
    await page.waitForTimeout(400);
    await page.keyboard.press('KeyF', { delay: 120 });
    await until(({ id, before }) => window.__aetherion.openworld.get(id)?.stage + JSON.stringify(window.__aetherion.net.you.wilds.materials) !== before, { id, before });
  }
}
const windowOpen = (id) => page.locator(`.ae-ow--${id}`).waitFor({ state: 'visible' });
const key = (k) => page.locator(`.ae-ow:not([hidden]) [data-key="${k}"]`);

const pieces = {
  async gather() {
    const { S } = prepare(), near = (kind) => S.wilds.nodes.filter((n) => n.pub.sub === kind && n.oath === oath).sort((a, b) => Math.hypot(a.x - S.players.get('t').x, a.z - S.players.get('t').z) - Math.hypot(b.x - S.players.get('t').x, b.z - S.players.get('t').z))[0];
    const wood = near('timber'), reed = near('fibre');
    await open(null, beside(wood));
    await page.locator('.ae-ow-hint', { hasText: 'The land gives' }).waitFor();
    await walkTo(wood.x, wood.z); await prompt(/Timber|timber|Cut/); await shot('1-node');
    await work(wood.id, 3); await material('timber', 6);
    console.log('gathered', JSON.stringify((await you()).wilds.materials), 'stage', await page.evaluate((k) => window.__aetherion.openworld.get(k).stage, wood.id));
    await page.keyboard.press('KeyL'); await windowOpen('wilds');
    assert.equal(await key('make-camp-kit').isDisabled(), true, 'no kit without fibre');
    await shot('2-craft-short'); await page.keyboard.press('Escape');
    await page.locator('.ae-ow--wilds').waitFor({ state: 'hidden' });
    const from = (await you()).at; console.log('fibre is', Math.round(Math.hypot(reed.x - from.x, reed.z - from.z)), 'm away');
    await walkTo(reed.x, reed.z); await prompt(/Fibre|fibre|Strip/); await work(reed.id, 2);
    await page.locator('.ae-ow-hint', { hasText: 'Enough for a camp' }).waitFor({ timeout: 60_000 });
    await page.getByRole('button', { name: /^Craft/ }).first().click(); await windowOpen('wilds');
    await key('make-camp-kit').click(); await material('camp-kit', 1); await shot('3-craft-kit');
    assert.equal((await you()).wilds.materials.timber, 2);
  },
  async camp() {
    const { S } = prepare(), at = S.wilds.nodes.find((n) => n.oath === oath && n.pub.sub === 'fibre');
    const { save } = prepare((s, p) => { s.command(p, '/give timber 40'); s.command(p, '/give fibre 40'); s.command(p, '/give stone 40'); s.command(p, '/give camp-kit 1'); });
    await open(save, beside(at, 6));
    await page.keyboard.press('KeyH'); await windowOpen('camp'); await shot('4-camp-none');
    await key('pitch').click(); await prompt(/Pitch camp here|ground|slope|steep|level|close|water|tree|road|room/); await shot('5-ghost');
    for (let i = 0; i < 10 && !/Pitch camp here/.test(await page.locator('.ae-interact').textContent()); i++) { console.log('refused:', await page.locator('.ae-interact').textContent()); const p = (await you()).at; await walkTo(p.x + 12 * Math.cos(i * 1.3), p.z + 12 * Math.sin(i * 1.3), 4); await page.waitForTimeout(500); }
    await page.keyboard.press('KeyF', { delay: 120 });
    await until(() => window.__aetherion.net.you.camp?.camps?.length === 1); await until(() => !window.__aetherion.openworld.placing);
    await prompt(/[Cc]amp/); await page.waitForTimeout(500); await page.keyboard.press('KeyF', { delay: 120 }); await windowOpen('camp');
    await key('raise-fire').click(); await until(() => window.__aetherion.net.you.camp.camps[0].parts.includes('fire')); await key('raise-rack').click();
    await until(() => window.__aetherion.net.you.camp.camps[0].parts.includes('rack')); await shot('6-camp');
    await key('put-stone').click(); await until(() => window.__aetherion.net.you.camp.storage?.stone > 0);
    await key('rest').click(); await page.locator('.ae-ow--camp').waitFor({ state: 'hidden' }); await until(() => window.__rested || document.body.textContent.match(/rested|Rested|sleep|dawn|warm/i)); await page.waitForTimeout(1500); await shot('7-rested');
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
      const t = await page.evaluate(() => { const c = window.__aetherion, p = c.actors.player.position; let b = null, bd = 60; c.ui.state.forEachEntity((a) => { if (a.kind !== 'mob' || a.dead || a.alive === false || !a.position) return; const d = Math.hypot(a.position.x - p.x, a.position.z - p.z); if (d < bd) { bd = d; b = { id: a.id, x: a.position.x, z: a.position.z, d }; } }); return b; });
      if (t) { await walkTo(t.x, t.z, 6).catch(() => {}); await page.keyboard.press('Tab'); for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit1', 'Digit1']) { await page.keyboard.press(k, { delay: 80 }); await page.waitForTimeout(350); } }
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
    for (let i = 0; i < 4 && !(await you()).covenant.learned.length; i++) { const pick = talk.locator('.ae-opt').filter({ hasText: /teach|learn|lesson|technique|gold|Yes/i }).first(); console.log('option:', await pick.textContent()); await pick.click(); await page.waitForTimeout(900); }
    const learned = (await you()).covenant.learned; assert.equal(learned.length, 1); await page.keyboard.press('Escape'); await talk.waitFor({ state: 'hidden' });
    await page.keyboard.press('KeyI'); await page.getByRole('tab', { name: /techniques/i }).click();
    const select = page.locator('.ae-loadout select, .ae-character select').first(); await select.selectOption(learned[0]); await shot('13-grimoire'); await page.getByRole('button', { name: /^Equip/ }).first().click();
    await until((id) => window.__aetherion.net.you.loadout.includes(id), learned[0]); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
    const mp = (await you()).mp; await page.keyboard.press('Digit2', { delay: 120 }); await until((mp) => window.__aetherion.net.you.mp < mp || Object.keys(window.__aetherion.net.you.cds ?? {}).length > 0, mp);
    await shot('14-cast'); await page.keyboard.press('KeyO'); await windowOpen('covenant'); await shot('15-covenant');
    await key(`forget-${learned[0]}`).click(); await key(`forget-yes-${learned[0]}`).click(); await until(() => !window.__aetherion.net.you.covenant.learned.length);
    assert.ok(!(await you()).loadout.includes(learned[0]), 'a forgotten technique leaves its slot');
  },
};
try {
  if (!pieces[piece]) throw new Error(`Unknown piece ${piece}: ${Object.keys(pieces).join(', ')}`);
  await pieces[piece](); assert.deepEqual(errors, []); console.log(`PASS ${piece}`);
} catch (e) { console.error(`FAIL ${piece}`, e); if (page) { await shot(`fail-${piece}`).catch(() => {}); console.log(await page.evaluate(() => ({ prompt: document.querySelector('.ae-interact')?.textContent, at: window.__aetherion?.actors?.player?.position, mats: window.__aetherion?.net?.you?.wilds?.materials })).catch(() => null), errors); } process.exitCode = 1; }
finally { await browser?.close(); await server?.close(); }
