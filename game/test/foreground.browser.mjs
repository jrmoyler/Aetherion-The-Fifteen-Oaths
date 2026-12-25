// Render a decoration in front of the hero. Only the patch covering the hero
// should reveal the background. The same surface behind the hero stays solid.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/cutaway', r => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/cutaway');
  const result = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js');
    const { createForegroundCutaway } = await import('/src/three/foreground.js');
    const { architectureMaterial } = await import('/src/three/worldMaterials.js');
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, 1, .3, 100);
    const renderer = new T.WebGLRenderer();
    renderer.setSize(128, 128);
    const gl = renderer.getContext();
    scene.background = new T.Color(0x00ff00);
    const cutaway = createForegroundCutaway();
    const player = { position: new T.Vector3(0, -1.44, -6), body: { height: 2 } };
    const geometry = new T.PlaneGeometry(20, 20);
    const panel = new T.Mesh(geometry);
    scene.add(panel);
    const reports = [];
    for (const [key, material] of [
      ['banner:oath-04', new T.MeshStandardMaterial()],
      ['wood.weathered', architectureMaterial(0xff0000)],
    ]) {
      material.emissive.set(0xff0000);
      panel.material = material;
      cutaway.bind(material, key);
      function sample(z, hero) {
        panel.position.z = z;
        cutaway.update(camera, hero);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(128 * 128 * 4);
        gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let through = 0;
        for (let i = 1; i < pixels.length; i += 4) if (pixels[i] > 200) through++;
        const center = (64 * 128 + 64) * 4;
        return { through, centerGreen: pixels[center + 1], cornerRed: pixels[0], calls: renderer.info.render.calls };
      }
      reports.push({ key, front: sample(-3, player), behind: sample(-9, player), intro: sample(-3, null) });
      material.dispose();
    }
    geometry.dispose();
    renderer.dispose();
    return reports;
  });
  assert.deepEqual(errors, []);
  for (const { key, front, behind, intro } of result) {
    assert.equal(front.centerGreen, 255, key);
    assert.equal(front.cornerRed, 255, key);
    assert.ok(front.through > 0 && front.through < 128 * 128 * .06, key);
    assert.equal(front.calls, 1, key);
    assert.equal(behind.through, 0, key);
    assert.equal(intro.through, 0, key);
  }
  console.log(result);
} finally {
  await browser?.close();
  await server.close();
}
