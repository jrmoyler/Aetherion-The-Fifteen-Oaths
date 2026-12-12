import { NODES } from './nodes.js';

const fragmentSpec = {family:'Component',label:'Subgraph',unit:'fragment',description:'Reusable subgraph'};
const specOf = type=>type==='fragment'?fragmentSpec:NODES[type];
const W = 178, H = 92, gap = 54;
const clamp = v => Math.min(2, Math.max(.09, v));
const seq = (from, to) => ({ from, to, out:'next', in:'exec' });

export function blankLayout() {
  return { x:36, y:38, z:1, positions:{}, groups:[] };
}

// Small independent operations let toolbar and keyboard use the same transactions.
export function fragment(graph, selected) {
  const has = id => selected.has(id);
  return structuredClone({
    nodes:graph.nodes.filter(n => has(n.id)),
    edges:graph.edges.filter(e => has(e.from) && has(e.to))
  });
}

export function insert(graph, block) {
  const ids = new Map();
  let serial = 0;
  for (const node of block.nodes) {
    let id;
    do id = 'op' + (++serial); while (graph.nodes.some(n => n.id === id));
    ids.set(node.id, id);
    graph.nodes.push({...node,id});
  }
  const edges = block.edges.map(e => ({ ...e, from:ids.get(e.from), to:ids.get(e.to) }));
  const entry = [...ids.values()].filter(id => !edges.some(e => e.to === id && e.in === 'exec'));
  const exit = [...ids.values()].filter(id => !edges.some(e => e.from === id && e.out === 'next'));
  const end = graph.nodes.find(n => n.type === 'output' && ![...ids.values()].includes(n.id));
  const link = graph.edges.find(e => e.to === end?.id && e.in === 'exec');
  if (entry.length === 1 && exit.length === 1 && link) {
    link.to = entry[0];
    edges.push(seq(exit[0], end.id));
  }
  graph.edges.push(...edges);
  return new Set(ids.values());
}

export function erase(graph, layout, selected) {
  for (const id of selected) {
    const a = graph.edges.filter(e => e.to === id && e.in === 'exec');
    const b = graph.edges.filter(e => e.from === id && e.out === 'next');
    graph.edges = graph.edges.filter(e => e.from !== id && e.to !== id);
    if (a.length === 1 && b.length === 1) graph.edges.push(seq(a[0].from, b[0].to));
    delete layout.positions[id];
  }
  graph.nodes = graph.nodes.filter(n => !selected.has(n.id));
  for (const group of layout.groups) group.ids = group.ids.filter(id => !selected.has(id));
  layout.groups = layout.groups.filter(g => g.ids.length > 1);
}

export function createBoard(host, api) {
  const canvas = host.querySelector('canvas'), layer = host.querySelector('.df-nodes');
  const box = host.querySelector('.df-box'), scale = host.querySelector('output');
  const ctx = canvas.getContext('2d');
  const { state, change, notify, inspect } = api;
  let drag, pending, clip, selectMode = false, multiMode = false;
  const point = (e) => {
    const r = host.getBoundingClientRect();
    return { x:e.clientX-r.left, y:e.clientY-r.top };
  };
  const world = (p, l=state.layout) => ({x:(p.x-l.x)/l.z,y:(p.y-l.y)/l.z});
  const groupOf = id => state.layout.groups.find(g => g.ids.includes(id));
  const shown = id => {
    const g = groupOf(id);
    return g?.collapsed ? g.ids[0] : id;
  };
  function arrange() {
    // Follow the execution wire, then put any disconnected components last.
    const {graph,layout} = state, order = new Set();
    const visit = id => {
      if (order.has(id)) return;
      order.add(id);
      for (const edge of graph.edges) if (edge.from === id && edge.out === 'next') visit(edge.to);
    };
    for (const n of graph.nodes) if (!graph.edges.some(e => e.to === n.id && e.in === 'exec')) visit(n.id);
    for (const n of graph.nodes) visit(n.id);
    const cols = Math.max(2,Math.min(5,Math.floor((host.clientWidth||780)/(W+gap))));
    let i=0;
    for (const id of order) {
      const row = Math.floor(i/cols);
      layout.positions[id] = {x:(i%cols)*(W+gap),y:row*(H+gap)};
      i++;
    }
  }

  function fit(focus=false) {
    if (!host.clientWidth) return;
    const {layout:l,graph,selected} = state;
    const pts = graph.nodes.filter(n => !focus || selected.has(n.id)).map(n => l.positions[shown(n.id)]).filter(Boolean);
    if (!pts.length) return;
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    const w = Math.max(...xs)-x+W, h = Math.max(...ys)-y+H;
    l.z = clamp(Math.min(focus?1.4:1.1,(host.clientWidth-54)/w,(host.clientHeight-68)/h));
    l.x = (host.clientWidth-w*l.z)/2-x*l.z;
    l.y = (host.clientHeight-h*l.z)/2-y*l.z;
    paint();
  }

  function zoom(factor,p={x:host.clientWidth/2,y:host.clientHeight/2}) {
    const l = state.layout, q=world(p);
    l.z=clamp(l.z*factor);
    l.x=p.x-q.x*l.z;
    l.y=p.y-q.y*l.z;
    paint();
  }

  function paint() {
    const {layout:l,graph} = state;
    layer.style.transform = 'translate('+l.x+'px,'+l.y+'px) scale('+l.z+')';
    host.style.backgroundPosition = l.x+'px '+l.y+'px';
    scale.textContent = Math.round(l.z*100)+'% · '+graph.nodes.length+' nodes';
    const dpr = Math.min(devicePixelRatio,2), w=host.clientWidth, h=host.clientHeight;
    if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.translate(l.x,l.y);ctx.scale(l.z,l.z);
    ctx.lineWidth=2;ctx.lineCap='round';
    for (const e of graph.edges) {
      const a=shown(e.from), b=shown(e.to);
      const p=l.positions[a],q=l.positions[b];
      if (!p||!q||a===b) continue;
      const data=e.out==='value', offset=data?69:31;
      const x=p.x+W,y=p.y+offset,u=q.x,v=q.y+offset;
      ctx.strokeStyle=data?'#d4a843':state.selected.has(e.from)||state.selected.has(e.to)?'#42e8c9':'#509aa5';
      ctx.setLineDash(data?[6,4]:[]);
      ctx.beginPath();ctx.moveTo(x,y);
      if (u>x) ctx.bezierCurveTo((x+u)/2,y,(x+u)/2,v,u,v);
      else {
        const mid=v===y ? p.y-20 : (p.y+q.y+H)/2;
        ctx.bezierCurveTo(x+32,y,x+32,mid,x+12,mid);
        ctx.lineTo(u-12,mid);ctx.bezierCurveTo(u-32,mid,u-32,v,u,v);
      }
      ctx.stroke();
    }
  }

  function wire(id,port) {
    const data = port==='valueOut'||port==='valueIn';
    if (port==='next'||port==='valueOut') {
      pending = {from:id,out:data?'value':'next'};
      notify('Connect to a '+(data?'gold data':'teal execution')+' input. Escape cancels.');
    } else if (pending) {
      const edge = {...pending,to:id,in:data?'value':'exec'};
      const type = key => state.graph.nodes.find(n=>n.id===key)?.type;
      if (id===edge.from || (edge.out==='value')!==data ||
          (data && specOf(type(id)).unit!==specOf(type(edge.from)).unit)) {
        notify('Incompatible ports. Pick a matching input.',true);
        return;
      }
      const occupied=state.graph.edges.some(e => e.to===id&&e.in===edge.in&&(data||e.from===edge.from));
      if (occupied) return notify('Disconnect the occupied port in Properties first.',true);
      pending=null;
      change(()=>state.graph.edges.push(edge));
    } else {
      notify('Select the right output of a source node first.');
    }
    render();
  }

  function select(id,multi=false) {
    const g=groupOf(id),ids=g?.collapsed?g.ids:[id];
    if (!multi) state.selected.clear();
    const erase=multi&&state.selected.has(id);
    for (const key of ids) if (erase) state.selected.delete(key); else state.selected.add(key);
    inspect();
  }

  function render() {
    const {graph,layout,selected,errorId} = state;
    const elements = [];
    if (graph.nodes.some(n=>!Object.hasOwn(layout.positions,n.id))) arrange();
    for (const n of graph.nodes) {
      if (shown(n.id)!==n.id) continue;
      const p = layout.positions[n.id], def=specOf(n.type), g=groupOf(n.id);
      const card = document.createElement('div');
      card.className='df-node';
      card.dataset.id=n.id;
      card.style.left=p.x+'px';card.style.top=p.y+'px';
      card.classList.toggle('df-picked', selected.has(n.id));
      card.classList.toggle('df-invalid', errorId===n.id);
      const face = document.createElement('button');
      face.className='df-face';
      face.innerHTML='<small></small><strong></strong><span></span>';
      face.children[0].textContent=g?.name||def.family;
      face.children[1].textContent=g?.collapsed ? g.ids.length+' grouped nodes' : def.label;
      face.children[2].textContent=g?.collapsed ? 'Expand in Properties' : String(n.ref??n.value??'—')+(typeof n.value==='number'?' '+def.unit:'');
      face.title=def.description||def.label;
      face.setAttribute('aria-pressed',selected.has(n.id));
      face.onclick=e=>{if (!e.detail) { select(n.id,e.shiftKey||multiMode);render(); focusButton(n.id); }};
      card.append(face);
      if (!g?.collapsed) for (const port of ['exec','next','valueIn','valueOut']) {
        if(n.type==='fragment'&&port.startsWith('value'))continue;
        const button=document.createElement('button');
        button.className='df-port '+port;
        button.title=def.label+' · '+({exec:'Execution input',next:'Execution output',valueIn:'Data input',valueOut:'Data output'})[port];
        button.setAttribute('aria-label',button.title);
        button.onclick=()=>wire(n.id,port);
        if(port==='next'&&n.type==='output')continue;
        if (pending?.from===n.id && ((port==='valueOut'&&pending.out==='value')||port===pending.out)) button.classList.add('df-live');
        card.append(button);
      }
      elements.push(card);
    }
    layer.replaceChildren(...elements);
    paint();
  }
  function focusButton(id) {
    [...layer.children].find(el=>el.dataset.id===id)?.firstChild.focus({preventScroll:true});
  }
  host.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.13:1/1.13,point(e));};
  host.onpointerdown=e=>{
    if (drag || e.button!==0 || e.target.closest('.df-port')) return;
    const id=e.target.closest('.df-node')?.dataset.id,p=point(e);
    const additive=e.shiftKey||e.ctrlKey||e.metaKey||multiMode;
    if (id && (!state.selected.has(id)||additive)) select(id,additive);
    host.setPointerCapture(e.pointerId);
    host.focus({preventScroll:true});
    drag={id,additive,p,box:!id&&(selectMode||e.shiftKey),before:structuredClone(state.layout),key:e.pointerId};
    render();
  };
  host.onpointermove=e=>{
    if (!drag||drag.key!==e.pointerId) return;
    const {p,id,before,box:boxing}=drag, q=point(e), dx=q.x-p.x,dy=q.y-p.y;
    if (Math.hypot(dx,dy)<3&&!drag.moved) return;
    drag.moved=true;
    if (id) {
      for (const key of state.selected) {
        const a=before.positions[key];
        state.layout.positions[key]={x:a.x+dx/before.z,y:a.y+dy/before.z};
      }
      for (const card of layer.children) {
        const pos=state.layout.positions[card.dataset.id];
        card.style.left=pos.x+'px';card.style.top=pos.y+'px';
      }
    } else if (boxing) {
      Object.assign(box.style,{display:'block',left:Math.min(q.x,p.x)+'px',top:Math.min(q.y,p.y)+'px',width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'});
    } else {
      state.layout.x=before.x+dx;state.layout.y=before.y+dy;
    }
    paint();
  };
  host.onpointerup=e=>{
    if (!drag||drag.key!==e.pointerId) return;
    const {p,id,moved,before,box:boxing,additive}=drag;
    drag=null;box.style.display='none';
    if (id&&moved) {
      const after=state.layout;
      state.layout=before;change(()=>state.layout=after,false);
    } else if (!id&&boxing) {
      const a=world(p),b=world(point(e));
      if (!additive) state.selected.clear();
      for (const n of state.graph.nodes) {
        const {x,y}=state.layout.positions[shown(n.id)];
        if (x+W>=Math.min(a.x,b.x)&&x<=Math.max(a.x,b.x)&&y+H>=Math.min(a.y,b.y)&&y<=Math.max(a.y,b.y)) state.selected.add(n.id);
      }
      inspect();render();
    } else if (!moved&&!additive) {
      if (id) select(id);else {state.selected.clear(); inspect();}
      render();
    }
  };
  host.onlostpointercapture=()=>{
    if (drag) {state.layout=drag.before;drag=null;box.style.display='none';render();}
  };
  const observer=new ResizeObserver(paint);
  observer.observe(host);
  function paste(block=clip) {
    if (!block) return notify('Copy a selection first.');
    change(()=>{
      state.selected=insert(state.graph,block);
      arrange();
    });
    fit(true);
  }
  return {
    paint, render, arrange, fit, zoom, paste,
    reset:()=>{clip=pending=null;},
    cancel:()=>{const active=!!pending;pending=null;render();return active;},
    box:()=>selectMode=!selectMode, multi:()=>multiMode=!multiMode,
    copy:()=>{if (state.selected.size) {clip=fragment(state.graph,state.selected);notify(clip.nodes.length+' nodes copied.');}},
    duplicate:()=>{if (state.selected.size) paste(fragment(state.graph,state.selected));},
    remove:()=>{if(state.selected.size)change(()=>{erase(state.graph,state.layout,state.selected);state.selected.clear();});},
    group:()=>{
      if(state.selected.size<2) return notify('Shift-select two or more nodes.');
      const name=prompt('Group name','Group '+(state.layout.groups.length+1))?.trim();
      if (!name) return;
      change(()=>{
        state.layout.groups=state.layout.groups.filter(g=>!g.ids.some(id=>state.selected.has(id)));
        state.layout.groups.push({name:name.slice(0,40),ids:[...state.selected],collapsed:false});
      },false);
    },
    dispose:()=>observer.disconnect()
  };
}
