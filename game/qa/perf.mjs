// node qa/perf.mjs OUT.json   (from game/, against a build: BASE=http://127.0.0.1:4184/)
// Plays the real game with every GPU draw stubbed out, so that JavaScript is all that is timed, and books each frame's
// calls and triangles by pass and subsystem. It says nothing about GPU time: nothing here is a frame rate.
//   TIERS=low,medium,high  OATHS=1,2,…  WALK=seconds of travel along the road (0 to skip)  PROFILE=1 for the hottest functions
//   HOURS=10,18.5 measures the same locations at fixed hours on a single visit.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { OATHS, OATH_BY_ID } from '../../shared/oaths.js';
import { ROUTES } from '../../shared/oaths.js';

const out = process.argv[2] ?? 'perf.json', base = process.env.BASE ?? 'http://127.0.0.1:4184/', tiers = (process.env.TIERS ?? 'medium').split(',');
const oaths = process.env.OATHS ? process.env.OATHS.split(',').map((n) => `oath-${n.padStart(2, '0')}`) : OATHS.map((o) => o.id), walk = +(process.env.WALK ?? 12);
const hours = (process.env.HOURS ?? '10').split(',').map(Number);
if (hours.some(h => !Number.isFinite(h) || h < 0 || h >= 24)) throw new RangeError('Use hours from 0 to less than 24');
const ledger = readFileSync(new URL('./draw-ledger.js', import.meta.url), 'utf8').replaceAll('export function', 'function'), rows = [];
const p = (list, q) => { const s = [...list].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2) : 0; };

for (const tier of tiers) for (const oath of oaths) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; page.setDefaultTimeout(+(process.env.LIMIT ?? 900) * 1000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const G = WebGL2RenderingContext.prototype, nothing = () => {};
      for (const f of ['drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear', 'blitFramebuffer', 'generateMipmap']) G[f] = nothing;
      window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] });
      // Time the whole animation callback.
      const raf = requestAnimationFrame.bind(window); window.__js = [];
      window.requestAnimationFrame = (cb) => raf((t) => { const a = performance.now(); cb(t); window.__js.push(performance.now() - a); });
    });
    const t0 = Date.now(); await page.goto(`${base}?offline=1&q=${tier}&bots=0&oath=${oath}&cls=ninja&name=Perf&cinematic=0&nointro=1&time=${hours[0]}`);
    // The game says on its loading screen when it cannot start; there is no point in waiting out the clock then.
    await Promise.race([page.waitForFunction(() => window.__aetherion?.dispose && window.__aetherion.world.stats().pending === 0),
      (async () => { while (!page.isClosed()) { await new Promise((r) => setTimeout(r, 5000)); if (errors.length > 3) throw new Error(`the game does not start: ${errors.slice(0, 3).join(' / ')}`); } })()]);
    const load = Date.now() - t0;
    await page.waitForTimeout(3000);
    await page.evaluate(`${ledger}; window.__ledger = installLedger(__aetherion.renderer, () => __aetherion.camera); window.__memory = memoryOf;`);
    const [cx, cz] = OATH_BY_ID[oath].center, [a, b] = ROUTES.find((r) => r.includes(oath)), [nx, nz] = OATH_BY_ID[a === oath ? b : a].center, far = Math.hypot(nx - cx, nz - cz), ux = (nx - cx) / far, uz = (nz - cz) / far;
    // The hero is carried: placed before the world's own update every frame, whatever the simulation thinks.
    // The simulation objects once a second and sends him home, which would have the world unload and rebuild itself
    // between the two places; the world is told not to listen, and every spot has to stand complete to be counted.
    await page.evaluate(([ux, uz]) => { const c = __aetherion; window.__put = null; c.net.setPaused = () => {}; c.world.focus = () => {}; c.addUpdate(() => { if (!window.__put) return; const [x, z] = window.__put, y = c.world.groundAt(x, z); const player = c.actors.player; (c.actors.controller ?? player).teleport?.(x, y, z); player.position.set(x, y, z); }, 39); }, [ux, uz]);
    const spots = {};
    await page.evaluate(() => __aetherion.render.setTimeScale(0));
    for (const [name, d] of [['plaza', 0], ['gate', 190], ['road', 340]]) {
      if (d) { await page.evaluate(([x, z]) => { window.__put = [x, z]; }, [cx + ux * d, cz + uz * d]); await page.waitForTimeout(1500); await page.waitForFunction(() => { const s = __aetherion.world.stats(); return s.pending === 0 && !s.refining; }); await page.waitForTimeout(1500); }
      for (const hour of hours) {
        await page.evaluate(h => __aetherion.render.setTimeOfDay(h), hour);
        await page.waitForTimeout(800);
        // A fifth of the frames refresh the wide shadow map; book 48 frames and report the mean and the worst.
        spots[hours.length === 1 ? name : name + '@' + hour] = await page.evaluate(async () => { const r = __aetherion.renderer, step = () => new Promise(requestAnimationFrame), total = {}, frames = []; const N = 48; const tiles = __aetherion.world.stats().terrainNodes;
          for (let i = 0; i < N; i++) { __ledger.start(); await step(); const f = __ledger.stop(); let calls = 0, triangles = 0; for (const [k, v] of Object.entries(f)) { calls += v.calls; triangles += v.triangles; const t = total[k] ??= { calls: 0, triangles: 0 }; t.calls += v.calls / N; t.triangles += v.triangles / N; } if (calls) frames.push([calls, triangles, f]); }
          const mean = (k) => Math.round(frames.reduce((s, f) => s + f[k], 0) / Math.max(1, frames.length));
          return { tiles, calls: mean(0), triangles: mean(1), worstCalls: Math.max(...frames.map((f) => f[0])), worstTriangles: Math.max(...frames.map((f) => f[1])), by: Object.fromEntries(Object.entries(total).map(([k, v]) => [k, { calls: +v.calls.toFixed(1), triangles: Math.round(v.triangles) }]).sort((a, b) => b[1].triangles - a[1].triangles)), worst: Object.fromEntries(Object.entries(frames.reduce((a, b) => b[0] > a[0] ? b : a)[2]).map(([k, v]) => [k, v.calls]).sort((a, b) => b[1] - a[1])), programs: r.info.programs.length, trees: __aetherion.world.stats().trees }; });
      }
    }
    const memory = await page.evaluate(() => __memory(__aetherion.scene));
    const row = { oath, tier, hours, loadMs: load, spots, memory, errors };
    if (walk) {
      const cdp = await page.context().newCDPSession(page); if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
      Object.assign(row, await page.evaluate(async ([cx, cz, ux, uz, seconds]) => {
        window.gc?.(); const step = () => new Promise(requestAnimationFrame); window.__long.length = 0; window.__js.length = 0; const start = performance.now(); let heap = performance.memory.usedJSHeapSize, grown = 0, drops = 0;
        for (let t = 0; t < seconds;) { t = (performance.now() - start) / 1000; const d = 150 + t * 11; window.__put = [cx + ux * d, cz + uz * d]; await step(); const h = performance.memory.usedJSHeapSize; if (h < heap) drops++; else grown += h - heap; heap = h; }
        return { js: [...window.__js], long: window.__long.map((l) => l[1]), garbageKBps: Math.round(grown / 1024 / seconds), collections: drops, seconds };
      }, [cx, cz, ux, uz, walk]));
      if (process.env.PROFILE) {
        const { profile: heap } = await cdp.send('HeapProfiler.stopSampling'), made = new Map(); (function visit(n) { const f = n.callFrame, k = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.lineNumber}:${f.columnNumber}`; made.set(k, (made.get(k) ?? 0) + n.selfSize); n.children.forEach(visit); })(heap.head);
        row.made = [...made].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${(v / 1024 / walk).toFixed(0)} KB/s ${k}`);
      }
      if (process.env.PROFILE) { const { profile } = await cdp.send('Profiler.stop'), self = new Map(), dt = (profile.endTime - profile.startTime) / profile.samples.length; const at = new Map(profile.nodes.map((n) => [n.id, n])); for (const s of profile.samples) { const f = at.get(s).callFrame, k = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.lineNumber}:${f.columnNumber}`; self.set(k, (self.get(k) ?? 0) + dt / 1000); } row.hot = [...self].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${v.toFixed(0)}ms ${k}`); }
      const js = row.js; row.js = { frames: js.length, p50: p(js, .5), p95: p(js, .95), p99: p(js, .99), max: p(js, 1) };
    }
    rows.push(row); const s = Object.entries(row.spots).map(([k, v]) => `${k} ${v.calls}c ${(v.triangles / 1e6).toFixed(2)}M (worst ${v.worstCalls}c ${(v.worstTriangles / 1e6).toFixed(2)}M)`).join(' | ');
    console.log(oath, tier, s, '| js', JSON.stringify(row.js), 'long', row.long?.join(','), 'garbage', row.garbageKBps, 'KB/s', JSON.stringify(memory), errors.length ? errors : '');
  } catch (error) { console.log(oath, tier, 'FAILED', error.message.slice(0, 600)); process.exitCode = 1; }
  await browser.close(); writeFileSync(out, JSON.stringify(rows, null, 1));
}
