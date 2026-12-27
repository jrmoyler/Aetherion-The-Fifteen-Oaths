// Earn the checkpoint with protocol inputs, then turn in the final quest
// in the built client using the normal Continue Story and interaction UI.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { campaign } from '../../server/test/playCampaign.js';

const touch = process.env.AETHERION_STORY_DEVICE === 'touch';
const checkpoint = campaign('oath-09', touch ? 'sorcerer' : 'ninja', touch ? 'evidence' : 'relief', { checkpointAtEnd: true });
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ isMobile: touch, hasTouch: touch, viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('console', m => {
    if (m.type() === 'error' || /worker (failed|unavailable)/i.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.addInitScript(({ hero, saved }) => {
    localStorage.setItem('aetherion.character', JSON.stringify(hero));
    localStorage.setItem(`aeth.tok.offline.local.${hero.name}|${hero.oath}|${hero.cls}`, saved.token);
    localStorage.setItem('aeth.save.' + saved.token, JSON.stringify(saved));
  }, checkpoint);
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?offline=1&q=low&cinematic=0&nointro=1`);
  const activate = locator => touch ? locator.tap() : locator.click();
  await activate(page.getByRole('button', { name: 'Continue Story', exact: true }));
  // A resumed story opens on its recap, with the world held still behind it, until the player says go.
  const recap = page.locator('.ae-recap:visible'); await recap.waitFor();
  console.log(await recap.innerText()); assert.equal(await page.evaluate(() => window.__aetherion.input.gameplayEnabled), false);
  await activate(recap.getByRole('button', { name: 'Continue' }));
  await page.waitForFunction(() => window.__aetherion?.input?.gameplayEnabled);
  console.log(await page.locator('.ae-story-objective:visible').innerText());
  if (touch) await page.locator('.ae-interact:visible').tap();
  else await page.keyboard.press('KeyF');
  const dialogue = page.locator('.ae-dialog__text:visible');
  assert.match(await dialogue.innerText(), touch ? /both records/ : /last wagon/);
  await activate(page.locator('.ae-dialog .ae-opt').first());
  await page.waitForFunction(() => window.__aetherion.net.you.campaignComplete);
  const menus = page.getByRole('navigation', { name: 'Game menus' });
  if (touch) {
    await page.getByRole('button', { name: 'More controls', exact: true }).tap();
    await menus.getByRole('button', { name: 'Journal' }).tap();
  }
  else await page.keyboard.press('KeyJ');
  const journal = page.getByRole('dialog', { name: 'Story journal' });
  const text = await journal.innerText();
  console.log(text);
  assert.match(text, /Campaign complete/i);
  assert.match(text, touch ? /both accounts/i : /wagon driver/i);
  assert.doesNotMatch(text, /null|undefined/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.equal(await page.evaluate(token => JSON.parse(localStorage.getItem('aeth.save.' + token)).chainStep, checkpoint.saved.token), 9);
  if (process.env.AETHERION_SCREENSHOT) await page.screenshot({ path: process.env.AETHERION_SCREENSHOT });
  await activate(page.getByRole('button', { name: 'Close journal' }));
  if (touch) {
    await page.getByRole('button', { name: 'More controls', exact: true }).tap();
    await menus.getByRole('button', { name: 'Menu' }).tap();
  }
  else await page.keyboard.press('Escape');
  // The Menu opens on its own page; each settings subject is a tab.
  await activate(page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Display' }));
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByText(/95% of frames/).waitFor();
  await activate(settings.getByRole('button', { name: 'Audio' }));
  await activate(settings.getByRole('button', { name: 'Preview dodge warning' }));
  assert.equal(await page.evaluate(() => window.__aetherion.ui.audio.context.state), 'running');
  assert.deepEqual(errors, []);
  console.log('PASS ending, journal, save, field stats and audio preview');
} finally {
  await browser?.close();
  await server.close();
}
