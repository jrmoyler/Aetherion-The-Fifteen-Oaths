// Run against a production preview: node tools/qa/first-oath.mjs http://127.0.0.1:4173 /tmp/oath
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const [url, out = '/tmp/oath'] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(150000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const shot = name => page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 });
  const button = name => page.getByRole('button', { name, exact: true });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await button('Begin Story').click();
  await button('Choose fighting style').click();
  assert.equal(await page.evaluate(() => !!window.__aetherion.world), false);
  await button('Enter the world').click();
  await page.locator('.ae-arrival__skip').click();
  const card = page.locator('.ae-story-objective');
  await card.getByText('Speak with Sorin Kes').waitFor();
  await page.waitForFunction(() => {
    const c = window.__aetherion;
    return c.scene.getObjectByName('The guiding thread')?.visible && c.clock.frame > 10;
  });
  assert.equal(await page.locator('.ae-banner:not(.ae-banner--social)').isVisible(), false);
  await shot('courtyard');
  await page.keyboard.down('w');
  try {
    await page.locator('.ae-interact').filter({ hasText: 'Sorin Kes' }).waitFor();
  } finally { await page.keyboard.up('w'); }
  await page.keyboard.press('f');
  const proceed = page.getByText('Continue', { exact: true });
  await proceed.waitFor();
  await shot('chronicler');
  await proceed.click();
  await card.getByText(/Clear the evacuation road/).waitFor();
  await page.keyboard.press('g');
  await page.waitForFunction(() => {
    const c = window.__aetherion;
    const pos = c.ui.state.pos();
    const next = [...c.ui.state.quests.values()].find(q => !q.done && q.chapter).waypoint.approach.inner;
    const delta = Math.atan2(next.x - pos.x, next.z - pos.z) - c.actors.orbit.yaw;
    return Math.cos(delta) > .999;
  });
  await shot('road');
  assert.deepEqual(errors, []);
  console.log('Daybreak opening passed: W, F, dialogue, gate focus');
} finally { await browser.close(); }
