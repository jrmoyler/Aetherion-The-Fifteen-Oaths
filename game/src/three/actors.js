import { createForegroundCutaway, scenery } from './foreground.js';
import { prefs } from '../ui/prefs.js';
import { storyHeading } from '../ui/questNavigation.js';
// actors/ — characters, local controller, camera, remote entities, creatures, NPCs,
// nameplates, selection ring. API per game/CONTRACTS.md.
import { ACTOR_CAPS, actorShown, fadeStep, poseInterval } from './actorVisibility.js';
import { tickForge } from './forge/clock.js'; // arsenal-client
import { wearArmor } from './arsenal-armor.js';
import { addContactShadow } from './contactShadow.js';
import { Vector3, Raycaster, Vector2 } from 'three';
import { createView } from './in-view.js';
import { OATH_BY_ID, OATHS, CLASSES } from '@shared/oaths.js';
import { CREATURES, ARCHETYPES } from '@shared/creatures.js';
import { heightAt } from '@shared/terrain.js';
import { Actor, INTERP_DELAY } from './actor.js';
import { BodyFactory } from './models.js';
import { AssetLibrary } from './models.js';
import { OrbitCamera } from './camera.js';
import { PlayerController, TUNING } from '../actors/controller.js';
import { strikeTier } from '../combat/juice-logic.js';
import { Nameplates } from './nameplates.js';
import { startReaction, applyReaction } from './juice-react.js';
import { bindFlash } from './hit-flash.js';
import { flex, unflex } from './squash.js';
import { installAnimGraph } from './anim-graph.js';
import { ABILITY_BY_ID } from '@shared/abilities.js';
import { strikeClips } from '@shared/signatures.js';
import { dressCharacter } from './character/dress.js';
import { createTravel } from './mount/index.js'; // motion
import { dressDenizen } from './denizens.js';
import { soilBody } from './bodySoil.js';
import { castRole, PACKED, roleDyes } from './townsfolk/cast.js';
import { dyeCloth } from './townsfolk/dye.js';
import { forerunner } from './creature/forerunner.js'; // the realm's creatures, fetched before they are met
import * as creatures from './creature/index.js'; // creature-client: mob dress, flight, strikes, boss beats
const outfitKey = (oath, cls) => `${oath}-${cls}`;


export async function initActors(ctx) {
  return createActors(ctx);
}

function createActors(ctx) {
  const cleanup = [];
  const on = (event, fn) => { const off = ctx.bus.on(event, fn); if (typeof off === 'function') cleanup.push(off); };
  const scene = ctx.scene;
  // Animation, interpolation and entity expiry share the local Story clock.
  // Online play continues to follow elapsed time.
  const actionTime = () => (ctx.gameplayNow?.() ?? performance.now()) / 1000;
  scene.metadata = { ...(scene.metadata ?? {}), quality: ctx.quality?.name };
  const caps = ACTOR_CAPS[ctx.quality?.name] ?? ACTOR_CAPS.high;
  const compact = ctx.quality?.handheld || ctx.quality?.name === 'low';
  const detailLimit = compact ? 2 : ctx.quality?.name === 'ultra' ? 8 : 4;
  const assets = new AssetLibrary(ctx);
  const travel = createTravel(ctx, assets); // motion: glider and mount bodies
  const factory = new BodyFactory(ctx);
  const ahead = forerunner(assets, { bodies: !compact }); cleanup.push(() => ahead.stop()); // phones keep only what they show
  const orbit = new OrbitCamera(ctx);
  const plates = new Nameplates(ctx);
  const entities = new Map();
  let selfId = ctx.net?.selfId ?? null;
  let player = null;
  let controller = null;
  const shadowSet = new Set();
  const deckGround = (x, z, y, step) => shadowGround(x, z, y - controller.deck, step) + controller.deck;
  const shadowGround = (x, z, y, step) => ctx.collision?.groundAt(x, z, y, step) ?? heightAt(x, z);
  const shadowWater = (x, z) => ctx.world?.waterLevelAt?.(x, z) ?? -Infinity;
  // Foot IK ground: structures (plazas, stairs) through collision, terrain (shared heightfield) otherwise.
  const animGround = (x, z, y) => { const g = ctx.collision?.groundAt?.(x, z, y); return Number.isFinite(g) ? g : heightAt(x, z); };
  const IK_TIER = ctx.quality?.name !== 'low';
  let sortT = 0;
  let snapOffset = null;
  const pending = [];
  let disposed = false;

  // camera
  scene.activeCamera = orbit.cam;
  try { ctx.render?.attachCamera?.(orbit.cam); } catch (e) { console.warn('[actors] attachCamera failed', e); }
  const p0 = ctx.params;
  const previewOath = OATH_BY_ID[p0?.get?.('oath')] ?? OATHS[3];
  orbit.pivot.set(previewOath.center[0], heightAt(previewOath.center[0], previewOath.center[1]) + 4, previewOath.center[1]);

  // warm the template for a URL-chosen character to avoid a hitch on spawn
  if (p0?.get?.('oath')) { try { factory.humanoidTemplate(outfitKey(p0.get('oath'), p0.get('cls') ?? 'ninja')); } catch (e) { console.warn(e); } }

  const api = {
    camera: orbit.cam,
    createGuide: (position) => plates.createGuide(position),
    player: null,
    entities,
    get: (id) => (id === selfId || id === 'self' ? player : entities.get(id)) ?? null,
    forEach(fn) { if (player) fn(player); for (const a of entities.values()) fn(a); },
    pick, nearestHostile,
    spawnLocal: (st) => spawn({ ...st, k: st.k ?? 'n' }, true),
    despawnLocal: (id) => despawn(id, true),
    /** The hero's mount and wing, built before they are first called for (first-use.js). */
    prepareTravel(mt) { if (player?.body) travel.ready(player, mt); },
    populateNpcSpots,
    setFrozen(b) { if (controller) controller.frozen = !!b; },
    tuning: TUNING,
    orbit,
    factory,
    assets,
    async ready() {
      if (!player) return;
      await player.ready;
      // Stage a fresh local hero facing the contact before the first arrival shot.
      // Preserve the saved stance and authoritative online orientation.
      if (ctx.net?.mode !== 'offline' || ctx.resumingStory) return;
      const heading = storyHeading(player.position, ctx.ui?.state?.quests);
      if (heading != null) controller.yaw = player.root.rotation.y = heading;
    },
    dispose() { disposed = true; for (const off of cleanup) off(); orbit.dispose(); travel.dispose(); assets.dispose(); for (const actor of [...entities.values()]) finalize(actor); player?.contactShadow?.dispose(); player?.dispose(); },
    lineup,
  };

  // --------------------------------------------------------------- bodies
  function makeBody(actor) {
    const desc = { kind: actor.kind, identity: actor.id, oath: actor.oath, cls: actor.cls, model: actor.model, runSpeed: CLASSES[actor.cls]?.moveSpeed, noWeapon: actor.kind === 'npc' && actor.title === 'chronicler' };
    actor.body = factory.createProcedural(desc, actor.root);
    actor.radius = actor.body.radius;
    actor.body.setFade(0);
    if (!actor.alive) actor.body.animator.setState('dead');
    actor.ready = tryUpgrade(actor, desc);
    actor.ready.catch(error => { console.error('[actors] asset failure', error); });
  }
  // Forged gear: the local player carries the weapon they have equipped; other adventurers carry their
  // discipline's canon piece at the lightest LOD. Creatures and townsfolk carry nothing.
  // Forged armor: the local player wears each armor piece they have equipped, fitted and skinned to their own body.
  const ARMOR_SLOTS = ['head', 'chest', 'hands', 'legs', 'feet', 'trinket'];
  let equippedArmor = '';
  cleanup.push(prefs.subscribe((key) => { if (key === 'oathLook') for (const actor of entities.values()) dressArmor(actor); }));
  function dressArmor(actor) {
    if (!actor?.body || actor.disposed || actor.kind !== 'player') return;
    // arsenal-client: other adventurers wear what their public gear names, except on the low tier.
    // With "keep Oath look" (prefs.oathLook, on unless switched off) the costume stays and the gear shows as trim.
    const body = actor.body, worn = actor === player ? equippedArmor : ctx.quality?.name === 'low' ? '' : (Array.isArray(actor.gear?.a) ? actor.gear.a.filter((key) => typeof key === 'string').slice(0, 6).join('|') : ''), want = worn && prefs.get('oathLook') !== false ? `trim|${worn}` : worn;
    if (body.armorPending?.outfit === want) return;
    // Invalidate an older load even when the requested outfit is already visible.
    body.armorPending = null;
    if ((body.arsenalArmor ?? '') === want || body.armorUnfit === want) return;
    const undress = () => {
      if (!body.armorHandle) return;
      for (const mesh of body.armorHandle.meshes) { const at = body.meshes.indexOf(mesh); if (at >= 0) body.meshes.splice(at, 1); }
      body.armorHandle.dispose(); body.armorHandle = null;
    };
    if (!want) { undress(); body.arsenalArmor = ''; return; }
    if (!body.releaseArmor) {
      const disposeBody = body.dispose.bind(body);
      body.releaseArmor = undress;
      body.dispose = () => {
        body.armorPending = null;
        body.releaseArmor();
        disposeBody();
      };
    }
    const request = { outfit: want };
    body.armorPending = request;
    wearArmor(body, want.split('|'), actor).then((handle) => {
      if (body.armorPending !== request) { handle?.dispose(); return; } // a newer outfit was asked for meanwhile
      body.armorPending = null;
      if (actor.body !== body || actor.disposed) { handle?.dispose(); return; }
      if (!handle) { body.armorUnfit = want; return; } // no skeleton to fit, or nothing loaded: do not ask again
      undress();
      body.armorUnfit = null; body.armorHandle = handle; body.arsenalArmor = want;
      // Followed by setFade/dispose like the rest of the body.
      body.meshes.push(...handle.meshes); bindFlash(actor);
      body.setFade(1);
    }).catch((error) => { if (body.armorPending === request) body.armorPending = null; console.warn('[arsenal] Armor fit failed', error); });
  }
  // arsenal-client: what an adventurer carries. You: the equipment you were sent (drawn weapon, off hand, stowed
  // second weapon). Others: their public gear at the far LOD. With neither, the discipline's canon piece.
  // The carry code (holds, weapon classes, code-built weapons) arrives with the first adventurer, not with the title.
  let equipment = null, arsenalModule = null;
  const arsenal = () => (arsenalModule ??= import('./arsenal.js'));
  function carryWeapon(actor) {
    if (!actor?.body || actor.disposed || actor.kind !== 'player') return;
    const self = actor === player, body = actor.body, gear = actor.gear;
    arsenal().then(({ loadoutParts, carryArsenal }) => {
      if (actor.body !== body || actor.disposed) return;
      const parts = loadoutParts({ equipment: self ? equipment : null, gear: self ? null : gear, oath: actor.oath, cls: actor.cls, thin: ctx.quality?.name === 'low' });
      const want = parts.map((part) => `${part.id}:${part.rarity}:${part.element ?? ''}:${part.stowed ? 1 : 0}`).join('|');
      if (body.arsenalWant === want) return;
      body.arsenalWant = want;
      const lod = self && ctx.quality?.name !== 'low' ? 1 : 2;
      return Promise.all(parts.map((part) => carryArsenal(body, part.id, { lod, actorRoot: actor.root, rarity: part.rarity, element: part.element, stowed: part.stowed }).catch(() => null))).then((handles) => {
        const mine = handles.filter(Boolean);
        // A newer loadout was asked for meanwhile, or the body was replaced: these are not wanted.
        if (body.arsenalWant !== want || actor.body !== body || actor.disposed) { for (const handle of mine) handle.dispose(); return; }
        for (const old of body.arsenalHandles ?? []) old.dispose();
        body.arsenalHandles = mine; body.arsenalHandle = mine[0] ?? null; bindFlash(actor);
        // The carry follows the body's fade and disposal by itself (arsenal.js); it owns its materials.
        body.setFade(self ? 1 : actor.fade ?? 1);
      });
    }).catch((error) => console.warn('[arsenal] Carry failed', error));
  }
  async function tryUpgrade(actor, desc) {
    const resident = actor.kind === 'npc';
    if (resident) desc = { ...desc, role: actor.title, noWeapon: true };
    let url = null;
    if (actor.prop) return; // creature-client: a wardstone or egg sac is built in creature/props.js, not a creature
    if (actor.kind === 'mob') { if ((!actor.creature && !ARCHETYPES[actor.model]) || (actor.own != null && !actor.creature?.pet)) { const pet = creatures.creatureOf(actor); if (pet) { actor.creature = pet; desc = { ...desc, creature: pet, oath: pet.oath }; } } // creature-client: pets get a body
      const arch = actor.creature?.archetype ?? (ARCHETYPES[actor.model] ? actor.model : null); if (arch) url = await assets.creatureUrl(arch, actor.oath ?? actor.creature?.oath, actor.creature?.id); }
    else url = resident ? assets.folkUrl(castRole(actor.title, actor.oath)) : assets.characterUrl(outfitKey(actor.oath, desc.cls));
    if (!url || disposed || actor.disposed) return;
    const wardrobeReady = actor.kind === 'mob' ? assets.load(assets.base + 'denizens.glb') : null;
    const pack = resident && PACKED.has(actor.title) ? (await import('./townsfolk/props.js').catch(() => null))?.carryPack : null;
    const container = await assets.load(url);
    if (disposed || actor.disposed || actor.bodyUrl === url) return;
    if (!container) { if (actor.isSelf) throw new Error('Your character model could not load. Please retry when connected.'); return; }
    // Pin the source through the second await. Otherwise a crowd arriving
    // before the wardrobe can evict this model while it still has no body.
    const release = container.retainBody?.();
    let nb;
    try {
      const wardrobe = await wardrobeReady;
      if (disposed || actor.disposed || actor.bodyUrl === url) return;
      nb = factory.createGltf(container, desc, actor.root);
      const wet = ctx.world?.wetness ?? { value: 0 };
      if (actor.kind === 'mob') dressDenizen(nb, desc, wardrobe, wet, compact);
      if (resident) { const look = OATH_BY_ID[actor.oath]; dyeCloth(nb.meshes.find((m) => m.isSkinnedMesh), ...roleDyes(actor.title, actor.oath, look.palette)); pack?.(nb, actor.title); }
      if (actor.kind === 'player' || actor.creature?.person) dressCharacter(nb, url, { compact, local: !!actor.isSelf, wet });
      nb.soil = soilBody(nb, ctx, { floats: ['wraith', 'wisp'].includes(actor.creature?.archetype) }); // mud and snow on boots and hems
      // Layered animation graph (state machine, masked action layer, IK, look-at, springs). Falls back to the
      // models.js animator when it cannot be built.
      try { installAnimGraph(nb, container, { kind: actor.kind, creature: actor.creature, role: desc.role, identity: desc.oath && desc.cls ? `${desc.oath}-${desc.cls}` : desc.role ?? desc.name ?? actor.id, quality: ctx.quality?.name ?? 'high', ground: animGround }); } catch (e) { console.warn('[actors] animation graph unavailable', e); }
      const old = actor.body;
      // Promote assets without resetting an in-flight jump, cast, visibility or fade.
      const previous = old?.animator;
      nb.animator.setState(previous?.state ?? 'loco');
      nb.animator.stateT = previous?.stateT ?? 0;
      nb.animator.speed = previous?.speed ?? 0;
      nb.animator.yawVel = previous?.yawVel ?? 0;
      nb.animator.backwards = previous?.backwards ?? false;
      nb.animator.lateral = previous?.lateral ?? 0;
      nb.animator.forward = previous?.forward ?? 1;
      nb.animator.channel = previous?.channel ?? false;
      // The figure appears when it has a body, not when the server first named it: a slow load used to swallow the fade.
      if (actor !== player && !actor.bodyUrl && actor.fadeDir > 0) actor.fade = 0;
      nb.setVisible(actor.visible);
      nb.setFade(actor === player ? 1 : actor.fade);
      shadowSet.delete(actor); removeShadows(old);
      if (actor !== player) removeShadows(nb); // Wait for the distance-sorted caster budget.
      old?.dispose();
      actor.body = nb; actor.bodyUrl = url; actor.radius = nb.radius;
      if (actor === player) { if (controller) controller.actor = player; addShadows(nb); }
      carryWeapon(actor); dressArmor(actor);
      if (actor.kind === 'mob') creatures.adoptBody(actor, creatureEnv, { url }); // creature-client
      else if (actor !== player && !actor.isSelf) for (const mesh of nb.meshes) cutaway.bindBody(mesh.material, actor);
      bindFlash(actor, nb.root); // in the program before it is first linked
      // The first of its kind fades in once its shaders are linked, instead of stopping the game as it steps into view.
      if (actor !== player && !actor.isSelf && ctx.render?.warm) { actor.warming = nb; ctx.render.warm(actor.root, 1200).finally(() => { if (actor.warming === nb) actor.warming = null; }); }
    } catch (e) {
      if (nb && actor.body !== nb) nb.dispose();
      console.warn('[actors] GLB swap failed', url, e);
      if (actor.isSelf) throw e;
    } finally {
      release?.();
    }
  }
  // creature-client: what the creature runtime may reach.
  const cutaway = createForegroundCutaway(); // bosses between the lens and the hero
  const creatureEnv = { cutaway, brew: (...a) => ctx.vfx?.brew?.(...a), warm: (object) => ctx.render?.warm?.(object), get calm() { return !!orbit?.reducedMotion; }, get flashScale() { return ctx.flashScale ?? 1; }, quality: ctx.quality, groundAt: heightAt, scene, bus: ctx.bus, linkPartner(a) { let best = null, bd = 900; for (const o of entities.values()) { if (o === a || o.kind !== 'mob' || !o.alive || !o.afx?.some?.((x) => /link|tether|bond|chain/.test(x))) continue; const d = (o.position.x - a.position.x) ** 2 + (o.position.z - a.position.z) ** 2; if (d < bd) { bd = d; best = o; } } return best; } };
  assets.onChange(() => { api.forEach((a) => { if (!a.bodyUrl) tryUpgrade(a, { kind: a.kind, identity: a.id, oath: a.oath, cls: a.cls, model: a.model, runSpeed: CLASSES[a.cls]?.moveSpeed, noWeapon: a.kind === 'npc' && a.title === 'chronicler' }); }); });
  assets.start();

  function addShadows(body) { if (!body || !ctx.render?.addShadowCaster) return; for (const m of body.meshes) if (!m.userData.noShadow) ctx.render.addShadowCaster(m, false); }
  function removeShadows(body) { if (!body || !ctx.render?.removeShadowCaster) return; for (const m of body.meshes) ctx.render.removeShadowCaster(m); }

  // --------------------------------------------------------------- spawn / despawn
  function spawn(st, local = false) {
    if (entities.has(st.id)) return entities.get(st.id);
    const a = new Actor(scene, st, { actionTime });
    a.contactShadow = addContactShadow(a, a.creature?.radius ?? .55, !!ctx.quality?.shadows);
    a.local = local;
    if (st.x != null) { a.root.position.set(st.x, st.y ?? heightAt(st.x, st.z), st.z); a.prevX = st.x; a.prevZ = st.z; }
    makeBody(a);
    a.plate = plates.create(a);
    entities.set(a.id, a); sortT = 0;
    ctx.bus.emit('actor:spawn', { id: a.id, kind: a.kind, name: a.name, actor: a });
    return a;
  }
  function despawn(id, immediate = false) {
    const a = entities.get(id);
    if (!a) return;
    if (immediate) return finalize(a);
    a.fadeDir = -1; a.goneAt = actionTime();
  }
  function finalize(a) {
    if (a.kind === 'mob') creatures.forget(a); // creature-client
    travel.forget(a); // motion
    entities.delete(a.id);
    a.disposed = true;
    if (shadowSet.has(a)) { removeShadows(a.body); shadowSet.delete(a); }
    a.contactShadow?.dispose();
    plates.remove(a.plate);
    a.dispose();
    ctx.bus.emit('actor:despawn', { id: a.id });
  }

  // --------------------------------------------------------------- local player
  function ensurePlayer(character, pos) {
    if (player) { if (pos) controller.teleport(pos.x, pos.y, pos.z, pos.ry); return player; }
    const ch = character ?? ctx.character ?? { name: 'Wayfarer', oath: previewOath.id, cls: 'ninja' };
    const st = { id: selfId ?? 'self', k: 'p', name: ch.name, oath: ch.oath, cls: ch.cls, lvl: 1, hp: CLASSES[ch.cls]?.hp ?? 120, mhp: CLASSES[ch.cls]?.hp ?? 120 };
    player = new Actor(scene, st, { isSelf: true, actionTime });
    player.contactShadow = addContactShadow(player, .55, !!ctx.quality?.shadows);
    makeBody(player);
    player.body.setFade(1);
    controller = new PlayerController(ctx, player, () => orbit.yaw);
    player.controller = controller;
    api.player = player;
    const sp = pos ?? spawnPoint(ch);
    controller.teleport(sp.x, sp.y, sp.z, sp.ry ?? 0);
    ctx.world?.focus?.(sp.x, sp.z);
    orbit.follow(player, true);
    addShadows(player.body);
    ctx.bus.emit('actor:spawn', { id: player.id, kind: 'player', name: player.name, actor: player, self: true });
    return player;
  }
  function spawnPoint(ch) {
    const sp = ctx.params?.get?.('spawn');
    if (sp) { const [x, z] = sp.split(',').map(Number); if (Number.isFinite(x) && Number.isFinite(z)) return { x, y: heightAt(x, z), z }; }
    const sanct = ctx.architecture?.sanctuaries?.find?.((s) => s.oathId === ch.oath);
    if (sanct?.spawn) return { x: sanct.spawn.x, y: sanct.spawn.y, z: sanct.spawn.z, ry: sanct.spawn.ry };
    const o = OATH_BY_ID[ch.oath] ?? OATHS[0];
    const x = o.center[0] + 12, z = o.center[1] - 18;
    return { x, y: heightAt(x, z), z };
  }

  // --------------------------------------------------------------- net
  on('game:character', (ch) => ensurePlayer(ch));
  on('net:welcome', (w) => {
    if (w?.id) { selfId = w.id; if (player) player.id = w.id; }
    const you = w?.you;
    const pos = you && Number.isFinite(you.x) ? { x: you.x, y: you.y, z: you.z, ry: you.ry } : null;
    if (player && pos) controller.teleport(pos.x, pos.y, pos.z, pos.ry);
    else if (!player && ctx.character) ensurePlayer(ctx.character, pos);
    if (you && player) applyYou(you);
  });
  on('net:you', (m) => { const you = m?.you ?? m; if (you && player) applyYou(you); });
  on('net:you', (m) => {
    const equipment = (m?.you ?? m)?.equipment; if (!equipment) return;
    const next = ARMOR_SLOTS.map((slot) => equipment[slot]?.arsenal).filter(Boolean).join('|');
    equippedArmor = next;
    // Also catches a body that finished loading before the player was known.
    if (player) dressArmor(player);
  });
  // arsenal-client: an equipment object without a weapon means the hand is empty (unequipping used to leave it there).
  on('net:you', (m) => { const next = (m?.you ?? m)?.equipment; if (!next) return; equipment = next; if (player) carryWeapon(player); });
  function applyYou(you) {
    if (you.hp != null) player.hp = you.hp;
    if (you.mhp != null) player.mhp = you.mhp;
    if (you.level != null || you.lvl != null) player.level = you.level ?? you.lvl;
    if (you.hp != null) setAlive(player, you.hp > 0);
  }
  function setAlive(a, alive) {
    if (a.alive === alive || (!alive && ctx.awaitsBlow?.(a.id))) return;
    a.alive = alive;
    a.deadT = 0;
    if (!alive) {
      a.predictedCasts?.clear();
      a.castUntil = 0; a.castAnim = null; a._lunge = null;
    }
    a.body?.animator.setState(alive ? 'loco' : 'dead');
  }
  on('net:snap', (snap) => {
    if (!snap?.ents) return;
    const now = actionTime();
    let t = now;
    if (Number.isFinite(snap.time)) {
      const st = snap.time / 1000, est = now - st;
      snapOffset = snapOffset == null || est < snapOffset ? est : snapOffset + (est - snapOffset) * 0.02;
      t = st + snapOffset;
    }
    for (const e of snap.ents) {
      if (e.id === selfId || (player && e.id === player.id)) {
        if (e.hp != null) player.hp = e.hp; if (e.mhp != null) player.mhp = e.mhp; if (e.lvl != null) player.level = e.lvl;
        if (e.anim === 'dead' || (e.hp != null && e.hp <= 0)) setAlive(player, false); else if (e.hp > 0) setAlive(player, true);
        // motion: slows, roots and stuns reach the local feet; the sim grants and takes the mount
        if (e.fx) controller?.setStatuses(e.fx);
        if (e.mv !== undefined) controller?.setMounted(e.mv === 'ride', e.mt);
        continue;
      }
      if (e.k === 'o') continue; // world objects (nodes, camps, foundries) belong to three/openworld.js
      let a = entities.get(e.id);
      if (!a) a = spawn(e);
      a.lastSeen = now;
      if (a.fadeDir < 0 && a.alive) a.fadeDir = 1; // back in view before it had faded out
      a.pushSample(t, e);
      if (e.name != null) a.name = e.name;
      if (e.lvl != null) a.level = e.lvl;
      if (e.hp != null) a.hp = e.hp;
      if (e.mhp != null) a.mhp = e.mhp;
      if (a.kind === 'mob') { if ('air' in e) a.air = !!e.air; if (e.sc != null) a.sc = e.sc; if ('shielded' in e) a.shielded = e.shielded; if (e.afx) a.afx = e.afx; if (e.el) a.element = e.el; } // creature-client
      if (e.anim) applyAnimString(a, e.anim);
      if (e.mv !== undefined) travel.setMode(a, e.mv, e.mt); // motion
      if (e.hp != null && e.hp <= 0) setAlive(a, false);
      if (e.gear !== undefined && a.kind === 'player') { a.gear = e.gear; carryWeapon(a); dressArmor(a); } // arsenal-client
    }
    for (const id of snap.gone ?? []) despawn(id);
  });
  function applyAnimString(a, anim) {
    if (anim === a.lastAnim) {
      if ((anim === 'attack') && a.animHold > 0.7) { a.animHold = 0; triggerAttack(a); }
      return;
    }
    const prev = a.lastAnim;
    a.lastAnim = anim; a.animHold = 0;
    const an = a.body?.animator;
    if (!an) return;
    if (prev === 'dead' && anim !== 'dead') setAlive(a, true);
    switch (anim) {
      case 'dead': setAlive(a, false); break;
      case 'jump': case 'fall': case 'dodge': case 'swim': case 'emote': case 'glide': case 'ride': an.setState(anim); break; // motion: glide, ride
      case 'attack': triggerAttack(a); break;
      case 'cast': if (a.kind === 'mob') triggerAttack(a); else if (a.cls === 'sorcerer') { a.playAnim('cast_channel'); a.castAnim = 'release'; } else triggerAttack(a); break;
      case 'hit': a.playAnim('hit'); break;
      default:
        if (an.state !== 'loco' && an.state !== 'dead') an.setState('loco');
        if (prev === 'cast' && a.castAnim) { a.playAnim('cast_release', { ability: ABILITY_BY_ID[a.castAbility] }); a.castAnim = null; an.channel = false; }
    }
  }
  // Remote strikes: the ability (when the event names one) picks the move; plain 'attack' snapshots run the combo.
  const BASIC = { ninja: { kind: 'basic', shape: 'melee' }, sorcerer: { kind: 'basic', shape: 'projectile' } };
  function abilityOf(a, id) { return (id && ABILITY_BY_ID[id]) ?? (id?.startsWith?.('basic/') || !id ? BASIC[a.cls] : null) ?? BASIC[a.cls]; }
  function lookActor(a) { return a.lookId != null && actionTime() < (a.lookUntil ?? 0) ? api.get(a.lookId) : null; }
  function triggerAttack(a, e = null) {
    if (a.kind === 'mob') { // creature-client: `move` picks the performance, `wind` times its contact
      const now = actionTime(), target = (e?.target && api.get(e.target)) || lookActor(a);
      if (!e && creatures.striking(a, now)) return;
      if (e && creatures.beginStrike(a, e, now, creatureEnv, target)) return;
      return a.playAnim('attack', { target });
    }
    let ability = abilityOf(a, e?.ability);
    if (ability.kind === 'basic' && a.kind === 'player') { const shape = e?.shape ?? ability.shape; ability = { ...ability, shape, clips: shape === 'melee' ? strikeClips(a.oath) ?? undefined : undefined }; }
    a.playAnim('attack', { ability, ultimate: e?.slot === 5, target: (e?.target && api.get(e.target)) || e?.aim || lookActor(a) });
  }
  function noteLook(a, id, secs = 5) { if (a && id != null && id !== a.id) { a.lookId = id; a.lookUntil = actionTime() + secs; } }
  on('net:ev', (ev) => {
    const e = ev?.e ?? ev;
    if ((e?.type ?? e?.ev) === 'boss') { const b = api.get(e.id) ?? api.get(e.src); if (b?.kind === 'mob') creatures.bossEvent(b, e, creatureEnv, actionTime()); return; } // creature-client
    if (!e?.type) return;
    const now = actionTime();
    switch (e.type) {
      case 'npc': {
        const npc = api.get(e.npc);
        if (npc?.kind === 'npc' && npc.bodyUrl && !orbit.reducedMotion) {
          noteLook(npc, player?.id, 3);
          npc.body.animator.playAnim('interact', { blend: .18 });
        }
        break;
      }
      case 'fail':
        if (e.id === selfId && player?.predictedCasts.has(e.slot)) player.interruptCast(e.slot);
        break;
      case 'interrupt':
        api.get(e.id)?.interruptCast(e.slot);
        break;
      case 'teleport': {
        if ((e.id === selfId || (player && e.id === player.id)) && e.reason === 'ability' && controller) controller.abilityMove(e); // motion: a blink, dash or leap travels, it does not snap
        else if (e.id === selfId || (player && e.id === player.id)) { if (controller) { controller.teleport(e.x, e.y, e.z, e.ry); orbit.pivotInit = false; ctx.world?.focus?.(e.x, e.z); } }
        else { const a = entities.get(e.id); if (a) { a.buf.length = 0; a.root.position.set(e.x, e.y, e.z); a.prevX = e.x; a.prevZ = e.z; if (e.ry != null) a.root.rotation.y = a.targetRy = e.ry; } }
        break;
      }
      case 'cast': {
        const a = api.get(e.src);
        if (!a) break;
        if (a === player && a.predictedCast(e)) break;
        if (a === player && e.aim) controller?.faceToward(e.aim.x, e.aim.z, 0.6);
        noteLook(a, e.target, 4);
        if (e.release && a.castUntil) { a.castUntil = now; break; } // the update loop plays the release move
        if (e.castTime > 0.25 && a.kind !== 'mob') { a.playAnim('cast_channel'); a.castUntil = now + e.castTime; a.castAbility = e.ability; a.castSlot = e.slot; }
        else triggerAttack(a, e);
        break;
      }
      case 'hit': {
        const a = api.get(e.dst); if (!a) break;
        noteLook(a, e.src); noteLook(api.get(e.src), e.dst);
        if (a === player && e.kb && controller) controller.knock(e.kb.x, e.kb.z, e.kb.up); // motion: knock-back and launch throw the local body
        // Presentation-only knockback lean / squash, scaled by the share of max HP the blow took.
        if (a.alive && (e.amount ?? 0) > 0 && !e.dot) {
          a.playAnim('hit');
          const src = api.get(e.src), share = (e.amount ?? 0) / Math.max(1, a.mhp ?? 100);
          const own = src === player && src?.strikeContact > 0 && String(e.ability ?? '').startsWith('basic/') ? strikeTier(src.lastMove, src.strikeLast).react : 0;
          const k = Math.min(1, 0.25 + share * 2.2 + own + (e.crit ? 0.35 : 0)) * (a === player ? 0.45 : 1);
          startReaction(a, k, src ? a.position.x - src.position.x : 0, src ? a.position.z - src.position.z : 0);
          boneFlinch(a, src, k);
          if (e.kb && a.kind !== 'mob') { const c = Math.cos(a.root.rotation.y), n = Math.sin(a.root.rotation.y); a.body?.animator?.shoved?.(e.kb.x * c - e.kb.z * n, e.kb.x * n + e.kb.z * c); }
        }
        break;
      }
      case 'death': {
        const a = api.get(e.id); if (!a) break;
        const src = api.get(e.killer);
        boneFlinch(a, src, 1);
        setAlive(a, false);
        // The sink/dissolve waits for the authored death clip to play out.
        a.deathHold = (a.body?.animator?.clips?.get?.('death')?.duration ?? 1) + 0.1;
        startReaction(a, 1, src ? a.position.x - src.position.x : 0, src ? a.position.z - src.position.z : 0);
        break;
      }
      case 'riftClear': {
        // Private to each participant: the local hero strikes a victory pose (falls back to the bow).
        if (player?.alive !== false && player?.body) { player.playAnim('victory'); player.body.animator.combatHold = 0; }
        break;
      }
      case 'level': { const a = api.get(e.id); if (a) a.level = e.level; break; }
      default: break;
    }
  });
  // Directed bone-level flinch on the animation graph (the root lean above is the coarse layer).
  function boneFlinch(a, src, k) {
    const g = a?.body?.animator; if (!g?.react) return;
    let dx = src ? a.position.x - src.position.x : 0, dz = src ? a.position.z - src.position.z : 0;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) { dx = -Math.sin(a.root.rotation.y); dz = -Math.cos(a.root.rotation.y); } else { dx /= d; dz /= d; }
    const ry = a.root.rotation.y, c = Math.cos(ry), s = Math.sin(ry);
    g.react(dx * c - dz * s, dx * s + dz * c, k);
  }
  on('player:land', ({ impactSpeed }) => {
    if (!orbit.reducedMotion && player?.alive) player.body?.animator?.proc?.land(impactSpeed);
  });
  on('combat:target', (t) => plates.setTarget(t?.id ?? null));
  on('game:start', (ch) => {
    ensurePlayer(ch);
    // Never run a second orbit after arrival or when resuming a save.
    orbit.intro = null;
    const heading = storyHeading(player?.position, ctx.ui?.state?.quests);
    orbit.settle(heading ?? orbit.yaw);
  });

  // --------------------------------------------------------------- picking
  const ray = { o: new Vector3(), d: new Vector3() };
  function pick(x, y) {
    const cam = orbit.cam;
    const rect = ctx.canvas.getBoundingClientRect();
    const caster = new Raycaster();
    caster.setFromCamera(new Vector2(x / rect.width * 2 - 1, 1 - y / rect.height * 2), cam);
    ray.o.copy(caster.ray.origin); ray.d.copy(caster.ray.direction);
    let best = null, bt = Infinity;
    for (const a of entities.values()) {
      if (!a.visible || a.fadeDir < 0) continue;
      const t = rayCylinder(ray.o, ray.d, a.root.position, (a.radius ?? 0.4) * (a.root.scaling.x || 1) * 1.35 + 0.1, a.headY);
      if (t != null && t < bt) { bt = t; best = a; }
    }
    return best;
  }
  function nearestHostile(maxDist = 30) {
    if (!player) return null;
    const p = player.root.position;
    const fx = Math.sin(orbit.yaw), fz = Math.cos(orbit.yaw);
    let best = null, bs = Infinity;
    for (const a of entities.values()) {
      if (a.kind !== 'mob' || !a.alive || !a.visible || a.fadeDir < 0) continue;
      const dx = a.root.position.x - p.x, dz = a.root.position.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      const cos = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
      const s = d * (1 + 0.9 * (1 - cos));
      if (s < bs) { bs = s; best = a; }
    }
    return best;
  }

  // --------------------------------------------------------------- NPC helpers
  function populateNpcSpots() {
    const sanct = ctx.architecture?.sanctuaries ?? [];
    const roles = ['oathkeeper', 'quartermaster', 'trainer', 'warden', 'chronicler', 'artisan'];
    let n = 0;
    for (const s of sanct) for (const [i, spot] of (s.npcSpots ?? []).entries()) {
      const role = spot.role ?? roles[i % roles.length];
      spawn({ id: `npc:${s.oathId}:${i}`, k: 'n', name: npcName(s.oathId, role, i), oath: s.oathId, cls: i % 2 ? 'ninja' : 'sorcerer', lvl: 30, x: spot.x, y: spot.y, z: spot.z, ry: spot.ry ?? 0, role }, true);
      n++;
    }
    return n;
  }
  if (ctx.params?.get?.('npcs') === 'local') setTimeout(populateNpcSpots, 500);

  // --------------------------------------------------------------- debug lineup (dev harness / QA)
  function lineup(opts = {}) {
    const keys = [];
    for (const o of OATHS) for (const cls of ['ninja', 'sorcerer']) {
      if (opts.oaths && !opts.oaths.includes(o.id)) continue;
      if (opts.cls && opts.cls !== cls) continue;
      keys.push({ oath: o.id, cls });
    }
    const perRow = opts.perRow ?? 10, spacing = opts.spacing ?? 1.5;
    const base = opts.origin ?? { x: 0, z: 0 };
    const out = [];
    const kinds = opts.which ?? 'all';
    let i = 0;
    if (kinds !== 'creatures') for (const k of keys) {
      const row = Math.floor(i / perRow), col = i % perRow;
      const x = base.x + (col - (Math.min(perRow, keys.length) - 1) / 2) * spacing, z = base.z + row * 3.2;
      out.push(spawn({ id: `lineup:${k.oath}:${k.cls}`, k: 'p', name: `${OATH_BY_ID[k.oath].name}`, oath: k.oath, cls: k.cls, lvl: OATH_BY_ID[k.oath].index, x, y: opts.flat ? 0 : heightAt(x, z), z, ry: Math.PI }, true));
      i++;
    }
    if (kinds !== 'humans') {
      const arch = Object.keys(ARCHETYPES);
      arch.forEach((ar, j) => {
        const c = CREATURES.find((cc) => cc.archetype === ar && cc.role !== 'boss');
        const x = base.x + (j % 6 - 2.5) * 4.2, z = base.z + 11 + Math.floor(j / 6) * 5.5;
        out.push(spawn({ id: `lineup:${c.id}`, k: 'm', name: c.name, model: c.id, oath: c.oath, lvl: 5, x, y: opts.flat ? 0 : heightAt(x, z), z, ry: Math.PI }, true));
      });
    }
    return out;
  }

  // --------------------------------------------------------------- frame update
  let lastUpdate = performance.now(); const view = createView();
  function update(dt) {
    if (disposed) return;
    const now = actionTime(), clock = performance.now(), wall = (clock - lastUpdate) / 1000; lastUpdate = clock;
    const rt = now - INTERP_DELAY, animationNow = actionTime();
    tickForge(dt, now); // arsenal-client: one clock for every animated weapon surface
    if (controller) controller.update(dt);
    // motion: the local wing opens with the controller, not a snapshot later; blinks hide the body in transit
    if (controller && player) { travel.setMode(player, controller.gliding ? 'glide' : controller.mounted ? 'ride' : '', controller.mount?.kind); player.root.visible = !controller.hidden; travel.meter(controller.loft, controller.gliding); }
    travel.update(dt, entities);
    if (!ctx.cinematicActive) orbit.update(dt);
    cutaway.update(orbit.cam, ctx.cinematicActive ? null : player); scenery.update(orbit.cam, ctx.cinematicActive ? null : player); cutaway.stepAside(orbit.cam, ctx.cinematicActive ? null : player, entities, dt);
    const cam = orbit.cam.position; view.aim(ctx.cinematicActive ? null : orbit.cam);
    // visibility cap + shadow casters (every 0.5 s)
    sortT -= dt;
    if (sortT <= 0) {
      sortT = 0.5;
      if (player?.bodyUrl) ahead.follow(player.root.position);
      const list = [...entities.values()];
      for (const a of list) a.dist = a.root.position.distanceTo(cam);
      list.sort((a, b) => a.dist - b.dist);
      list.forEach((a, i) => {
        const vis = actorShown(a, i, caps, factory.lodDist[1], a.id === ctx.combat?.target);
        a.rank = i; a.shown = vis;
        if (vis && !a.visible) { a.visible = true; a.fade = 0; a.body?.setFade(0); }
        a.body?.setVisible(a.visible);
        const wantShadow = vis && i < caps.shadows && a.dist < 60;
        if (wantShadow && !shadowSet.has(a)) { addShadows(a.body); shadowSet.add(a); }
        else if (!wantShadow && shadowSet.has(a)) { removeShadows(a.body); shadowSet.delete(a); }
        // stale entities (left interest without a gone list)
        if (!a.local && now - a.lastSeen > 6 && a.fadeDir > 0) despawn(a.id);
      });
    }
    for (const a of entities.values()) {
      if (!a.local) { a.interpolate(rt, dt); ctx.juice?.place?.(a, dt); } // a struck body waits out the hit stop before it is moved
      a.animHold += dt;
      if (!a.alive) a.deadT += dt;
      if (a.castUntil && animationNow >= a.castUntil) { a.castUntil = 0; a.body?.animator && (a.body.animator.channel = false); a.playAnim('cast_release', { ability: ABILITY_BY_ID[a.castAbility] ?? undefined, ultimate: a.castSlot === 5, target: lookActor(a) }); }
      // fade in / out
      const inward = a.fadeDir > 0 && a.shown !== false;
      if (a.fade !== (inward ? 1 : 0) && (a.bodyUrl && !a.warming || !inward)) { a.fade = fadeStep(a.fade, inward, dt, wall); a.body?.setFade(a.fade); }
      if (!inward && a.fade <= 0) {
        if (a.fadeDir < 0) { pending.push(a); continue; }
        if (a.visible) {
          a.visible = false;
          a.body?.setVisible(false);
          a.body?.garments?.update(0, undefined, true, Infinity);
          a.body?.updateCoat?.(Infinity, false);
        }
      }
      if (!a.visible || !a.body) { a.contactShadow.mesh.visible = false; continue; }
      // Nobody sees a body behind the camera, unless it still throws a shadow into the picture (a boss is left alone).
      a.body.setVisible(shadowSet.has(a) || a.creature?.role === 'boss' || view.sees(a.root.position, 3 + 2 * (a.body.height ?? 1.8) * (a.root.scale?.y ?? 1)));
      // animation LOD
      const d = a.dist;
      if (inward && d < 22 && a.rank < caps.lively) a.body.loadSurface?.();
      a.body.animator.interval = poseInterval(d, a.rank ?? 0, caps);
      if (a.kind === 'mob') creatures.creatureFrame(a, dt, animationNow, creatureEnv); // creature-client
      feedGraph(a, d < 22);
      const hs = ctx.juice?.animScale?.(a) ?? 1;
      unflex(a); a.brace?.before(); a.body.animator.update(dt * hs); a.brace?.after(dt * hs); a.body.arsenalHandle?.rest?.(dt * hs, a.body.animator); // folk: a host ducks and turns to trouble where they stand
      const detailed = a.rank < detailLimit;
      a.body.updateCoat?.(d, detailed);
      a.body.garments?.update(dt * hs, ctx.world?.wind, orbit.reducedMotion, detailed ? d : Infinity);
      if (d < 22) a.body.moveRegalia?.(dt * hs, ctx.world?.wind, orbit.reducedMotion);
      if (d < 45) {
        const m = applyReaction(a, dt, hs, orbit.reducedMotion);
        if (m !== (a._jxFade ?? 1)) { a._jxFade = m; a.body.setFade(Math.max(0, a.fade) * m); }
        flex(a, dt, orbit.reducedMotion);
      }
      if (d < 45) a.body.soil?.step(dt, a.root.position);
      a.contactShadow.update(shadowGround, shadowWater, now, a.fade);
    }
    for (const a of pending) finalize(a);
    pending.length = 0;
    if (player?.body) {
      const hs = ctx.juice?.animScale?.(player) ?? 1;
      player.body.animator.interval = 0; feedGraph(player, true); unflex(player);
      player.body.animator.update(dt * hs); player.body.arsenalHandle?.rest?.(dt * hs, player.body.animator); if (!player.alive) player.deadT += dt;
      player.body.garments?.update(dt * hs, ctx.world?.wind, orbit.reducedMotion);
      applyReaction(player, dt, hs, orbit.reducedMotion); flex(player, dt, orbit.reducedMotion, controller); player.body.soil?.step(dt, player.root.position);
      player.contactShadow?.update(controller?.deck ? deckGround : shadowGround, shadowWater, now);
      // camera pulled into the body (walls, corners): fade instead of clipping the near plane
      const bf = orbit.bodyFade ?? 1;
      if (bf < 1 || player.nearFaded) { player.body.setFade(Math.min(player.fade ?? 1, bf)); player.nearFaded = bf < 1; }
    }
    plates.update(dt, orbit.cam, player);
  }
  ctx.addUpdate(update, 20);

  // Per-frame inputs of the animation graph: detail tier, ground reference and the look / aim target.
  function feedGraph(a, near) {
    const g = a.body?.animator; if (!g?.proc) return;
    g.near = near && IK_TIER;
    g.baseY = a.root.position.y;
    let t = null;
    if (a === player) { const id = ctx.combat?.target; t = id != null ? api.get(id) : null; if (!t) t = lookActor(a); }
    else t = lookActor(a);
    if (t && t !== a && t.alive !== false && t.root && t.position.distanceTo(a.position) < 28) {
      const v = a._lookV ?? (a._lookV = new Vector3());
      v.copy(t.position); v.y += (t.headY ?? 1.7) * 0.85;
      g.lookAt = v; g.lookWeight = a.kind === 'mob' ? 0.7 : 1;
    } else g.lookAt = null;
  }

  // if the character is already known (late init), spawn immediately
  if (ctx.character) ensurePlayer(ctx.character);
  return api;
}

// ray (origin o, unit dir d) vs vertical cylinder at base p, radius r, height h → distance or null
function rayCylinder(o, d, p, r, h) {
  const ox = o.x - p.x, oz = o.z - p.z;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-8) return null;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (t < 0) continue;
    const y = o.y + d.y * t - p.y;
    if (y >= -0.1 && y <= h + 0.15) return t;
  }
  return null;
}

const NPC_FIRST = ['Aurel', 'Seren', 'Tamsin', 'Ilyas', 'Maren', 'Oskar', 'Veda', 'Corin', 'Hale', 'Nadia', 'Rook', 'Sabine'];
function npcName(oath, role, i) {
  const o = OATH_BY_ID[oath];
  const n = NPC_FIRST[(o?.index ?? 0) * 3 + i] ?? NPC_FIRST[i % NPC_FIRST.length];
  return `${NPC_FIRST[((o?.index ?? 1) * 7 + i * 5) % NPC_FIRST.length] ?? n}`;
}

export { initActors as init };
