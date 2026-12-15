/** Run against a production game build. Optionally set AETHERION_SCREENSHOT to a .jpg path. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await preview({ root, preview:{host:'127.0.0.1',port:0} });
let browser;
try {
  browser = await chromium.launch({ executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args:['--no-sandbox','--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({viewport:{width:1200,height:720}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type()==='error' || /\[combat\] cast failed|\[fx\] cast/.test(m.text())) errors.push(m.text()); });
  page.on('response', r => { if (r.status()>=400) errors.push(r.status()+' '+r.url()); });
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?offline=1&q=low&oath=oath-01&cls=sorcerer&name=KilnMage&cinematic=0&nointro=1&time=15');
  await page.waitForFunction(() => !!window.__aetherion?.dispose,null,{timeout:180000});
  const slots = ['mechanics/stance/crown-of-the-first-ember','foundry/mantle-of-kilns'];
  await page.evaluate(ids => {
    const c = window.__aetherion;
    c.actors.orbit.intro = null;
    window.casts = [];
    c.bus.on('net:ev', e => { if (e.type==='cast' && !e.castTime) window.casts.push(e.ability); });
    c.net.send({ t:'loadout', ids:[...ids, ...c.combat.hotbar.slice(3).map(a=>a.id)] });
  },slots);
  await page.waitForFunction(ids => ids.every((id,i)=>window.__aetherion.combat.hotbar[i+1].id===id), slots, {timeout:60000});
  await page.mouse.move(600,310);
  for (const [index,id] of slots.entries()) {
    await page.keyboard.press('Digit'+(index+2));
    await page.waitForFunction(id => window.casts.includes(id) && window.__aetherion.scene.getObjectByName('Matrix:'+id)?.visible,
      id, {timeout:120000});
  }
  const summary = await page.evaluate(ids => {
    const c = window.__aetherion;
    const visibility = ids.map(id=>{
      const mesh = c.scene.getObjectByName('Matrix:'+id);
      if (!mesh) return false;
      const attribute = mesh.geometry.attributes.position;
      const v = c.camera.position.clone();
      for (let i=0;i<attribute.count;i++) {
        v.fromBufferAttribute(attribute,i).applyMatrix4(mesh.matrixWorld).project(c.camera);
        if (Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<1) return true;
      }
      return false;
    });
    return {citizens:c.citizens.stats().active, world:c.render.realmSky.state.world,
      weather:c.render.weather.kind, casts:window.casts, visibility, frames:c.clock.frame};
  },slots);
  console.log(JSON.stringify({summary,errors}));
  if (process.env.AETHERION_SCREENSHOT) {
    await page.evaluate(()=>window.__aetherion.renderer.setAnimationLoop(null));
    await page.screenshot({path:process.env.AETHERION_SCREENSHOT,timeout:90000});
  }
  assert.equal(summary.world,'volcano');
  assert.equal(summary.weather,'ash');
  assert.ok(summary.citizens>0 && summary.visibility.every(Boolean));
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
