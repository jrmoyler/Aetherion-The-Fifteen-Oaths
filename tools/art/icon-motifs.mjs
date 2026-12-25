// Step 1 of the painted ability icons: cut every technique's own mark (its source glyph, or its Matrix family) into a
// 512 px mask pair. paint_icons.py gives each mask a body in the material of its school.
//   node tools/art/icon-motifs.mjs WORKDIR
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ABILITIES_BY_OATH } from '../../shared/abilities.js';
import { SEALS } from './seal-marks.mjs';
const out = process.argv[2]; mkdirSync(`${out}/motifs`, { recursive: true });
// Nine casts shipped with bitmap glyphs only; their marks are redrawn here from those bitmaps.
const DRAWN = {
  'daybreak-exposure': '<circle cx="50" cy="50" r="17"/><path d="M50 33L64 41M64.7 58.500L50 67M35.300 58.500V41M58 65L64.700 58.500M50 33L38 38M64.700 41V56"/><path d="M50 12V22M50 78V88M12 50H22M78 50H88M23 23L30 30M70 70L77 77M77 23L70 30M30 70L23 77"/>',
  absolution: '<path d="M26 40H74C74 60 64 66 56 68V78H66V86H34V78H44V68C36 66 26 60 26 40Z"/><path d="M26 45H15C15 57 22 60 30 60M74 45H85C85 57 78 60 70 60"/><path d="M50 34C42 28 48 20 50 11C56 20 59 28 50 34Z"/>',
  'lithic-momentum': '<circle cx="50" cy="50" r="14"/><path d="M50 14L62 17L60 29L46 28L42 17ZM71 22L82 32L75 42L64 34ZM84 45L85 59L73 60L71 48ZM79 68L69 79L61 70L69 62ZM56 84L42 84L43 72L55 72ZM31 80L20 70L28 62L38 70ZM15 58L16 44L27 46L28 57ZM20 32L31 21L38 31L29 40Z"/>',
  'diamond-remembrance': '<path d="M30 24H70L86 44L50 84L14 44Z"/><path d="M14 44H86M30 24L38 44L50 84L62 44L70 24M38 44L50 24L62 44"/>',
  'paradox-audience': '<path d="M32 34L42 39H58L68 34C70 60 62 76 50 86C38 76 30 60 32 34Z"/><path d="M39 52L47 56M61 52L53 56M45 71H55"/><path d="M30 60C16 52 12 36 14 18L24 24L36 20M70 60C84 52 88 36 86 18L76 24L64 20"/>',
  'inertia-verdict': '<path d="M18 16V84M82 16V84M18 24H30M18 38H30M70 24H82M70 38H82"/><path d="M30 34L50 48L70 34M30 52L50 66L70 52M30 70L50 84L70 70"/>',
  'lagrange-trap': '<ellipse cx="50" cy="50" rx="17" ry="38" transform="rotate(-24 50 50)"/><ellipse cx="50" cy="50" rx="38" ry="17" transform="rotate(-24 50 50)"/><circle cx="50" cy="50" r="7"/><circle cx="84" cy="33" r="5"/><circle cx="16" cy="66" r="5"/><circle cx="64" cy="86" r="5"/>',
  'spatial-excision': '<path d="M14 18H44L36 34L48 46L36 60L46 72L38 84H14Z"/><path d="M58 14L84 22V82H54L62 68L52 56L64 42L54 30Z"/>',
  antiphase: '<path d="M20 14V38C20 50 38 50 38 38V14M29 47V86M62 14V38C62 50 80 50 80 38V14M71 47V86"/><path d="M34 66C38 54 43 54 47 66S56 78 60 66"/>',
};
// One silhouette per Matrix family; the school supplies the substance, so all 184 differ in form or in matter.
const FAMILY = {
  weave: '<path d="M50 12L84 74H16Z"/><path d="M50 40L68 70H32Z"/><circle cx="50" cy="12" r="6"/><circle cx="84" cy="74" r="6"/><circle cx="16" cy="74" r="6"/><path d="M50 18V40M78 71L68 70M22 71L32 70"/>',
  stance: '<path d="M18 74L12 30L32 48L50 16L68 48L88 30L82 74Z"/><path d="M20 86H80"/><circle cx="50" cy="58" r="6"/>',
  counter: '<path d="M50 10L82 22V48C82 68 68 82 50 90C32 82 18 68 18 48V22Z"/><path d="M64 40H40M50 28L38 40L50 52M40 40C40 40 66 40 66 60"/>',
  worldshape: '<path d="M14 84V52H30V34H42V14H58V34H70V52H86V84Z"/><path d="M42 84V62C42 52 58 52 58 62V84M30 52V84M70 52V84"/>',
  convergence: '<path d="M50 10L58 36L82 22L68 46L92 54L66 60L74 86L50 70L26 86L34 60L8 54L32 46L18 22L42 36Z"/><circle cx="50" cy="52" r="9"/>',
  tactical: '<path d="M16 84L58 42M12 66L36 42M34 88L58 64"/><path d="M88 12L78 52L64 38L48 22Z"/>',
  systemic: '<path d="M40 20H58L68 38L58 56H40L30 38Z"/><path d="M46 48H64L74 66L64 84H46L36 66Z"/>',
  signature: '<path d="M50 88C30 70 30 42 50 14C70 42 70 70 50 88Z"/><path d="M44 82C22 78 12 58 12 34C24 36 32 42 36 50M56 82C78 78 88 58 88 34C76 36 68 42 64 50"/><circle cx="50" cy="52" r="7"/>',
};
const list = [];
for (const [oath, abilities] of Object.entries(ABILITIES_BY_OATH)) for (const [cell, a] of abilities.entries()) {
  const atelier = a.id.startsWith('matrix-atelier/');
  const art = a.family ? FAMILY[a.family] : atelier ? null : a.glyph.startsWith('<img') ? DRAWN[a.id.split('/')[1]] : a.glyph.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  if (!atelier && !art) throw Error(`No mark for ${a.id}`);
  list.push({ id: a.id, oath, cell, school: a.school, shape: a.shape, accent: a.accent, family: a.family, atelier, art, name: a.name });
}
for (const [oath, art] of Object.entries(SEALS)) list.push({ id: `seal/${oath}`, oath, seal: true, art });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<canvas width="512" height="512"></canvas>');
for (const item of list) { if (!item.art) continue;
  const png = await page.evaluate(async ({ art, seal }) => {
    const c = document.querySelector('canvas'), g = c.getContext('2d', { willReadFrequently: true }), draw = async (extra) => {
      const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-2 -2 104 104" fill="none" stroke="#fff" stroke-width="${seal ? 6 : 5.4}" stroke-linecap="round" stroke-linejoin="round">${art.replaceAll('currentColor', '#fff')}</svg>`.replace(/stroke-width="(\d\.?\d*)"(?=[^>]*\/>)/g, (m, w) => `stroke-width="${Math.max(+w * 1.25, 3.4)}"`)); await img.decode();
      g.drawImage(img, 0, 0); };
    g.clearRect(0, 0, 512, 512); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); await draw(); return c.toDataURL('image/png').split(',')[1];
  }, item);
  item.mask = `motifs/${item.id.replaceAll('/', '__')}.png`; writeFileSync(`${out}/${item.mask}`, Buffer.from(png, 'base64')); delete item.art;
}
await browser.close();
writeFileSync(`${out}/icons.json`, JSON.stringify(list, null, 1)); console.log(list.length, 'marks');
