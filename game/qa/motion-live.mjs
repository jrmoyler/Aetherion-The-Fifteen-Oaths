// The hero, the blur and the shafts in the real game, not a stage.  From game/:  node qa/motion-live.mjs OUTDIR [tier] [oath] [hour]
// Steps hero and camera sideways together by one frame of a run, once with the shutter shut and once open, and writes both
// pictures. Prints how much the hero and the ground changed: the hero must stay sharp. Development build, so shader errors show.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
const [out = '.', tier = 'high', oath = 'oath-07', hour = '10'] = process.argv.slice(2), problems = new Set(); mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, port: 0 }, cacheDir: process.env.VITE_CACHE_DIR, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: +(process.env.W || 800), height: +(process.env.H || 450) } }); page.setDefaultTimeout(400000);
  page.on('pageerror', (e) => problems.add(e.stack?.slice(0, 700)));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) problems.add(m.text().slice(0, 1500)); });
  await page.goto(`${server.resolvedUrls.local[0]}?offline=1&q=${tier}&oath=${oath}&cls=sorcerer&name=Reviewer&cinematic=0&nointro=1`);
  await page.waitForFunction(() => window.__aetherion?.dispose && window.__aetherion.actors.player?.bodyUrl);
  const result = await page.evaluate(async (hour) => {
    const c = window.__aetherion, p = c.postprocessing, hero = c.actors.player, cam = c.camera, canvas = c.renderer.domElement;
    await hero.body.surfaceReady; c.actors.orbit.intro = null;
    c.render.setTimeOfDay?.(hour); await new Promise((r) => setTimeout(r, 6000));
    const live = { frames: c.clock.frame, features: { ...p.features }, shafts: p.passes.shafts.enabled, bodies: Boolean(p.passes.blur.bodies), shutter: cam.userData.shutter };
    const read = () => { const s = document.createElement('canvas'); s.width = canvas.width; s.height = canvas.height; const g = s.getContext('2d'); g.drawImage(canvas, 0, 0); return { url: s.toDataURL('image/png'), px: g.getImageData(0, 0, s.width, s.height) }; };
    const side = hero.position.clone().set(1, 0, 0).transformDirection(cam.matrixWorld).setY(0).normalize().multiplyScalar(.11);
    const place = (k) => { hero.position.addScaledVector(side, k); if (hero.root.position !== hero.position) hero.root.position.addScaledVector(side, k); cam.position.addScaledVector(side, k); c.scene.updateMatrixWorld(true); };
    const shot = (shutter) => { cam.userData.shutter = shutter; p.render(1 / 60); place(1); p.render(1 / 60); const r = read(); place(-1); p.render(1 / 60); return { ...r, on: p.passes.blur.enabled }; };
    const shut = shot(0), open = shot(1), { width, height } = shut.px;
    const chest = hero.position.clone(); chest.y += (hero.body.height ?? 1.8) * .6; chest.project(cam);
    const hx = (chest.x * .5 + .5) * width, hy = (.5 - chest.y * .5) * height;
    const change = (x0, y0, w, h) => { let sum = 0, n = 0; for (let y = Math.max(0, y0 | 0); y < Math.min(height, y0 + h); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(width, x0 + w); x++) { const i = (y * width + x) * 4; sum += Math.abs(shut.px.data[i] - open.px.data[i]) + Math.abs(shut.px.data[i + 1] - open.px.data[i + 1]); n += 2; } return +(sum / n).toFixed(2); };
    return { live, hero: change(hx - width * .02, hy - height * .05, width * .04, height * .1), ground: change(width * .05, height * .8, width * .9, height * .19), opened: open.on, shut: shut.url, open: open.url };
  }, +hour);
  for (const k of ['shut', 'open']) { writeFileSync(`${out}/${tier}-${k}.png`, Buffer.from(result[k].split(',')[1], 'base64')); delete result[k]; }
  console.log(tier, JSON.stringify(result));
} catch (e) { console.log(tier, 'FAILED', e.message.slice(0, 900)); process.exitCode = 1; }
await browser.close(); await server.close(); for (const p of problems) console.log('  !', p);
