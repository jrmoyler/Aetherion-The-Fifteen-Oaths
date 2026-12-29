/** The promise in the Offline settings, kept: press the button, take the server away, and the whole game still plays.
 *   node tests/whole-game-offline.browser.mjs download            press "Download the whole game" and wait for all of it
 *   node tests/whole-game-offline.browser.mjs check                with no server: every file answers, whole and in this release's version
 *   node tests/whole-game-offline.browser.mjs play oath-07 ...     with no server: enter each realm at PWA_QUALITY (high)
 * Needs game/dist (npm run build). PWA_PROFILE is a folder for the browser's data, kept between the steps (about 1.5 GB).
 * Optional: PLAYWRIGHT_CHROMIUM_EXECUTABLE, PWA_CAPTURES (directory), PWA_PORT.
 */
import assert from 'node:assert/strict';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../game/node_modules/playwright/index.mjs';

const [step = 'download', ...oaths] = process.argv.slice(2), dist = fileURLToPath(new URL('../game/dist/', import.meta.url)), port = Number(process.env.PWA_PORT ?? 4179), base = `http://127.0.0.1:${port}/`, captures = process.env.PWA_CAPTURES, quality = process.env.PWA_QUALITY ?? 'high';
assert.ok(process.env.PWA_PROFILE, 'PWA_PROFILE names the folder for the browser data');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, base).pathname)), file = join(dist, path.endsWith('/') ? path + 'index.html' : path);
  try { const { size } = statSync(file); response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': size, 'cache-control': 'no-cache' }); createReadStream(file).pipe(response); } catch { response.writeHead(404).end(); }
});
if (step === 'download') await new Promise((done) => server.listen(port, '127.0.0.1', done));
const context = await chromium.launchPersistentContext(process.env.PWA_PROFILE, { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, viewport: { width: 960, height: 600 }, serviceWorkers: 'allow', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function openOffline(page) { await page.getByRole('button', { name: 'Settings', exact: true }).click(); await page.locator('.ae-win, [role=dialog]').getByRole('button', { name: 'Offline', exact: true }).or(page.getByRole('tab', { name: 'Offline' })).first().click(); }
const lost = new Set(), wrong = [], plan = JSON.parse(readFileSync(join(dist, 'offline.json')));
try {
  const page = context.pages()[0] ?? await context.newPage(); page.setDefaultTimeout(240_000);
  // Only what the page itself could not get: the worker's own look for a newer file before it answers from the shelf is no loss,
  // nor is the look for a newer list (offlineFill.js keeps the last one).
  page.on('requestfailed', (request) => { if (!request.serviceWorker() && !request.url().endsWith('/offline.json') && request.failure()?.errorText !== 'net::ERR_ABORTED') lost.add(request.url()); });
  page.on('response', (answer) => { if (answer.status() >= 400) lost.add(`${answer.status()} ${answer.url()}`); });
  page.on('pageerror', (error) => wrong.push(error.message));
  const picture = async (name) => { if (captures) await page.screenshot({ path: join(captures, `${name}.png`), timeout: 120_000 }).catch((error) => console.log('no picture:', error.message.split('\n')[0])); };
  if (step === 'download') {
    await page.goto(`${base}?offline=1&q=low`); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await openOffline(page);
    const button = page.getByRole('button', { name: /Download the (whole game|rest)/ }); await button.scrollIntoViewIfNeeded(); await picture('offline-before');
    const from = Date.now(); await button.click(); await page.waitForTimeout(5000); await picture('offline-during');
    await page.waitForFunction(() => { const s = window.__aetherion.offline.state; return !s.active || s.complete; }, null, { timeout: 900_000, polling: 1000 });
    const state = await page.evaluate(() => window.__aetherion.offline.state); console.log(JSON.stringify({ seconds: Math.round((Date.now() - from) / 1000), ...state }));
    await page.getByText('The whole game is on this device').waitFor({ timeout: 20_000 }); await picture('offline-after'); assert.equal(state.held, plan.files.length); assert.ok(state.complete);
  } else {
    await assert.rejects(fetch(base), 'the server is gone');
    if (step === 'check') {
      await page.goto(`${base}?offline=1&q=low`, { waitUntil: 'domcontentloaded' });
      const bad = await page.evaluate(async (files) => {
        const out = [], list = [...files]; await Promise.all(Array.from({ length: 6 }, async () => { for (let next; (next = list.shift());) { const [url, size] = next; try { const answer = await fetch(url), got = (await answer.arrayBuffer()).byteLength; if (!answer.ok || got !== size) out.push(`${url}: ${answer.status}, ${got} of ${size} bytes`); } catch (error) { out.push(`${url}: ${error.message}`); } } })); return out;
      }, plan.files);
      assert.deepEqual(bad, []); await openOffline(page); await page.getByText('The whole game is on this device').waitFor({ timeout: 30_000 }); console.log(`${plan.files.length} files answer in full without a server`);
    }
    for (const oath of step === 'play' ? oaths : []) {
      const from = Date.now(), cls = ['warrior', 'sorcerer', 'ninja'].at(Number(oath.slice(-2)) % 3);
      await page.goto(`${base}?offline=1&q=${quality}&bots=3&cinematic=0&nointro=1&oath=${oath}&cls=${cls}&name=Rowan`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__aetherion?.ui?.state?.inGame && window.__aetherion.input.gameplayEnabled && window.__aetherion.openworld);
      await page.waitForTimeout(Number(process.env.PWA_STAY ?? 15) * 1000); await picture(`offline-${oath}`);
      const seen = await page.evaluate(() => ({ tier: window.__aetherion.quality.name, actors: window.__aetherion.actors.all?.size ?? window.__aetherion.actors.list?.length ?? null, draws: window.__aetherion.engine?.renderer?.info?.render?.calls }));
      console.log(oath, cls, `${Math.round((Date.now() - from) / 1000)} s`, JSON.stringify(seen)); assert.equal(seen.tier, quality);
    }
    assert.deepEqual([...lost], [], 'nothing was missing'); assert.deepEqual(wrong, []);
  }
} finally { await context.close(); server.closeAllConnections?.(); server.close(); }
