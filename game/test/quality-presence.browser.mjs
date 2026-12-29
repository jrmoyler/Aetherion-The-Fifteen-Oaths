/** node game/test/quality-presence.browser.mjs [low|medium|high|ultra] [oath-04] [look|context]
 * One tier, one realm and one part a run keeps each piece short in software rendering; without arguments, all four tiers at home.
 * Plays the real client offline, stops its clock, then looks at each key thing: it must be in the scene, and hiding it
 * must change the picture. AETHERION_CAPTURES may name a directory for the views. Says nothing about frame rate. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { OATH_BY_ID } from '../../shared/oaths.js';
const tiers = process.argv[2] ? [process.argv[2]] : ['low', 'medium', 'high', 'ultra'], oath = process.argv[3] ?? 'oath-04', part = process.argv[4] ?? 'all';
const server = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] } } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const tier of tiers) {
    const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errors = []; page.setDefaultTimeout(240000);
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?offline=1&q=${tier}&oath=${oath}&cls=ninja&name=Rowan&cinematic=0&nointro=1&time=15`);
    await page.waitForFunction(() => Boolean(window.__aetherion?.dispose));
    // Everyone nearby has a body and has finished arriving.
    await page.waitForFunction(() => { let n = 0, ready = true; window.__aetherion.actors.forEach((a) => { if (a.kind !== 'npc' || a.dist > 60) return; n++; ready &&= a.fade === 1 && Boolean(a.bodyUrl); }); return n && ready; });
    if (part !== 'context') {
    await page.evaluate(() => { const c = window.__aetherion, at = c.actors.player.position.clone(); c.vfx.play('zone:fire', { pos: at, target: at, radius: 4, ant: .4, duration: 60 }); c.bus.emit('net:ev', { type: 'cast', src: 'presence', slot: 1, ability: 'world/meteor', element: 'fire', shape: 'zone', telegraph: true, castTime: 600, radius: 5, dir: { x: 0, z: 1 }, aim: { x: at.x + 14, y: at.y, z: at.z } }); window.castAt = c.clock.time; });
    await page.waitForFunction(() => window.__aetherion.clock.time > window.castAt + .7);
    const report = await page.evaluate(async ({ center }) => {
      const c = window.__aetherion, { heightAt } = c.world, [cx, cz] = center;
      c.renderer.setAnimationLoop(null);
      const { scene, camera, renderer, postprocessing: post } = c, gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, home = c.actors.player.position.clone(), rows = [], shots = {};
      const picture = () => { post.passes.grade.uniforms.time.value = 0; post.render(0, c.vfx?.renderPasses); const px = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const drawn = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      const look = (at, from) => { camera.position.set(at.x + from[0], Math.max(heightAt(at.x + from[0], at.z + from[2]) + 1, at.y + from[1]), at.z + from[2]); camera.lookAt(at.x, at.y + (from[3] ?? 1), at.z); camera.updateMatrixWorld(); };
      /** Fraction of the picture that changes when `objects` go, and whether the scene holds them at all. */
      const probe = (name, objects, least) => {
        objects = objects.filter(Boolean); const here = objects.length > 0 && objects.some(drawn); if (!here) { rows.push({ name, here, share: 0, least }); return; }
        const full = picture(); shots[name] = renderer.domElement.toDataURL('image/jpeg', .85).split(',')[1];
        const seen = objects.map((o) => o.visible), shadow = renderer.shadowMap.autoUpdate; objects.forEach((o) => { o.visible = false; }); const bare = picture(); objects.forEach((o, i) => { o.visible = seen[i]; }); renderer.shadowMap.autoUpdate = shadow;
        let changed = 0; for (let i = 0; i < full.length; i += 4) if (Math.abs(full[i] - bare[i]) + Math.abs(full[i + 1] - bare[i + 1]) + Math.abs(full[i + 2] - bare[i + 2]) > 24) changed++;
        rows.push({ name, here, share: changed / (W * H), least });
      };
      // A body outside the picture is left out on purpose.
camera.updateMatrixWorld(); const ahead = (a) => { const p = a.position.clone().applyMatrix4(camera.matrixWorldInverse), d = -p.z; p.applyMatrix4(camera.projectionMatrix); return d > 2 && Math.abs(p.x) < .95 && Math.abs(p.y) < .95; };
      const people = []; c.actors.forEach((a) => people.push(a)); people.sort((a, b) => a.dist - b.dist);
      const hidden = people.filter((a) => a !== c.actors.player && a.dist < 60 && ahead(a) && !(a.visible && a.body?.root.visible)).map((a) => a.name);
      look(home, [2.2, 2, 3.6]); probe('hero', [c.actors.player.body.root], .01);
      const npc = people.find((a) => a.kind === 'npc'); if (npc) { look(npc.position, [1.6, 1.8, 3.4]); probe('resident', [npc.body?.root], .01); }
      const mob = people.find((a) => a.kind === 'mob' && a.bodyUrl); if (mob) { mob.body.setVisible(true); look(mob.position, [3, 2, 5]);
        // It has not been in the picture yet. In play its shaders arrive a few frames later; here the frames are drawn by hand.
        for (let i = 0; i < 100 && c.render.gate.held !== window.heldBefore; i++) { window.heldBefore = c.render.gate.held; picture(); c.render.gate.flush(); await new Promise((r) => setTimeout(r, 20)); }
        probe('creature', [mob.body?.root], .005); }
      const centre = { x: cx, y: heightAt(cx, cz), z: cz };
      // The way to the next task, wherever it is.
      const beacon = scene.getObjectByName('Tracked covenant destination'); if (beacon?.visible) { look(beacon.position, [4, 3, 7]); probe('objective', [beacon], .0015); }
      const city = c.world.architecture.children.find((o) => o.visible && Math.hypot(o.position.x - cx, o.position.z - cz) < 5) ?? c.world.architecture.children.find((o) => o.visible);
      look(centre, [70, 26, -90, 4]); probe('city', [city], .12);
      // A spell and an enemy's marked ground, half way through.
      const at = { x: home.x, y: home.y, z: home.z }; look(at, [3.5, 4, 6, .4]); probe('spell', scene.children.filter((o) => o.name === 'CombatEffect:zone:fire'), .004);
      look({ x: at.x + 14, y: at.y, z: at.z }, [5, 5, 9, 0]); probe('marked ground', scene.children.filter((o) => o.name === 'area-windup'), .05);
      const water = scene.getObjectByName('Sea'), pool = scene.getObjectByName('Marsh pool');
      let shore = null; for (let r = 60; r < 900 && !shore; r += 20) for (let k = 0; k < 24 && !shore; k++) { const x = cx + Math.cos(k / 24 * 6.283) * r, z = cz + Math.sin(k / 24 * 6.283) * r; if (heightAt(x, z) < -2 && heightAt(x + 14, z) < -1.5) shore = { x, y: 0, z }; }
      if (shore) {
        c.world.focus(shore.x, shore.z); while (c.world.stats().pending) await c.world.ready(shore.x, shore.z); look(shore, [10, 6, 16, 0]); c.world.update(.01);
        for (const sheet of [water, pool]) if (sheet) sheet.position.x = Math.round(camera.position.x), sheet.position.z = Math.round(camera.position.z);
        water.visible = true; probe('water', [water, pool], .1);
      }
      const marks = scene.children.filter((o) => /^Landmarks /.test(o.name) && o.children.length);
      return { rows, hidden, shots, stats: c.world.stats(), landmarks: marks.map((m) => `${m.name}: ${m.children.length}`), field: [post.field.x, post.field.y], canvas: [W, H] };
    }, { center: OATH_BY_ID[oath].center });
    if (process.env.AETHERION_CAPTURES) for (const [name, data] of Object.entries(report.shots)) writeFileSync(`${process.env.AETHERION_CAPTURES}/${tier}-${name}.jpg`, Buffer.from(data, 'base64'));
    console.log(tier, oath, `${report.field.join('x')} on ${report.canvas.join('x')}`, report.rows.map((r) => `${r.name} ${(r.share * 100).toFixed(2)}%`).join(', '), report.landmarks.join('; '));
    assert.deepEqual(report.hidden, [], `${tier}: figures within 60 m are not drawn`);
    for (const name of ['hero', 'resident', 'city', 'spell', 'marked ground']) assert.ok(report.rows.some((r) => r.name === name), `${tier}: no ${name} to look at`);
    for (const r of report.rows) assert.ok(r.here && r.share >= r.least, `${tier}: ${r.name} covers ${(r.share * 100).toFixed(3)}% of its own close-up, expected ${r.least * 100}%`);
    }
    if (part !== 'look') {
    // The graphics card is taken away and given back: the same view must come back with the same light.
    const restored = await page.evaluate(async () => {
      const c = window.__aetherion; c.renderer.setAnimationLoop(null); const gl = c.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, post = c.postprocessing;
      const picture = () => { post.passes.grade.uniforms.time.value = 0; post.render(0, c.vfx?.renderPasses); const px = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
      const p = c.actors.player.position; c.camera.position.set(p.x + 30, p.y + 14, p.z + 42); c.camera.lookAt(p.x, p.y + 5, p.z); c.camera.updateMatrixWorld();
      const settle = () => { c.world.update(.01); c.render.setTimeOfDay(15); };
      settle(); picture(); const first = picture(), shots = { before: c.canvas.toDataURL('image/jpeg', .85).split(',')[1] }, ext = gl.getExtension('WEBGL_lose_context'), wait = (name) => new Promise((done) => c.canvas.addEventListener(name, () => setTimeout(done, 0), { once: true }));
      let gone = wait('webglcontextlost'); ext.loseContext(); await gone; await new Promise((r) => setTimeout(r, 50)); gone = wait('webglcontextrestored'); ext.restoreContext(); await gone;
      settle(); picture(); const second = picture(); shots.after = c.canvas.toDataURL('image/jpeg', .85).split(',')[1]; let off = 0, a = 0, b = 0;
      for (let i = 0; i < first.length; i += 4) { const d = Math.abs(first[i] - second[i]) + Math.abs(first[i + 1] - second[i + 1]) + Math.abs(first[i + 2] - second[i + 2]); if (d > 36) off++; a += first[i + 1]; b += second[i + 1]; }
      return { off: off / (W * H), light: b / a, shots };
    });
    if (process.env.AETHERION_CAPTURES) for (const [name, data] of Object.entries(restored.shots)) writeFileSync(`${process.env.AETHERION_CAPTURES}/${tier}-context-${name}.jpg`, Buffer.from(data, 'base64'));
    delete restored.shots; console.log(tier, 'after a lost context', JSON.stringify(restored));
    assert.ok(restored.off < .06 && Math.abs(restored.light - 1) < .05, `${tier}: the picture did not come back: ${JSON.stringify(restored)}`);
    }
    assert.deepEqual(errors.filter((e) => !/context (was )?lost|CONTEXT_LOST/i.test(e)), []);
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
