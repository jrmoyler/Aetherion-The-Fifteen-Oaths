import {TRACKS} from './timeline.js';
import { NODES } from './nodes.js';
import { compile, makeGraph } from './compiler.js';
import { BLUEPRINTS, PRESETS, generate, ROLES, variant, regenerate } from './content.js';
import { LEGACY } from './legacy.js';
import { simulate, SCENARIOS } from './runtime.js';
import { mountPreview } from './preview.js';
import { save, list, history, remove, restore, PROJECT, projectCopy } from './storage.js';
import { pack, unpack, submitReview } from './package.js';
import { blankLayout, createBoard, fragment } from './editorGraph.js';
import { score, refine, QUALITY_BAR } from './quality.js';
import { publish } from './creations.js';
import './editor.css';

function el(tag, text, className='') {
  const node=document.createElement(tag);
  if(text!=null) node.textContent=text;
  if(className) node.className=className;
  return node;
}
const show = value => el('pre', JSON.stringify(value,null,2));
const find = (graph,type) => graph.nodes.find(n=>n.type===type)?.value;
const format = time => new Date(time).toLocaleString();
function download(value,filename) {
  const link=el('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));
  link.download=filename+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
function combo(label, choices) {
  const input=el('select');input.setAttribute('aria-label',label);
  for (const v of choices) input.add(new Option(v??'None',String(v??'')));
  return input;
}
function field(label,input) {
  const wrap=el('label',label);
  wrap.append(input);
  return wrap;
}
function scalar(type,value) {
  const spec=NODES[type],input=spec.options?combo(spec.label,spec.options):el('input');
  if (spec.options) input.value=value??'';
  else if (typeof spec.default==='boolean') { input.type='checkbox'; input.checked=value; }
  else if (typeof spec.default==='number') Object.assign(input,{type:'number',value,min:spec.min,max:spec.max,step:spec.integer?1:'any'});
  else Object.assign(input,{type:type==='color'?'color':'text',value,maxLength:256});
  input.setAttribute('aria-label',spec.label);
  return input;
}
function read(input) {
  if(input.type==='number') return input.valueAsNumber;
  if(input.type==='checkbox') return input.checked;
  if(input.tagName==='SELECT'&&!input.value) return null;
  return input.value;
}

export function openFoundry() {
  if (document.querySelector('dialog.df')) return;
  const root=el('dialog',null,'df');
  root.setAttribute('aria-label','Spell Foundry');
  root.dataset.pane='board';
  root.innerHTML=`
    <header>
      <div class="df-brand"><b aria-hidden="true"></b><div>Spell Foundry<small>Ability Matrix</small></div></div>
      <div class="df-title"><strong></strong><small></small></div>
      <button data-a="sources">Sources</button><button data-a="inspector">Inspector</button>
      <output class="df-quality" aria-live="polite" title="Quality against the castable standard. The spellbook only takes 8.5 and up."></output>
      <button data-a="save">Save</button><button data-a="export">Export</button>
      <button data-a="publish" class="df-teal">Add to spellbook</button>
      <button data-a="compile" class="df-gold">Compile</button><button data-a="close" aria-label="Close Foundry">Close</button>
    </header>
    <nav class="df-mobile"><button data-pane="source">Sources</button><button data-pane="board">Graph</button><button data-pane="inspect">Preview & edit</button></nav>
    <main>
      <section class="df-source">
        <nav><button data-src="Nodes">Nodes</button><button data-src="Projects">Projects</button><button data-src="Create">Create</button></nav>
        <div class="df-scroll df-library"></div>
      </section>
      <section class="df-work">
        <nav class="df-toolbar" aria-label="Graph commands"></nav>
        <div class="df-board" tabindex="0" role="region" aria-label="Ability graph. Drag to pan, Shift-drag to select, F to focus.">
          <canvas></canvas><div class="df-nodes"></div><div class="df-box"></div><output></output>
        </div>
        <section class="df-timeline">
          <nav><button data-a="play" class="df-teal">Play</button><button data-a="back" aria-label="Previous tick">−1</button><button data-a="step" aria-label="Next tick">+1</button><button data-a="loop" aria-pressed="false">Loop</button><button data-a="audio" aria-pressed="false">Audio</button><button data-a="timing">Timing</button><output></output></nav>
          <div class="df-rail"></div>
          <input aria-label="Simulation tick" type="range" min="0" max="1" value="0">
          <div class="df-event"></div>
        </section>
      </section>
      <section class="df-inspect">
        <div class="df-stage"></div>
        <div class="df-case"><button data-a="run" class="df-teal">Run</button></div>
        <div class="df-meters"></div>
        <nav><button data-tab="Properties">Properties</button><button data-tab="Timeline">Timeline</button><button data-tab="Visuals">Visuals</button><button data-tab="Quality">Quality</button><button data-tab="Balance">Balance</button><button data-tab="Lab">Lab</button><button data-tab="Trace">Trace</button></nav>
        <div class="df-scroll df-details"></div>
      </section>
    </main>
    <footer role="status"></footer>
  `;
  const $=q=>root.querySelector(q);
  const action=k=>$('[data-a="'+k+'"]');
  const lib=$('.df-library'),details=$('.df-details'),stage=$('.df-stage'),slider=$('.df-timeline input');
  const scenario=combo('Test scenario',SCENARIOS);
  $('.df-case').prepend(scenario);
  const seed=el('input');Object.assign(seed,{type:'number',min:0,max:4294967295,value:7,step:1});
  const state={graph:null,layout:blankLayout(),selected:new Set()};
  let tab='Properties',src='Nodes',project,revision,dirty=false,timer,compiled,report,preview,diagnostic,card;
  let tick=0,playing=false,loop=false,audio=false,frame,last,elapsed=0,comparison=null;
  const undo=[],redo=[],blocks=new Map();
  const compact=()=>matchMedia('(max-width: 920px), (max-height: 540px)').matches;
  function notify(text,problem=false) {
    $('footer').textContent=text;
    $('footer').classList.toggle('df-error',problem);
  }
  function guard(fn) {
    return (...args)=>{try{return fn(...args);}catch(error){notify(error.message,true);return false;}};
  }
  function btn(label,fn) {
    const button=el('button',label);button.onclick=guard(fn);return button;
  }
  function active(attr,key) {
    for (const b of root.querySelectorAll('[data-'+attr+']')) if(b.tagName==='BUTTON') b.setAttribute('aria-pressed',b.dataset[attr]===key);
  }
  function pane(key) {
    root.dataset.pane=key;active('pane',key);
    if (key==='board') requestAnimationFrame(()=>board.paint());
  }
  const board=createBoard($('.df-board'),{state,change,notify,inspect:()=>inspect('Properties')});
  const snapshot=()=>structuredClone({graph:state.graph,layout:state.layout,selected:state.selected});
  function change(fn,recompile=true) {
    const before=snapshot();
    try {fn();} catch(error){ Object.assign(state,before);notify(error.message,true);return; }
    undo.push(before);if(undo.length>50)undo.shift();
    redo.length=0;modified(recompile);
  }
  function rewind(from,to) {
    if(!from.length)return;
    to.push(snapshot());Object.assign(state,from.pop());modified();
  }
  function modified(recompile=true) {
    dirty=true;
    if(recompile) {build(false);if(src==='Nodes') lib.querySelector('input')?.oninput();}else {board.render();inspect();}
    title();
    clearTimeout(timer);
    timer=setTimeout(guard(()=>persist()),2000);
  }
  function title() {
    $('.df-title strong').textContent=find(state.graph,'name')||'Untitled';
    $('.df-title small').textContent=(dirty?'Unsaved':project?'Local':'Draft')+' · '+(compiled?compiled.hash.slice(0,10):'Invalid');
  }
  function persist(copy=false) {
    clearTimeout(timer);
    const id=save(state.graph,state.layout,copy?undefined:project,copy?undefined:revision);
    project=id;revision=history(id)[0].time;dirty=false;title();
    notify('Saved locally · '+format(revision));
    if(src==='Projects') sources();
  }
  function load(graph,id,layout,time) {
    if(dirty)persist();
    clearTimeout(timer);
    project=id;revision=time;dirty=false;undo.length=redo.length=0;comparison=null;
    state.graph=structuredClone(graph);state.layout=layout?.positions?structuredClone(layout):blankLayout();
    state.selected=new Set(state.graph.nodes.filter(n=>n.type==='damage').map(n=>n.id));
    if(!layout?.positions) board.arrange();
    board.reset();tab='Properties';pane('board');build(true);
    if(!layout?.positions) board.paint();
    title();
    if(src!=='Create') sources();
  }
  function stop() {playing=false;cancelAnimationFrame(frame);action('play').textContent='Play';}
  function seek(t) {
    if(!report)return;
    tick=Math.max(0,Math.min(+slider.max,Math.round(t)));
    slider.value=tick;preview?.seek(tick);
    $('.df-timeline output').textContent=tick+' / '+slider.max+' t';
    const latest=report.events.filter(e=>e.tick<=tick).slice(-2);
    $('.df-event').textContent=latest.map(e=>e.tick+' · '+e.type).join('    /    ')||'Awaiting activation';
    $('.df-rail').style.setProperty('--cursor',100*tick/Math.max(1,+slider.max)+'%');
  }
  function animate(time) {
    if(!playing)return;
    elapsed+=(time-last)*.03;last=time;
    if(elapsed>=1) {
      const next=tick+Math.floor(elapsed);elapsed%=1;
      seek(next);
      if(tick>=+slider.max){if(loop)seek(0);else return stop();}
    }
    frame=requestAnimationFrame(animate);
  }
  function play() {
    if(playing)return stop();
    if(!report)return;
    if(tick>=+slider.max)seek(0);
    last=performance.now();elapsed=0;playing=true;action('play').textContent='Pause';
    frame=requestAnimationFrame(animate);
  }
  function tracks() {
    const rail=$('.df-rail');
    rail.replaceChildren();slider.max=report?.ticks||1;
    for(const event of report?.events||[]) {
      const cue=btn('',()=>{stop();seek(event.tick);inspect('Trace');});
      cue.title=event.tick+' · '+event.type;cue.setAttribute('aria-label',cue.title);
      cue.style.left=(event.tick/+slider.max*100)+'%';
      cue.dataset.lane=/mutat|react|deposit/i.test(event.type)?'2':/heal|hit|damage|impact|status/i.test(event.type)?'1':'0';
      rail.append(cue);
    }
  }
  function run(c) {
    if(!seed.checkValidity()||!seed.value) throw Error('Use a whole seed from 0 to 4294967295.');
    return simulate(c,{seed:+seed.value,scenario:scenario.value});
  }
  function build(reset) {
    stop();preview?.dispose();preview=null;stage.replaceChildren();
    state.errorId=compiled=report=diagnostic=card=null;
    $('.df-timeline output').textContent=$('.df-event').textContent='';
    const metrics=$('.df-meters');metrics.replaceChildren();
    try {
      compiled=compile(state.graph);
      report=run(compiled);
      for (const key of ['damage','healing','hits','energy']) {
        const meter=el('div',key);meter.append(el('b',Number((+report[key]||0).toFixed(3))));metrics.append(meter);
      }
      preview=mountPreview(stage,compiled,report);if(audio)preview.audio(true);
      card=score(compiled);
      notify(compiled.warnings.join(' · ')||'Compiled · isolated simulation · 30 ticks/s');
    } catch(e) {
      state.errorId=e.nodeId;diagnostic=e.message;notify(diagnostic,true);
      stage.append(el('p',diagnostic));
    }
    tracks();
    if(report) seek(reset?Math.round(+slider.max*.35):tick);
    for(const key of ['play','step','back','audio']) action(key).disabled=!preview;
    quality();
    slider.disabled=!report;
    title();board.render();inspect();
  }

  // Quality against the castable standard; the spellbook takes QUALITY_BAR and up.
  function quality() {
    const out=$('.df-quality');
    out.textContent=card?'Quality '+card.score.toFixed(1)+' / 10 · '+(card.pass?'meets bar':'below '+QUALITY_BAR):'Quality —';
    out.dataset.pass=card?.pass?'true':'false';
  }
  // Raise the current graph to the bar as one undoable edit.
  function polish() {
    const result=refine(state.graph);
    if(!result.changes.length) return result;
    change(()=>{state.graph=result.graph;board.arrange();});
    return result;
  }
  function spellbook() {
    if(dirty||!project)persist();
    const {record,card:saved,changes}=publish(state.graph,{project});
    // Show exactly what was saved, including any refinement and its spellbook ID.
    change(()=>{state.graph=structuredClone(record.graph);if(changes.length)board.arrange();});
    persist();
    window.dispatchEvent(new CustomEvent('matrix:creations',{detail:{uid:record.uid}}));
    notify('Added to spellbook · '+record.name+' · '+saved.score.toFixed(1)+'/10'+(changes.length?' · refined: '+changes.map(c=>c.criterion).join(', '):''));
    inspect('Quality');
  }
  function editNode(n) {
    const def=NODES[n.type],input=scalar(n.type,n.value);
    input.onchange=()=>{
      if(!input.checkValidity()||input.type==='number'&&!input.value) {
        input.reportValidity();notify('Check the '+def.label+' range.',true);return;
      }
      change(()=>{n.value=read(input);});
    };
    input.required=input.type==='number';
    return field(def.label+(def.min!=null?' · '+def.min+'–'+def.max+' '+def.unit:''),input);
  }
  function add(type,value=NODES[type].default) {
    const current=state.graph.nodes.find(n=>n.type===type);
    if(current) {
      state.selected=new Set([current.id]);inspect('Properties');board.render();board.fit(true);
    } else board.paste({nodes:[{type,id:'new',value}],edges:[]});
  }
  function inspect(name=tab) {
    tab=name;active('tab',tab);details.replaceChildren();
    if(diagnostic) details.append(el('p',diagnostic,'df-error'));
    for(const text of compiled?.warnings||[]) details.append(el('p',text,'df-warn'));
    const {graph,selected,layout}=state;
    if(tab==='Properties') {
      if(!selected.size) return details.append(el('p','Select a node to edit. Click a right port, then a left port to connect. Teal carries execution. Gold carries typed values.'));
      const id=[...selected].at(-1),node=graph.nodes.find(n=>n.id===id);
      if(!node)return;
      const g=layout.groups.find(group=>group.ids.includes(id));
      if(g) details.append(btn(g.collapsed?'Expand '+g.name:'Collapse '+g.name,()=>change(()=>{
        g.collapsed=!g.collapsed;state.selected=new Set(g.ids);
      },false)),btn('Ungroup',()=>change(()=>layout.groups.splice(layout.groups.indexOf(g),1),false)));
      if(selected.size>1) {
        details.append(el('h3',selected.size+' selected'),btn('Group',board.group),btn('Save block',saveBlock),btn('Extract subgraph',extract));
      }
      if(node.type==='fragment') {
        details.append(el('h3','Subgraph / '+node.ref));
        const sub=graph.fragments[node.ref];
        for(const inner of sub.nodes) {
          if(inner.type==='fragment'){details.append(el('p','Nested reference · '+inner.ref));continue;}
          const value=Object.hasOwn(node.args??{},inner.id)?node.args[inner.id]:inner.value;
          const input=scalar(inner.type,value);
          input.onchange=()=>{
            if(!input.checkValidity()||input.type==='number'&&!input.value)return;
            change(()=>{node.args??={};node.args[inner.id]=read(input);});
          };
          details.append(field(NODES[inner.type].label,input));
        }
      } else {
        details.append(el('h3',NODES[node.type].family+' / '+id),editNode(node),el('p',NODES[node.type].description));
      }
      const links=graph.edges.filter(e=>e.from===id||e.to===id);
      for(const e of links) details.append(btn('Disconnect '+e.from+' • '+e.out+' → '+e.to,()=>change(()=>graph.edges.splice(graph.edges.indexOf(e),1))));
      details.append(btn('Remove selection',board.remove));
      return;
    }
    if(tab==='Timeline'||tab==='Visuals') {
      const fields=tab==='Timeline'?['activation','telegraph','charge','delay','event','predicate','comparison','thresholdValue','otherwise','duration','repeat','interval','childDelay','recovery','afterglow']:
        Object.keys(NODES).filter(k=>['Presentation','Performance'].includes(NODES[k].family));
      details.append(el('h3',tab==='Timeline'?'Choreography · 30 Hz':'Presentation bindings'));
      if(tab==='Timeline'){
        details.append(el('p','Scrub to a tick, then key a visual multiplier. Reduced motion holds at 1.'));
        for(const key of TRACKS){
          const input=el('input'),keys=graph.timeline?.[key]??[];
          Object.assign(input,{type:'number',min:0,max:key==='opacity'?1:2,step:'any',value:1,required:true});
          details.append(field(key,input),btn('Key '+key+' at playhead',()=>{
            if(!input.reportValidity())return;
            if(keys.length>=32&&!keys.some(k=>k[0]===tick))throw Error('Track is full');
            change(()=>{
              graph.timeline??={};
              graph.timeline[key]=[...keys.filter(k=>k[0]!==tick),[tick,input.valueAsNumber]].sort((a,b)=>a[0]-b[0]);
            });
          }));
          for(const [time,value] of keys)details.append(btn('Remove '+key+' · '+time+' t × '+value,()=>{
            change(()=>{graph.timeline[key]=keys.filter(k=>k[0]!==time);});
          }));
        }
      }
      for(const type of fields) {
        const n=graph.nodes.find(n=>n.type===type);
        if(n)details.append(editNode(n));
        else details.append(btn('+ '+NODES[type].label,()=>add(type)));
      }
      return;
    }
    if(tab==='Quality') {
      details.append(el('h3',card?'Quality '+card.score.toFixed(1)+' / 10':'Quality'),
        el('p','The spellbook only accepts creations scoring '+QUALITY_BAR+' or higher. Add to spellbook polishes a creation to the bar first; Polish does it here so you can review each change.'));
      for(const c of card?.criteria||[]) {
        const row=el('p',c.label+' · '+c.points+' / '+c.weight+(c.notes.length?' — '+c.notes.join('; '):''));
        row.className=c.points>=c.weight?'':'df-warn';details.append(row);
      }
      details.append(btn('Polish to the bar',()=>{
        const r=polish();
        notify(r.changes.length?'Polished · '+r.score.toFixed(1)+'/10 · '+r.changes.map(c=>c.criterion).join(', '):'Nothing to polish · '+r.score.toFixed(1)+'/10',!r.pass);
        inspect('Quality');
      }),btn('Add to spellbook',spellbook));
      return;
    }
    if(tab==='Balance'&&compiled) {
      const profile=graph.nodes.find(n=>n.type==='profile');
      details.append(profile?editNode(profile):btn('+ Balance profile',()=>add('profile')),show(compiled.balance));
    }
    if(tab==='Lab') {
      details.append(field('Simulation seed',seed),btn('Run suite',()=>{
        const rows=SCENARIOS.map(s=>{
          const {events,frames,...metrics}=simulate(compiled,{scenario:s,seed:+seed.value});
          return {scenario:s,...metrics};
        });
        details.append(btn('Export suite',()=>download(rows,'suite')),show(rows));
      }));
      if(report) {
        const {events,frames,...metrics}=report;
        details.append(btn('Export report',()=>download(report,'validation')),show(metrics));
        if (preview?.stats) details.append(el('h3','Render sample'),show(preview.stats()));
        if(comparison)details.append(el('h3','Revision comparison'),show(comparison));
      }
    }
    if(tab==='Trace') for(const event of report?.events||[]) {
      const row=el('details'),summary=el('summary',event.tick+' · '+event.type);
      row.append(summary,btn('Seek event',()=>{stop();seek(event.tick);}),show(event));
      details.append(row);
    }
  }

  function extract() {
    const {graph,selected}=state;
    const block=fragment(graph,selected);
    if(block.nodes.some(n=>['output','fragment'].includes(n.type))) throw Error('Select parameter nodes only.');
    const entries=block.nodes.filter(n=>!block.edges.some(e=>e.to===n.id&&e.in==='exec'));
    const exits=block.nodes.filter(n=>!block.edges.some(e=>e.from===n.id&&e.out==='next'));
    if(entries.length!==1||exits.length!==1)throw Error('Select a single connected sequence.');
    const entry=entries[0].id,exit=exits[0].id;
    const links=graph.edges.filter(e=>selected.has(e.from)!==selected.has(e.to));
    if(links.some(e=>e.out!=='next'||(selected.has(e.to)?e.to!==entry:e.from!==exit))) throw Error('Keep data dependencies inside the sequence.');
    const ref=prompt('Subgraph identifier','block'+(1+Object.keys(graph.fragments||{}).length));
    if(!ref)return;
    if(!/^[A-Za-z][A-Za-z0-9_-]{0,30}$/.test(ref)||ref in (graph.fragments||{})) throw Error('Use a unique identifier starting with a letter.');
    const next=structuredClone(graph);
    next.fragments??={};next.fragments[ref]={...block,entry,exit};
    next.nodes=next.nodes.filter(n=>!selected.has(n.id));
    next.nodes.push({type:'fragment',ref,id:entry});
    next.edges=next.edges.filter(e=>!selected.has(e.from)||!selected.has(e.to));
    for(const e of next.edges)if(e.from===exit)e.from=entry;
    if(compile(next).hash!==compile(graph).hash)throw Error('Extraction would change the compiled output.');
    change(()=>{
      state.graph=next;state.selected=new Set([entry]);
      state.layout.groups=state.layout.groups.filter(g=>!g.ids.some(id=>selected.has(id)));
      board.arrange();
    });
    board.fit(true);
  }

  function saveBlock() {
    const name=prompt('Reusable block name (this session)')?.trim();
    if(!name)return;
    if(blocks.has(name)) throw Error('Choose a new block name.');
    const block=fragment(state.graph,state.selected);
    if(block.nodes.some(n=>n.type==='fragment'))throw Error('Select individual nodes to save a block.');
    blocks.set(name,block);sources('Nodes');
  }
  function library() {
    const search=el('input'),family=combo('Family',['All families',...new Set(Object.values(NODES).map(n=>n.family))]);
    Object.assign(search,{type:'search',placeholder:'Search nodes   /'});search.setAttribute('aria-label','Search nodes');
    const results=el('div',null,'df-results');
    function refresh() {
      results.replaceChildren();
      if(blocks.size) {
        results.append(el('h3','Session blocks'));
        for(const [name,block] of blocks) results.append(btn(name,()=>board.paste(block)));
      }
      let previous;
      for(const [type,def] of Object.entries(NODES)) {
        if((family.selectedIndex&&family.value!==def.family)||!(def.family+' '+def.label+' '+type).toLowerCase().includes(search.value.toLowerCase())) continue;
        if(previous!==def.family) results.append(el('h3',previous=def.family));
        const item=btn(def.label,()=>{pane('board');add(type);inspect('Properties');if(compact())pane('inspect');});
        item.title=def.description;
        const present=state.graph.nodes.some(n=>n.type===type);
        item.append(el('span',present?'Focus':'+'));results.append(item);
      }
      if(!results.childElementCount)results.append(el('p','No matching nodes.'));
    }
    lib.append(search,family,results);search.oninput=family.onchange=refresh;refresh();
  }
  function create() {
    const element=scalar('element','fire'),role=combo('Role',ROLES),delivery=scalar('delivery','projectile');
    const budget=scalar('energy',50),complexity=combo('Complexity',['simple','standard','advanced']);
    const value=el('input');value.value='7';
    // Generated results are always polished to the quality bar before they open.
    const fine=g=>refine(g).graph;
    const opts=()=>({seed:value.value,element:element.value,role:role.value,delivery:delivery.value,budget:+budget.value,complexity:complexity.value});
    const types=()=>state.graph.nodes.filter(n=>state.selected.has(n.id)).map(n=>n.type);
    const preset=combo('Composition templates',['Templates · '+PRESETS.length,...PRESETS.map(g=>find(g,'name'))]);
    preset.onchange=guard(()=>{if(preset.selectedIndex)load(fine(PRESETS[preset.selectedIndex-1]));preset.selectedIndex=0;});
    lib.append(preset,el('h3','Compose'),btn('New blank graph',()=>load(makeGraph({uid:'foundry/spell-'+Date.now(),damage:.5}))),
      el('h3','Seeded generation'),field('Seed',value),field('Element',element),field('Role',role),field('Delivery',delivery),
      field('Energy budget',budget),field('Complexity',complexity),btn('Generate draft',()=>load(fine(generate(opts())))),
      btn('Variant · keep selection',()=>load(fine(variant(state.graph,{...opts(),preserve:types()})))),
      btn('Regenerate selection',()=>load(fine(regenerate(state.graph,{...opts(),types:types()})))));
    const list=combo('Shipped castable',LEGACY.map(c=>c.uid)),audit=el('div');
    list.onchange=()=>audit.replaceChildren(show(LEGACY[list.selectedIndex]));
    list.onchange();
    lib.append(el('h3','Legacy · read only'),list,btn('Seed from structure',()=>load(fine(generate({seed:value.value,source:list.value})))),audit);
  }
  function projects() {
    const file=el('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
    file.onchange=async()=>{
      const input=file.files[0];if(!input)return;
      try {
        if(input.size>6*1024*1024)throw Error('Import exceeds 6 MiB.');
        const data=JSON.parse(await input.text());
        if(data.schema===PROJECT){
          const copy=projectCopy(data.graph,data.layout);
          load(copy.graph,undefined,copy.layout);
          notify('Project opened as a copy. Save to create a separate history.');
          return;
        }
        const graphs=unpack(data);
        if(graphs.length===1) load(graphs[0]);
        else {
          const choices=el('div');choices.append(el('h3','Choose import'));
          for(const g of graphs)choices.append(btn(find(g,'name'),()=>load(g)));
          lib.prepend(choices);
        }
      }catch(e){notify(e.message,true);}
      file.value='';
    };
    lib.append(file,btn('Import package or project',()=>file.click()),
      btn('Export project',()=>download(projectCopy(state.graph,state.layout),'project')),btn('Save as new project',()=>persist(true)),
      btn('Export review request',()=>download(submitReview(state.graph),'review')),
      el('h3','My projects'));
    for(const row of list()) {
      const item=btn(row.name,()=>{
        if(dirty)persist();
        const head=history(row.id)[0];load(head.graph,row.id,head.layout,head.time);
      });
      item.setAttribute('aria-pressed',row.id===project?'true':'false');lib.append(item);
    }
    if(project) {
      lib.append(btn('Move current to trash',()=>{
        if(dirty)persist();
        remove(project);load(BLUEPRINTS[0]);
      }),el('h3','Revisions'));
      for(const rev of history(project)) {
        const section=el('details');
        section.append(el('summary',format(rev.time)),btn('Restore as edit',()=>change(()=>{
          state.graph=structuredClone(rev.graph);state.layout=structuredClone(rev.layout);
          state.selected.clear();
        })),btn('Compare simulation',()=>{
          const compactReport=graph=>{
            const {events,frames,...summary}=run(compile(graph));return summary;
          };
          comparison={revision:compactReport(rev.graph),current:compactReport(state.graph)};
          inspect('Lab');pane('inspect');details.scrollTop=details.scrollHeight;
        }),btn('Compare graph',()=>{
          const keys=new Set([...rev.graph.nodes,...state.graph.nodes].map(n=>n.type));
          const diff=[...keys].map(type=>({type,then:find(rev.graph,type),now:find(state.graph,type)})).filter(x=>x.then!==x.now);
          section.append(show({changes:diff,wiringChanged:JSON.stringify(rev.graph.edges)!==JSON.stringify(state.graph.edges)}));
        }));
        lib.append(section);
      }
    }
    for(const row of list(true)) lib.append(btn('Recover · '+row.name,()=>{restore(row.id);sources();}));
  }
  function sources(name=src) {
    src=name;active('src',src);lib.replaceChildren();
    if(name==='Nodes')library();
    if(name==='Projects')projects();
    if(name==='Create')create();
  }
  const collection=combo('Demo collection',['Demo collection · '+BLUEPRINTS.length,...BLUEPRINTS.map(g=>find(g,'element')+' / '+find(g,'name'))]);
  collection.onchange=guard(()=>{if(collection.selectedIndex)load(BLUEPRINTS[collection.selectedIndex-1]);collection.selectedIndex=0;});
  $('.df-source').prepend(collection);
  const commands={
    Undo:()=>rewind(undo,redo),Redo:()=>rewind(redo,undo),Fit:()=>board.fit(),Focus:()=>board.fit(true),
    '−':()=>board.zoom(.8),'+':()=>board.zoom(1.25),Layout:()=>{change(board.arrange,false);board.fit();},
    Box:e=>e.currentTarget.setAttribute('aria-pressed',board.box()),
    Multi:e=>e.currentTarget.setAttribute('aria-pressed',board.multi()),
    Group:board.group,Copy:board.copy,Paste:()=>board.paste(),Duplicate:board.duplicate,Remove:board.remove
  };
  for(const [label,fn] of Object.entries(commands))$('.df-toolbar').append(btn(label,fn));
  function close() {
    if(dirty) {
      try{persist();}catch(e){
        notify(e.message,true);
        if(!confirm('Save failed. Discard unsaved changes and close?'))return;
      }
    }
    clearTimeout(timer);stop();board.dispose();preview?.dispose();
    window.removeEventListener('pagehide',flush);root.close();root.remove();
  }
  const flush=guard(()=>{if(dirty)persist();});
  window.addEventListener('pagehide',flush);
  const actions={
    close,save:()=>persist(),publish:spellbook,export:()=>download(pack([state.graph]),'foundry'),
    compile:()=>build(true),run:()=>{build(true);seek(0);play();},
    sources:()=>root.classList.toggle('df-no-source'),
    inspector:()=>root.classList.toggle('df-no-inspect'),
    play,step:()=>{stop();seek(tick+1);},back:()=>{stop();seek(tick-1);},
    timing:()=>{inspect('Timeline');pane('inspect');},
    loop:()=>action('loop').setAttribute('aria-pressed',loop=!loop),
    audio:()=>{preview.audio(audio=!audio);action('audio').setAttribute('aria-pressed',audio);}
  };
  for(const [key,fn] of Object.entries(actions)) action(key).onclick=guard(fn);
  for(const b of root.querySelectorAll('button[data-src]'))b.onclick=guard(()=>sources(b.dataset.src));
  for(const b of root.querySelectorAll('button[data-tab]'))b.onclick=()=>inspect(b.dataset.tab);
  for(const b of root.querySelectorAll('button[data-pane]'))b.onclick=()=>pane(b.dataset.pane);
  slider.oninput=()=>{stop();seek(+slider.value);};
  scenario.onchange=seed.onchange=()=>build(true);
  root.oncancel=e=>{e.preventDefault();if(!board.cancel())close();};
  for(const event of ['pointerdown','pointerup','pointermove','click','wheel','touchstart','touchmove','touchend','keyup']) root.addEventListener(event,e=>e.stopPropagation());
  root.onkeydown=guard(e=>{
    e.stopPropagation();
    const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
    if(ctrl&&k==='s'){e.preventDefault();e.target.blur();return persist();}
    if(e.target.matches('input,select,textarea'))return;
    const keys=ctrl?{z:e.shiftKey?commands.Redo:commands.Undo,y:commands.Redo,c:commands.Copy,v:commands.Paste,d:commands.Duplicate,g:commands.Group}:
      {delete:commands.Remove,f:commands.Focus,'/':()=>{root.classList.remove('df-no-source');pane('source');sources('Nodes');lib.querySelector('input').focus();}};
    if(Object.hasOwn(keys,k)){e.preventDefault();keys[k]();}
  });
  document.body.append(root);root.showModal();
  load(BLUEPRINTS[0]);return {close};
}
