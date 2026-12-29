// Review sheet of the district courts.  From game/:
//   CHROMIUM=/usr/bin/google-chrome OUT=/tmp/courts node qa/court-sheet.mjs [plates, or all] [state: none|keep|share]
// Staged on SwiftShader: shape, colour and state, not frame rate.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const plates = !process.argv[2] || process.argv[2] === 'all' ? Array.from({ length: 32 }, (_, i) => i + 1) : process.argv[2].split(',').map(Number);
const states = (process.argv[3] ?? 'none').split(','), out = process.env.OUT || '/tmp/courts'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 } }); await server.listen();
try {
  const p = await browser.newPage();
  p.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !/GPU stall|GL Driver|Automatic fallback/.test(m.text())) console.log('[page]', m.text().slice(0, 400)); });
  p.on('pageerror', (e) => { console.error('[pageerror]', e.message); process.exitCode = 1; });
  await p.route('**/court.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Court</title>' }));
  await p.goto(server.resolvedUrls.local[0] + 'court.html');
  await p.evaluate(async () => { window.stage = await import('/qa/court-stage.js'); });
  for (const n of plates) for (const state of states) {
    const visit = state === 'none' ? null : { seen: true, choice: state, returned: true };
    const { data, info } = await p.evaluate((o) => window.stage.court(o), { n, visit, ...JSON.parse(process.env.VIEW ?? '{}') });
    const file = `${out}/${String(n).padStart(2, '0')}${state === 'none' ? '' : '-' + state}.jpg`;
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64')); console.log(file, info.calls, info.triangles);
  }
} finally { await browser.close(); await server.close(); }
