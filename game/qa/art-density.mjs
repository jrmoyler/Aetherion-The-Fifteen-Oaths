// Source pixels against device pixels for every raster picture and 2D canvas the interface draws.
//   node qa/art-density.mjs http://localhost:5210 [outdir] [desktop,phone,...]
// A picture passes when its source holds at least one pixel per device pixel at DPR 2 and is not stretched. DPR 1 and 3
// are reported beside it. Exit code 1 when anything fails.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const [base = 'http://localhost:5173', out = 'qa-out', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SIZES = { desktop: [1440, 810, 2, false], wide: [1920, 1080, 2, false], phone: [390, 844, 3, true], landscape: [844, 390, 3, true] };
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** Runs in the page: every visible picture with the CSS pixels one source pixel covers on each axis. */
async function survey(limit) {
  const sizes = window.__artSizes ??= new Map(), rows = [];
  const natural = (url) => { if (!sizes.has(url)) sizes.set(url, new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = url; })); return sizes.get(url); };
  const name = (el) => { const c = (e) => e && (e.id ? `#${e.id}` : `.${String(e.className?.baseVal ?? e.className).trim().split(/\s+/).slice(0, 2).join('.')}`); return `${c(el.parentElement)} > ${c(el)}`; };
  for (const el of document.querySelectorAll('#ui *, .ae-create *, .ae-title, dialog *, body > *')) {
    const box = el.getBoundingClientRect(); if (box.width < 2 || box.height < 2 || !el.checkVisibility?.({ opacityProperty: false, visibilityProperty: true })) continue;
    if (el.tagName === 'CANVAS' && el.id !== 'game') rows.push({ el: name(el), src: 'canvas', css: [el.clientWidth, el.clientHeight], sx: el.clientWidth / el.width, sy: el.clientHeight / el.height, canvas: true, webgl: !el.getContext('2d') });
    if (el.tagName === 'IMG' && el.currentSrc) { const n = await natural(el.currentSrc); if (n) rows.push({ el: name(el), src: el.currentSrc, css: [box.width, box.height], sx: box.width / n[0], sy: box.height / n[1] }); }
    for (const pseudo of [null, '::before', '::after']) {
      const s = getComputedStyle(el, pseudo); if (!s.backgroundImage.includes('url(') || (pseudo && s.content === 'none')) continue;
      const layers = s.backgroundImage.split(/,(?![^(]*\))/), k = layers.findIndex((l) => l.includes('url(')), url = /url\("?([^")]+)"?\)/.exec(layers[k])[1]; if (url.startsWith('data:')) continue;
      const n = await natural(url); if (!n) { rows.push({ el: name(el), src: url, missing: true }); continue; }
      const w = pseudo ? parseFloat(s.width) || el.clientWidth : el.clientWidth || box.width, h = pseudo ? parseFloat(s.height) || el.clientHeight : el.clientHeight || box.height, all = s.backgroundSize.split(','), size = all[k % all.length].trim();
      let bw, bh; if (size === 'cover' || size === 'contain') { const f = Math[size === 'cover' ? 'max' : 'min'](w / n[0], h / n[1]); bw = n[0] * f; bh = n[1] * f; }
      else { const [a, b = 'auto'] = size.split(' '), px = (v, full) => v === 'auto' ? null : v.endsWith('%') ? parseFloat(v) / 100 * full : parseFloat(v); bw = px(a, w); bh = px(b, h); if (bw == null && bh == null) [bw, bh] = n; else if (bw == null) bw = n[0] * bh / n[1]; else if (bh == null) bh = n[1] * bw / n[0]; }
      rows.push({ el: name(el) + (pseudo ?? ''), src: url, css: [w, h], sx: bw / n[0], sy: bh / n[1] });
    }
  }
  return rows.slice(0, limit);
}
const found = new Map(), errors = [];
async function take(page, view, screen) {
  await page.waitForTimeout(700);
  const rows = await page.evaluate(survey, 4000);
  for (const r of rows) {
    const key = [r.src.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*/, ''), r.el, view].join('|'), old = found.get(key), scale = Math.max(r.sx, r.sy);
    if (!old || scale > old.scale) found.set(key, { ...r, src: key.split('|')[0], view, screen, scale, dpr: SIZES[view][2] });
  }
  await page.screenshot({ path: `${out}/${view}-${screen}.png`, timeout: 200000 });
}
for (const [view, [width, height, dpr, touch]] of Object.entries(SIZES)) {
  if (only && !only.split(',').includes(view)) continue;
  const options = { viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }, watch = (p) => p.on('pageerror', (e) => errors.push(`${view}: ${e.message}`));
  if (!process.env.GAME_ONLY) {
    const page = await browser.newPage(options); watch(page);
    await page.goto(`${base}/?q=low&offline=1`); await page.waitForSelector('.ae-title', { timeout: 200000 }); await page.waitForTimeout(2500); await take(page, view, 'title');
    await page.evaluate(() => { const b = [...document.querySelectorAll('.ae-title button')].find((x) => /begin|new|enter|play|start|story/i.test(x.textContent)); b?.click(); });
    await page.waitForTimeout(5000); await take(page, view, 'create');
    await page.evaluate(() => { for (const b of document.querySelectorAll('.ae-create button, [role=tab]')) if (/lore|covenant|codex/i.test(b.textContent)) { b.click(); break; } }); await take(page, view, 'create-lore');
    await page.close();
  }
  const page = await browser.newPage(options); watch(page);
  await page.goto(`${base}/?offline=1&q=low&oath=${process.env.OATH || 'oath-07'}&cls=${process.env.CLS || 'ninja'}&name=Rowan&cinematic=0&nointro=1`);
  await page.waitForFunction(() => !!window.__aetherion?.dispose, null, { timeout: 300000 }); await page.waitForTimeout(6000); await take(page, view, 'hud');
  for (const id of ['character', 'journal', 'map', 'settings']) {
    await page.evaluate((w) => window.__aetherion.ui.openWindow(w), id); await page.waitForTimeout(1500); await take(page, view, id);
    if (id === 'character') { for (const label of ['Grimoire', 'Techniques', 'Loadout', 'Abilities']) if (await page.evaluate((t) => { const b = [...document.querySelectorAll('.ae-window button')].find((x) => x.textContent.trim().startsWith(t)); b?.click(); return !!b; }, label)) await take(page, view, `character-${label.toLowerCase()}`); }
    await page.evaluate((w) => window.__aetherion.ui.closeWindow(w), id); await page.waitForTimeout(300);
  }
  await page.close();
}
await browser.close();
let bad = 0; const lines = [];
for (const r of [...found.values()].sort((a, b) => b.scale - a.scale)) {
  if (r.missing) { bad++; lines.push(`MISSING ${r.src} ${r.el}`); continue; }
  const at = (d) => (r.canvas ? 1 / (r.scale * r.dpr) : 1 / (r.scale * d)).toFixed(2), stretch = Math.max(r.sx, r.sy) / Math.min(r.sx, r.sy);
  const fail = (r.canvas ? 1 / (r.scale * Math.min(2, r.dpr)) : 1 / (r.scale * 2)) < .985 || stretch > 1.02; if (fail) bad++;
  lines.push(`${fail ? 'FAIL' : 'ok  '} @1 ${at(1)} @2 ${at(2)} @3 ${at(3)} stretch ${stretch.toFixed(3)} css ${r.css.map(Math.round).join('x')} ${r.view}/${r.screen} ${r.src} ${r.el}`);
}
writeFileSync(`${out}/density.txt`, lines.join('\n') + '\n'); console.log(lines.join('\n')); console.log(`${found.size} pictures, ${bad} below the bar`, errors.length ? errors : '');
process.exitCode = bad ? 1 : 0;
