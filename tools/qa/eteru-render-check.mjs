// matrix-sync: the game's own check of Eteru casts, on the review stage (game/review.html?audit=1), through the
// same adapter the game uses (vfx.castEffect -> source-abilities -> source-packs/eteru.js).
// Headless Chromium + SwiftShader: proves a cast constructs, draws, stays in frame and above ground. It does NOT
// prove real-GPU frame rate or how the cast reads on a phone.
//
//   node tools/qa/eteru-render-check.mjs --url http://127.0.0.1:5391 --ids 1-200 --out <dir> [--sheet 0|1] [--part a]
// Writes <out>/result-<part>.json ({passed:[ids], failed:{id:reason}, metrics}) and, with --sheet 1, contact sheets.
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const url = arg('url', 'http://127.0.0.1:5391'), out = path.resolve(arg('out', 'eteru-check')), part = arg('part', 'a');
const sheet = arg('sheet', '0') === '1';
const ids = [];
for (const piece of arg('ids', '1-4930').split(',')) { const [a, b = a] = piece.split('-').map(Number); for (let n = a; n <= b; n++) ids.push(n); }
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/google-chrome';
const [W, H] = [480, 300], THUMB = { w: 160, h: 100 }, COLS = 12;
export const LIMITS = { minChanged: 0.002, blownFrame: 0.2, maxSpan: 60, minY: -1.5, maxY: 60 };

await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.setDefaultTimeout(600000);
async function open() {
  await page.goto(`${url}/review.html?audit=1&still=1`);
  await page.waitForFunction(() => window.__review || window.__reviewReport?.errors?.length, null, { timeout: 600000 });
  if (!await page.evaluate(() => !!window.__review)) throw new Error('Review stage failed: ' + JSON.stringify(await page.evaluate(() => window.__reviewReport.errors)));
}
await open();

// Resume: a run that was cut short keeps what it had.
const file = path.join(out, `result-${part}.json`);
const result = await fs.readFile(file, 'utf8').then(JSON.parse, () => ({ limits: LIMITS, passed: [], failed: {}, metrics: {} }));
const done = new Set([...result.passed, ...Object.keys(result.failed).map(Number)]);
const thumbs = [];
const check = (n) => page.evaluate(async ({ n, LIMITS, THUMB, sheet }) => {
    const R = window.__review, T = R.THREE;
    R.reset();
    const base = R.rawPixels().slice();
    const cast = await Promise.race([R.cast('eteru/' + n), new Promise((res) => setTimeout(() => res({ errors: ['timed out preparing'] }), 60000))]);
    if (cast.errors.length || cast.sourceId !== 'eteru/' + n) return { fail: 'cast: ' + (cast.errors[0] ?? 'no source handle') };
    const inst = R.last?.instance;
    if (!inst?.fx) return { fail: 'fallback: the source effect did not load' };
    let best = null, bounds = null, err = null;
    const before = R.report.errors.length;
    // three moments across the cast's own lifetime
    const life = Math.max(0.6, Math.min(inst?.duration ?? 2, 6));
    let prev = 0;
    for (const f of [0.3, 0.6, 0.9]) {
      const t = life * f; R.step(t - prev, 1 / 30, 1e9); prev = t;
      const px = R.rawPixels();
      let changed = 0, blown = 0;
      for (let i = 0; i < px.length; i += 16) {
        const d = Math.max(Math.abs(px[i] - base[i]), Math.abs(px[i + 1] - base[i + 1]), Math.abs(px[i + 2] - base[i + 2]));
        if (d > 24) changed++;
        if (px[i] > 250 && px[i + 1] > 250 && px[i + 2] > 250) blown++;
      }
      const total = px.length / 16, m = { f, changed: +(changed / total).toFixed(4), blown: +(blown / total).toFixed(4) };
      if (!best || m.changed > best.changed) {
        best = m;
        const g = R.last?.instance?.group;
        if (g?.parent) { const b = new T.Box3().setFromObject(g); if (!b.isEmpty()) bounds = { minY: +b.min.y.toFixed(2), maxY: +b.max.y.toFixed(2), span: +Math.max(b.max.x - b.min.x, b.max.z - b.min.z).toFixed(2) }; }
        if (sheet) { const c = document.createElement('canvas'); c.width = THUMB.w; c.height = THUMB.h; const src = document.createElement('canvas'); src.width = R.renderer.domElement.width; src.height = R.renderer.domElement.height; src.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), src.width, src.height), 0, 0); c.getContext('2d').drawImage(src, 0, 0, THUMB.w, THUMB.h); best.thumb = c.toDataURL('image/jpeg', 0.8); }
      }
    }
    if (R.report.errors.length > before) err = R.report.errors[R.report.errors.length - 1].message;
    R.reset();
    let fail = null;
    if (err) fail = 'error: ' + err;
    else if (best.changed < LIMITS.minChanged) fail = 'blank: nothing drawn';
    else if (best.blown > LIMITS.blownFrame) fail = 'white-out';
    else if (bounds && bounds.span > LIMITS.maxSpan) fail = 'wrong scale: ' + bounds.span + ' m across';
    else if (bounds && bounds.maxY < 0.02) fail = 'under ground';
    return { fail, best, bounds };
  }, { n, LIMITS, THUMB, sheet });
for (const n of ids) {
  if (done.has(n)) continue;
  // A page that crashed or reloaded is opened again once; a second failure is the cast's own.
  const r = await check(n).catch(async () => { await open(); return check(n).catch((e) => ({ fail: 'page: ' + String(e.message).slice(0, 80) })); });
  if (r.fail) result.failed[n] = r.fail; else result.passed.push(n);
  if (r.best) { const { thumb, ...m } = r.best; result.metrics[n] = { ...m, ...r.bounds }; if (thumb) thumbs.push({ n, thumb, fail: r.fail }); }
  if (result.passed.length + Object.keys(result.failed).length === 1 || n % 50 === 0) console.log(part, n, r.fail ?? 'ok', JSON.stringify(r.best ? { c: r.best.changed, b: r.best.blown } : {}));
  if (n % 100 === 0) await fs.writeFile(path.join(out, `result-${part}.json`), JSON.stringify(result));
}
await fs.writeFile(path.join(out, `result-${part}.json`), JSON.stringify(result));
if (sheet && thumbs.length) {
  const data = await page.evaluate(async ({ thumbs, THUMB, COLS }) => {
    const rows = Math.ceil(thumbs.length / COLS), c = document.createElement('canvas'); c.width = COLS * THUMB.w; c.height = rows * (THUMB.h + 14);
    const g = c.getContext('2d'); g.fillStyle = '#0d1116'; g.fillRect(0, 0, c.width, c.height); g.font = '11px sans-serif';
    for (let i = 0; i < thumbs.length; i++) {
      const img = new Image(); await new Promise((res) => { img.onload = res; img.src = thumbs[i].thumb; });
      const x = (i % COLS) * THUMB.w, y = Math.floor(i / COLS) * (THUMB.h + 14);
      g.drawImage(img, x, y); g.fillStyle = thumbs[i].fail ? '#ff6b6b' : '#cfd8e3'; g.fillText('#' + thumbs[i].n + (thumbs[i].fail ? ' ' + thumbs[i].fail.slice(0, 18) : ''), x + 3, y + THUMB.h + 11);
    }
    return c.toDataURL('image/jpeg', 0.72);
  }, { thumbs, THUMB, COLS });
  await fs.writeFile(path.join(out, `sheet-${part}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
console.log(part, 'done', result.passed.length, 'passed', Object.keys(result.failed).length, 'failed');
