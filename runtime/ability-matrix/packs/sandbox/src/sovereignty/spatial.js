import { SpatialHash } from '../metamorphosis/spatial.js';

export const KINDS = Object.freeze(['sphere', 'hemisphere', 'cylinder', 'box', 'capsule', 'cone',
  'ring', 'polygon', 'corridor', 'terrain', 'composite']);
const FIELDS = new Set('kind r height width length inner angle yaw motion rate thickness points parts followId followIds offset slope'.split(' '));
const EPS = 1e-9, TAU = Math.PI * 2;
const range = (x, low, high) => Number.isFinite(x) && x >= low && x <= high;
const tuple = (p, length, max) => Array.isArray(p) && p.length === length &&
  Array.from(p).every(x => range(x, -max, max));
const point = p => Array.isArray(p) && p.length===3 && range(p[0],-1e6,1e6) && range(p[1],-1e6,1e6) && range(p[2],-1e6,1e6);
const width = b => b.width ?? 2 * b.r;
const length = b => b.length ?? 2 * b.r;
const inner = b => b.inner ?? b.r / 2;
const angle = b => b.angle ?? Math.PI / 2;
const offset = b => b.offset ?? [0, 0, 0];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
function rotate([x, y, z], yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [x*c + z*s, y, z*c - x*s];
}
const subtract = ([x,y,z], o) => [x-o[0], y-o[1], z-o[2]];
const local = (p, o, b) => rotate(subtract(p,o), -(b.yaw ?? 0));
const interpolate = (a, b, t) => a.map((x,i) => x + (b[i]-x)*t);

export function radius(b) {
  switch (b.kind) {
    case 'corridor': return Math.hypot(width(b)/2, length(b));
    case 'box': return Math.hypot(width(b)/2, length(b)/2);
    case 'polygon': return Math.max(...b.points.map(p => Math.hypot(...p)));
    case 'capsule': return length(b)/2 + b.r;
    case 'composite': return Math.max(...b.parts.map(p => Math.hypot(offset(p)[0],offset(p)[2]) + radius(p)));
    default: return b.r;
  }
}

function side([x,z], [u,v], [a,b]) {
  return (u-x)*(b-z) - (v-z)*(a-x);
}
const sign = x => Math.abs(x) <= EPS ? 0 : Math.sign(x);
function intersects(a,b,c,d) {
  // Check extents as well as orientation to reject disjoint collinear segments.
  return [0,1].every(i => Math.max(Math.min(a[i],b[i]), Math.min(c[i],d[i])) <=
    Math.min(Math.max(a[i],b[i]), Math.max(c[i],d[i])) + EPS) &&
    sign(side(a,b,c))*sign(side(a,b,d)) <= 0 && sign(side(c,d,a))*sign(side(c,d,b)) <= 0;
}
function simple(points) {
  if (!Array.isArray(points) || !range(points.length,3,16) ||
    !Array.from(points).every(p => tuple(p,2,40))) return false;
  const n = points.length;
  for (let i=0; i<n; i++) {
    const a=points[i], b=points[(i+1)%n];
    if (!sign(side(a,b,points[(i+2)%n]))) return false;
    for (let j=i+2; j<n; j++) {
      if (i===0 && j===n-1) continue;
      if (intersects(a,b,points[j],points[(j+1)%n])) return false;
    }
  }
  return true;
}

export function validateBoundary(b, child=false) {
  const check = (valid, field) => { if (!valid) throw new TypeError('invalid boundary '+field); };
  check(b && Object.getPrototypeOf(b)===Object.prototype && KINDS.includes(b.kind), 'kind');
  for (const field of Object.keys(b)) check(FIELDS.has(field),field);
  check(range(b.r, .1, 20), 'radius');
  for (const field of ['height','length','width']) if (field in b) check(range(b[field], .01,80),field);
  if ('inner' in b) check(range(b.inner,0,b.r-.0001), 'inner');
  if ('angle' in b) check(range(b.angle,.001,Math.PI), 'angle');
  if ('yaw' in b) check(range(b.yaw,-1e4,1e4),'yaw');
  if ('thickness' in b) check(range(b.thickness,0,5),'thickness');
  if ('rate' in b) check(range(b.rate,-20,20),'rate');
  if ('motion' in b) check((child ? ['static'] : ['static','follow','expand','contract','rotate']).includes(b.motion),'motion');
  const validId = id => typeof id==='string' && range(id.length,1,128);
  if ('followId' in b) check(!child && validId(b.followId),'followId');
  if ('followIds' in b) check(!child && Array.isArray(b.followIds) && range(b.followIds.length,2,6) &&
    new Set(b.followIds).size===b.followIds.length && Array.from(b.followIds).every(validId),'followIds');
  if ('offset' in b) check(child && tuple(b.offset,3,40),'offset');
  if ('slope' in b) check(b.kind==='terrain' && tuple(b.slope,2,4),'slope');
  if (b.kind==='polygon' || 'points' in b) check(b.kind==='polygon' && simple(b.points),'polygon');
  if (b.kind==='composite' || 'parts' in b) {
    check(!child && b.kind==='composite' && Array.isArray(b.parts) && range(b.parts.length,1,6),'parts');
    for (const part of b.parts) validateBoundary(part,true);
  }
  check(radius(b)<=40,'extent');
  return b;
}

// Counter-clockwise or clockwise is immaterial. Every loop omits the repeated endpoint.
export function outline(b, segments=64) {
  const n = clamp(Math.floor(segments)||64, 8, 256);
  const samples = (count, fn) => Array.from({length: count}, (_,i) => fn(i));
  const arc = (r,t,z=0) => [r*Math.sin(t),0,r*Math.cos(t)+z];
  const circle = r => samples(n,i => arc(r,TAU*i/n));
  const l=length(b), w=width(b)/2;
  let loops;
  switch (b.kind) {
    case 'composite':
      loops = b.parts.flatMap(part => outline(part,n).map(loop => loop.map(p => p.map((x,i)=>x+offset(part)[i]))));
      break;
    case 'ring': loops=[circle(b.r),circle(inner(b)).reverse()]; break;
    case 'polygon': loops=[b.points.map(([x,z]) => [x,0,z])]; break;
    case 'box':
    case 'corridor': {
      const start = b.kind==='box' ? -l/2 : 0;
      loops=[[[-w,0,start],[w,0,start],[w,0,start+l],[-w,0,start+l]]];
      break;
    }
    case 'cone': loops=[[[0,0,0],...samples(n+1,i => arc(b.r,angle(b)*(i/n-.5)))]]; break;
    case 'capsule': {
      const m=Math.ceil(n/2);
      loops=[[-1,1].flatMap(s => samples(m+1,i => arc(b.r,Math.PI*(i/m-s/2),s*l/2)))];
      break;
    }
    case 'terrain': loops=[circle(b.r).map(([x,,z]) => [x,ground(b,x,z),z])]; break;
    default: loops=[circle(b.r)];
  }
  return loops.map(loop => loop.map(p => rotate(p,b.yaw)));
}

export function scaleBoundary(b,k) {
  const out = {...b};
  for (const key of ['r','height','inner','length','width']) if (key in b) out[key]*=k;
  if (b.points) out.points=b.points.map(p => p.map(v => v*k));
  if (b.parts) out.parts=b.parts.map(p => scaleBoundary(p,k));
  if (b.offset) out.offset=b.offset.map(v=>v*k);
  return out;
}
// Keep the runtime shape valid under the same schema used by restore. Even
// child dimensions must remain representable after compound shape motion.
function scaleAt(b,delta) {
  let low=.05, high=Math.min(8,40/radius(b));
  for (const q of [b,...(b.parts ?? [])]) {
    low=Math.max(low,.1/q.r);
    high=Math.min(high,20/q.r);
    if (q.inner!=null) low=Math.max(low,.0001/(q.r-q.inner));
    if (q.offset) high=Math.min(high,40/Math.max(...q.offset.map(Math.abs)));
    for (const key of ['width','length','height']) if (key in q) {
      high=Math.min(high,80/q[key]);
      low=Math.max(low,.01/q[key]);
    }
    if (q.points) {
      const n=q.points.length;
      for (let i=0;i<n;i++) {
        const area=Math.abs(side(q.points[i],q.points[(i+1)%n],q.points[(i+2)%n]));
        low=Math.max(low,Math.sqrt(EPS/area));
      }
    }
  }
  return clamp(1+delta/b.r, Math.min(1,low+EPS), Math.max(1,high-EPS));
}

export function advanceBoundary(instance, ageTicks, positionsById={}) {
  const b=instance.definition?.boundary ?? instance.boundary;
  let origin=instance.origin, boundary=b;
  const amount=(b.rate ?? 1)*ageTicks/60;
  switch (b.motion) {
    case 'rotate': boundary={...b,yaw:((b.yaw ?? 0)+amount)%TAU}; break;
    case 'expand':
    case 'contract': {
      const delta=Math.abs(amount)*(b.motion==='expand'?1:-1);
      boundary=scaleBoundary(b,scaleAt(b,delta));
      break;
    }
    case 'follow': {
      const ids=b.followIds ?? [instance.followId ?? b.followId ?? instance.ownerId];
      const positions=ids.map(id => positionsById instanceof Map ? positionsById.get(id) : positionsById[id]);
      if (positions.every(point)) origin=[0,1,2].map(i=>positions.reduce((s,p)=>s+p[i],0)/positions.length);
      break;
    }
  }
  return {origin,boundary};
}

function ground(b,x,z) {
  return b.slope ? x*b.slope[0]+z*b.slope[1] : 0;
}
function polygonMargin(points,x,z) {
  let inside=false, closest=Infinity;
  for (let i=0; i<points.length; i++) {
    const [u,v]=points[i], [a,c]=points[(i+1)%points.length];
    const dx=a-u, dz=c-v;
    if ((v>z)!==(c>z) && x<u+(z-v)*dx/dz) inside=!inside;
    const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
    closest=Math.min(closest,Math.hypot(x-u-t*dx,z-v-t*dz));
  }
  return inside ? closest : -closest;
}

// Intersection uses the smallest inward face distance. A union takes the largest.
function margin(b,p) {
  const [x,y,z]=p;
  const vertical=(b.height ?? 2*b.r)/2;
  if (b.kind==='composite') return Math.max(...b.parts.map(q=>margin(q,local(p,offset(q),q))));
  if (b.kind==='sphere') return b.r-Math.hypot(x,y,z);
  if (b.kind==='hemisphere') return Math.min(y,b.r-Math.hypot(x,y,z));
  if (b.kind==='capsule') return b.r-Math.hypot(x,y,Math.max(0,Math.abs(z)-length(b)/2));
  if (b.kind==='terrain') return Math.min(b.r-Math.hypot(x,z),
    (vertical-Math.abs(y-ground(b,x,z)))/Math.hypot(1,...(b.slope ?? [])));
  const cap=vertical-Math.abs(y);
  switch (b.kind) {
    case 'box': return Math.min(cap,width(b)/2-Math.abs(x),length(b)/2-Math.abs(z));
    case 'corridor': return Math.min(cap,width(b)/2-Math.abs(x),z,length(b)-z);
    case 'polygon': return Math.min(cap,polygonMargin(b.points,x,z));
    case 'cone': return Math.min(cap,b.r-Math.hypot(x,z),z*Math.sin(angle(b)/2)-Math.abs(x)*Math.cos(angle(b)/2));
    case 'ring': return Math.min(cap,b.r-Math.hypot(x,z),Math.hypot(x,z)-inner(b));
    case 'cylinder': return Math.min(cap,b.r-Math.hypot(x,z));
    default: throw new TypeError('invalid boundary kind');
  }
}

export function classify(instance,p) {
  if (!point(p)) return 'exterior';
  const b=instance.boundary, m=margin(b,local(p,instance.origin,b));
  if (Math.abs(m)<=EPS) return 'surface';
  if (Math.abs(m)<=(b.thickness ?? 0)) return 'transition';
  return m>0 ? 'interior' : 'exterior';
}
export function contains(instance,p) {
  return point(p) && margin(instance.boundary,local(p,instance.origin,instance.boundary)) >= -EPS;
}

// A closed piecewise planar/quadric solid can only be entered at a face.
// Test exact line/face intersections against the other constraints. This also
// catches tangencies and very thin annuli even when both endpoints lie outside.
function sweep(b,a,c) {
  if (b.kind==='composite') return b.parts.some(q=>sweep(q,local(a,offset(q),q),local(c,offset(q),q)));
  if (margin(b,a)>=-EPS || margin(b,c)>=-EPS) return true;
  const hit=t=>t>=0 && t<=1 && margin(b,interpolate(a,c,t))>=-EPS;
  function plane(u,v,d) { return u!==v && hit((d-u)/(v-u)); }
  function pair(u,v,d) { return plane(u,v,d) || plane(u,v,-d); }
  function quadric(u,v,r) {
    const d=subtract(v,u);
    const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
    const norm=dot(d,d);
    if (!norm) return false;
    const t=-dot(u,d)/norm;
    const nearest=interpolate(u,v,t), delta=r*r-dot(nearest,nearest);
    if (delta < -EPS) return false;
    const root=Math.sqrt(Math.max(delta,0)/norm);
    return hit(t-root) || hit(t+root);
  }
  const [x,y,z]=a, [X,Y,Z]=c, l=length(b);
  if (b.kind==='sphere' || b.kind==='hemisphere')
    return quadric(a,c,b.r) || (b.kind==='hemisphere' && plane(y,Y,0));
  if (b.kind==='capsule') return quadric([x,y,0],[X,Y,0],b.r) ||
    [-l/2,l/2].some(k=>quadric([x,y,z-k],[X,Y,Z-k],b.r));
  const h=(b.height ?? 2*b.r)/2;
  if (pair(y-ground(b,x,z),Y-ground(b,X,Z),h)) return true;
  if (b.kind==='box') return pair(x,X,width(b)/2) || pair(z,Z,l/2);
  if (b.kind==='corridor') return pair(x,X,width(b)/2) || plane(z,Z,0) || plane(z,Z,l);
  if (b.kind==='polygon') return b.points.some((p,i)=>{
    const q=b.points[(i+1)%b.points.length];
    return plane(side(p,q,[x,z]),side(p,q,[X,Z]),0);
  });
  if (quadric([x,0,z],[X,0,Z],b.r)) return true;
  if (b.kind==='ring') return quadric([x,0,z],[X,0,Z],inner(b));
  if (b.kind==='cone') {
    const s=Math.sin(angle(b)/2), k=Math.cos(angle(b)/2);
    return plane(z*s-x*k,Z*s-X*k,0) || plane(z*s+x*k,Z*s+X*k,0);
  }
  return false;
}

// For rotating shapes, bound travel in the local frame by translation plus
// arc length. Subdivide only intervals that can touch a face. Ambiguous
// grazing contacts at the work limit count as contact (conservative).
function rotatingSweep(b,a,c,start,turn) {
  let work=128;
  const speed=Math.hypot(...subtract(c,a))+Math.abs(turn)*Math.max(Math.hypot(...a),Math.hypot(...c));
  function visit(l,r) {
    const mid=(l+r)/2;
    const m=margin(b,rotate(interpolate(a,c,mid),-start-turn*mid));
    if (m>=-EPS) return true;
    if (m+speed*(r-l)/2 < -EPS) return false;
    if (--work<=0 || r-l<1e-12) return true;
    return visit(l,mid) || visit(mid,r);
  }
  return visit(0,1);
}

export function crosses(instance,from,to) {
  if (!point(from) || !point(to)) return false;
  const b=instance.boundary, prev=instance.previousBoundary ?? b;
  const a=subtract(from,instance.previousOrigin ?? instance.origin), c=subtract(to,instance.origin);
  const start=prev.yaw ?? 0, diff=(b.yaw ?? 0)-start;
  if (diff) return rotatingSweep(b,a,c,start,Math.atan2(Math.sin(diff),Math.cos(diff)));
  // Linear positive scale maps a line to the same line with a different parameter.
  return sweep(b,rotate(a.map(x=>x*b.r/prev.r),-start),rotate(c,-start));
}

const distanceXZ=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export class DomainIndex {
  // A diameter of 80 occupies <=11 cells at this resolution. Longer travel
  // gets a second, swept hash with an explicit overflow path for jumps.
  constructor() {
    this.live=new SpatialHash(8);
    this.swept=new SpatialHash(8);
    this.byId=new Map();
    this.jumps=new Set();
  }
  rebuild(instances) {
    this.live.clear();
    this.swept.clear();
    this.byId.clear();
    this.jumps.clear();
    for (const d of instances) {
      const {id,origin:o}=d, prev=d.previousOrigin ?? o;
      const r=radius(d.boundary);
      this.byId.set(id,d);
      this.live.insert(id,{x:o[0],z:o[2],r});
      const travel=Math.max(r,d.previousBoundary ? radius(d.previousBoundary) : r)+distanceXZ(prev,o)/2;
      if (travel>40) this.jumps.add(id);
      else this.swept.insert(id,{x:(o[0]+prev[0])/2,z:(o[2]+prev[2])/2,r:travel});
    }
  }
  query(p,previous=p) {
    if (!point(p) || !point(previous)) return [];
    const span=distanceXZ(p,previous);
    if (span>128) return [...this.byId.keys()].sort().map(id=>this.byId.get(id));
    const ids=new Set(this.swept.near((p[0]+previous[0])/2,(p[2]+previous[2])/2,span/2+EPS));
    for (const id of this.jumps) ids.add(id);
    return [...ids].sort().map(id=>this.byId.get(id));
  }
  overlaps(instance) {
    const r=radius(instance.boundary), o=instance.origin;
    return this.live.near(o[0],o[2],r+EPS).filter(id=>id!==instance.id)
      .map(id=>this.byId.get(id)).filter(d=>distanceXZ(d.origin,o)<=r+radius(d.boundary)+EPS);
  }
}
