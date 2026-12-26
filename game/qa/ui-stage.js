// The interface alone: ui/index.js, input and the offline simulation, with a stand-in for the 3D actors (see ui-stage.html).
// window.stage = { ctx, ui, give(patch) } once the hero is in the world. `give` merges a patch into the player state the UI is told.
import { Vector3, PerspectiveCamera } from 'three';
import { Bus } from '../src/core/bus.js';
import { createGameClock } from '../src/core/gameClock.js';
import { detectQuality } from '../src/core/quality.js';
import { createInput } from '../src/core/input.js';
import * as UI from '../src/ui/index.js';
import * as Net from '../src/net/index.js';

const params = new URLSearchParams(location.search), canvas = document.getElementById('game'), bus = new Bus(), clock = createGameClock();
const updaters = [], camera = new PerspectiveCamera(53, 1, .3, 100); camera.lookAt(0, 0, 10);
const entities = new Map();
const ctx = window.__aetherion = {
  canvas, bus, camera, params, quality: detectQuality(), input: null, clock: { time: 0, dt: 0, frame: 0 }, render: { timeOfDay: 14 },
  gameplayNow: () => clock.now(), engine: { getFps: () => 60, getRenderWidth: () => innerWidth, getRenderHeight: () => innerHeight, fieldStats: () => null },
  addUpdate(fn, order = 50) { const item = { fn, order }; updaters.push(item); updaters.sort((a, b) => a.order - b.order); return () => updaters.splice(updaters.indexOf(item), 1); },
  setLoading(p, label) { bus.emit('loading', { p, label }); },
  actors: { entities, camera, forEach: (fn) => entities.forEach(fn), get: (id) => entities.get(id) ?? null, get player() { return entities.get(ctx.net?.selfId) ?? null; } },
  combat: { target: null, setTarget(id) { ctx.combat.target = id; bus.emit('combat:target', { id }); }, isEnemy: (a) => (typeof a === 'object' ? a : entities.get(a))?.kind === 'mob', cooldowns: {} },
};
ctx.input = createInput(canvas, bus);
const picture = new Image(); picture.src = params.get('still') || `/ui/realm/${(params.get('oath') || 'oath-09').slice(5)}.webp`;
const paint = () => { canvas.width = innerWidth; canvas.height = innerHeight; const g = canvas.getContext('2d'), s = Math.max(canvas.width / picture.width, canvas.height / picture.height); g.drawImage(picture, (canvas.width - picture.width * s) / 2, (canvas.height - picture.height * s) / 2, picture.width * s, picture.height * s); };
picture.onload = paint; addEventListener('resize', paint);

const read = (e) => { let a = entities.get(e.id); if (!a) entities.set(e.id, a = { id: e.id, position: new Vector3(), root: { rotation: { y: 0 } } }); const { x, y, z, ...rest } = e; Object.assign(a, rest); a.kind = e.kind ?? a.kind; a.position.set(x ?? a.position.x, y ?? a.position.y, z ?? a.position.z); a.level = e.lvl ?? e.level ?? a.level; if (e.hp != null) a.alive = e.hp > 0; };
bus.on('net:snap', (s) => { for (const e of s.ents) read(e); for (const id of s.gone ?? []) { entities.delete(id); bus.emit('actor:despawn', { id }); } });
bus.on('net:welcome', (w) => { if (w.you?.hotbar) ctx.combat.hotbar = w.you.hotbar; });
let paused = false; bus.on('ui:pause', (p) => { paused = !!p?.paused; ctx.net?.setPaused?.(paused); });
ctx.setLoading(.2, 'Kindling');
const ui = await UI.init(ctx); ctx.ui = ui; ctx.net = await Net.init(ctx);
let last = performance.now();
requestAnimationFrame(function tick(now) { requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!paused) { ctx.clock.time += dt; ctx.clock.dt = dt; } ctx.input.poll(); for (const u of updaters) if (!paused || u.order <= 0 || u.order >= 60) u.fn(paused ? 0 : dt); ctx.input.endFrame(); });
ctx.setLoading(1, 'Your covenant awaits');
const character = ctx.character = await ui.chooseCharacter();
window.picked = character;
if (params.get('hold') === 'loading') { ctx.setLoading(.46, 'Raising the sanctuary'); await new Promise(() => {}); }
await Promise.all([ui.loadScreens?.()]);
bus.emit('game:character', character);
await ctx.net.connect(character);
if (params.has('resume')) ctx.resumingStory = true;
ui.enterGame(); ctx.input.setEnabled(true); bus.emit('game:start', character); ctx.net.setPaused(false);
window.stage = { ctx, ui, give(patch) { ctx.net.you && Object.assign(ctx.net.you, patch); bus.emit('net:you', { ...ctx.net.you, ...patch }); } };
