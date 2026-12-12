// The host authorizes requests. This module owns only territory state and escrow.
import { hashOf, compare, seedFrom, canonicalStringify } from '../metamorphosis/determinism.js';
import { deepFreeze } from '../metamorphosis/schema.js';
import { validateDefinition, resolveRules } from './rules.js';
import { DomainIndex, contains, crosses, advanceBoundary, validateBoundary } from './spatial.js';

export const LIMITS = Object.freeze({
  domains:64, owner:8, overlap:16, depth:3, children:4, history:2048,
  pending:128, commands:128, entities:192, accounts:256, collapse:12
});
const live = new Set(['ACTIVE','SUPPRESSED','UNSTABLE','CONTESTED']);
const terminal = new Set(['EXPIRED','COLLAPSING','DISPOSED']);
const token = s => typeof s === 'string' && s.trim().length > 0 && s.length <= 128;
const point = p => Array.isArray(p) && p.length === 3 && Array.from(p).every(x => Number.isFinite(x) && Math.abs(x) <= 1e6);
const validAmount = n => Number.isFinite(n) && n > 0 && n <= 10000;
const order = (a,b) => compare(a.id,b.id);
const result = (id, reason = null) => ({ok:!reason, id, reason});
const stateOf = (d,t) => d.suppressedUntil > t || d.absorbedBy ? 'SUPPRESSED'
  : d.capture ? 'CONTESTED'
  : d.integrity <= d.definition.integrity * .25 || d.budget < 3*d.definition.maintenance ? 'UNSTABLE' : 'ACTIVE';
const volume = d => !terminal.has(d.state);
const snapshotVersion = 'ability-matrix/territories@1';

export function copyData(obj,left=1024) {
  // No functions, NaN, cyclic references, class instances or lossy JSON coercions.

  function check(v,depth) {
    if (--left < 0 || depth > 24) throw Error('data-budget');
    if (v === null || Number.isFinite(v) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 4096)) return;
    if (!v || typeof v !== 'object' || !(Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype))
      throw Error('invalid-data');
    const keys=Object.keys(v);
    if (keys.length > left || (Array.isArray(v) && (keys.length !== v.length ||
        keys.some((k,index)=>k!==String(index))))) throw Error('data-budget');
    for (const key of keys) {
      if (key.length>128 || !Object.hasOwn(Object.getOwnPropertyDescriptor(v,key),'value')) throw Error('invalid-data');
      check(v[key],depth+1);
    }
  }
  check(obj,0);
  return structuredClone(obj);
}

// The same constructor checks structural geometry at commit and restoration.
// Only a union depends on a surviving peer. Concessions remain after it leaves.
function structuralBoundary(d,other) {
  const {conflict:type,boundary:b}=d.definition;
  if (b.kind!=='cylinder' || (b.motion && b.motion!=='static')) return null;
  const {r,height=2*r}=b;
  let offset;
  if (other) {
    const peer=other.definition.boundary;
    offset=other.origin.map((x,i)=>x-d.origin[i]);
    if (Math.hypot(offset[0],offset[2])>r+peer.r ||
        Math.abs(offset[1])>(height+(peer.height??2*peer.r))/2) return null;
  }
  if (type==='fuse') {
    if (!other || canonicalStringify(d.definition)!==canonicalStringify(other.definition)) return null;
    const union={kind:'composite',r,parts:[b,{...b,offset}]};
    try { validateBoundary(union); } catch { return null; }
    return union;
  }
  if (type==='fragment' && r>=.3) return {kind:'composite',r,parts:[-1,1].map(sign=>({
    kind:'cylinder',r:r*.4,height,offset:[sign*r*.55,0,0]
  }))};
  if (type==='displace' && r>=.2) return {...b,r:r*.5,height};
  return type==='collapse' ? b : null;
}

function checkSnapshot(ok) {
  if (!ok) throw Error('invalid-snapshot');
}
const integerIn=(x,min,max)=>Number.isSafeInteger(x) && x>=min && x<=max;
const within=(x,min,max)=>Number.isFinite(x) && x>=min && x<=max;
const sameData=(a,b)=>canonicalStringify(a)===canonicalStringify(b);

function validatePose(d,byId,tick) {
  const b=d.definition.boundary;
  checkSnapshot(point(d.origin));
  const moving=b.motion && b.motion!=='static';
  if (moving && volume(d) && tick>d.createdTick) checkSnapshot(d.previousOrigin && d.previousBoundary);
  if (d.previousOrigin!=null || d.previousBoundary!=null) {
    checkSnapshot(moving && point(d.previousOrigin) && d.previousBoundary);
    validateBoundary(d.previousBoundary);
    // Follow has translation only. Scaling and rotation also keep the same
    // origin, and cannot substitute a different shape for the previous sweep.
    if (b.motion==='follow') checkSnapshot(sameData(b,d.previousBoundary));
    else {
      checkSnapshot(sameData(d.previousOrigin,d.origin));
      const age=Math.min(tick,d.expirationTick-1,d.collapseTick??Infinity)-d.createdTick;
      const pose=t=>t===0?b:advanceBoundary(d,t).boundary;
      checkSnapshot([1,2,3].some(n=>age>=n && sameData(d.previousBoundary,pose(age-n))));
    }
  }
  validateBoundary(d.boundary);
  if (d.conflict) {
    const {type,otherId}=d.conflict;
    checkSnapshot(type===d.definition.conflict && typeof otherId==='string' && otherId!==d.id);
    const peer=type==='fuse'?byId.get(otherId):null;
    if (type==='fuse') {
      checkSnapshot(live.has(d.state) && peer?.conflict?.type==='fuse' && peer.conflict.otherId===d.id &&
        d.teamId!==null && peer.teamId===d.teamId && d.suppressedUntil<=tick &&
        (d.absorbedBy===otherId ? !peer.absorbedBy && order(peer,d)<0 : peer.absorbedBy===d.id && order(d,peer)<0));
    } else checkSnapshot(!d.absorbedBy && (type!=='collapse' || d.state==='COLLAPSING'));
    const generated=structuralBoundary(d,peer);
    checkSnapshot(generated && sameData(d.boundary,d.absorbedBy?b:generated));
  } else {
    checkSnapshot(!d.absorbedBy);
    const age=Math.min(tick,d.expirationTick-1,d.collapseTick??Infinity)-d.createdTick;
    const matches=t=>sameData(t?advanceBoundary(d,t).boundary:b,d.boundary);
    checkSnapshot(matches(age) || (d.state==='COLLAPSING' && age>0 && matches(age-1)));
  }
}

function validateInstance(d,byId,{tick,seed,accounts}) {
  const def=d.definition;
  validateDefinition(def);
  checkSnapshot(token(d.castId) && token(d.abilityId) && d.id===JSON.stringify([def.id,d.castId]) &&
    d.randomState===seedFrom(seed,d.id) && token(d.originalOwnerId) && Object.hasOwn(accounts,d.originalOwnerId) &&
    (d.ownerId===null ? d.teamId===null : token(d.ownerId) && (d.teamId===null || token(d.teamId))) &&
    (d.followId===null || token(d.followId)) && (d.pinnedFollowId==null || (token(d.pinnedFollowId) && d.followId===d.pinnedFollowId)));
  checkSnapshot(integerIn(d.createdTick,0,tick) && d.activationTick===d.createdTick+def.formation &&
    d.expirationTick===d.activationTick+def.duration && integerIn(d.lockedUntil,0,tick+60) &&
    integerIn(d.suppressedUntil,0,tick+180));
  checkSnapshot(within(d.budget,0,def.budget) && within(d.spent,def.cost,def.cost+def.budget+1e-6) &&
    Math.abs(d.spent+d.budget-def.cost-def.budget)<1e-5 && within(d.integrity,0,def.integrity));
  if (d.state==='COLLAPSING') {
    checkSnapshot(token(d.terminationReason) && integerIn(d.collapseTick,Math.max(d.createdTick,tick-LIMITS.collapse+1),
      Math.min(d.expirationTick,tick)));
  } else if (d.state==='EXPIRED') {
    checkSnapshot(d.expirationTick===tick && d.terminationReason==='lifetime');
  } else {
    checkSnapshot(d.integrity>0 && d.terminationReason===null && d.collapseTick==null && tick<d.expirationTick &&
      d.state===(tick<d.activationTick?'FORMING':stateOf(d,tick)) &&
      d.budget<=def.budget-def.maintenance*Math.max(0,tick-d.activationTick+1)+1e-6);
  }
  if (d.capture) {
    const c=d.capture;
    checkSnapshot(def.contestable && token(c.actorId) && token(c.teamId) && c.actorId!==d.ownerId &&
      c.teamId!==d.teamId && c.progress>0 && c.progress<100 && Number.isFinite(c.progress) &&
      integerIn(c.tick,d.activationTick,tick));
  }
  if (def.anchor) {
    checkSnapshot(d.anchor && (token(d.anchor.id) || d.anchor.id===d.id+'@anchor') && point(d.anchor.position) &&
      within(d.anchor.integrity,0,def.integrity) && (!volume(d) || d.anchor.integrity>0));
  } else checkSnapshot(d.anchor===null);
  checkSnapshot(integerIn(d.children,0,LIMITS.children) && integerIn(d.depth,0,LIMITS.depth));
  if (!d.depth) checkSnapshot(d.rootId===d.id && d.parentId===null);
  else {
    checkSnapshot(typeof d.parentId==='string' && typeof d.rootId==='string' && d.parentId!==d.id && d.rootId!==d.id &&
      (d.parentId===d.rootId)===(d.depth===1));
    const parent=byId.get(d.parentId), root=byId.get(d.rootId);
    // A child may be intentionally persistent after its creator has expired.
    if (parent) checkSnapshot(parent.depth===d.depth-1 && parent.rootId===d.rootId && parent.createdTick<=d.createdTick);
    if (root) checkSnapshot(root.depth===0 && root.createdTick<=d.createdTick);
  }
  validatePose(d,byId,tick);
  deepFreeze(def);
}

export class DomainEngine {
  #s;
  #index = new DomainIndex();
  #dirty = true;
  #view;
  #cache = new Map();

  constructor({seed=1, resources={}}={}) {
    if (!Number.isSafeInteger(seed) || !resources || Object.keys(resources).length > LIMITS.accounts ||
        Object.entries(resources).some(([k,v])=> !token(k) || !Number.isFinite(v) || v < 0 || v > 1e9))
      throw Error('invalid-account');
    this.#s = {seed,tick:0,accounts:{...resources},instances:[],history:[],pending:[],commands:0};
  }
  get tick() { return this.#s.tick; }
  get history() { return this.#s.history.slice(); }
  get instances() {
    return this.#view ??= deepFreeze(this.#s.instances.map(d => ({...d})));
  }
  balance(id) { return Object.hasOwn(this.#s.accounts,id) ? this.#s.accounts[id] : 1000; }
  #invalidate(spatial=false) {
    this.#dirty ||= spatial;
    this.#view = undefined;
    this.#cache.clear();
  }
  #reindex() {
    if (this.#dirty) {
      this.#index.rebuild(this.#s.instances.filter(volume));
      this.#dirty = false;
    }
  }
  #event(id,type,data={}) {
    const log = this.#s.history;
    if (log.length === LIMITS.history) log.shift();
    log.push(deepFreeze({tick:this.tick,id,type,...data}));
  }
  #state(d,state,reason=null) {
    if (d.state === state) return;
    const from = d.state;
    const allowed = (from === 'REQUESTED' && state === 'VALIDATING') ||
      (from === 'VALIDATING' && state === 'FORMING') ||
      ((from === 'FORMING' || live.has(from)) && (live.has(state) || state === 'COLLAPSING' || state === 'EXPIRED')) ||
      ((from === 'EXPIRED' || from === 'COLLAPSING') && state === 'DISPOSED');
    if (!allowed) throw Error('invalid transition ' + from + ' → ' + state);
    d.state = state;
    if (terminal.has(state)) {
      d.terminationReason ??= reason;
      // Cancel future commands now so they cannot target a later reuse of a cast ID.
      const pending=this.#s.pending;
      if (pending.some(e=>e.id===d.id)) {
        this.#s.pending=pending.filter(e=>e.id!==d.id);
        this.#event(d.id,'refused',{reason:'terminated',count:pending.length-this.#s.pending.length});
      }
      this.#invalidate(true);
    }
    this.#event(d.id,'state',{from,state,reason});
  }
  #accept() {
    if (this.#s.commands >= LIMITS.commands) return false;
    this.#s.commands++;
    return true;
  }

  // Simultaneous requests are independent of host registration order. Sequential
  // create calls still respect the order of a cast followed by its child.
  createBatch(entries) {
    if (!Array.isArray(entries) || entries.length>LIMITS.commands) throw Error('command-limit');
    const batch=entries.map(entry=>copyData(entry));
    return batch.sort((a,b)=>compare(a.definition.id,b.definition.id)
      || compare(a.request.castId,b.request.castId)
      || compare(canonicalStringify(a),canonicalStringify(b)))
      .map(({definition,request})=>this.create(definition,request));
  }

  create(definition,request={}) {
    if (!this.#accept()) return result(null,'command-limit');
    let def, req;
    try {
      def = deepFreeze(copyData(definition));
      req = copyData(request);
      validateDefinition(def);
    } catch (e) { return result(null,e.message); }
    if (!req || Object.keys(req).some(k=>!['castId','ownerId','origin','abilityId','anchorId','teamId','followId','parentId'].includes(k)) ||
       !token(req.castId) || !token(req.ownerId) || !point(req.origin) ||
       [req.teamId,req.abilityId,req.followId,req.anchorId].some(x=>x!=null&&!token(x)))
      return result(null,'invalid-request');
    const {ownerId,teamId=ownerId,castId,origin} = req;
    const all = this.#s.instances;
    const id = JSON.stringify([def.id,castId]);
    // A surviving descendant still owns its recorded parent and root identity.
    if (all.some(d => d.id === id || d.parentId===id || d.rootId===id)) return result(id,'duplicate-cast');
    if (all.length >= LIMITS.domains) return result(id,'domain-limit');
    if (all.filter(d=>d.ownerId===ownerId).length >= LIMITS.owner) return result(id,'owner-limit');
    if (!Object.hasOwn(this.#s.accounts,ownerId) && Object.keys(this.#s.accounts).length >= LIMITS.accounts)
      return result(id,'account-limit');
    if (this.balance(ownerId) < def.cost || def.budget < def.maintenance) return result(id,'resources');
    const parent = req.parentId == null ? null : all.find(d=>d.id===req.parentId);
    if (req.parentId != null && (!parent || parent.ownerId !== ownerId || !live.has(parent.state) ||
        parent.state === 'SUPPRESSED' || parent.depth >= LIMITS.depth || parent.children >= LIMITS.children))
      return result(id,'invalid-parent');
    const activationTick = this.tick + def.formation;
    const d = {
      id,definition:def,castId,abilityId:req.abilityId??def.id,origin,boundary:def.boundary,
      originalOwnerId:ownerId,ownerId,teamId,followId:req.followId??def.boundary.followId??ownerId,
      ...(req.followId?{pinnedFollowId:req.followId}:{}),
      parentId:parent?.id??null,rootId:parent?.rootId??id,depth:parent?parent.depth+1:0,children:0,
      createdTick:this.tick,activationTick,expirationTick:activationTick+def.duration,
      integrity:def.integrity,budget:def.budget,spent:def.cost,randomState:seedFrom(this.#s.seed,id),
      anchor:def.anchor?{id:req.anchorId??id+'@anchor',integrity:def.integrity,position:origin}:null,
      state:'REQUESTED',suppressedUntil:0,lockedUntil:0,capture:null,conflict:null,terminationReason:null
    };
    this.#reindex();
    const near = this.#index.overlaps(d);
    if (near.length >= LIMITS.overlap || near.some(n=>this.#index.overlaps(n).length >= LIMITS.overlap-1))
      return result(id,'overlap-limit');
    if (near.some(n=>def.conflict==='reject'||n.definition.conflict==='reject')) return result(id,'conflict-rejected');
    // No account, anchor, lineage, or ownership changes before admission succeeds.
    if (parent) parent.children++;
    Object.defineProperty(this.#s.accounts,ownerId,{value:this.balance(ownerId)-def.cost,
      writable:true,enumerable:true,configurable:true});
    all.push(d);
    all.sort(order);
    this.#invalidate(true);
    this.#state(d,'VALIDATING');
    this.#state(d,'FORMING');
    if (!def.formation) {
      d.budget-=def.maintenance;
      d.spent+=def.maintenance;
      this.#state(d,stateOf(d,this.tick));
    }
    return result(id);
  }

  #collapse(d,reason) {
    d.collapseTick = this.tick;
    this.#state(d,'COLLAPSING',reason);
    this.#unlink(d);
  }
  #unlink(d) {
    if (d.conflict?.type!=='fuse') return;
    d.absorbedBy=null;
    d.conflict=null;
    d.boundary=d.definition.boundary;
    this.#invalidate(true);
    for (const other of this.#s.instances) {
      if (other.absorbedBy===d.id && live.has(other.state)) {
        other.absorbedBy=null;
        other.conflict=null;
        this.#state(other,stateOf(other,this.tick));
      }
      if (other.conflict?.otherId===d.id && other.conflict.type==='fuse') {
        other.boundary=other.definition.boundary;
        other.conflict=null;
      }
    }
  }
  cancel(id,reason='cancelled') {
    const d=this.#s.instances.find(x=>x.id===id);
    if (!d || !volume(d)) return result(id,'inactive');
    this.#collapse(d,token(reason)?reason:'cancelled');
    return result(id);
  }
  removeOwner(ownerId) {
    if (!token(ownerId) && !this.#s.instances.some(d=>d.anchor && d.anchor.id===ownerId)) return;
    for (const d of this.#s.instances) {
      const dependency=d.boundary.motion==='follow' && (d.boundary.followIds??[d.followId]).includes(ownerId);
      if (volume(d) && (d.anchor?.id===ownerId || d.ownerId===ownerId || dependency))
        this.#collapse(d,'owner-removed');
    }
  }
  queue(id,action,tick=this.tick+1) {
    if (!this.#accept()) return result(id,'command-limit');
    if (!this.#s.instances.some(d=>d.id===id && volume(d))) return result(id,'inactive');
    if (!Number.isSafeInteger(tick) || tick<=this.tick || tick>this.tick+3900) return result(id,'invalid-tick');
    if (this.#s.pending.length>=LIMITS.pending) return result(id,'queue-limit');
    try {
      const data=copyData(action);
      if (canonicalStringify(data).length>1024) return result(id,'action-limit');
      this.#s.pending.push({id,action:data,tick});
      return result(id);
    } catch { return result(id,'invalid-action'); }
  }
  action(id,action) {
    if (!this.#accept()) return result(id,'command-limit');
    let data;
    try { data=copyData(action); }
    catch { return result(id,'invalid-action'); }
    return this.#apply(id,data);
  }
  #transfer(d,ownerId,teamId,actorId) {
    if (ownerId!==null && (!token(ownerId) || !token(teamId) || ownerId===d.ownerId ||
      this.#s.instances.filter(x=>x.ownerId===ownerId).length>=LIMITS.owner)) return result(d.id,'invalid-owner');
    this.#event(d.id,'ownership',{actorId,from:d.ownerId,ownerId,teamId});
    d.ownerId=ownerId;
    d.teamId=teamId;
    d.capture=null;
    d.lockedUntil=this.tick+60;
    if (d.boundary.motion==='follow' && !d.definition.boundary.followId && !d.pinnedFollowId && !d.boundary.followIds) {
      d.followId=ownerId;
      // An abandoned volume holds its current pose, never the preceding sweep.
      d.previousOrigin=d.origin;
      d.previousBoundary=d.boundary;
      this.#invalidate(true);
    }
    this.#state(d,stateOf(d,this.tick));
    return result(d.id);
  }
  #apply(id,a) {
    const d=this.#s.instances.find(x=>x.id===id);
    if (!d || !live.has(d.state)) return result(id,'inactive');
    if (!a || !token(a.actorId)) return result(id,'invalid-action');
    const {type,actorId,amount,ticks}=a;
    const owner=actorId===d.ownerId;
    this.#invalidate();
    switch(type) {
      case 'transfer': case 'abandon':
        if (!owner || (type==='transfer' && !token(a.ownerId)) || d.lockedUntil>this.tick || !d.definition.contestable || d.conflict?.type==='fuse')
          return result(id,'transfer-denied');
        return type==='abandon' ? this.#transfer(d,null,null,actorId)
          : this.#transfer(d,a.ownerId,a.teamId,actorId);
      case 'capture': {
        if (!d.definition.contestable || d.conflict?.type==='fuse' || !token(a.teamId) || owner || a.teamId===d.teamId ||
          d.lockedUntil>this.tick || !point(a.position) || !contains(d,a.position) ||
          !validAmount(amount) || amount>25 || d.capture?.tick===this.tick) return result(id,'capture-denied');
        const progress=(d.capture?.teamId===a.teamId?d.capture.progress:0)+amount;
        if (progress>=100) return this.#transfer(d,actorId,a.teamId,actorId);
        d.capture={actorId,teamId:a.teamId,progress,tick:this.tick};
        break;
      }
      case 'repair':
        if (!owner || !validAmount(amount) || d.budget<amount || amount>d.definition.integrity-d.integrity)
          return result(id,'repair-denied');
        d.integrity+=amount;
        d.budget-=amount;
        d.spent+=amount;
        break;
      case 'damage': case 'damageAnchor':
        if (!validAmount(amount) || (type==='damageAnchor' && !d.anchor)) return result(id,'damage-denied');
        if (type==='damageAnchor') {
          d.anchor={...d.anchor,integrity:Math.max(0,d.anchor.integrity-amount)};
          if (!d.anchor.integrity) this.#event(id,'anchor-destroyed',{actorId});
        } else d.integrity=Math.max(0,d.integrity-amount);
        break;
      case 'replaceAnchor':
        if (!owner || !d.anchor || !token(a.anchorId) || !point(a.position) || !contains(d,a.position) ||
            d.budget < d.definition.maintenance) return result(id,'anchor-denied');
        d.anchor={...d.anchor,id:a.anchorId,position:[...a.position]};
        d.budget-=d.definition.maintenance;
        d.spent+=d.definition.maintenance;
        break;
      case 'suppressAnchor':
        if (!d.anchor) return result(id,'anchor-denied');
        // Both anchor disruption and direct suppression use the same recovery clock.
      case 'suppress':
        if (!Number.isInteger(ticks)||ticks<1||ticks>180) return result(id,'invalid-duration');
        d.suppressedUntil=Math.max(d.suppressedUntil,this.tick+ticks);
        break;
      default: return result(id,'unknown-action');
    }
    this.#event(id,type,{actorId,amount:type==='replaceAnchor'?0:type.startsWith('suppress')?ticks:amount});
    if (d.suppressedUntil>this.tick && d.conflict?.type==='fuse') this.#unlink(d);
    if (d.anchor?.integrity===0 || !d.integrity) this.#collapse(d,d.integrity?'anchor-destroyed':'integrity');
    else this.#state(d,stateOf(d,this.tick));
    return result(id);
  }

  // Structural policies require a proven disk contact. Other shapes still compose
  // their channels at exact point membership, never by their broad phase bounds.
  #conflicts() {
    const eligible=d=>live.has(d.state) && d.state!=='SUPPRESSED' && !d.conflict &&
      d.boundary.kind==='cylinder' && (!d.boundary.motion || d.boundary.motion==='static');
    const occupied=new Set();
    for (const d of this.#s.instances) {
      const type=d.definition.conflict;
      if (!['fuse','fragment','displace','collapse'].includes(type) || !eligible(d) || occupied.has(d.id)) continue;
      this.#reindex();
      for (const other of this.#index.overlaps(d).sort(order)) {
        if (!eligible(other) || occupied.has(other.id)) continue;
        // Neutral territory has no hostile allegiance. An owner cannot
        // automatically splinter their own second field by changing teams.
        if (d.teamId===null || other.teamId===null) continue;
        const same=d.teamId===other.teamId;
        if (same !== (type==='fuse') || (!same && d.ownerId===other.ownerId)) continue;
        const boundary=structuralBoundary(d,other);
        if (!boundary) continue;
        if (type==='fuse') {
          other.absorbedBy=d.id;
          other.conflict={type,otherId:d.id};
          this.#state(other,'SUPPRESSED','fuse');
        }
        if (type==='collapse') this.#collapse(d,'conflict');
        else d.boundary=boundary;
        this.#event(d.id,type,{otherId:other.id});
        d.conflict={type,otherId:other.id};
        occupied.add(d.id);
        occupied.add(other.id);
        this.#invalidate(true);
        break;
      }
    }
  }

  step(positionsById={},continueSweep=false) {
    const s=this.#s;
    s.tick++;
    s.commands=0;
    this.#invalidate();
    // Commands stamped with the expiry tick get one final commit before teardown.
    const due=s.pending.filter(x=>x.tick===s.tick);
    s.pending=s.pending.filter(x=>x.tick!==s.tick);
    for (const {id,action} of due.sort((a,b)=>order(a,b)||compare(canonicalStringify(a.action),canonicalStringify(b.action)))) {
      const receipt=this.#apply(id,action);
      if (!receipt.ok) this.#event(id,'refused',{reason:receipt.reason});
    }
    for (const d of s.instances) {
      if (terminal.has(d.state)) {
        if (d.state==='EXPIRED' || s.tick-d.collapseTick>=LIMITS.collapse) this.#state(d,'DISPOSED',d.terminationReason);
        continue;
      }
      if (s.tick>=d.expirationTick) {
        this.#unlink(d);
        this.#state(d,'EXPIRED','lifetime');
        continue;
      }
      if (d.boundary.motion && d.boundary.motion!=='static' && (d.boundary.motion!=='follow' || d.followId)) {
        // Preserve motion across the two substeps consumed by one combat tick.
        if (!continueSweep || !d.previousOrigin) {
          d.previousOrigin=d.origin;
          d.previousBoundary=d.boundary;
        }
        Object.assign(d,advanceBoundary(d,s.tick-d.createdTick,positionsById));
        this.#dirty=true;
      }
      if (d.anchor) {
        const position=positionsById instanceof Map ? positionsById.get(d.anchor.id) : positionsById[d.anchor.id];
        if (point(position)) d.anchor={...d.anchor,position:[...position]};
      }
      if (s.tick<d.activationTick) continue;
      if (d.capture && s.tick-d.capture.tick>60) d.capture=null;
      const rate=d.definition.maintenance;
      if (d.budget<rate) {
        this.#collapse(d,'resources');
        continue;
      }
      d.budget-=rate;
      d.spent+=rate;
      this.#state(d,stateOf(d,s.tick));
    }
    s.instances=s.instances.filter(d=>d.state!=='DISPOSED');
    // Structural candidate queries may rebuild (and clear) the dirty index
    // even when they find no actual contact. Density still needs admission.
    const spatialChanged=this.#dirty;
    this.#conflicts();
    if (spatialChanged || this.#dirty) {
      this.#reindex();
      // Simultaneous movement may exceed admission density. Retire excess
      // volumes in reverse stable order, independent of insertion history.
      if (s.instances.length>LIMITS.overlap) {
        for (const d of [...s.instances].reverse()) {
          if (!volume(d)) continue;
          const near=this.#index.overlaps(d).filter(volume);
          if (near.length>=LIMITS.overlap) this.#collapse(d,'movement-overflow');
        }
      }
    }
  }

  facts(position,subject={},previousPoint=position) {
    if (!point(position) || !point(previousPoint)) throw Error('invalid-position');
    this.#reindex();
    const swept=previousPoint!==position;
    const hits=this.#index.query(position,previousPoint).filter(d=>live.has(d.state) &&
      (swept?crosses(d,previousPoint,position):contains(d,position))).sort(order);
    const ids=hits.map(d=>d.id);
    // Rules only distinguish absent, owner, or other IDs. Squad members who
    // own none of these domains can share the same resolved snapshot.
    const owner=subject.id==null ? null : hits.some(d=>d.ownerId===subject.id) ? subject.id : false;
    const team=subject.teamId==null ? null : hits.some(d=>d.teamId===subject.teamId) ? subject.teamId : false;
    const element=subject.element && hits.some(d=>d.definition.rules.some(r=>r.element===subject.element))
      ? subject.element : null;
    const key=JSON.stringify([ids,owner,team,element]);
    if (!this.#cache.has(key)) {
      if (this.#cache.size>=LIMITS.entities) this.#cache.clear();
      this.#cache.set(key,deepFreeze({...resolveRules(hits,subject),domainIds:ids,tick:this.tick}));
    }
    return this.#cache.get(key);
  }
  sampleEntities(entities) {
    if (!Array.isArray(entities) || entities.length>LIMITS.entities) throw Error('entity-limit');
    return [...entities].sort(order).map(e=>this.facts(e.position,e,e.previousPosition));
  }
  snapshot() {
    const data=structuredClone(this.#s);
    return {version:snapshotVersion,data,checksum:hashOf(data)};
  }
  hash() { return hashOf(this.#s); }
  restore(snapshot) {
    const {version,data,checksum}=copyData(snapshot,500000);
    checkSnapshot(version===snapshotVersion && hashOf(data)===checksum &&
      integerIn(data.tick,0,Number.MAX_SAFE_INTEGER-3900) && integerIn(data.commands,0,LIMITS.commands) &&
      Number.isSafeInteger(data.seed) && data.accounts && !Array.isArray(data.accounts) &&
      Array.isArray(data.instances) && data.instances.length<=LIMITS.domains &&
      Array.isArray(data.history) && data.history.length<=LIMITS.history &&
      Array.isArray(data.pending) && data.pending.length<=LIMITS.pending);
    // A checksum detects corruption. Independently enforce the runtime invariants
    // before admitting even a correctly checksummed snapshot to the spatial index.
    new DomainEngine({seed:data.seed,resources:data.accounts});
    const byId=new Map(data.instances.map(d=>[d.id,d]));
    const counts=new Map(), children=new Map();
    for (const [i,d] of data.instances.entries()) {
      checkSnapshot(!i || order(data.instances[i-1],d)<0);
      validateInstance(d,byId,data);
      if (d.ownerId!==null) {
        counts.set(d.ownerId,(counts.get(d.ownerId)??0)+1);
        checkSnapshot(counts.get(d.ownerId)<=LIMITS.owner);
      }
      if (byId.has(d.parentId)) {
        children.set(d.parentId,(children.get(d.parentId)??0)+1);
        checkSnapshot(children.get(d.parentId)<=byId.get(d.parentId).children);
      }
    }
    for (const item of data.pending) {
      checkSnapshot(integerIn(item.tick,data.tick+1,data.tick+3900) && byId.has(item.id) &&
        volume(byId.get(item.id)) && Object.hasOwn(item,'action') && canonicalStringify(item.action).length<=1024);
    }
    for (const event of data.history) checkSnapshot(integerIn(event.tick,0,data.tick) &&
      typeof event.id==='string' && token(event.type));
    if (data.instances.length>LIMITS.overlap) {
      const index=new DomainIndex();
      index.rebuild(data.instances.filter(volume));
      for (const d of data.instances.filter(volume)) checkSnapshot(index.overlaps(d).length<LIMITS.overlap);
    }
    data.history.forEach(deepFreeze);
    this.#s=data;
    this.#invalidate(true);
    return this;
  }
}
