import { settings } from '../config/settings.js';
import { shapesOverlap } from '../combat/ucsm/CombatStateManager.js';
import { contains } from './spatial.js';

const MAX_DISTANCE = 8;
const COOLDOWN = 120; // domain ticks, independent of local progression and ownership
const held = new Set(['frozen','rooted','entangled','stunned','immobilized','silenced','interrupted']);
const validPoint = p => Array.isArray(p) && p.length===3 && p.every(Number.isFinite);

// Only disconnected, level, static cylinder pairs have a registered mapping.
// Preserve relative position between mouths. No user-supplied end point.
function exitOf(domain, from, radius) {
  const b=domain.boundary;
  if (b.kind!=='composite' || b.parts.length!==2 || (b.motion??'static')!=='static' ||
      b.parts.some(q=>q.kind!=='cylinder' || !q.offset || q.offset[1]!==0 || q.r<=radius)) return null;
  const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
  const mouths=b.parts.map(q=>{
    const [x,,z]=q.offset;
    return {origin:[domain.origin[0]+c*x+s*z,domain.origin[1],domain.origin[2]-s*x+c*z],
      boundary:{...q,r:q.r-radius}};
  });
  if (!contains(mouths[0],from)) mouths.reverse();
  const [a,end]=mouths;
  const dx=end.origin[0]-a.origin[0], dz=end.origin[2]-a.origin[2], distance=Math.hypot(dx,dz);
  if (distance>MAX_DISTANCE || distance<=b.parts[0].r+b.parts[1].r || !contains(a,from)) return null;
  const to=[from[0]+dx,from[1],from[2]+dz];
  return contains(end,to) ? to : null;
}

export function attemptFold(app,host) {
  const {manager,engine}=host;
  const fail=reason=>host.lastResult={ok:false,reason};
  const systems=manager.mechanics, actor=manager.entities.get('caster');
  if (!app.combat?.enabled || app.combat.manager!==manager || manager.territory!==host ||
      host.paused || app.paused || !actor?.alive || actor.pendingKill || !actor.health ||
      !settings.move.enabled || !systems || !app.character.root.visible || app.locomotion.dashing ||
      app._summonOut() || app.abilities.active.length || actor.statuses.some(s=>held.has(s.tag)) ||
      !(systems.speed('caster')>0) || systems.actors.get('caster')?.recoveryUntil>manager.tick ||
      systems.pending.some(c=>c.ownerId==='caster')) return fail('movement locked');
  if (engine.tick-(host.lastFoldTick??-Infinity)<COOLDOWN) return fail('fold cooldown');

  const from=app.character.position.toArray(), radius=settings.move.bodyRadius;
  if (!validPoint(from) || !validPoint(actor.position) || from.some((x,i)=>Math.abs(x-actor.position[i])>.001) ||
      !(radius>0) || !Number.isFinite(radius)) return fail('unconfirmed position');
  const subject={id:actor.id,teamId:actor.teamId,element:'cosmic'};
  const permission = f => f.values.spatialTraversal && f.values.abilityEligibility!==false &&
    f.active.find(r=>r.channel==='spatialTraversal' && r.value)?.domainId;
  const id=permission(engine.facts(from,subject));
  const domain=engine.instances.find(d=>d.id===id);
  if (!domain || !domain.ownerId || domain.teamId!==actor.teamId || domain.state!=='ACTIVE')
    return fail('no allied active fold');
  const to=exitOf(domain,from,radius);
  const bound=Math.min(settings.move.arenaRadius,systems.b.arenaRadius)-radius;
  if (!validPoint(to) || ![from,to].every(p=>Math.hypot(p[0],p[2])<=bound) ||
      permission(engine.facts(to,subject))!==id || permission(engine.facts(to,subject,from))!==id)
    return fail('invalid fold path');

  const path={kind:'capsule',ax:from[0],az:from[2],bx:to[0],bz:to[2],r:radius};
  const terrain=systems.worldshape;
  if (terrain.blocked(from,to,radius) || from[1]!==0 || terrain.heightAt(to)!==0 ||
      [...terrain.regions.values()].some(r=>shapesOverlap(path,
        {kind:'disc',x:r.position[0],z:r.position[2],r:systems.preset(r).radius})))
    return fail('terrain blocks fold');
  for(const e of manager.entities.values()) {
    if(e===actor || !e.alive) continue;
    if (!validPoint(e.position) || shapesOverlap(path,
      {kind:'disc',x:e.position[0],z:e.position[2],r:settings.dummies.bodyRadius})) return fail('occupied path');
  }
  // Commit through the ordinary position adapter. Leave dash, status and ability timers alone.
  manager.setPosition(actor.id,...to);
  app.character.position.fromArray(to);
  host.lastFoldTick=engine.tick;
  return host.lastResult={ok:true,id,destination:to,tick:engine.tick};
}
