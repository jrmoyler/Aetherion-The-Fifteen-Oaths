// The opening with a controller in hand, the names the controls carry then, and what a player is told when the spare copy
// of a save had to be used. Runs on the built game (`npm run build` first).
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';

const root = new URL('..', import.meta.url).pathname, server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
const url = `http://127.0.0.1:${server.httpServer.address().port}/`, shots = process.env.AETHERION_CAPTURES; let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), warned = [], errors = [];
  await context.addInitScript(() => {
    const pad = { id: 'DualSense Wireless Controller (Vendor: 054c)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [pad, null, null, null];
    window.press = async (i) => { pad.buttons[i] = { pressed: true, value: 1 }; await new Promise((r) => setTimeout(r, 400)); pad.buttons[i] = { pressed: false, value: 0 }; await new Promise((r) => setTimeout(r, 400)); };
  });
  const open = async () => { const page = await context.newPage(); page.setDefaultTimeout(240_000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (/\[arrival\]/.test(m.text())) warned.push(m.text()); }); return page; };
  const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 80 });

  let page = await open();
  await page.goto(`${url}?offline=1&q=low&bots=0`);
  await page.getByRole('button', { name: 'Begin Story', exact: true }).click();
  await page.locator('.ae-ab-detail h4 small').waitFor({ state: 'attached' }); await page.evaluate(() => press(15));
  await page.waitForFunction(() => !/key/i.test(document.querySelector('.ae-ab-detail h4 small').textContent)); await shot(page, 'pad-create');
  assert.match(await page.locator('.ae-ab-detail h4 small').textContent(), /Square|Cross|Circle|Triangle|[LR][12]/, 'creation names the button of the technique');
  await page.locator('#ae-name').fill('Dana'); await page.getByRole('button', { name: 'Enter the world', exact: true }).click();
  await page.locator('.ae-arrival').waitFor();
  await page.waitForFunction(() => document.querySelector('.ae-arrival__chapter')?.textContent.startsWith('02')); await page.evaluate(() => press(15)); await shot(page, 'pad-opening');
  assert.match(await page.locator('.ae-arrival').textContent(), /Cross or Circle to skip/, 'the opening names the buttons that skip it');
  await page.evaluate(() => press(0));
  await page.waitForFunction(() => window.__aetherion?.ui?.state?.inGame && !window.__aetherion.cinematicActive);
  assert.deepEqual(warned, [], 'the opening played to the skip, and never fell over');
  const named = await page.evaluate(async () => { const c = window.__aetherion; await c.ui.loadScreens?.(); await press(12); return { ult: c.ui.controls.name('ult'), key: document.querySelector('.ae-ult__key').textContent, belt: [...document.querySelectorAll('.ae-belt__slot .ae-pglyph')].map((g) => getComputedStyle(g).display === 'none' ? '' : g.textContent) }; });
  assert.equal(named.ult, 'L2 + R1'); assert.equal(named.key, named.ult); assert.deepEqual(named.belt, ['L2+□', 'L2+△']);

  // The save is damaged, and its spare copy was edited past the last level.
  await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('aeth.save.')));
  const kept = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('aeth.save.')); return { token: k.slice(10), save: JSON.parse(localStorage.getItem(k)) }; });
  await page.close();
  page = await open(); await page.goto(`${url}manifest.webmanifest`);
  await page.evaluate(({ token, save }) => { localStorage.setItem(`aeth.back.${token}`, JSON.stringify({ ...save, lvl: 9999 })); localStorage.setItem(`aeth.save.${token}`, '{"v":1,"tok'); }, kept);
  await page.goto(`${url}?offline=1&q=low&bots=0`);
  const card = page.locator('.ae-hero-card'); await card.waitFor(); await shot(page, 'spare-title');
  assert.match(await card.textContent(), /Level 30(?!\d).*spare copy/, 'the title says the spare copy stands in, at a level there is');
  await page.getByRole('button', { name: 'Continue Story', exact: true }).click();
  await page.locator('.ae-recap .spare').waitFor(); await shot(page, 'spare-recap');
  assert.match(await page.locator('.ae-recap .spare').textContent(), /could not be read.*spare copy/);
  assert.deepEqual(errors, []); console.log('PASS the opening plays with a controller, controls carry its names, and a spare copy is announced');
} finally { await browser?.close(); await new Promise((r) => server.httpServer.close(r)); }
