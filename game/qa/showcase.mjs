// Showcase renderer (run from game/; see qa/README.md).
//   node qa/showcase.mjs list
//   node qa/showcase.mjs film   --shot NAME [--from N] [--to M] [--every K] [--size 1920x1080] [--ss 1] [--force]
//   node qa/showcase.mjs stills [--only 07-ninja,12] [--view full|face] [--force]
//   node qa/showcase.mjs all    [--jobs 3] [--chunk 105] [--minutes 9] [--size WxH] [--stills | --film]
//   node qa/showcase.mjs status | sheet | encode [--crf 16]
// Every finished frame is a whole file on disk and is never drawn twice, so any command can be stopped and run again.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { args, launch, OUT, serve, save } from './showcase-lib.mjs';
import { CUT, HEROES, SHOTS, STILLS, two } from './showcase-shots.js';

const [command = 'list', ...rest] = process.argv.slice(2), opt = args(rest);
const FPS = 30, frames = (name) => Math.round(SHOTS[name].seconds * FPS), film = opt.dir ?? `${OUT}/film`, stills = opt.dir ?? `${OUT}/stills`;
const file = (name, n) => `${film}/${name}/${String(n).padStart(4, '0')}.jpg`, still = (name) => `${stills}/${name}.png`;

async function stage(base, name, options, shared) {
  const browser = shared ?? await launch(), page = await browser.newPage({ viewport: { width: 400, height: 300 } }); page.setDefaultTimeout(540000);
  page.on('pageerror', (e) => console.log(`${name} page: ${e.message.slice(0, 400)}`));
  page.on('console', (m) => { if (/error/i.test(m.type()) && !/404|WebSocket/.test(m.text())) console.log(`${name} console: ${m.text().slice(0, 400)}`); });
  await page.route('**/showcase/plates/*', (r) => { const f = `${OUT}/plates/${r.request().url().split('/').pop()}`; return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: f.endsWith('json') ? 'application/json' : 'image/webp' }) : r.fulfill({ status: 404 }); });
  await page.goto(`${base}qa/showcase.html`); await page.waitForFunction(() => window.showcaseReady);
  return { browser, page, info: await page.evaluate(([n, o]) => window.openShot(n, o), [name, options]) };
}

if (command === 'film') {
  const name = opt.shot; if (!SHOTS[name]) throw new Error(`Unknown shot ${name}. Try: node qa/showcase.mjs list`);
  const [width, height] = (opt.size ?? '1920x1080').split('x').map(Number), from = +(opt.from ?? 0), to = Math.min(+(opt.to ?? frames(name)), frames(name));
  mkdirSync(`${film}/${name}`, { recursive: true });
  const todo = []; for (let n = from; n < to; n += +(opt.every ?? 1)) if (opt.force || !existsSync(file(name, n))) todo.push(n);
  if (todo.length) {
    const { base, close } = await serve(), force = {}; for (const k of ['ss', 'msaa']) if (opt[k]) force[k] = +opt[k]; force.msaa ??= 1; if (opt.tier) force.tier = opt.tier; if (opt.ao) force.ao = opt.ao !== 'off';
    const { browser, page, info } = await stage(base, name, { width, height, force }), start = Date.now();
    let first = 0; for (const n of todo) { const r = await page.evaluate((k) => window.shootFrame(k), n); save(file(name, n), r.data); first ||= Date.now() - start; if (n === todo[0]) console.log(`${name} ${width}x${height} setup ${(info.ms / 1000).toFixed(1)}s, first frame ${(first / 1000).toFixed(1)}s, ${(r.tris / 1e6).toFixed(2)} Mtri, sun at ${info.sun}`); }
    if (todo.length > 1) console.log(`${name} ${todo[0]}-${todo.at(-1)}: ${((Date.now() - start - first) / 1000 / (todo.length - 1)).toFixed(2)} s/frame`);
    await browser.close(); await close();
  } else console.log(`${name} ${from}-${to}: already on disk`);
} else if (command === 'stills') {
  mkdirSync(stills, { recursive: true }); const only = opt.only?.split(',');
  const todo = HEROES.filter((id) => !only || only.some((o) => id.startsWith(o))).flatMap((id) => ['full', 'face'].filter((v) => !opt.view || v === opt.view).map((v) => `${v}-${id}`)).filter((n) => opt.force || !existsSync(still(n)));
  if (todo.length) { const { base, close } = await serve(), browser = await launch(), scale = +(opt.scale ?? 1); // one browser: it keeps the compiled shaders
    for (const name of todo) { const start = Date.now(), [w, h] = STILLS[name].size, { page, info } = await stage(base, name, { width: Math.round(w * scale), height: Math.round(h * scale), force: opt.ss ? { ss: +opt.ss } : {} }, browser);
      save(still(name), (await page.evaluate(() => window.shootFrame(0, { type: 'image/png' }))).data); await page.close(); console.log(`${name} ${((Date.now() - start) / 1000).toFixed(1)}s, sun at ${info.sun}`); } await browser.close(); await close(); }
} else if (command === 'all') {
  // A pool of short independent jobs. `--minutes` ends the run cleanly for shells with a time limit: run it again to go on.
  const chunk = +(opt.chunk ?? 105), queue = [], deadline = Date.now() + Math.min(+(opt.minutes ?? 1e4), 1e4) * 60000;
  if (!opt.stills) for (const name of CUT.filter((n) => SHOTS[n])) for (let n = 0; n < frames(name); n += chunk) { const end = Math.min(n + chunk, frames(name)); for (let i = n; i < end; i++) if (!existsSync(file(name, i))) { queue.push(['film', '--shot', name, '--from', String(n), '--to', String(end), ...(opt.size ? ['--size', opt.size] : []), ...(opt.dir ? ['--dir', opt.dir] : [])]); break; } }
  if (!opt.film) for (const id of HEROES) if (!existsSync(still(`full-${id}`)) || !existsSync(still(`face-${id}`))) queue.push(['stills', '--only', id]);
  const { base, close } = await serve(), total = queue.length, start = Date.now(), failed = []; let done = 0;
  await Promise.all(Array.from({ length: +(opt.jobs ?? 3) }, async () => { while (queue.length && Date.now() < deadline) { const job = queue.shift();
    await new Promise((resolve) => { const child = spawn(process.execPath, [process.argv[1], ...job], { env: { ...process.env, BASE: base }, stdio: ['ignore', 'inherit', 'inherit'] }); 
      const timer = setTimeout(() => child.kill(), Math.max(1000, deadline - Date.now())); child.on('exit', (code) => { clearTimeout(timer); done++; if (code && Date.now() < deadline) failed.push(job.join(' ')); console.log(`[${done}/${total}] ${job.join(' ')} exit ${code ?? 'stopped'} at ${Math.round((Date.now() - start) / 60000)} min`); resolve(); }); }); } }));
  await close(); if (failed.length) { console.log(`Failed, run again: ${failed.join('; ')}`); process.exitCode = 1; }
  if (queue.length || Date.now() >= deadline) { console.log('More to do: run the same command again.'); process.exitCode = 3; }
} else if (command === 'sheet') {
  // 5 x 6 line-up: ninja and sorcerer side by side, three Oaths a row, five rows.
  for (const view of ['full', 'face']) { const files = HEROES.map((id) => still(`${view}-${id}`)).filter(existsSync); if (!files.length) continue;
    const [w, h] = view === 'full' ? [480, 640] : [480, 480]; spawnSync('montage', [...files, '-tile', '6x5', '-geometry', `${w}x${h}+6+6`, '-background', '#101218', '-quality', '93', `${OUT}/lineup-${view}.jpg`], { stdio: 'inherit' }); console.log(`${OUT}/lineup-${view}.jpg (${files.length} of 30)`); }
} else if (command === 'encode') {
  const list = [], work = `${OUT}/encode`; mkdirSync(work, { recursive: true }); let total = 0, at = 0;
  for (const entry of opt.only ? opt.only.split(',') : CUT) { const dir = `${film}/${entry.replace('ui:', 'ui-')}`; if (!existsSync(dir)) { console.log(`missing ${entry}`); continue; }
    const images = readdirSync(dir).filter((f) => /^\d+\.jpg$/.test(f)).sort(), expect = SHOTS[entry] && frames(entry); if (!images.length) continue;
    if (expect && images.length !== expect) console.log(`${entry}: ${images.length} of ${expect} frames`);
    console.log(`${(total / FPS).toFixed(2).padStart(6)}s ${entry} (${images.length})`); total += images.length; for (const f of images) list.push(`file '${dir}/${f}'\nduration ${(1 / FPS).toFixed(9)}`); }
  writeFileSync(`${work}/cut.txt`, `ffconcat version 1.0\n${list.join('\n')}\n`); const out = opt.out ?? `${OUT}/aetherion-showcase.mp4`;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${work}/cut.txt`, '-vf', `scale=${(opt.size ?? '1920x1080').replace('x', ':')}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`, '-r', String(FPS), '-fps_mode', 'cfr', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(opt.crf ?? 16), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
  if (r.status) process.exit(r.status); console.log(`${out}: ${(total / FPS).toFixed(1)} s, ${(statSync(out).size / 1e6).toFixed(1)} MB`);
} else {
  let want = 0, have = 0; for (const name of CUT) { if (!SHOTS[name]) { const d = `${film}/${name.replace('ui:', 'ui-')}`; console.log(`${name.padEnd(16)} ${existsSync(d) ? readdirSync(d).length : 0} frames (qa/showcase-ui.mjs)`); continue; }
    const n = frames(name), got = Array.from({ length: n }, (_, i) => i).filter((i) => existsSync(file(name, i))).length; want += n; have += got; console.log(`${name.padEnd(16)} ${String(got).padStart(3)} / ${n}`); }
  console.log(`film ${have} / ${want} frames; stills ${Object.keys(STILLS).filter((n) => existsSync(still(n))).length} / ${Object.keys(STILLS).length}`);
}
