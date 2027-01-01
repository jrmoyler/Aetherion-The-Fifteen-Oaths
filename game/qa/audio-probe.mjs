// Nobody can listen in CI, so measure instead. Renders every procedural sound alone through the real engine graph
// (OfflineAudioContext, default volumes) and prints loudness, peak, brightness, harsh share and length.
//   node qa/audio-probe.mjs [OUT.json]      env PLAYWRIGHT_CHROMIUM_EXECUTABLE
// low / body / click = share of the energy under 160 Hz, between, and over 2.5 kHz in the first 60 ms of the sound: a blow needs all three.
// Last it prints how far the music goes down, and how fast, under one heavy blow and under a flurry.
// loud = loudest 100 ms, A-weighted approximation (dBFS). harsh = share of energy in 2.5–6 kHz. same = spread between takes (dB).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, logLevel: 'error', optimizeDeps: { noDiscovery: true }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/audio/engine.js`);
  const rows = await page.evaluate(async () => {
    const { createEngine } = await import('/src/audio/engine.js'), { createSfx } = await import('/src/audio/sfx.js');
    const { createAmbience, BIOME_BEDS } = await import('/src/audio/ambience.js'), { createMusic } = await import('/src/audio/music.js');
    await import('/src/audio/weapon-voice.js');
    const RATE = 48000, out = [];
    const db = x => +(10 * Math.log10(Math.max(x, 1e-12))).toFixed(1);
    async function weighted(buffer) { // A-weighting by its two dominant slopes: 12 dB/oct below ~500 Hz, soft roll above 12 kHz
      const ac = new OfflineAudioContext(1, buffer.length, RATE), s = ac.createBufferSource(); s.buffer = buffer;
      const h1 = ac.createBiquadFilter(), h2 = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
      h1.type = 'highpass'; h1.frequency.value = 110; h1.Q.value = .5; h2.type = 'highpass'; h2.frequency.value = 420; h2.Q.value = .35; lp.type = 'lowpass'; lp.frequency.value = 12000;
      s.connect(h1); h1.connect(h2); h2.connect(lp); lp.connect(ac.destination); s.start(); return (await ac.startRendering()).getChannelData(0);
    }
    function spectrum(d, at) { // 4096-point DFT energy in log bands via Goertzel
      const N = 4096, bands = []; let total = 0, cent = 0, harsh = 0;
      for (let f = 50; f < 16000; f *= 1.122) {
        const w = 2 * Math.PI * f / RATE, c = 2 * Math.cos(w); let s1 = 0, s2 = 0;
        for (let i = 0; i < N; i++) { const s0 = (d[at + i] ?? 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / N)) + c * s1 - s2; s2 = s1; s1 = s0; }
        const p = (s1 * s1 + s2 * s2 - c * s1 * s2) * f; bands.push(p); total += p; cent += p * Math.log2(f); if (f > 2500 && f < 6000) harsh += p;
      }
      return { centroid: total ? Math.round(2 ** (cent / total)) : 0, harsh: total ? +(harsh / total).toFixed(2) : 0 };
    }
    function layers(d) { // one-pole splits are enough to see whether a layer is there at all
      let i0 = 0; while (i0 < d.length && Math.abs(d[i0]) < 2e-4) i0++;
      const kl = 1 - Math.exp(-2 * Math.PI * 160 / RATE), kh = 1 - Math.exp(-2 * Math.PI * 2500 / RATE); let l1 = 0, l2 = 0, h1 = 0, h2 = 0, low = 0, body = 0, click = 0;
      for (let i = i0; i < i0 + RATE * .06; i++) { const x = d[i] ?? 0; l1 += kl * (x - l1); l2 += kl * (l1 - l2); h1 += kh * (x - h1); h2 += kh * (h1 - h2); low += l2 * l2; click += (x - h2) ** 2; body += (h2 - l2) ** 2; }
      const sum = low + body + click || 1; return { low: +(low / sum).toFixed(2), body: +(body / sum).toFixed(2), click: +(click / sum).toFixed(2) };
    }
    async function render(name, group, fn, seconds = 3.2, takes = 3) {
      const loudness = []; let row = null;
      for (let take = 0; take < takes; take++) {
        let seed = 719 + take * 7919; Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const ac = new OfflineAudioContext(2, RATE * seconds, RATE), E = createEngine(); E.build(ac);
        const sfx = createSfx(E);
        try { sfx.impact('__warm', null, null, false, { weapon: 'blade' }); sfx.dispose(); await new Promise(r => setTimeout(r, take ? 0 : 20)); } catch { /* old builds */ }
        const stop = await fn({ E, sfx, ac });
        const buffer = await ac.startRendering(); stop?.();
        const raw = buffer.getChannelData(0), other = buffer.getChannelData(1), a = await weighted(buffer), W = 4800;
        let best = 0, at = 0, peak = 0, last = 0, sum = 0;
        for (let i = 0; i + W <= a.length; i += 960) { let e = 0; for (let k = 0; k < W; k++) e += a[i + k] ** 2; e /= W; sum += e; if (e > best) { best = e; at = i; } if (e > 1e-6) last = i + W; }
        for (let i = 0; i < raw.length; i++) peak = Math.max(peak, Math.abs(raw[i]), Math.abs(other[i]));
        loudness.push(db(best));
        if (!take) row = { group, name, loud: db(best), mean: db(sum / (a.length / 960)), peak: +(20 * Math.log10(Math.max(peak, 1e-6))).toFixed(1), ...spectrum(raw, at), ...layers(raw), ms: Math.round(last / 48) };
      }
      row.same = +(Math.max(...loudness) - Math.min(...loudness)).toFixed(1); out.push(row);
    }
    const one = f => ({ sfx }) => { f(sfx); };
    for (const s of ['stone', 'sand', 'snow', 'water', 'earth', 'grass', 'wood', 'metal']) await render(s, 'foot', one(x => x.footstep(s, 1)), 1);
    for (const m of ['jump', 'dodge', 'land', 'landHard', 'glideOpen', 'glideClose', 'mount', 'perfectDodge', 'stepIn', 'splash']) await render(m, 'move', one(x => x.move?.(m)), 2);
    for (const u of ['hover', 'click', 'open', 'close', 'confirm', 'error', 'chat', 'target', 'quest', 'questDone', 'levelup', 'region', 'death', 'travel']) await render(u, 'ui', one(x => x.ui(u)), 4, 1);
    for (const r of ['common', 'rare', 'epic', 'legendary']) await render(`loot ${r}`, 'ui', one(x => x.loot(r)), 4, 1);
    for (const g of ['riftOpen', 'riftStart', 'riftWave', 'riftClear', 'riftFail', 'mastery', 'phase']) await render(g, 'stinger', one(x => x.stinger(g)), 4, 1);
    for (const el of ['fire', 'frost', 'storm', 'water', 'earth', 'wind', 'nature', 'poison', 'light', 'cosmic', 'shadow', 'blood', 'arcane', 'time', 'tech', 'basic_ninja', 'basic_sorcerer']) await render(el, 'cast', one(x => x.cast(el)), 2);
    for (const w of ['blade', 'blunt', 'pierce', 'arrow', 'shot', 'whip', 'arcane']) await render(`${w}`, 'hit', one(x => x.impact('frost', null, null, false, { mine: true, weapon: w })), 1.5);
    for (const tier of ['light', 'heavy', 'finisher']) await render(`blade ${tier}`, 'hit', one(x => x.impact('frost', null, null, false, { mine: true, weapon: 'blade', tier })), 1.5);
    await render('blade crit', 'hit', one(x => x.impact('frost', null, null, true, { mine: true, weapon: 'blade' })), 1.5);
    await render('blocked', 'hit', one(x => x.impact('frost', null, null, false, { mine: true, block: true })), 1.5);
    await render('kill', 'hit', one(x => x.kill('frost', null, null, { mine: true })), 2); await render('kill boss', 'hit', one(x => x.kill('frost', null, null, { mine: true, big: true })), 3);
    await render('hurt 10%', 'me', one(x => x.hurt(.1)), 1.5); await render('hurt 40%', 'me', one(x => x.hurt(.4, true)), 1.5); await render('heartbeat', 'me', one(x => x.heartbeat(.8)), 1.5);
    await render('warn', 'me', one(x => x.warn(null, null, 1)), 2); await render('roar', 'me', one(x => x.roar(null, null)), 2.5); await render('heal', 'me', one(x => x.heal(null, null)), 2); await render('interrupt', 'me', one(x => x.interrupt()), 1.5); await render('combo', 'me', one(x => x.combo(5)), 1.5);
    for (const el of ['fire', 'earth', 'frost']) await render(`blast ${el}`, 'hit', one(x => x.blast?.(el, null, null, 5)), 2.5);
    await render('giant near', 'me', one(x => x.giant?.(null, null, .9)), 8, 1); await render('murmur', 'me', one(x => x.mumble?.('I have walked that road. It is mostly road.')), 2);
    for (const b of Object.keys(BIOME_BEDS ?? { alpine: 1, title: 1 })) await render(b, 'ambience', ({ E }) => { const amb = createAmbience(E); amb.setBiome(b); return () => amb.dispose(); }, 8, 1);
    for (const st of ['explore', 'combat']) await render(st, 'music', async ({ E, ac }) => {
      const m = createMusic(E); m.setProfile('oath-01'); m.start(); m.setState(st);
      for (let i = 0; i < 38; i++) ac.suspend(.01 + .2 * i).then(() => { m._tick(); ac.resume(); }); return () => m.stop();
    }, 8, 1);
    // The duck, measured on a steady tone in the music's place.
    const duck = async (name, hits) => {
      const ac = new OfflineAudioContext(1, RATE * 3, RATE), E = createEngine(); E.build(ac); if (!E.hitDuck) return;
      const o = ac.createOscillator(), tap = ac.createGain(); o.frequency.value = 1000; o.connect(E.musicDuck); E.musicDuck.disconnect(); E.musicDuck.connect(tap); tap.connect(ac.destination); o.start();
      for (const t of hits) ac.suspend(t).then(() => { E.hitDuck(); ac.resume(); });
      const d = (await ac.startRendering()).getChannelData(0), env = []; for (let i = 0; i + 480 <= d.length; i += 480) { let p = 0; for (let k = 0; k < 480; k++) p = Math.max(p, Math.abs(d[i + k])); env.push(p); }
      const ref = env[5], floor = Math.min(...env), from = env.findIndex((v, i) => i > 9 && v < ref * .99), at = env.findIndex((v) => v <= floor * 1.02), back = env.findLastIndex((v) => v < ref * .98), swings = env.slice(at, back).filter((v, i, a) => i && v < ref * .8 && a[i - 1] >= ref * .8).length;
      out.push({ group: 'duck', name, text: `${(20 * Math.log10(floor / ref)).toFixed(1)} dB, down in ${(at - from) * 10} ms, back after ${(back - at) * 10} ms, dips again ${swings}x` });
    };
    await duck('one blow', [.2]); await duck('flurry', [.2, .45, .7, .95, 1.2, 1.45]);
    return out;
  });
  console.log('group     name             loud   mean   peak  centroid harsh   ms  same   low  body click');
  for (const r of rows) console.log(r.text ? `${r.group}      ${r.name}: ${r.text}` : [r.group.padEnd(9), r.name.padEnd(15), String(r.loud).padStart(6), String(r.mean).padStart(6), String(r.peak).padStart(6), String(r.centroid).padStart(7), String(r.harsh).padStart(6), String(r.ms).padStart(6), String(r.same).padStart(5), ...[r.low, r.body, r.click].map((v) => String(v).padStart(5))].join(' '));
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(rows, null, 1));
} finally { await browser?.close(); await server.close(); }
