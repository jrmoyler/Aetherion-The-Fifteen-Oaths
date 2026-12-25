// Cuts world-motifs.mjs into one mask per layer.   node tools/art/world-layers.mjs WORKDIR
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { WORLD_TILES, CONTROLS } from './world-motifs.mjs';
const out = process.argv[2]; mkdirSync(`${out}/world`, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }), page = await browser.newPage(), list = [];
await page.setContent('<canvas width="512" height="512"></canvas>');
for (const [kind, tiles] of Object.entries({ ...WORLD_TILES, control: CONTROLS })) for (const [id, layers] of Object.entries(tiles)) {
  const cut = []; for (const [n, [matter, svg]] of layers.entries()) {
    const png = await page.evaluate(async (art) => { const c = document.querySelector('canvas'), g = c.getContext('2d'), i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-6 -6 112 112">${art}</svg>`); await i.decode(); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.drawImage(i, 0, 0); return c.toDataURL('image/png').split(',')[1]; }, svg);
    const mask = `world/${kind}-${id}-${n}.png`; writeFileSync(`${out}/${mask}`, Buffer.from(png, 'base64')); cut.push([matter, mask]);
  } list.push({ kind, id, layers: cut });
}
await browser.close(); writeFileSync(`${out}/world.json`, JSON.stringify(list)); console.log(list.length, 'tiles');
