/** node game/test/touch-reach.browser.mjs : on every phone shape, each touch button can be pressed, with and without the longest first-time hint. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { HINTS } from '../src/ui/openworld/hints.js';
const server = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] } } }); await server.listen();
let browser; const blocked = [];
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(240_000);
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?offline=1&q=low&bots=0&oath=oath-07&cls=ninja&name=Rowan&cinematic=0&nointro=1`);
  await page.waitForFunction(() => window.__aetherion?.ui?.state?.inGame && window.__aetherion.input.gameplayEnabled);
  await page.evaluate(() => window.__aetherion.renderer.setAnimationLoop(null)); // the picture does not matter here
  const longest = HINTS.map((k) => [k.title, k.text('touch')]).sort((a, b) => b[1].length - a[1].length)[0];
  for (const [width, height] of [[390, 844], [320, 568], [360, 640], [375, 667], [844, 390], [667, 375], [768, 1024]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(600);
    for (const hint of [null, longest]) {
      const { count, bad } = await page.evaluate((hint) => {
        const el = document.querySelector('.ae-ow-hint'); el.hidden = !hint; if (hint) { el.querySelector('strong').textContent = hint[0]; el.querySelector('p').textContent = hint[1]; }
        const buttons = [...document.querySelectorAll('.ae-touch-ui button, .rf-mastery-btn')].filter((b) => b.offsetWidth && getComputedStyle(b).visibility !== 'hidden');
        const said = hint && el.getBoundingClientRect();
        return { count: buttons.length, bad: buttons.flatMap((b) => { const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), name = b.getAttribute('aria-label') ?? b.textContent;
          if (!b.contains(top)) return [`${name} under ${top?.className || top?.tagName}`];
          return said && r.x < said.right - 1 && r.right > said.x + 1 && r.y < said.bottom - 1 && r.bottom > said.y + 1 ? [`${name} overlaps the hint`] : []; }) };
      }, hint);
      assert.ok(count >= 12, `${width}x${height}: only ${count} buttons`); if (bad.length) blocked.push(`${width}x${height}${hint ? ' with a hint' : ''}: ${bad.join(', ')}`);
    }
    if (process.env.AETHERION_CAPTURES) await page.screenshot({ path: `${process.env.AETHERION_CAPTURES}/reach-${width}x${height}.png` });
  }
  assert.deepEqual(blocked, []); console.log('PASS every touch button can be reached at seven sizes');
} finally { await browser?.close(); await server.close(); }
