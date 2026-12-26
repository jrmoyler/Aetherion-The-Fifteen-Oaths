// Run after the production build. Use only throwaway offline saves in a new browser context.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { DISTRICTS } from '../../shared/districts.js';
import { wards } from '../../shared/ward-plan.js';
import { roadYaw } from '../../shared/road-approaches.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const server=await preview({root,preview:{port:0,host:'127.0.0.1'}});
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1000,height:700}});
  const errors=[];
  page.on('pageerror',e=>{ errors.push(e.message); console.error(e.message); });
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  const site=DISTRICTS[8], yaw=roadYaw(site);
  const position=[site.x+Math.sin(yaw)*9,site.z+Math.cos(yaw)*9];
  const base='http://127.0.0.1:'+server.httpServer.address().port;
  const url=base+'/?offline=1&name=Wayfarer&oath=oath-15&cls=ninja&bots=0&nointro=1&cinematic=0&q=low&spawn='+position;
  const capture=async name=>{if(process.env.ROADS_CAPTURE) await page.screenshot({path:process.env.ROADS_CAPTURE+'/'+name+'.png'});};
  page.setDefaultTimeout(180000);
  await page.goto(url);
  await page.waitForFunction(()=>window.__aetherion?.dispose && !!window.__aetherion?.net?.you?.districts?.visits?.[9]);
  console.log('Reached Axis Deep');
  await page.evaluate(yaw=>{
    const orbit=window.__aetherion.actors.orbit;
    orbit.intro=null;orbit.yaw=yaw+Math.PI;orbit.pitch=.13;
  },yaw);
  await page.waitForFunction(()=>!!window.__aetherion.scene.getObjectByName('District 09 · Axis Deep'));
  await page.waitForTimeout(2500);
  await capture('arrival');
  await page.keyboard.press('KeyJ');
  await page.locator('[data-road="roads"]').click();
  await page.locator('[data-road="site-9"]').click();
  await page.locator('[data-road="keep"]').waitFor({state:'visible'});
  await capture('journal');
  await page.locator('[data-road="keep"]').click();
  await page.waitForFunction(()=>window.__aetherion.net.you.districts.visits[9].choice==='keep');
  console.log('Choice recorded');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(600);
  await capture('portrait');
  assert.ok(await page.locator('.ae-roads__pages').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.locator('[data-road="index"]').click();
  await page.locator('[data-road="Trials"]').click();
  assert.equal(await page.locator('[data-road^="trial-"]').count(),32);
  await page.locator('[data-road="trial-9"]').click();
  await page.locator('[data-road="start"]').click();
  await page.locator('.ae-clock').waitFor({state:'visible'});
  await page.waitForFunction(()=>window.__aetherion.scene.getObjectByName('All Roads · time trial')!==undefined);
  await capture('race');
  for (const [width,height] of [[390,844],[844,390],[1000,700],[1280,720]]) {
    await page.setViewportSize({width,height});
    const fits=await page.locator('.ae-clock').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0 && r.left>=0 && r.right<=innerWidth && el.scrollWidth<=el.clientWidth+1 &&
        [...document.querySelectorAll('.ae-minimap,.ae-unit--player')].every(other=>{
          const b=other.getBoundingClientRect();
          return !b.width || r.left>=b.right || r.right<=b.left || r.top>=b.bottom || r.bottom<=b.top;
        });
    });
    assert.ok(fits,'race clock must clear the map and player vitals at '+width);
  }
  await page.setViewportSize({width:390,height:844});
  await page.keyboard.press('KeyJ');
  await page.locator('[data-road="roads"]').click();
  await page.locator('[data-road="active"]').click();
  await page.locator('[data-road="quit"]').click();
  await page.waitForFunction(()=>!window.__aetherion.net.you.districts.trial &&
    !window.__aetherion.scene.getObjectByName('All Roads · time trial'));
  console.log('Trial catalogue, start, portrait race HUD and teardown verified');
  await page.keyboard.press('KeyJ');
  await page.locator('[data-road="roads"]').click();
  await page.locator('[data-road="Trails"]').click();
  assert.equal(await page.locator('.ae-roads__trail').count(),6);
  await page.locator('[data-road="By number"]').click();
  await page.locator('[data-road="site-10"]').click();
  await page.locator('[data-road="follow"]').click();
  await page.waitForFunction(()=>window.__aetherion.ui.state.districtTarget?.n===10);
  console.log('Six trails and compass selection verified');
  await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('aeth.save.') &&
    JSON.parse(localStorage.getItem(k)).districts?.visits?.[9]?.choice==='keep'));
  // Reuse the same hero, entering a real furnished room via offline test spawn.
  const q=wards[8].rooms[0];
  await page.setViewportSize({width:1000,height:700});
  await page.goto(url.split('&spawn=')[0]+'&spawn='+[q.x,q.z]);
  await page.waitForFunction(()=>window.__aetherion?.dispose && window.__aetherion.scene.getObjectByName('Ward 09 · Axis Deep')!==undefined);
  await page.waitForFunction(()=>window.__aetherion.net.you?.districts?.visits?.[9]?.choice==='keep');
  await page.evaluate(yaw=>{
    const orbit=window.__aetherion.actors.orbit;
    orbit.intro=null;orbit.yaw=yaw+Math.PI*1.5;orbit.pitch=.09;
  },yaw);
  await page.waitForFunction(()=>window.__aetherion.scene.getObjectByName('Archive · 09')?.material.map.image?.width===800);
  const width=await page.evaluate(()=>window.__aetherion.scene.getObjectByName('Ward 09 · Axis Deep').getObjectByName('block · stone').material.map.image.width);
  assert.equal(width,512,'low tier should reduce the stone texture before GPU upload');
  console.log('Workshop, mural, low-tier textures and choice restored');
  await capture('workshop');
  await page.keyboard.press('KeyJ');
  await page.locator('[data-road="roads"]').click();
  await page.locator('[data-road="site-9"]').click();
  await page.locator('[data-road="work"]').click();
  await page.waitForFunction(()=>window.__aetherion.net.you.districts.visits[9].work===1);
  await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('aeth.save.') &&
    JSON.parse(localStorage.getItem(k)).districts?.visits?.[9]?.work===1));
  await page.reload();
  await page.waitForFunction(()=>window.__aetherion?.dispose && window.__aetherion.net.you?.districts?.visits?.[9]?.work===1);
  assert.equal(await page.evaluate(()=>window.__aetherion.net.you.districts.visits[9].choice),'keep');
  console.log('Workshop shift restored');
  assert.deepEqual(errors,[]);
  console.log('Save restored on reload, no page errors');
} finally {
  await browser?.close();
  await server.close();
}
