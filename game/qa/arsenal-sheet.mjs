// Contact sheets of weapons on a hero, drawn in the inspector with one page and one WebGL context.
//   node qa/arsenal-sheet.mjs OUTDIR forged            every forged GLB weapon in hand, 25 a sheet
//   node qa/arsenal-sheet.mjs OUTDIR forge [kind]      code-built weapons: one sheet a kind, fifteen elements
//   node qa/arsenal-sheet.mjs OUTDIR kinds             every code-built kind in three elements
//   node qa/arsenal-sheet.mjs OUTDIR rarity            five rarities of a few weapons, forged and code-built
//   node qa/arsenal-sheet.mjs OUTDIR stow              the same weapons slung on the back
//   node qa/arsenal-sheet.mjs OUTDIR list id[,id…]     any ids ('swords/saber', 'elemental/fire-blade'), option JSON as 4th argument
// Needs the dev server (PORT, default 5391) and a Chromium (CHROMIUM) on SwiftShader. Stills from a software
// rasteriser show placement and silhouette; they are not what a GPU shows for bloom, timing or colour.
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { allWeaponIds, weaponEntry, ELEMENTS, PROCEDURAL_KINDS } from '../src/three/forge/contract.js';

const [outDir = '.', mode = 'forged', arg = '', extra = ''] = process.argv.slice(2);
const HERO = process.env.HERO ?? 'oath-02-ninja', COLS = +(process.env.COLS ?? 5), TW = 240, TH = 300;
const FRONT = { cam: [-1.75, 1.3, 3.1], look: [-.12, .98, 0], fov: 27 }, BACK = { cam: [1.2, 1.4, -3.2], look: [0, 1.0, 0], fov: 27 };
const short = (id) => id.replace('arsenal:', '');
const forged = allWeaponIds().filter((id) => !weaponEntry(id)?.build);
const sheets = [];
if (mode === 'forged') for (let i = 0; i < forged.length; i += 25) sheets.push({ name: `hands-forged-${1 + i / 25}`, items: forged.slice(i, i + 25).map((id) => ({ id, label: short(id), o: { ...FRONT, rarity: 1 } })) });
else if (mode === 'forge') for (const kind of arg ? [arg] : Object.keys(PROCEDURAL_KINDS)) sheets.push({ name: `elemental-${kind}`, items: ELEMENTS.map((e) => ({ id: `arsenal:elemental/${e}-${kind}`, label: `${e} ${kind}`, o: { ...FRONT, rarity: 3 } })) });
else if (mode === 'kinds') sheets.push({ name: 'elemental-kinds', COLS: 6, items: Object.keys(PROCEDURAL_KINDS).flatMap((kind, i) => [0, 5, 10].map((k) => { const e = ELEMENTS[(i + k) % 15]; return { id: `arsenal:elemental/${e}-${kind}`, label: `${e} ${kind}`, o: { ...FRONT, rarity: 3 } }; })) });
else if (mode === 'rarity') sheets.push({ name: 'rarity-ladder', items: ['swords/saber', 'heavy_impact/warhammer', 'polearms/glaive', 'elemental/frost-blade', 'elemental/storm-spear', 'elemental/cosmic-staff'].flatMap((w) => [0, 1, 2, 3, 4].map((rarity) => ({ id: `arsenal:${w}`, label: `${w.split('/')[1]} · ${['common', 'uncommon', 'rare', 'epic', 'legendary'][rarity]}`, o: { ...FRONT, rarity, element: w.includes('hammer') ? 'fire' : w.includes('glaive') ? 'storm' : 'frost' } }))) });
else if (mode === 'stow') sheets.push({ name: 'stowed-on-back', items: ['swords/saber', 'swords/greatsword', 'polearms/glaive', 'archery/longbow', 'shields/kite-shield', 'heavy_impact/warhammer', 'casting_implements/staff', 'short_blades/twin-shortblade', 'firearms/rifle', 'elemental/fire-greatblade'].filter((w) => weaponEntry(`arsenal:${w}`)).map((w) => ({ id: `arsenal:${w}`, label: `${w} (stowed)`, o: { ...BACK, rarity: 2, stowed: true } })) });
else sheets.push({ name: process.env.NAME ?? 'list', items: arg.split(',').map((w) => ({ id: `arsenal:${w}`, label: w, o: { ...FRONT, ...(extra ? JSON.parse(extra) : {}) } })) });

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: TW * 2, height: TH * 2 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|arsenal|forge/i.test(m.text()))) errors.push(m.text().slice(0, 500)); });
  await page.goto(`http://localhost:${process.env.PORT ?? 5391}/inspect.html?id=${HERO}&view=full${process.env.Q ? `&q=${process.env.Q}` : ''}`);
  await page.waitForFunction('window.__done === true', null, { timeout: 180000 });
  for (const sheet of sheets) {
    const report = await page.evaluate(async ({ items, COLS, TW, TH }) => {
      const rows = Math.ceil(items.length / COLS), sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = COLS * TW; sheetCanvas.height = rows * TH;
      const g = sheetCanvas.getContext('2d'); g.fillStyle = '#20252b'; g.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);
      const source = document.querySelector('canvas'), out = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i], x = (i % COLS) * TW, y = Math.floor(i / COLS) * TH;
        let info = null; try { info = await window.__carry(it.id, it.o); } catch (error) { info = { error: String(error) }; }
        g.drawImage(source, 0, 0, source.width, source.height, x, y, TW, TH);
        g.fillStyle = 'rgba(12,14,18,.78)'; g.fillRect(x, y + TH - 34, TW, 34);
        g.fillStyle = info && !info.error ? '#e8edf2' : '#ff7a6b'; g.font = '12px system-ui, sans-serif'; g.fillText(it.label.slice(0, 36), x + 6, y + TH - 19);
        g.fillStyle = '#9fb0c0'; g.font = '11px system-ui, sans-serif'; g.fillText(info ? (info.error ? 'failed' : `${info.mode}${info.reach ? ` · edge ${info.reach.toFixed(2)} m` : ''}`) : 'not carried', x + 6, y + TH - 5);
        out.push({ id: it.id, ...(info ?? { mode: null }) });
      }
      return { url: sheetCanvas.toDataURL('image/jpeg', .8), out };
    }, { items: sheet.items, COLS, TW, TH });
    const bytes = Buffer.from(report.url.split(',')[1], 'base64');
    writeFileSync(`${outDir}/${sheet.name}.jpg`, bytes);
    console.log(sheet.name, `${(bytes.length / 1024).toFixed(0)} KB`, report.out.filter((r) => !r.mode).map((r) => r.id).join(' ') || 'all carried');
  }
  const seen = [...new Set(errors)].filter((e) => !/404|PCFSoftShadowMap/.test(e));
  if (seen.length) console.log('ERRORS', seen.slice(0, 8).join('\n'));
} finally { await browser.close(); }
