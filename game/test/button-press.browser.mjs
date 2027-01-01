// The press every button shares (src/ui/press.js), with a real mouse, finger and keyboard: how far it sinks, that its handler
// runs once whatever the rim did, and that one press is one click sound.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const src = new URL('../src/ui/', import.meta.url), browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 400, height: 400 }, hasTouch: true });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.route('http://game.test/**', async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: `<html><style>${await readFile(new URL('objects.css', src), 'utf8')} button { position:absolute; width:200px; height:50px; padding:0; }</style>
    <div id="ui"><button id="a" style="left:20px;top:20px">Plain</button><button id="b" style="left:50%;top:100px;transform:translateX(-50%)">Centred</button><button id="hold" data-hold style="left:20px;top:180px">Attack</button><button id="off" disabled style="left:20px;top:240px">Off</button>
    <div class="ae-window" style="position:absolute;top:300px"><button id="w">In a list</button></div></div>
    <script type="importmap">{"imports":{"animejs":"data:text/javascript,export const animate=()=>{}"}}</script>
    <script type="module">import { createClickGate, createPress } from '/press.js'; const gate = createClickGate((n) => heard.push(n)); window.heard = []; window.done = []; window.press = createPress(gate);
    for (const b of document.querySelectorAll('button')) b.addEventListener('click', () => { done.push(b.id); gate.sfx('click'); }); window.ready = true;</script></html>` });
  return route.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('.' + path, src), 'utf8') });
});
const open = async () => { await page.goto('http://game.test/'); await page.waitForFunction(() => window.ready); };
const result = async () => { await page.waitForTimeout(20); return page.evaluate(() => { const r = { done: [...done], heard: [...heard] }; done.length = heard.length = 0; return r; }); };
const look = (id) => page.evaluate((i) => { const b = document.getElementById(i), s = getComputedStyle(b), r = b.getBoundingClientRect(); return { scale: s.scale, filter: s.filter, mid: r.x + r.width / 2, w: r.width }; }, id);
const once = (id) => ({ done: [id], heard: ['click'] });
try {
  await open();
  await page.mouse.move(120, 45); await page.mouse.down();
  let l = await look('a'); assert.equal(l.scale, '0.92'); assert.equal(l.filter, 'brightness(0.74)'); assert.ok(Math.abs(l.w - 184) < .5, 'at once');
  await page.mouse.up(); assert.deepEqual(await result(), once('a'));
  let top = 0; await page.mouse.down(); await page.mouse.up(); for (let i = 0; i < 12; i++) { top = Math.max(top, (await look('a')).w); await page.waitForTimeout(8); } assert.ok(top > 201, 'springs past its size: ' + top);
  await page.waitForTimeout(250); assert.equal((await look('a')).w, 200); await result();
  await page.mouse.move(21.5, 21.5); await page.mouse.down(); await page.mouse.up(); assert.deepEqual(await result(), once('a'), 'the rim it drew back from');
  await page.mouse.move(120, 45); await page.mouse.down(); await page.mouse.move(380, 380); await page.mouse.up(); assert.deepEqual((await result()).done, [], 'let go elsewhere');
  const at = (await look('b')).mid; await page.mouse.move(200, 125); await page.mouse.down(); assert.ok(Math.abs((await look('b')).mid - at) < .5, 'a centred button stays centred'); await page.mouse.up(); await result();
  await page.focus('#a'); await page.keyboard.press('Enter'); assert.deepEqual(await result(), once('a')); await page.keyboard.press('Space'); assert.deepEqual(await result(), once('a'));
  await page.evaluate(() => document.getElementById('a').click()); assert.deepEqual(await result(), once('a'), 'a pad clicks');
  await page.touchscreen.tap(120, 45); assert.deepEqual(await result(), once('a')); await page.touchscreen.tap(60, 320); assert.deepEqual(await result(), once('w'));
  await page.mouse.move(120, 205); await page.mouse.down(); assert.equal((await look('hold')).scale, '0.92'); assert.deepEqual((await result()).heard, [], 'a held blow is its own sound'); await page.mouse.up(); await result();
  await page.mouse.move(120, 265); await page.mouse.down(); assert.equal((await look('off')).scale, 'none'); await page.mouse.up(); assert.deepEqual(await result(), { done: [], heard: [] });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.mouse.move(120, 45); await page.mouse.down(); l = await look('a'); assert.equal(l.scale, 'none'); assert.equal(l.filter, 'brightness(0.74)'); await page.mouse.up();
  assert.deepEqual(errors, []);
  console.log('button press: ok');
} finally { await browser.close(); }
