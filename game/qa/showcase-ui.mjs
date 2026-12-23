// The film's interface shots: the real game at 1920x1080, with its clock held and advanced one thirtieth of a second a frame.
//   node qa/showcase-ui.mjs --shot covenant|field [--every K] [--size 1920x1080] [--force]
// A shot is taken in one pass (the game cannot start half way in), so an interrupted one replays quickly to where it stopped.
import { existsSync, mkdirSync } from 'node:fs';
import { args, launch, OUT, save, serve } from './showcase-lib.mjs';

const STEP = 1000 / 30, two = (n) => String(n).padStart(2, '0');
const choose = (n, cls) => async (page) => page.evaluate(([o, c]) => { document.querySelector(`.ae-oath-card[data-oath="oath-${o}"]`).click(); document.querySelector(`.ae-cls-card[data-cls="${c}"]`).click(); document.activeElement?.blur(); }, [two(n), cls]);
const stands = (n, cls) => (page) => page.waitForFunction((id) => { const s = document.querySelector('.ae-oath-stage'); return s?.dataset.model?.endsWith(`${id}.glb`); }, `oath-${two(n)}-${cls}`);
const PICKS = [[9, 'sorcerer'], [7, 'ninja'], [4, 'sorcerer']];
const SHOTS = {
  covenant: { frames: 72, url: '?offline=1&q=medium', async open(page) {
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.getClientRects().length && /begin|new|enter|play|swear/i.test(b.innerText))); await page.waitForTimeout(1500);
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getClientRects().length && /begin|new|enter|play|swear/i.test(b.innerText)).click());
    await page.waitForSelector('.ae-oath-card'); for (const p of [...PICKS].reverse()) { await choose(...p)(page); await stands(...p)(page); await page.waitForTimeout(1200); }
  }, events: { 24: choose(...PICKS[1]), 48: choose(...PICKS[2]) } },
  field: { frames: 60, settle: 12, url: `?${new URLSearchParams({ oath: 'oath-09', cls: 'sorcerer', cinematic: '0', nointro: '1', offline: '1', q: 'low' })}`, async open(page) {
    await page.waitForFunction(() => !!window.__aetherion?.dispose); await page.waitForTimeout(12000);
  }, events: { 26: (page) => page.evaluate(() => { window.__aetherion.ui.openWindow('map'); }) } },
};
const opt = args(), shot = SHOTS[opt.shot]; if (!shot) { console.log(`--shot ${Object.keys(SHOTS).join(' | ')}`); process.exit(1); }
const [width, height] = (opt.size ?? '1920x1080').split('x').map(Number), dir = `${opt.dir ?? `${OUT}/film`}/ui-${opt.shot}`; mkdirSync(dir, { recursive: true });
const file = (n) => `${dir}/${String(n).padStart(4, '0')}.jpg`, todo = Array.from({ length: shot.frames }, (_, n) => n).filter((n) => n % +(opt.every ?? 1) === 0 && (opt.force || !existsSync(file(n))));
if (todo.length) {
  const { base, close } = await serve(), browser = await launch(), page = await browser.newPage({ viewport: { width, height } }); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => console.log(`${opt.shot} page: ${e.message.slice(0, 300)}`));
  await page.clock.install(); await page.goto(base + shot.url); await shot.open(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10000));
  // CSS motion runs on the compositor's clock, so it is held and stepped with the rest.
  const animate = (ms) => page.evaluate((step) => { for (const a of document.getAnimations()) { if (a.playState === 'running') { a.pause(); a.held = a.currentTime ?? 0; } if (a.held !== undefined) { a.held += step; const end = a.effect?.getComputedTiming().endTime ?? Infinity; if (a.held >= end) a.finish(); else a.currentTime = a.held; } } }, ms);
  for (let t = 0; t < (shot.settle ?? 0); t += .1) await page.clock.fastForward(100); // let the arrival play out unseen
  const start = Date.now(); for (let n = 0; n <= todo.at(-1); n++) {
    if (shot.events[n]) { await shot.events[n](page); await page.clock.fastForward(STEP); } // a window takes a tick to fill
    await page.clock.fastForward(STEP); await animate(STEP);
    if (todo.includes(n)) save(file(n), await page.screenshot({ type: 'jpeg', quality: 96, timeout: 240000, animations: 'allow', caret: 'hide' }));
  }
  console.log(`ui-${opt.shot}: ${todo.length} frames, ${((Date.now() - start) / 1000 / todo.length).toFixed(2)} s/frame`); await browser.close(); await close();
} else console.log(`ui-${opt.shot}: already on disk`);
