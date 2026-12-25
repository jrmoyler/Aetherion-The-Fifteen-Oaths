# Aetherion server

Hosts small co-op worlds for *Aetherion: The Fifteen Oaths*, with the story playable together. Node 22, ESM, one dependency (`ws`).

- **HTTP** serves the built client from `game/dist`: MIME types (incl. `.webmanifest`, `.glb`, `.wasm`), cached brotli/gzip,
  ETags, `immutable` caching for hashed assets, `no-cache` for HTML / service worker, SPA fallback.
- **WebSocket** at `/ws` runs `shared/sim`, one isolated simulation per world (the same simulation the browser uses offline): 20 Hz ticks,
  10 Hz delta-compressed, interest-managed snapshots, schema validation, rate limits, heartbeat, token resume.
- **`/health`** and **`/stats`** return JSON (worlds, players, bots, mobs, tick time p50/p99 wall and CPU, bandwidth, memory).
- **Persistence**: one JSON file per character (atomic temp-file + rename writes),
  saved on disconnect, every 60 s, and on shutdown (SIGINT/SIGTERM).

## Worlds

- **Hosting** (`hello` with `host:true`) founds a private world and returns a join code such as `CDFG-HJKM` in
  `welcome.world.room`. Codes are eight characters from an alphabet without look-alikes, drawn from `crypto`;
  case, spaces and dashes do not matter. Others join with `hello` + `world: code`. `peek` asks first without joining.
- **The open world** is where a `hello` that names no world arrives, as every older client does. Same size, no code.
- A world holds `WORLD_PLAYERS` players. A dropped player keeps their place for 20 s, and returning with their token
  puts them back in the same world and, as long as nobody left it on purpose, the same party.
- When the last player has gone, a hosted world is saved and its simulation dropped. Its code wakes it again.
  At most `MAX_WORLDS` simulations run at once; when all are busy, hosting and waking are refused politely.
- Refusals are `{t:'error', code, msg}` with code `bad-code`, `world-full`, `server-busy` or `slow-down`. Wrong codes and
  new worlds are limited per address (8, then one per 10 s; 4, then one per minute). Members are never locked out.
- **The story** is personal. Each roadside encounter is staged separately for every party or lone hero
  (`shared/sim/encounters.js`), so nobody clears, sees or blocks another company's chapter. Party members within 110 m share credit.

On disk: `<DATA_DIR>/worlds/<id>/world.json` (name, code, parties, hour) and `<DATA_DIR>/worlds/<id>/characters/`. The open
world uses `<DATA_DIR>/characters/`, so saves from before hosted worlds load in place, untouched. Mobs, loot on the ground
and rifts are not saved; they return fresh when a world wakes. Back up `DATA_DIR` as a whole.

## Run locally

```bash
cd server && npm install            # installs ws
(cd ../game && npx vite build)      # optional: build the client so / serves it
npm start                           # http://localhost:8787  (ws://localhost:8787/ws)
```

During client development run `npm start` here and `npx vite` in `game/`; Vite proxies `/ws` to `:8787`.

| env | default | |
|---|---|---|
| `PORT` | `8787` | HTTP + WebSocket port |
| `HOST` | `0.0.0.0` | bind address |
| `WORLD_PLAYERS` | `8` | players per world |
| `MAX_WORLDS` | `16` | worlds awake at once, the open world included |
| `MAX_SAVED_WORLDS` | `2000` | hosted worlds kept on disk; hosting is refused beyond it |
| `BOTS` | `3` | named wanderers per world; each player present replaces one |
| `MAX_PLAYERS` | `WORLD_PLAYERS * MAX_WORLDS` | players over all worlds |
| `TRUST_PROXY` | off | set `1` behind one TLS proxy so limits use the last `X-Forwarded-For` address instead of the proxy's |
| `DATA_DIR` | `server/data` | worlds and character saves |
| `STATIC_DIR` | `game/dist` | client build to serve |
| `WORLD_SEED` | `15015` | camp / loot seed |
| `FLUSH_HZ` | `10` | `10` = events ride on each client's snapshot frame; `20` = flush every tick (lower latency, more frames) |

## Tests and load

```bash
npm test                                   # sim unit tests + HTTP/WS integration test (random port)
node loadtest.mjs --clients 300 --duration 60   # boots a server, 300 headless clients in one uncapped world (a stress case)
node bench.mjs --players 300 --seconds 60       # same workload against the sim without networking (CPU per tick)
```

## Core loop: Fracture Rifts and Oath Mastery

`shared/sim/rifts.js` opens rifts near players in the wilds (first one ~6 s after the story's opening fight,
then every 90-150 s; at most 2 per region and 24 world-wide). Entering one starts three waves of the region's
creatures under a 150 s limit; clearing pays XP, gold, rarity gear and Weave Shards. `shared/sim/mastery.js`
holds the perk tree bought with shards (`{t:'mastery', op:'buy', perk}`), applied in `items.computeStats`,
`castFor` (cooldowns) and `kill` (heal on kill). Mastery is saved with the character as `mastery:{shards, perks}`
(older saves load with an empty tree). Sim options for tests: `rifts:false`, `riftFirstMs`, `riftIntroMs`,
`riftIntervalMs`. Full event contract: `shared/protocol.js` "RIFTS & MASTERY". Tests: `test/rifts.test.js`.

## Client connection

The client (`game/src/net`) connects to `?server=wss://host/ws` when given, otherwise same-origin `/ws`.
If no server answers within ~2.5 s (or with `?offline=1`, e.g. a static Vercel deploy) it runs the
simulation in a Web Worker with identical messages. The title screen says so when hosting or joining finds no server.
`?world=CODE` prefills the join code.

## Deploy

**Docker (any VPS)** - build from the repository root:

```bash
docker build -f server/Dockerfile -t aetherion .
docker run -d -p 80:8787 -v aetherion-data:/app/server/data --restart unless-stopped aetherion
```

Put a TLS proxy (Caddy: `reverse_proxy localhost:8787`) in front for `wss://`, and set `TRUST_PROXY=1`. WebSockets pass through unchanged.

**Fly.io** - from the repository root: `fly launch --dockerfile server/Dockerfile --internal-port 8787 --no-deploy`,
then `fly volumes create aetherion_data --size 1`, mount it at `/app/server/data` in `fly.toml`
(`[mounts] source="aetherion_data" destination="/app/server/data"`), and `fly deploy`. Keep one machine
(all worlds live in a single process); `auto_stop_machines = false` keeps them running.

**Render** - New Web Service -> Docker, Dockerfile path `server/Dockerfile`, docker context `.`, add a disk mounted
at `/app/server/data`, health check path `/health`.

**Static client elsewhere** (Vercel/Netlify): deploy `game/dist`, then open
`https://your-client/?server=wss://your-game-server/ws`; without `?server=` the client plays offline.

## Layout

- `index.js` - entry point (env config, graceful shutdown)
- `app.js` - `startServer(opts)`: HTTP, WebSocket sessions, tick loop, stats
- `lib/worlds.js` - worlds, join codes, sleep and wake; `lib/validate.js` - message schemas; `lib/persistence.js` - character and world stores; `lib/static.js` - static files
- `../shared/sim/` - the simulation (combat, mobs, quests, NPCs, events, bots), shared with the browser
