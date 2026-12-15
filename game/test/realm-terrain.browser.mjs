/** Built client, real offline spawn parameter and terrain, with no synthetic collisions.
 * AETHERION_CAPTURES may point to an existing directory for screenshots. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await preview({root,preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args:['--no-sandbox','--enable-unsafe-swiftshader']});
  for (const [world, oath, spawn, pitch] of [['marsh','08','-530,-422',.83],['volcano','01','-1860,350',.38]]) {
    const page = await browser.newPage({viewport:{width:1000,height:660}});
    const errors = [];
    page.on('pageerror',e=>{ console.error(e.message); errors.push(e.message); });
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
    page.on('response',r=>{ if(r.status()>=400) errors.push(r.status()+' '+r.url()); });
    const url = new URL('http://127.0.0.1:'+server.httpServer.address().port);
    url.search = new URLSearchParams({offline:'1',q:'low',oath:'oath-'+oath,cls:'ninja',
      name:'Rover',cinematic:'0',nointro:'1',time:'11',spawn});
    console.log('Loading',world);
    await page.goto(url.href);
    await page.waitForFunction(()=>!!window.__aetherion?.dispose || document.querySelector('section[role=alert],.ae-fatal'),null,{timeout:180000});
    if (!await page.evaluate(()=>!!window.__aetherion?.dispose)) throw Error(JSON.stringify(errors) + await page.locator('body').innerText());
    await page.evaluate(pitch=>{
      const {actors} = window.__aetherion;
      Object.assign(actors.orbit, {intro:null,pitch,yaw:0,dist:5,curDist:5});
    },pitch);
    await page.waitForFunction(()=>window.__aetherion.clock.time>.56,null,{timeout:120000});
    const stats = await page.evaluate(()=>{
      const c=window.__aetherion;
      return {world:c.render.realmSky.state.world, alive:c.actors.player.alive, hp:c.net.you.hp, elapsed:c.clock.time, weather:c.render.weather, player:c.actors.player.position,
        swimming:c.actors.player.controller.swimming, cameraY:c.camera.position.y,
        ...c.aquatic.stats(), ...c.elementalWeather.stats()};
    });
    console.log(JSON.stringify({stats,errors}));
    if (process.env.AETHERION_CAPTURES) {
      await page.evaluate(()=>window.__aetherion.renderer.setAnimationLoop(null));
      await page.screenshot({path:process.env.AETHERION_CAPTURES+'/'+world+'.jpg',timeout:90000});
    }
    assert.deepEqual(errors,[]);
    assert.equal(stats.world,world);
    assert.ok(stats.alive && stats.hp>0);
    if (world==='marsh') {
      assert.ok(stats.swimming && stats.cameraY>3.4);
      assert.ok(stats.tetras && stats.discus && stats.gardens && stats.ripples);
    } else {
      assert.ok(!stats.swimming && !stats.schools && stats.vents && stats.sparks);
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
