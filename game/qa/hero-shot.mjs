// node hero.mjs out.png id view1[,clip:frames] ...  (run from game/)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [out, id, ...views] = process.argv.slice(2);
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, cacheDir: process.env.VITE_CACHE_DIR, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader', '--no-sandbox', '--use-angle=swiftshader'] });
const shots = [];
try {
  for (const v of views) {
    const [view, clip, frames] = v.split(':');
    const p = await browser.newPage({ viewport: { width: 420, height: 640 } });
    p.on('pageerror', e => console.error('PAGEERR', e.message));
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300)); });
    const url = `${server.resolvedUrls.local[0]}inspect.html?id=${id}&view=${view}${clip ? `&clip=${clip}&frames=${frames ?? 12}` : ''}`;
    await p.goto(url); await p.waitForFunction(() => window.__done, null, { timeout: 120000 });
    shots.push(await p.locator('canvas').screenshot());
    if (v === views[0]) console.log(JSON.stringify(await p.evaluate(() => window.__info)));
    await p.close();
  }
} finally { await browser.close(); await server.close(); }
shots.forEach((b, i) => writeFileSync(out.replace('.png', `-${i}.png`), b));
