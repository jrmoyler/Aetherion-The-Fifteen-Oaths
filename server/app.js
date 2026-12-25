// Aetherion game server: HTTP (static client + /health + /stats) and WebSocket (/ws) around the
// authoritative shared/sim, one simulation per small co-op world (lib/worlds.js). Exported as startServer() so tests can boot it on a random port.
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { WebSocketServer } from 'ws';
import { sanitizeName } from '../shared/sim/index.js';
import { TICK_HZ, DEFAULT_PORT, PROTOCOL_VERSION } from '../shared/protocol.js';
import { Ring } from '../shared/sim/util.js';
import { validate } from './lib/validate.js';
import { createWorlds, createLimiter, normalizeCode, showCode } from './lib/worlds.js';
import { createStatic } from './lib/static.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = Symbol('json');
/**
 * JSON encoding with caching. Messages broadcast to many clients are encoded once. Snapshots are
 * per-client, but their entity entries are shared objects (per entity version) across clients, so
 * each entity entry is stringified once and snapshots are assembled by concatenation.
 */
function encode(msg) {
  if (msg[RAW]) return msg[RAW];
  if (msg.t === 'snap') {
    const ents = msg.ents;
    let s = `{"t":"snap","time":${msg.time},"timeOfDay":${msg.timeOfDay},"ents":[`;
    for (let i = 0; i < ents.length; i++) { const e = ents[i]; s += (i ? ',' : '') + (e[RAW] ?? (e[RAW] = JSON.stringify(e))); }
    s += `],"gone":${msg.gone.length ? JSON.stringify(msg.gone) : '[]'}}`;
    return (msg[RAW] = s);
  }
  return (msg[RAW] = JSON.stringify(msg));
}

/** What a refused hello or peek means; `code` is for the client, `msg` for older ones. */
const REFUSALS = {
  'bad-code': 'No world answers to that code.',
  'world-full': 'That world is full.',
  'server-busy': 'This server has no room for another world right now.',
  'slow-down': 'Too many attempts. Wait a minute, then try again.',
};
const envInt = (name, def, min = 0) => { const n = Number.parseInt(process.env[name] ?? '', 10); return Number.isFinite(n) && n >= min ? n : def; };
/** Rate-limit key: one IPv4 address, or one IPv6 /64. */
const addressKey = (ip = '') => { const v4 = ip.replace(/^::ffff:/, ''); return v4.includes(':') ? v4.split(':').slice(0, 4).join(':') : v4; };

export async function startServer(opts = {}) {
  const worldPlayers = opts.worldPlayers ?? envInt('WORLD_PLAYERS', 8, 1), maxWorlds = opts.maxWorlds ?? envInt('MAX_WORLDS', 16, 1);
  const cfg = {
    worldPlayers, maxWorlds, // players per world; simulations awake at once (the open world included)
    maxSavedWorlds: opts.maxSavedWorlds ?? envInt('MAX_SAVED_WORLDS', 2000, 1),
    joinLimit: opts.joinLimit ?? { burst: 8, refillMs: 10000 }, // wrong codes per address
    hostLimit: opts.hostLimit ?? { burst: 4, refillMs: 60000 }, // new worlds per address
    trustProxy: opts.trustProxy ?? process.env.TRUST_PROXY === '1',
    port: opts.port ?? Number(process.env.PORT ?? DEFAULT_PORT),
    host: opts.host ?? process.env.HOST ?? '0.0.0.0',
    staticDir: opts.staticDir ?? process.env.STATIC_DIR ?? path.resolve(HERE, '../game/dist'),
    dataDir: opts.dataDir ?? process.env.DATA_DIR ?? path.resolve(HERE, 'data'),
    bots: opts.bots ?? envInt('BOTS', 3),
    maxPlayers: opts.maxPlayers ?? envInt('MAX_PLAYERS', worldPlayers * maxWorlds, 1),
    seed: opts.seed ?? Number(process.env.WORLD_SEED ?? 15015),
    graceMs: opts.graceMs ?? 20000, // keep a disconnected character in the world for token resume
    rate: opts.rate ?? { burst: 80, perSec: 40 },
    // 10: events ride along with each client's 10 Hz snapshot frame (<= 1 tick extra latency, ~10 frames/s);
    // 20: flush every tick (lowest latency, more frames/syscalls).
    flushHz: opts.flushHz ?? Number(process.env.FLUSH_HZ ?? 10),
    quiet: opts.quiet ?? false,
    simOpts: opts.simOpts ?? {},
  };
  const log = (...a) => { if (!cfg.quiet) console.log('[aetherion]', ...a); };

  const worlds = createWorlds(cfg, log);
  const statics = createStatic(cfg.staticDir);

  // ---------- connection state ----------
  // Per world (lib/worlds.js): conns playerId -> conn; sessions token -> {pid, conn, dropTimer};
  // outBufs pid -> string[] pending frames (b.snap: holds a snapshot, b.held: waited one tick)
  const joinTries = createLimiter(cfg.joinLimit), hostTries = createLimiter(cfg.hostLimit);
  const connected = () => { let n = 0; for (const w of worlds.awake()) n += w.conns.size; return n; };
  let nextPid = 0;
  const tickTotal = new Ring(1200);
  const tickCpu = new Ring(1200); // process CPU time per full tick (excludes time preempted by other processes)
  let bytesOut = 0, framesOut = 0, bytesIn = 0, msgsIn = 0, rejected = 0;
  let bwWindow = { t: Date.now(), bytes: 0, rate: 0 };
  const startedAt = Date.now();

  /** Totals over the worlds that are awake; tick times are those of the slowest world. */
  function simStats() {
    const all = worlds.awake().map((w) => w.sim.stats());
    const sum = (k) => all.reduce((n, s) => n + s[k], 0);
    const counters = {};
    for (const s of all) for (const k in s.counters) counters[k] = (counters[k] ?? 0) + s.counters[k];
    return {
      players: sum('players'), bots: sum('bots'), mobs: sum('mobs'), mobsAwake: sum('mobsAwake'), entities: sum('entities'),
      tickMs: all.reduce((a, s) => (s.tickMs.p99 > a.p99 ? s.tickMs : a), all[0].tickMs), events: all.flatMap((s) => s.events), counters,
      worlds: { awake: all.length, max: cfg.maxWorlds, saved: worlds.worlds.size - 1, playersPerWorld: cfg.worldPlayers },
    };
  }
  function stats() {
    const s = simStats();
    const now = Date.now();
    const humans = connected();
    return {
      ok: true, protocol: PROTOCOL_VERSION, uptime: Math.round((now - startedAt) / 1000),
      connections: wss.clients.size, players: s.players, bots: s.bots, mobs: s.mobs, mobsAwake: s.mobsAwake, entities: s.entities,
      tickMs: s.tickMs, worlds: s.worlds,
      tickTotalMs: { p50: +tickTotal.pct(0.5).toFixed(3), p99: +tickTotal.pct(0.99).toFixed(3), max: +tickTotal.max().toFixed(3) },
      tickCpuMs: { p50: +tickCpu.pct(0.5).toFixed(3), p99: +tickCpu.pct(0.99).toFixed(3) },
      bandwidth: { outBytesPerSec: Math.round(bwWindow.rate), perClientBytesPerSec: humans ? Math.round(bwWindow.rate / humans) : 0, totalOut: bytesOut, framesOut, totalIn: bytesIn, msgsIn, rejected },
      memory: process.memoryUsage(), load: os.loadavg(), events: s.events, counters: s.counters, persistence: worlds.open.store.stats(),
    };
  }

  // ---------- HTTP ----------
  const server = http.createServer(async (req, res) => {
    const url = (req.url || '/').split('?')[0];
    if (url === '/health') {
      const s = simStats();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ ok: true, uptime: Math.round((Date.now() - startedAt) / 1000), players: s.players, bots: s.bots, tickP99: s.tickMs.p99, worlds: s.worlds, protocol: PROTOCOL_VERSION }));
      return;
    }
    if (url === '/stats') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify(stats(), null, 1));
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    try {
      if (await statics.serve(req, res)) return;
    } catch (e) { if (!res.headersSent) res.writeHead(500).end('error'); return; }
    if (!statics.exists() && (url === '/' || url === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><title>Aetherion server</title><p>Aetherion server is running. Build the client with <code>cd game && npx vite build</code> to serve it here. WebSocket endpoint: <code>/ws</code>.</p>');
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
  });

  // ---------- WebSocket ----------
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false, clientTracking: true });
  server.on('upgrade', (req, socket, head) => {
    if ((req.url || '').split('?')[0] !== '/ws') { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  function sendRaw(conn, str) {
    const ws = conn.ws;
    if (ws.readyState !== 1) return;
    ws.send(str);
    bytesOut += str.length; bwWindow.bytes += str.length; framesOut++;
  }
  function sendNow(conn, msg) { sendRaw(conn, typeof msg === 'string' ? msg : encode(msg)); }

  function refuse(conn, code) { rejected++; sendNow(conn, { t: 'error', code, msg: REFUSALS[code] }); return null; }

  /** The hosted world behind a typed code. Wrong guesses are paid for per address; people already in a world always get back in. */
  function findWorld(conn, typed, token) {
    const code = normalizeCode(typed);
    const w = code ? worlds.find(code) : null;
    if (w && token && (w.sessions.has(token) || (w.store ??= worlds.storeOf(w)).load(token))) return w;
    if (!joinTries.ok(conn.addr)) return refuse(conn, 'slow-down');
    if (!w) { joinTries.take(conn.addr); return refuse(conn, 'bad-code'); }
    return w;
  }
  const full = (w) => w.sessions.size >= cfg.worldPlayers; // a dropped companion keeps their place for the grace period

  /** Name, code and company of a world, for the people inside it. */
  function room(w) {
    const players = [];
    for (const { pid, conn } of w.sessions.values()) {
      const p = w.sim._S.players.get(pid);
      if (p) players.push({ id: pid, name: p.name, oath: p.oath, cls: p.cls, lvl: p.lvl, away: !conn });
    }
    return { code: w.code && showCode(w.code), name: w.name, cap: cfg.worldPlayers, players };
  }
  function announce(w) {
    if (!w.conns.size) return;
    const msg = { t: 'world', ...room(w) };
    for (const c of w.conns.values()) sendNow(c, msg);
  }

  function detach(conn, reason) {
    if (!conn.pid) return;
    const { pid, world: w } = conn;
    w.outBufs.delete(pid);
    w.conns.delete(pid);
    try { w.sim.disconnected(pid); } catch (e) { console.error('[aetherion] disconnect cleanup', e); } // cancel trade / forfeit duel now; party survives the grace window
    const sess = w.sessions.get(conn.token);
    if (sess && sess.conn === conn) {
      sess.conn = null;
      if (!running) return; // shutting down: close() saves everyone
      sess.dropTimer = setTimeout(() => {
        w.sim.removePlayer(pid);
        w.sessions.delete(conn.token);
        log(`player ${pid} removed (${reason})`);
        if (!worlds.sleep(w)) { worlds.saveMeta(w); announce(w); }
      }, cfg.graceMs);
    }
    conn.pid = null;
    announce(w);
  }

  function join(conn, hello) {
    const tok = typeof hello.token === 'string' ? hello.token : null;
    let w = worlds.open;
    if (hello.host) {
      if (!hostTries.ok(conn.addr)) return refuse(conn, 'slow-down');
      w = null;
    } else if (hello.world) {
      w = findWorld(conn, hello.world, tok);
      if (!w) return;
    }
    const sess = tok && w ? w.sessions.get(tok) : null;
    if (sess && w.sim.hasPlayer(sess.pid)) {
      // token resume: re-attach to the live character, replacing any older connection
      if (sess.dropTimer) { clearTimeout(sess.dropTimer); sess.dropTimer = null; }
      if (sess.conn && sess.conn !== conn) { const old = sess.conn; w.conns.delete(old.pid); old.pid = null; old.ws.close(4001, 'replaced'); }
      sess.conn = conn; conn.pid = sess.pid; conn.token = tok; conn.world = w;
      w.conns.set(sess.pid, conn);
      w.outBufs.delete(sess.pid);
      const welcome = w.sim.resume(sess.pid);
      welcome.resumed = true;
      welcome.world.room = room(w);
      sendNow(conn, welcome);
      announce(w);
      log(`player ${sess.pid} resumed`);
      return;
    }
    if (connected() >= cfg.maxPlayers) { sendNow(conn, { t: 'error', code: 'server-busy', msg: 'server full' }); conn.ws.close(1013, 'full'); return; }
    if (w && full(w)) return refuse(conn, 'world-full');
    if (w) { if (!worlds.wake(w)) return refuse(conn, 'server-busy'); }
    else {
      w = worlds.create(`${sanitizeName(hello.name)}'s world`);
      if (!w) return refuse(conn, 'server-busy');
      hostTries.take(conn.addr);
      log(`world ${w.id} founded`);
    }
    const pid = `c${(++nextPid).toString(36)}`;
    const welcome = w.sim.addPlayer(pid, hello);
    conn.pid = pid; conn.token = welcome.token; conn.world = w;
    w.conns.set(pid, conn);
    w.sessions.set(welcome.token, { pid, conn, dropTimer: null });
    welcome.world.room = room(w);
    sendNow(conn, welcome);
    announce(w);
    worlds.saveMeta(w);
    log(`player ${pid} joined world ${w.id} as ${welcome.you.name} (${welcome.you.oath}/${welcome.you.cls})`);
  }

  /** Look at a world before spending a loading screen on it. */
  function peek(conn, m) {
    if (!m.world) { // can I host here?
      if (!hostTries.ok(conn.addr)) return refuse(conn, 'slow-down');
      if (worlds.awake().length >= cfg.maxWorlds) return refuse(conn, 'server-busy');
      return sendNow(conn, { t: 'peek', cap: cfg.worldPlayers });
    }
    const w = findWorld(conn, m.world, m.token);
    if (!w) return;
    if (full(w) && !(m.token && w.sessions.has(m.token))) return refuse(conn, 'world-full');
    sendNow(conn, { t: 'peek', code: showCode(w.code), name: w.name, players: w.sessions.size, cap: cfg.worldPlayers });
  }

  wss.on('connection', (ws, req) => {
    const forwarded = cfg.trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim() : '';
    const conn = { ws, pid: null, token: null, world: null, addr: addressKey(forwarded || req.socket.remoteAddress), tokens: cfg.rate.burst, tokT: performance.now(), drops: 0, dropT: Date.now() };
    ws.on('message', (data, isBinary) => {
      bytesIn += data.length;
      if (isBinary) { rejected++; return; }
      // per-connection token bucket
      const t = performance.now();
      conn.tokens = Math.min(cfg.rate.burst, conn.tokens + ((t - conn.tokT) / 1000) * cfg.rate.perSec);
      conn.tokT = t;
      if (conn.tokens < 1) {
        rejected++;
        if (Date.now() - conn.dropT > 10000) { conn.drops = 0; conn.dropT = Date.now(); }
        if (++conn.drops > 300) ws.close(1008, 'rate limit');
        return;
      }
      conn.tokens -= 1;
      let m;
      try { m = JSON.parse(data.toString()); } catch { rejected++; sendNow(conn, { t: 'error', msg: 'bad json' }); return; }
      const v = validate(m);
      if (!v) { rejected++; sendNow(conn, { t: 'error', msg: `invalid message${m && typeof m.t === 'string' ? ` (${m.t.slice(0, 16)})` : ''}` }); return; }
      msgsIn++;
      if (ws.readyState !== 1) return; // do not rejoin on a socket being replaced
      if (!conn.pid) {
        if (v.t === 'hello') join(conn, v);
        else if (v.t === 'peek') peek(conn, v);
        else if (v.t === 'ping') sendNow(conn, { t: 'pong', c: v.c, s: worlds.open.sim.serverTime() });
        else sendNow(conn, { t: 'error', msg: 'send hello first' });
        return;
      }
      if (v.t === 'hello' || v.t === 'peek') return;
      if (v.t === 'ping') { sendNow(conn, { t: 'pong', c: v.c, s: conn.world.sim.serverTime() }); return; } // immediate, for accurate RTT
      conn.world.sim.handle(conn.pid, v);
    });
    ws.on('close', () => detach(conn, 'disconnect'));
    ws.on('error', () => {});
  });

  let beats = 0;
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws._aeAlive === false) { ws.terminate(); continue; }
      ws._aeAlive = false;
      ws.ping();
    }
    if (++beats % 4 === 0) for (const w of worlds.awake()) worlds.saveMeta(w); // who travels together outlives a crash
  }, 15000);
  wss.on('connection', (ws) => { ws._aeAlive = true; ws.on('pong', () => { ws._aeAlive = true; }); });

  // ---------- tick loop ----------
  const dt = 1 / TICK_HZ;
  let running = true;
  let next = performance.now();
  function runWorld({ sim, conns, outBufs }) {
    const out = sim.tick(dt);
    for (let i = 0; i < out.length; i++) {
      const { to, msg } = out[i];
      const s = encode(msg);
      if (to === '*') { for (const pid of conns.keys()) { let b = outBufs.get(pid); if (!b) outBufs.set(pid, b = []); b.push(s); } }
      else {
        if (!conns.has(to)) continue;
        let b = outBufs.get(to); if (!b) outBufs.set(to, b = []);
        if (msg.t === 'snap') b.snap = true;
        b.push(s);
      }
    }
    const everyTick = cfg.flushHz >= TICK_HZ;
    for (const [pid, b] of outBufs) {
      if (!b.length) continue;
      if (!everyTick && !b.snap && !b.held) { b.held = true; continue; }
      const conn = conns.get(pid);
      if (conn) {
        if (conn.ws.bufferedAmount > 4 * 1024 * 1024) { conn.ws.terminate(); b.length = 0; b.snap = b.held = false; continue; } // client can't keep up: it will resume
        sendRaw(conn, b.length === 1 ? b[0] : `[${b.join(',')}]`);
      }
      b.length = 0; b.snap = false; b.held = false;
    }
    if (outBufs.size > conns.size * 2 + 16) for (const pid of outBufs.keys()) if (!conns.has(pid)) outBufs.delete(pid);
  }
  function runTick() {
    const t0 = performance.now();
    const c0 = process.cpuUsage();
    // A fault in one world must not stop the clocks of the others.
    for (const w of worlds.awake()) { try { runWorld(w); } catch (e) { console.error('[aetherion] tick error in world', w.id, e); } }
    const nowMs = Date.now();
    if (nowMs - bwWindow.t >= 2000) { bwWindow.rate = (bwWindow.bytes * 1000) / (nowMs - bwWindow.t); bwWindow.bytes = 0; bwWindow.t = nowMs; }
    tickTotal.push(performance.now() - t0);
    const c1 = process.cpuUsage(c0);
    tickCpu.push((c1.user + c1.system) / 1000);
  }
  function loop() {
    if (!running) return;
    try { runTick(); } catch (e) { console.error('[aetherion] tick error', e); }
    next += dt * 1000;
    const now = performance.now();
    if (now - next > 1000) next = now; // fell far behind: don't spiral
    setTimeout(loop, Math.max(0, next - now));
  }

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(cfg.port, cfg.host, resolve);
  });
  const port = server.address().port;
  next = performance.now();
  setTimeout(loop, 0);
  if (statics.exists()) statics.prewarm();
  log(`listening on http://${cfg.host === '0.0.0.0' ? 'localhost' : cfg.host}:${port}  (ws: /ws, static: ${cfg.staticDir}${statics.exists() ? '' : ' [missing - build the client]'}, worlds: up to ${cfg.maxWorlds} of ${cfg.worldPlayers} players, wanderers: ${cfg.bots})`);

  async function close() {
    running = false;
    clearInterval(heartbeat);
    for (const w of worlds.worlds.values()) for (const s of w.sessions.values()) if (s.dropTimer) clearTimeout(s.dropTimer);
    for (const ws of wss.clients) ws.close(1001, 'server shutting down');
    await new Promise((r) => { wss.close(() => r()); setTimeout(r, 500); });
    await new Promise((r) => server.close(() => r()));
    server.closeAllConnections?.();
    await worlds.close();
  }

  // `sim` is the open world's simulation.
  return { port, server, sim: worlds.open.sim, worlds, close, stats, cfg };
}
