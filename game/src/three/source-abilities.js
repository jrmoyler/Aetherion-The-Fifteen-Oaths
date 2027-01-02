import { guardEffects } from './fight-clarity.js';
/** Runs the imported Ability Matrix classes in the game's actual Three.js scene.
 * No iframe, colour-palette translation or substitute particle effect is involved.
 * Original geometry, GLSL, presets, timings and particle services stay together.
 */
import { Group, Vector3, Vector2, PerspectiveCamera, DataTexture, RGBAFormat, UnsignedByteType } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LightPool } from '../../../runtime/ability-matrix/packs/linear/src/effects/LightPool.js';
import { keepCasterClear, stageFlagship, survivePaleGround, tuneFlagships } from './flagship-staging.js';
import { stageAtelier } from './atelier-staging.js';
import { patchOnBeforeCompile } from '../../../runtime/ability-matrix/packs/sandbox/src/utils/shaderPatch.js';
import { buildDroneRig } from '../../../runtime/ability-matrix/packs/handcast/src/assets/DroneRig.js';
import { buildMonowheelRig } from '../../../runtime/ability-matrix/packs/handcast/src/assets/MonowheelRig.js';
import { buildPhoenixRig } from '../../../runtime/ability-matrix/packs/handcast/src/assets/PhoenixRig.js';
import { buildSharkRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/SharkRig.js';
import { buildWolfRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/WolfRig.js';
import { buildDragonRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/DragonRig.js';
import { buildGyroscopeRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/GyroscopeRig.js';
import { buildAmethystRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/AmethystRig.js';
import { buildTomeRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/TomeRig.js';
import { buildReliquaryRig } from '../../../runtime/ability-matrix/packs/casting/src/assets/ReliquaryRig.js';
import { buildSerpentGeometry } from '../../../runtime/ability-matrix/packs/linear-extended/src/assets/SerpentGeometry.js';
import { summonLoader } from './summon-loader.js';
import { createSourceBoostAuras } from './source-boost-aura.js';
import { createSourceTargetReactions } from './source-targets.js';
import { keepPace, leadOf } from './fx-pace.js';
import { ABILITIES_BY_OATH } from '../../../shared/abilities.generated.js';

const LOADERS = {
  linear: () => import('./source-packs/linear.js'),
  'linear-ext': () => import('./source-packs/linear-ext.js'),
  'linear-extended': () => import('./source-packs/linear-extended.js'),
  casting: () => import('./source-packs/casting.js'),
  handcast: () => import('./source-packs/handcast.js'),
  collective: () => import('./source-packs/collective.js'),
  sandbox: () => import('./source-packs/sandbox.js'),
};
const ALIASES = { eteru: 'sandbox', codex: 'sandbox', atlas: 'sandbox', 'matrix-new': 'sandbox', 'matrix-expansion': 'sandbox', 'matrix-atelier': 'sandbox' };
const BUFFS = { boost: 'ElectricBoost', magic: 'MagicBoost', fire: 'FireBoost' };
export const SOURCE_ABILITY_IDS = Object.freeze(Object.values(ABILITIES_BY_OATH).flat().map(a => a.id));
const known = new Set(SOURCE_ABILITY_IDS);
const position = p => new Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0);

// A session owns reusable meshes long after its cast finishes. Inspect visible draws
// so lingering particles still get soft intersections and empty refraction layers cost nothing.
export function sourceRenderPasses(root) {
  let depth = false, distortion = false;
  root.traverseVisible(node => {
    if (!node.geometry || node.geometry.drawRange.count === 0 ||
        node.count === 0 || node.geometry.instanceCount === 0) return;
    const inspect = material => {
      if (!material?.visible) return;
      if (node.layers.isEnabled(2)) distortion = true;
      if (material.uniforms?.uSceneDepth) depth = true;
    };
    if (Array.isArray(node.material)) node.material.forEach(inspect);
    else inspect(node.material);
  });
  return { depth, distortion };
}

export async function createSourceAbilities(ctx) {
  const modules = Object.fromEntries(await Promise.all(Object.entries(LOADERS).map(async ([key, load]) => [key, await load()])));
  tuneFlagships(modules);
  const root = new Group(); root.name = 'AbilityMatrix:original-source'; ctx.scene.add(guardEffects(root));
  // Matrix Expansion casts register on the native sandbox engine exactly as the source app installs them
  // (settings, metadata, element lookup, then one pool per manager); only the editor folders are left out.
  const expansion = new Map();
  for (const entry of [...modules.sandbox.expansionRoster(), ...modules.sandbox.atelierRoster()]) {
    if (entry.status !== 'live' || !known.has(entry.uid)) continue;
    const m = modules.sandbox;
    if (!m.settings[entry.ID]) {
      m.settings[entry.ID] = structuredClone(entry.config.settings);
      m.DEFAULT_SETTINGS[entry.ID] = structuredClone(entry.config.settings);
      m.ELEMENT_META[entry.ID] = { ...entry.config.meta };
      m.ELEMENT_OF[entry.uid] = entry.config.meta.element;
    }
    expansion.set(entry.uid, entry);
  }
  const camera = ctx.camera ?? new PerspectiveCamera(55, 1, .1, 1000);
  camera.layers.enable(1); camera.layers.enable(4); // Original WORLD and VFX; distortion remains a separate render layer.
  const lights = new LightPool(root);
  const sessions = new Map(), handles = new Set(), models = {...ctx.sourceModels};
  const ownership = new WeakMap();
  const targetReactions = createSourceTargetReactions(ctx);
  const farDepth = new DataTexture(new Uint8Array([255,255,255,255]), 1, 1, RGBAFormat, UnsignedByteType);
  farDepth.needsUpdate = true;
  const resolution = new Vector2(1,1);
  let elapsed = 0;

  // An interrupted model download should only affect the spell that owns it.
  const compact = ctx.quality?.name === 'low' || ctx.quality?.name === 'medium' || !!globalThis.matchMedia?.('(pointer: coarse)').matches;
  const rigs = summonLoader(compact ? 1 : 3);
  if (typeof window !== 'undefined' && ctx.renderer) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const base = `${import.meta.env?.BASE_URL ?? '/'}assets/ability-source/handcast/models/`;
    const castingBase = `${import.meta.env?.BASE_URL ?? '/'}assets/ability-source/casting/models/`;
    ctx.setLoading?.(.55, 'Binding covenant spirits');
    const casting = modules.casting.settings, hand = modules.handcast.settings;
    function registerRig(id, url, build, model = id.split('/')[1]) {
      rigs.register(id, async () => { models[model] = build(await loader.loadAsync(url)); });
    }
    registerRig('handcast/drone', base + 'drone.glb', gltf => buildDroneRig(gltf.scene, { span: hand.drone.size }));
    registerRig('handcast/monowheel', base + 'monowheelArmyBot.glb', gltf => buildMonowheelRig(gltf.scene, { height: hand.monowheel.size }));
    registerRig('handcast/phoenix', base + 'phoenix_bird.glb', gltf => buildPhoenixRig(gltf, { wingspan: hand.phoenix.wingspan }));
    registerRig('casting/shark', castingBase + 'shark.glb', gltf => buildSharkRig(gltf, { length: casting.shark.length }));
    registerRig('casting/wolf', castingBase + 'wolf.glb', gltf => buildWolfRig(gltf, { length: casting.wolf.length }));
    registerRig('casting/dragon', castingBase + 'dragon.glb', gltf => {
      // Presentation nodes are dropped by DragonRig. Strip their now-unbound tracks.
      for (const clip of gltf.animations ?? []) clip.tracks = clip.tracks.filter(t => !/^(Plane|Hemi)\./.test(t.name));
      return buildDragonRig(gltf, { wingspan: casting.dragon.wingspan });
    });
    registerRig('casting/gyro', castingBase + 'magical_gyroscope.glb', gltf => buildGyroscopeRig(gltf, { height: casting.gyro.size }));
    registerRig('casting/amethyst', castingBase + 'amethyst_stones.glb', buildAmethystRig);
    registerRig('casting/tome', castingBase + 'arcane_tome.glb', buildTomeRig);
    registerRig('casting/reliquary', castingBase + 'wildroot_reliquary.glb', buildReliquaryRig);
    registerRig('linear-extended/cyber', `${import.meta.env?.BASE_URL ?? '/'}assets/ability-source/linear-extended/models/snake.glb`,
      gltf => buildSerpentGeometry(gltf.scene, { ghosts: 8 }), 'serpent');
    // The dedicated review scene has no hero or hotbar. Its catalogue needs every rig.
    if (!ctx.character) await rigs.prepareAll();
  }

  const environment = {
    scene: ctx.scene,
    registerShadowCaster: material => material,
    registerShadowCasterWithPatch: (material, patch, key) => patchOnBeforeCompile(material, patch, key),
  };
  const boostAuras = createSourceBoostAuras(environment);
  const shake = { add(amount) { ctx.bus?.emit?.('camera:shake', { intensity: Math.min(.6, amount) }); }, rumble() {} };
  const flash = { trigger(color, intensity) { ctx.bus?.emit?.('combat:flash', { color, intensity }); } };

  function targetsAt(floor, quiet = null){
    const targetProxy=actor=>targetReactions.proxy(actor,typeof floor==='function'?floor():floor);
    let last = -1;
    const slots = [];
    return {
      // Standalone Matrix expansions enumerate DummyField slots. Expose the
      // same body proxies that line/area reactions use, never live entities.
      get slots() {
        if (last === elapsed) return slots;
        last = elapsed;
        if (quiet?.()) { slots.length = 0; return slots; }
        const actors = ctx.actors?.entities ?? ctx.actors?.mobs ?? ctx.actors?.all ?? [];
        let n = 0;
        for (const actor of actors instanceof Map ? actors.values() : Array.isArray(actors) ? actors : []) {
          if (actor.kind !== 'mob' || !actor.position || actor.alive === false || actor.disposed) continue;
          const slot = slots[n++] ??= {};
          slot.dummy = targetProxy(actor);
        }
        slots.length = n;
        return slots;
      },
      findTargets(x,z,range,out=[]) {
        out.length=0; if (quiet?.()) return out;
        const actors = ctx.actors?.entities ?? ctx.actors?.mobs ?? ctx.actors?.all ?? [];
        for(const actor of actors instanceof Map ? actors.values() : Array.isArray(actors) ? actors : []) {
          if(actor.kind==='mob' && actor.position && actor.alive !== false && Math.hypot(actor.position.x-x,actor.position.z-z)<=range) out.push(targetProxy(actor));
        }
        return out.sort((a,b)=>Math.hypot(a.position.x-x,a.position.z-z)-Math.hypot(b.position.x-x,b.position.z-z));
      },
    };
  }
  let shots, loadingShots, shotFailure, disposed=false;
  function loadShots() {
    if (shotFailure) return Promise.reject(shotFailure);
    return loadingShots??=import('./source-shots.js').then(m=>m.createShots(ctx,modules.sandbox,shake,flash,targetsAt)).then(layer=>{
      if(disposed){layer.dispose();return null;}
      return shots=layer;
    });
  }
  /** Fetch the second renderer while a kit that needs it is equipped, so its first cast is not late. */
  async function prepare(abilities=[]) {
    if (disposed) return;
    kit = new Set(abilities.map(ab => packOf(ab?.id)));
    const tasks = abilities.map(ab => rigs.prepare(ab?.id));
    const shot = abilities.map(ab => ab?.id).filter(id => id?.startsWith('vfx-shots'));
    if (shot.length) tasks.push(loadShots().then(layer => layer?.warm(shot)).catch(error => console.warn('[vfx] shots not warmed', error)));
    else shots?.warm([]);
    await Promise.all(tasks);
  }
  function shotHandle(ab,pack,id,origin,direction,distance,opts) {
    const windup=opts.castTime??opts.ant??0, lead=leadOf(ab,distance,windup);
    let stopped=false, runtime, instance, fallback, delay=windup-lead;
    const token={};
    const floor=Math.round((opts.target?.y??origin.y)*100)/100;
    function recover(error) {
      if (stopped || fallback) return;
      console.warn('[vfx] Shot renderer unavailable, using elemental zone', ab.id, error);
      fallback = opts.onShotUnavailable?.(Math.max(0, delay + lead));
      if (!fallback) h.stop();
    }
    function launch(){
      if(stopped||!runtime||instance||fallback||delay>0)return;
      try {
        // A cold stage arrives late: whatever is left of the windup is what the shot has to gather in.
        instance=keepPace(ab,runtime.cast(id,origin.clone().setY(0),direction,distance),distance,Math.max(0,delay+lead));
        ownership.set(instance,token);
      } catch (error) { recover(error); }
    }
    const h={sourceId:ab.id,sourcePack:pack,
      retireShots(error) { instance = runtime = null; recover(error); },
      get instance(){return instance;},
      get done(){return stopped || fallback?.done || !!instance && (ownership.get(instance)!==token || !instance.isActive);},
      advance(dt){delay-=dt;launch();if(h.done)h.stop();},
      stop(){
        if(stopped)return;
        stopped=true;handles.delete(h);fallback?.stop();
        if(!instance)return;
        if(ownership.get(instance)!==token)return;
        const index=runtime.active.indexOf(instance);
        if(index>=0){runtime.active.splice(index,1);instance.destroy();runtime.manager.pools.get(id).release(instance);}
      }
    };
    handles.add(h);
    h.ready=loadShots().then(layer=>!stopped&&layer?.session(pack,floor)).then(r=>{
      if (stopped) return;
      if (!r) { recover(new Error('Shot stage retired while loading')); return; }
      if (shotFailure) return recover(shotFailure);
      runtime=r;launch();
    }).catch(recover);
    return h;
  }

  /** What the hero's own bar draws with is not thrown away between two casts, as far as a small device has room for it. */
  let kit = new Set(); const packOf = id => { const c = String(id ?? '').split('/')[0]; return ALIASES[c] ?? c; };
  let eteruPack; // matrix-sync
  function busy(s) {
    return s.manager.active.length || s.buffs.size || [...handles].some(h => h.sessionKey === s.key);
  }
  function sessionFor(pack, ground) {
    // Source floor-space effects assume y=0. Each elevation gets a translated
    // scene, so a cast on a bridge never drags ground effects uphill with it.
    const floor = Math.round(ground * 100) / 100;
    const key = `${pack}:${floor}`;
    let cached=sessions.get(key);
    // No two casts on a slope stand equally high. What was built for the last one is moved there once its embers are out.
    if (!cached) for (const s of sessions.values()) if (s.pack === pack && elapsed - s.touched > 2.5 && !busy(s)) { sessions.delete(s.key); s.key = key; s.floor = floor; s.group.name = `SourcePack:${key}`; s.group.position.y = floor; sessions.set(key, cached = s); break; }
    if(cached){
      // Release rarely reused pools during long catalogue reviews between casts.
      if (cached.seen.size < 8 || busy(cached)) return cached;
      clearSession(cached);
    }
    if (sessions.size >= (compact ? 3 : 12)) {
      const oldest = [...sessions.values()].sort((a,b) => a.touched-b.touched);
      const idle = oldest.find(s => !busy(s));
      if (idle) clearSession(idle);
      else if (sessions.size >= 12) return null; // retain ongoing effects; the new cast uses its elemental fallback
    }
    const m = modules[pack], group = new Group(); group.name = `SourcePack:${key}`; group.position.y = floor; root.add(group);
    const particles = new m.ParticleEngine(group), decals = new m.DecalSystem(group), bursts = new m.BurstSystem(group);
    keepCasterClear(bursts, () => context.character?.position); survivePaleGround(group);
    const fissures = m.FissureSystem ? new m.FissureSystem(group) : null;
    const localLights = {
      acquire: () => lights.acquire(), release: e => lights.release(e),
      set(e,p,c,i,r,dt) { lights.set(e,position(p).add(new Vector3(0,value.floor,0)),c,i,r,dt); },
    };
    const targets = targetsAt(() => value.floor, () => value.quiet);
    // A rehearsal (first-use.js) plays out of sight: it moves neither the lens nor anybody near it.
    const hush = { add(amount) { if (!value.quiet) shake.add(amount); }, rumble() {} }, still = { trigger(color, intensity) { if (!value.quiet) flash.trigger(color, intensity); } };
    const context = { scene: group, camera, environment, particles, decals, bursts, fissures, lights: localLights, shake: hush, flash: still, models, dummies: targets };
    // Select the pack's built-in standalone presentation. Without a bridge
    // Vigil, Mass Weft and other expansions suppress their own geometry.
    // No live combat binding is provided. The server still resolves all hits.
    if (pack === 'sandbox') context.expansionCombat = { enabled: () => false, bind: () => null };
    const manager = new m.AbilityManager(context);
    if (pack === 'sandbox') for (const entry of expansion.values()) manager.register(entry.ID, entry.Ability);
    const value = { key, pack, floor, group, context, manager, particles, decals, bursts, fissures, touched: elapsed, quiet: false, buffs: new Set(), seen: new Set() };
    sessions.set(key,value); return value;
  }
  function clearSession(s) {
    s.manager.dispose(); s.particles.dispose(); s.decals.dispose(); s.bursts.dispose(); s.fissures?.dispose();
    for(const buff of s.buffs) buff.dispose();
    s.group.removeFromParent(); sessions.delete(s.key);
  }
  function characterProxy(actor, floor) {
    return {
      get position() { return position(actor?.position).add(new Vector3(0,-floor,0)); },
      get facing() { return actor?.facing ?? actor?.root?.rotation?.y ?? 0; },
      get height() { return actor?.height ?? 1.85; },
      writeBoneSegments(a,b) {
        const bones=[]; (actor?.root ?? actor?.mesh)?.traverse?.(o=>{if(o.isBone && o.parent?.isBone)bones.push(o);});
        const count=Math.min(a.length,bones.length);
        for(let i=0;i<count;i++){const p=bones[i].parent.getWorldPosition(new Vector3()),q=bones[i].getWorldPosition(new Vector3());a[i].set(p.x,p.y-floor,p.z,.065);b[i].set(q.x,q.y-floor,q.z,0);}
        return count;
      },
    };
  }
  function cast(ab, opts={}) {
    const eteru = ab.id.startsWith('eteru/'); // matrix-sync: Eteru casts load their own renderer on demand
    if (!known.has(ab.id) && !eteru) return null;
    rigs.prepare(ab.id); // an unequipped spell from another player can finish loading during its windup
    for(const h of [...handles])if(h.done)h.stop();
    while(handles.size>=32)handles.values().next().value.stop();
    const token={};
    const [catalog,id] = ab.id.split('/'), pack=ALIASES[catalog]??catalog;
    const origin=position(opts.pos??opts.caster?.position), target=position(opts.target??origin);
    const level = ctx.world?.waterLevelAt?.(origin.x, origin.z);
    if (!opts.quiet && Number.isFinite(level) && origin.y < level) origin.y = level + .13;
    const direction=target.clone().sub(origin).setY(0); const aimed=direction.length();
    if (ab.shape === 'line' && Math.hypot(opts.dir?.x,opts.dir?.z) > .001) {
      direction.set(opts.dir.x,0,opts.dir.z);
    } else if (aimed < .001) direction.set(opts.dir?.x ?? 0, 0, opts.dir?.z ?? 1);
    if (direction.lengthSq() < 1e-8) direction.set(0,0,1);
    direction.normalize();
    // Sweeps keep travelling past the first locked enemy. A ground cast
    // underfoot must never jump forward to maximum range. Matrix classes
    // require at least 10 cm of travel, so back up their start if necessary.
    let distance = aimed || ab.range || 4;
    if (ab.shape === 'line' && ab.range > 0) distance = ab.range;
    if (ab.shape === 'zone') {
      distance = Math.max(.1, aimed);
      if (aimed < .1) origin.copy(target).addScaledVector(direction, -distance);
    }
    if(pack.startsWith("vfx-shots"))return shotHandle(ab,pack,id,origin,direction,distance,opts);
    const s = sessionFor(pack, ab.shape === 'zone' ? target.y : origin.y);
    if (!s) return null;
    s.seen.add(id); s.touched=elapsed; s.quiet=!!opts.quiet;
    let instance, fallback, releaseAura, stopped=false, lead=leadOf(ab,distance,Math.max(0,opts.castTime??opts.ant??0)), delay=Math.max(0,opts.castTime??opts.ant??0)-lead;
    let pending = eteru; // matrix-sync
    const prepared = !eteru ? null : (eteruPack ??= import('./source-packs/eteru.js')).then(m => m.prepareEteruCast(s.manager, ab, modules.sandbox, ctx)).then(() => { pending = false; }, error => {
      console.warn('[vfx] Eteru cast unavailable, using elemental fallback', ab.id, error);
      pending = false; if (stopped) return; fallback = opts.onRigUnavailable?.(); if (!fallback) handle.stop();
    });
    const isBuff=pack==='linear-ext' && BUFFS[id];
    const spawn=()=>{
      if (!rigs.ready(ab.id)) {
        if (lead > 0) { delay = lead; lead = 0; return; } // the stand-in has no long build-up: it waits for the release
        fallback = opts.onRigUnavailable?.();
        if (!fallback) handle.stop();
        return;
      }
      if(isBuff) {
        const Type=modules[pack][BUFFS[id]];
        instance=new Type({...s.context,character:characterProxy(opts.caster,s.floor)});
        s.buffs.add(instance); instance.activate();
        releaseAura=boostAuras.claim(opts.caster,token,instance,modules[pack].settings[id]);
      } else {
        // Line damage starts at the position reached at release, not the
        // position occupied when the windup began. Ground targets stay fixed.
        if (ab.shape === 'line' && opts.caster?.position && !opts.pos) {
          origin.copy(opts.caster.position);
          const water = ctx.world?.waterLevelAt?.(origin.x, origin.z);
          if (!opts.quiet && Number.isFinite(water)) origin.y = Math.max(origin.y, water + .13);
        }
        s.context.character=characterProxy(opts.caster,s.floor);
        instance=s.manager.cast(origin.clone().setY(origin.y-s.floor),direction,Math.max(.1,distance),expansion.get(ab.id)?.ID??id);
        if(!instance) throw new Error(`Original source class missing for ${ab.id}`);
        if(catalog==='matrix-atelier')stageAtelier(id,instance);else stageFlagship(id,instance,{reduced:ctx.actors?.orbit?.reducedMotion,detail:ctx.quality?.particles??1});
        instance.ctx={...s.context};
        if(instance.group)survivePaleGround(instance.group);
        keepPace(ab,instance,distance,lead);
      }
      ownership.set(instance,token);
    };
    const handle={ sourceId:ab.id, sourcePack:pack, sessionKey:s.key,
      get instance(){return instance;}, get done(){return stopped || fallback?.done || !!instance && (ownership.get(instance)!==token || (isBuff ? !instance.active : !instance.isActive));},
      stop(){if(stopped)return;stopped=true;handles.delete(handle);fallback?.stop();if(!instance || ownership.get(instance)!==token)return;if(isBuff){releaseAura?.();instance.cancel();instance.dispose();s.buffs.delete(instance);}else{const index=s.manager.active.indexOf(instance);if(index>=0){s.manager.active.splice(index,1);instance.destroy();s.manager.pools.get(expansion.get(ab.id)?.ID??id)?.release(instance);}}},
      advance(dt){if(stopped)return;if(!instance && !fallback){delay-=dt;if(delay<=0 && !pending)spawn();}if(isBuff&&instance)instance.update(dt);if(handle.done)handle.stop();},
    };
    if (prepared) handle.ready = prepared;
    handles.add(handle);
    if (delay === 0 && !pending) {
      try { spawn(); }
      catch (error) { handle.stop(); throw error; }
    }
    return handle;
  }
  // Presentation-only port of the source DummyField#applyHits: packs whose source app stands
  // practice targets knock a body back when a line cast's front sweeps it or a zone cast lands
  // on it. Casts that pick their own targets (handlesOwnHits) are left alone, as in the source.
  const _hitPoint=new Vector3(), _hitList=[];
  function applyHits(s){
    const m=modules[s.pack], hit=m.settings?.dummies?.hit;
    if(!m.castShapeOf || !hit || hit.enabled===false || m.settings.dummies.enabled===false)return;
    const bodyRadius=m.settings.dummies.bodyRadius??.3;
    for(const ability of s.manager.active){
      if(!ability.isActive || ability.handlesOwnHits || !ability.origin || !ability.position || !ability.direction)continue;
      if(m.castShapeOf(ability.element)===m.CastShape.ZONE){
        if(!(ability.u>=1))continue;
        if(ability.pointAt)ability.pointAt(1,_hitPoint);else _hitPoint.copy(ability.position);
        const radius=m.zoneRadiusOf(ability.element)*(hit.zoneScale??1)+bodyRadius;
        for(const target of s.context.dummies.findTargets(_hitPoint.x,_hitPoint.z,radius,_hitList)){
          if(!target.alive)continue;
          let dx=target.position.x-_hitPoint.x,dz=target.position.z-_hitPoint.z;const len=Math.hypot(dx,dz);
          if(len<1e-3){dx=ability.direction.x;dz=ability.direction.z;}else{dx/=len;dz/=len;}
          target.kill(dx,dz,hit);
        }
      } else {
        const a=ability.origin,b=ability.position,reach=(hit.radius??1.5)+bodyRadius;
        const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,half=Math.hypot(b.x-a.x,b.z-a.z)/2;
        for(const target of s.context.dummies.findTargets(mx,mz,half+reach,_hitList)){
          if(!target.alive)continue;
          const ex=b.x-a.x,ez=b.z-a.z,l2=ex*ex+ez*ez,p=target.position;
          const k=l2>1e-9?Math.min(1,Math.max(0,((p.x-a.x)*ex+(p.z-a.z)*ez)/l2)):0;
          if(Math.hypot(p.x-(a.x+ex*k),p.z-(a.z+ez*k))<=reach)target.kill(ability.direction.x,ability.direction.z,hit);
        }
      }
    }
  }
  function update(dt) {
    elapsed+=dt;
    if (ctx.postprocessing?.field) resolution.copy(ctx.postprocessing.field);
    else ctx.renderer?.getDrawingBufferSize?.(resolution);
    for(const m of Object.values(modules)) {
      const f=m.frame; f.uTime.value=elapsed;f.uDelta.value=dt;f.uResolution.value.copy(resolution);
      f.uCameraNear.value=camera.near;f.uCameraFar.value=camera.far;
      f.uSceneDepth.value=ctx.render?.sceneDepth??ctx.sourceDepthTexture??farDepth;
      if(f.uEnvMap) f.uEnvMap.value=ctx.sourceEnvironmentTexture??null;
      f.uShaderIntensity.value=m.settings.global.shaderIntensity??1; f.uGlobalGlow.value=m.settings.global.glow??1;
    }
    for (const h of [...handles]) {
      try { h.advance(dt); }
      catch (error) {
        console.warn('[vfx] retiring failed cast', h.sourceId, error);
        h.stop();
      }
    }
    // Source App order: abilities.update -> targets step -> abilities.lateUpdate -> particles.flush(time).
    for(const s of sessions.values()){s.manager.update(dt);if(!s.quiet)applyHits(s);}
    targetReactions.update(dt);
    for(const s of [...sessions.values()]) {
      // lateUpdate lays geometry off the pose the targets were just given (e.g. casting/chains links);
      // flush(time) is required by the casting/handcast engines, whose systems hide when time is undefined.
      s.manager.lateUpdate?.(dt);s.particles.flush(elapsed);s.decals.update(dt);s.bursts.update(dt);s.fissures?.update(dt);
      if (s.manager.active.length || s.buffs.size) s.touched=elapsed;
      // Keep source particle tails alive; retire idle floor caches instead of leaking GPU pools.
      if (elapsed-s.touched > (kit.has(s.pack) ? 90 : compact ? 4 : 18) && !busy(s)) clearSession(s);
    }
    if (compact && sessions.size > 2) {
      const idle = [...sessions.values()].filter(s => !busy(s)).sort((a,b) => b.touched-a.touched);
      for (const s of idle.slice(2)) clearSession(s);
    }
    try { shots?.update(dt,elapsed); }
    catch (error) {
      // A device can initialize WebGPU and still reject a particular pipeline.
      // Remove the secondary canvas and fall back on this same cast.
      shotFailure = error;
      const retired = shots;
      shots = null;
      try { retired.dispose(); } catch (e) { console.warn('[vfx] secondary renderer cleanup', e); }
      for (const h of handles) h.retireShots?.(error);
    }
    boostAuras.update();
    lights.update(dt);
  }
  function stopAll(){shots?.clear();for(const h of [...handles])h.stop();for(const s of [...sessions.values()])clearSession(s);targetReactions.reset();boostAuras.reset();lights.reset();}
  return { cast, prepare, update, stopAll, dispose(){disposed=true;rigs.dispose();stopAll();shots?.dispose();lights.dispose();farDepth.dispose();root.removeFromParent();},
    get renderPasses() { return sourceRenderPasses(root); },
    get activeCount(){return [...handles].filter(h=>!h.done).length;},
    /** Additive hook: the shared point-light pool, borrowed (a few at a time) by the action-FX layer. */
    get lightPool(){return lights;},
    get stats(){return { supportedIds:SOURCE_ABILITY_IDS, loadedPacks:Object.keys(modules), active:handles.size, sessions:sessions.size, models:Object.keys(models) };},
  };
}
