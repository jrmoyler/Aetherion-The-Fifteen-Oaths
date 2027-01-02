import { nightOf } from './nightSky.js';
import * as THREE from 'three';
// Official Three.js MIT-licensed Preetham daylight implementation, kept as a package import.
// Upstream: mrdoob/three.js examples/jsm/objects/Sky.js (see dependency LICENSE).
import { createSkyEnvironment } from './sky-environment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { regionAt, OATH_BY_ID } from '@shared/oaths.js';
import { realmAir } from './realmAir.js';
import { domeSun, goldenOf, solarDirection, twilightOf, updateCelestialKey } from './celestial-light.js';
import { realmMood, hexRGB } from './cinematic-profile.js';
import { windAt } from '@shared/environment.js';
import { heightAt } from '@shared/terrain.js';
import { realmWeather } from './realmWeather.js';
import { weatherAt } from '@shared/weather.js';
import { initRealmSky } from './realmSky.js';
import { gradeSkyShader, skyGradeUniforms } from './sky-grade.js';
import { setAir } from './aerial.js';
import { createAirMotes } from './airMotes.js';
import { createAirPetals } from './airPetals.js';
import { createCloudSea } from './cloudSea.js';
import { createGiants } from './giants.js';

// Realms of dark stone need more light in the shade, or their slopes close up into silhouettes.
const FILL={volcanic:1.55,alpine:1.4,badlands:1.25,crimson:1.2,industrial:1.2,highland:1.15};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrapHour=h=>((h%24)+24)%24;
export function initAtmosphere(ctx){
  const {scene,bus}=ctx, sun=ctx.render.sun, hemi=ctx.render.hemi;
  const sky=new Sky();sky.name='Preetham atmospheric scattering';sky.scale.setScalar((ctx.camera?.far ?? 1500)*.85);sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
  // Preetham radiance is calibrated for ~0.5 exposure; at the game's exposure the whole dome
  // sat above the bloom threshold and bloomed into a full-frame haze. Scale the dome and keep
  // it under the threshold. The sun disk is capped just under it too: left unbounded it fed the
  // bloom chain a 2.4 core that veiled everything around the sun on every daylight frame.
  // Each realm then grades the dome: a zenith hue, a horizon band that is exactly the fog colour (so distant
  // terrain melts into the sky instead of meeting it at a grey seam) and a warm halo around the sun.
  Object.assign(sky.material.uniforms,skyGradeUniforms(THREE.Color));
  {const graded=gradeSkyShader(sky.material.fragmentShader);sky.material.fragmentShader=graded.shader;
    if(!graded.applied)console.warn('atmosphere: unknown Sky.js shader, realm sky grade not applied (sky will bloom)');}
  const u=sky.material.uniforms;u.rayleigh.value=2.1;u.turbidity.value=3.8;u.mieCoefficient.value=.006;u.mieDirectionalG.value=.82;
  // Biome Triad's volumetric clouds, stars, aurora and precipitation; it also drives the dome's Preetham parameters per realm.
  const realmSky=initRealmSky(ctx,sky);ctx.render.realmSky=realmSky;
  let hour=16.0,scale=1,daySeconds=2400,time=0,manualWeather=false,lastRegion='',kind='clear',intensity=0,disposed=false;
  const initialHour=Number(ctx.params?.get?.('time')),initialScale=Number(ctx.params?.get?.('timescale'));
  if(ctx.params?.has?.('time')&&Number.isFinite(initialHour))hour=wrapHour(initialHour);
  if(ctx.params?.has?.('timescale')&&Number.isFinite(initialScale))scale=clamp(initialScale,0,500);
  const dusk={},sunOffset=new THREE.Vector3(),direction=new THREE.Vector3(),dayFog=new THREE.Color('#b5c7c4'),sunsetFog=new THREE.Color('#c98a62');
  // The realm mood eases across borders like the air does: every number below is lerped toward the realm's own.
  const moodKey=['az','alt','fog','sat','contrast','vignette','exposure','fill'],moodNow={fill:1},moodGoal={fill:1};
  const moodCol={horizon:[new THREE.Color(),new THREE.Color()],haze:[new THREE.Color(),new THREE.Color()],glow:[new THREE.Color(),new THREE.Color()],sun:[new THREE.Color(),new THREE.Color()],sky:[new THREE.Color(),new THREE.Color()],ground:[new THREE.Color(),new THREE.Color()],zenith:[new THREE.Color(),new THREE.Color()]};
  const nightCol={zenith:[new THREE.Color(),new THREE.Color()],horizon:[new THREE.Color(),new THREE.Color()],river:[new THREE.Color(),new THREE.Color()],moon:[new THREE.Color(),new THREE.Color()]},nightNow={flow:1,stars:1},nightGoal={flow:1,stars:1},pole=[new THREE.Vector3(0,1,0),new THREE.Vector3(0,1,0)];
  u.uPole.value=pole[0];
  const gradeCol={shadow:[[0,0,0],[0,0,0]],light:[[1,1,1],[1,1,1]]};
  function setMood(biome,snap){const m=realmMood(biome);for(const k of moodKey){moodGoal[k]=k==='fill'?FILL[biome]??1:m[k];if(snap)moodNow[k]=moodGoal[k];}
    for(const k in moodCol){if(k==='zenith')moodCol[k][1].setRGB(...m.zenith);else moodCol[k][1].set(m[k]);if(snap)moodCol[k][0].copy(moodCol[k][1]);}
    const n=nightOf(biome);for(const k in nightCol){nightCol[k][1].set(n[k]);if(snap)nightCol[k][0].copy(nightCol[k][1]);}for(const k in nightNow){nightGoal[k]=n[k];if(snap)nightNow[k]=n[k];}pole[1].set(...n.axis).normalize();if(snap)pole[0].copy(pole[1]);
    for(const k in gradeCol){gradeCol[k][1]=hexRGB(m[k]);if(snap)gradeCol[k][0]=gradeCol[k][1].slice();}}
  setMood(OATH_BY_ID[ctx.params?.get?.('oath')]?.biome??'meadow',true);
  const baseExposure=ctx.renderer?.toneMappingExposure??.9,warm=new THREE.Color(),tmp=new THREE.Color();
  const grade=ctx.postprocessing?.grade??null,haze=new THREE.Color('#b5c7c4'),reflections=ctx.renderer&&typeof document!=='undefined'?createSkyEnvironment(ctx.renderer,scene):null;
  const count=ctx.quality?.name==='low'?180:400,positions=new Float32Array(count*3);
  let seed=16381;const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<count;i++){positions[i*3]=(random()-.5)*54;positions[i*3+1]=random()*32;positions[i*3+2]=(random()-.5)*54;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const precipitation=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},strength:{value:0},snow:{value:0},tint:{value:new THREE.Color('#b8cbd4')},gust:{value:0}},
    vertexShader:`uniform float time;uniform float snow;uniform float gust;varying float vFade;
    void main(){vec3 p=position;float speed=mix(16.,1.7,snow);p.y=mod(p.y-time*speed,32.)-4.;p.x+=sin(time*.55+position.z)*snow*.9+gust*p.y*.1;vec4 mv=modelViewMatrix*vec4(p,1.);vFade=smoothstep(0.,3.,p.y+4.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(mix(8.,5.,snow)*20./max(8.,-mv.z),1.,9.);}`,
    fragmentShader:`uniform float strength;uniform float snow;uniform vec3 tint;varying float vFade;
    void main(){vec2 p=gl_PointCoord-.5;float rain=1.-smoothstep(.05,.15,abs(p.x));rain*=1.-smoothstep(.25,.5,abs(p.y));float flake=1.-smoothstep(.12,.48,length(p));float a=mix(rain,flake,snow)*strength*.58*vFade;if(a<.015)discard;gl_FragColor=vec4(tint,a);}`});
  const points=new THREE.Points(geo,precipitation);points.name='Bounded local precipitation';points.frustumCulled=false;points.visible=false;scene.add(points);
  function applyWeather(next,amount){kind=next;intensity=clamp(Number.isFinite(amount)?amount:1,0,1);if(kind==='clear')intensity=0;const snow=kind==='snow'||kind==='ash';points.visible=['rain','storm','snow','ash'].includes(kind)&&intensity>0;precipitation.uniforms.snow.value=snow?1:0;precipitation.uniforms.strength.value=intensity;precipitation.uniforms.tint.value.set(kind==='ash'?'#b3a094':snow?'#e4edf1':'#b8cbd4');bus?.emit('weather',{kind,intensity});bus?.emit('world:weather',{kind,intensity});}
  function setWeather(next,amount=1){if(next==null){manualWeather=false;lastRegion='';return;}manualWeather=true;applyWeather(['rain','storm','snow','ash','fog','mist','clear'].includes(next)?next:'clear',amount);}
  function setTimeOfDay(h){if(Number.isFinite(h))hour=wrapHour(h);}
  function setTimeScale(value){if(Number.isFinite(value))scale=clamp(value,0,500);}
  const offs=[];
  // An explicit ?time= pins the clock: the simulation's hour (sent with every snapshot) no longer overrides it.
  const pinned=ctx.params?.has?.('time')&&Number.isFinite(initialHour);
  if(bus?.on){offs.push(bus.on('net:snap',snap=>{if(!pinned&&Number.isFinite(snap?.timeOfDay))setTimeOfDay(snap.timeOfDay);}));offs.push(bus.on('net:welcome',welcome=>{if(!pinned&&Number.isFinite(welcome?.world?.timeOfDay))setTimeOfDay(welcome.world.timeOfDay);if(Number.isFinite(welcome?.world?.daySeconds)&&welcome.world.daySeconds>0)daySeconds=welcome.world.daySeconds;}));}
  if (bus?.on) {
    offs.push(bus.on('render:lost', () => reflections?.reset()));
    offs.push(bus.on('render:restored', () => realmSky?.reset()));
  }
  const wind = {};
  let weatherClock=0,windClock=0,airDensity=1,airDensityGoal=1,airRegion='';const airTint=new THREE.Color(1,1,1),airGoal=new THREE.Color(1,1,1);
  let regionFloor=30;
  /** Height of a realm's low ground: where its air lies thickest. */
  const lowGround=(here)=>{const [x,z]=here.center;let low=1e9;for(let i=0;i<12;i++)low=Math.min(low,heightAt(x+Math.sin(i*2.1)*(60+i*26),z+Math.cos(i*2.1)*(60+i*26)));return Math.max(0,low);};
  const motes=createAirMotes(ctx),petals=createAirPetals(ctx),cloudSea=createCloudSea(ctx),giants=createGiants(ctx);
  function update(dt){if(disposed)return;const elapsed=clamp(dt||0,0,.25);time+=elapsed;hour=wrapHour(hour+elapsed*24/daySeconds*scale);
    // Each realm breathes the air of its Biome Triad world and wears its own mood; crossing a border eases from one to the next.
    const ease=1-Math.exp(-elapsed/2.5);airTint.lerp(airGoal,ease);airDensity+=(airDensityGoal-airDensity)*ease;
    for(const k of moodKey)moodNow[k]+=(moodGoal[k]-moodNow[k])*ease;for(const k in moodCol)moodCol[k][0].lerp(moodCol[k][1],ease);
    for(const k in nightCol)nightCol[k][0].lerp(nightCol[k][1],ease);for(const k in nightNow)nightNow[k]+=(nightGoal[k]-nightNow[k])*ease;pole[0].lerp(pole[1],ease);
    for(const k in gradeCol)for(let i=0;i<3;i++)gradeCol[k][0][i]+=(gradeCol[k][1][i]-gradeCol[k][0][i])*ease;
    solarDirection(hour,moodNow.az,moodNow.alt,direction);domeSun(direction,u.sunPosition.value);
    const {daylight,dark:night,ember}=twilightOf(direction.y,dusk),twilight=1-Math.min(1,Math.abs(direction.y)*3.2);
    updateCelestialKey(sun, sunOffset, direction, intensity);
    if(direction.y>0)sun.color.multiply(tmp.copy(moodCol.sun[0]).lerp(warm.set(1,1,1),.25));
    // Open shade sits about two and a half stops under the sun, as it does outdoors: form without black holes.
    scene.environmentIntensity=(2.1-daylight*(1.45-.07*moodNow.fill))*(1-intensity*.2);
    hemi.color.copy(moodCol.sky[0]).lerp(tmp.set('#304c8a'),night*.88);hemi.groundColor.copy(moodCol.ground[0]).multiplyScalar(.5+daylight*.5);
    hemi.intensity=(.95+daylight*.78*moodNow.fill)*(1-intensity*.12);
    if(ctx.renderer)ctx.renderer.toneMappingExposure=baseExposure*moodNow.exposure*(1+night*.3)*(1+intensity*.08);
    if(scene.fog){
      // The skyline the fog ends in: the realm's horizon by day, its warm sunset band at twilight. What lies nearer is
      // cooler and deeper, and the side toward the sun is warm: aerial.js, per pixel, for everything fogged.
      scene.fog.color.copy(nightCol.horizon[0]).lerp(tmp.copy(moodCol.horizon[0]).multiply(airTint).lerp(sunsetFog,ember*.5).multiplyScalar(.42+.58*daylight),1-night);haze.copy(scene.fog.color);
      tmp.setRGB(.62,.64,.66);scene.fog.color.lerp(tmp.multiplyScalar(.4+daylight*.6),intensity*.55);
      scene.fog.density=(.0019+intensity*(kind==='fog'||kind==='mist'?.005:.0014))*airDensity*moodNow.fog;
      u.uHorizon.value.copy(scene.fog.color);
      const lit=.42+.58*daylight;
      setAir({direction,horizon:scene.fog.color,haze:tmp.copy(moodCol.haze[0]).multiplyScalar(lit),glow:warm.copy(moodCol.glow[0]).multiplyScalar(lit*1.04),daylight:1-night,golden:goldenOf(direction.y),clear:1-intensity*.8,floor:regionFloor});
    }
    ctx.render.dark=night;u.uNight.value=night*night*(1-intensity*.4);u.uFlow.value=nightNow.flow;u.uNightHigh.value.copy(nightCol.zenith[0]);u.uNightLow.value.copy(nightCol.horizon[0]);u.uRiver.value.copy(nightCol.river[0]);
    realmSky?.night?.(nightNow.stars,nightCol.moon[0]);
    u.uSkyTint.value.copy(moodCol.zenith[0]).lerp(warm.set(1-night*.55,1-night*.32,1+night*.2),Math.min(1,night*.95+intensity*.6));
    u.uGlow.value.copy(moodCol.glow[0]).multiplyScalar(Math.max(daylight,ember*.6)*(1-night)*(1-intensity*.8)*(.55+twilight*.6));
    if(grade){grade.saturation.value=moodNow.sat*(1-Math.max(night*.52,(1-daylight)*.3))*(1-intensity*.12);grade.contrast.value=moodNow.contrast*.62;grade.vignette.value=moodNow.vignette+night*.08;
      grade.shadowTint.value=night>.5?[.1,.14,.26]:gradeCol.shadow[0];grade.lightTint.value=gradeCol.light[0];grade.split.value=.55+twilight*.2;}
    if(!realmSky){u.turbidity.value=3.8+intensity*6;u.mieCoefficient.value=.006+intensity*.008;}
    const p=ctx.actors?.player?.root?.position||ctx.camera?.position;
    if (!p) return;
    points.position.copy(p); sky.position.copy(ctx.camera?.position ?? p);
    const here = regionAt(p.x, p.z);
    if (here.id !== airRegion) {
      const first = !airRegion; airRegion = here.id; setMood(here.biome, first);
      const air = realmAir(here.biome);
      airGoal.setRGB(...air.tint); airDensityGoal = air.density; regionFloor = lowGround(here);
      if (first) { airTint.copy(airGoal); airDensity = airDensityGoal; }
    }
    weatherClock += elapsed;
    if (!manualWeather && (weatherClock > .8 || here.id !== lastRegion)) {
      weatherClock = 0; lastRegion = here.id;
      // Joined to a world, the sky is the one the simulation has; before that, the plain one for the hour.
      const seed = ctx.net?.welcome?.world?.seed, [next, amount] = seed == null || !ctx.net.serverTime ? realmWeather(here.biome, hour) : weatherAt(seed, here.id, ctx.net.serverTime());
      if (next !== kind || Math.abs(amount - intensity) > .012) applyWeather(next, amount);
    }
    windAt(p.x, p.z, ctx.clock?.time ?? time, wind);
    const speed = Math.hypot(wind.x, wind.z), gust = clamp((speed - 3.1) / 3, -1, 1);
    if (realmSky) {
      points.visible = false;
      realmSky.update(elapsed, direction, { kind, intensity }, here.biome, wind);
    }
    const mist = kind === 'fog' || kind === 'mist' ? intensity : 0, wet = kind === 'rain' || kind === 'storm' || kind === 'snow' ? intensity : mist;
    motes?.update(elapsed, { biome: here.biome, daylight, wet, wind, direction });
    petals.update(elapsed, { biome: here.biome, daylight, wet, wind });
    cloudSea.update(elapsed, { direction, high: direction.y / Math.sin(moodNow.alt), golden: goldenOf(direction.y), night, wet, wind });
    giants.update(elapsed, { night, mist, light: sunOffset, biome: here.biome });
    reflections?.update(elapsed, { direction, hemi, key: sun, fog: haze, cloudTexture: realmSky?.cloudTexture });
    precipitation.uniforms.time.value = time; precipitation.uniforms.gust.value = gust;
    if (ctx.world?.wind) Object.assign(ctx.world.wind, { gust, ...wind });
    windClock += elapsed;
    if (windClock >= 1) {
      windClock = 0;
      bus?.emit('world:wind', { gust, speed, direction: { x: wind.x / speed, z: wind.z / speed } });
    }
  }
  const stop=ctx.addUpdate?.(update,45);update(0);
  const wx=ctx.params?.get?.('weather');if(wx){const[k,a]=wx.split(',');setWeather(k,a==null?1:Number(a));}
  const air={motes,petals,cloudSea,giants};if(ctx.render)ctx.render.air=air;
  return {sky,realmSky,sunOffset,air,get timeOfDay(){return hour;},get timeScale(){return scale;},get weather(){return{kind,intensity};},setTimeOfDay,setTimeScale,setWeather,update,dispose(){disposed=true;stop?.();reflections?.dispose();offs.forEach(off=>off?.());realmSky?.dispose();motes?.dispose();petals.dispose();cloudSea.dispose();giants.dispose();scene.remove(sky,points);sky.geometry.dispose();sky.material.dispose();geo.dispose();precipitation.dispose();}};
}
