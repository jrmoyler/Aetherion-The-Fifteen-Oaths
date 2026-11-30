import * as THREE from 'three';
// Official Three.js MIT-licensed Preetham daylight implementation, kept as a package import.
// Upstream: mrdoob/three.js examples/jsm/objects/Sky.js (see dependency LICENSE).
import { Sky } from 'three/addons/objects/Sky.js';
import { regionAt, OATH_BY_ID } from '@shared/oaths.js';
import { realmAir } from './realmAir.js';
import { updateCelestialKey, solarDirection } from './celestial-light.js';
import { realmMood, hexRGB } from './cinematic-profile.js';
import { initRealmSky } from './realmSky.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrapHour=h=>((h%24)+24)%24;
export function initAtmosphere(ctx){
  const {scene,bus}=ctx, sun=ctx.render.sun, hemi=ctx.render.hemi;
  const sky=new Sky();sky.name='Preetham atmospheric scattering';sky.scale.setScalar((ctx.camera?.far ?? 1500)*.85);sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
  // Preetham radiance is calibrated for ~0.5 exposure; at the game's exposure the whole dome
  // sat above the bloom threshold and bloomed into a full-frame haze. Scale the dome and keep
  // it under the threshold; only the sun disk stays hot enough to bloom.
  // Each realm then grades the dome: a zenith hue, a horizon band that is exactly the fog colour (so distant
  // terrain melts into the sky instead of meeting it at a grey seam) and a warm halo around the sun.
  Object.assign(sky.material.uniforms,{skyGain:{value:.5},uSkyTint:{value:new THREE.Color(1,1,1)},uHorizon:{value:new THREE.Color('#b5c7c4')},uGlow:{value:new THREE.Color(0,0,0)},uHaze:{value:.6}});
  sky.material.fragmentShader=sky.material.fragmentShader.replace('uniform vec3 up;','uniform vec3 up;\nuniform float skyGain, uHaze;\nuniform vec3 uSkyTint, uHorizon, uGlow;')
    .replace('gl_FragColor = vec4( retColor, 1.0 );',`vec3 skyC = retColor * skyGain * uSkyTint;
			float sunward = max( cosTheta, 0.0 );
			float band = 1.0 - smoothstep( -0.03, 0.26, direction.y );
			vec3 horizonC = uHorizon * ( 1.0 + uHaze * pow( sunward, 5.0 ) );
			skyC = mix( skyC, horizonC, band * band * ( 3.0 - 2.0 * band ) );
			skyC += uGlow * ( pow( sunward, 60.0 ) * 1.4 + pow( sunward, 8.0 ) * 0.22 ) * ( 1.0 - sundisk );
			skyC = mix( min( skyC, vec3( .97 ) ), skyC, sundisk );
			gl_FragColor = vec4( skyC, 1.0 );`);
  const u=sky.material.uniforms;u.rayleigh.value=2.1;u.turbidity.value=3.8;u.mieCoefficient.value=.006;u.mieDirectionalG.value=.82;
  // Biome Triad's volumetric clouds, stars, aurora and precipitation; it also drives the dome's Preetham parameters per realm.
  const realmSky=initRealmSky(ctx,sky);ctx.render.realmSky=realmSky;
  let hour=16.0,scale=1,daySeconds=2400,time=0,manualWeather=false,lastRegion='',kind='clear',intensity=0,disposed=false;
  const initialHour=Number(ctx.params?.get?.('time')),initialScale=Number(ctx.params?.get?.('timescale'));
  if(ctx.params?.has?.('time')&&Number.isFinite(initialHour))hour=wrapHour(initialHour);
  if(ctx.params?.has?.('timescale')&&Number.isFinite(initialScale))scale=clamp(initialScale,0,500);
  const sunOffset=new THREE.Vector3(),direction=new THREE.Vector3(),dayFog=new THREE.Color('#b5c7c4'),nightFog=new THREE.Color('#141f30'),sunsetFog=new THREE.Color('#c98a62');
  // The realm mood eases across borders like the air does: every number below is lerped toward the realm's own.
  const moodKey=['az','alt','fog','sat','contrast','vignette','exposure'],moodNow={},moodGoal={};
  const moodCol={horizon:[new THREE.Color(),new THREE.Color()],glow:[new THREE.Color(),new THREE.Color()],sun:[new THREE.Color(),new THREE.Color()],sky:[new THREE.Color(),new THREE.Color()],ground:[new THREE.Color(),new THREE.Color()],zenith:[new THREE.Color(),new THREE.Color()]};
  const gradeCol={shadow:[[0,0,0],[0,0,0]],light:[[1,1,1],[1,1,1]]};
  function setMood(biome,snap){const m=realmMood(biome);for(const k of moodKey){moodGoal[k]=m[k];if(snap)moodNow[k]=m[k];}
    for(const k in moodCol){if(k==='zenith')moodCol[k][1].setRGB(...m.zenith);else moodCol[k][1].set(m[k]);if(snap)moodCol[k][0].copy(moodCol[k][1]);}
    for(const k in gradeCol){gradeCol[k][1]=hexRGB(m[k]);if(snap)gradeCol[k][0]=gradeCol[k][1].slice();}}
  setMood(OATH_BY_ID[ctx.params?.get?.('oath')]?.biome??'meadow',true);
  const baseExposure=ctx.renderer?.toneMappingExposure??.9,view=new THREE.Vector3(),warm=new THREE.Color(),tmp=new THREE.Color();
  const grade=ctx.postprocessing?.grade??null;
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
  let weatherClock=0,windClock=0,airDensity=1,airDensityGoal=1,airRegion='';const airTint=new THREE.Color(1,1,1),airGoal=new THREE.Color(1,1,1);
  function update(dt){if(disposed)return;const elapsed=clamp(dt||0,0,.25);time+=elapsed;hour=wrapHour(hour+elapsed*24/daySeconds*scale);
    // Each realm breathes the air of its Biome Triad world and wears its own mood; crossing a border eases from one to the next.
    const ease=1-Math.exp(-elapsed/2.5);airTint.lerp(airGoal,ease);airDensity+=(airDensityGoal-airDensity)*ease;
    for(const k of moodKey)moodNow[k]+=(moodGoal[k]-moodNow[k])*ease;for(const k in moodCol)moodCol[k][0].lerp(moodCol[k][1],ease);
    for(const k in gradeCol)for(let i=0;i<3;i++)gradeCol[k][0][i]+=(gradeCol[k][1][i]-gradeCol[k][0][i])*ease;
    solarDirection(hour,moodNow.az,moodNow.alt,direction);u.sunPosition.value.copy(direction);
    const daylight=THREE.MathUtils.smoothstep(direction.y,-.12,.22),twilight=1-Math.min(1,Math.abs(direction.y)*3.2),night=1-daylight;
    updateCelestialKey(sun, sunOffset, direction, intensity);
    if(direction.y>0)sun.color.multiply(tmp.copy(moodCol.sun[0]).lerp(warm.set(1,1,1),.25));
    // Ambient is held well under the key so sunlit and shaded faces separate: form and depth instead of grey wash.
    scene.environmentIntensity=(.06+daylight*.22)*(1-intensity*.25);
    hemi.color.copy(moodCol.sky[0]).lerp(tmp.set('#2a3a5c'),night*.85);hemi.groundColor.copy(moodCol.ground[0]).multiplyScalar(.5+daylight*.5);
    hemi.intensity=(.24+daylight*.54)*(1-intensity*.15);
    if(ctx.renderer)ctx.renderer.toneMappingExposure=baseExposure*moodNow.exposure*(1+night*.3)*(1+intensity*.08);
    if(scene.fog){
      // Aerial perspective: the realm's horizon by day, its warm sunset band at twilight, and in-scattered sunlight
      // when the camera looks toward the sun.
      scene.fog.color.copy(nightFog).lerp(moodCol.horizon[0],daylight).lerp(sunsetFog,twilight*daylight*.45);
      if(ctx.camera){ctx.camera.getWorldDirection(view);const toward=Math.max(0,view.dot(direction));scene.fog.color.lerp(tmp.copy(moodCol.glow[0]).multiplyScalar(1.05),Math.pow(toward,3)*.32*daylight*(1-intensity*.7));}
      tmp.setRGB(.62,.64,.66);scene.fog.color.lerp(tmp.multiplyScalar(.4+daylight*.6),intensity*.55);
      scene.fog.density=(.0019+intensity*(kind==='fog'||kind==='mist'?.005:.0014))*airDensity*moodNow.fog;
      u.uHorizon.value.copy(scene.fog.color);
    }
    u.uSkyTint.value.copy(moodCol.zenith[0]).lerp(warm.set(1,1,1),night*.7+intensity*.6);
    u.uGlow.value.copy(moodCol.glow[0]).multiplyScalar(daylight*(1-intensity*.8)*(.55+twilight*.6));
    if(grade){grade.saturation.value=moodNow.sat*(1-night*.22)*(1-intensity*.12);grade.contrast.value=Math.min(.6,moodNow.contrast+.06);grade.vignette.value=moodNow.vignette+night*.08;
      grade.shadowTint.value=night>.5?[.1,.14,.26]:gradeCol.shadow[0];grade.lightTint.value=gradeCol.light[0];grade.split.value=.55+twilight*.2;}
    if(!realmSky){u.turbidity.value=3.8+intensity*6;u.mieCoefficient.value=.006+intensity*.008;}
    const p=ctx.actors?.player?.root?.position||ctx.camera?.position;
    if(p){points.position.copy(p);sky.position.copy(ctx.camera?.position ?? p);{const here=regionAt(p.x,p.z);if(here.id!==airRegion){const first=!airRegion;airRegion=here.id;setMood(here.biome,first);const air=realmAir(here.biome);airGoal.setRGB(air.tint[0],air.tint[1],air.tint[2]);airDensityGoal=air.density;if(first){airTint.copy(airGoal);airDensity=airDensityGoal;}}}weatherClock+=elapsed;if(!manualWeather&&weatherClock>.8){weatherClock=0;const region=regionAt(p.x,p.z);if(region.id!==lastRegion){lastRegion=region.id;const weather={glacial:['snow',.65],marsh:['mist',.4],volcanic:['ash',.35],alpine:['snow',.2]}[region.biome]||['clear',0];applyWeather(...weather);}}
      if(realmSky){points.visible=false;realmSky.update(elapsed,direction,{kind,intensity},regionAt(p.x,p.z).biome);}}
    const gust=Math.sin(time*.27)*.5+Math.sin(time*.79)*.2;precipitation.uniforms.time.value=time;precipitation.uniforms.gust.value=gust;
    if(ctx.world?.wind)ctx.world.wind.gust=gust;windClock+=elapsed;if(windClock>=1){windClock=0;bus?.emit('world:wind',{gust,speed:2.5+gust+intensity*3,direction:{x:.8,z:.6}});}
  }
  const stop=ctx.addUpdate?.(update,45);update(0);
  const wx=ctx.params?.get?.('weather');if(wx){const[k,a]=wx.split(',');setWeather(k,a==null?1:Number(a));}
  return {sky,realmSky,sunOffset,get timeOfDay(){return hour;},get timeScale(){return scale;},get weather(){return{kind,intensity};},setTimeOfDay,setTimeScale,setWeather,update,dispose(){disposed=true;stop?.();offs.forEach(off=>off?.());realmSky?.dispose();scene.remove(sky,points);sky.geometry.dispose();sky.material.dispose();geo.dispose();precipitation.dispose();}};
}
