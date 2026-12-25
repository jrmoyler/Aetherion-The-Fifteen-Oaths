// Render the actual streamed scenery, materials, wind and reflection pass.
// A deterministic camera pass, independent of networking and combat load.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../', import.meta.url));
const server=await createServer({root,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{
  name:'estates',configureServer(s){s.middlewares.use('/walk',(_,r)=>r.end('<body style="margin:0"></body>'))},
}]});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']});
const errors=[];
try {
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') { console.error(m.text().slice(0,1200)); errors.push(m.text()); }});
  await page.goto(server.resolvedUrls.local[0]+'walk');
  for (const name of ['maple','sun']){
    const result=await page.evaluate(async ({name,width,frames,tier,msaa})=>{
      const T=await import('/node_modules/three/build/three.module.js');
      const {assembleEstate}=await import('/src/three/estates.js');
      const {ESTATES}=await import('/src/three/estates.js');
      const {createPostprocessing}=await import('/src/three/postprocessing.js');
      const site=ESTATES.find(s=>s.id===name);
      const scene=new T.Scene(), camera=new T.PerspectiveCamera(32.268,16/9,.3,500);
      const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});
      renderer.toneMapping=T.AgXToneMapping;
      renderer.shadowMap.enabled=true;
      renderer.setSize(width,width*9/16);
      const {TIERS}=await import('/src/core/quality.js');
      const quality={...TIERS[tier],msaa:msaa??TIERS[tier].msaa};
      const postprocessing=createPostprocessing(renderer,scene,camera,quality);
      postprocessing.resize(width,width*9/16,1);
      const wet=name==='maple';
      postprocessing.mist.enabled=true;
      postprocessing.mist.uniforms.baseHeight.value=site.y;
      postprocessing.mist.uniforms.humidity.value=wet?.014:.002;
      scene.background=new T.Color(wet?0xa1bac9:0x9bc9dc);
      scene.fog=new T.FogExp2(scene.background,wet?.011:.005);
      const sun=new T.DirectionalLight(0xffdbac,wet?2:3.6);
      sun.position.set(site.x+17,site.y+26,site.z-15);
      sun.target.position.set(site.x,site.y,site.z);
      sun.castShadow=true;
      Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:95});
      sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.045;
      scene.add(sun,sun.target,new T.HemisphereLight(0xd7eeff,0xafa897,wet?1.4:1.88));
      const state={wet:{value:wet?.94:.15},rain:{value:.9},clock:{value:1},breeze:{value:new T.Vector2(4.3,.91)}};
      const set=await assembleEstate(site,{quality,camera,postprocessing},state);
      scene.add(set.group);
      const samples=[];
      let image;
      const gl=renderer.getContext();
      for(let i=0;i<=frames;i++) {
        const start=performance.now();
        camera.position.set(site.x-.6,site.y+1.63,site.z+26-i*.073);
        camera.lookAt(site.x,site.y+(wet?4.16:6.1),site.z);
        state.clock.value+=1/60;
        set.update(camera.position,false);
        postprocessing.render(1/60,{});
        gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        if(i) samples.push(performance.now()-start);
        else image=renderer.domElement.toDataURL('image/jpeg',.95);
      }
      const hardware=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=hardware?gl.getParameter(hardware.UNMASKED_RENDERER_WEBGL):'unknown';
      const error=gl.getError(),draws=set.group.children.length;
      set.dispose(); postprocessing.dispose();renderer.dispose();renderer.forceContextLoss();
      return {image,draws,width,samples,gpu,error,tier,msaa:quality.msaa,hdr:postprocessing.enabled};
    },{name,width:Number(process.env.WIDTH||1280),frames:Number(process.env.FRAMES||3),tier:process.env.TIER||'high',msaa:process.env.MSAA?Number(process.env.MSAA):undefined});
    const {image,...stats}=result;
    console.log(name,stats);
    if(process.env.SHOTS) writeFileSync(process.env.SHOTS+'/'+name+'.jpg', Buffer.from(image.split(',')[1],'base64'));
    assert.equal(stats.error,0);
    assert.equal(stats.hdr,true,'unexpected fallback during high resolution test');
    assert.ok(stats.draws>5 && stats.draws<80);
    assert.deepEqual(errors,[]);
  }
} finally {await browser.close(); await server.close();}
