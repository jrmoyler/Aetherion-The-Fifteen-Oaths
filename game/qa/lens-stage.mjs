// The lens, looked at: one hero in a real realm through the game's own camera and post chain (fight-stage.js), the same moment
// drawn sharp and then with each thing the lens can do.   From game/:  node qa/lens-stage.mjs OUT [oath] [hour]
//   sharp, play, view, talk, blow   depth of field as lens.js sets it      sprint, gallop, dive, dash   motion at real speed
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { OATH_BY_ID } from '../../shared/oaths.js';
const [out = '.', oath = 'oath-09', hour = '16'] = process.argv.slice(2), env = process.env, [x0, z0] = OATH_BY_ID[oath].center; mkdirSync(out, { recursive: true });
const at = (env.AT ?? '0,-60').split(',').map(Number), only = (env.ONLY ?? '').split(',').filter(Boolean);
const server = await createServer({ server: { host: '127.0.0.1', hmr: false, watch: null, port: 0, fs: { strict: false } }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), problems = new Set();
try {
  const page = await browser.newPage(); page.setDefaultTimeout(900000);
  page.on('pageerror', (e) => problems.add(e.stack?.slice(0, 600))); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|Automatic fallback/.test(m.text())) problems.add(m.text().slice(0, 1500)); });
  await page.route('**/stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Lens</title><body></body>' })); await page.goto(server.resolvedUrls.local[0] + 'stage.html');
  await page.evaluate(async (o) => { window.stage = await import('/qa/fight-stage.js'); await window.stage.open(o); }, { tier: env.Q || 'high', oath, width: +(env.W || 960), height: +(env.H || 540) });
  const save = async (name, fn, arg) => { if (only.length && !only.includes(name)) return; const t = Date.now(), url = await page.evaluate(fn, arg); writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(name, Date.now() - t, 'ms'); };
  await page.evaluate(async (job) => { await window.stage.run(job);
    const { focusFor, cornerShade } = await import('/src/three/lens.js'), post = ctx.postprocessing, orbit = ctx.actors.orbit, hero = ctx.actors.player; post.passes.blur.bodies = (each) => ctx.actors.forEach(each);
    window.draw = (dt = 1 / 60) => { ctx.scene.updateMatrixWorld(); post.render(dt, {}); ctx.renderer.getContext().finish(); return ctx.renderer.domElement.toDataURL('image/png'); };
    window.focusOn = (mood) => { const f = post.passes.focus, d = ctx.camera.position.distanceTo(hero.position); if (!mood) { f.aperture = 0; return; } Object.assign(f, mood === 'blow' ? { start: d + 6, aperture: .007 } : focusFor(mood, d)); post.grade.corner.value = cornerShade({ dark: ctx.render.dark, talk: +(mood === 'talk') }); };
    window.travel = (speed, side = 0) => { const yaw = orbit.yaw, from = hero.root.position.clone(), cam = orbit.pitch; let url; focusOn(null); orbit.pitch = .11; orbit.pivotInit = false; orbit.speed = 0;
      for (let i = 0; i < 46; i++) { const d = speed / 60, a = yaw + side; hero.root.position.x += Math.sin(a) * d; hero.root.position.z += Math.cos(a) * d; hero.root.position.y = ctx.world.heightAt(hero.root.position.x, hero.root.position.z); orbit.update(1 / 60); if (i > 43) url = draw(1 / 60); else post.passes.blur.advance(1 / 60, orbit.shutter, orbit.pace); }
      hero.root.position.copy(from); orbit.pitch = cam; orbit.settle(yaw); return url; };
  }, { oath, hour: +hour, hero: env.HERO ?? `${oath}-ninja`, at: [x0 + at[0], z0 + at[1]], yaw: +(env.YAW ?? 0), foes: env.FOE ? [[env.FOE, 1.2, 4]] : [], times: [.1] });
  for (const mood of ['sharp', 'play', 'view', 'talk', 'blow']) await save(mood, (m) => { focusOn(m === 'sharp' ? null : m); return draw(); }, mood);
  for (const [name, v, side] of [['sprint', 9, 0], ['gallop', 14.5, 0], ['dive', 26, 0], ['dash', 22, 1.1]]) await save(name, ([v, side]) => travel(v, side), [v, side]);
} catch (e) { console.log('FAILED', e.message.slice(0, 900)); process.exitCode = 1; }
await browser.close(); await server.close(); for (const p of problems) console.log('  !', p);
