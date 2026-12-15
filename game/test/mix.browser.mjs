// Render real game voices through the WebAudio graph, including convolution,
// compression and output shaping. No sound card or OS mixer is involved.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, optimizeDeps: {noDiscovery:true}, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/src/audio/engine.js');
  const output = await page.evaluate(async () => {
    const { createEngine } = await import('/src/audio/engine.js');
    const { createSfx } = await import('/src/audio/sfx.js');
    const { createMusic } = await import('/src/audio/music.js');
    const { createAmbience } = await import('/src/audio/ambience.js');
    const result = {};
    for (const scene of ['warning','strike','crowd','danger','music','wind','muted','effectsOff','full']) {
      let seed = 719;
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const ac = new OfflineAudioContext(2, 48000 * 3, 48000);
      const e = createEngine();
      if (scene === 'muted') e.setVolumes({ master: 0 });
      if (scene === 'effectsOff') e.setVolumes({ sfx: 0 });
      if (scene === 'full') e.setVolumes({ master: 1, sfx: 1, music: 1, ambience: 1 });
      e.build(ac);
      const s = createSfx(e);
      const music = createMusic(e), amb = createAmbience(e);
      const score = ['music', 'full', 'muted'].includes(scene);
      if (score) { music.start(); music.setState('combat'); }
      if (['wind', 'full', 'muted'].includes(scene)) amb.setBiome('alpine');
      const listener = { x: 0, z: 0, heading: 0 };
      if (scene === 'strike') s.impact('fire', null, null, false, { mine: true });
      if (!['warning', 'strike', 'wind', 'music'].includes(scene)) {
        for (let i = 0; i < 8; i++) {
          const pos = { x: i - 4, z: 4 };
          s.cast('fire', pos, listener);
          s.impact('fire', pos, listener, true);
        }
        s.hurt(.25);
        s.stinger('phase');
      }
      if (!['strike', 'crowd', 'wind', 'music'].includes(scene)) s.warn(listener, listener, 1.5);
      const render = ac.startRendering();
      if (score) {
        // Advance the same lookahead scheduler on the offline timeline.
        for (let i = 0; i < 15; i++) {
          await ac.suspend(.01 + .2 * i);
          const resume = ac.resume();
          music._tick();
          await resume;
        }
      }
      const buffer = await render;
      // Measure the warning's first two notes in the presence of masking
      // voices, rather than requiring the entire mix to get louder.
      const analysis = new OfflineAudioContext(2, buffer.length, 48000);
      const src = analysis.createBufferSource(); src.buffer = buffer;
      const band = analysis.createBiquadFilter();
      band.type = 'bandpass'; band.frequency.value = 1150; band.Q.value = 4;
      src.connect(band); band.connect(analysis.destination); src.start();
      const filtered = await analysis.startRendering();
      let peak = 0, sum = 0, onset = 0, cue = 0;
      for (let ch = 0; ch < 2; ch++) {
        const mid = filtered.getChannelData(ch);
        const samples = buffer.getChannelData(ch);
        for (let i = 0; i < samples.length; i++) {
          const v = samples[i];
          peak = Math.max(peak, Math.abs(v));
          if (i < 72000) sum += v * v;
          if (i >= 4800 && i < 9600) cue += mid[i] ** 2;
          if (i < 12000) onset += v * v;
        }
      }
      const db = x => Math.round(100 * Math.log10(Math.max(x, 1e-12))) / 10;
      result[scene] = { peak, rmsDb: db(sum / 144000), onsetDb: db(onset / 24000), cueDb: db(cue / 9600) };
      music.stop(); amb.dispose(); s.dispose();
    }
    return result;
  });
  console.table(output);
  for (const row of Object.values(output)) assert.ok(Number.isFinite(row.peak) && row.peak < .89);
  for (const key of ['muted','effectsOff']) assert.ok(output[key].peak < .00001);
  assert.ok(output.warning.onsetDb >= output.strike.onsetDb - 9, 'dodge cue must speak early');
  for (const key of ['music','wind','strike']) assert.ok(output[key].peak > .001);
  assert.ok(output.danger.cueDb > output.crowd.cueDb + 3, 'warning band must clear the crowd by 3 dB');
} finally {
  await browser?.close();
  await server.close();
}
