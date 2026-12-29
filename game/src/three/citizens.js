// Local, cosmetic residents: where people stand and walk, whom they greet, when they run and when they cheer. Their bodies
// are townsfolk/people.js. Nothing here enters the network, targeting lists, navmesh or collision registry.
import { OATH_BY_ID, ROUTES, SANCTUARY } from '../../../shared/oaths.js';
import { makePeople } from './townsfolk/people.js';
import { makeSpeech } from './townsfolk/speech.js';
import { makeHosts } from './townsfolk/hosts.js';
import { lineFor } from './townsfolk/cast.js';

const trades = ['porter', 'minstrel', 'scribe', 'baker', 'pilgrim', 'courier', 'guard', 'sweeper'];
const travelers = ['pilgrim', 'porter', 'courier'];
const budgets = {low: 10, medium: 18, high: 26, ultra: 32};
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
// The same pool and budget covers gates, streets and sanctuary residents.
import { visitWards } from './wardResidents.js';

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
  [-6.4, 9.6, 1.2, 'guard'], [6.3, 9.4, -1.3, 'sweeper', 3], [9, -3, 0, 'porter', 7], [-3.5, -6, 0, 'pilgrim', 4],
  [-12, 23, 1.6, 'courier', 7], [4.8, 22, 0, 'baker', 6],
  [11, 23, 1.5, 'minstrel'], [12.5, 23, -1.6, 'scribe'],
  [-4, 32, 0, 'pilgrim', 6], [-15, 28, 2.96, 'scribe'],
];

function resident(seed, oathId, job, x, z, yaw, range, city) {
  // Mix adjacent plot numbers before choosing complexion and clothes.
  let n = Math.imul(seed ^ (seed >>> 8), 0x9e3779b1);
  const random = () => ((n = (Math.imul(n,1664525) + 1013904223) >>> 0) / 4294967296);
  return {
    seed, oathId, job, city, x, z, yaw, heading:yaw, restYaw:yaw, range, originX:x, originZ:z,
    scale:.95 + random()*.1, phase:random()*23,
    speed:(job === 'courier' ? 1.49 : .89) + random()*.36,
    pace:0, look:0, fear:0, alert:0, danger:null, pause:0, cooldown:0, hidden:false, cue:null, business:4 + random()*12,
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
  const people = ctx.townsfolk ?? makePeople(ctx,capacity), speech = makeSpeech(ctx), hosts = makeHosts(ctx);
  let cities = [], sites = [], active = [];
  let time = 0, refresh = 0, elapsed = 0, lastX = 0, lastZ = 0, disposed = false;
  const probe = {x:0,y:0,z:0};
  // Creatures are solid to a passer-by: nobody stands in a leg, walks into a fight or appears inside a boss.
  let beasts = [], fearAt = -9;
  function lookOut(player) {
    beasts = [];
    ctx.actors.forEach?.(a => {
      if (a.kind!=='mob' || a.alive===false || a.own!=null || !a.position || distance(a.position,player)>radius+14) return;
      const grown = a.root?.scale?.x ?? 1, great = a.role==='boss' || a.sc>1.2;
      beasts.push({x:a.position.x,z:a.position.z,r:Math.max(.5,(a.body?.radius ?? .6)*grown)+.55,great});
    });
  }
  const trodden = (x,z,room=0) => beasts.find(b=>Math.hypot(x-b.x,z-b.z)<b.r+room);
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
    visitWards(ctx,player,radius,emit,trades);
    candidates.sort((a,b)=>a.priority-b.priority);
    active = [];
    for (const person of candidates) {
      if (active.some(other => distance(person,other)<.85)) continue;
      if (!previous.has(person.seed) && trodden(person.x,person.z,1)) continue;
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

  function step(person,x,z,player) {
    const clear = Math.hypot(player.x-x,player.z-z)>.95
      && !active.some(other=>other!==person && Math.hypot(x-other.x,z-other.z)<.85 && Math.hypot(x-other.x,z-other.z)<distance(person,other));
    const under = clear && trodden(x,z);
    if (under && Math.hypot(x-under.x,z-under.z)<=distance(person,under)) return false;
    const y = clear ? ground(person,x,z) : null;
    if (y == null) return false;
    person.x=x; person.z=z; person.y=y;
    return true;
  }

  function animate(person,player,dt,reduced) {
    const d = person.distance = distance(person,player);
    const angle = Math.atan2(player.x-person.x,player.z-person.z)-person.yaw;
    const gaze = Math.atan2(Math.sin(angle),Math.cos(angle));
    const glance = !reduced && d<7 && Math.abs(gaze)<1.65 ? clamp(gaze,-.95,.95) : 0;
    person.look += (glance-person.look)*Math.min(1,dt*6);
    person.pause -= dt;
    person.alert -= dt;
    person.cooldown -= dt;
    person.business -= dt;
    // A giant coming close is reason enough to go, before it strikes anything.
    const near = beasts.find(b=>b.great && Math.hypot(person.x-b.x,person.z-b.z)<b.r+6.5);
    if (near) { person.alert = Math.max(person.alert,.9); person.danger = {x:near.x,z:near.z}; person.cue = null; }
    const afraid = person.alert>0;
    person.fear += ((afraid ? 1:0)-person.fear)*Math.min(1,dt*8);
    if (!reduced && !afraid) {
      if (d<3.6 && Math.abs(gaze)<1.4 && person.cooldown<=0) {
        // Greet whoever walks up: turn to them, bow, and mostly say something.
        person.cooldown = 16 + person.phase;
        person.pause = 2.6;
        person.heading = person.yaw+gaze;
        person.cue = 'emote_bow';
        if (person.phase%1<.7) speech.say(person,lineFor(person.job,'calm',person.phase*7+time/9,person.trade));
      } else if (person.business<=0 && !person.range && d<26) {
        person.business = 9 + person.phase;
        if (person.job!=='minstrel') person.cue = 'interact';
      }
    }
    if (afraid && !reduced && person.danger) {
      // Away from the fight, round whatever is in the way; cornered people cover their heads.
      const out = Math.atan2(person.x-person.danger.x,person.z-person.danger.z);
      person.heading = out + (person.detour ?? 0);
    }
    const turn = person.heading-person.yaw;
    const delta = Math.atan2(Math.sin(turn),Math.cos(turn));
    person.yaw += clamp(delta,-dt*(afraid ? 9:4),dt*(afraid ? 9:4));
    let pace = 0;
    if (!reduced && Math.abs(delta)<(afraid ? .9:.15)) {
      if (afraid && person.danger && distance(person,person.danger)<17) {
        pace = 3.6 + person.phase%.9;
        if (!step(person,person.x+Math.sin(person.yaw)*pace*dt,person.z+Math.cos(person.yaw)*pace*dt,player)) {
          // Blocked: take the first way round that is open now, instead of trying one a frame and standing there.
          pace = 0;
          const out = Math.atan2(person.x-person.danger.x,person.z-person.danger.z), first = person.seed%2 ? 1:-1;
          for (const turn of [.6,-.6,1.1,-1.1,1.6,-1.6,2.1,-2.1]) {
            const a = out+turn*first;
            if (trodden(person.x+Math.sin(a)*.7,person.z+Math.cos(a)*.7) || ground(person,person.x+Math.sin(a)*.5,person.z+Math.cos(a)*.5)==null) continue;
            person.detour = turn*first; break;
          }
        }
      } else if (!afraid && person.pause<=0 && (person.range || person.strayed)) {
        // Rain hurries people along.
        pace = person.speed * (1 + .4*(ctx.world.wetness?.value ?? 0));
        const x = person.x+Math.sin(person.heading)*pace*dt, z = person.z+Math.cos(person.heading)*pace*dt;
        const home = Math.hypot(person.x-person.originX,person.z-person.originZ), next = Math.hypot(x-person.originX,z-person.originZ);
        if ((next>Math.max(person.range,.4) && next>home) || !step(person,x,z,player)) {
          // Turn back toward home, a little off the line just walked.
          const back = Math.atan2(person.originX-person.x,person.originZ-person.z);
          person.heading = home>person.range*.6 || person.strayed ? back : person.heading+Math.PI;
          person.pause = .8 + person.phase%1.6; pace = 0;
        }
        if (person.strayed && home<.5 + person.range*.5) { person.strayed = false; if (!person.range) person.heading = person.restYaw; }
      }
    }
    if (afraid) { person.strayed = true; if (person.alert<dt*2) { person.detour = 0; person.heading = Math.atan2(person.originX-person.x,person.originZ-person.z); person.pause = .6; } }
    person.pace += (pace-person.pace)*Math.min(1,dt*9);
    // Never leave a foreground body on top of the player or the camera.
    // Once out of sight they stay so for a moment: a figure on the edge of the view must not blink.
    if (d<=.72 || obscuresView(person,player) || trodden(person.x,person.z,-.5)) person.unseen = .4; else person.unseen = (person.unseen ?? 0)-dt;
    person.hidden = person.unseen>0;
  }
  const offWelcome = ctx.bus.on('net:welcome',({world})=>{
    people.show([],1,time);
    cities = world?.sanctuaries ?? [];
    sites = world?.storySites ?? [];
    active = [];
    refresh = 0;
  });
  const offCombat = ctx.bus.on('net:ev',ev=>{
    const e = ev?.e ?? ev;
    if (e?.type==='boss' && e.op==='down') {
      for (const person of active) if (person.distance<45) { person.alert = 0; person.cue = 'victory'; person.pause = 3; }
      const near = active.find(p=>p.distance<13);
      if (near) speech.say(near,lineFor(near.job,'cheer',time));
      return;
    }
    if (e?.type!=='hit' && e?.type!=='cast') return;
    const target = e.aim ?? ctx.actors.get?.(e.dst ?? e.src)?.position;
    if (!target) return;
    for (const person of active) if (distance(person,target)<8) {
      // One cry for a street, and none from the same mouth twice in a fight.
      if (person.alert<=0 && person.distance<13 && time-fearAt>7 && time-(person.cried ?? -99)>25 && speech.say(person,lineFor(person.job,'fear',person.phase*3+time)) !== false) fearAt = person.cried = time;
      person.alert = 1.15 + person.phase*.034;
      person.danger = {x:target.x,z:target.z};
      person.cue = null;
    }
  });
  const offUpdate = ctx.addUpdate(dt=>{
    const player = ctx.actors.player?.position;
    if (!player || !cities.length) return;
    elapsed += dt;
    const changed = Math.hypot(player.x-lastX,player.z-lastZ)>4;
    const tick = capacity <= 10 ? 1/24 : 1/40;
    if (!changed && refresh>0 && elapsed<tick) return;
    const span = Math.min(elapsed,.1);
    elapsed = 0;
    time += span;
    refresh -= span;
    lookOut(player);
    if (changed || refresh<=0) stream(player);
    const reduced = !!ctx.actors.orbit?.reducedMotion;
    for (const person of active) animate(person,player,span,reduced);
    active.sort((a,b)=>a.distance-b.distance);
    people.show(active,span,reduced ? 0 : time);
    speech.update(span);
    hosts.update(span,player,reduced);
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
      people.dispose(); speech.dispose(); hosts.dispose();
      active = []; cities = []; sites = [];
    },
  };
}
