// node qa/showcase-plates.mjs [--only 01,09] [--hour 16] [--size 1280] [--force]   (from game/)
// Shoots the realm plates the showcase stands its heroes in (see showcase-plates.js) into OUT/plates.
// Resumable: finished plates are kept. The realms do not change with the characters, so once is enough.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { args, launch, OUT, serve, save } from './showcase-lib.mjs';
import { PLATES } from './showcase-shots.js';
const opt = args(), size = +(opt.size ?? 1280), only = opt.only?.split(','), dir = `${OUT}/plates`; mkdirSync(dir, { recursive: true });
const { base, close } = await serve();
for (const [name, plate] of Object.entries(PLATES).sort(([a], [b]) => a.length - b.length || a.localeCompare(b))) {
  if (only && !only.some((o) => name.startsWith(o)) || !opt.force && existsSync(`${dir}/${name}.json`)) continue;
  const started = Date.now(), browser = await launch();
  try {
    let at = Date.now(); const lap = () => { const s = ((Date.now() - at) / 1000).toFixed(0); at = Date.now(); return s; }, laps = [], page = await browser.newPage(); page.setDefaultTimeout(900000); page.on('pageerror', (e) => console.log(name, 'page:', e.message.slice(0, 300)));
    await page.route('**/plate.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Plate</title><body></body>' }));
    await page.goto(`${base}plate.html`);
    const meta = await page.evaluate(async (o) => { window.plates = await import('/qa/showcase-plates.js'); return window.plates.open(o); }, { oath: `oath-${name.slice(0, 2)}`, tier: opt.tier, ...plate });
    laps.push(lap());
    for (const face of [0, 1, 2, 3, 4, 5, 'plan']) save(`${dir}/${name}-${face}.webp`, await page.evaluate(([f, s]) => window.plates.shoot(f, s), [face, face === 'plan' ? 2048 : face === 2 || face === 3 ? size / 2 : size])), laps.push(lap());
    writeFileSync(`${dir}/${name}.json`, JSON.stringify(meta, null, 1)); console.log(name, Math.round((Date.now() - started) / 1000) + 's', laps.join(' '));
  } catch (error) { console.log(name, 'FAILED', error.message.slice(0, 500)); process.exitCode = 1; }
  await browser.close();
}
await close();
