// Contact sheets of everyday combat effects, one row per element.
//   node qa/combat-fx-sheet.mjs OUTDIR [element,element…]
// `oaths` sheets show what each Oath strikes with and throws, `foes` what a creature's blow does; `attack` sheets show swing, wind-up, bolt and a normal hit; `payoff` sheets show crit, kill, dodge and heal.
// Same requirements and caveats as qa/ultimates-sheet.mjs. Q, NIGHT, CALM=1, FLASH=0..1, PORT, SCALE, FAR=1 (play distance), ONLY=attack|payoff|dodge|oaths|foes, PALE=1 (white paving).
// ONLY=kits casts every technique of the kits whose id contains one of the given words (`oath-09-ninja`), KIT=ids casts just those.
// ONLY=finales casts from slot five: SHAPE=zone|line|self|summon|projectile, WIDE=1 (from the side), CUT=seconds (broken off).
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const [out = '.', only = ''] = process.argv.slice(2), env = process.env;
const ELEMENTS = ['fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech'].filter((e) => !only || only.split(',').includes(e));
const TIMES = (process.env.TIMES ?? '.2,.6,1,1.6,2.4').split(',').map(Number);
const SETS = {
  oaths: [['strike .12 / .2 / .32', 'strike', [.12, .2, .32]], ['closer .22', 'closer', [.22]], ['shot .06 / .13 / .21', 'shot', [.06, .13, .21]]],
  foes: [['zone .12 / .3 / .6', 'erupt', [.12, .3, .6]], ['lane .3', 'lane', [.3]], ['spit .12 / .25', 'spit', [.12, .25]]],
  attack: [['swing .22s', 'melee', [.22]], ['wind-up .55s', 'windup', [.55]], ['bolt .12s', 'bolt', [.12]], ['hit .05s / .18s / .9s', 'hit', [.05, .18, .9]]],
  dodge: [['dodge .1s / .2s / .35s', 'dodge', [.1, .2, .35]]],
  payoff: [['crit .05s / .2s', 'crit', [.05, .2]], ['kill .1s / .35s', 'kill', [.1, .35]], ['dodge .22s', 'dodge', [.22]], ['heal .45s', 'heal', [.45]]],
};
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: env.CHROMIUM || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 340, height: 260 } }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); });
  const qs = new URLSearchParams({ q: env.Q ?? 'high', night: env.NIGHT ?? '', calm: env.CALM ?? '', flash: env.FLASH ?? '1', k: env.SCALE ?? 1, far: env.FAR ?? '', pale: env.PALE ?? '' });
  await page.goto(`http://localhost:${env.PORT ?? 5397}/qa/combat-fx-stage.html?${qs}`); await page.waitForFunction('window.__done === true', null, { timeout: 120000 });
  if (env.ONLY === 'kits') {
    const { KITS, ABILITY_BY_ID } = await import('../../shared/abilities.js'), seen = new Set();
    const jobs = env.KIT ? env.KIT.split(',').map((id) => ({ id, cls: 'sorcerer', label: id })) : Object.entries(KITS).flatMap(([oath, k]) => ['ninja', 'sorcerer'].flatMap((cls) => k[cls].map((a) => ({ id: a.id, cls, label: `${oath}-${cls}  ${ABILITY_BY_ID[a.id].name} (${a.id})` })))).filter((j) => !only || only.split(',').some((w) => j.label.includes(w))).filter((j) => !seen.has(j.id) && seen.add(j.id));
    for (let i = 0; i < jobs.length; i += 6) {
      const url = await page.evaluate(async ({ jobs, times }) => { const rows = []; for (const j of jobs) rows.push({ label: j.label, frames: await window.__tech({ ...j, times }) }); return window.__sheet(rows, times.map((t) => `${t}s`)); }, { jobs: jobs.slice(i, i + 6), times: TIMES });
      const file = `${out}/kits${env.PALE ? '-pale' : ''}-${1 + i / 6}.jpg`; writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file);
    }
    if (errors.length) console.log('PAGE ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n'));
    process.exitCode = 0;
  } else if (env.ONLY === 'finales') {
    const times = (env.TIMES ?? '.6,1.1,1.3,1.75,2.25,5.2').split(',').map(Number);
    for (let i = 0; i < ELEMENTS.length; i += 5) {
      const url = await page.evaluate(async ({ els, times, o }) => { const rows = []; for (const el of els) rows.push({ label: el, frames: await window.__finale({ el, times, ...o }) }); return window.__sheet(rows, times.map((t) => `${t}s`)); }, { els: ELEMENTS.slice(i, i + 5), times, o: { shape: env.SHAPE ?? 'zone', wide: env.WIDE === '1', cut: +(env.CUT ?? 0) } });
      const file = `${out}/finales-${env.SHAPE ?? 'zone'}${env.PALE ? '-pale' : ''}${env.WIDE ? '-wide' : ''}-${1 + i / 5}.jpg`; writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file);
    }
    if (errors.length) console.log('PAGE ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n'));
  } else for (const [set, cols] of Object.entries(SETS)) if ((!env.ONLY && !['dodge', 'oaths', 'foes'].includes(set)) || env.ONLY === set) for (let i = 0; i < ELEMENTS.length; i += 5) {
    const url = await page.evaluate(({ els, cols }) => window.__sheet(els.map((el) => ({ label: el, frames: cols.flatMap(([, act, times]) => window.__shoot({ act, el, times })) })), cols.flatMap(([h, , t]) => t.map((_, k) => k ? '' : h))), { els: ELEMENTS.slice(i, i + 5), cols });
    const file = `${out}/combat-${set}${env.Q ? `-${env.Q}` : ''}${env.NIGHT ? '-night' : ''}${env.FAR ? '-far' : ''}-${1 + i / 5}.jpg`, buf = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(file, buf); console.log(file, buf.length);
  }
  if (!['kits', 'finales'].includes(env.ONLY)) console.log(JSON.stringify({ peak: await page.evaluate(() => window.__peak), crowd: await page.evaluate(() => window.__crowd()) }));
  if (errors.length && env.ONLY !== 'kits') console.log('PAGE ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n'));
} finally { await browser.close(); }
