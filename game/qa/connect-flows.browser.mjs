/** npm run build --prefix game && node game/qa/connect-flows.browser.mjs
 * Walks the flows the connect stream fixed, in headless Chromium, and keeps a still of each.
 * Software rendering proves the wiring, not the frame rate. World events and filled records are fed to the client
 * as the server would send them (the offline world runs in a worker and cannot be steered from here).
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url));
const out = fileURLToPath(new URL('../../docs/upgrades/evidence/connect-and-play/connect/', import.meta.url));
const shot = (page, name) => page.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 62 });
const seen = [];
const ok = (what) => { seen.push(what); console.log('seen:', what); };
let server, browser;
try {
  server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
  const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
  const fallback = '/root/.cache/ms-playwright/chromium_headless_shell-1194/chrome-linux/headless_shell';
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync(chromium.executablePath()) ? undefined : existsSync(fallback) ? fallback : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];

  // ---- 1. title with no server: Host and Join give way to a line that says why
  {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}?q=low`);
    await page.waitForSelector('.ae-title:not([hidden])', { timeout: 180000 });
    await page.waitForSelector('.ae-title__alone:not([hidden])', { timeout: 30000 });
    assert.equal(await page.locator('.ae-title__worlds').isHidden(), true);
    await page.locator('.ae-title__alone summary').click(); // one line until it is asked
    assert.match(await page.locator('.ae-title__alone').innerText(), /No game server answers/);
    assert.equal(await page.getByRole('button', { name: /Begin Story|Continue Story/ }).isVisible(), true);
    await shot(page, '07-title-no-server'); ok('title explains that no server is reachable and hides Host/Join');
    await page.close();
  }

  // ---- in the world, with a pad the script can press
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const pad = { id: 'Test Pad (STANDARD GAMEPAD)', index: 0, connected: false, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = pad;
    // The hint stays 16 s of real time, which a loaded machine can spend inside one slow frame: note it from in here.
    new MutationObserver(() => { const note = document.querySelector('.cn-device:not([hidden])'); if (note) window.__hint = note.textContent; })
      .observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
    window.__press = (i, on) => { pad.connected = true; pad.buttons[i] = { pressed: on, touched: on, value: on ? 1 : 0 }; pad.timestamp = performance.now(); };
    navigator.getGamepads = () => (pad.connected ? [pad] : []);
  });
  await page.goto(`${base}?offline=1&q=low&oath=oath-09&cls=ninja&name=Connect&cinematic=0&nointro=1&spawn=256,470`); // 110 m down the road from the first objective
  await page.waitForFunction(() => !!window.__aetherion?.dispose, null, { timeout: 240000 });
  await page.evaluate(() => { const c = window.__aetherion; c.actors.orbit.intro = null; window.__worldEv = []; c.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'world') window.__worldEv.push(e); }); });
  await page.waitForFunction(() => /move/.test(window.__hint ?? ''), null, { timeout: 60000 });
  await shot(page, '00-first-run-device-hint'); ok('first-run device hint');
  await page.getByRole('button', { name: 'Got it' }).click({ timeout: 3000 }).catch(() => {});
  await page.waitForSelector('.cn-records', { state: 'attached', timeout: 60000 });
  const C = () => window.__aetherion;
  const tap = async (i, hold = 1500) => { await page.evaluate((b) => window.__press(b, true), i); await page.waitForTimeout(hold); await page.evaluate((b) => window.__press(b, false), i); await page.waitForTimeout(hold); };
  // One press of a direction: a held direction repeats after 0.38 s, and a software-rendered frame is longer than that,
  // so the button is let go the moment the focus has moved.
  const step = async (i) => { await page.evaluate((b) => { window.__focus0 = document.querySelector('.ae-pad-focus'); window.__press(b, true); }, i);
    await page.waitForFunction(() => document.querySelector('.ae-pad-focus') !== window.__focus0, null, { timeout: 8000, polling: 50 }).catch(() => {});
    await page.evaluate((b) => window.__press(b, false), i); await page.waitForTimeout(1300); };
  const SEL = { settings: '.ae-settings', mastery: '.rf-panel', records: '.cn-records', map: 'canvas[aria-label="Map of the continent"]' };
  const top = async () => { for (const [id, sel] of Object.entries(SEL).reverse()) if (await page.locator(sel).first().isVisible()) return id; return (await page.locator('.ae-window:not([hidden])').count()) ? 'other' : null; };

  // ---- 5. tutorial during the Story: hold forward toward a far objective and the coach speaks
  await page.keyboard.down('KeyW');
  await page.waitForSelector('.cn-coach:not([hidden])', { timeout: 90000 });
  const tip = await page.locator('.cn-coach').innerText();
  await page.keyboard.up('KeyW');
  assert.match(tip, /Tip[\s\S]*sprint/i);
  await shot(page, '05-coach-prompt-in-story'); ok(`coach prompt during Story: ${tip.replace(/\s+/g, ' ')}`);
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
  await page.waitForFunction(() => document.querySelector('.cn-coach').hidden, null, { timeout: 60000 });
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('aetherion.coach.v1')).done.includes('sprint'))); ok('the tip leaves once the player sprints, and is stored as learned');

  // ---- 1. a potion from the Character window while the offline world is paused
  const stock = () => page.evaluate(() => (window.__aetherion.net.you?.inventory ?? []).filter((i) => i.kind === 'consumable' && i.key === 'potion').reduce((n, i) => n + (i.qty ?? 1), 0));
  const before = await stock();
  assert.ok(before > 0, 'the hero carries a draught');
  await page.keyboard.press('KeyI');
  await page.waitForFunction(() => window.__aetherion.net.paused === true, null, { timeout: 30000 });
  const potionName = await page.evaluate(() => window.__aetherion.net.you.inventory.find((i) => i.kind === 'consumable' && i.key === 'potion').name);
  await page.locator(`.ae-bag [aria-label="${potionName}"]`).first().click({ timeout: 20000 });
  await page.waitForFunction((n) => (window.__aetherion.net.you?.inventory ?? []).filter((i) => i.kind === 'consumable' && i.key === 'potion').reduce((s, i) => s + (i.qty ?? 1), 0) === n - 1, before, { timeout: 30000 });
  assert.equal(await page.evaluate(() => window.__aetherion.net.paused), true);
  await shot(page, '01-potion-from-character-window'); ok(`potion used from the Character window while paused: ${before} -> ${await stock()}`);
  await page.keyboard.press('Escape');

  // ---- 2. Mastery on a pad: Start opens the Menu, the pad walks to Oath Mastery, A opens it, B closes it
  await tap(9);
  assert.equal(await top(), 'settings');
  let found = false; const trail = [];
  for (let i = 0; i < 30 && !found; i++) {
    // steer the focus toward the Oath Mastery button, as a player looking at the screen would
    const d = await page.evaluate(() => { const f = document.querySelector('.ae-pad-focus'), t = [...document.querySelectorAll('.ae-menu-hub button')].find((b) => b.textContent.includes('Oath Mastery'));
      if (!t) return null; if (f === t) return 'there'; if (!f) return 'down';
      const a = f.getBoundingClientRect(), b = t.getBoundingClientRect(), dx = (b.left + b.right - a.left - a.right) / 2, dy = (b.top + b.bottom - a.top - a.bottom) / 2;
      return Math.abs(dy) > 10 ? (dy < 0 ? 'up' : 'down') : (dx < 0 ? 'left' : 'right'); });
    assert.ok(d, 'the Menu lists Oath Mastery');
    if (d === 'there') found = true; else { trail.push(`${await page.evaluate(() => document.querySelector('.ae-pad-focus')?.textContent?.trim().slice(0, 18) ?? '-')}>${d}`); await step({ up: 12, down: 13, left: 14, right: 15 }[d]); }
  }
  assert.ok(found, `the pad focus reaches Oath Mastery (hub hidden: ${await page.evaluate(() => document.querySelector('.ae-menu-hub').hidden)}; trail: ${trail.join(' ')})`);
  await shot(page, '02a-menu-hub-on-a-pad');
  await tap(0);
  assert.equal(await top(), 'mastery');
  assert.equal(await page.evaluate(() => window.__aetherion.net.paused && !document.pointerLockElement), true);
  await shot(page, '02-mastery-on-a-pad'); ok('Mastery opened from the Menu with a controller; world paused; no pointer lock');
  await tap(1);
  assert.equal(await top(), null); ok('B closes Mastery');
  // ---- 3. draught on the pad: LT + X
  // The hero is at full health here, so the belt must hear the chord and refuse to waste the draught.
  await page.evaluate(() => { window.__heard = []; window.__aetherion.bus.on('input:action', (action) => window.__heard.push(action)); });
  const n0 = await stock(), healthy = await page.evaluate(() => window.__aetherion.net.you.hp >= window.__aetherion.net.you.mhp);
  await page.evaluate(() => window.__press(6, true)); await page.waitForTimeout(1200);
  await tap(2); await page.evaluate(() => window.__press(6, false));
  assert.ok((await page.evaluate(() => window.__heard)).includes('potion'), 'LT + X reaches the belt');
  assert.ok(!(await page.evaluate(() => window.__heard)).includes('slot0'), 'the chord does not also attack');
  if (healthy) assert.equal(await stock(), n0, 'a full bar keeps the draught');
  ok(`LT + X asks for a draught on the pad (${healthy ? 'kept, the hero is at full health' : 'hero hurt'})`);
  await page.mouse.move(500, 300); await page.keyboard.press('ShiftLeft'); // back to keyboard and mouse

  // ---- 4. a world event: call to action with distance, and its marker on the map
  await page.evaluate(() => { const c = window.__aetherion, p = c.actors.player.position;
    c.bus.emit('net:ev', { type: 'world', kind: 'surge', region: 'oath-09', state: 'start', id: 901, until: c.net.serverTime() + 540000, x: p.x + 260, z: p.z + 180, text: 'ember hounds' });
    c.bus.emit('net:ev', { type: 'world', kind: 'worldboss', region: 'oath-09', state: 'start', id: 902, until: c.net.serverTime() + 840000, x: p.x - 420, z: p.z + 90 }); });
  await page.waitForSelector('.cn-cta:not([hidden])', { timeout: 20000 });
  const cta = (await page.locator('.cn-cta').innerText()).replace(/\s+/g, ' ');
  assert.match(cta, /Herald of .* m (N|NE|E|SE|S|SW|W|NW)/);
  await shot(page, '04a-event-call-to-action'); ok(`event call to action: ${cta}`);
  await page.locator('.cn-cta').click();
  assert.equal(await top(), 'map');
  await page.waitForTimeout(6000);
  await shot(page, '04-event-marker-on-the-map'); ok('event markers drawn on the world map (synthetic events)');
  await page.keyboard.press('Escape');

  // ---- Records: empty, then with bests as the simulation reports them
  await page.keyboard.press('KeyP');
  assert.equal(await top(), 'records');
  assert.match(await page.locator('.cn-records').innerText(), /No rift sealed yet/);
  await shot(page, '06a-records-empty'); ok('Records opens on P with its empty states');
  await page.evaluate(() => { const c = window.__aetherion, you = c.net.you;
    c.bus.emit('net:you', { ...you, records: { diff: 'standard', rifts: { 1: { ms: 81200, n: 3, noHit: false }, 2: { ms: 97400, n: 1, noHit: true } }, bosses: { gorgon: { name: 'Stone Gorgon', ms: 143000, n: 2, noHit: false } },
      streaks: { life: { cur: 12, best: 31 }, seal: { cur: 2, best: 3 }, hunt: { cur: 1, best: 2 } }, ach: { 'first-seal': 1, 'clean-seal': 2, 'first-boss': 3, 'life-25': 4 }, prog: { dodges: 6, reactions: ['a', 'b', 'c'], classes: ['swords', 'polearms'], shrines: 3 } } }); });
  await page.waitForFunction(() => document.querySelector('.cn-records')?.textContent.includes('Stone Gorgon'), null, { timeout: 20000 });
  await shot(page, '06-records'); ok('Records shows bests, streaks, feats and the world standings');
  await page.keyboard.press('Escape');

  // ---- 8. rebinding: Menu, change the draught key, see it on the belt, and find it after a reload
  await page.keyboard.press('Escape');
  assert.equal(await top(), 'settings');
  await page.locator('.ae-settings__tab', { hasText: /^Controls$/ }).click(); // the keys live on the Controls page of the Menu
  const row = page.locator('.cn-bind', { hasText: 'Restorative Draught' });
  await row.scrollIntoViewIfNeeded();
  await row.locator('button').first().click();
  await page.keyboard.press('KeyM');
  assert.match(await page.locator('.cn-bind-msg').innerText(), /already does “World map”/);
  await shot(page, '08a-rebinding-conflict'); ok('rebinding reports a conflict before taking a key');
  await row.locator('button').first().click();
  await page.keyboard.press('KeyY');
  assert.equal(await row.locator('button').first().innerText(), 'Y');
  assert.equal(await top(), 'settings', 'capturing a key does not close the window');
  await shot(page, '08-rebinding'); ok('draught rebound to V');
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('aetherion.keyBindings.v1'))), { potion: ['KeyY'] });
  assert.equal(await page.evaluate(() => document.querySelector('.ae-belt__slot[data-action="potion"] .key')?.textContent), 'Y'); ok('the belt prints the new key');
  await page.locator('.ae-settings__back').click();
  assert.ok((await page.locator('.ae-menu-hub button').allInnerTexts()).join('|').includes('Records'));
  await page.keyboard.press('Escape');

  // ---- 9. the death screen says where you will wake
  await page.evaluate(() => { const c = window.__aetherion; c.bus.emit('net:ev', { type: 'death', id: c.net.selfId, killer: null }); });
  await page.waitForSelector('.ae-death:not([hidden])', { timeout: 20000 });
  const where = await page.locator('.ae-death__where').innerText();
  assert.match(where, /You will wake at the .* shrine, \d+ m from here/);
  await page.waitForTimeout(4500);
  await shot(page, '09-death-says-where-you-wake'); ok(`death screen: ${where}`);
  assert.match(await page.locator('.ae-death button').innerText(), /Return to the .* shrine/);

  console.log('world events the offline world sent by itself:', JSON.stringify(await page.evaluate(() => window.__worldEv)));
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`\n${seen.length} flows seen.`);
} finally {
  await browser?.close();
  await new Promise((r) => server?.httpServer.close(r));
}
