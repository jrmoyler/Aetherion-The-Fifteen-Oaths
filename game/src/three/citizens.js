// Local, cosmetic residents: where people stand and walk, whom they greet, when they run and when they cheer. Their bodies
// are townsfolk/people.js. Nothing here enters the network, targeting lists, navmesh or collision registry.
import { errand, visitYards } from './citizens-yards.js';
import { OATH_BY_ID, ROUTES, SANCTUARY } from '../../../shared/oaths.js';
import { makePeople } from './townsfolk/people.js';
import { makeSpeech } from './townsfolk/speech.js';
import { makeHosts } from './townsfolk/hosts.js';
import { lineFor, makeWords } from './townsfolk/cast.js';
import { makeDanger, wayOut } from './townsfolk/danger.js';
import { lull, temperOf, wary } from './townsfolk/temper.js';
import { look, newSearch } from './townsfolk/cover.js';
import { relation } from '../../../shared/covenant.js';
import { OATH_BY_ELEMENT } from '../../../shared/oaths.js';

const trades = ['porter', 'minstrel', 'scribe', 'baker', 'pilgrim', 'courier', 'guard', 'sweeper'];
const travelers = ['pilgrim', 'porter', 'courier'];
const budgets = {low: 10, medium: 18, high: 26, ultra: 32};
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const arc = a => Math.atan2(Math.sin(a),Math.cos(a));
const toward = (a,x,z) => Math.atan2(x-a.x,z-a.z);
const ELEMENTS = {storm:'lightning',earth:'stone',nature:'wild growth',cosmic:'star magic',blood:'blood magic',arcane:'illusion',time:'clock magic',tech:'machine craft'};
// Ways round something, nearest first. Robes slide between a brisk walk and a run, so nobody goes at 2.2 to 3.4 m/s.
const ROUND = [0,.5,-.5,.95,-.95,1.45,-1.45,1.95,-1.95,2.5,-2.5], BRISK = 1.95, REACH = 6.5;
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
    pace:0, look:0, fear:0, pause:0, cooldown:0, hidden:false, cue:null, business:4 + random()*12,
    // How they are taking it: calm, step (out of the way), gather, flee, hide, back. Every time below is on the system's clock.
    temper:temperOf(seed,job), stage:'calm', next:0, due:0, spin:0, duck:0, clutch:0, hush:false, vx:0, vz:0, run:false, retreat:0,
    gaze:0, gx:0, gz:0, faceAt:0, goal:{x:0,z:0}, spot:null, covered:false, trail:[], close:99, scare:null, steerAt:0, bend:0, stuck:0, said:-99, calmAt:0, reach:0,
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
  const beasts = Array.from({length:24},()=>({x:0,z:0,r:0,great:false})), danger = makeDanger(), words = makeWords();
  let herd = 0, around = null, you = ctx.net?.you ?? null, lastBack = -9, scans = 0, crowd = 0;
  const spoke = {}, regard = new Map(), away = new Map();
  function note(a) {
    if (herd>=beasts.length || a.kind!=='mob' || a.alive===false || a.own!=null || !a.position || distance(a.position,around)>radius+14) return;
    const b = beasts[herd++];
    b.x = a.position.x; b.z = a.position.z; b.great = a.role==='boss' || a.sc>1.2;
    b.r = Math.max(.5,(a.body?.radius ?? .6)*(a.root?.scale?.x ?? 1))+.55;
    if (b.great) danger.fight(time,b.x,b.z,b.r+9,1.5);
  }
  function lookOut(player) { herd = 0; around = player; ctx.actors.forEach?.(note); }
  function trodden(x,z,room=0) {
    for (let i=0;i<herd;i++) if (Math.hypot(x-beasts[i].x,z-beasts[i].z)<beasts[i].r+room) return beasts[i];
    return null;
  }
  function giant(x,z,room) {
    for (let i=0;i<herd;i++) if (beasts[i].great && Math.hypot(x-beasts[i].x,z-beasts[i].z)<beasts[i].r+room) return beasts[i];
    return null;
  }
  /** What this city thinks of the player: tone -1..1 and the name it uses, if it has one. */
  function regardOf(oath) {
    let r = regard.get(oath);
    if (!r) {
      const town = you?.renown?.towns?.[oath], c = you?.covenant, own = you?.oath===oath && c?.rank, standing = c?.standing?.[oath] ?? 0;
      r = town ? {tone:clamp(town.tone ?? 0,-1,1),n:town.name ?? null}
        : {tone:Math.abs(standing)<25 ? 0 : clamp(standing/110,-.8,.8),n:own && standing>=25 ? c.rank.name : null};
      regard.set(oath,r);
    }
    return r;
  }
  function ground(person,x,z,from=person.y) {
    const city = person.city ?? cities.find(c => Math.hypot(x-c.center[0],z-c.center[1])<SANCTUARY.cityRadius);
    if (city) {
      if (Math.hypot(x-city.shrine.x,z-city.shrine.z)<5) return null;
      for (const npc of city.npcs) {
        if (Math.hypot(x-npc.x,z-npc.z)<(npc.role==='chronicler' ? 5.1 : 2.6)) return null;
      }
    }
    for (const site of sites) if (Math.hypot(site.x-x,site.z-z)<9) return null;
    const h = from ?? ctx.world.heightAt(x,z);
    const y = ctx.collision?.groundAt(x,z,h,.52) ?? ctx.world.heightAt(x,z);
    if (!Number.isFinite(y) || y <= ctx.world.waterLevelAt(x,z)+.12 || ctx.world.lavaAt(x,z)>.06) return null;
    if (from != null && Math.abs(y-from)>.3) return null;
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
      if (d > radius) return null;
      const person = existing ?? resident(seed,oathId,job,x,z,yaw,range,city);
      // Keep the cast stable around the edge of a crowded square.
      person.priority = existing && person.stage!=='calm' ? Math.min(0,d-20) : d - (existing ? 7 : 0);
      candidates.push(person);
      return person;
    }
    for (const city of cities) {
      if (Math.hypot(player.x-city.center[0],player.z-city.center[1]) < SANCTUARY.cityRadius+radius)
        visitCity(city,emit);
    }
    visitRoads(player,radius+24,emit);
    visitWards(ctx,player,radius,emit,trades);
    visitYards(ctx,emit);
    candidates.sort((a,b)=>a.priority-b.priority);
    for (const p of active) if (p.stage!=='calm') away.set(p.seed,time+12);
    if (away.size>200) away.clear();
    active = [];
    for (const person of candidates) {
      if (active.some(other => distance(person,other)<.85)) continue;
      // Nobody appears in the middle of trouble, nor comes home to it early.
      if (!previous.has(person.seed) && (trodden(person.x,person.z,1) || danger.war(person.x,person.z,1.1) || danger.under(time,person.x,person.z,1) || away.get(person.seed)>time)) continue;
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
    if (Math.hypot(player.x-x,player.z-z)<=.95) return false;
    for (const other of active) if (other!==person) {
      const d = Math.hypot(x-other.x,z-other.z);
      if (d<.85 && d<distance(person,other)) return false;
    }
    const under = trodden(x,z);
    if (under && Math.hypot(x-under.x,z-under.z)<=distance(person,under)) return false;
    const y = ground(person,x,z);
    if (y == null) return false;
    person.x=x; person.z=z; person.y=y;
    return true;
  }

  // ------------------------------------------------------------------------------------------------ words
  const SAID = {notice:9,yield:7,feared:14,fight:8,boss:9,hide:9,after:6,cheer:4,broke:5,mend:4,shun:7,shunned:7,warm:7,hailed:7,gather:9};
  /** Whether the lens is turned that way: words behind the player's back are words wasted. */
  function seen(person) {
    const cam = ctx.camera, m = cam?.matrixWorld?.elements; if (!m) return true;
    const x = person.x-m[12], z = person.z-m[14];
    return -(x*m[8]+z*m[10]) > .74*Math.hypot(x,z)*Math.hypot(m[8],m[10]);
  }
  /** One line for a street, seldom, and none from the same mouth twice in a while. */
  function utter(person,mood,names) {
    const cry = mood==='boss' || mood==='fight'; // a shout carries, and does not wait its turn
    if (person.hidden || person.distance>(cry ? 22 : 16) || time-person.said<(cry ? 4 : 18) || time-(spoke[mood] ?? -99)<SAID[mood] || time-(spoke.any ?? -99)<(cry ? .5 : 1.6) || !seen(person)) return false;
    const line = words(mood,person.phase*7+time*3,names);
    if (!line || speech.say(person,line)===false) return false;
    person.said = spoke[mood] = spoke.any = time;
    return true;
  }

  // ------------------------------------------------------------------------------------------------ where to go
  const exit = {x:0,z:0,d:0}, eye = {x:0,z:0};
  let seeker = null, threat = null;
  const probes = {
    ground:(x,z,y)=>ground(seeker,x,z,y),
    // Wide enough to hide a body: a lamp post is not cover.
    hidden(from,x,z,y) {
      const d = Math.hypot(x-from.x,z-from.z) || 1, a = (z-from.z)/d*.34, b = (from.x-x)/d*.34, see = ctx.collision;
      return !!see?.blocked?.(from.x,from.z,x+a,z+b,y+.75) && see.blocked(from.x,from.z,x-a,z-b,y+.75);
    },
    free(x,z) {
      if (giant(x,z,REACH+1.5) || danger.under(time,x,z,1)) return false;
      for (const p of active) if (p!==seeker && (p.spot ? Math.hypot(p.spot.x-x,p.spot.z-z) : distance(p,{x,z}))<1.15) return false;
      return true;
    },
  };
  /** Would a pace this way do? Nobody walks into a leg, a wall, a neighbour, an open circle or a move about to land. */
  function open(person,yaw,far,player) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    let y = person.y;
    for (let d=.5;d<=far;d+=.6) if ((y = ground(person,person.x+s*d,person.z+c*d,y))==null) return false;
    const x = person.x+s*far, z = person.z+c*far;
    const beast = trodden(x,z,.4);
    if (beast && Math.hypot(x-beast.x,z-beast.z)<distance(person,beast)) return false;
    if (Math.hypot(x-player.x,z-player.z)<1.25 && Math.hypot(x-player.x,z-player.z)<distance(person,player)) return false;
    for (const other of active) if (other!==person && Math.hypot(x-other.x,z-other.z)<.9 && Math.hypot(x-other.x,z-other.z)<distance(person,other)) return false;
    if (threat) return Math.hypot(x-threat.x,z-threat.z)>Math.min(distance(person,threat)-.35,threat.r);
    const ring = danger.ring(x,z,1.12) ?? danger.war(x,z,wary(person.temper));
    if (ring && Math.hypot(x-ring.x,z-ring.z)<distance(person,ring)) return false;
    const mark = danger.under(time,x,z,.6);
    return !mark || mark===danger.under(time,person.x,person.z,.6);
  }
  /** Turn a wish to go somewhere into a way that is open, keeping to the side already taken. */
  function steer(person,yaw,player) {
    if (time<person.steerAt) return yaw+person.bend;
    person.steerAt = time+.1+person.temper.beat*.08;
    const side = Math.sign(person.bend) || person.temper.side;
    for (const turn of ROUND) if (open(person,yaw+turn*side,person.run ? 1.7 : 1.1,player)) { person.bend = turn*side; person.stuck = 0; return yaw+person.bend; }
    person.stuck += .2; person.bend = 0;
    return null;
  }
  function crumb(person) {
    const t = person.trail, n = t.length;
    if (!n || Math.hypot(t[n-2]-person.x,t[n-1]-person.z)>2.2) { if (n>=32) t.splice(2,2); t.push(person.x,person.z); }
  }
  function leave(person,stage) {
    if (person.stage==='calm') { person.trail.length = 0; if (!person.range) person.trail.push(person.originX,person.originZ); }
    person.stage = stage; person.spot = null; person.steerAt = 0; person.bend = 0; person.retreat = 0; person.stuck = 0;
  }
  function watch(person,x,z,secs,turnAfter=.3) {
    if (time>person.gaze) person.faceAt = time+turnAfter;
    person.gx = x; person.gz = z; person.gaze = Math.max(person.gaze,time+secs);
  }
  function takeCover(person,from) {
    leave(person,'flee'); person.run = true; person.scare = from; person.due = 0; person.calmAt = 0; person.gaze = 0;
    person.close = Math.min(person.close,distance(person,from)); person.reach = from.r;
    person.scan = newSearch(person.temper.way); person.fleeing = time;
  }

  // ------------------------------------------------------------------------------------------------ what to make of it
  /** A few times a second, each on their own beat. */
  function think(person,player) {
    const t = person.temper, {tone} = regardOf(person.oathId), gone = person.stage==='flee' || person.stage==='hide';
    person.next = time+.16+t.beat*.16;
    const war = danger.war(person.x,person.z,wary(t,tone));
    if (war && person.stage!=='flee') {
      person.scare = war; person.close = Math.min(person.close,distance(person,war));
      const d = distance(person,war), safe = d>5.5 && (person.covered ? probes.hidden(war,person.x,person.z,person.y) : d>war.r*.95);
      if (person.stage!=='hide') {
        // It sinks in at different speeds: quicker the nearer it is, and the timid first.
        if (!person.due) { person.due = time+t.quick*(d<war.r*.5 ? .3 : 1)+(d<war.r*.5 ? 0 : t.nerve*.9); watch(person,war.x,war.z,2,.1); }
        if (time>=person.due) { takeCover(person,war); person.tell = !utter(person,giant(war.x,war.z,6) ? 'boss':'fight'); }
        return;
      }
      if (!safe && time>person.settled+2.2) takeCover(person,war);
      return;
    }
    if (gone) return;
    person.due = 0;
    // A move about to land, or a circle somebody keeps clearing: out of it, sideways.
    const mark = danger.under(time,person.x,person.z,.55), wide = 1-Math.max(0,tone)*.25+Math.max(0,-tone)*.3, ring = mark ?? danger.ring(person.x,person.z,wide);
    if (ring) {
      if (person.stage!=='step' || person.arrived || time>person.replan) {
        const pad = mark ? .9+t.way*.8 : .3+t.way*1.1, side = t.side;
        wayOut(ring,person.x,person.z,pad+(mark ? 0 : ring.r*(wide-1)),side,exit);
        const yaw = Math.atan2(exit.x,exit.z), far = clamp(exit.d,.7,7);
        // Blocked that way: the other side of a line, or along whatever is in the way.
        const other = ring.shape==='circle' ? yaw+1.2*side : yaw+Math.PI, way = open(person,yaw,1.1,player) || !open(person,other,1.1,player) ? yaw : other;
        const long = way===yaw ? far : ring.shape==='circle' ? far+1 : 2*pad+(ring.w || 3)-far;
        if (person.stage!=='step') { leave(person,'step'); person.wait = time+t.quick*(mark?.loud>2 || mark?.foe ? .25 : .5); }
        person.goal.x = person.x+Math.sin(way)*long; person.goal.z = person.z+Math.cos(way)*long; person.steerAt = 0;
        person.arrived = false; person.replan = time+.9; person.run = !!mark && (mark.foe || mark.loud>2) && exit.d>1;
        person.facing = ring;
        if (time-(person.warned ?? -9)>4) { person.warned = time; if (t.way>.25) utter(person,'yield'); }
      }
      return;
    }
    if (person.stage==='step' && person.arrived && time>person.gaze) { person.stage = 'back'; person.calmAt = time; person.backAt = time+.6+t.way*2; return; }
    // From farther off they stop what they are doing and stare.
    if (person.stage==='calm') { const far = danger.war(person.x,person.z,2.3); if (far) watch(person,far.x,far.z,1.2,.4+t.way*.6); }
    // A name can clear a street: those who think badly of you keep their distance, and some turn their backs.
    if (tone<-.2 && person.distance<2.2-tone*2.6 && t.nerve<.85 && person.stage==='calm') {
      leave(person,'step'); person.wait = time+t.quick*.5; person.run = false; person.arrived = false; person.replan = time+3; person.facing = t.way<.55 ? null : player;
      const yaw = toward(player,person.x,person.z); person.goal.x = person.x+Math.sin(yaw)*(1.4-tone*1.6); person.goal.z = person.z+Math.cos(yaw)*(1.4-tone*1.6);
      person.shunning = true;
      return;
    }
    // Somebody they trust is putting on a show.
    if (person.stage==='calm' && tone>.3 && t.curious>.3 && person.distance<18 && crowd<5) for (const r of danger.rings) if (r.heat>1.6 && distance(person,r)<16) {
      const at = toward(r,person.x,person.z); leave(person,'gather'); person.run = false; person.arrived = false; crowd++;
      person.facing = r; person.goal.x = r.x+Math.sin(at)*(r.r*1.12+1.3+t.way*1.6); person.goal.z = r.z+Math.cos(at)*(r.r*1.12+1.3+t.way*1.6); person.wait = time+t.quick*2;
      break;
    }
  }
  /** Something was heard. Heads turn now, bodies after, and what follows depends on who it is. */
  function hear(person,noise) {
    const t = person.temper, d = distance(person,noise), {tone,n} = regardOf(person.oathId);
    if (d>noise.reach*(.75+t.curious*.4) || person.stage==='flee' || person.stage==='hide') return;
    const fresh = time>person.gaze, close = d<noise.reach*.5;
    person.startle = time+t.quick*.5; person.startleFor = 1.2+noise.loud*.5+t.curious*2;
    person.gx = noise.x; person.gz = noise.z;
    if (!fresh) return;
    if (noise.loud>1 && close && t.nerve<.35 && person.stage==='calm') person.shrink = true;
    const element = noise.element, feared = element && !noise.foe && relation(person.oathId,OATH_BY_ELEMENT[element]?.id)==='opposed';
    if (feared && t.way<.6 && noise.loud>1) utter(person,'feared',{el:ELEMENTS[element] ?? element});
    else if (tone>.3 && noise.loud>1 && person.stage==='gather') utter(person,'gather',{n});
    else if (t.way>.5) utter(person,'notice');
  }

  // ------------------------------------------------------------------------------------------------ a moment of a life
  /** Walk or run to a point. True once there, or once it is plain there is no way. */
  function travel(person,goal,near,pace,player,dt) {
    const d = distance(person,goal);
    if (d<near || person.stuck>1.4) { person.stuck = 0; return true; }
    const yaw = steer(person,toward(person,goal.x,goal.z),player);
    if (yaw==null) { go(person,person.yaw,0,player,dt); return false; }
    go(person,yaw,Math.min(pace,pace>3 ? pace : Math.max(.7,d*2.2)),player,dt);
    return false;
  }
  /** Turn, gather speed, and go the way the feet point: no sliding, no snapping round. */
  function go(person,yaw,want,player,dt) {
    const off = arc(yaw-person.yaw), top = person.run ? 8.5 : want>0 ? 4.2 : 2.7;
    const spin = clamp(off*7,-top,top);
    person.spin += (spin-person.spin)*Math.min(1,dt*(person.run ? 16:9));
    person.yaw += Math.abs(person.spin*dt)>Math.abs(off) && person.spin*off>0 ? off : person.spin*dt;
    const lined = Math.max(0,Math.cos(clamp(off*(want>3 ? 1 : 1.5),-1.57,1.57)));
    const speed = want*(lined>.25 ? lined : 0);
    person.pace += clamp(speed-person.pace,-dt*11,dt*(person.run ? 9:4.5));
    if (person.pace<.02) { person.pace = 0; return; }
    if (!step(person,person.x+Math.sin(person.yaw)*person.pace*dt,person.z+Math.cos(person.yaw)*person.pace*dt,player)) {
      person.pace *= .4; person.steerAt = 0; person.stuck += dt*.6;
    }
  }
  function stand(person,yaw,player,dt) {
    // A pace backwards, eyes on it: the feet are placed by townsfolk/legs.js.
    if (person.retreat>0 && person.pace<.1) {
      person.retreat -= dt;
      const v = .62*Math.min(1,person.retreat*4), x = -Math.sin(person.yaw)*v, z = -Math.cos(person.yaw)*v;
      if (step(person,person.x+x*dt,person.z+z*dt,player)) { person.vx = x; person.vz = z; } else person.retreat = 0;
    }
    go(person,yaw,0,player,dt);
  }

  function animate(person,player,dt,reduced) {
    const d = person.distance = distance(person,player), t = person.temper;
    person.vx = person.vz = 0;
    person.pause -= dt;
    person.cooldown -= dt;
    person.business -= dt;
    if (person.startle && time>=person.startle) {
      person.startle = 0; watch(person,person.gx,person.gz,person.startleFor,.25+t.way*.45);
      if (person.shrink) { person.shrink = false; if (!person.pace) person.retreat = .7+t.beat*.6; }
    }
    if (!reduced) {
      // Inside a boss's reach nobody stops to think.
      const near = person.stage!=='flee' && giant(person.x,person.z,REACH);
      if (near) { takeCover(person,danger.war(near.x,near.z) ?? danger.fight(time,near.x,near.z,near.r+9)); person.tell = !utter(person,'boss'); }
      else if (time>=person.next) think(person,player);
    }
    const looking = time<person.gaze, afraid = person.stage==='flee' || person.stage==='hide';
    threat = person.stage==='flee' ? person.scare : null;
    if (person.tell && person.stage==='flee' && person.scare) person.tell = !utter(person,giant(person.scare.x,person.scare.z,6) ? 'boss':'fight');
    eye.x = looking ? person.gx : player.x; eye.z = looking ? person.gz : player.z;
    let duck = 0, clutch = 0, fear = 0;
    if (reduced) person.pace = 0;
    else if (person.stage==='calm') live(person,player,dt,looking);
    else if (person.stage==='step' || person.stage==='gather') {
      const shy = person.shunning;
      if (time<person.wait) stand(person,person.yaw,player,dt);
      else if (!person.arrived) { crumb(person); if (travel(person,person.goal,.3,person.run ? 3.7+t.way*.6 : shy ? 1.25 : person.stage==='gather' ? 1.35 : BRISK-t.way*.35,player,dt)) { person.arrived = true; person.run = false; watch(person,person.facing?.x ?? person.gx,person.facing?.z ?? person.gz,shy ? 2.5+t.way*3 : 1.4+t.curious*3,.1); } }
      else stand(person,person.facing ? toward(person,person.facing.x,person.facing.z) : person.yaw,player,dt);
      if (shy) { clutch = 1; duck = .12; if (person.arrived && time>person.gaze) person.shunning = false; }
      if (person.stage==='gather') {
        const r = person.facing;
        if (person.arrived && r.heat>0) { person.gaze = Math.max(person.gaze,time+.5); person.gx = r.x; person.gz = r.z; }
        if (r.heat<=.9 && time>person.gaze) { person.stage = 'back'; person.backAt = time+.4+t.way*2.5; if (t.beat<.6) person.cue = 'emote_bow'; }
      } else if (!shy) clutch = t.trader ? 1 : .4;
    } else if (person.stage==='flee') {
      clutch = 1; duck = .14; crumb(person);
      if (!person.spot && scans>0 && person.scan) {
        scans--; seeker = person;
        const found = look(person.scan,person,person.scare,probes);
        if (found!==undefined) { person.spot = found; person.scan = null; person.steerAt = 0; }
        if (person.spot?.via) { person.goal.x = person.spot.via.x; person.goal.z = person.spot.via.z; }
      }
      const pace = 3.75+t.beat*.95, s = person.spot;
      if (time-person.fleeing>8) hide(person,false); // no way there after all: make do with here
      else if (s) {
        const leg = s.via ? person.goal : s;
        if (travel(person,leg,s.via ? .6 : .35,pace,player,dt)) {
          if (s.via) s.via = null;
          else hide(person,s.covered);
        }
      } else {
        // Feet first: straight away from it until there is somewhere to go.
        const yaw = steer(person,toward(person.scare,person.x,person.z),player);
        if (yaw!=null) go(person,yaw,pace,player,dt); else { fear = 1; duck = .8; go(person,toward(person,person.scare.x,person.scare.z),0,player,dt); if (person.stuck>1) hide(person,false); }
      }
    } else if (person.stage==='hide') {
      const from = person.scare, bare = !person.covered && distance(person,from)<from.r*1.4;
      // Down, then up for a look, then down again.
      if (time>person.peek+1.3+t.curious*1.6) { person.peek = time+2+(1-t.curious)*4+t.beat*2; if (t.way<.35 && from.on) utter(person,'hide'); }
      const peeking = time>person.peek;
      duck = bare ? distance(person,from)<from.r ? 1 : .3 : peeking ? .12 : from.on ? .55+(1-t.nerve)*.45 : .3;
      fear = (bare && t.nerve<.6) || (!peeking && t.nerve<.3 && from.on) ? 1 : 0; clutch = 1;
      person.gx = from.x; person.gz = from.z; person.gaze = Math.max(person.gaze,time+.3);
      stand(person,toward(person,from.x,from.z),player,dt);
      if (from.on || danger.war(person.x,person.z,1.4)) person.calmAt = 0;
      else if (!person.calmAt) { person.calmAt = time; person.backAt = time+lull(t,person.close,person.reach); }
      else if (time>person.backAt && time-lastBack>1.1+t.beat*1.3) {
        // In ones and twos: whoever goes first is watched by the rest.
        lastBack = t.way<.3 ? lastBack : time; person.stage = 'back'; person.scene = from; person.look2 = from.won ? 'cheer':'after'; person.backAt = 0; person.stuck = 0;
        if (from.won && t.way<.5) { person.cue = t.nerve>.4 ? 'victory':'emote_bow'; person.backAt = time+2.4; }
        person.tell = !utter(person,person.look2);
      }
    } else if (person.stage==='back') {
      // What there is to say is said when there is somebody to say it to.
      if (person.tell && person.distance<13 && time>person.backAt) person.tell = !utter(person,person.look2);
      const trail = person.trail, n = trail.length, scene = person.scene;
      clutch = scene ? .5 : 0;
      if (time<person.backAt) stand(person,scene ? toward(person,scene.x,scene.z) : person.yaw,player,dt);
      else if (!n) home(person);
      else {
        person.goal.x = trail[n-2]; person.goal.z = trail[n-1];
        // Careful feet after a fright, eyes on what is left of the street.
        if (person.stuck>1.3 && (danger.ring(person.goal.x,person.goal.z,1.15) || danger.under(time,person.goal.x,person.goal.z,1))) { person.stuck = 0; person.backAt = time+1.5; } // the way back is still being used
        else if (travel(person,person.goal,n>2 ? .7 : .3,scene ? .95+t.nerve*.45 : Math.min(BRISK,person.speed),player,dt)) trail.length = n-2;
        if (scene && distance(person,scene)<16) { person.gx = scene.x; person.gz = scene.z; person.gaze = Math.max(person.gaze,time+.4); }
      }
    }
    // Eyes before shoulders. A head turns as far as a neck does.
    const near = looking || (d<7 && !person.shunning), gaze = arc(toward(person,eye.x,eye.z)-person.yaw);
    const glance = reduced || !near || (!looking && Math.abs(gaze)>1.65) ? person.shunning ? -.35*t.side : 0 : clamp(gaze,-1.15,1.15);
    person.look += (glance-person.look)*Math.min(1,dt*6);
    person.fear += (fear-person.fear)*Math.min(1,dt*8);
    person.duck = duck; person.clutch = looking && t.trader ? Math.max(clutch,.8) : clutch;
    person.hush = looking || afraid || person.stage!=='calm' || (d<8 && regardOf(person.oathId).tone<-.2);
    // Never leave a foreground body on top of the player or the camera.
    // Once out of sight they stay so for a moment: a figure on the edge of the view must not blink.
    if (d<=.72 || obscuresView(person,player) || trodden(person.x,person.z,-.5)) person.unseen = .4; else person.unseen = (person.unseen ?? 0)-dt;
    person.hidden = person.unseen>0;
  }
  function hide(person,covered) {
    person.stage = 'hide'; person.settled = time; person.run = false; person.covered = covered; person.stuck = 0; person.scan = null;
    person.peek = time+(covered ? 1+person.temper.way*3 : 9);
  }
  function home(person) {
    person.stage = 'calm'; person.close = 99; person.scene = null; person.stuck = 0; person.pause = .8+person.phase%1.6;
    if (person.range) return;
    person.heading = person.restYaw;
    if (Math.hypot(person.x-person.originX,person.z-person.originZ)>1.2) { person.originX = person.x; person.originZ = person.z; } // no way back: this will do
  }
  /** An ordinary day: walking a beat, greeting whoever comes up, small business. */
  function live(person,player,dt,looking) {
    const d = person.distance, gaze = arc(toward(person,player.x,player.z)-person.yaw), {tone,n} = regardOf(person.oathId);
    person.run = false;
    if (person.follow) { // somebody with an errand keeps to it: a carter beside the cart, a family behind whoever leads them
      const to = errand(person.follow), far = distance(person,to);
      person.run = far>5;
      if (far<.5 || travel(person,to,.5,person.run ? 5.6 : 2.7,player,dt)) {
        stand(person,to.yaw ?? toward(person,player.x,player.z),player,dt);
        if (person.business<=0 && to.busy) { person.business = 3.5+person.phase%3; person.cue = 'interact'; }
        if (to.say && d<5 && person.cooldown<=0 && time-(spoke.any ?? -99)>1.6) { person.cooldown = 22+person.phase; if (speech.say(person,to.say)!==false) spoke.any = time; }
      }
      return;
    }
    if (looking) {
      // Whoever was walking stops for a look, unless they are the sort who never do.
      if (person.range && person.temper.curious<.3 && !person.retreat) wander(person,player,dt); else stand(person,time>person.faceAt ? toward(person,person.gx,person.gz) : person.yaw,player,dt);
      return;
    }
    if (d<3.6+Math.max(0,tone)*2.4+Math.max(0,-tone)*3 && Math.abs(gaze)<1.4 && person.cooldown<=0) {
      person.cooldown = 16 + person.phase;
      if (tone<-.2) {
        // No greeting. A guard stares; the rest find something else to look at.
        person.pause = 3; person.heading = person.job==='guard' ? person.yaw+gaze : person.yaw+gaze+2.2*person.temper.side; person.restless = time+4;
        if (person.phase%1<.8) utter(person,n && person.temper.way<.7 ? 'shunned':'shun',{n});
      } else {
        // Greet whoever walks up: turn to them, bow, and mostly say something.
        person.pause = 2.6; person.heading = person.yaw+gaze; person.cue = 'emote_bow'; person.restless = time+4;
        if (tone>.2 && person.phase%1<.8) utter(person,n && person.temper.way<.7 ? 'hailed':'warm',{n});
        else if (person.phase%1<.7 && time-(spoke.any ?? -99)>1.6 && speech.say(person,lineFor(person.job,person.phase%.4<.16 && you?.saga?.fragments?.length>=5 ? 'bearer':'calm',person.phase*7+time/9,person.trade))!==false) spoke.any = time;
      }
    } else if (person.business<=0 && !person.range && d<26) {
      person.business = 9 + person.phase;
      if (person.job!=='minstrel') person.cue = 'interact';
    }
    if (person.range && person.pause<=0) wander(person,player,dt);
    else { if (!person.range && time>(person.restless ?? 0)) person.heading = person.restYaw; stand(person,person.heading,player,dt); }
  }
  function wander(person,player,dt) {
    const out = Math.hypot(person.x-person.originX,person.z-person.originZ), back = toward(person,person.originX,person.originZ);
    // Turn back toward home at the end of the beat, a little off the line just walked.
    if (out>person.range && Math.abs(arc(back-person.heading))>1.2) { person.heading = back+(person.temper.beat-.5)*.5; person.pause = .8+person.phase%1.6; go(person,person.yaw,0,player,dt); return; }
    const yaw = steer(person,person.heading,player);
    if (yaw==null || person.stuck>.6 || Math.abs(person.bend)>1.6) { person.stuck = 0; person.bend = 0; person.heading = out>person.range*.6 ? back : arc(person.heading+Math.PI-.4*person.temper.side); person.pause = .8+person.phase%1.6; go(person,person.yaw,0,player,dt); return; }
    // Rain hurries people along.
    go(person,yaw,Math.min(BRISK,person.speed*(1+.4*(ctx.world.wetness?.value ?? 0))),player,dt);
  }
  const offWelcome = ctx.bus.on('net:welcome',({world})=>{
    people.show([],1,time);
    cities = world?.sanctuaries ?? [];
    sites = world?.storySites ?? [];
    active = [];
    refresh = 0; regard.clear(); away.clear();
  });
  const isPlayer = id => id!=null && ctx.actors.get?.(id)?.kind==='player' || id===ctx.net?.selfId;
  function heard(noise) { if (noise) for (const person of active) hear(person,noise); }
  function shout(x,z,loud,src=null) {
    const n = danger.noise; n.x = x; n.z = z; n.loud = loud; n.reach = [0,10,15,21,32][loud]; n.element = null; n.src = src; n.foe = false; heard(n);
  }
  const offYou = ctx.bus.on('net:you',m=>{ you = m?.you ?? m; regard.clear(); });
  const offCombat = ctx.bus.on('net:ev',ev=>{
    const e = ev?.e ?? ev;
    if (e?.type==='label') { regard.clear(); return; }
    if (e?.type==='prop') { broken(e); return; }
    if (e?.type==='death' || (e?.type==='boss' && e.op==='down')) {
      const at = ctx.actors.get?.(e.id)?.position, mob = ctx.actors.get?.(e.id)?.kind==='mob';
      // What came for the town is down: let the quiet begin sooner, and remember who did it.
      if (e.type==='boss' || (mob && e.killer!=null)) for (const f of danger.fights) if (f.on && (!at || distance(at,f)<f.r+6)) { f.won = e.type==='boss' || isPlayer(e.killer); f.until = Math.min(f.until,time+(e.type==='boss' ? 1.6 : 3)); }
      if (e.type==='boss') for (const person of active) if (person.stage==='calm' && person.distance<45) { person.cue = 'victory'; person.pause = 3; person.gaze = 0; }
      return;
    }
    if (e?.type!=='hit' && e?.type!=='cast' && !(e?.type==='ult' && e.op==='start')) return;
    const src = ctx.actors.get?.(e.src), foe = src?.kind==='mob' && src.own==null, great = foe && (src.role==='boss' || src.sc>1.2);
    if (e.type==='hit') {
      const to = ctx.actors.get?.(e.dst), at = to?.position ?? e.aim ?? (Number.isFinite(e.x) ? e : null);
      if (!at || e.dot || e.src===e.dst) return;
      const beast = to?.kind==='mob' && to.own==null, giant = great || (beast && (to.role==='boss' || to.sc>1.2));
      danger.fight(time,at.x,at.z,giant ? 19 : 12.5,giant ? 5.5 : 4.5);
      return;
    }
    heard(danger.cast(time,e,src?.position ?? null,foe,great));
    // A creature winding up at somebody is a fight already.
    if (foe && src.position && e.target!=null) danger.fight(time,src.position.x,src.position.z,great ? 19 : 12.5);
  });
  function broken(e) {
    if (!Number.isFinite(e.x) || e.op==='hit') { if (Number.isFinite(e.x)) shout(e.x,e.z,1); return; }
    const theirs = isPlayer(e.src);
    if (e.op==='break') shout(e.x,e.z,3,e.src);
    let nearest = null;
    for (const p of active) if (distance(p,e)<14 && p.stage!=='flee' && p.stage!=='hide' && (!nearest || distance(p,e)<distance(nearest,e))) nearest = p;
    if (!nearest) return;
    if (e.op==='mend') { watch(nearest,e.x,e.z,2.5); if (theirs) { nearest.cue = 'emote_bow'; utter(nearest,'mend'); } }
    else if (theirs) { watch(nearest,e.x,e.z,5); nearest.said = -99; utter(nearest,'broke'); }
  }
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
    danger.settle(time,span);
    // Two looks for cover a tick among them all: a crowd makes up its mind one head at a time.
    scans = 2; crowd = 0;
    for (const person of active) if (person.stage==='gather') crowd++;
    const reduced = !!ctx.actors.orbit?.reducedMotion;
    for (const person of active) animate(person,player,span,reduced);
    active.sort((a,b)=>a.distance-b.distance);
    people.show(active,span,reduced ? 0 : time);
    speech.update(span);
    hosts.update(span,player,reduced,danger,time);
  },45);
  return {
    /** Who is about, for what they leave behind (ground/marks.js). Read only. */
    get folk() { return active; },
    stats: () => ({
      capacity, active:active.length,
      residents:active.map(({seed,job,oathId,x,y,z,yaw,pace,look,city,stage,gaze,startle,covered,hidden})=>
        ({seed,job,oathId,x,y,z,yaw,pace,look,stage,covered,hidden,onRoad:!city,alarmed:stage!=='calm' || startle>0 || gaze>time})),
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      offWelcome(); offCombat(); offYou(); offUpdate();
      people.dispose(); speech.dispose(); hosts.dispose();
      active = []; cities = []; sites = [];
    },
  };
}
