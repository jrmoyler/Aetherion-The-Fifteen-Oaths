// Nothing on the playing screen may cover a control or stand on other text: the real interface (qa/ui-stage.html), with
// everything that can be up at the same time shown at once, at eight sizes (402 by 714 is an iPhone held upright, with the browser's bars). Nor may a note stand on the hero, and a boss
// fight has the screen to itself: the frame of another target stays readable, and rifts, borders and cards wait for its end. AETHERION_CAPTURES=DIR keeps a picture of each.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const only = process.env.AETHERION_SIZES?.split(','); // part of them, to run the rest beside it
const SIZES = [[960, 540], [1366, 768], [1280, 720], [1920, 1080], [844, 390, true], [390, 844, true], [402, 714, true], [360, 640, true]].filter(([w, h]) => !only || only.includes(`${w}x${h}`));
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser; const wrong = [];
try {
  await server.listen(); const base = server.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
  for (const [width, height, touch] of SIZES) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: !!touch, hasTouch: !!touch }), page = await context.newPage(); page.setDefaultTimeout(120000);
    page.on('pageerror', (e) => wrong.push(`${width}x${height}: ${e.message}`));
    await page.goto(`${base}qa/ui-stage.html?oath=oath-09&cls=ninja&name=Kestrel&offline=1`);
    await page.waitForFunction(() => window.stage); await Promise.resolve(page.evaluate(() => Promise.all([stage.ui.connect, stage.ui.ultimate, stage.ui.prowess, stage.ui.bossbar])));
    await page.waitForSelector('.cn-device:not([hidden])'); await page.waitForSelector('.ae-loading', { state: 'hidden' });
    if (touch) await page.locator('.ae-shortcuts-toggle').tap();
    for (const note of ['.cn-device', '.cn-coach', '.ae-ow-hint']) {
      const bad = await page.evaluate((note) => {
        const $ = (s) => document.querySelector(s), show = (s, text) => { const el = $(s); if (!el) return; el.hidden = false; if (text) el.querySelector(text[0]).textContent = text[1]; };
        for (const n of ['.cn-device', '.cn-coach', '.ae-ow-hint']) if ($(n)) $(n).hidden = n !== note;
        if (note === '.cn-coach') show(note, ['span', 'Techniques spend mana and wait on a cooldown. Try 2, 3, 4, 5 — 0 of 4 learned.']);
        if (note === '.ae-ow-hint') { show(note, ['strong', 'Your first camp']); show(note, ['p', 'Camp pieces are built with what you gather. Stand somewhere level and open Camp.']); }
        show('.rf-mastery-btn'); const ult = $('.ae-ult'); if (ult) ult.hidden = false;
        const box = (el) => { const r = el?.getBoundingClientRect(); return r && r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden]') ? r : null; };
        const out = [], shut = (a, b) => a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1;
        for (const b of document.querySelectorAll('#ui button')) {
          const r = box(b); if (!r || b.closest('.ae-window, .ae-title, .ae-cc, .ae-loading')) continue;
          const name = b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.x < -1 || r.y < -1) out.push(`${name} leaves the screen`);
          else if (!b.contains(top)) out.push(`${name} is under ${top?.className || top?.tagName}`);
        }
        const tall = innerHeight > innerWidth;
        const names = ['.ae-notes', '.ae-actionbar', '.ae-command-dock', '.ae-story-objective', '.ae-unit--player', '.ae-minimap', '.ae-touch__top', '.rf-mastery-btn', '.ae-ult', '.ae-compass', '.rf-tracker', '.ae-chat__open', ...(tall ? ['.ae-vow', '.ae-xpnext', '.dl-tag', '.ae-touch__move', '.cn-cta', '.ae-toasts'] : [])], seen = names.map((s) => [s, box($(s))]).filter(([, r]) => r);
        for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) if (shut(seen[i][1], seen[j][1])) out.push(`${seen[i][0]} on ${seen[j][0]}`);
        const w = tall ? innerWidth * .26 : innerHeight * .13, hero = { x: (innerWidth - w) / 2, right: (innerWidth + w) / 2, y: innerHeight * (tall ? .38 : .33), bottom: innerHeight * (tall ? .63 : .75) }; // where the camera keeps the hero
        const notes = box($('.ae-notes')); if (!notes) out.push('the note does not show'); if (notes && shut(notes, hero)) out.push('the note on the hero'); const vow = box($('.ae-vow')); if (tall && vow && shut(vow, hero)) out.push('the Oath strip on the hero'); if (notes) for (const b of document.querySelectorAll('.ae-touch-ui button')) { const r = box(b); if (r && shut(notes, r)) out.push(`the note on ${b.getAttribute('aria-label')}`); }
        return out;
      }, note);
      wrong.push(...bad.map((b) => `${width}x${height} ${note}: ${b}`));
      if (process.env.AETHERION_CAPTURES) await page.screenshot({ path: `${process.env.AETHERION_CAPTURES}/clear-${width}x${height}${note.slice(1)}.jpg`, type: 'jpeg', quality: 80 });
    }
    if (touch) await page.locator('.ae-shortcuts-toggle').tap();
    // An event far away asks from its own place: never on health, a target, the objective or a key (it lay on the health bar of an upright phone for a whole first fight).
    const call = await page.evaluate(async () => {
      const me = stage.ctx.actors.player.position, $ = (s) => document.querySelector(s), box = (s) => { const el = $(s), r = el?.getBoundingClientRect(); return r && r.width > 1 && getComputedStyle(el).visibility !== 'hidden' ? r : null; }, out = [];
      document.querySelectorAll('.ae-notes > *').forEach((n) => { n.dataset.was = n.hidden ? '1' : ''; n.hidden = true; });
      stage.ctx.bus.emit('net:ev', { type: 'world', state: 'start', kind: 'surge', id: 'far', region: 'oath-09', x: me.x + 120, z: me.z + 90, until: Date.now() + 9e5, phase: 'forecast', name: 'The Witness Ford Passage' });
      await new Promise((r) => setTimeout(r, 700));
      const c = box('.cn-cta'); if (!c) out.push('the call to a far event does not show');
      const shut = (a, b) => a && b && a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1;
      for (const s of ['.ae-unit--player', '.ae-story-objective', '.ae-minimap', '.ae-touch__top', '.ae-actionbar .ae-hotrow', '.rf-mastery-btn', '.dl-tag']) if (shut(c, box(s))) out.push(`the call to a far event on ${s}`);
      return out;
    });
    wrong.push(...call.map((b) => `${width}x${height}: ${b}`));
    if (process.env.AETHERION_CAPTURES) await page.screenshot({ path: `${process.env.AETHERION_CAPTURES}/clear-${width}x${height}-far.jpg`, type: 'jpeg', quality: 80 });
    await page.evaluate(() => { stage.ctx.bus.emit('net:ev', { type: 'world', state: 'end', kind: 'surge', id: 'far', region: 'oath-09' }); document.querySelectorAll('.ae-toast').forEach((t) => t.remove()); document.querySelectorAll('.ae-notes > *').forEach((n) => { n.hidden = !!n.dataset.was; }); });
    const fight = await page.evaluate(async () => {
      const { ctx, ui } = stage, $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms)), me = ctx.actors.player.position;
      const mob = (id, name, role, x) => ctx.actors.entities.set(id, { id, kind: 'mob', name, role, lvl: 20, level: 20, hp: 80, mhp: 100, alive: true, dist: 9, position: { x: me.x + x, y: 0, z: me.z }, oath: 'oath-12' });
      const card = (name) => ctx.bus.emit('net:ev', { type: 'record', kind: 'achievement', key: name, name });
      const seen = (s) => [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; }), box = (s) => seen(s)[0]?.getBoundingClientRect();
      const shut = (a, b) => a && b && a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1, out = [];
      mob('hound', 'Blood Hound', 'minion', 6); ctx.combat.setTarget('hound'); card('Early card'); await wait(300);
      mob('rite', 'The First Creditor', 'boss', 9);
      for (let i = 0; i < 40 && !ui.bossUp && !$('.bossbar.is-on'); i++) await wait(100);
      ctx.bus.emit('social:warzone', { name: 'The Reedstem Ford' }); ctx.bus.emit('net:ev', { type: 'riftOpen', id: 'r1', x: me.x + 51, y: 0, z: me.z, tier: 7, oath: 'oath-09', expiresAt: Date.now() + 9e5 });
      card('Late card'); ctx.bus.emit('net:ev', { type: 'system', text: 'A Herald walks.' }); ctx.bus.emit('net:ev', { type: 'cast', src: 'rite', move: 'mob/sweep', label: 'Sanguine Tide', wind: 6, castTime: 6, telegraph: true });
      ui.toast('Move 6 m closer.', 'warn'); await wait(900);
      for (const s of ['.rf-tracker', '.ae-war-strip', '.ae-notes > *', '.ae-moments > *', '.ae-banner', '.cn-cta', '.ae-region-chip']) if (seen(s).length) out.push(`${s} shows in a boss fight`);
      const said = seen('.ae-toast').map((t) => t.textContent); if (said.join() !== 'Move 6 m closer.') out.push(`toasts in a boss fight: ${said}`);
      const four = ['.bossbar', '.ae-unit--target', '.ae-toasts', '.ae-story-objective', '.ae-unit--player', '.ae-minimap', '.ae-touch__top', '.ae-touch-ui .ae-cluster', '.ae-actionbar'];
      if (!box('.bossbar') || !box('.ae-unit--target')) out.push('the boss bar and the target frame do not both show');
      for (let i = 0; i < four.length; i++) for (let j = i + 1; j < four.length; j++) if (shut(box(four[i]), box(four[j]))) out.push(`${four[i]} on ${four[j]} in a boss fight`);
      return out;
    });
    wrong.push(...fight.map((b) => `${width}x${height}: ${b}`));
    if (process.env.AETHERION_CAPTURES) await page.screenshot({ path: `${process.env.AETHERION_CAPTURES}/clear-${width}x${height}-boss.jpg`, type: 'jpeg', quality: 80 });
    const after = await page.evaluate(async () => {
      stage.ctx.actors.entities.delete('rite'); document.querySelectorAll('.ae-notes > *').forEach((n) => n.remove()); /* a tip would rightly come first */ const cards = new Set(); let strip = false, rift = false, herald = false;
      for (let i = 0; i < 90; i++) { await new Promise((r) => setTimeout(r, 100)); for (const t of document.querySelectorAll('.ae-moment__title')) cards.add(t.textContent); strip ||= !!document.querySelector('.ae-war-strip:not([hidden])')?.offsetHeight; rift ||= !!document.querySelector('.rf-tracker:not([hidden])')?.offsetHeight; herald ||= /Herald/.test(document.querySelector('.ae-toasts').textContent); }
      return { cards: [...cards], strip, rift, herald };
    });
    if (after.cards.join() !== 'Early card,Late card' || !after.strip || !after.rift || !after.herald) wrong.push(`${width}x${height} after the fight: ${JSON.stringify(after)}`);
    // An ordinary encounter can interrupt a card as well. A newer level
    // replaces the interrupted one. Both touch and desktop must return it.
    const report = await page.evaluate(async () => {
      const {ctx, ui} = stage;
      const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
      const card = () => document.querySelector('.ae-moment--level');
      ctx.bus.emit('net:ev', { type: 'level', id: ctx.net.selfId, level: 12 });
      for (let i = 0; i < 70 && !card(); i++) await wait(100);
      if (!card()) return 'level card did not appear';
      ctx.bus.emit('net:ev', { type: 'hit', src: 'hound', dst: ctx.net.selfId, amount: 4 });
      await wait(250);
      if (!ui.state.inCombat || card()) return 'card stayed over a normal fight';
      ctx.bus.emit('net:ev', { type: 'level', id: ctx.net.selfId, level: 13 });
      ctx.bus.emit('net:ev', { type: 'level', id: ctx.net.selfId, level: 14 });
      for (let i = 0; i < 100 && !card(); i++) await wait(100);
      if (ui.state.inCombat || card()?.querySelector('.ae-moment__num')?.textContent !== '14') return 'lost latest level after combat';
      await wait(800);
      if (card()?.getBoundingClientRect().bottom > innerHeight * .48) return 'level card covers centre';
    });
    if (report) wrong.push(`${width}x${height}: ${report}`);
    await context.close();
  }
  assert.deepEqual([...new Set(wrong)], []); console.log('PASS nothing covers a control at seven sizes, and a boss fight keeps the screen');
} finally { await browser?.close(); await server.close(); }
