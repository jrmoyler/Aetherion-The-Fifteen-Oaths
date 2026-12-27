// Run against a production build. Test WebKit with an iPhone layout or Chromium
// with the compact keyboard HUD. Neither mode measures physical device FPS.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { chromium, webkit, devices } from 'playwright';
import { preview } from 'vite';

const tablet = process.argv.includes('--ipad');
const mobile = tablet || process.argv.includes('--webkit');
const engine = mobile ? webkit : chromium;
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
const errors = [];
let browser;
try {
  browser = await engine.launch({
    executablePath: mobile ? webkit.executablePath() : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: mobile ? [] : ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({
    ...(mobile ? devices[tablet ? 'iPad Pro 11 landscape' : 'iPhone 15'] : {}),
    viewport: tablet ? { width: 1194, height: 834 } : mobile ? { width: 844, height: 390 } : { width: 760, height: 430 },
    deviceScaleFactor: Number(process.env.AETHERION_DPR || 1),
  });
  page.setDefaultTimeout(240_000);
  page.on('pageerror', e => { console.error(e.stack); errors.push(e.message); });
  page.on('crash', () => { console.error('Web process crashed'); errors.push('Web process crashed'); });
  page.on('console', m => {
    if (/context (lost|restored)|\[recovery\]/i.test(m.text())) console.log(m.text().slice(0,160));
    if (m.type() === 'error' || /\[(fx|combat|bus)\]/.test(m.text())) {
      console.error(m.text().slice(0, 1000)); errors.push(m.text().slice(0, 250));
    }
  });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status()+' '+r.url()); });
  const hero = mobile ? 'oath=oath-02&cls=sorcerer' : 'oath=oath-09&cls=ninja&q=low';
  await page.goto(server.resolvedUrls.local[0] + '?offline=1&name=Winter&cinematic=0&nointro=1&time=15&' + hero);
  await page.waitForFunction(() => !!window.__aetherion?.dispose || document.querySelector('section[role=alert]'));
  const info = await page.evaluate(() => {
    const c = window.__aetherion;
    if (!c?.dispose) throw Error(document.body.innerText.slice(-350));
    c.actors.orbit.intro = null;
    const gl = c.renderer.getContext();
    const render = c.postprocessing.render.bind(c.postprocessing);
    const data = window.fieldCheck = { frames: 0, minLit: 1, travel: 0, casts: [], errors: [], pixels: {}, images: {}, restored: 0 };
    const start = c.actors.player.position.clone();
    let action, age = 0;
    c.bus.on('net:ev', e => {
      if (e.type === 'cast' && e.src === c.net.selfId && !e.castTime) data.casts.push(e.slot);
    });
    c.bus.on('combat:cast', e => { if (!e.interrupted) { action = e.slot; age = -e.castTime; } });
    c.bus.on('render:restored', () => data.restored++);
    c.postprocessing.render = (dt, passes) => {
      age += dt;
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const read = () => {
        const bytes = new Uint8Array(w*h*4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        return bytes;
      };
      // Draw a control image at the identical camera, actor pose and simulation
      // time, hiding only the new moving stroke/bolt. Restore for the real draw.
      let control;
      if (action != null && age >= .095 && age < .4 && !(data.pixels[action] > 4)) {
        const traces = [];
        c.scene.traverseVisible(n => {
          if (/^(CastTrace|CastFocus:|BoltBody:)/.test(n.name)) traces.push(n);
        });
        if (traces.length) {
          try {
            for (const n of traces) n.visible = false;
            render(0, passes); control = read();
          } finally { for (const n of traces) n.visible = true; }
        }
      }
      render(dt, passes);
      if (gl.isContextLost()) return;
      const pixels = read();
      let lit = 0, changed = 0;
      for (let i=0; i<pixels.length; i+=4) {
        if (pixels[i] + pixels[i+1] + pixels[i+2] > 45) lit++;
        if (control && (Math.abs(pixels[i]-control[i]) > 20 || Math.abs(pixels[i+1]-control[i+1]) > 20 ||
          Math.abs(pixels[i+2]-control[i+2]) > 20)) changed++;
      }
      if (control) {
        data.pixels[action] = changed;
        if (changed > 4) data.images[action] = c.canvas.toDataURL('image/jpeg', .95);
      }
      const cloth = c.actors.player.body?.garments?.stats;
      if (cloth) {
        data.clothSteps = Math.max(data.clothSteps ?? 0, cloth.steps);
        data.clothPanels = cloth.panels.filter(Boolean).length;
      }
      data.frames++;
      data.minLit = Math.min(lit / (w*h), data.minLit);
      data.travel = Math.max(data.travel, start.distanceTo(c.actors.player.position));
      const err = gl.getError();
      if (err) data.errors.push(err);
    };
    return { hero: c.character, bar: c.combat.hotbar.map(a => a.id), tier: c.quality.name, handheld: c.quality.handheld,
      touch: document.getElementById('ui').classList.contains('is-touch') };
  });
  console.log(info);
  if (mobile) assert.ok(info.handheld && info.tier === 'low');
  const buttons = page.locator(info.touch ? '.ae-cluster .ae-slot' : '.ae-hotbar .ae-slot');
  assert.equal(await buttons.count(), 6);
  assert.ok(await buttons.evaluateAll(items => items.every(el => {
    const r = el.getBoundingClientRect();
    const glyph = el.querySelector('.ae-painted-icon');
    return r.width > 0 && glyph?.offsetWidth > 0 && getComputedStyle(glyph).backgroundImage !== 'none'
      && el.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
  })), 'every painted button needs to be visible and reachable');
  // A nonblack GL buffer is insufficient if WebKit blanks the composited
  // page. Inspect actual browser screenshots, including each painted action.
  async function checkScreen(label) {
    const shot = await page.screenshot();
    if (process.env.AETHERION_EVIDENCE) writeFileSync(process.env.AETHERION_EVIDENCE+'-'+label+'.png', shot);
    const lit = await buttons.evaluateAll(async (items, src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = innerWidth; canvas.height = innerHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, innerWidth, innerHeight);
      const regions = [document.getElementById('game'), ...items];
      return regions.map(el => {
        const {x, y, width, height} = el.getBoundingClientRect();
        const {data} = ctx.getImageData(x, y, width, height);
        let count = 0;
        for (let i=0; i<data.length; i+=4) if (data[i]+data[i+1]+data[i+2] > 150) count++;
        return count * 4 / data.length;
      });
    }, 'data:image/png;base64,'+shot.toString('base64'));
    assert.ok(lit.length === 7 && lit[0] > .2 && lit.every(v => v > .03), label+' screen or ability icon blank '+lit);
  }
  if (info.touch) {
    // Drive the virtual stick via the pointer path, then use touch taps to cast.
    const pad = await page.locator('.ae-touch__move').boundingBox();
    const x = pad.x + pad.width * .4, y = pad.y + pad.height * .65;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 12, y - 65);
    await page.waitForSelector('.ae-joy.is-sprint', { timeout: 30000 });
    await page.waitForFunction(() => window.fieldCheck.travel > 2);
    await checkScreen('sprint');
    await page.mouse.up();
  } else {
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.fieldCheck.travel > 2);
    await checkScreen('sprint');
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
  }
  console.log('Travel', await page.evaluate(() => window.fieldCheck.travel));
  for (const slot of [1, 0]) {
    if (info.touch) await buttons.nth(slot).tap();
    else await page.keyboard.press('Digit' + (slot+1));
    await page.waitForFunction(i => window.fieldCheck.casts.includes(i), slot, { timeout: 90_000 });
    console.log('Confirmed slot', slot);
    await page.waitForFunction(i => window.fieldCheck.casts.includes(i) && window.fieldCheck.pixels[i] > 4,
      slot, { timeout: 160_000 });
    console.log('Visible slot', slot, await page.evaluate(() => window.fieldCheck.pixels));
  }
  if (process.env.AETHERION_EVIDENCE) {
    const file = process.env.AETHERION_EVIDENCE;
    const images = await page.evaluate(() => window.fieldCheck.images);
    for (const [key, image] of Object.entries(images)) writeFileSync(file+'-'+key+'.jpg', Buffer.from(image.split(',')[1], 'base64'));
    await page.screenshot({ path: file+'-hud.png' });
  }
  assert.equal(await page.evaluate(() => {
    const c=window.__aetherion;
    dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
    const paused=c.net.paused && !c.input.gameplayEnabled;
    dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    return paused && c.net.paused && !c.input.gameplayEnabled;
  }),true);
  await page.waitForFunction(()=>window.__aetherion.input.gameplayEnabled && !window.__aetherion.net.paused);
  await checkScreen('returned');
  const interrupted = await page.evaluate(() => {
    const c = window.__aetherion;
    const ext = c.renderer.getContext().getExtension('WEBGL_lose_context');
    if (!ext) return false;
    c.canvas.addEventListener('webglcontextlost', () => {
      window.fieldCheck.pause = !!(c.net.paused && !c.input.gameplayEnabled && document.querySelector('section[role=alert] button'));
      setTimeout(() => ext.restoreContext(), 350);
    }, { once: true });
    c.canvas.addEventListener('webglcontextrestored', () => console.log('[recovery] restored event'), {once:true});
    window.reportInterval=setInterval(()=>console.log('[recovery]', JSON.stringify({frames:window.fieldCheck.frames, ...c.engine.displayStats(),input:c.input.gameplayEnabled,paused:c.net.paused,hidden:document.hidden})),5000);
    ext.loseContext();
    return true;
  });
  if (interrupted) {
    await page.waitForFunction(() => window.fieldCheck.restored && window.__aetherion.input.gameplayEnabled);
    assert.equal(await page.locator('section[role=alert]').count(), 0);
    const frames = await page.evaluate(() => window.fieldCheck.frames);
    // Let in-flight previews expire. A stale geometry listener can issue
    // INVALID_OPERATION several frames after the world looks healthy.
    await page.waitForFunction(n => window.fieldCheck.frames >= n + 24, frames);
    await page.evaluate(()=>clearInterval(window.reportInterval));
    await checkScreen('resumed');
  }
  const report = await page.evaluate(() => {
    const { images, ...stats } = window.fieldCheck;
    return stats;
  });
  console.log(report);
  assert.ok(report.minLit > .25 && report.travel > 1);
  assert.ok(report.clothSteps > 0 && report.clothPanels >= 4, 'running player lacks moving sleeves, trunk or lower cloth');
  if (interrupted) assert.ok(report.pause && report.restored === 1);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  server.httpServer.close();
}
