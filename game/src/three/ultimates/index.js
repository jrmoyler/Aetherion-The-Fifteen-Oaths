// Director for the Oath Ultimates: turns the simulation's `ult` events into the show for that ultimate.
//
//   start  -> build (or reuse) the show for this caster, run its wind-up, start the camera and clip timelines
//   stage  -> the recipe's handler for that stage
//   end    -> fade and release; fail -> the same, without the camera
//
// Loaded after the title (main.js imports this file dynamically). Recipes are one module per Oath and are
// imported the first time that Oath's ultimate is needed; the local player's own is fetched as soon as
// the server names it, so the first cast does not wait on the network.
import { guardEffects } from '../fight-clarity.js';
import { ULTIMATE_BY_ID } from '../../../../shared/ultimates.js';
import { combatFloor } from '../../combat/surface.js';
import { createKit, createDusk, Show, ultTier, reducedTier, ULT_BUDGET } from './kit.js';
import { stuffClock } from './surface.js';

export { ULT_BUDGET };
// Vite rewrites only the call: testing `import.meta.glob` first is always false in a build, and the shows never load.
let RECIPES = null; try { RECIPES = import.meta.glob('./oath-*.js'); } catch { /* node: plain imports below */ }
const loadOath = (oath) => (RECIPES ? RECIPES[`./${oath}.js`]() : import(/* @vite-ignore */ `./${oath}.js`)).then((m) => m.default);

/** Build one show. Exported for the budget test and the capture page. */
export function buildShow(kit, def, recipes) {
  const show = new Show(kit, def);
  recipes[def.cls](show, kit, def);
  // a recipe that names no aftermath gets a plain one: its ground art and standing solids dim and stay a moment
  if (!show.linger) { show.linger = 1.4; show.plain = true; for (const l of show.layers) if (!l.follow && (l.lit || l.lift === 0.07)) { l.stay = true; l.auto = true; } }
  return show;
}

export function createDirector({ scene, quality = () => 'medium', ground = () => 0, actor = () => null, selfId = () => null, emit = () => {}, calm = () => false, flashScale = () => 1, shake = () => 1, eye = null, wall = null, daylight = () => 1, load = loadOath }) {
  let dusk = null; // made with the first ultimate of your own
  const kits = new Map(), pool = new Map(), live = new Map(), modules = new Map(), pending = new Map();
  const kitFor = (tier) => { let k = kits.get(tier); if (!k) kits.set(tier, (k = createKit(tier))); return k; };
  const recipesFor = (oath) => { let m = modules.get(oath); if (!m) { m = { ready: null, promise: null }; m.promise = load(oath).then((r) => { m.ready = r; return r; }); modules.set(oath, m); } return m; };

  function acquire(def, tier) {
    const key = `${def.id}|${tier}`; let list = pool.get(key); if (!list) pool.set(key, (list = []));
    let show = list.find((x) => !x.live);
    if (!show) { if (list.length >= 3) return null; show = buildShow(kitFor(tier), def, modules.get(def.oath).ready); list.push(show); scene.add(guardEffects(show.group)); }
    return show;
  }
  /** The veil lifts on the ultimate's last great beat, or a moment after it opens when it is a long one. */
  const darken = (def) => { if (!dusk) scene.add((dusk = createDusk()).mesh); let at = def.windup + 0.35; for (const [t, kind] of def.camera ?? []) if (kind === 'shake' && t <= 4) at = Math.max(at, t); dusk.start(def.school, 0.55 * daylight(), at + 0.12); };
  function begin(e, def) {
    const mine = e.src === selfId(), tier = mine ? ultTier(quality()) : reducedTier(ultTier(quality()));
    const show = acquire(def, tier); if (!show) return;
    const old = live.get(e.src); if (old && old !== show) old.live = false, old.group.visible = false;
    show.self = mine; show.calm = calm(); show.flashScale = flashScale(); show.ground = ground; show.actor = (id) => actor(id ?? e.src);
    show.cam = 0; show.clip = 0; show.src = e.src; show.eye = mine ? eye : null; show.wall = wall; live.set(e.src, show); show.begin(e); if (mine) darken(def);
  }
  function handle(e) {
    const def = ULTIMATE_BY_ID[e.id]; if (!def) return;
    if (e.op === 'start') {
      const m = recipesFor(def.oath);
      if (m.ready) return begin(e, def);
      const q = []; pending.set(e.src, q); // the first cast of an Oath this session: hold its stages until the module is in
      return m.promise.then(() => { if (pending.get(e.src) !== q) return; pending.delete(e.src); begin(e, def); for (const s of q) handle(s); }).catch((err) => { pending.delete(e.src); console.warn('[ultimates] recipe failed to load', def.oath, err); });
    }
    const q = pending.get(e.src); if (q) { q.push(e); return; }
    const show = live.get(e.src); if (!show || show.def !== def) return;
    if (e.op === 'stage') { try { show.emit(e.stage, e); } catch (err) { console.warn('[ultimates]', def.id, e.stage, err); } } else if (e.op === 'end' || e.op === 'fail') { show.end(e); if (show.self) dusk?.lift(); }
  }
  function update(dt) {
    stuffClock.value = (stuffClock.value + dt) % 600; dusk?.update(dt);
    for (const [src, show] of live) {
      if (show.ending <= 0) {
        // hero clips and camera ride the definition's own timelines: every hero performs, only your own moves your camera,
        // and reduced motion keeps the clips and drops the camera
        const cam = show.def.camera ?? [], per = show.def.perform ?? [];
        while (show.cam < cam.length && cam[show.cam][0] <= show.t) { const [, kind, k] = cam[show.cam++]; if (show.calm || !show.self) continue; if (kind === 'shake' && k >= 0.6) show.hold = 0.05 + 0.05 * k; if (kind === 'shake') emit('camera:shake', { strength: k * shake(), duration: 0.3 + k * 0.4 }); else emit('camera:kick', { strength: k * 0.4, fov: k * 5 }); }
        while (show.clip < per.length && per[show.clip][0] <= show.t) { const a = actor(src); try { a?.playAnim?.(per[show.clip][1], { ultimate: true }); } catch { /* an actor without that clip keeps its own */ } show.clip++; }
      }
      if (!show.update(dt)) live.delete(src);
    }
  }
  return {
    handle, update,
    /** Fetch (and build) an ultimate ahead of its first use. */
    preload(id) { const def = ULTIMATE_BY_ID[id]; if (!def) return Promise.resolve(); const m = recipesFor(def.oath); return m.promise.then(() => { const tier = ultTier(quality()); const key = `${def.id}|${tier}`; if (!pool.get(key)?.length) { const s = acquire(def, tier); if (s) s.live = false; } }).catch(() => {}); },
    /** Drop every GPU object (context loss); shows are rebuilt on demand. */
    dispose() { dusk?.dispose(); dusk = null; for (const list of pool.values()) for (const s of list) s.group.removeFromParent(); pool.clear(); live.clear(); pending.clear(); for (const k of kits.values()) k.dispose(); kits.clear(); },
    get active() { return live.size; },
    stats() { const out = {}; for (const [key, list] of pool) if (list[0]) out[key] = list[0].stats(); return out; },
  };
}

export function initUltimates(ctx) {
  const prefs = ctx.prefs ?? ctx.ui?.prefs;
  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const floor = (x, z) => { const y = ctx.actors?.player?.position?.y ?? 0; try { const h = combatFloor(ctx.world, x, z, y); return Number.isFinite(h) ? h : y; } catch { return y; } };
  const director = createDirector({
    scene: ctx.scene, quality: () => ctx.quality?.name ?? 'medium', ground: floor, actor: (id) => ctx.actors?.get?.(id) ?? null, selfId: () => ctx.net?.selfId ?? null,
    emit: (name, payload) => ctx.bus.emit(name, payload), calm: () => Boolean(media?.matches || prefs?.get?.('reduceMotion')), flashScale: () => ctx.flashScale ?? 1, shake: () => 1, eye: () => ctx.camera ?? null, wall: (...seg) => ctx.collision?.segmentHit?.(...seg, 0.3) ?? 1, daylight: () => 1 - 0.75 * (ctx.render?.dark ?? 0),
  });
  const offs = [
    ctx.bus.on('net:ev', (p) => { const e = p?.e ?? p; if (e?.type === 'ult' && e.op !== 'ready') director.handle(e); }),
    ctx.bus.on('net:you', (p) => { const id = (p?.you ?? p)?.ult?.id; if (id) director.preload(id); }),
    ctx.bus.on('render:restored', () => director.dispose()),
    ctx.addUpdate?.((dt) => director.update(Math.min(0.1, Math.max(0, dt))), 36),
  ];
  return { director, dispose() { for (const off of offs) off?.(); director.dispose(); } };
}
