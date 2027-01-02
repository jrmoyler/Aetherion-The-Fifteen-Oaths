// Networking (agent: server). See game/CONTRACTS.md "net/" and shared/protocol.js.
//
// init(ctx) -> { mode, selfId, connect(character) -> Promise<welcome>, send(msg), rtt, serverTime(),
//                you, entities, welcome, status, disconnect() }
// Bus events: net:welcome (welcome msg), net:snap ({time, timeOfDay, ents: full EntityState[], gone, changed}),
//             net:ev (GameEvent), net:you (PlayerState), net:status ({mode, connected, reconnecting?, transport?}),
//             net:error ({msg, code?}), net:world ({code, name, cap, players} | null), net:story-fallback ({msg?}),
//             net:save ({ok, why} when storing the hero starts to fail or works again, {recovered, at} when a backup was used,
//             {lost} when neither copy could be read), net:stopped ({}) when the local simulation has died.
//
// Online: WebSocket to ?server=wss://host/ws or same-origin /ws (Vite dev proxies /ws to :8787), JSON frames
// (a frame may carry an array of messages), reconnect with exponential backoff + token resume, ping/RTT and
// server clock sync. selectWorld({host:true}|{code}|null) picks the co-op world connect() enters and peek(code?)
// asks whether it can be entered; `?world=CODE` does the same from a link. Story runs locally in a Web Worker using the same simulation and protocol.
//
// Snapshots on the wire are deltas (protocol.js "Snapshot deltas"); this module re-hydrates them so every
// net:snap carries complete EntityState objects for all entities in the interest radius. Hydrated entity
// objects are stable (mutated in place across snapshots) until the entity appears in `gone`.
import { MENU_MESSAGES as PAUSED_MENU_MESSAGES, QUIET_MESSAGES } from './menuMessages.js'; // connect: one list for client and host
import { PROTOCOL_VERSION, TICK_HZ } from '@shared/protocol.js';
import { createLocalServer } from './localServer.js';
import { createSocialStore } from './social.js';
import { createSaves } from './saves.js';

const CONNECT_TIMEOUT_MS = 2500;
const LAST_WORLD = 'aeth.world.last'; // {server, code} of the last hosted or joined world
const NO_SERVER = 'No server can be reached from here. Your own story still plays without one.';
const SOCIAL_EV = new Set(['invite', 'party', 'duel', 'pvp', 'warzone', 'honor', 'trade']);
const PING_MS = 2000;
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* quota / private mode */ } },
};

export async function init(ctx) {
  PAUSED_MENU_MESSAGES.add('district');
  const { bus } = ctx;
  // Diagnostic runs have no access to the player's saves or world tokens.
  const storage = ctx.fieldTrial ? { get: () => null, set: () => {} } : LS;
  const saves = createSaves(ctx.fieldTrial ? { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} } : () => localStorage,
    { onTrouble: (e) => { if (!ctx.fieldTrial) bus.emit('net:save', e); } });
  const frameDriven = ctx.frameDrivenStory === true;
  let storyEpoch = 0, sentTicks = 0;
  const params = ctx.params ?? new URLSearchParams(globalThis.location?.search ?? '');
  const forceOffline = params.get('offline') === '1' || globalThis.location?.protocol === 'file:';
  const forceOnline = !forceOffline && (params.has('server') || params.has('world') || params.get('offline') === '0');

  const state = {
    mode: forceOnline ? 'online' : 'offline',
    selfId: null, rtt: 0, offset: 0, offsetSamples: 0, connected: false,
    you: null, welcome: null, transport: null, paused: false, localTime: null, localStamp: 0,
  };
  const ents = new Map();
  // parties / duels / trades / PvP flag mirror (social fields on entities - pvp, party, duel - merge like any other delta)
  const social = createSocialStore(bus, { selfId: () => state.selfId, entities: () => ents });
  let character = null;
  let ws = null;
  let local = null;
  let token = null;
  let destination = params.get('world') ? { code: params.get('world') } : null; // hosted world to enter; null = the open world
  let world = null; // {code, name, cap, players} of the shared world we are in
  let refused = '';
  let closedByUs = false;
  let reconnectTimer = null;
  let attempts = 0, generation = 0;
  let pingTimer = null;
  let welcomeWaiter = null;

  // A hero has one character per world. The open world keeps the key online play has always used.
  const plainCode = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const worldTokenKey = (code, ch) => `aeth.tok.${code ? `world.${plainCode(code)}` : 'online'}.${serverUrl()}.${ch.name}|${ch.oath}|${ch.cls}`;
  const tokenKey = () => state.mode === 'offline' ? null : destination?.host ? null : worldTokenKey(destination?.code, character);

  function status(extra = {}) {
    bus.emit('net:status', { mode: state.mode, connected: state.connected, transport: state.transport, ...extra });
  }

  // ---------- inbound ----------
  function hydrate(snap) {
    const changed = [];
    for (const id of snap.gone) ents.delete(id);
    for (const e of snap.ents) {
      let cur = ents.get(e.id);
      if (e.k) {
        // full state (new to this client): replace
        if (cur) { for (const key in cur) if (!(key in e)) delete cur[key]; Object.assign(cur, e); } else { cur = { ...e }; ents.set(e.id, cur); }
      } else if (cur) Object.assign(cur, e);
      else continue; // delta for an unknown entity (should not happen) - ignore
      changed.push(e.id);
    }
    bus.emit('net:snap', { time: snap.time, timeOfDay: snap.timeOfDay, ents: [...ents.values()], gone: snap.gone, changed });
  }

  function onMessage(m) {
    if (!m || typeof m !== 'object') return;
    // A new local character is persisted before its welcome is delivered.
    if (m.t === '__save') {
      if (state.mode === 'offline' && typeof m.token === 'string' && m.data) {
        saves.write(m.token, m.data);
      }
      return;
    }
    if (!state.welcome && m.t !== 'welcome' && m.t !== 'pong' && m.t !== 'error' && m.t !== '__failed') return; // pre-join broadcasts
    switch (m.t) {
      case 'snap':
        if (state.mode === 'offline') { state.localTime = m.time; state.localStamp = performance.now(); }
        hydrate(m); break;
      case '__paused':
        state.localTime = m.time; state.localStamp = performance.now();
        break;
      case 'ev': if (m.e && SOCIAL_EV.has(m.e.type)) { try { social.onEvent(m.e); } catch (err) { console.warn('[net] social', err); } } if (!ctx.holdBlow?.(m.e)) bus.emit('net:ev', m.e); break;
      case 'you': {
        // partial updates omit unchanged inventory/equipment/quests/discovered: merge into the full state
        const y = m.you;
        if (y.partial && state.you) { delete y.partial; state.you = Object.assign({}, state.you, y); } else { delete y.partial; state.you = y; }
        social.onYou(state.you);
        bus.emit('net:you', state.you);
        break;
      }
      case 'welcome': {
        if (state.mode === 'offline') { state.localTime = m.serverTime; state.localStamp = performance.now(); }
        if (frameDriven && state.mode === 'offline') storyEpoch = m.serverTime - ctx.clock.time * 1000;
        state.selfId = m.id; state.welcome = m; state.you = m.you; token = m.token;
        world = state.mode === 'online' ? m.world?.room ?? null : null;
        if (destination?.host && world?.code) destination = { code: world.code };
        if (world?.code) storage.set(LAST_WORLD, JSON.stringify({ server: serverUrl(), code: world.code }));
        refused = '';
        if (state.mode === 'offline') saves.claim(character, m.token);
        else if (tokenKey()) storage.set(tokenKey(), m.token);
        ents.clear();
        social.onWelcome(m);
        syncClock(m.serverTime, 0);
        attempts = 0;
        state.connected = true;
        bus.emit('net:welcome', m);
        bus.emit('net:you', m.you);
        bus.emit('net:world', world);
        status();
        if (welcomeWaiter) { welcomeWaiter.resolve(m); welcomeWaiter = null; }
        break;
      }
      case 'pong': {
        const rtt = Math.max(0, performance.now() - m.c);
        state.rtt = state.rtt ? state.rtt * 0.8 + rtt * 0.2 : rtt;
        syncClock(m.s, rtt);
        break;
      }
      case 'world': { const { t, ...room } = m; world = room; bus.emit('net:world', world); break; }
      case 'error':
        console.warn('[net] server error:', m.msg);
        if (m.code && !state.connected) { // the hello was refused
          if (!state.welcome) { storyInstead(m.msg); break; }
          if (refused !== m.code) bus.emit('net:error', m);
          refused = m.code;
          ws?.close(); // keep trying: the place may free up
          break;
        }
        bus.emit('net:error', m); break;
      case '__failed': // the hero could not be put into the world: nothing has been written
        welcomeWaiter?.reject(Object.assign(new Error(m.msg), { plain: true })); welcomeWaiter = null; break;
      case '__broken': stopped(); break;
      case '__ready': break;
      default: break;
    }
  }

  /** The local simulation no longer answers. The player is told; the last save is untouched. */
  let halted = false;
  function stopped(back = false) {
    if (halted === !back) return;
    halted = !back;
    bus.emit('net:stopped', { back });
  }

  function syncClock(serverMs, rtt) {
    const sample = serverMs + rtt / 2 - Date.now();
    state.offset = state.offsetSamples++ < 3 ? sample : state.offset * 0.9 + sample * 0.1;
  }

  function onFrame(data) {
    let m;
    try { m = typeof data === 'string' ? JSON.parse(data) : data; } catch { return; }
    if (Array.isArray(m)) for (const x of m) onMessage(x); else onMessage(m);
  }

  // ---------- transports ----------
  function serverUrl() {
    const p = params.get('server');
    if (p) return p.replace(/^http(s?):\/\//, 'ws$1://');
    const loc = globalThis.location;
    return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/ws`;
  }

  function hello() {
    const msg = { t: 'hello', name: character.name, oath: character.oath, cls: character.cls, v: PROTOCOL_VERSION, tz: -new Date().getTimezoneOffset() };
    const key = tokenKey();
    const kept = state.mode === 'offline' ? saves.of(character) : null;
    token = token ?? (kept ? kept.token : key && storage.get(key));
    if (token) msg.token = token;
    if (state.mode === 'online' && destination) { if (destination.host) msg.host = true; else msg.world = String(destination.code).slice(0, 24); }
    if (state.mode === 'offline') {
      const sp = params.get('spawn');
      if (sp) { const [x, z] = sp.split(',').map(Number); if (Number.isFinite(x) && Number.isFinite(z)) msg.spawn = { x, z }; }
      if (kept.save) msg.__saved = kept.save;
      if (kept.from === 'backup') bus.emit('net:save', { recovered: true, at: kept.save.savedAt });
      if (kept.from === 'unreadable') bus.emit('net:save', { lost: true });
    }
    return msg;
  }

  function openSocket(timeoutMs) {
    return new Promise((resolve, reject) => {
      let sock;
      try { sock = new WebSocket(serverUrl()); } catch (e) { reject(e); return; }
      // The timeout is measured in main-thread availability: if the page was blocked (world generation) the
      // timer fires late and we re-arm instead of declaring the server unreachable; an already-open socket wins.
      let to;
      const arm = (ms) => {
        const due = performance.now() + ms;
        to = setTimeout(() => {
          if (sock.readyState === 1) { resolve(sock); return; }
          if (sock.readyState === 0 && performance.now() - due > 500) { arm(1000); return; }
          try { sock.close(); } catch { /* ignore */ }
          reject(new Error('connect timeout'));
        }, ms);
      };
      arm(timeoutMs);
      sock.onopen = () => { clearTimeout(to); resolve(sock); };
      sock.onerror = () => { clearTimeout(to); reject(new Error('socket error')); };
      sock.onclose = () => { clearTimeout(to); reject(new Error('socket closed')); };
    });
  }

  function attachSocket(sock) {
    ws = sock;
    state.transport = 'websocket';
    // A proxy can accept a reconnect and never forward the hello.
    const deadline = setTimeout(() => {
      if (ws === sock && !state.connected && state.welcome) sock.close();
    }, 10000);
    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      onFrame(ev.data);
      if (state.connected) clearTimeout(deadline);
    };
    sock.onerror = () => {};
    sock.onclose = (ev) => {
      clearTimeout(deadline);
      if (ws !== sock) return;
      ws = null;
      state.connected = false;
      if (closedByUs) { status(); return; }
      // Another tab took ownership. Retrying would evict it every half second.
      if (ev.code === 4001) {
        clearInterval(pingTimer);
        welcomeWaiter?.reject(new Error('Session replaced'));
        welcomeWaiter = null;
        status({ reconnecting: false, replaced: true, code: ev.code });
        return;
      }
      if (!state.welcome) { storyInstead(); return; }
      status({ reconnecting: true, code: ev.code });
      scheduleReconnect();
    };
    sock.send(JSON.stringify(hello()));
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    if (closedByUs) return;
    const current = generation;
    const delay = Math.min(10000, 500 * 2 ** attempts) * (0.75 + Math.random() * 0.5);
    attempts++;
    reconnectTimer = setTimeout(async () => {
      try {
        const sock = await openSocket(4000);
        if (closedByUs || current !== generation) { sock.close(); return; }
        attachSocket(sock);
      } catch { if (current === generation) scheduleReconnect(); }
    }, delay);
  }

  // Warm the local world once Story is selected. Online connects on explicit selection.
  let localPromise = null;
  function warmOffline() {
    if (!localPromise) {
      const bots = Number(params.get('bots') ?? 0);
      localPromise = createLocalServer({ frameDriven, seed: Number(params.get('seed') ?? 15015), bots: Number.isFinite(bots) ? bots : 0, onBatch: (batch) => { for (const m of batch) onMessage(m); }, onHealth: (alive) => { if (state.connected) stopped(alive); } });
      localPromise.catch(() => {});
    }
    return localPromise;
  }

  /** The shared world is out of reach before we ever entered it: play the local story and say why. */
  function storyInstead(msg) {
    const sock = ws; ws = null;
    try { sock?.close(); } catch { /* ignore */ }
    const waiter = welcomeWaiter;
    startOffline().catch(e => waiter?.reject(e));
    bus.emit('net:story-fallback', { msg });
  }

  async function startOffline() {
    destination = null; world = null;
    state.mode = 'offline';
    const current = generation;
    const transport = await warmOffline();
    if (current !== generation) throw new Error('Connection cancelled');
    local = transport;
    state.transport = local.kind;
    token = null;
    sentTicks = 0;
    local.send(hello());
  }

  function startPing() {
    clearInterval(pingTimer);
    const ping = () => api.send({ t: 'ping', c: performance.now() });
    ping();
    pingTimer = setInterval(ping, PING_MS);
  }

  // ---------- API ----------
  const api = {
    get mode() { return state.mode; },
    get offerOnline() { return !forceOffline; },
    /** The heroes kept in this browser and their files (net/saves.js). */
    saves,
    hasLocalSave: (ch) => !!saves.of(ch).save,
    selectMode(mode) {
      if (character) return;
      state.mode = forceOffline || mode !== 'online' ? 'offline' : 'online';
      if (state.mode === 'offline') warmOffline();
      status();
    },
    /** {code, name, cap, players:[{id, name, oath, cls, lvl, away}]} of the shared world, null in the local story. */
    get world() { return world; },
    get lastWorld() {
      if (params.get('world')) return params.get('world').slice(0, 24);
      try { const w = JSON.parse(storage.get(LAST_WORLD)); return w?.server === serverUrl() && typeof w.code === 'string' ? w.code : ''; } catch { return ''; }
    },
    /** Before connect(): {host:true} founds a world, {code} joins one, null means the open world. */
    selectWorld(choice) { if (!character) destination = choice; },
    /** Ask the server about a world (or, with no code, about hosting) -> {ok, name?, players?, cap?} | {ok:false, code, msg}. */
    async peek(code, ch) {
      if (forceOffline) return { ok: false, code: 'offline', msg: NO_SERVER };
      let sock;
      try {
        sock = await openSocket(CONNECT_TIMEOUT_MS);
        return await new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('no answer')), 4000);
          const done = (fn, v) => { clearTimeout(t); fn(v); };
          sock.onclose = sock.onerror = () => done(reject, new Error('closed'));
          sock.onmessage = (ev) => {
            let m; try { m = JSON.parse(ev.data); } catch { return; }
            for (const x of Array.isArray(m) ? m : [m]) {
              if (x?.t === 'peek') done(resolve, { ...x, ok: true });
              else if (x?.t === 'error') done(resolve, { ok: false, code: x.code ?? 'error', msg: x.code ? x.msg : 'This server does not host co-op worlds.' });
            }
          };
          const mine = code && ch && storage.get(worldTokenKey(code, ch));
          sock.send(JSON.stringify({ t: 'peek', ...(code && { world: String(code).slice(0, 24) }), ...(mine && { token: mine }) }));
        });
      } catch { return { ok: false, code: 'offline', msg: NO_SERVER }; }
      finally { if (sock) { sock.onclose = sock.onerror = sock.onmessage = null; try { sock.close(); } catch { /* ignore */ } } }
    },
    get selfId() { return state.selfId; },
    get rtt() { return state.rtt; },
    get connected() { return state.connected; },
    get you() { return state.you; },
    get welcome() { return state.welcome; },
    get entities() { return ents; },
    get transport() { return state.transport; },
    get paused() { return state.paused; },
    setPaused(value) {
      const next = state.mode === 'offline' && !!value && !!local;
      if (next === state.paused) return;
      state.localTime = api.serverTime(); state.localStamp = performance.now();
      state.paused = next;
      local?.send({ t: '__pause', paused: next });
      bus.emit('game:paused', { paused: next, mode: state.mode });
    },
    checkpoint() {
      if (state.mode === 'offline' && state.connected && !ctx.fieldTrial) local?.send({ t: '__checkpoint' });
    },
    advanceStory() {
      if (!frameDriven || state.mode !== 'offline' || !local || state.paused || !state.connected) return;
      const target = Math.floor(ctx.clock.time * TICK_HZ + 1e-8);
      // Main limits delta to one tick. Ignore time before joining or after a stall.
      if (target > sentTicks) { sentTicks = target; local.send({t:'__step'}); }
    },
    serverTime: () => frameDriven && state.mode === 'offline' && storyEpoch
      ? storyEpoch + ctx.clock.time * 1000
      : state.mode === 'offline' && state.localTime !== null
      ? state.localTime + (state.paused ? 0 : performance.now() - state.localStamp)
      : Date.now() + state.offset,
    /** Social state mirror (see net/social.js): party, invites, duel, trade, pvp flag, war zones. */
    social,
    /** 'self'|'party'|'duel'|'hostile'|'neutral' for players, null otherwise. */
    relation: (id) => social.relation(id),
    /** True when the local player may damage this player (hostile flag pair outside sanctuaries, or live duel opponent). */
    canAttack: (id) => social.canAttack(id),

    async connect(ch) {
      character = { name: ch?.name ?? 'Wanderer', oath: ch?.oath ?? 'oath-09', cls: ch?.cls ?? 'ninja' };
      closedByUs = false;
      const current = ++generation;
      token = null;
      attempts = 0;
      state.welcome = null;
      state.connected = false;
      const welcome = new Promise((resolve, reject) => { welcomeWaiter = { resolve, reject }; });
      // The user can cancel while openSocket or the offline worker is still pending.
      welcome.catch(() => {});
      if (state.mode === 'online') {
        try {
          const sock = await openSocket(CONNECT_TIMEOUT_MS);
          if (current !== generation) { sock.close(); throw new Error('Connection cancelled'); }
          sock.onclose = null; sock.onerror = null;
          attachSocket(sock);
          // a server that accepts the socket but never welcomes us also falls back to offline
          let t;
          const arm = (ms) => {
            const due = performance.now() + ms;
            t = setTimeout(() => {
              if (state.welcome || ws !== sock) return;
              if (performance.now() - due > 500) { arm(1500); return; } // page was busy: the welcome may be queued
              storyInstead();
            }, ms);
          };
          arm(10000);
          welcome.then(() => clearTimeout(t), () => clearTimeout(t));
        } catch {
          if (current !== generation) throw new Error('Connection cancelled');
          bus.emit('net:story-fallback', {});
          await startOffline();
        }
      } else {
        await startOffline();
      }
      status();
      const w = await welcome;
      if (current !== generation) throw new Error('Connection cancelled');
      startPing();
      return w;
    },

    send(msg) {
      // The paused offline world still answers character-window changes (see simHost MENU_MESSAGES).
      // connect: a refused request is announced (net:refused), so no menu button fails in silence
      const refuse = (why) => { if (!QUIET_MESSAGES.has(msg.t)) bus.emit('net:refused', { t: msg.t, why }); return false; };
      if (state.paused && msg.t !== 'ping' && !PAUSED_MENU_MESSAGES.has(msg.t)) return refuse('paused');
      if (local) { local.send(msg); return true; }
      if (ws && ws.readyState === 1) { ws.send(JSON.stringify(msg)); return true; }
      return refuse('offline');
    },

    disconnect() {
      closedByUs = true; generation++;
      welcomeWaiter?.reject(new Error('Connection cancelled'));
      welcomeWaiter = null;
      clearInterval(pingTimer); clearTimeout(reconnectTimer);
      if (ws) { try { ws.close(1000, 'bye'); } catch { /* ignore */ } ws = null; }
      if (local) local.close();
      else localPromise?.then(transport => transport.close(), () => {});
      local = localPromise = null;
      state.connected = false;
      status();
    },
  };

  return api;
}
