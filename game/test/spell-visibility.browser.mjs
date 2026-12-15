// Run with node game/test/spell-visibility.browser.mjs [optional ability IDs]
// PLAYWRIGHT_CHROMIUM_EXECUTABLE may point at a local Chromium binary.
// Low-resolution pixel smoke test. Freeze the dummy animation, then compare each
// cast with a clean stage using the WebGL renderer and the optional shot overlay.
// The full HDR inspection remains in tools/qa/effects-render-audit.mjs.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { ABILITY_BY_ID } from '../../shared/abilities.js';

const server = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  server: {host:'127.0.0.1',port:0,hmr:false,watch:{ignored:['**/*']}},
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({viewport:{width:160,height:100}});
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{if(m.type()==='error'||m.text().includes('Shot renderer unavailable')) errors.push(m.text());});
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/review.html?audit=1&still=1&shotBackend=webgl');
  await page.waitForFunction(()=>window.__review||window.__reviewReport?.errors.length,null,{timeout:120000});
  const ids = await page.evaluate(()=>{
    const stage = window.__review;
    stage.reset();
    window.baseline=stage.rawPixels();
    return stage.ids;
  });
  assert.deepEqual(ids,Object.keys(ABILITY_BY_ID));
  const selected = process.argv.slice(2);
  for(const id of selected) assert.ok(ids.includes(id),id);
  // Load the secondary renderer last to avoid paying for it during unrelated casts.
  const list=(selected.length ? selected : ids).sort((a,b)=>Number(a.startsWith('vfx-shots'))-Number(b.startsWith('vfx-shots')));
  const failed=[];
  for(let i=0;i<list.length;i+=10) {
    const batch = await page.evaluate(async batch=>{
      const stage=window.__review;
      const rows=[];
      for(const {id,fast} of batch) {
        stage.reset();
        const {sourceId,errors}=await stage.cast(id);
        const samples=[];
        let elapsed=0;
        // The fastest bolt traverses the 8 m review stage in ~200 ms.
        const phases = fast ? [.15,.25,.4,.9] : [.4,.9,1.8];
        for(const phase of phases) {
          stage.step(phase-elapsed,fast ? .05 : .1,Infinity);
          elapsed=phase;
          const pixels=stage.rawPixels();
          let changed=0;
          for(let j=0;j<pixels.length;j+=4) {
            if(Math.abs(pixels[j]-window.baseline[j])>18 ||
              Math.abs(pixels[j+1]-window.baseline[j+1])>18 ||
              Math.abs(pixels[j+2]-window.baseline[j+2])>18) changed++;
          }
          samples.push(changed);
          if(changed>=20) break;
        }
        rows.push({id,sourceId,samples,errors});
      }
      return rows;
    },list.slice(i,i+10).map(id=>({
      id,fast: id.startsWith('foundry/') && ['line','projectile'].includes(ABILITY_BY_ID[id].shape),
    })));
    for(const row of batch) {
      if(row.errors.length || row.sourceId!==row.id || Math.max(...row.samples)<20) failed.push(row);
    }
    console.log(Math.min(i+10,list.length)+'/'+list.length, 'failed',failed.length,'errors',errors.length,JSON.stringify(batch.map(r=>[r.id,...r.samples])));
  }
  console.log('Invisible effects',JSON.stringify(failed),'errors',JSON.stringify(errors));
  assert.deepEqual(failed,[]);
  assert.deepEqual(errors,[]);
} finally {
  await browser?.close();
  await server.close();
}
