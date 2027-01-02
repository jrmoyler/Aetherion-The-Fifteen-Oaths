// Help for a stuck hero on the real interface (qa/ui-stage.html): the hint, the offer, the death screen that says "Try
// again" and the line for a comeback. None may cover a control, leave the screen or take focus, and a hand may reach each
// button. AETHERION_CAPTURES=DIR keeps a picture of each.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { foeHint, offerText, winText } from '../../shared/sim/rescue-words.js';
import { BOSS_SCRIPTS } from '../../shared/sim/bosses.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
const NAME = 'The Furnace Witness', KEY = 'furnace-wyrm-vahl', wrong = [];
const hint = foeHint({ script: BOSS_SCRIPTS[KEY], cause: 'caldera-burst' }), offer = { key: KEY, ...offerText('ward', NAME) }, won = winText('foe', 5, NAME);
let browser;
try {
  await server.listen(); const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
  for (const [width, height, touch] of [[1280, 720], [844, 390, true], [390, 844, true]]) {
    const at = `${width}x${height}`, context = await browser.newContext({ viewport: { width, height }, isMobile: !!touch, hasTouch: !!touch }), page = await context.newPage(); page.setDefaultTimeout(120000);
    page.on('pageerror', (e) => wrong.push(`${at}: ${e.message}`));
    await page.goto(`${base}qa/ui-stage.html?oath=oath-09&cls=ninja&name=Kestrel&offline=1`);
    await page.waitForFunction(() => window.stage); await page.evaluate(() => Promise.all([stage.ui.connect, stage.ui.prowess, stage.ui.bossbar]));
    await page.waitForSelector('.cn-rescue', { state: 'attached' }); await page.waitForSelector('.ae-loading', { state: 'hidden' });
    await page.evaluate(() => {
      const dev = document.querySelector('.cn-device:not([hidden]) button'); dev?.click();
      window.sent = []; const send = stage.ctx.net.send.bind(stage.ctx.net); stage.ctx.net.send = (m) => { if (m.t === 'rescue' || m.t === 'respawn') { sent.push(m); return true; } return send(m); };
      window.say = (e) => stage.ctx.bus.emit('net:ev', { type: 'rescue', ...e });
    });
    const shot = async (name) => { if (process.env.AETHERION_CAPTURES) await page.screenshot({ path: `${process.env.AETHERION_CAPTURES}/${name}-${at}.png` }); };
    const check = async (what, sel) => wrong.push(...(await page.evaluate((sel) => { // the death screen is a screen of its own: it covers the world and has focus, as ever
      const out = [], el = document.querySelector(sel), r = el.getBoundingClientRect(), hit = (a, b) => a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1;
      if (r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push('leaves the screen');
      const own = !!el.closest('.ae-death');
      if (!own && el.contains(document.activeElement)) out.push('took focus');
      for (const b of el.querySelectorAll('button')) { const q = b.getBoundingClientRect(); if (q.width < 2) continue; if (!b.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2))) out.push(`${b.textContent} cannot be reached`); if (q.height < 43 || q.width < 43) out.push(`${b.textContent} is ${Math.round(q.width)}x${Math.round(q.height)}`); }
      for (const b of document.querySelectorAll('#ui button')) { const q = b.getBoundingClientRect(); if (own && !b.closest('.ae-belt') || el.contains(b) || q.width < 2 || getComputedStyle(b).visibility === 'hidden' || b.closest('.ae-death')) continue; if (hit(r, q) && b.checkVisibility?.({ opacityProperty: true })) out.push(`covers ${b.getAttribute('aria-label') || b.textContent.trim().slice(0, 24) || b.className}`); }
      return out;
    }, sel)).map((x) => `${at} ${what}: ${x}`));

    await page.evaluate((text) => say({ op: 'hint', key: 'furnace-wyrm-vahl', text }), hint);
    await page.waitForSelector('.cn-rescue[data-kind="hint"]:not([hidden])'); await page.waitForTimeout(500);
    await check('hint', '.cn-rescue'); await shot('hint');
    await page.evaluate(() => document.querySelector('.cn-rescue > button').click());
    await page.waitForSelector('.cn-rescue', { state: 'hidden' });

    await page.evaluate((offer) => stage.give({ rescue: { help: true, offer, aid: [] } }), offer);
    await page.waitForSelector('.cn-rescue[data-kind="offer"]:not([hidden])'); await page.waitForTimeout(500);
    await check('offer', '.cn-rescue'); await shot('offer');

    // down again: the same offer on the death screen, where it is taken
    await page.evaluate((name) => { const { ctx } = stage; ctx.bus.emit('net:ev', { type: 'death', id: ctx.net.selfId, by: name, wake: [0, 0], again: true }); }, NAME);
    await page.waitForSelector('.ae-death:not([hidden]) .cn-rescue__fallen:not([hidden])'); await page.waitForFunction(() => !document.querySelector('.ae-death .ae-btn--primary').disabled);
    assert.match(await page.locator('.ae-death .ae-btn--primary').textContent(), /Try again/);
    assert.match(await page.locator('.ae-death__where').textContent(), /edge of this fight.*all of your/);
    await check('fallen', '.ae-death__box'); await shot('fallen');
    await page.locator('.cn-rescue__fallen button').click(); await page.waitForTimeout(700); await shot('taken');
    await page.getByText('Return to the shrine instead').click();
    assert.deepEqual(await page.evaluate(() => sent), [{ t: 'rescue', op: 'accept', key: KEY }, { t: 'respawn', at: 'shrine' }]);
    await page.evaluate(() => { const { ctx } = stage; const at = ctx.actors.player.position; ctx.bus.emit('net:ev', { type: 'teleport', id: ctx.net.selfId, x: at.x, y: at.y, z: at.z }); });
    await page.waitForSelector('.ae-death', { state: 'hidden' });

    await page.evaluate((text) => say({ op: 'won', key: 'furnace-wyrm-vahl', text, n: 5, gold: 50, shards: 2, helped: true }), won);
    await page.waitForSelector('.cn-rescue[data-kind="won"]:not([hidden])'); await page.waitForTimeout(500);
    await check('won', '.cn-rescue'); await shot('won');
    await context.close();
  }
  assert.deepEqual(wrong, []); console.log('rescue: hint, offer, death screen and comeback stand clear at three sizes');
} finally { await browser?.close(); await server.close(); }
