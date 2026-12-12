// Real local campaign with keyboard input. For CPU-only runners OMIT_DRAWS=1
// suppresses postprocessing.render during travel, leaving updates and worker intact.
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import { routedWaypoint } from '../../game/src/ui/questNavigation.js';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const [url, out = '/tmp/campaign', choice = 'evidence'] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 900, height: 540 } });
const errors = [];
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 160));
});
const keys = new Set();
async function hold(...wanted) {
  for (const k of keys)
    if (!wanted.includes(k)) {
      await page.keyboard.up(k);
      keys.delete(k);
    }
  for (const k of wanted)
    if (!keys.has(k)) {
      await page.keyboard.down(k);
      keys.add(k);
    }
}
const press = (k) => page.keyboard.press(k);
const visited = new Set(),
  captures = new Set();
async function capture(name) {
  if (!process.env.CAPTURES || captures.has(name)) return;
  captures.add(name);
  await hold();
  await page.evaluate(async () => {
    window.drawScene = true;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.screenshot({ path: out + '/' + name + '.jpg', quality: 93, timeout: 90000 });
  await page.evaluate(() => {
    window.drawScene = false;
  });
}
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__aetherion?.ui?.state.inGame, null, { timeout: 150000 });
  if (process.env.OMIT_DRAWS)
    await page.evaluate(() => {
      const fx = window.__aetherion.postprocessing;
      const render = fx.render.bind(fx);
      fx.render = (...args) => {
        if (window.drawScene) render(...args);
      };
    });
  let last = '',
    progress = Date.now(),
    prev,
    report = 0,
    lastTurn = 0,
    lastUse = 0;
  while (Date.now() - progress < 240000) {
    const s = await page.evaluate(() => {
      const c = window.__aetherion,
        gs = c.ui.state,
        q = [...gs.quests.values()].find((q) => q.chapter && !q.done);
      const save = Object.keys(localStorage).find((k) => k.startsWith('aeth.save.'));
      const opts = [...document.querySelectorAll('.ae-dialog:not([hidden]) .ae-opt')].map((b) => b.innerText);
      const prompt = document.querySelector('.ae-interact:not([hidden])')?.textContent;
      const nearest = c.actors.nearestHostile(35);
      return {
        q,
        p: gs.pos(),
        yaw: c.actors.orbit.yaw,
        turning: !!c.actors.orbit.focusTurn,
        hp: gs.hp,
        alive: gs.alive,
        opts,
        prompt,
        step: save && JSON.parse(localStorage[save]).campaignStep,
        hostile: nearest?.position,
        frame: c.clock.frame,
      };
    });
    const { q, p, opts } = s;
    if (opts.length) {
      await hold();
      console.log('Dialogue', opts);
      const idx = opts.findIndex((t) => t.toLowerCase().includes(choice));
      await page.locator('.ae-dialog:visible .ae-opt').nth(Math.max(0, idx)).click();
      await page.waitForTimeout(350);
      continue;
    }
    if (!q && s.step === 8) break;
    if (!q) {
      await page.waitForTimeout(150);
      continue;
    }
    if (q.storyStep === 1 && q.storyTotal === 5) await capture('archive');
    assert.ok(s.alive, 'Fell during ' + q.title);
    const goal = routedWaypoint(p, q.waypoint),
      dist = Math.hypot(goal.x - p.x, goal.z - p.z);
    const leg = [q.id, q.progress, goal.x, goal.z].join('/');
    const now = Date.now();
    if (leg !== last) {
      await hold();
      console.log('Leg', leg, q.objective, Math.round(dist), 'm', s.hp, 'HP');
      last = leg;
      visited.add(q.id);
      prev = p;
      progress = now;
      await press('g');
      lastTurn = now;
    }
    if (now - report > 5000) {
      console.log(s.frame, q.id, p.x.toFixed(1), p.z.toFixed(1), Math.round(dist), s.hp, s.prompt);
      report = now;
      if (Math.hypot(p.x - prev.x, p.z - prev.z) > 1) {
        progress = now;
        prev = p;
      } else if (now - progress > 8000) await press('Space');
    }
    const arc = Math.atan2(goal.x - p.x, goal.z - p.z) - s.yaw;
    const fight = q.kind === 'kill' && goal === q.waypoint && dist < 28;
    if (q.kind === 'kill' && goal === q.waypoint && dist < 34 && dist > 27)
      await capture(q.storyStep === 2 ? 'road' : 'breach');
    if (fight && s.hostile) {
      const near = Math.hypot(p.x - s.hostile.x, p.z - s.hostile.z);
      if (near < (url.includes('cls=ninja') ? 3 : 22)) {
        await hold('1');
        if (now - lastUse > 1500) {
          await press(s.hp < 65 ? 'q' : '2');
          lastUse = now;
        }
        await page.waitForTimeout(140);
        continue;
      }
    }
    if (goal === q.waypoint && (q.kind === 'talk' || q.kind === 'interact') && dist < 6.4) {
      await hold();
      if (now - lastUse > 800) {
        await press('f');
        lastUse = now;
      }
    } else if (s.turning || (Math.cos(arc) < 0.997 && dist > 1)) {
      await hold();
      if (now - lastTurn > 500 && !s.turning) {
        await press('g');
        lastTurn = now;
      }
    } else if (dist > 1) await hold('Shift', 'w');
    else await hold();
    await page.waitForTimeout(95);
  }
  assert.equal(visited.size, 7);
  const end = await page.evaluate(() =>
    JSON.parse(localStorage[Object.keys(localStorage).find((k) => k.startsWith('aeth.save.'))]),
  );
  assert.equal(end.campaignStep, 8);
  assert.equal(end.wardDecision, choice);
  assert.deepEqual(errors, []);
  await press('j');
  await page
    .locator('.ae-witness-record:visible')
    .getByText(choice === 'relief' ? 'The Names on the Wagon' : 'The Second Record')
    .waitFor({ timeout: 15000 });
  await capture('record');
  console.log('Campaign complete', choice, visited.size, end.campaignStep);
} finally {
  await browser.close();
}
