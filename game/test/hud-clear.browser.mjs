// Nothing on the playing screen may cover a control or stand on other text: the real interface (qa/ui-stage.html), with
// everything that can be up at the same time shown at once, at five sizes. AETHERION_CAPTURES=DIR keeps a picture of each.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const SIZES = [[1280, 720], [1920, 1080], [844, 390, true], [390, 844, true], [360, 640, true]];
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser; const wrong = [];
try {
  await server.listen(); const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
  for (const [width, height, touch] of SIZES) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: !!touch, hasTouch: !!touch }), page = await context.newPage(); page.setDefaultTimeout(120000);
    page.on('pageerror', (e) => wrong.push(`${width}x${height}: ${e.message}`));
    await page.goto(`${base}qa/ui-stage.html?oath=oath-09&cls=ninja&name=Kestrel&offline=1`);
    await page.waitForFunction(() => window.stage); await Promise.resolve(page.evaluate(() => Promise.all([stage.ui.connect, stage.ui.ultimate, stage.ui.prowess, stage.ui.bossbar])));
    await page.waitForSelector('.cn-device:not([hidden])'); await page.waitForSelector('.ae-loading', { state: 'hidden' });
    for (const note of ['.cn-device', '.cn-coach', '.ae-ow-hint']) {
      const bad = await page.evaluate((note) => {
        const $ = (s) => document.querySelector(s), show = (s, text) => { const el = $(s); if (!el) return; el.hidden = false; if (text) el.querySelector(text[0]).textContent = text[1]; };
        for (const n of ['.cn-device', '.cn-coach', '.ae-ow-hint']) if ($(n)) $(n).hidden = n !== note;
        if (note === '.cn-coach') show(note, ['span', 'Techniques spend mana and wait on a cooldown. Try 2, 3, 4, 5 — 0 of 4 learned.']);
        if (note === '.ae-ow-hint') { show(note, ['strong', 'Your first camp']); show(note, ['p', 'Camp pieces are built with what you gather. Stand somewhere level and open Camp.']); }
        show('.rf-mastery-btn'); const ult = $('.ae-ult'); if (ult) ult.hidden = false;
        const box = (el) => { const r = el?.getBoundingClientRect(); return r && r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]') ? r : null; };
        const out = [], shut = (a, b) => a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1;
        for (const b of document.querySelectorAll('#ui button')) {
          const r = box(b); if (!r || b.closest('.ae-window, .ae-title, .ae-cc, .ae-loading')) continue;
          const name = b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.x < -1 || r.y < -1) out.push(`${name} leaves the screen`);
          else if (!b.contains(top)) out.push(`${name} is under ${top?.className || top?.tagName}`);
        }
        const names = ['.ae-notes', '.ae-actionbar', '.ae-command-dock', '.ae-story-objective', '.ae-unit--player', '.ae-minimap', '.ae-touch__top', '.rf-mastery-btn', '.ae-ult', '.ae-compass', '.rf-tracker', '.ae-chat__open'], seen = names.map((s) => [s, box($(s))]).filter(([, r]) => r);
        for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) if (shut(seen[i][1], seen[j][1])) out.push(`${seen[i][0]} on ${seen[j][0]}`);
        const notes = box($('.ae-notes')); if (notes) for (const b of document.querySelectorAll('.ae-touch-ui button')) { const r = box(b); if (r && shut(notes, r)) out.push(`the note on ${b.getAttribute('aria-label')}`); }
        return out;
      }, note);
      wrong.push(...bad.map((b) => `${width}x${height} ${note}: ${b}`));
      if (process.env.AETHERION_CAPTURES) await page.screenshot({ path: `${process.env.AETHERION_CAPTURES}/clear-${width}x${height}${note.slice(1)}.jpg`, type: 'jpeg', quality: 80 });
    }
    await context.close();
  }
  assert.deepEqual([...new Set(wrong)], []); console.log('PASS nothing covers a control at five sizes');
} finally { await browser?.close(); await server.close(); }
