// Exercise actual client panels and the offline simulation with the UI stage's
// stand-in actors. Inject slot events independently of combat unlock rules.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
const errors = [];
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1366, height: 768 };
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400 && /kiln|icons/.test(r.url())) errors.push(r.url()); });
    await page.goto(server.resolvedUrls.local[0] + 'qa/ui-stage.html?oath=oath-01&cls=sorcerer&name=Rowan&offline=1');
    await page.waitForFunction(() => window.stage);
    await page.waitForSelector('.ae-loading', { state: 'hidden' });
    await page.waitForSelector('.ae-command[data-action="spellbook"]', { state: 'attached' });
    const actions = await page.locator('.ae-command-dock button').evaluateAll(nodes => nodes.map(n => n.dataset.action));
    assert.deepEqual(actions, ['map', 'inventory', 'quest', 'covenant', 'spellbook', 'menu']);
    const slots = page.locator(touch ? '.ae-cluster .ae-slot' : '.ae-hotbar .ae-slot');
    assert.equal(await slots.count(), 6);
    assert.equal(await page.locator('.ae-belt .glyph .ae-painted-icon').count(), 2);
    assert.equal(await page.locator('.ae-vow__pips i').count(), 3);
    const tile = await page.evaluate(async () => {
      const { ctx } = window.stage;
      const slot = { ...ctx.combat.hotbar[1], id: 'eteru/4930', name: 'Watercolor Bush' };
      ctx.combat.hotbar = ctx.combat.hotbar.with(1, slot);
      ctx.bus.emit('combat:hotbar');
      ctx.bus.emit('combat:cooldown', { slot: 1, duration: 5 });
      ctx.bus.emit('net:ev', { type: 'hit', src: ctx.net.selfId, catalyst: 'fire/earth', mutation: 'fire/reactive' });
      return document.querySelector('.ae-hotbar .ae-slot:nth-child(2) .glyph span').style.backgroundImage;
    });
    assert.match(tile, /eteru-77\.webp/);
    assert.equal(await slots.nth(1).locator('.glyph span').evaluate(el => el.style.backgroundImage), tile);
    await page.waitForFunction(() => document.querySelector('.ae-hotbar .ae-slot:nth-child(2) .cdt').textContent);
    assert.equal(await page.locator('.ae-kiln-contact:not([hidden]) .ae-painted-icon').count(), 2);
    assert.ok(await page.locator('.ae-hotbar .ae-slot:nth-child(2) .ae-pglyph .ae-pg').count());
    await page.evaluate(() => window.stage.ctx.bus.emit('combat:cooldown', { slot: 1, duration: 0 }));
    await page.waitForFunction(() => !document.querySelector('.ae-hotbar .ae-slot:nth-child(2) .cdt').textContent);
    if (touch) {
      await page.evaluate(() => window.stage.ctx.bus.emit('player:mount', { on: true }));
      assert.equal(await page.locator('.ae-tbtn--mount .ae-painted-icon').getAttribute('aria-label'), 'Dismount');
    } else {
      await page.locator('.ae-command[data-action="spellbook"]').click();
      await page.waitForSelector('.sb__row');
      await page.locator('.sb select[aria-label="All fifteen"]').selectOption('');
      await page.locator('.sb__check input').first().uncheck();
      await page.locator('.sb input[type="search"]').fill('Watercolor Bush');
      await page.waitForSelector('.sb__big .ae-painted-icon[aria-label="Watercolor Bush"]');
      for (const sel of ['.sb__big', '.sb__row .sb__art']) {
        assert.equal(await page.locator(sel + ' .ae-painted-icon').first().evaluate(el => el.style.backgroundImage), tile);
      }
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('Kiln desktop, touch, contact, cooldown, controller and spellbook checks passed.');
} finally {
  await browser?.close();
  await server.close();
}
