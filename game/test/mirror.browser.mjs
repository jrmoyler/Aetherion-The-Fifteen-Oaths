import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const server=await createServer({root,server:{host:'127.0.0.1',port:0,hmr:false},
  plugins:[{name:'codex',configureServer(s){s.middlewares.use('/pose',(_,r)=>r.end('<body style="margin:0"></body>'))}}]});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:720,height:900}});
  const errors=[];
  page.on('console',message=>{ if(message.type()==='error') errors.push(message.text().slice(0,800)); });
  await page.goto(server.resolvedUrls.local[0]+'pose');
  const parts=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js');
    const {mirrorCodex}=await import('/src/three/estateRegalia.js');
    const model=mirrorCodex(), stage=new T.Scene(), {parts,fold}=model.userData.sculptRuntime;
    stage.add(model,new T.HemisphereLight(0xfff7ed,0xbac5ed,1.65));
    const source=new T.DirectionalLight(0xffefdc,2.6);
    source.position.set(-2,4,4);stage.add(source);
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(720,900);
    renderer.setClearColor(0x83868a);
    document.body.appendChild(renderer.domElement);
    const camera=new T.OrthographicCamera(-.525,.525,.65625,-.65625,.1,5);
    camera.position.z=2;
    window.rig=async resident=>{
      const {loadModel,createModelBody}=await import('/src/three/models.js');
      const {dressDenizen}=await import('/src/three/denizens.js');
      const {installAnimGraph}=await import('/src/three/anim-graph.js');
      model.visible=false;
      window.body?.dispose();
      const path=resident?'characters/residents/oath-13-ninja':'creatures/construct-oath-13';
      const desc=resident?{kind:'npc',role:'warden',oath:'oath-13'}:{kind:'mob',model:'folded-construct'};
      const base=await loadModel('/assets/'+path+'.glb');
      const body=window.body=createModelBody(base,stage);
      dressDenizen(body,desc,await loadModel('/assets/denizens.glb'),{value:.6});
      installAnimGraph(body,base,{kind:desc.kind,role:desc.role,quality:'high',ground:()=>0});
      for(let i=0;i<24;i++){
        body.animator.update(1/60);
        body.moveRegalia(1/60,{gust:1},false);
      }
      const h=body.height;
      camera.zoom=1.12/h;
      camera.far=20;
      camera.position.set(.63,h*.5,resident?-4:4);
      camera.lookAt(0,h*.5,0);
      camera.updateProjectionMatrix();
      renderer.render(stage,camera);
      return {leaves:body.root.getObjectByName('Mirror codex')?.userData.sculptRuntime.parts.length,
        cloth:!!body.root.getObjectByName('Woven witness sash'),error:renderer.getContext().getError()};
    };
    window.draw=(angle,f)=>{model.rotation.y=angle;fold(f);renderer.render(stage,camera);};
    return parts.map(p=>p.name);
  });
  assert.equal(new Set(parts).size,4);
  for (const [key,a,f] of [['front',0,0],['angle',.68,0],['folded',-.5,.53]]) {
    await page.evaluate(([angle,fold])=>window.draw(angle,fold),[a,f]);
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+key+'.png'});
  }
  for (const resident of [true,false]) {
    const result=await page.evaluate(value=>window.rig(value),resident);
    assert.deepEqual(result,{leaves:4,cloth:resident,error:0});
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+(resident?'/resident.png':'/construct.png')});
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
