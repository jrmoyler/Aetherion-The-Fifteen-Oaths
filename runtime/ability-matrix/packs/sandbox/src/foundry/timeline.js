// Absolute simulation ticks. Tracks affect the observer only.
export const TRACKS=Object.freeze(['scale','glow','opacity']);
export function normalizeTimeline(tracks) {
  if(!tracks||typeof tracks!=='object'||Array.isArray(tracks))throw Error('Expected timeline tracks');
  const result={};
  for(const [name,keys] of Object.entries(tracks)){
    if(!TRACKS.includes(name)||!Array.isArray(keys)||keys.length>32)throw Error('Unknown track or more than 32 keys');
    const seen=new Set();
    for(const pair of keys){
      if(!Array.isArray(pair)||pair.length!==2)throw Error('Expected tick and value');
      const [tick,value]=pair;
      if(!Number.isInteger(tick)||tick<0||tick>900||seen.has(tick)||!Number.isFinite(value)||
        value<0||value>(name==='opacity'?1:2))throw Error('Invalid or duplicate '+name+' keyframe');
      seen.add(tick);
    }
    if(keys.length)result[name]=[...keys].sort((a,b)=>a[0]-b[0]);
  }
  return result;
}
export function sampleTrack(keys,tick) {
  if(!keys?.length)return 1;
  const i=keys.findIndex(([time])=>time>=tick);
  if(i<0)return keys.at(-1)[1];
  if(!i)return keys[0][1];
  const [a,x]=keys[i-1],[b,y]=keys[i];
  return x+(y-x)*(tick-a)/(b-a);
}
