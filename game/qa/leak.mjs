// node qa/leak.mjs OUT.json   (from game/, against a build: BASE=http://127.0.0.1:4184/)
// Travels by shrine through several realms and back, several times over, and counts what the renderer holds after each
// arrival. Geometry, textures and programs may grow while a realm is new; the second round must find a plateau.
//   ROUTE=1,9,3,13,15  ROUNDS=3  TIER=medium
//   WHO=1 also names, at the end, the geometries made after the first round that are still held but stand nowhere in the scene.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { OATHS } from '../../shared/oaths.js';
const out = process.argv[2] ?? 'leak.json', base = process.env.BASE ?? 'http://127.0.0.1:4184/', rounds = +(process.env.ROUNDS ?? 3);
const route = (process.env.ROUTE ?? '1,9,3,13,15').split(',').map((n) => `oath-${n.padStart(2, '0')}`), home = route[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = [], rows = []; page.setDefaultTimeout(900000); page.on('pageerror', (e) => errors.push(e.message));
const token = 'abcdefabcdefabcdabcdefabcdefabcd', save = { v: 1, token, name: 'Leak', oath: home, cls: 'ninja', lvl: 20, xp: 0, gold: 0, hp: 400, mp: 200, inventory: [], equipment: {}, quests: [], discovered: OATHS.map((o) => o.id) };
await page.addInitScript(([key, token, save]) => {
  // Counting needs no picture: the draws are stubbed, everything that makes and frees memory runs.
  for (const f of ['drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[f] = () => {};
  localStorage.setItem(key, token); localStorage.setItem(`aeth.save.${token}`, save);
}, [`aeth.tok.offline.local.Leak|${home}|ninja`, token, JSON.stringify(save)]);
await page.goto(`${base}?offline=1&q=${process.env.TIER ?? 'medium'}&bots=0&oath=${home}&cls=ninja&name=Leak&cinematic=0&nointro=1&time=10`);
const settled = () => page.waitForFunction(() => { const s = window.__aetherion?.world?.stats?.(); return window.__aetherion?.dispose && s.pending === 0 && !s.refining; });
await settled();
// The renderer listens for the end of every geometry it uploads: whoever is listened to and not yet gone is held.
if (process.env.WHO) await page.evaluate(() => {
  let g; __aetherion.scene.traverse((o) => { g ??= o.geometry; }); let proto = g; while (!Object.hasOwn(proto, 'addEventListener')) proto = Object.getPrototypeOf(proto);
  const add = proto.addEventListener, drop = proto.removeEventListener; window.__held = new Map(); window.__round = 0; window.__made = new WeakMap();
  let shape = g; while (!Object.hasOwn(shape, 'setIndex')) shape = Object.getPrototypeOf(shape);
  Error.stackTraceLimit = 20; const index = shape.setIndex; shape.setIndex = function (...a) { __made.set(this, new Error().stack.split('\n').slice(2, 7).map((l) => l.trim().replace(/https?:\/\/[^/]+/, '')).join(' < ')); return index.apply(this, a); };
  proto.addEventListener = function (type, f) { if (type === 'dispose' && this.isBufferGeometry && !__held.has(this)) __held.set(this, __round); return add.call(this, type, f); };
  proto.dispatchEvent = ((send) => function (e) { if (e.type === 'dispose') __held.delete(this); return send.call(this, e); })(proto.dispatchEvent);
});
for (let round = 0; round < rounds; round++) for (const to of route) {
  const [x, z] = OATHS.find((o) => o.id === to).center;
  if (process.env.WHO) await page.evaluate((r) => { window.__round = r; }, round);
  if (round || to !== home) {
    const near = () => page.evaluate(([x, z]) => { const p = __aetherion.actors.player.root.position; return Math.hypot(p.x - x, p.z - z) < 260; }, [x, z]);
    for (let k = 0; k < 40 && !await near(); k++) { await page.evaluate((shrine) => __aetherion.net.send({ t: 'travel', shrine }), to); await page.waitForTimeout(1500); }
    if (!await near()) { console.log('did not arrive in', to); process.exitCode = 1; break; }
  }
  await page.waitForTimeout(2500); await settled(); await page.waitForTimeout(6000); await settled();
  const row = await page.evaluate(() => { window.gc?.(); window.gc?.(); const { memory, programs } = __aetherion.renderer.info; let nodes = 0; __aetherion.scene.traverse((o) => { nodes++; if (o.geometry && window.__held?.has(o.geometry)) { const path = []; for (let p = o; p?.parent; p = p.parent) path.push(p.name || p.type); (window.__seen ??= new Map()).set(o.geometry, path.join(' < ')); } }); return { geometries: memory.geometries, textures: memory.textures, programs: programs.length, nodes, heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576) }; });
  rows.push({ round: round + 1, to, ...row }); console.log(round + 1, to, JSON.stringify(row)); writeFileSync(out, JSON.stringify(rows, null, 1));
}
if (process.env.WHO) for (const line of await page.evaluate(() => {
  const there = new Set(), count = {}; __aetherion.scene.traverse((o) => { if (o.geometry) there.add(o.geometry); });
  for (const [g, round] of __held) if (round && !there.has(g)) { const k = `round ${round + 1} · ${window.__seen?.get(g) ?? 'never seen'} · ${g.type} ${g.name} · ${Object.entries(g.attributes).map(([n, a]) => `${n}:${a.count}`).join(' ')} · index ${g.index?.count ?? 0} · ${Object.keys(g.userData ?? {})} · made ${window.__made.get(g) ?? '?'}`; count[k] = (count[k] ?? 0) + 1; }
  return Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} x ${k}`);
})) console.log(line);
if (errors.length) console.log(errors.slice(0, 5));
await browser.close();
