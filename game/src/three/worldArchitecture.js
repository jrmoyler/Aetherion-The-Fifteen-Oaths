import { shadowBatch } from './shadowBatch.js';
import * as THREE from 'three';
import { createForegroundCutaway } from './foreground.js';
import { createPracticalLights, lavaLights, litWalls } from './practical-lights.js';
import { heightAt, lavaAt } from '../../../shared/terrain.js';
import { OATHS } from '../../../shared/oaths.js';
import { computeMetas, makeContext, cityGen, toWorld } from './architecture/gen.js';
import { Frame, Builder } from './architecture/builder.js';
import { matDef, getProtos, FLOOR_PLANS } from './architecture/kit.js';
import { layFloor } from './architecture/floors.js';
import { architectureMaterial } from './worldMaterials.js';
import { cliffMaterial } from './ground/cliff.js';
import { surfaceMaps, familyOf, bannerTexture, fallMaps, lavaMaps } from './architecture/surfaces.js';
import { createWaterfallMaterial, createPoolWaterMaterial, createLavaMaterial, createFlameMaterial } from './architecture/elements.js';
import { createCityYard, unload } from './architecture/cityShip.js';
import { forget } from './lean.js';
import { weathered } from './weathering.js';
import { translucent } from './flora/leafLight.js';
import { emblemPolys } from './architecture/emblems.js';

const KEY_COLORS = {
  'stone.basalt': '#2a2826', 'stone.marble': '#e4e0d8', 'stone.limestone': '#d8d0c0', 'stone.sandstone': '#b8946a', 'stone.slate': '#3e434b',
  'stone.shale': '#5e5650', 'stone.darkgranite': '#3c3c40', 'stone.terracotta': '#8a4a30', 'paving.flagstone': '#7a7670', 'paving.hex': '#7a7670',
  'metal.brass': '#a8844a', 'metal.copper': '#a0603c', 'metal.iron': '#3a3634', 'metal.gold': '#c8a050', 'metal.steel': '#8a8c90',
  'wood.weathered': '#6a5642', 'wood.lacquer': '#6a1a14', 'glass.tinted': '#9ab0a8', 'cloth.banner': '#c0b8a8', 'crystal.amethyst': '#8a5ad8',
  'ice.glacial': '#c0dcea', 'bark.living': '#4a3a28', 'emissive.lava': '#5a2a14', 'emissive.glow': '#ffd890', 'tile.roof': '#8a6a5a',
  'plaster.lime': '#ddd6c8', 'concrete.panel': '#8a8a88', 'liquid.water': '#2a5a6a', 'liquid.fall': '#bcd8e0', 'liquid.reagent': '#a0c040', 'foliage.leaves': '#3a5a2a',
};


// Project the weather vector back through each town and tree's orientation.
// Only hanging sheets carry free length. The same banner material can safely
// cover a taut pavilion or a shield without moving its attachment points.
function sway(mat, wind, banner) {
  const previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + (banner ? ':standard-v2' : ':leaves');
  mat.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.uCityWind = wind;
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      `#include <common>
       uniform vec3 uCityWind;
       ${banner ? 'attribute vec4 aEdge;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 town = modelMatrix;
        #ifdef USE_INSTANCING
          town *= instanceMatrix;
        #endif
        vec3 flow = vec3(uCityWind.x, 0., uCityWind.y);
        vec2 localWind = vec2(dot(flow, town[0].xyz), dot(flow, town[2].xyz)) /
          max(vec2(.01), vec2(dot(town[0].xyz,town[0].xyz), dot(town[2].xyz,town[2].xyz)));
        float wave = uCityWind.z * 2.3 + dot((town * vec4(position,1.)).xyz, vec3(.28,.67,.41));
        ${banner ? `
        float loose = aEdge.z == 0. ? aEdge.y : 0.;
        transformed.xz += localWind * loose * (.023 + .012 * sin(wave - 6. * loose + uv.x));` : `
        transformed.xz += localWind * (smoothstep(.78, 6., position.y) + .33 * smoothstep(.12, 2.9, -position.y)) *
          (.012 + .009 * sin(wave) + .004 * sin(wave * 3.7));`}
      `);
    if (banner) {
      // Subtle woven velvet grazing sheen on hanging oath standards.
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          float bannerRim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5);
          vec3 bannerSheen = (diffuseColor.rgb * .5 + vec3(.05)) * bannerRim * (.24 + .38 * clamp(length(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse), 0., 1.2));
          reflectedLight.indirectSpecular += min(bannerSheen, vec3(.42));
        }`);
    }
  };
}

// View-dependent Fresnel edge brilliance and core depth gradient for architectural crystals and glacial ice.
// Clamped strictly below the 1.9 bloom threshold so facets gleam without washing out.
function crystalline(mat, isIce) {
  const previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + (isIce ? ':ice-v2' : ':crystal-v2');
  mat.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float ndv = clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.);
        float fresnel = pow(1. - ndv, ${isIce ? '3.0' : '2.6'});
        float depthGrad = clamp(.45 + .55 * ndv * (.72 + .28 * sin(vArchWorld.y * 1.35 + (vArchWorld.x + vArchWorld.z) * .55)), 0., 1.);
        vec3 coreCol = ${isIce ? 'vec3(.22, .62, .86)' : 'diffuseColor.rgb'};
        vec3 rimCol = ${isIce ? 'vec3(.82, .95, 1.)' : 'sqrt(max(diffuseColor.rgb, vec3(.04)))'};
        vec3 crystRad = coreCol * depthGrad * ${isIce ? '.28' : '.42'} + rimCol * fresnel * ${isIce ? '.72' : '.92'};
        totalEmissiveRadiance = min(totalEmissiveRadiance * (.72 + .28 * depthGrad) + crystRad, vec3(1.80));
      }`);
  };
}

// Use the full authored city plans: stepped foundries, archive vaults, water
// courts, forest terraces, observatories, theatres and mechanical causeways.
// All geometry is native BufferGeometry / InstancedMesh; no Babylon renderer.
const WAIT = Symbol('the worker is busy');
export function buildSanctuaries(ctx, { stream = false, lean = null, yard = stream ? createCityYard(ctx.quality?.name === 'low' || ctx.quality?.handheld ? { idle: 1000 } : {}) : null } = {}) {
  const dusk = { value: 0 };             // 0 by day, 1 at night: lamps, and the light they throw on the paving
  const wind = { value: new THREE.Vector3() };
  const elTime = { value: 0 };
  const foreground = createForegroundCutaway();
  const group=new THREE.Group();group.name='Fifteen canonical sanctuary cities';
  const metas=computeMetas(), cache=new Map(), anims=[];
  const low=ctx.quality?.name==='low';
  // A phone closes a page that holds too much. There a town stands only while it can be seen, and only once in memory.
  const handheld=!!ctx.quality?.handheld, frugal=stream&&(low||handheld);
  const texSize=low?256:512,scroll=new Set(),lavaScroll=new Set();
  // One sheet supplies all fifteen standards. UV views share its decoded image.
  const standards = typeof document === 'undefined' ? null : new THREE.TextureLoader().loadAsync(
    (import.meta.env?.BASE_URL ?? '/') + 'ui/covenant-standards.webp'
  ).then(texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, ctx.renderer?.capabilities.getMaxAnisotropy() ?? 1);
    return texture;
  }).catch(() => null);
  function material(id) {
    if(cache.has(id))return cache.get(id);
    const def=matDef(id)||{},key=def.key||id,opts=def.opts||{};
    const meta=metas.find(m=>id===`banner:${m.id}`),oath=meta?.oath;
    const color=opts.tint||oath?.accent||KEY_COLORS[key]||'#887b67';
    const metal=key.startsWith('metal.'),liquid=key.startsWith('liquid.'),glow=key.startsWith('emissive.');
    let mat;
    if(oath){
      // woven oath banner: field, trim border and the oath emblem
      const b=meta.style.banner;
      mat=new THREE.MeshStandardMaterial({color:b.color,roughness:.88,side:THREE.DoubleSide});
      const fallback = () => bannerTexture(emblemPolys(oath.id),b.color,b.trim,b.emblem);
      if (standards) standards.then(sheet => {
        if (sheet) {
          const view = sheet.clone(), index = oath.index - 1;
          // Half-texel inset keeps neighbouring threads out of the hem.
          view.repeat.set(159 / 800, 351 / 1056);
          view.offset.set((index % 5 * 160 + .5) / 800, ((2 - Math.floor(index / 5)) * 352 + .5) / 1056);
          view.needsUpdate = true;
          mat.map = view;
        } else mat.map = fallback();
        mat.color.set(0xffffff);
        mat.needsUpdate = true;
      });
      else { mat.map = fallback(); mat.color.set(0xffffff); }
      const cloth=surfaceMaps('cloth','',256);mat.normalMap=cloth.normalMap;mat.normalScale.set(.6,.6);
    } else if(liquid){
      const fm=fallMaps(low?128:256);
      if(key==='liquid.fall'){
        mat=createWaterfallMaterial(color, fm, { time: elTime, low });
      } else {
        mat=createPoolWaterMaterial(color, fm, { time: elTime, isReagent: key==='liquid.reagent', low });
      }
      scroll.add(fm);
    } else if(key==='emissive.lava'){
      const lm=lavaMaps(low?128:256);
      mat=createLavaMaterial(lm, opts, { time: elTime, low });
      lavaScroll.add(lm);
    } else if(key==='emissive.flame'){
      mat=createFlameMaterial(opts.emissive||color, { wind, time: elTime });
    } else if(glow||key.startsWith('glass.')||key.startsWith('crystal.')){
      mat=architectureMaterial(color,{roughness:glow?.6:.08,metalness:.1,envBoost:glow?1:3,macro:.04,wear:0,grime:0});
      if(key.startsWith('crystal.')){mat.emissive.set(color);mat.emissiveIntensity=(opts.emissiveIntensity||1)*.52;mat.roughness=.08;mat.envMapIntensity=3.2;crystalline(mat,false);}
    } else if(key==='rock.cliff'){
      const tone=new THREE.Color(color),pale=Math.min(tone.r,tone.g,tone.b)>.7;   // the snow-capped ranges are tinted almost white
      mat=cliffMaterial(pale?'#8d98a4':color,{low,cover:opts.cover??(pale||(tone.b>.2&&tone.b>tone.r*1.35)?'snow':tone.r>tone.g*1.35||tone.r+tone.g+tone.b<.17?'none':'turf')});
    } else {
      const fam=familyOf(key);
      const maps=fam&&!(opts.trodden&&metal)?surfaceMaps(fam[0],fam[1],texSize):null;
      const rough=opts.roughness!=null?opts.roughness/.8:undefined;
      // Metal let into a floor is scuffed by every foot that crosses it: it must not mirror the sky like a blade, and it
      // must be the same brass as the rings the floor draws around it (floors.js), on every tier.
      const scuffed=opts.trodden&&metal,floor=color;
      const laid=FLOOR_PLANS.get(id);
      const glossyStone = !laid && opts.roughness != null && opts.roughness <= 0.32;
      mat=architectureMaterial(floor,{maps,porous:fam?.[0]==='ashlar' && fam[1]!=='marble',metalness:scuffed?.2:metal?.88:0,roughness:scuffed?.55:rough,envBoost:scuffed?1:metal?3.4:glossyStone?2.3:key.startsWith('stone.marble')?1.8:1,
        normal:key.startsWith('paving.')||key.startsWith('concrete.')?.8:1,macro:metal?.06:key.startsWith('cloth.')?.05:.14});
      if(scuffed)mat.userData.leaf=true;   // thinner than any level of detail can keep (lean.js)
      if(laid)layFloor(mat,laid,opts.part,low,dusk);
      if(key.startsWith('ice.')){mat.emissive.set(color);mat.emissiveIntensity=.22;mat.roughness=.10;mat.envMapIntensity=2.6;mat.transparent=true;mat.opacity=.88;crystalline(mat,true);}
      if(opts.mirror){mat.color.set('#5e7fa6');mat.emissive.set('#28466e');mat.emissiveIntensity=.14;mat.metalness=.96;mat.roughness=.04;mat.envMapIntensity=2.1;}
    }
    mat.name=id;
    if(glow&&key!=='emissive.lava'&&key!=='emissive.flame'){mat.emissive.set(opts.emissive||color);mat.color.set(opts.emissive||color);mat.emissiveIntensity=Math.min(opts.emissiveIntensity||1,1.8)*.62;}
    if(liquid&&key!=='liquid.fall'){mat.transparent=true;mat.opacity=.88;mat.depthWrite=false;}
    if(key.startsWith('glass.')){mat.transparent=true;mat.opacity=.38;mat.depthWrite=false;mat.metalness=.3;mat.roughness=.05;}
    if(opts.zOffset){mat.polygonOffset=true;mat.polygonOffsetFactor=opts.zOffset;mat.polygonOffsetUnits=opts.zOffsetUnits||-2;}
    if(key.startsWith('cloth.')||oath||key.startsWith('foliage.')||opts.backFaceCulling===false)mat.side=THREE.DoubleSide;
    if (oath || key.startsWith('foliage.')) sway(mat, wind, !!oath);
    if (key.startsWith('foliage.')) translucent(mat, { through: .8, yellow: .6 });
    // Floors are swept, and what is let into them is read; everything that stands on them is out in all weathers.
    else if (!opts.trodden && !opts.mirror && !FLOOR_PLANS.has(id) && !/^(paving|emissive|glass|crystal|ice|liquid|rock)\./.test(key)) weathered(mat, { amount: oath ? .6 : .9 });
    if (!opts.trodden && key !== 'emissive.flame' && key !== 'liquid.fall') foreground.bind(mat, key);
    cache.set(id,mat);return mat;
  }
  const env={ctx,scene:group,collision:ctx.collision,lightBudget:46,qDensity:.85,coarse:low, // one town on every tier: the same houses, the same walls to bump into
    animMesh(S,name,x,y,z,ry,build,update){
      const pivot=new THREE.Group(),spin=new THREE.Group();
      pivot.position.set(x,y,z);pivot.rotation.y=ry; pivot.add(spin);S.city.add(pivot);
      const builder=new Builder(new Frame());build(builder);builder.build(spin,`${S.meta.id}:${name}`,material);
      anims.push({city:S.city,spin,update});
    }
  };
  group.material = material; group.metas = metas;   // homes are built of the same stone (homes/index.js)
  group.sanctuaries=[];
  const lightSources=[],lightWindows=[];
  // Build gameplay data for the entire continent before spawning. Dry *emitters*
  // skip geometry only: a dry context would also suppress collision and lights.
  function plan(m, visual) {
    const context = makeContext(m, false, visual ? env : { ...env, animMesh: null });
    context.city = m.city;
    if (!visual) context.b.dry = context.d.dry = context.inst.dry = true;
    for (const _ of cityGen(context)) {}
    return context;
  }

  // Furniture every town shares, modelled once. Should it fail to arrive, the plans' own shapes stand and the next town asks again.
  let town = null, kit = null, pieceMaterials = null;
  function askTown() {
    const asked = town = { swap: null, pending: null };
    asked.pending = Promise.all([(kit ??= import('./architecture/plazaKit.js')), import('./architecture/townPieces.js')]).then(async ([k, t]) => {
      const pieces = await t.loadTown((import.meta.env?.BASE_URL ?? '/') + 'assets/sanctuary/');
      pieceMaterials ??= k.createPlazaMaterials({ low, wind, dusk, foreground });
      asked.swap = t.createTownPieces(pieces, pieceMaterials, { low, key: (id) => matDef(id)?.key ?? id, colour: (id) => { const def = matDef(id) ?? {}; return def.opts?.tint ?? KEY_COLORS[def.key ?? id] ?? '#887b67'; } });
    }).catch((error) => { console.warn('[town]', error); kit = null; if (town === asked) town = null; }).finally(() => { asked.pending = null; });
  }

  function* assemble(m, initial) {
    // Replaying the seeded plan must never add a second set of colliders.
    const S = initial ?? makeContext(m, false, { ...env, collision: null });
    const city = S.city = m.city;
    if (!initial) {
      // The stone comes from the worker. Here the plan is only walked for the parts that move.
      let city = null, lost = !yard || yard.broken;
      if (!lost) { m.order = yard.order(m.id, { coarse: env.coarse, qDensity: env.qDensity, lightBudget: env.lightBudget }).then((c) => { city = c; }, () => { lost = true; }); while (!city && !lost) yield WAIT; m.order = null; }
      if (city) S.b.dry = S.d.dry = S.inst.dry = true;
      yield* cityGen(S);
      if (city) unload(S, city);
      if (town === null && typeof document !== 'undefined') askTown();
      while (town?.pending) { m.order = town.pending; yield WAIT; }
      m.order = null;
    }
    // Warm one new material per step while approaching a distant city.
    for (const id of new Set([...S.b.buckets.keys(), ...S.d.buckets.keys()])) {
      if (!cache.has(id)) { material(id); yield; }
    }
    const main = yield* S.b.building(city, m.id + ':structure', material);
    yield;
    const detail = yield* S.d.building(city, m.id + ':detail', material);
    yield;
    const own = [...main, ...detail].map((p) => p.mesh.geometry);
    detail.push(...S.inst.build(city, m.id, getProtos(), material, { swap: town?.swap }));
    m.detail = detail.map(p => p.mesh);
    if (ctx.quality?.name === 'medium' && ctx.quality.shadows) {
      // Keep structure and dressing separate so the latter retires with its props.
      shadowBatch(city, main.map(p => p.mesh));
      const detailShadow = shadowBatch(city, m.detail);
      if (detailShadow) m.detail.push(detailShadow.batch);
    }
    city.userData = {
      oathId: m.id, source: 'canonical architecture city plans', meshes: main.length + detail.length,
      vertices: main.reduce((s,p)=>s+(p.verts||0),0) + detail.reduce((s,p)=>s+(p.verts||0),0),
      instances: detail.reduce((s,p)=>s+(p.count||0),0),
    };
    if (lean) { city.updateWorldMatrix(true, true); m.release = lean.add([...main, ...detail].map((p) => p.mesh)); }
    if (stream && handheld) for (const g of own) { g.userData.fleeting = true; for (const a of [g.index, ...Object.values(g.attributes)]) a.onUpload(forget); }
    m.built = true;
    m.assembly = null;
    // During play it is shown once its shaders are linked.
    const ready = () => { m.shown = m.built; };
    if (stream && !m.arrival && ctx.render?.warm) ctx.render.warm(city, 4000).then(ready); else ready();
  }

  /** Take a town down again. Its plan, its bodies and its lights stay; the sight of it is built anew when somebody comes back. */
  function raze(m) {
    m.release?.(); m.release = null;
    m.city.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); });   // what instances are made of is shared by all towns
    for (let i = anims.length; i--;) if (anims[i].city === m.city) anims.splice(i, 1);
    m.city.clear(); m.city.visible = false;
    m.built = m.shown = m.arrival = m.detailed = false; m.assembly = m.detail = m.pieces = null;
  }

  for (const m of metas) {
    const city = new THREE.Group();
    city.name = m.oath.name + ' architectural reconstruction';
    city.position.set(m.cx, m.Y, m.cz);
    city.rotation.y = m.theta;
    city.visible = !stream;
    city.userData.oathId = m.id;
    group.add(city);
    m.city = city;
    const S = plan(m, !stream);
    lightSources.push(...S.lights);
    if (!stream) for (const _ of assemble(m,S)) {}
    m.shown = m.built;
    const world=(x,y,z)=>{const [wx,wz]=toWorld(m,x,z);return {x:wx,y:m.Y+y,z:wz};};
    lightWindows.push(...litWalls(S.houses,world));
    const shrine=S.shrine||{x:0,y:.9,z:31},sp=S.spawn?.local||[0,.16,-12];
    group.sanctuaries.push({oathId:m.id,center:m.oath.center,y:m.Y,shrine:world(shrine.x,shrine.y,shrine.z),spawn:{...world(...sp),ry:m.theta},npcSpots:S.npcs,qa:S.qa});
  }

  // Beyond 900 m the fog leaves a sixteenth of a town.
  const radius = ctx.quality?.spared ? 600 : handheld ? 900 : low ? 1300 : 1900;
  // A saved hero may be in a different realm than their home oath. Warm only
  // cities visible at the actual welcome coordinates and yield to the loader.
  group.prepare = async position => {
    if (!position) return;
    let deadline = performance.now() + 12;
    const far = (m) => Math.hypot(position.x - m.cx, position.z - m.cz);
    for (const m of [...metas].sort((a, b) => far(a) - far(b))) {
      if (m.built || Math.hypot(position.x - m.cx, position.z - m.cz) >= radius) continue;
      m.arrival = true;
      const job = m.assembly ??= assemble(m);
      for (let step = job.next(); !step.done; step = job.next()) {
        if (step.value === WAIT) { await m.order; deadline = performance.now() + 12; }
        else if (performance.now() >= deadline) {
          await new Promise(resolve => setTimeout(resolve, 0));
          deadline = performance.now() + 12;
        }
      }
      if (frugal) return;   // the next ones follow during play
    }
  };
  // The plaza pieces come over the wire once a town is near enough to see them; their bodies are already in place.
  const waiting = new Set();
  function furnish(m) {
    m.pieces = {};
    const job = (kit ??= import('./architecture/plazaKit.js')).then(async k => {
      pieceMaterials ??= k.createPlazaMaterials({ low, wind, dusk, foreground });
      const pieces = await k.furnish(m, pieceMaterials, { low, shadows: !!ctx.quality?.shadows });
      pieces.group.visible = false; m.city.add(pieces.group); m.pieces = pieces;       // the next frame shows them
    }).catch(error => {
      // Bodies without models would be walls of air: ask again shortly.
      console.warn('[plaza]', error); kit = null; setTimeout(() => { m.pieces = null; }, 8000);
    }).finally(() => waiting.delete(job));
    waiting.add(job);
  }
  group.furnished = () => Promise.all(waiting);
  function updateCities(position) {
    let next, nearest = radius + 250;
    for (const m of metas) {
      const distance = Math.hypot(position.x - m.cx, position.z - m.cz);
      const visible = distance < radius;
      // The nearest town in sight comes first. Out of sight, only one the player is walking towards.
      if (!m.built && distance < nearest && (visible || distance < m.lastDistance)) {
        nearest = distance;
        next = m;
      }
      m.lastDistance = distance;
      if (frugal && m.built && distance > radius + 300 && (!m.pieces || m.pieces.group)) raze(m);
      m.city.visible = visible && !!m.shown;
      const detailed = visible && distance < (low ? 420 : 620) + (m.detailed ? 24 : 0);
      if (m.detailed !== detailed && m.built) {
        m.detailed = detailed;
        for (const mesh of m.detail) mesh.visible = detailed;
      }
      if (detailed && m.built && !m.pieces && typeof document !== 'undefined') furnish(m);
      if (m.pieces?.group) { m.pieces.group.visible = detailed; if (detailed) m.pieces.update(position.x, position.z); }
    }
    // A jump across the map lands in front of unbuilt walls. Their bodies stand since the start (`plan`); the sight of them
    // follows within moments, and the game does not stop for it.
    if (next) {
      const job = next.assembly ??= assemble(next), end = performance.now() + (nearest < 700 ? 8 : 3);
      for (let step = job.next(); !step.done && step.value !== WAIT && performance.now() < end; step = job.next());
    }
  }
  // A lost context takes with it what was only held there.
  const stopLost = handheld ? ctx.bus?.on?.('render:lost', () => { for (const m of metas) if (m.built) raze(m); }) : null;
  group.dispose=()=>{stopLost?.();yard?.dispose();};
  for(const o of OATHS)if(o.biome==='volcanic')lightSources.push(...lavaLights(lavaAt,heightAt,o.center));
  const practical=createPracticalLights(ctx.quality,lightSources,lightWindows);group.add(practical.group);
  let time=0;
  group.shrineAt=(x,z)=>group.sanctuaries.find(s=>Math.hypot(x-s.shrine.x,z-s.shrine.z)<12)||null;
  group.update=(dt)=>{
    dt=Math.min(dt||0,.1);time+=dt;
    const reduced = Boolean(ctx.actors?.orbit?.reducedMotion);
    if (!reduced) elTime.value += dt;
    const player=ctx.actors?.player,position=player?.root?.position||player?.mesh?.position||player?.position||ctx.camera?.position;
    const air = reduced ? null : ctx.world?.wind;
    wind.value.set(air?.x ?? 0, air?.z ?? 0, time);
    foreground.update(ctx.camera, ctx.cinematicActive ? null : player);
    dusk.value = 1 - Math.min(1, Math.max(0, Math.sin(((ctx.render?.timeOfDay ?? 12) - 6) / 12 * Math.PI)) * 2.2);
    practical.update(dt,position,ctx.render?.timeOfDay ?? 12,reduced);
    if (position) updateCities(position);
    for(const a of anims)if(a.city.visible)a.update(a.spin,time,dt);
    for(const fm of scroll){if(!reduced){fm.fall.offset.y=(fm.fall.offset.y+dt*.55)%1;fm.ripple.offset.x=(fm.ripple.offset.x+dt*.004)%1;fm.ripple.offset.y=(fm.ripple.offset.y+dt*.0025)%1;}}
    for(const lm of lavaScroll){if(!reduced){lm.emissiveMap.offset.x=lm.map.offset.x=lm.normalMap.offset.x=(lm.map.offset.x+dt*.006)%1;}}
  };
  ctx.architecture=group;ctx.scene.add(group);return group;
}
