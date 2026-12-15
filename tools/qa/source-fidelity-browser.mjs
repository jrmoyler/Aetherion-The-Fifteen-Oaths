// Real WebGL evidence. Run against `npm --prefix game run dev` on a browser-capable host.
// node tools/qa/source-fidelity-browser.mjs http://127.0.0.1:5173 /tmp/aetherion-evidence
import { chromium } from '../../game/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
import { ABILITY_BY_ID } from '../../shared/abilities.js';
// Optional trailing IDs run a focused review. CI passes none and exercises the full catalog.
const [base='http://127.0.0.1:5173', output='/tmp/aetherion-evidence', ...ids]=process.argv.slice(2);
const abilities = ids.length ? ids.map(id => {
 if (!Object.hasOwn(ABILITY_BY_ID, id)) throw new Error('Unknown technique ' + id);
 return ABILITY_BY_ID[id];
}) : Object.values(ABILITY_BY_ID);
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const capturedElements=new Set();
const report={created:new Date().toISOString(),url:base,rendered:true,fullCatalog:!ids.length,errors:[],abilities:[]};
async function startStory(quality, name) {
 // A new context keeps the second quality pass independent of Continue Story.
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 page.setDefaultTimeout(120000);
 await page.goto(`${base}/?q=${quality}&offline=1&cinematic=0`);
 await page.getByRole('button',{name:'Begin Story',exact:true}).click({timeout:120000});
 await page.locator('#ae-name').fill(name);
 await page.getByRole('button',{name:'Enter the world',exact:true}).click();
 await page.waitForFunction(()=>window.__aetherion?.actors?.player?.bodyUrl&&window.__aetherionUI?.state?.inGame,null,{timeout:120000});
 return page;
}
try {
 let page=await startStory('low', 'Fidelity QA');
 await page.screenshot({path:`${output}/world-desktop.png`});
 report.runtime=await page.evaluate(()=>({renderer:__aetherion.renderer.constructor.name,world:__aetherion.world.stats(),character:__aetherion.actors.player.bodyUrl,source:__aetherion.vfx.sourceStats}));
 for(const ab of abilities) {
  const result=await page.evaluate(async ab=>{
   const c=__aetherion, caster=c.actors.player;
   c.vfx.stopAll();
   const direction=caster.position.clone().sub(c.camera.position);direction.y=0;direction.normalize();
   const target=caster.position.clone().addScaledVector(direction,5);
   try {
    const handle=await c.vfx.castEffect(ab,{caster,target,pos:caster.position,element:ab.element});
    const startFrame=c.clock.frame;
    await new Promise((resolve,reject)=>{const end=performance.now()+15000;function check(){if(c.clock.frame>=startFrame+3)return resolve();if(performance.now()>end)return reject(Error('Renderer did not advance three frames'));requestAnimationFrame(check);}check();});
    return {id:ab.id,sourceId:handle?.sourceId,sourcePack:handle?.sourcePack,source:c.vfx.sourceStats,active:c.vfx.activeCount,handle:!!handle,...(handle?.sourceId!==ab.id?{error:'Effect did not use requested original source'}:{})};
   }catch(e){return {id:ab.id,error:e.message};}
  },ab);
  report.abilities.push(result);
  // Save one frame per element while exercising the entire selection.
  if(!capturedElements.has(ab.element)){
   await page.screenshot({path:`${output}/ability-${ab.id.replaceAll('/','-')}.png`});
   capturedElements.add(ab.element);
  }
 }
 await page.evaluate(()=>__aetherion.vfx.stopAll());
 // Medium enables bloom and the scene-depth/refraction path.
 await page.close();
 page=await startStory('medium', 'Fidelity Medium');
 await page.waitForFunction(()=>window.__aetherionUI?.state?.inGame&&window.__aetherion?.clock?.frame>4,null,{timeout:120000});
 await page.screenshot({path:`${output}/world-medium-postprocessing.png`});
 report.medium=await page.evaluate(()=>({quality:__aetherion.quality.name,frames:__aetherion.clock.frame,source:__aetherion.vfx.sourceStats}));
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:`${output}/world-mobile.png`});
 report.mobile=await page.evaluate(()=>{
  // A fixed HUD can clip past the viewport without increasing scrollWidth.
  const rect = selector => document.querySelector(selector).getBoundingClientRect();
  const slots = [...document.querySelectorAll('.ae-hotrow .ae-slot')];
  const clipped = slots.some(el => {
   const r = el.getBoundingClientRect();
   return !r.width || r.left < 0 || r.right > innerWidth;
  });
  return {viewport:innerWidth, body:document.body.scrollWidth, slots:slots.length,
   overflow:document.body.scrollWidth>innerWidth || clipped || slots.length!==8 ||
    rect('.ae-chat').right > rect('.ae-command-dock').left ||
    rect('.ae-unit--player').right > rect('.ae-minimap').left};
 });
 await fs.writeFile(`${output}/report.json`,JSON.stringify(report,null,2)+'\n');
 if(report.errors.length||report.abilities.some(a=>a.error)||report.mobile.overflow)process.exitCode=1;
 console.log(JSON.stringify({tested:report.abilities.length,errors:report.errors,failures:report.abilities.filter(a=>a.error),mobile:report.mobile}));
} catch(error){report.errors.push(error.stack);throw error;} finally {await fs.writeFile(`${output}/report.json`,JSON.stringify(report,null,2)+'\n');await browser.close();}
