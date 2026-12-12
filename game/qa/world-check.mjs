// Run from game/ after npm run build. Exercise the production loader in an offline world.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { CREATURES, NPC_ROLES } from '../../shared/creatures.js';

// Optional full-resolution production frames. Keep ordinary CI renders small.
const output = process.env.CAST_FRAMES;
if (output) mkdirSync(output, {recursive:true});
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch({executablePath:process.env.CHROMIUM, args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:800,height:450}});
  page.on('pageerror', e=>{ console.error(e); process.exitCode=1; });
  page.on('console',m=>{
    if (m.type()==='error' || /GLB swap failed|animation graph unavailable|groom failed|sheet costume failed/.test(m.text())) {
      console.error(m.text().slice(0,500)); process.exitCode=1;
    }
  });
  await page.goto(server.resolvedUrls.local[0]+'?q='+(output?'high':'low')+'&offline=1&oath=oath-01&cls=ninja&nointro=1&cinematic=0',{timeout:120000});
  await page.waitForFunction(()=>window.__aetherion?.dispose != null,null,{timeout:180000});
  await page.evaluate(()=>{
    const c=window.__aetherion;
    c.net.setPaused(true);
    c.renderer.setAnimationLoop(null);
  });
  const roster=[
    ...NPC_ROLES.map(role=>({role, k:'n',oath:'oath-01'})),
    ...CREATURES.filter(c=>c.role==='boss').map(c=>({model:c.id,k:'m',oath:c.oath}))
  ];
  for(const st of roster) {
    const capture = Boolean(output && (!process.argv[2] || process.argv.slice(2).includes(st.role || st.model)));
    if (output && !capture) continue;
    const report=await page.evaluate(async ({st,capture})=>{
      const c=window.__aetherion, {x,y,z}=c.actors.player.position;
      const a=c.actors.spawnLocal({...st,id:'qa-'+(st.role||st.model),x,y,z:z+4});
      await a.ready;
      const body=a.body;
      const pieces=body.meshes.filter(m=>m.name.includes('__'));
      if (!a.bodyUrl || !body.animator.denizen || pieces.length!==3 ||
          pieces.some(m=>!m.material.normalMap || !m.parent.isBone)) throw Error(a.id+' incomplete');
      if (st.k==='n' && !body.sheetCostume) throw Error(a.id+' missing clothing');
      a.visible=true;body.setVisible(true);body.setFade(1);
      a.playAnim(st.k==='n'?'interact':'attack');
      for(let i=0;i<12;i++)body.animator.update(1/30);
      a.contactShadow.update(()=>y,()=>-Infinity,0);
      const distance = a.headY * (st.k==='m' ? 1.55 : 1.16);
      c.camera.position.set(x+distance*.42,y+a.headY*.51,z+4+distance);
      c.camera.lookAt(x,y+a.headY*.5,z+4);
      c.camera.updateMatrixWorld();
      if (capture) {
        c.renderer.setPixelRatio(1);
        c.renderer.setSize(1920,1080,false);
        c.postprocessing.resize(1920,1080,1);
      }
      c.postprocessing.render(0,false);
      if(c.renderer.getContext().isContextLost()) throw Error('context lost');
      const frame = capture ? c.renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1] : null;
      const name=a.id;
      c.actors.despawnLocal(a.id);
      return {name, frame};
    },{st,capture});
    if (capture) writeFileSync(output+'/'+report.name+'.jpg',Buffer.from(report.frame,'base64'));
    console.log(report.name);
  }
} finally { await browser.close(); server.httpServer.close(); }
