// Local X is across the avenue. Depth runs away from the entrance along -Z.
// The Lantern Mycelium takes the west branch to avoid an existing camp.
import { DISTRICTS } from './districts.js';
// Survey offsets for four lots in metres. Keep the square plan in the two
// monumental precincts. Other streets widen into courts or stagger their bays.
const plans=[
  [0,0,0,0], [-.7,-.7,1.3,1.3], [1.3,1.3,-.64,-.64], [.17,1.27,.17,1.27],
  [1.17,-.49,-.49,1.17], [1.33,.55,1.33,.55], [.65,.65,.65,.65], [-.65,1.38,1.38,-.65]
];
const planBySite=[1,2,5,6,4,7,3,2,0,0,3,1,4,6,2,5,6,1,3,7,1,4,0,1,6,4,3,0,2,7,5,0];
export const wards = DISTRICTS.map(site=>{
  const {x,z,from,n}=site;
  const gateYaw=Math.atan2(from[0]-x,from[1]-z);
  const yaw=gateYaw+(n===23 ? .88 : 0);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const origin={x:x+10*(s-Math.sin(gateYaw)),z:z+10*(c-Math.cos(gateYaw))};
  function world(u,d) { return {x:origin.x+c*u-s*d,z:origin.z-s*u-c*d}; }
  function path(d) {
    return d<10 ? {x:x-d*Math.sin(gateYaw),z:z-d*Math.cos(gateYaw)} : world(0,d);
  }
  function local(p) { return [c*(p.x-origin.x)-s*(p.z-origin.z),-s*(p.x-origin.x)-c*(p.z-origin.z)]; }
  const offsets=plans[planBySite[n-1]];
  const halls=offsets.map((offset,i)=>[(i%2?1:-1)*(14+offset),(i<2?18:34)+Math.max(0,offset)]);
  const rooms=halls.map(([u,d],i)=>({...world(u-Math.sign(u)*1.45,d),i}));
  return {site,origin,path,yaw,c,s,world,local,halls,rooms};
});
const cells=new Map();
const key=(x,z)=>Math.floor(x/128)*128+Math.floor(z/128);
for(const ward of wards){
  const {x,z}=ward.world(0,32);
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
    const k=key(x+i*128,z+j*128);
    if(!cells.has(k)) cells.set(k,[]);
    cells.get(k).push(ward);
  }
}

// 20 m feather at the edge of a surveyed terrace. No change to the sea
// level, route graph, sanctuary or player coordinates.
export function terrace(x,z,h) {
  const candidates=cells.get(key(x,z));
  if(candidates) for(const {site,origin,c,s} of candidates){
    const a=x-origin.x,b=z-origin.z;
    const d=-s*a-c*b,u=Math.abs(c*a-s*b);
    const edge=Math.max((u-24)/20,(d-63)/20,(7-d)/11);
    if(edge>=1) continue;
    if(edge<=0) return site.y;
    return site.y+(h-site.y)*edge*edge*(3-2*edge);
  }
  return h;
}
export function inWard(x,z){
  const candidates=cells.get(key(x,z));
  if(candidates) for(const {site,origin,c,s} of candidates){
    const a=x-origin.x,b=z-origin.z,d=-s*a-c*b;
    if(d>=4 && d<=66 && Math.abs(c*a-s*b)<25) return true;
  }
  return false;
}
export function atHall(p,n){
  return wards[n-1].rooms.findIndex(q=>(q.x-p.x)**2+(q.z-p.z)**2<=2.35**2);
}

// The room order follows the same rotation as the furniture. All four trades
// are available on every road, in different positions as the town changes.
export const trades=['Scriptorium','Machinist','Supper room','Apothecary'];
export const tradeAt=(n,i)=>(n+i-1)%4;
export const tasks=['Copy the delivery seal','Calibrate the bearing','Serve the late shift','Prepare a field dressing'];
export const positions=['First left','First right','Second left','Second right'];
