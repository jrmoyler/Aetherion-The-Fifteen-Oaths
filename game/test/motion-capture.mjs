// Stills of the glider and the mount from the built game, in headless Chromium (software GL, about
// one frame a second: these show that it renders and where the body is, not how it feels).
// Usage: node test/motion-capture.mjs <out dir>   (run `npm run build` first)
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';

const out = process.argv[2] ?? '.';
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/';
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const log = (...a) => console.log(...a);
async function open(spawn) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => log('pageerror', e.message));
  await page.goto(`${base}?offline=1&oath=oath-06&cls=ninja&name=Wren&q=low&cinematic=0${spawn ? `&spawn=${spawn}` : ''}`);
  await page.waitForFunction(() => window.__aetherion?.actors?.player?.controller && window.__aetherion.ui?.state?.inGame !== false, null, { timeout: 240000 });
  await page.waitForTimeout(6000);
  return page;
}
const shot = async (page, name) => { await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 72 }); log('shot', name, JSON.stringify(await page.evaluate(() => { const c = window.__aetherion.actors.player.controller, p = c.actor.root.position; return { x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), clearance: +c.clearance.toFixed(1), gliding: c.gliding, mounted: c.mounted, loft: Math.round(c.loft), speed: +c.groundSpeed.toFixed(1), grounded: c.grounded }; }))); };

// 1. find a real drop near the spawn: a place to walk off
let page;
if (process.argv[3] !== 'mount') {
page = await open();
const cliff = await page.evaluate(() => {
  const ctx = window.__aetherion, p = ctx.actors.player.position, H = (x, z) => ctx.world.heightAt(x, z);
  let best = null;
  for (let r = 30; r <= 700; r += 10) for (let a = 0; a < Math.PI * 2; a += 0.06) {
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, h = H(x, z);
    if (ctx.world.isWater?.(x, z) || Math.abs(H(x - 3, z) - h) > 1.2 || Math.abs(H(x, z - 3) - h) > 1.2) continue;
    for (let d = 0; d < Math.PI * 2; d += Math.PI / 6) {
      const drop = h - Math.max(H(x + Math.sin(d) * 14, z + Math.cos(d) * 14), H(x + Math.sin(d) * 30, z + Math.cos(d) * 30));
      if (drop > 10 && (!best || drop > best.drop)) best = { x: +x.toFixed(1), z: +z.toFixed(1), d, drop: +drop.toFixed(1) };
    }
  }
  return best;
});
log('cliff', JSON.stringify(cliff));
await page.close();
if (cliff) {
  page = await open(`${cliff.x},${cliff.z}`);
  await page.evaluate((d) => { const ctx = window.__aetherion, c = ctx.actors.player.controller; ctx.actors.orbit.yaw = d; c.getCameraYaw = () => d; ctx.actors.orbit.pitch = 0.22; }, cliff.d);
  await shot(page, '01-cliff-edge');
  // run at the edge, jump, and press jump again once there is air under the feet
  await page.evaluate(() => new Promise((done) => {
    const ctx = window.__aetherion, c = ctx.actors.player.controller;
    ctx.input.setVirtualMove(0, 1); let jumped = false; const t0 = performance.now();
    const tick = () => {
      if (!jumped && c.groundSpeed > 4) { ctx.input.press('jump'); jumped = true; }
      if (jumped && !c.grounded && c.clearance > 2.2 && !c.gliding) ctx.input.press('jump');
      if (c.gliding || performance.now() - t0 > 90000) { ctx.input.setVirtualMove(0, 0); return done(); }
      requestAnimationFrame(tick);
    }; tick();
  }));
  await page.waitForTimeout(2500); await shot(page, '02-wing-open');
  await page.evaluate(() => window.__aetherion.input.setVirtualMove(0.9, 0.5)); await page.waitForTimeout(5000); await shot(page, '03-bank-and-dive');
  await page.evaluate(() => window.__aetherion.input.setVirtualMove(0, 0));
  await page.waitForTimeout(20000); await shot(page, '04-gliding-on');
}
await page.close();
}
// 2. the mount. A new offline hero is still in the opening chapter, where the sim refuses a mount
// (tested in server/test/motion.test.js), so the still sets the controller's flag directly.
page = await open();
await page.evaluate(() => { window.__aetherion.actors.player.controller.setMounted(true); });
await page.waitForTimeout(12000); await shot(page, '05-mounted');
await page.evaluate(() => { const ctx = window.__aetherion; ctx.input.setVirtualMove(0, 1); });
await page.waitForTimeout(5000);
await page.evaluate(() => { const ctx = window.__aetherion; ctx.input.setVirtualMove(0, 0); ctx.actors.orbit.yaw += 1.35; ctx.actors.orbit.pitch = 0.16; });
await page.waitForTimeout(8000); await shot(page, '06-riding');
await browser.close(); await server.httpServer.close(); process.exit(0);
