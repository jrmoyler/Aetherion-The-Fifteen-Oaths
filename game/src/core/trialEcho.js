// Client-only echoes are cosmetic. Only the simulation can award a medal.
// Bound each run and keep the local trace separate from cloud saves.
export function echoKey(hero, n) {
  return 'aeth.echo.1.'+JSON.stringify([hero?.oath,hero?.cls,hero?.name,n]);
}
export function readEcho(storage, key, best) {
  try {
    const r=JSON.parse(storage.getItem(key));
    if(!best || r?.best!==best || !Array.isArray(r.samples) || r.samples.length<2 || r.samples.length>1200)return null;
    let prev=-1;
    for(const sample of r.samples){
      if(!Array.isArray(sample) || sample.length!==4 || !sample.every(Number.isFinite) ||
        sample[0]<=prev || sample[0]>best+500 || sample.some(v=>Math.abs(v)>1e6))return null;
      prev=sample[0];
    }
    return r.samples;
  }catch{return null;}
}
export function addSample(samples,ms,p){
  if(ms<0 || samples.length>=1200 || ms-(samples.at(-1)?.[0]??-125)<125)return;
  samples.push([Math.round(ms),p.x,p.y,p.z]);
}
export function sampleEcho(samples,ms){
  if(!samples?.length || ms<samples[0][0] || ms>samples.at(-1)[0])return null;
  let lo=0,hi=samples.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(samples[mid][0]<=ms)lo=mid;else hi=mid;
  }
  const a=samples[lo],b=samples[hi],f=(ms-a[0])/(b[0]-a[0]||1);
  return {x:a[1]+(b[1]-a[1])*f,y:a[2]+(b[2]-a[2])*f,z:a[3]+(b[3]-a[3])*f};
}
