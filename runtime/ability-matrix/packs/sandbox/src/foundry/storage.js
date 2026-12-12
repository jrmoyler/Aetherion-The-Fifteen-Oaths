import { canonical, SCHEMA, compile } from './compiler.js';

const PREFIX='demiurge/project@1/';
const key=id=>{
  if(!/^[a-z0-9-]{1,64}$/i.test(id)) throw Error('Invalid project key');
  return PREFIX+id;
};
function read(id){
  const raw=localStorage.getItem(key(id));
  if(!raw)throw Error('Unknown project');
  const p=JSON.parse(raw);
  if(p.id!==id||p.schema!==1||!p.revisions?.length) throw Error('Unreadable revision history');
  return p;
}
function write(p){
  try{
    // Single-key writes are atomic on quota failure. No automatic pruning.
    localStorage.setItem(key(p.id),JSON.stringify(p));
  }catch(error){
    throw Error('Save failed. Export a copy before closing. '+error.message);
  }
}
export function save(graph,layout={},id,expected){
  if(graph?.schema!==SCHEMA||!Array.isArray(graph.nodes)||!Array.isArray(graph.edges))throw Error('Unknown project format');
  const snapshot=JSON.parse(canonical({graph,layout},262144));
  const p=id?read(id):{id:crypto.randomUUID(),schema:1,revisions:[]};
  if(!id&&localStorage.getItem(key(p.id)))throw Error('Project id collision');
  if(p.deleted)throw Error('Restore project first');
  const last=p.revisions[0];
  if(expected!=null&&last?.time!==expected)throw Error('Newer revision exists. Save as a copy.');
  const time=Math.max(Date.now(),(last?.time??0)+1);
  p.revisions.unshift({...snapshot,time});
  p.name=String(graph.nodes.find(n=>n?.type==='name')?.value||'Untitled');
  write(p);return p.id;
}
export function list(deleted=false){
  const out=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(!k?.startsWith(PREFIX))continue;
    const p=read(k.slice(PREFIX.length));
    if(!!p.deleted===deleted)out.push({id:p.id,name:p.name,time:p.revisions[0].time});
  }
  return out.sort((a,b)=>b.time-a.time);
}
export function history(id){return read(id).revisions}
export function remove(id){write({...read(id),deleted:true})}
export function restore(id){write({...read(id),deleted:false})}
export function revert(id,time){
  const revisions=history(id),v=revisions.find(r=>r.time===time);
  if(!v)throw Error('Unknown revision');
  return save(v.graph,v.layout,id,revisions[0].time);
}

// Separate project transport from runtime packages. Recompile on both sides
// and allow only bounded editor coordinates, group names and graph data.
export const PROJECT='ability-matrix/foundry-project@1';
export function projectCopy(graph,layout) {
  const fresh=JSON.parse(canonical({graph,layout},262144));
  compile(fresh.graph);
  const ids=new Set(fresh.graph.nodes.map(n=>n.id));
  const position=p=>[p?.x,p?.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6);
  const l=fresh.layout;
  if(!position(l)||!Number.isFinite(l.z)||l.z<.09||l.z>2||!Array.isArray(l.groups)||l.groups.length>192)
    throw Error('Invalid editor layout');
  const positions={};
  for(const id of ids){
    const p=l.positions?.[id];
    if(!position(p))throw Error('Missing graph position');
    positions[id]={x:p.x,y:p.y};
  }
  const grouped=new Set();
  const groups=l.groups.map(g=>{
    if(typeof g.name!=='string'||g.name.length>40||!Array.isArray(g.ids)||!g.ids.length)throw Error('Invalid group');
    for(const id of g.ids){
      if(!ids.has(id)||grouped.has(id))throw Error('Invalid group member');
      grouped.add(id);
    }
    return {name:g.name,ids:g.ids,collapsed:g.collapsed===true};
  });
  return {schema:PROJECT,graph:fresh.graph,layout:{x:l.x,y:l.y,z:l.z,positions,groups}};
}
