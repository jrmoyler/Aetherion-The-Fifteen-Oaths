// Production smoke test. A real 30-second run, with no simulated clock or
// injected actions. A software renderer can report an incomplete run.
import { webkit, devices } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ESTATES } from '../../shared/estates.js';

const root=fileURLToPath(new URL('../', import.meta.url));
const server=await preview({root,preview:{host:'127.0.0.1',port:0}});
const browser=await webkit.launch({executablePath:webkit.executablePath()});
try {
  for (const {id,oath} of ESTATES) {
    const page=await browser.newPage({...devices['iPhone 15 landscape'],deviceScaleFactor:Number(process.env.AETHERION_DPR||1)});
    page.setDefaultTimeout(300000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('websocket',ws=>errors.push(ws.url()));
    page.on('console',m=>{ if(m.type()==='error'||/\[(estate|combat|bus)\]/.test(m.text())) errors.push(m.text().slice(0,256)); });
    await page.addInitScript(oath=>{
      localStorage.setItem('aeth.tok.offline.local.Scout|'+oath+'|ninja','existing');
      localStorage.setItem('aeth.save.existing','{"xp":420}');
      localStorage.setItem('aetherion.fieldGuide.v2','{"completed":[]}');
    },oath);
    await page.goto(server.resolvedUrls.local[0]+'?fieldtest='+id);
    await page.waitForFunction(()=>window.__aetherion?.trialReport || document.querySelector('section[role=alert]'));
    const result=await page.evaluate(()=>({
      report:window.__aetherion.trialReport, mode:window.__aetherion.net.mode, store:Object.entries(localStorage)
        .filter(([key])=>/^(aeth\.|aetherion\.fieldGuide)/.test(key)).sort(),
    }));
    console.log(id,result,errors);
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+id+'-trial.png'});
    assert.deepEqual(errors,[]);
    assert.equal(result.mode,'offline');
    assert.deepEqual(result.store,[
      ['aeth.save.existing','{"xp":420}'],
      ['aeth.tok.offline.local.Scout|'+oath+'|ninja','existing'],
      ['aetherion.fieldGuide.v2','{"completed":[]}'],
    ]);
    const r=result.report;
    assert.equal(r.site,id);
    assert.ok(r.seconds>=30 && r.travel>0 && r.casts>0);
    assert.equal(r.losses,0);
    assert.equal(r.atTarget,false); // phone dimensions cannot meet the QHD threshold
    await page.close();
  }
} finally {
  await browser.close();
  server.httpServer.closeAllConnections();
  server.httpServer.close();
}
