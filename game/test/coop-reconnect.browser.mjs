// Chromium runs the shipped networking module and real localStorage against real
// WebSockets. This exercises transport and persistence without loading a renderer.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { startServer } from '../../server/app.js';
import { normalizeCode } from '../../server/lib/worlds.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dataDir = mkdtempSync(join(tmpdir(), 'aeth-browser-'));
const boot = port => startServer({ port, host: '127.0.0.1', bots: 0, quiet: true, dataDir, graceMs: 4000 });
let srv, browser, vite;
try {
  srv = await boot(0);
  vite = await createServer({
    root, server: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
    plugins: [{ name: 'transport-test', configureServer(server) {
      server.middlewares.use('/transport.html', (_req, res) => res.end('<title>Co-op transport</title>'));
    } }],
  });
  await vite.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  const ctx = await browser.newContext();
  const connect = async (name, code) => {
    const page = await ctx.newPage();
    await page.goto(vite.resolvedUrls.local[0] + 'transport.html');
    await page.evaluate(async ({ name, code, port }) => {
      const { init } = await import('/src/net/index.js');
      const { Bus } = await import('/src/core/bus.js');
      const bus = new Bus();
      window.welcomes = 0;
      bus.on('net:welcome', () => window.welcomes++);
      bus.on('net:status', s => { window.statusInfo = s; });
      const params = new URLSearchParams({ server: 'ws://127.0.0.1:' + port + '/ws' });
      window.client = await init({ bus, params });
      client.selectWorld(code ? { code } : { host: true });
      await client.connect({ name, oath: 'oath-09', cls: 'ninja' });
    }, { name, code, port: srv.port });
    return page;
  };
  const identity = page => page.evaluate(() => [client.world.code, client.welcome.token]);
  // Hold the handshake after hello. Leaving must settle connect() without
  // bringing up a local story or a reconnect after the user has gone.
  const cancelled = await ctx.newPage();
  await cancelled.goto(vite.resolvedUrls.local[0] + 'transport.html');
  const hello = Promise.withResolvers();
  await cancelled.routeWebSocket('**/silent', socket => socket.onMessage(() => hello.resolve()));
  await cancelled.evaluate(async () => {
    const { init } = await import('/src/net/index.js');
    const { Bus } = await import('/src/core/bus.js');
    window.client = await init({ bus: new Bus(), params: new URLSearchParams({ server: 'ws://127.0.0.1/silent' }) });
    window.joining = client.connect({ name: 'Cancel' }).then(() => 'joined', err => err.message);
  });
  await hello.promise;
  assert.equal(await cancelled.evaluate(() => { client.disconnect(); return joining; }), 'Connection cancelled');
  await cancelled.close();
  const host = await connect('Rowan');
  const [code, token] = await identity(host);
  const w = srv.worlds.find(normalizeCode(code));
  const other = await connect('Rowan');
  const [otherCode, otherToken] = await identity(other);
  assert.notEqual(code, otherCode);
  assert.notEqual(token, otherToken);
  const peers = await Promise.all(Array.from({ length: 7 }, (_, i) => connect('Guest' + i, code)));
  await host.waitForFunction(() => client.world.players.length === 8);
  assert.equal(await other.evaluate(() => client.world.players.length), 1);
  const pid = w.sessions.get(token).pid;
  w.conns.get(pid).ws.terminate();
  await host.waitForFunction(() => welcomes === 2 && client.connected && client.entities.size > 1);
  assert.equal(await host.evaluate(() => client.selfId === client.welcome.id && client.welcome.resumed), true);
  assert.equal(w.sessions.get(token).pid, pid);
  const newer = await connect('Rowan', code);
  await host.waitForFunction(() => statusInfo.replaced && !client.connected);
  await host.waitForTimeout(1400); // longer than two initial reconnect delays
  assert.equal(await host.evaluate(() => welcomes), 2);
  assert.equal(await newer.evaluate(() => client.connected), true);
  assert.deepEqual(await identity(newer), [code, token]);
  assert.equal(w.sessions.size, 8);

  // A real movement command distinguishes the played save from a fresh spawn.
  await newer.waitForFunction(() => client.entities.has(client.selfId));
  const pos = await newer.evaluate(() => {
    const { x, y, z } = client.entities.get(client.selfId) ?? client.you;
    const move = { t: 'move', x: x + 1, y, z, ry: 0, anim: 'run', seq: 1 };
    client.send(move);
    return move.x;
  });
  await newer.waitForFunction(x => Math.abs(client.entities.get(client.selfId)?.x - x) < .02, pos);
  for (const page of [host, newer, other, ...peers]) await page.close();
  const port = srv.port;
  await srv.close(); srv = null;
  srv = await boot(port);
  const back = await connect('Rowan', code);
  assert.deepEqual(await identity(back), [code, token]);
  await back.waitForFunction(x => Math.abs(client.entities.get(client.selfId)?.x - x) < .02, pos);
  const second = await connect('Rowan', otherCode);
  assert.deepEqual(await identity(second), [otherCode, otherToken]);
  console.log('Chromium passed: 8 + 1 across two worlds, loss, replacement, disk restart.');
} finally {
  await browser?.close();
  await srv?.close();
  await vite?.close();
  rmSync(dataDir, { recursive: true, force: true });
}
