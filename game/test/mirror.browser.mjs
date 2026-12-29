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
    window.rig=async (hero,compact=false)=>{
      const {dressCharacter}=await import('/src/three/character/dress.js');
      const {loadModel,BodyFactory}=await import('/src/three/models.js');
      const {dressDenizen}=await import('/src/three/denizens.js');
      const {installAnimGraph}=await import('/src/three/anim-graph.js');
      model.visible=false;
      window.body?.dispose();
      const path=hero?'characters/'+hero:'creatures/construct';
      const desc=hero?{kind:'player',oath:hero.slice(0,7),cls:hero.slice(8)}:{kind:'mob',model:'folded-construct'};
      const base=await loadModel('/assets/'+path+'.glb');
      const body=window.body=new BodyFactory().createGltf(base,desc,stage);
      if(hero){
        dressCharacter(body,'/assets/'+path+'.glb',{wet:{value:.6},compact});
        if(!await body.surfaceReady)throw Error('Missing material for '+hero);
      }else dressDenizen(body,desc,await loadModel('/assets/denizens.glb'),{value:.6});
      installAnimGraph(body,base,{kind:desc.kind,role:desc.role,quality:'high',ground:()=>0});
      for(let i=0;i<24;i++){
        body.animator.update(1/60);
        body.garments?.update(1/60,{gust:1},false);
        body.moveRegalia?.(1/60,{gust:1},false);
      }
      if(hero&&!body.garments.stats.steps)throw Error('Cloth missing for '+path);
      const h=body.height;
      camera.zoom=1.12/h;
      camera.far=20;
      camera.position.set(.63,h*.5,4);
      camera.lookAt(0,h*.5,0);
      camera.updateProjectionMatrix();
      renderer.render(stage,camera);
      if(hero) {
        const mesh=body.meshes.find(m=>m.isSkinnedMesh && m.material.name===hero);
        return {width:mesh.material.aoMap.image.width,skin:mesh.skeleton.bones.length,error:renderer.getContext().getError()};
      }
      // The folded construct is one finished body now; the codex above stands in the estates.
      const own=body.meshes.filter(m=>m.isSkinnedMesh), {material:m}=own[0];
      return {draws:own.length,skin:m.name,maps:[m.map,m.normalMap,m.roughnessMap,m.aoMap,m.emissiveMap].filter(t=>t?.image).length,error:renderer.getContext().getError()};
    };
    window.draw=(angle,f)=>{model.rotation.y=angle;fold(f);renderer.render(stage,camera);};
    return parts.map(p=>p.name);
  });
  assert.equal(new Set(parts).size,4);
  for (const [key,a,f] of [['front',0,0],['angle',.68,0],['folded',-.5,.53]]) {
    await page.evaluate(([angle,fold])=>window.draw(angle,fold),[a,f]);
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+key+'.png'});
  }
  assert.deepEqual(await page.evaluate(()=>window.rig()),{draws:1,skin:'kin',maps:5,error:0});
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/construct.png'});
  for (const [hero,compact] of [['oath-09-ninja',false],['oath-13-sorcerer',true]]) {
    const result=await page.evaluate(args=>window.rig(...args),[hero,compact]);
    assert.equal(result.width,512);
    assert.ok(result.skin>20);
    assert.equal(result.error,0);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+hero+'.png'});
  }
  await page.evaluate(()=>window.body.dispose());
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
