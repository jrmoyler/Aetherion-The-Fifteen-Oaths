// Live Three.js rigs and shaders in controlled light. These are automated
// turntable checks, deliberately separate from gameplay or GPU benchmarking.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { CREATURE_BY_ID } from '../../shared/creatures.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({root, server:{host:'127.0.0.1', port:0, hmr:false}, plugins:[{name:'living-cast',configureServer(s){s.middlewares.use('/studio',(_,r)=>r.end('<body></body>'))}}]});
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, {recursive:true});
await server.listen();
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args:['--enable-unsafe-swiftshader','--no-sandbox']});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0,1500)); });
  await page.goto(server.resolvedUrls.local[0]+'studio');
  await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js');
    const { AssetLibrary, BodyFactory } = await import('/src/three/models.js');
    const { dressDenizen } = await import('/src/three/denizens.js');
    const { dressCharacter } = await import('/src/three/character/dress.js');
    const { installAnimGraph } = await import('/src/three/anim-graph.js');
    const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
    const { loadHerdDetail, refineHerd, herdShadow, animateCaribou } = await import('/src/three/herdDetail.js');
    const BT = await import('/src/three/biome-creatures.generated.js');
    const assets = new AssetLibrary({assetBase:'/assets/'});
    const wardrobe = await assets.load('/assets/denizens.glb');
    const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
    renderer.setSize(800,900);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.AgXToneMapping;
    renderer.toneMappingExposure = 1.36;
    const scene = new T.Scene(), root = new T.Group();
    const env = new T.PMREMGenerator(renderer);
    scene.environment = env.fromScene(new RoomEnvironment(),.04).texture;
    scene.environmentIntensity = .36;
    const camera = new T.PerspectiveCamera(26,8/9,.01,80);
    const key = new T.DirectionalLight(0xffe3be,3.35);
    key.position.set(-3,4,3);
    key.castShadow = true;
    key.shadow.mapSize.set(1536,1536);
    Object.assign(key.shadow.camera,{left:-2.5,right:2.5,top:3.5,bottom:-1,near:.1,far:15});
    key.shadow.normalBias = .007;
    key.shadow.bias = -.0002;
    const rim = new T.DirectionalLight(0x9dcaff,4.3);
    rim.position.set(3,3,-3);
    const floor = new T.Mesh(new T.PlaneGeometry(100,100), new T.MeshStandardMaterial({color:0x292d33,roughness:.7}));
    floor.rotation.x = -Math.PI/2; floor.receiveShadow = true;
    scene.background = new T.Color(0x273546);
    scene.fog = new T.FogExp2(0x273546,.054);
    scene.add(root, floor, key, rim, new T.HemisphereLight(0xe3efff,0x9b7763,.65));
    const library = await loadHerdDetail();
    const wet = {value:.16}, wind = {x:6,z:-2,gust:1};
    function pixels() {
      const gl = renderer.getContext(), out = new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,out);
      if (gl.getError()) throw Error('WebGL draw failed');
      return out;
    }
    window.capture = async ({id,creature,compact,herd,resident,close,control}) => {
      let body, mesh, member;
      root.rotation.y = 0;
      if (herd) {
        const o = BT.savannaBeasts[id] ?? BT.VIL_BEASTS[id];
        if (o) {
          const g = BT.savannaBeasts[id] ? BT.savannaAnimalGeo(o) : BT.savannaBeastGeo(o);
          g.setAttribute('aLeg',new T.InstancedBufferAttribute(new Float32Array([.77,.34,.09,0]),4));
          mesh = new T.InstancedMesh(g,BT.savannaBeastMat(o),1);
        } else {
          mesh = new T.Mesh(BT.taigaDeerGeo(id==='caribou'),new T.MeshStandardMaterial({vertexColors:true}));
          if (id==='caribou') { member={m:mesh,ph:1}; animateCaribou(member); member.walk(.2); }
        }
        herdShadow(mesh); refineHerd(library,[[mesh,id]]);
        mesh.castShadow = true; root.add(mesh);
        if (mesh.geometry.userData.herd !== id) throw Error('Missing sculpt '+id);
      } else {
        const kind = creature ? 'mob' : resident ? 'npc' : 'player';
        const desc = creature ? {kind,model:id,oath:creature.oath} :
          {kind,oath:id.slice(0,7),cls:id.slice(8),role:resident,noWeapon:!!resident};
        const url = creature ? await assets.creatureUrl(creature.archetype,creature.oath,creature.id)
          : resident ? assets.folkUrl(id) : assets.characterUrl(id);
        const source = await assets.load(url);
        if (!source || !wardrobe) throw Error('Missing rig '+id);
        const quality = compact ? 'low' : 'high';
        body = new BodyFactory({quality:{name:quality}}).createGltf(source,desc,root);
        if (creature) dressDenizen(body,desc,wardrobe,wet,compact);
        if (!creature && !resident) dressCharacter(body,url,{wet,compact});
        if (!resident && !creature && !await body.surfaceReady) throw Error('Missing surface '+id);
        installAnimGraph(body,source,{kind,identity:id,role:resident,quality,creature,ground:()=>0});
        body.animator.speed = close || resident ? 0 : creature ? 1.7 : 4.7;
        for (let i=0; i<52; i++) {
          root.rotation.y = .25*Math.sin(i*.12);
          body.animator.update(1/60);
          body.updateCoat?.(2,true);
          body.garments?.update(1/60,wind,false);
          body.moveRegalia?.(1/60,wind,false);
        }
        if (!creature && !resident && !body.garments?.stats.steps) throw Error('No cloth '+id);
      }
      const box = new T.Box3().setFromObject(root,true);
      const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
      const radius = close ? .42 : Math.max(size.y,size.z*1.12,size.x*1.1);
      if (close) center.set(0,close,0);
      const angle = herd || creature ? 1.04 : close ? .24 : -.32;
      camera.position.set(Math.sin(angle),close ? .04 : .112,Math.cos(angle)).multiplyScalar(radius*2.61).add(center);
      camera.lookAt(center);
      renderer.render(scene,camera);
      const result = {frame:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]};
      if (control) {
        const first = pixels();
        if (creature) for (const m of body.meshes) m.material.normalScale?.set(0,0);   // its coat, hide or plate without the relief
        else body.garments.update(0,wind,true,Infinity);
        renderer.render(scene,camera);
        const next = pixels();
        let changes=0;
        for (let i=0; i<first.length; i+=4) {
          if (Math.abs(first[i]-next[i])+Math.abs(first[i+1]-next[i+1])+Math.abs(first[i+2]-next[i+2])>18) changes++;
        }
        result.changes = changes;
      }
      body?.dispose();
      if (mesh) {
        mesh.geometry.dispose(); mesh.material.dispose(); mesh.customDepthMaterial.dispose();
        mesh.dispose?.(); mesh.removeFromParent();
      }
      return result;
    };
  });
  const cases = [
    ...['sheep','cow','brown','caribou','moose','giraffe','zebra','wildebeest','impala'].map(id=>({id,herd:true})),
    {id:'oath-13-sorcerer',control:true},{id:'oath-09-ninja',compact:true,control:true},
    {id:'guard',resident:'warden'},
    {id:'philosopher',resident:'chronicler',compact:true,close:1.65},
    ...['rime-wolf','ashback-boar','rime-elk','static-raptor','cinder-drake','tidepool-crab'].map((id,i)=>
      ({id,creature:CREATURE_BY_ID[id],control:i<4,compact:i===1})),
    {id:'oath-03-sorcerer',close:1.54},{id:'oath-13-sorcerer',close:1.64},{id:'oath-01-ninja',close:1.67}
  ];
  const selected = cases.filter(s=>!process.env.RIG || s.id===process.env.RIG);
  assert.ok(selected.length);
  for (const spec of selected) {
    const {frame,changes} = await page.evaluate(s=>window.capture(s),spec);
    const label = spec.id+(spec.close?'-portrait':'');
    if (shots) writeFileSync(shots+'/'+label+'.jpg',Buffer.from(frame,'base64'));
    console.log(label,changes??'');
    assert.deepEqual(errors,[]);
    if (spec.control) assert.ok(changes>40, label+' must differ from the identical pose with detail suspended');
  }
} finally { await browser.close(); await server.close(); }
