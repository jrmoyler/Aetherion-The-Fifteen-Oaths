// Procedural audio (no sample files): ambient beds per biome, adaptive layered music per Oath
// (explore → combat → rift), layered combat SFX, stingers and UI sounds — all driven by bus events.
// Created by the UI module; unlocks on the first user gesture.
//
// Events consumed (all optional / defensive):
//   net:ev  cast · hit · heal · death · status · interrupt · level · loot · quest · discover
//           riftOpen · riftStart · riftWave · riftClear · riftFail · mastery
//   net:you (hp / mhp for the low-health heartbeat)
//   juice:hit · juice:kill · juice:combo (combat juice; de-duplicated against net:ev)
//   hit:landed {big} (ducks the music) · giant:near {x, z, strength} (a far rumble, before the thing itself)
//   combat:cast · player:region · player:moved · game:start · world:weather · player:splash
import { createEngine } from './engine.js';
import { createAmbience } from './ambience.js';
import { createMusic } from './music.js';
import { createSfx } from './sfx.js';
import { createCombatTracker, createMusicDirector, createThrottle, bestRarity } from './adaptive.js';
import { strikeTier } from '../combat/juice-logic.js';
import { OATH_BY_ID, SANCTUARY } from '@shared/oaths.js';
import { hotbarFor, ABILITY_BY_ID } from '@shared/abilities.js';

const SURFACE = { meadow: 'grass', forest: 'grass', highland: 'grass', cliffs: 'grass', volcanic: 'stone', glacial: 'snow', coast: 'sand', marsh: 'water', alpine: 'stone', canyon: 'stone', badlands: 'sand', plateau: 'stone', industrial: 'metal', terraces: 'wood' };
const nowS = () => performance.now() / 1000;

/** opts.listener() -> {x, z, heading}; opts.isSelf(id); opts.actorPos(id); opts.character() */
export function createAudio(ctx, opts = {}) {
  const E = createEngine();
  const amb = createAmbience(E);
  const music = createMusic(E);
  const sfx = createSfx(E);
  const director = createMusicDirector();
  const combat = createCombatTracker();
  const throttle = createThrottle();
  let scene = 'title';
  let region = null;
  let started = false;
  let hp = null, mhp = null;

  const isSelf = (id) => { try { return id != null && !!opts.isSelf?.(id); } catch { return false; } };
  const actor = (id) => { try { return ctx.actors?.get?.(id) || ctx.actors?.entities?.get?.(id) || null; } catch { return null; } };

  function pushMusicState() {
    if (!started) return;
    director.setScene(scene); director.setCombat(combat.inCombat); director.update(nowS());
    const st = director.state;
    if (st !== music.state || st === 'rift') music.setState(st, director.levels());
  }

  const startAll = () => {
    if (started || !E.ready) return;
    started = true;
    const weather = ctx.render?.weather;
    if (weather) amb.setWeather(weather.kind, weather.intensity);
    music.start();
    if (scene === 'title') { amb.setBiome('title'); music.setProfile('title'); } else if (region) applyRegion(region);
    sfx.setKey(music.key());
    pushMusicState();
  };
  const unlock = () => { if (E.unlock()) startAll(); };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { capture: true, passive: true });
  const visibility = () => { if (!E.ac) return; if (document.hidden) E.ac.suspend?.(); else E.ac.resume?.(); };
  document.addEventListener('visibilitychange', visibility);

  function applyRegion(oathId) {
    region = oathId;
    if (!E.ready || scene !== 'game') return;
    const o = OATH_BY_ID[oathId]; if (!o) return;
    amb.setBiome(o.biome); music.setProfile(oathId); sfx.setKey(music.key());
  }

  // ---- combat state: heat from player-involved events, polled for the slow exit
  const heat = (w) => { if (combat.add(w, nowS()) === 'enter') pushMusicState(); };
  const poll = setInterval(() => {
    try {
      const t = nowS();
      if (combat.update(t) === 'exit') pushMusicState();
      if (director.rift) { director.update(t); if (!director.rift) pushMusicState(); }
      // low-health heartbeat
      if (started && !ctx.net?.paused && scene === 'game' && hp != null && mhp > 0 && hp > 0 && hp / mhp < 0.3) {
        const lvl = 1 - hp / mhp / 0.3; if (throttle.allow('heart', t, 1.05 - 0.3 * lvl)) sfx.heartbeat(lvl);
      }
    } catch (err) { console.warn('[audio] poll', err); }
  }, 250);

  // ---- bus wiring
  const subscriptions = [];
  const bus = { on(type, fn) { if (ctx.bus?.on) subscriptions.push(ctx.bus.on(type, (p) => { try { fn(p); } catch (err) { console.warn('[audio]', type, err); } })); } };
  bus.on('weave:chime', ({ arrival }) => sfx.weave(arrival));
  const lastLocalCast = { t: 0 };
  let lastImpactT = -1, lastKill = { id: null, t: -1 };
  let pendingLoot = { rarity: null, t: -1 };
  bus.on('player:region', (p) => { const id = typeof p?.oath === 'string' ? p.oath : p?.oath?.id; if (id) applyRegion(id); });
  bus.on('game:start', (c) => { scene = 'game'; if (!region && c?.oath) region = c.oath; applyRegion(region); pushMusicState(); });

  const elementOfSlot = (slot) => {
    const c = opts.character?.(); if (!c) return null;
    try { const a = (ctx.combat?.hotbar?.length ? ctx.combat.hotbar : hotbarFor(c.oath, c.cls))[slot]; return a?.element || `basic_${c.cls}`; } catch { return null; }
  };
  bus.on('combat:cast', (p) => {
    const el = elementOfSlot(Number(p?.slot)); if (!el || p?.interrupted) return;
    lastLocalCast.t = performance.now();
    sfx.cast(el, null, null, Number(p?.slot) === 5 ? 1.5 : 1);
  });

  // A marked blow sounds as it lands, whether or not it finds anybody: until now only a hit was heard. Kept on the game's own clock,
  // so a pause holds it, and dropped with the creature's mark when the cast is broken.
  const falling = [], gameNow = () => ctx.gameplayNow?.() ?? performance.now();
  function expect(e, el) {
    const wind = Number(e.wind ?? e.castTime) || 0; if (wind < .3 || falling.length > 11) return;
    const along = e.shape === 'line' || e.shape === 'cone' ? Math.min(4, (Number(e.radius) || 4) / 2) : 0;
    falling.push({ src: e.src, move: e.move, el, at: gameNow() + wind * 1000, x: e.aim.x + (Number(e.dir?.x) || 0) * along, z: e.aim.z + (Number(e.dir?.z) || 0) * along, size: e.shape === 'line' ? Number(e.width) || 3 : Number(e.radius) || 4 });
  }
  function drop(src, move) { for (let i = falling.length - 1; i >= 0; i--) if (falling[i].src === src && (!move || !falling[i].move || falling[i].move === move)) falling.splice(i, 1); }
  const offFalling = ctx.addUpdate?.(() => {
    if (!falling.length) return; const t = gameNow();
    for (let i = falling.length - 1; i >= 0; i--) if (t >= falling[i].at) { const f = falling.splice(i, 1)[0]; if (t - f.at < 250) sfx.blast(f.el, f, opts.listener?.(), f.size); }
  }, 70);

  const posOf = (e, id) => (Number.isFinite(e?.x) ? { x: e.x, z: e.z } : opts.actorPos?.(id) || null);
  const handlers = {
    cast(e, L) {
      const a = ABILITY_BY_ID[e.ability];
      const el = e.element || a?.element || 'arcane';
      if (e.ability === 'mob/roar') { sfx.roar(opts.actorPos?.(e.src), L); return; }
      if (e.ability === 'mob/phase') { sfx.stinger('phase'); heat(1); return; }
      if (isSelf(e.target)) heat(0.6);
      if (e.telegraph && L && e.aim) {
        const d = Math.hypot(e.aim.x - L.x, e.aim.z - L.z);
        if (d < (Number(e.radius) || 4) + 6) { heat(0.8); if (throttle.allow('warn', nowS(), 0.35)) sfx.warn(e.aim, L, Number(e.castTime) || 1); }
        if (d < 60 && (!e.follow || e.locked)) expect(e, el);
      }
      if (isSelf(e.src) && performance.now() - lastLocalCast.t < 600) return;
      if (e.src == null && !e.telegraph) return;
      sfx.cast(el, opts.actorPos?.(e.src) || (e.aim ? { x: e.aim.x, z: e.aim.z } : null), L, 0.8);
    },
    hit(e, L) {
      const mine = isSelf(e.src), onMe = isSelf(e.dst);
      const el = e.element || ABILITY_BY_ID[e.ability]?.element;
      if (onMe) {
        if (e.dot) { if (throttle.allow('dot', nowS(), 1.2)) sfx.hurt(0.03, false); return; } // a burn ticks, it does not punch
        heat(1.2);
        const frac = mhp > 0 ? (Number(e.amount) || 0) / mhp : 0.1;
        sfx.hurt(frac, !!e.crit);
        if (e.block || frac > 0.12) sfx.impact(el, null, null, !!e.crit, { mine: false, block: !!e.block, joins: true }); // the body blow already speaks for a light hit
      } else {
        if (mine) heat(0.8);
        // arsenal-client: your basic attack sounds like its weapon; a blocked hit rings on the shield
        sfx.impact(el, posOf(e, e.dst), L, !!e.crit, { mine, weapon: mine && String(e.ability ?? '').startsWith('basic/') ? weaponVoice : null, block: !!e.block, tier: mine && String(e.ability ?? '').startsWith('basic/') ? strikeTier(ctx.actors?.player?.lastMove, ctx.actors?.player?.strikeLast).id : null });
      }
      lastImpactT = nowS();
    },
    heal(e, L) { if (isSelf(e.dst) && throttle.allow('heal', nowS(), 0.6)) sfx.heal(null, null); else if (throttle.allow('heal-o', nowS(), 0.4)) sfx.heal(opts.actorPos?.(e.dst), L); },
    death(e, L) {
      drop(e.id);
      if (isSelf(e.id)) { director.died(nowS()); combat.reset(nowS()); pushMusicState(); setTimeout(pushMusicState, 4200); return; }
      if (lastKill.id === e.id && nowS() - lastKill.t < 0.5) return;
      lastKill = { id: e.id, t: nowS() };
      const a = actor(e.id);
      const big = !!(a && (a.role === 'boss' || a.boss || a.kind === 'boss'));
      const mine = isSelf(e.killer);
      if (mine) heat(0.5);
      sfx.kill(a?.element || null, opts.actorPos?.(e.id), L, { mine, big });
    },
    dodged(e) { if (e.perfect && isSelf(e.dst)) sfx.move('perfectDodge'); },
    interrupt(e) { drop(e.id, e.move); if (isSelf(e.id)) sfx.interrupt(); },
    loot(e) { if (isSelf(e.id)) pendingLoot = { rarity: bestRarity(e.items) || 'common', t: nowS() }; },
    riftOpen(e, L) {
      const d = L && Number.isFinite(e.x) ? Math.hypot(e.x - L.x, e.z - L.z) : 0;
      if (d < 260) sfx.stinger('riftOpen', d < 80 ? 1 : 0.5);
    },
    riftStart(e) { director.riftStart(e.id, nowS(), { waves: e.waves, timeLimit: e.timeLimit }); sfx.stinger('riftStart'); pushMusicState(); },
    riftWave(e) { director.riftWave(e.id, e.wave, e.waves, nowS()); if ((Number(e.wave) || 0) > 1) sfx.stinger('riftWave', e.wave, e.waves); pushMusicState(); },
    riftClear(e) { director.riftEnd(e.id); sfx.stinger('riftClear'); pushMusicState(); },
    riftFail(e) { director.riftEnd(e.id); sfx.stinger('riftFail'); pushMusicState(); },
    mastery() { sfx.stinger('mastery'); },
  };
  bus.on('net:ev', (p) => {
    const e = p?.e ?? p; if (!e?.type) return;
    const h = handlers[e.type]; if (!h || !E.ready) return;
    h(e, opts.listener?.());
  });
  let weaponVoice = null; // arsenal-client: feel.sfx of the weapon in hand
  bus.on('net:you', (y) => { const voice = (y?.you ?? y)?.hotbar?.[0]?.feel?.sfx; if (voice !== undefined) weaponVoice = voice ?? null; });
  bus.on('net:you', (y) => { if (!y) return; if (Number.isFinite(y.hp)) hp = y.hp; if (Number.isFinite(y.mhp)) mhp = y.mhp; if (y.alive === false) hp = 0; });

  // combat juice (another module; may not exist). net:ev already played the sound, so only
  // fill in when no hit/kill was heard just now.
  bus.on('juice:hit', (j) => {
    if (!j || nowS() - lastImpactT < 0.12) return;
    if (j.targetIsPlayer) { heat(1.2); sfx.hurt(0.1, !!j.crit); } else { heat(0.8); sfx.impact(j.element, null, null, !!j.crit, { mine: true, weapon: j.weapon ?? null }); }
    lastImpactT = nowS();
  });
  bus.on('juice:kill', (j) => {
    if (!j) return;
    if (j.id != null && lastKill.id === j.id && nowS() - lastKill.t < 0.5) return;
    lastKill = { id: j.id, t: nowS() };
    sfx.kill(j.element, Number.isFinite(j.x) ? { x: j.x, z: j.z } : null, opts.listener?.(), { mine: true });
  });
  bus.on('juice:combo', (j) => {
    const n = Number(j?.count) || 0;
    if (n >= 3 && (n % 5 === 0 || n === 3) && throttle.allow('combo', nowS(), 0.15)) sfx.combo(n);
  });

  // A heavy blow (a finisher, the fall of an elite or a boss, an explosion) takes the music down for a moment.
  bus.on('hit:landed', (p) => { if (p?.big) E.hitDuck(); });
  // The nearer it is, the sooner it calls again.
  bus.on('giant:near', (p) => { const k = Math.max(0, Math.min(1, Number(p?.strength ?? .5))); if (E.ready && k > .02 && throttle.allow('giant', nowS(), 17 - 8 * k)) sfx.giant(Number.isFinite(p?.x) ? p : null, opts.listener?.(), k); });

  // the body in motion
  const surfaceHere = () => { const p = ctx.actors?.player?.position; return p ? surfaceAt(p) : 'earth'; };
  bus.on('player:jump', () => sfx.move('jump'));
  bus.on('player:dodge', () => { acc = 0; sfx.move('dodge'); });
  bus.on('player:step-in', () => { acc = 0; sfx.move('stepIn'); });
  bus.on('player:land', (p) => { acc = 0; const f = Math.min(1, Math.max(0, ((p?.impactSpeed ?? 0) - 4) / 14)); sfx.move(p?.kind === 'hard' || p?.kind === 'crash' ? 'landHard' : 'land', f); sfx.footstep(surfaceHere(), 1.2); });
  bus.on('player:glide', ({ on }) => { sfx.move(on ? 'glideOpen' : 'glideClose'); if (!on) sfx.wind(0); });
  bus.on('player:mount', ({ on }) => { if (on) sfx.move('mount'); });
  // The walk cycle is phase-locked to the measured heel strikes (three/anim-graph.js), so the step sounds as the foot lands.
  let foot = -1;
  const gait = () => { const an = ctx.actors?.player?.body?.animator; return Number.isFinite(an?.phase) ? an : null; };
  const offBody = ctx.addUpdate?.(() => {
    const me = ctx.actors?.player, c = me?.controller; if (!E.ready || !c) return;
    sfx.wind(c.glide && !ctx.net?.paused ? c.glide.s : 0);
    const an = gait(); if (!an) return;
    const half = an.phase < .5 ? 0 : 1, v = c.groundSpeed ?? 0;
    if (half !== foot && foot >= 0 && an.state === 'loco' && c.grounded && !c.mount && v > .6 && !ctx.net?.paused) sfx.footstep(surfaceHere(), Math.max(.45, Math.min(1.5, v / 6)));
    foot = half;
  }, 70);

  // footsteps from player:moved cadence
  let last = null, acc = 0, lastT = 0;
  bus.on('player:moved', (p) => {
    if (!p || !Number.isFinite(p.x) || (gait() && !ctx.actors.player.controller?.mount)) return;
    const now = performance.now();
    if (last) {
      const dt = Math.max(0.001, (now - lastT) / 1000);
      const d = Math.hypot(p.x - last.x, p.z - last.z); const dy = Math.abs((p.y ?? 0) - (last.y ?? 0));
      const speed = d / dt;
      if (speed > 18 || dt > 0.6) acc = 0; // teleport / stall
      else if (dy / dt < 4 && ctx.actors?.player?.controller?.grounded !== false) {
        acc += d;
        const stride = speed > 7 ? 2.4 : speed > 4.5 ? 2.0 : 1.5;
        if (acc >= stride) { acc = 0; sfx.footstep(surfaceAt(p), Math.min(1.5, speed / 6)); }
      }
    }
    last = { x: p.x, y: p.y, z: p.z }; lastT = now;
  });
  function surfaceAt(p) {
    const o = OATH_BY_ID[region]; if (!o) return 'earth';
    try { // what is really underfoot: rain, puddles and snow speak over the paving
      const s = ctx.surface?.sample?.(p.x, p.z);
      if (ctx.world?.isWater?.(p.x, p.z) || (s?.wetness ?? 0) > .75) return 'water';
      if ((s?.snow ?? 0) > .35) return 'snow';
    } catch { /* ignore */ }
    if (Math.hypot(p.x - o.center[0], p.z - o.center[1]) < SANCTUARY.cityRadius) return 'stone';
    return SURFACE[o.biome] || 'earth';
  }
  bus.on('home:room', (p) => amb.setRoom(p?.oath ?? null));
  bus.on('world:weather', (w) => amb.setWeather(w?.kind, w?.intensity));
  bus.on('player:splash', ({ impactSpeed = 0 }) => {
    if (!E.ready) return;
    const force = Math.min(1, Math.abs(impactSpeed) / 9);
    sfx.move('splash', force);
  });

  return {
    dispose() {
      for (const ev of ['pointerdown', 'keydown', 'touchend']) removeEventListener(ev, unlock, true);
      document.removeEventListener('visibilitychange', visibility);
      clearInterval(poll);
      subscriptions.forEach(off => off?.()); offBody?.(); offFalling?.();
      music.stop(); amb.dispose(); sfx.dispose(); E.dispose();
    },
    unlock,
    ui: (name) => {
      if (name === 'loot') { const r = nowS() - pendingLoot.t < 1 ? pendingLoot.rarity : 'common'; pendingLoot.t = -1; sfx.loot(r); return; }
      sfx.ui(name);
    },
    mumble: (text) => sfx.mumble(text),
    previewWarning() { unlock(); sfx.warn(null, null, 1.5); },
    setVolumes: (v) => E.setVolumes(v),
    setScene(s) { scene = s; if (!E.ready) return; if (s === 'title') { amb.setBiome('title'); music.setProfile('title'); } else applyRegion(region); pushMusicState(); },
    setRegion: applyRegion,
    setWeather: (k, i) => amb.setWeather(k, i),
    cast: (el, pos) => sfx.cast(el, pos, opts.listener?.()),
    impact: (el, pos, crit) => sfx.impact(el, pos, opts.listener?.(), crit),
    stinger: (name, ...a) => sfx.stinger(name, ...a),
    get musicState() { return director.state; },
    get context() { return E.ac; },
    get sfxBus() { return E.sfx; }, get reverbSend() { return E.reverbSend; }, // ultimates: voices join the limited SFX bus
  };
}

/** Standalone init(ctx) for symmetry with other modules (the UI normally creates audio itself). */
export async function init(ctx) {
  try { return createAudio(ctx); } catch (err) { console.warn('[audio] init failed', err); return { unlock() {}, ui() {}, setVolumes() {}, setScene() {}, setRegion() {}, setWeather() {}, cast() {}, impact() {}, stinger() {} }; }
}
