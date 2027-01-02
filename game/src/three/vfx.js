// Bounded Three.js combat effects. Gameplay damage remains server authoritative.
import { createFightClarity, guardEffects } from './fight-clarity.js';
import {
  Group, Vector3, Color, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial,
  Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry,
  AdditiveBlending, DoubleSide, PlaneGeometry,
} from 'three';
import { crescent, sliver, splinter, stroke } from './sliver.js';

export const ELEMENT_STYLES = {
  fire: { color: '#ff6b24', core: '#ffefad', motion: 'rise', form: 'flame' },
  frost: { color: '#8bdfff', core: '#efffff', motion: 'shard', form: 'crystal' },
  storm: { color: '#828fff', core: '#f3f7ff', motion: 'jitter', form: 'lightning' },
  water: { color: '#20bacd', core: '#b8fff4', motion: 'wave', form: 'ripple' },
  earth: { color: '#d0a36b', core: '#fff0c2', motion: 'shard', form: 'rock' },
  wind: { color: '#b5e2d1', core: '#f3fff8', motion: 'orbit', form: 'spiral' },
  nature: { color: '#6fbf5b', core: '#e7ff98', motion: 'orbit', form: 'leaf' },
  poison: { color: '#a3ce38', core: '#e0ff9e', motion: 'rise', form: 'mist' },
  light: { color: '#ffd477', core: '#ffffff', motion: 'rise', form: 'halo' },
  cosmic: { color: '#9a72f4', core: '#d8c7ff', motion: 'orbit', form: 'orbit' },
  shadow: { color: '#766098', core: '#c3a4ee', motion: 'collapse', form: 'void' },
  blood: { color: '#bd263e', core: '#ffb7a6', motion: 'fall', form: 'shard' },
  arcane: { color: '#c679e6', core: '#f4d1ff', motion: 'orbit', form: 'sigil' },
  time: { color: '#d9b86f', core: '#fff1c3', motion: 'orbit', form: 'clock' },
  tech: { color: '#45dbe1', core: '#d4ffff', motion: 'jitter', form: 'grid' },
};
import { createLandingParticles } from './landing-particles.js';
import { projectileWake, impactSpray, groundNormal } from './combat-trails.js';
import { createSourceAbilities } from './source-abilities.js';
import { createFxLayer } from './fx-layer.js';
import { createMatrixAdditions } from './matrix-additions.js';
import { createZoneOverlap } from './zone-overlap.js';
import { fxKey } from './fx-palette.js';
import { hotbarFor } from '../../../shared/abilities.js';
import { OATH_BY_ID } from '../../../shared/oaths.js';
import { PALETTES } from '../vfx/palettes.generated.js';

const STATUS_ELEMENT = { burning:'fire', chilled:'frost', shocked:'storm', soaked:'water', rooted:'nature', poisoned:'poison', gravity:'cosmic', cursed:'shadow', bleeding:'blood', hexed:'arcane', slowed:'time', sundered:'earth', shielded:'light', haste:'wind', blessed:'nature', empowered:'tech' };
const pointVertex = `attribute float seed; varying float vSeed; uniform float size; void main(){vSeed=seed; vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(size*240./max(1.,-mv.z),1.,38.);}`;
const pointFragment = `uniform vec3 tint; uniform vec3 core; uniform float opacity; varying float vSeed; void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;float a=pow(1.-d,2.);gl_FragColor=vec4(mix(tint,core,pow(1.-d,5.)),a*opacity);}`;
const vec = (p) => new Vector3(p?.x ?? 0, p?.y ?? 0, p?.z ?? 0);

export async function initVFX(ctx) {
  const clarity = createFightClarity(ctx);
  const source = await createSourceAbilities(ctx);
  // The finale of a technique cast from slot five (finales.js). It comes with the first kit that is known, not with the title.
  let finales = null, finaleLoad = null, gone = false;
  const withFinales = () => finaleLoad ??= import('./finales.js').then((m) => (gone ? null : finales = m.createFinales(ctx))).catch((error) => { finaleLoad = null; console.warn('[vfx] finales not loaded', error); return null; });
  const readyFinale = (hotbar) => { const last = hotbar?.[5]; return last ? withFinales().then((f) => f?.prepare(last)) : null; };
  // Another player's finale is built when they first come into view, one a second, not in the middle of their first cast.
  const met = new Set(); let look = 1;
  function meet(dt) {
    if (!finales || (look -= dt) > 0) return; look = 1; const me = ctx.actors?.player; let next = null;
    ctx.actors?.forEach?.((a) => { if (next || a === me || a.kind !== 'player' || !a.oath || !me?.position || met.has(`${a.oath}|${a.cls}`) || Math.hypot(a.position.x - me.position.x, a.position.z - me.position.z) > 45) return; next = a; });
    if (next) { met.add(`${next.oath}|${next.cls}`); finales.prepare(hotbarFor(next.oath, next.cls)[5], { local: false, element: OATH_BY_ID[next.oath]?.element }); }
  }
  const offLost = ctx.bus?.on?.('render:restored', () => { finales?.reset(); met.clear(); readyFinale(ctx.combat?.hotbar); });
  const offKit = ctx.bus?.on?.('combat:hotbar', ({ hotbar }) => {
    // During boot main.js prepares the confirmed save after welcome. Don't
    // start loading default summons before the saved kit has arrived.
    if (!ctx.net || ctx.net.connected) { source.prepare(hotbar); readyFinale(hotbar); }
  });
  source.prepare(ctx.combat?.hotbar);
  const landing = createLandingParticles(ctx);
  // Action-FX layer (trails, charge-ups, layered impacts, projectiles, status bodies) around the source casts.
  const fx = createFxLayer(ctx, { getLightPool: () => source.lightPool });
  const additions = createMatrixAdditions(ctx, fx), overlap = createZoneOverlap();
  const active = new Set(); const MAX_EFFECTS = 64;
  const scene = ctx.scene;
  function glowMaterial(color) {
    const m = material(color);
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 glowUv;').replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\nfloat glow = max(0.0, 1.0 - length(glowUv - 0.5) * 2.0); diffuseColor.a *= glow * glow;');
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 glowUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nglowUv = uv;');
    };
    m.customProgramCacheKey = () => 'aetherion-soft-combat-glow-v1';
    return m;
  }
  function material(color, opacity = 1) { return new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }); }
  function make(element, kind, opts = {}) {
    if (active.size >= MAX_EFFECTS) active.values().next().value.stop();
    const base = ELEMENT_STYLES[element] ?? ELEMENT_STYLES.arcane;
    const palette = opts.palette;
    const colors = (palette?.c ?? []).map(c => new Color(c)).sort((a,b) => (b.r+b.g+b.b)-(a.r+a.g+a.b));
    const style = { ...base, color: colors[2]?.getHexString() ? `#${colors[2].getHexString()}` : base.color, core: colors[0] ? `#${colors[0].getHexString()}` : base.core };
    const root = guardEffects(new Group()); scene.add(root);
    const origin = vec(opts.pos ?? opts.caster?.position), target = vec(opts.target ?? origin);
    const radius = Math.min(10, Math.max(.4, opts.radius ?? 2));
    const anticipation = Math.min(4, Math.max(0, opts.ant ?? opts.castTime ?? 0));
    const projectile = kind === 'projectile';
    root.name = `CombatEffect:${kind}:${element}`;
    const travel = projectile ? Math.min(.85, Math.max(.18, origin.distanceTo(target) / Math.max(12, Math.min(100, palette?.s ?? 25)))) : 0;
    const life = opts.duration ?? (anticipation + travel + (kind === 'status' ? 3 : kind === 'zone' ? Math.min(3, palette?.l ?? 1.65) : Math.min(1.6, palette?.l ?? .8)));
    let age = 0; let done = false;
    root.position.copy(kind === 'zone' ? target : origin);
    const signature = [...(opts.abilityId ?? '')].reduce((n,c)=>n+c.charCodeAt(0),0);
    const density = Math.max(.2, Math.min(1, ctx.quality?.particles ?? 1));
    const n = Math.ceil((kind === 'status' ? 18 : opts.ultimate ? 60 : 28 + signature % 20) * density);
    const positions = new Float32Array(n * 3), seeds = new Float32Array(n), velocities = [];
    for (let i = 0; i < n; i++) { seeds[i] = Math.random(); const angle = i * 2.399963; velocities.push(new Vector3(Math.cos(angle), .3 + Math.random() * 1.7, Math.sin(angle)).multiplyScalar(.5 + Math.random())); }
    const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(positions, 3)); geo.setAttribute('seed', new Float32BufferAttribute(seeds, 1));
    const shader = new ShaderMaterial({ uniforms: { tint: { value: new Color(style.color) }, core: { value: new Color(style.core) }, opacity: { value: 1 }, size: { value: style.form === 'mist' ? .75 : .23 } }, vertexShader: pointVertex, fragmentShader: pointFragment, transparent: true, depthWrite: false, blending: AdditiveBlending });
    const points = new Points(geo, shader); points.frustumCulled = false; root.add(points);
    const accents = [];
    const wake = projectile ? projectileWake(origin, target, style, travel) : null;
    if (wake) root.add(wake.mesh);
    const spray = kind === 'impact' ? impactSpray(style, radius, density) : null;
    if (spray) root.add(spray.mesh);
    let shockwave = null, flash = null;
    if (kind === 'impact') {
      shockwave = new Mesh(new RingGeometry(.85, 1, 128), material(style.color));
      shockwave.name = 'ImpactShockwave'; shockwave.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), groundNormal(ctx.world, origin));
      shockwave.position.y = .045; root.add(shockwave);
      flash = new Mesh(new PlaneGeometry(1, 1), glowMaterial(style.core));
      flash.name = 'ImpactFlash'; flash.position.y = .8; root.add(flash);
    }
    function ring(r, thickness, tilt = -Math.PI / 2) { const m = new Mesh(new RingGeometry(r, r + thickness, 128), material(style.color,.65)); m.rotation.x = tilt; m.position.y = .08; root.add(m); accents.push(m); return m; }
    // Topology varies with the force rather than recolouring one generic particle cloud.
    if (kind === 'melee') {
      const slash = new Mesh(crescent(1.5,.16,Math.PI * 1.3),material(style.core));
      slash.name = 'MeleeArc'; slash.rotation.x = Math.PI / 2.7; slash.position.y = 1; root.add(slash); accents.push(slash);
    } else if (['crystal','rock','leaf','shard','grid'].includes(style.form)) {
      for (let i=0;i<7;i++) { const m=new Mesh(style.form==='leaf'?sliver().scale(.16,.16,.05):splinter(i+1).scale(...(style.form==='rock'?[.3,.3,.3]:[.16,.16,.16])),material(i%2?style.color:style.core)); const a=i/7*Math.PI*2;m.position.set(Math.cos(a)*radius*.6,.2,Math.sin(a)*radius*.6);m.scale.set(.5,style.form==='leaf'?.4:2.5,.5);m.rotation.z=a;root.add(m);accents.push(m); }
    } else if (style.form === 'lightning') {
      for(let branch=0;branch<3;branch++){ const bolt=new Mesh(stroke(2.8,.5+branch*.15,signature+branch*7+1),material(style.core,.85));bolt.name='Bolt';root.add(bolt);accents.push(bolt); }
    } else if (['orbit','sigil','clock','halo','void','ripple','spiral'].includes(style.form)) {
      ring(radius*.6,.035); ring(radius*.85,.025,style.form==='orbit'?Math.PI/3:-Math.PI/2);
      if(style.form==='clock'||style.form==='sigil')for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const mark=new Mesh(sliver('x').scale(radius*.06,.012,.022*radius),material(style.core,.8));mark.name='Mark';mark.position.set(Math.cos(a)*radius*.78,.1,Math.sin(a)*radius*.78);mark.rotation.y=-a;root.add(mark);accents.push(mark);}
    }
    // Telegraph footprint only; clearly separates the cast windup from release.
    const telegraph = kind === 'zone' ? ring(radius,.035) : null;
    if (projectile) { const core=new Mesh(new SphereGeometry(.13,20,14),material(style.core));core.position.y=1.15;root.add(core);accents.push(core); }
    function stop() { if(done)return;done=true;active.delete(handle);root.removeFromParent();root.traverse(o=>{o.geometry?.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}}); }
    const handle = { get done(){return done;}, stop, update(dt) {
      age += dt; if(age >= life){stop();return;}
      const windup=age<anticipation, phase=Math.max(0,age-anticipation), fade=Math.min(1,(life-age)/.45);
      const following = opts.follow?.() ?? (kind==='status'?opts.caster?.position:null);
      if(following)root.position.copy(following);
      if(projectile)root.position.copy(origin).lerp(target,Math.min(1,phase/travel));
      if(kind==='melee' && opts.dir)root.rotation.y=Math.atan2(opts.dir.x,opts.dir.z);
      shader.uniforms.opacity.value=(windup?.18:1)*fade;
      const attr=geo.attributes.position;
      for(let i=0;i<n;i++) {
        const v=velocities[i], seed=seeds[i], t=kind==='status'?(age+seed*2)%1.6:Math.min(phase,1.5), a=i*2.399963+age*(style.motion==='orbit'?2:0);
        let x=v.x*t*radius,y=v.y*t,z=v.z*t*radius;
        if(style.motion==='rise'){x*=.5;z*=.5;y=t*2+seed*.4;}
        if(style.motion==='fall'||style.motion==='shard')y=v.y*t*2-2*t*t;
        if(style.motion==='orbit'){const r=radius*(.3+seed*.4);x=Math.cos(a)*r;z=Math.sin(a)*r;y=.3+seed*1.4+Math.sin(age*3+seed*6)*.15;}
        if(style.motion==='wave'){x=Math.cos(a)*(t+seed)*radius;z=Math.sin(a)*(t+seed)*radius;y=.1+Math.sin(t*8+seed*6)*.15;}
        if(style.motion==='collapse'){const r=Math.max(0,1-t)*radius;x=Math.cos(a)*r;z=Math.sin(a)*r;y=.4+seed;}
        if(style.motion==='jitter'){x=Math.sin(age*31+i)*t*radius;z=Math.cos(age*27+i)*t*radius;y=seed*2;}
        if(projectile){x*=.2;z*=.2;y=1.15+y*.2;}
        attr.setXYZ(i,x,Math.max(.06,y),z);
      }
      attr.needsUpdate=true;
      wake?.update(phase);
      spray?.update(phase);
      if (shockwave) {
        shockwave.scale.setScalar(radius * (.15 + Math.min(1, phase / .36)));
        shockwave.material.opacity = Math.max(0, 1-phase/.5) * .65;
        if (ctx.camera) flash.quaternion.copy(ctx.camera.quaternion);
        flash.scale.setScalar(radius * (.65 + phase*2));
        flash.material.opacity = Math.max(0, 1-phase/.14) * .8;
      }
      accents.forEach((m,i)=>{m.material.opacity=(windup?.2:.75)*fade;if(m===telegraph){m.material.opacity=(windup?.35:.65)*fade;return;}if(m.name==='Bolt')m.rotation.y=Math.sin(age*36+i)*1.2;else if(kind==='melee'){m.rotation.z=phase*8;m.scale.setScalar(.65+phase*.8);}else {m.rotation.y+=dt*(i%2?1:-1);if(['crystal','rock','leaf','shard','grid'].includes(style.form)){m.position.y=.15+Math.sin(Math.min(1,phase)*Math.PI)*(i%2?.9:1.4);}}});
    } };
    active.add(handle);return handle;
  }
  /** The finale runs beside the technique's own effect and is dropped with it when the cast is broken off. */
  function finish(ab, opts, handle) {
    const asked = performance.now(); let run = null, cut = false;
    if (finales) run = finales.cast(ab, opts);
    else withFinales().then((f) => { const late = (performance.now() - asked) / 1000; if (f && !cut && late < (opts.castTime ?? 0) + 1.5) run = f.cast(ab, opts, late); });
    if (typeof handle?.stop !== 'function') return;
    const stop = handle.stop; handle.stop = function stopWithFinale() { cut = true; run?.stop(); return stop.call(this ?? handle); };
  }
  const api = {
    /** A kit ahead of its first cast, the finale of its fifth slot included; the loading screen waits for both. */
    prepare(hotbar) { return Promise.all([source.prepare(hotbar), readyFinale(hotbar)]).then(([kit]) => kit); },
    castEffect(ab, opts={}) {
      if (opts.castTime == null && ab.castTime != null) opts = { ...opts, castTime: opts.ant ?? ab.castTime };
      const sourceOptions = ab.id?.startsWith('vfx-shots') ? {
        ...opts,
        onShotUnavailable: delay => make(opts.element ?? ab.element, 'zone', {
          ...opts, ant: delay, radius: ab.radius, palette: PALETTES[ab.id], abilityId: ab.id,
        }),
      } : {
        ...opts,
        onRigUnavailable: () => make(opts.element ?? ab.element, ab.shape === 'line' ? 'projectile' : ab.shape === 'zone' ? 'zone' : 'burst', {
          ...opts, ant: 0, radius: ab.radius, palette: PALETTES[ab.id], abilityId: ab.id,
        }),
      };
      let handle;
      const key = fxKey(ab.school, opts.element ?? ab.element);
      const shape = ab.shape ?? (ab.id === 'basic/ninja' ? 'melee' : 'projectile');
      try {
        if (shape === 'melee') return fx.melee(key, opts);
        if (ab.id === 'basic/sorcerer' || (ab.kind === 'basic' && shape === 'projectile')) return fx.projectile(key, opts);
        handle = source.cast(ab, sourceOptions) ?? additions.cast(ab, opts);
      } catch (error) { console.warn('[vfx] elemental fallback', ab.id, error); }
      if (!handle) {
        const kind = shape === 'line' ? 'projectile' : shape === 'self' || shape === 'summon' ? 'burst' : shape;
        handle = make(opts.element ?? ab.element ?? 'arcane', kind, {
          ...opts, palette: PALETTES[ab.id], abilityId: ab.id, radius: ab.radius ?? opts.radius ?? (opts.ultimate ? 5 : 2),
        });
      }
      overlap.add(handle, ab, opts.caster ?? null, opts.target ?? opts.caster?.position, (opts.castTime ?? 0) - .2);   // the floor is free when the new one comes down
      try { fx.cast(ab, opts, handle); } catch (error) { console.warn('[fx] cast', error); }
      if (opts.ultimate) try { finish(ab, opts, handle); } catch (error) { console.warn('[fx] finale', error); }
      return handle;
    },
    play(key,opts={}) {const parts=String(key).split(':');let element=opts.element??parts.find(p=>ELEMENT_STYLES[p])??(key==='heal'?'nature':'light');let kind=parts[0];if(kind==='basic'){kind=parts[1]==='ninja'?'melee':'projectile';const h=kind==='melee'?fx.melee(fxKey(null,element),opts):fx.projectile(fxKey(null,element),opts);if(h)return h;}if(kind==='death'){const h=fx.death(element,opts.pos);if(h)return h;}if(key==='heal'){const h=fx.heal(opts);if(h)return h;}if(kind==='ultimate')kind='zone';return make(element,kind,{...opts,ultimate:parts[0]==='ultimate',duration:opts.duration??(key==='levelup'?2.2:undefined)});},
    /** A creature's marked blow landing: `mark` is the warning that ran out (combat/strike-warning.js). */
    erupt(element, mark) { try { return fx.eruption(fxKey(null, element), mark); } catch (error) { console.warn('[fx] eruption', error); return null; } },
    /** Matter gathering to a creature through a heavy wind-up. */
    brew(element, actor, wind, boss) { try { return fx.brew(fxKey(null, element), actor, wind, boss); } catch (error) { console.warn('[fx] brew', error); return null; } },
    // Layered per-school impact (flash, shock ring, sparks, debris, decal, light, distortion); the
    // legacy single-mesh impact stays available as `legacyImpact` for the review tools.
    impact(element,pos,strength=1,opts={}) { return fx.impact(element,pos,strength,opts) ?? make(element,'impact',{...opts,pos,radius:Math.max(.5,strength*2),duration:.7}); },
    legacyImpact(element,pos,strength=1,opts={}) { return make(element,'impact',{...opts,pos,radius:Math.max(.5,strength*2),duration:.7}); },
    status(actor,kind,duration=3){return fx.status(actor,kind,duration) ?? make(STATUS_ELEMENT[kind]??'arcane','status',{caster:actor,duration:Math.min(60,duration),radius:1});},
    stopAll(){overlap.clear();landing.stop();source.stopAll();additions.stopAll();fx.stopAll();finales?.stopAll();for(const h of [...active])h.stop();},
    get sourceStats(){return source.stats;},
    get fx(){return fx;},
    get finales(){return finales;},
    get zones() { return overlap.list; }, get fxStats(){return fx.stats;},
    get renderPasses() {
      const passes = source.renderPasses;
      passes.distortion ||= fx.distorting || !!ctx.riftVisuals?.distorting;
      return passes;
    },
    get activeCount(){return active.size+source.activeCount+additions.activeCount+(finales?.activeCount??0);},
    dispose(){gone=true;offKit?.();offLost?.();this.stopAll();finales?.dispose();landing.dispose();additions.dispose();fx.dispose();source.dispose();clarity.dispose();},
  };
  ctx.addUpdate?.(dt=>{const d=Math.min(.1,Math.max(0,dt));landing.update(dt);source.update(d);additions.update(d);fx.update(d);overlap.update(d);finales?.update(d);meet(d);for(const h of [...active])h.update(d);},35);
  if (typeof window !== 'undefined' && import.meta.env?.DEV) window.__fx = api; // dev/QA handle (FX lab, screenshots)
  return api;
}
export const init = initVFX;
