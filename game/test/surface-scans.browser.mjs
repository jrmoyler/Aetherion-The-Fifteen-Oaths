// Exercise the shipped files and canvas decode path without launching the world.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  server: { host:'127.0.0.1', port:0, hmr:false },
  optimizeDeps: { noDiscovery:true, include:[] },
  plugins: [{name:'atlas', configureServer(s) {
    s.middlewares.use('/sample', (_, res) => res.end('<!doctype html><title>Atlas</title>'));
  }}],
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,1400)); });
  await page.goto(server.resolvedUrls.local[0]+'sample');
  const results = await page.evaluate(async () => {
    const {surfaceMaps} = await import('/src/three/architecture/surfaces.js');
    const atlas = [surfaceMaps('paving','flagstone',256), surfaceMaps('ashlar','basalt',256), surfaceMaps('wood','',256)];
    const before = atlas.map(({map}) => map.image.data.slice());
    for (let i=0; i<100 && atlas.some(({map})=>map.version<=1); i++)
      await new Promise(ok => setTimeout(ok,50));
    return atlas.map(({map,normalMap,roughnessMap},i) => ({
      versions:[map,normalMap,roughnessMap].map(tex=>tex.version),
      changes:map.image.data.filter((value,k) => value!==before[i][k]).length,
    }));
  });
  console.log(results);
  for (const {versions,changes} of results) {
    assert.deepEqual(versions,[2,2,2]);
    assert.ok(changes > 65536, 'scan altered the texture with real image data');
  }
  // Enter from the sea so the streamer assembles only the Tidal Covenant.
  const report = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js');
    const {buildSanctuaries} = await import('/src/three/worldArchitecture.js');
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(49,16/9,.2,230);
    const renderer = new T.WebGLRenderer({preserveDrawingBuffer:true});
    renderer.setSize(384,216);
    document.body.appendChild(renderer.domElement);
    scene.background = new T.Color('#b0cde4');
    scene.add(new T.HemisphereLight(0xe2efff,0x8c7863,1.35));
    const sun = new T.DirectionalLight(0xffe5bb,3.1);
    sun.position.set(7,6,3);
    scene.add(sun);
    const group = buildSanctuaries({scene,camera,renderer,quality:{name:'low'},world:{wind:{x:2,z:-1}}},{stream:true});
    const site = group.sanctuaries.find(s=>s.oathId==='oath-04');
    const city = group.children.find(c=>c.userData.oathId===site.oathId);
    camera.position.copy(city.position).add(new T.Vector3(-200,0,-310));
    await group.prepare(camera.position);
    group.update(1/60);
    const drawn = new Set();
    let standard;
    city.traverse(obj => {
      if (!obj.isMesh) return;
      if (obj.material.name==='banner:oath-04') standard=obj;
      obj.onBeforeRender = () => drawn.add(obj.material.name.split('|')[0]);
    });
    // Aim the second view down the approach to an actual gate standard.
    camera.position.copy(city.localToWorld(new T.Vector3(8,5,-43)));
    camera.lookAt(city.position.x, city.position.y + 5, city.position.z);
    renderer.render(scene,camera);
    const target = new T.Vector3().fromBufferAttribute(standard.geometry.attributes.position,0);
    camera.position.copy(city.localToWorld(new T.Vector3(.23*target.x,3.3,.23*target.z)));
    target.y = 3;
    camera.lookAt(standard.localToWorld(target));
    renderer.render(scene,camera);
    const gl = renderer.getContext();
    const pixels = new Uint8Array(384*216*4);
    gl.readPixels(0,0,384,216,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const colours = new Set();
    for(let i=0;i<pixels.length;i+=4) colours.add(pixels[i]*256+pixels[i+1]);
    return { drawn:[...drawn], colours:colours.size, error:gl.getError(),
      loaded:group.children.filter(c=>c.userData.vertices).length };
  });
  console.log(report);
  if(process.env.CITY_FRAME) await page.locator('canvas').screenshot({path:process.env.CITY_FRAME});
  assert.deepEqual(errors,[]);
  assert.equal(report.loaded,1);
  assert.equal(report.error,0);
  assert.ok(report.colours>150);
  for (const key of ['banner:oath-04','foliage.leaves','stone.limestone','paving.flagstone','wood.weathered'])
    assert.ok(report.drawn.includes(key),key+' was rendered');
} finally {
  await browser?.close();
  await server.close();
}
