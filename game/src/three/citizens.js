import { wards } from '../../../shared/ward-plan.js';
// Local, cosmetic residents. Nothing here enters the network, targeting lists,
// navmesh or collision registry. Quest actors retain their own roles and prompts.
import { OATH_BY_ID, ROUTES, SANCTUARY } from '../../../shared/oaths.js';
import { DISTRICTS } from '../../../shared/districts.js';
import { roadYaw } from '../../../shared/road-approaches.js';
import { makeCrowd } from './citizensRig.js';

const skins = [0x884b36, 0xb66c49, 0xd49168, 0xeeb382, 0x6a4035, 0xc5895b];
const hair = [0x3c2824, 0x211c22, 0xc48c53, 0xa54b28, 0xbcaca4];
const dye = [0x943c3c, 0x32695e, 0x3e6385, 0xab632f, 0x674a78, 0x657143];
const trades = ['porter', 'minstrel', 'scribe', 'baker', 'pilgrim', 'courier'];
const travelers = ['pilgrim', 'porter', 'courier'];
const budgets = {low: 10, medium: 18, high: 26, ultra: 32};
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const routes = ROUTES.map(([a,b],index) => {
  const [x,z] = OATH_BY_ID[a].center, [bx,bz] = OATH_BY_ID[b].center;
  const length = Math.hypot(bx-x,bz-z);
  return {x,z,a,b,index,length,ux:(bx-x)/length,uz:(bz-z)/length};
});

// Positions are relative to the spawn-to-shrine approach. Keep the central
// lane open. Pairs face each other, with solo walkers on the outside.
const square = [
  [-3.1, 6.2, -.86, 'minstrel'], [-4.5, 7.1, 2.18, 'baker'],
  [3.7, 4.6, Math.PI, 'courier', 5], [-7, 12, 0, 'porter', 6],
  [-5.5, 16, 2.63, 'scribe'], [8, 16, -.95, 'pilgrim'],
  [-10, 2, 1.8, 'baker'], [-8.4, 1.6, -1.35, 'pilgrim'],
  [9, -3, 0, 'porter', 7], [-3.5, -6, 0, 'pilgrim', 4],
  [-12, 23, 1.6, 'courier', 7], [4.8, 22, 0, 'baker', 6],
  [11, 23, 1.5, 'minstrel'], [12.5, 23, -1.6, 'scribe'],
  [-4, 32, 0, 'pilgrim', 6], [-15, 28, 2.96, 'scribe'],
];

function resident(seed, oathId, job, x, z, yaw, range, city) {
  // Mix adjacent plot numbers before choosing complexion and clothes.
  let n = Math.imul(seed ^ (seed >>> 8), 0x9e3779b1);
  const random = () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0) / 4294967296);
  const select = list => list[Math.floor(random()*list.length)];
  const palette = OATH_BY_ID[oathId].palette;
  return {
    seed, oathId, job, city, x, z, yaw, heading:yaw, range, originX:x, originZ:z,
    skin:select(skins), hair:select(hair), beard:random()<.38,
    coat:random()<.5 ? select(dye) : palette.secondary,
    trim:palette.accent, lining:random()<.5 ? palette.trim : palette.primary,
    width:.89 + random()*.26, scale:.91 + random()*.139, phase:random()*23,
    speed:(job === 'courier' ? 1.49 : .89) + random()*.36,
    steps:0, stride:0, look:0, greeting:0, fear:0, alert:0, pause:0, cooldown:0,
  };
}

function visitCity(city, emit) {
  const {spawn, oathId} = city;
  const base = OATH_BY_ID[oathId].index*1000;
  const c = Math.cos(spawn.ry), s = Math.sin(spawn.ry);
  function plot(i, x,z,yaw,job,range=0) {
    emit(base+i, oathId, job, spawn.x+c*x+s*z, spawn.z+c*z-s*x, spawn.ry+yaw, range, city);
  }
  square.forEach((row,i)=>plot(i,...row));
  // Residents outside the plaza, from market stalls to the city wall.
  for (let ring=0;ring<4;ring++) {
    const r = 36 + ring*28;
    const count = 12 + ring*6;
    for (let i=0;i<count;i++) {
      const a = (i+.35*ring)*Math.PI*2/count;
      plot(100+ring*100+i, Math.sin(a)*r, 12+Math.cos(a)*r,
        a + (i%2 ? Math.PI : Math.PI/2), trades[(i+ring)%trades.length], i%2 ? 0 : 10);
    }
  }
}

function visitRoads(player,radius,emit) {
  for (const {x,z,a,b,index,length,ux,uz} of routes) {
    const dx = player.x-x, dz = player.z-z;
    if (Math.abs(dx*uz-dz*ux) > radius+3) continue;
    const along = dx*ux+dz*uz;
    // The same line segments the shared heightfield uses to cut roads.
    const start = 77 + index%4*7;
    const first = Math.max(0,Math.ceil((along-radius-start)/39));
    const end = Math.min(along+radius,length-70);
    for (let i=first;start+i*39<=end;i++) {
      const at = start+i*39, side = i%2 ? -1 : 1;
      emit(100000+index*1000+i, at<length/2 ? a:b, travelers[(i+index)%3],
        x+ux*at+uz*side*2.3, z+uz*at-ux*side*2.3,
        Math.atan2(ux*side,uz*side), 24, null);
    }
  }
}

export function initCitizens(ctx) {
  const capacity = budgets[ctx.quality?.name] ?? budgets.medium;
  const radius = 31 + capacity*1.4;
  const crowd = makeCrowd(ctx.scene,capacity);
  let cities = [], sites = [], active = [];
  let time = 0, refresh = 0, elapsed = 0, lastX = 0, lastZ = 0, disposed = false;
  const probe = {x:0,y:0,z:0};
  function ground(person,x,z) {
    const city = person.city ?? cities.find(c => Math.hypot(x-c.center[0],z-c.center[1])<SANCTUARY.cityRadius);
    if (city) {
      if (Math.hypot(x-city.shrine.x,z-city.shrine.z)<5) return null;
      for (const npc of city.npcs) {
        if (Math.hypot(x-npc.x,z-npc.z)<(npc.role==='chronicler' ? 5.1 : 2.6)) return null;
      }
    }
    for (const site of sites) if (Math.hypot(site.x-x,site.z-z)<9) return null;
    const h = person.y ?? ctx.world.heightAt(x,z);
    const y = ctx.collision?.groundAt(x,z,h,.52) ?? ctx.world.heightAt(x,z);
    if (!Number.isFinite(y) || y <= ctx.world.waterLevelAt(x,z)+.12 || ctx.world.lavaAt(x,z)>.06) return null;
    if (person.y != null && Math.abs(y-person.y)>.3) return null;
    probe.x=x; probe.z=z; probe.y=y;
    if (ctx.world.resolveTrunks?.(probe,.43)) return null;
    ctx.collision?.resolve(probe,.43,2,.33);
    return probe.x === x && probe.z === z ? y : null;
  }

  function stream(player) {
    const candidates = [];
    const previous = new Map(active.map(p => [p.seed,p]));
    function emit(seed,oathId,job,x,z,yaw,range,city) {
      const existing = previous.get(seed);
      const d = Math.hypot(player.x-(existing?.x ?? x),player.z-(existing?.z ?? z));
      if (d > radius) return;
      const person = existing ?? resident(seed,oathId,job,x,z,yaw,range,city);
      // Keep the cast stable around the edge of a crowded square.
      person.priority = d - (existing ? 7 : 0);
      candidates.push(person);
    }
    for (const city of cities) {
      if (Math.hypot(player.x-city.center[0],player.z-city.center[1]) < SANCTUARY.cityRadius+radius)
        visitCity(city,emit);
    }
    visitRoads(player,radius+24,emit);
    // Hosts stay beside the aisle. A decision draws a worker, and on the
    // return visit a travelling company joins the existing crowd budget.
    for (const site of DISTRICTS) {
      if (distance(player,site) > radius+68) continue;
      const visit = ctx.net?.you?.districts?.visits?.[site.n];
      const yaw = roadYaw(site), c = Math.cos(yaw), s = Math.sin(yaw);
      const ward=wards[site.n-1];
      for(const {i} of ward.rooms){
        const dir=i%2?1:-1;
        const [u,d]=ward.halls[i];
        const {x,z}=ward.world(u+dir*2.54,d);
        const realm=site.ids[i%site.ids.length];
        emit(340000+site.n*10+i,'oath-'+String(realm).padStart(2,'0'),
          ['scribe','porter','baker','pilgrim'][(site.n+i-1)%4],x,z,ward.yaw-dir*Math.PI/2,0,null);
        const visitor=ward.world(dir*2.33,d);
        emit(350000+site.n*10+i,'oath-'+String(realm).padStart(2,'0'),
          trades[(site.n+i)%trades.length],visitor.x,visitor.z,ward.yaw,3.8,null);
      }
      const roles = [trades[site.n % trades.length]];
      if (visit?.choice) roles.push(visit.choice === 'share' ? 'courier' : 'baker');
      if (visit?.returned) roles.push('minstrel', 'pilgrim');
      roles.forEach((role,i) => {
        const side = i%2 ? -1 : 1, forward = i<2 ? 2.5 : 7;
        const oath = site.ids[i%site.ids.length];
        emit(300000+site.n*10+i, 'oath-'+String(oath).padStart(2,'0'),role,
          site.x+c*side+s*forward,site.z-s*side+c*forward,
          yaw-side*1.12,0,null);
      });
    }
    candidates.sort((a,b)=>a.priority-b.priority);
    active = [];
    for (const person of candidates) {
      if (active.some(other => distance(person,other)<.85)) continue;
      if (person.y == null) {
        person.y = ground(person,person.x,person.z);
        if (person.y == null) continue;
      }
      active.push(person);
      if (active.length >= capacity) break;
    }
    lastX=player.x; lastZ=player.z; refresh=1.6;
  }

  function obscuresView(person,player) {
    const camera = ctx.camera?.position;
    if (!camera) return false;
    // A hat brushing the lens is as bad as a body in the way.
    if (Math.hypot(person.x-camera.x,person.z-camera.z)<2.1 && camera.y>person.y-.1 && camera.y<person.y+4.2) return true;
    const dx = camera.x-player.x, dz = camera.z-player.z;
    const t = clamp(((person.x-player.x)*dx+(person.z-player.z)*dz)/(dx*dx+dz*dz || 1),0,1);
    const h = (1-t)*(player.y+1.2)+t*camera.y;
    return h>person.y-.1 && h<person.y+2.1 &&
      Math.hypot(person.x-player.x-dx*t,person.z-player.z-dz*t)<.41+t*.37;
  }

  function animate(person,player,dt,reduced) {
    const d = person.distance = distance(person,player);
    const angle = Math.atan2(player.x-person.x,player.z-person.z)-person.yaw;
    const gaze = Math.atan2(Math.sin(angle),Math.cos(angle));
    const glance = !reduced && d<5 && Math.abs(gaze)<1.65 ? clamp(gaze,-.79,.79) : 0;
    person.look += (glance-person.look)*Math.min(1,dt*6);
    person.pause -= dt;
    person.alert -= dt;
    person.cooldown -= dt;
    person.fear += ((person.alert>0 ? 1:0)-person.fear)*Math.min(1,dt*8);
    person.greeting = Math.max(0,person.greeting-dt);
    if (!reduced && d<3.35 && Math.abs(gaze)<1.4 && person.cooldown<=0 && person.alert<=0) {
      person.greeting = 2;
      person.cooldown = 10 + person.phase;
      person.pause = 2;
    }
    const turn = person.heading-person.yaw;
    const delta = Math.atan2(Math.sin(turn),Math.cos(turn));
    person.yaw += clamp(delta,-dt*4,dt*4);
    let moving = false;
    if (!reduced && person.range && person.alert<=0 && person.pause<=0 && Math.abs(delta)<.15) {
      const step = person.speed*dt;
      const x = person.x+Math.sin(person.heading)*step;
      const z = person.z+Math.cos(person.heading)*step;
      const clear = Math.hypot(x-person.originX,z-person.originZ)<=person.range
        && Math.hypot(player.x-x,player.z-z)>.95
        && !active.some(other=>other!==person && Math.hypot(x-other.x,z-other.z)<.85);
      const y = clear ? ground(person,x,z) : null;
      if (y == null) {
        person.heading += Math.PI;
        person.pause = .82;
      } else {
        person.x=x; person.z=z; person.y=y;
        person.steps += step*4.78;
        moving = true;
      }
    }
    person.stride += ((moving ? 1:0)-person.stride)*Math.min(1,dt*11);
    // Never place a foreground body on top of the player or the camera.
    if (d>.72 && !obscuresView(person,player)) crowd.draw(person,time,reduced);
  }
  const offWelcome = ctx.bus.on('net:welcome',({world})=>{
    crowd.begin(); crowd.end();
    cities = world?.sanctuaries ?? [];
    sites = world?.storySites ?? [];
    active = [];
    refresh = 0;
  });
  const offCombat = ctx.bus.on('net:ev',ev=>{
    const e = ev?.e ?? ev;
    if (e?.type!=='hit' && e?.type!=='cast') return;
    const target = e.aim ?? ctx.actors.get?.(e.dst ?? e.src)?.position;
    if (!target) return;
    for (const person of active) if (distance(person,target)<8) {
      person.alert = 1.15 + person.phase*.034;
      person.greeting = 0;
    }
  });
  const offUpdate = ctx.addUpdate(dt=>{
    const player = ctx.actors.player?.position;
    if (!player || !cities.length) return;
    elapsed += dt;
    const changed = Math.hypot(player.x-lastX,player.z-lastZ)>4;
    const tick = capacity <= 10 ? 1/24 : 1/40;
    if (!changed && refresh>0 && elapsed<tick) return;
    const step = Math.min(elapsed,.1);
    elapsed = 0;
    time += step;
    refresh -= step;
    if (changed || refresh<=0) stream(player);
    crowd.begin();
    for (const person of active) animate(person,player,step,!!ctx.actors.orbit?.reducedMotion);
    crowd.end();
  },45);
  return {
    stats: () => ({
      capacity, active:active.length,
      residents:active.map(({seed,job,oathId,x,y,z,city,alert})=>
        ({seed,job,oathId,x,y,z,onRoad:!city,alarmed:alert>0})),
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      offWelcome(); offCombat(); offUpdate();
      crowd.dispose();
      active = []; cities = []; sites = [];
    },
  };
}
