// Exercise the shipping game through the offline entry point, with real input.
// No state from the user's character is read. Every session is ephemeral.
import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ESTATES } from '../../shared/estates.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const server=await preview({root,preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
try {
  for(const site of ESTATES){
    const errors=[];
    const page=await browser.newPage({viewport:{width:1024,height:576},deviceScaleFactor:Number(process.env.AETHERION_DPR||1)});
    page.setDefaultTimeout(360000);
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
    page.on('console',msg=>{if(msg.type()==='error'||/\[estate\]|\[actors\] GLB swap failed/.test(msg.text())){
      errors.push(msg.text().slice(0,240));console.error(msg.text().slice(0,240));
    }});
    const params=new URLSearchParams({offline:'1',cinematic:'0',nointro:'1',oath:site.oath,cls:'ninja',name:'Traveler',
      spawn:site.x+','+(site.z+19),weather:site.id==='maple'?'rain,0.8':'clear',time:site.id==='maple'?'16':'13',q:process.env.QUALITY||'low'});
    await page.goto(server.resolvedUrls.local[0]+'?'+params);
    await page.waitForFunction(label=>{
      const game=window.__aetherion;
      return game?.dispose && game.scene.getObjectByName(label)?.visible;
    },site.label);
    const start=await page.evaluate(()=>{
      const g=window.__aetherion, orbit=g.actors.orbit;
      orbit.intro=null; orbit.yaw=Math.PI; orbit.pitch=-.051;
      return g.actors.player.position.z;
    });
    console.log(site.id,start);
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await page.waitForFunction(z=>window.__aetherion.actors.player.position.z<z-2,start);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.press('Digit1');
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+site.id+'-live.jpg',quality:94});
    const result=await page.evaluate(()=>{
      const game=window.__aetherion;
      return {lens:game.camera.fov,position:game.actors.player.position.toArray(),
        wet:game.world.wetness.value,lost:game.renderer.getContext().isContextLost()};
    });
    console.log(result);
    assert.ok(Math.abs(result.position[0]-site.x)<2);
    assert.ok(Math.abs(result.position[1]-site.y)<.6);
    assert.equal(result.lost,false);
    assert.equal(result.wet>0,site.id==='maple');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {await browser.close();server.httpServer.closeAllConnections();server.httpServer.close();}
