// One still (and optional page expression) from the inspector: node qa/arsenal-probe.mjs OUT.jpg "id=oath-04-ninja&arsenal=swords/saber" ["js expression"]
// Needs the dev server (PORT, default 5391) and a Chromium (CHROMIUM, default google-chrome) on SwiftShader. PAGE picks another page (qa/arsenal-ui.html).
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [out, query = '', expr = ''] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: +(process.env.W ?? 720), height: +(process.env.H ?? 720) } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /THREE|shader|arsenal|forge/i.test(m.text()))) errors.push(m.text().slice(0, 600)); });
  await page.goto(`http://localhost:${process.env.PORT ?? 5391}/${process.env.PAGE ?? "inspect.html"}?${query}`);
  await page.waitForFunction('window.__done === true', null, { timeout: 180000 });
  if (expr) console.log(JSON.stringify(await page.evaluate(expr)));
  if (out && out !== '-') writeFileSync(out, await page.screenshot({ type: 'jpeg', quality: 88 }));
  if (errors.length) console.log('ERRORS', errors.slice(0, 6).join('\n'));
} finally { await browser.close(); }
