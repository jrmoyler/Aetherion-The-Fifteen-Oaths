import { domainEditor } from '../foundry/domainEditor.js';
import { labDock } from '../ui/labDock.js';
import { ELEMENT_LABEL } from '../combat/ucsm/ontology.js';
import { DOMAINS } from './catalog.js';
import { DomainEngine } from './engine.js';
import { contains, scaleBoundary, KINDS } from './spatial.js';
import { validateDefinition, CHANNELS } from './rules.js';
import { newDomain, refine as refineDomain, score as scoreDomain, publish as publishDomain, load as loadSaved, FAMILIES, QUALITY_BAR } from './quality.js';
import { ELEMENT_IDS } from '../combat/ucsm/ontology.js';
import './lab.css';

const label = d => ELEMENT_LABEL[d.element] + ' · ' + d.name;
const pretty = value => JSON.stringify(value, null, 2) ?? 'Unavailable';
const compact = value => typeof value === 'number' ? +value.toFixed(3) : JSON.stringify(value);
const summary = values => Object.entries(values).map(([k,v]) => k + '  ' + compact(v)).join('\n') || 'No local change';

const motions = ['static','follow','expand','contract','rotate'];
const numbers = [
  ['r','Radius',0.1,20],['rate','Motion / s',-20,20],['intensity','Intensity',0,2],
  ['integrity','Integrity',1,10000],['budget','Reserve',0,1e6],['maintenance','Upkeep / tick',0,1000]
];

// Probe a real pair at one tick. Rings and corridors can leave the shared
// origin empty, so sample the common interior instead of assuming contact.
function probe(a,b,allied,seed) {
  const e = new DomainEngine({seed});
  const positions = {a:[0,0,0], b:[0,0,0]};
  const create = (def,id,teamId) => e.create(def, {ownerId:id,teamId,origin:positions[id],castId:'matrix-'+id});
  const requests = [create(a,'a','player'),create(b,'b',allied?'player':'opponents')];
  for(let i=0; i<=Math.max(a.formation,b.formation);i++) e.step(positions);
  const ds = e.instances;
  let point = null;
  if(ds.length===2) {
    search: for(let r=0;r<=20;r+=0.25) for(let i=0;i<24;i++) {
      const p = [r*Math.sin(i*Math.PI/12),0,r*Math.cos(i*Math.PI/12)];
      if(ds.every(d=>contains(d,p))) { point=p; break search; }
    }
  }
  const facts = (id,teamId,element) => e.facts(point ?? positions[id],{id,teamId,element});
  const actors = [facts('a','player',a.element),facts('b',allied?'player':'opponents',b.element)];
  const channels = a.rules.filter(x=>b.rules.some(y=>x.channel===y.channel)).map(x=>x.channel);
  const lines = [
    ...requests.filter(r=>!r.ok).map(r=>'Refused · '+r.reason),
    point ? 'Shared sample · '+point.map(compact).join(', ') : 'No shared sample found · probing origin',
    'Common channels · '+(channels.join(', ') || 'none'),
    ...ds.map(d=>d.definition.name+' · '+d.definition.conflict+'\n'+d.ownerId+' / '+d.teamId+' · '+d.state+'\nReserve '+compact(d.budget)+' · ends at '+d.expirationTick),
    'Account A '+e.balance('a')+' · B '+e.balance('b'),
    ...actors.map((x,i)=>(i?'B':'A')+' · effective at tick '+e.tick+'\n'+summary(x.values)+'\nSuppressed · '+(x.suppressed.map(s=>s.channel+' ('+s.reason+')').join(', ')||'none'))
  ];
  const suppressed = actors.reduce((n,f)=>n+f.suppressed.length,0);
  const category = requests.some(r=>!r.ok) ? 'Refused' : !point ? 'No sample' :
    suppressed ? 'Suppressed · '+suppressed : channels.length ? 'Shared channel' : 'Distinct channels';
  return {lines,actors,history:e.history,category};
}

export function installDomainLab(app,host) {
  const launch = document.createElement('button');
  launch.type = 'button';
  launch.textContent = 'Domains';
  launch.className = 'sv-launch';
  launch.dataset.sovereignty = '';
  launch.setAttribute('aria-haspopup','dialog');
  labDock().append(launch);
  const shell = document.createElement('dialog');
  shell.className = 'sv-lab';
  shell.setAttribute('aria-labelledby','sv-title');
  shell.innerHTML = `
    <header><div><small>PROJECT SOVEREIGNTY</small><h2 id="sv-title">Domain laboratory</h2></div>
      <button data-sv="close" autofocus>Arena</button></header>
    <div class="sv-clock"><span data-sv="tick"></span><button data-sv="pause">Pause</button>
      <button data-sv="step">Step</button><button data-sv="replay">Replay</button></div>
    <nav aria-label="Domain laboratory sections"><button data-tab="author">Create</button>
      <button data-tab="inspect">Inspect</button><button data-tab="matrix">Matrix</button></nav>
    <output role="status" data-sv="status">Test in the arena or bind a domain to your next cast.</output>
    <div class="sv-scroll">
      <section data-panel="author">
        <fieldset class="sv-create"><legend>Create a new domain</legend>
          <div class="sv-grid"><label>Element<select data-c="element"></select></label><label>Family<select data-c="family"></select></label></div>
          <label>Name<input data-c="name" maxlength="40" placeholder="Generated"></label>
          <div class="sv-create-actions"><button data-c="new">New domain</button><button data-c="polish">Polish to the bar</button><button data-c="save" class="sv-save">Add to spellbook</button></div>
          <output data-c="quality" class="sv-quality"></output><ul data-c="notes" class="sv-notes"></ul>
          <small>The territory below is scored out of 10 on a real domain engine as you edit it. Only ${QUALITY_BAR} or better can be saved; new domains are polished to the bar before you see them.</small>
        </fieldset>
        <label>Territory<select data-sv="domain"></select></label>
        <p data-sv="purpose"></p>
        <div class="sv-grid"><label>Boundary<select data-sv="kind"></select></label>
          <label>Movement<select data-sv="motion"></select></label>
          ${numbers.map(([key,name,min,max])=>`<label>${name}<input data-sv="${key}" type="number" min="${min}" max="${max}" step="${min===0.1 || key==='rate' || key==='intensity'?'any':1}" required></label>`).join('')}
        </div>
        <button class="sv-main" data-sv="arm">Bind to next arena cast</button>
        <div class="sv-grid"><button data-sv="place">Place for player</button><button data-sv="rival">Place for rival</button></div>
        <button data-sv="fold">Attempt spatial fold (J)</button>
        <button data-sv="challenge">Challenge rival (L)</button>
        <p>Circle means allied, cross means rival. Gold tabs mark an anchor. Move within 3 units to strike it or stand inside a rival territory to capture it.</p>
        <details><summary>Channels and targeting</summary><pre data-sv="rules"></pre></details>
        <h3>Territory experiment</h3>
        <div class="sv-grid"><label>Seed<input data-sv="seed" type="number" required min="0" max="4294967295" value="1"></label>
          <button data-sv="reset">Reset domains</button></div>
        <label>Setup<select data-sv="scenario"></select></label>
        <button data-sv="run">Reset and place setup</button>
        <p>Pause and replay affect territories only. Close with Arena to move, aim and cast.</p>
      </section>
      <section data-panel="inspect" hidden>
        <canvas width="336" height="126" data-sv="map" role="img" aria-label="Ground slice, solid player side and striped opponents"></canvas>
        <p data-sv="legend"></p>
        <label>Territory<select data-sv="instance"></select></label>
        <pre data-sv="info"></pre>
        <p>Developer controls simulate a rival challenge at the origin. Player challenges require the caster inside the territory.</p>
        <div class="sv-grid">
          <button data-sv="capture">Challenge</button><button data-sv="transfer">Transfer</button>
          <button data-sv="damageAnchor">Strike anchor</button><button data-sv="damage">Damage</button>
          <button data-sv="suppress">Suppress</button><button data-sv="cancel">Collapse</button>
        </div>
        <h3>Live observations</h3><label>Inspect<select data-sv="view"></select></label>
        <pre data-sv="live" tabindex="0"></pre>
      </section>
      <section data-panel="matrix" hidden>
        <h3>Ordered interaction matrix</h3>
        <p>Pick a row and column. The probe forms both signatures at the same origin in an isolated domain simulation.</p>
        <label>A · row<select data-sv="first"></select></label>
        <label>B · column<select data-sv="second"></select></label>
        <div class="sv-grid"><label>Allegiance<select data-sv="allied"><option>Hostile</option><option>Allied</option></select></label>
          <button data-sv="swap">Swap A and B</button></div>
        <details data-sv="row"><summary>Compare all 23 columns</summary>
          <p>Each cell reports the first shared sample after formation. Select a column to inspect both subjects.</p>
          <div class="sv-grid" data-sv="cells"></div>
        </details>
        <pre data-sv="outcome"></pre>
        <details><summary>Rule sources and transitions</summary><pre data-sv="trace"></pre></details>
      </section>
    </div>`;
  document.body.append(shell);
  const field = k => shell.querySelector('[data-sv="'+k+'"]');
  const say = text => field('status').textContent=text;
  const options = (key,rows) => rows.forEach(([name,value])=>field(key).add(new Option(name,value)));
  for(const key of ['domain','first','second']) options(key, DOMAINS.map((d,i)=>[label(d),i]));
  field('second').selectedIndex=1;
  options('kind',KINDS.map(k=>[k,k]));
  options('motion',motions.map(k=>[k,k]));
  options('scenario',DOMAINS.flatMap((d,i)=>[['Expression · '+d.name,i*2],['Conflict · '+d.name,i*2+1]]));
  options('view',['Effective rules','Suppressed rules','Affected entities','Anchors and lineage','Transitions','Genesis','Catalyst','Metamorphosis','Metrics','Last result'].map(k=>[k,k]));
  const seed = () => {
    if(!field('seed').checkValidity()) throw Error('Choose an integer seed between 0 and 4294967295.');
    return field('seed').valueAsNumber;
  };
  // Signature domains first, then the draft being made and any saved creations.
  const pool = [...DOMAINS];
  const chosen = key=>key==='domain' ? pool[field(key).selectedIndex] : DOMAINS[field(key).selectedIndex];
  function load() {
    const d = chosen('domain'), b=d.boundary;
    field('purpose').textContent=[d.family,d.conflict,'Cost '+d.cost,d.duration+' ticks'].join(' · ')+'\n'+d.counterplay;
    field('kind').value=b.kind;
    field('motion').value=b.motion ?? 'static';
    for(const [k] of numbers) field(k).value=b[k] ?? d[k] ?? 0;
    field('rules').textContent=d.rules.map(r=>[r.channel+' · '+r.target,compact(r.value)+' / '+(r.policy??CHANNELS[r.channel].policy),r.element].filter(Boolean).join('\n')).join('\n\n');
    if(field('domain').selectedIndex<DOMAINS.length) {
      field('first').selectedIndex=field('domain').selectedIndex;
      field('scenario').selectedIndex=field('domain').selectedIndex*2;
    }
    quality();
  }
  function edited() {
    const d=structuredClone(chosen('domain'));
    const kind=field('kind').value, motion=field('motion').value;
    for(const [key,name] of numbers) if(!field(key).checkValidity()) throw Error('Check '+name);
    const r=field('r').valueAsNumber;
    if(kind!==d.boundary.kind) {
      d.boundary={kind,r};
      if(kind==='polygon') d.boundary.points=[[-r,-r],[r,-r],[r*.7,r],[-r*.7,r]];
      if(kind==='composite') d.boundary.parts=[-1,1].map(s=>({kind:'sphere',r:r*.42,offset:[r*s*.55,0,0]}));
    }
    if(r!==d.boundary.r) d.boundary=scaleBoundary(d.boundary,r/d.boundary.r);
    Object.assign(d.boundary,{r,motion,rate:field('rate').valueAsNumber});
    for(const [key] of numbers.slice(2)) d[key]=field(key).valueAsNumber;
    validateDefinition(d);
    return d;
  }
  let lastRow;
  function compareRow() {
    const a=chosen('first'), allied=field('allied').selectedIndex===1;
    const key=JSON.stringify([a.id,allied,seed()]);
    if(!field('row').open || key===lastRow) return;
    const cells=DOMAINS.map((b,i)=>{
      const button=document.createElement('button');
      const {category}=probe(a,b,allied,seed());
      button.textContent=ELEMENT_LABEL[b.element]+' · '+category;
      button.onclick=()=>run(()=>{
        field('second').selectedIndex=i;
        field('row').open=false;
        matrix();
        field('second').focus();
      });
      return button;
    });
    field('cells').replaceChildren(...cells);
    lastRow=key;
  }
  field('row').ontoggle=()=>run(compareRow);
  function matrix() {
    compareRow();
    const {lines,actors,history}=probe(chosen('first'),chosen('second'),field('allied').selectedIndex===1,seed());
    field('outcome').textContent=lines.join('\n\n');
    field('trace').textContent=pretty({actors,history});
  }
  function map(ds,origin) {
    const ctx=field('map').getContext('2d');
    ctx.fillStyle='#070e1b';ctx.fillRect(0,0,336,126);
    const p=[0,origin[1],0], size=ds.length>8?6:3;
    for(let y=0;y<126;y+=size) for(let x=0;x<336;x+=size) {
      p[0]=origin[0]+(x-168)/6;p[2]=origin[2]+(y-63)/6;
      let player=false,rival=false;
      for(const d of ds) if(contains(d,p)) {
        if(d.teamId==='player') player=true; else rival=true;
      }
      if(!player&&!rival) continue;
      ctx.fillStyle=player&&rival?'#fee3ad':player?'#28a898':'#e28b62';
      ctx.fillRect(x,y,size,rival&&(x+y)%(size*3)===0?1:size);
    }
    ctx.fillStyle='white';ctx.fillRect(165,62,7,1);ctx.fillRect(168,59,1,7);
  }
  let panel='author', timer, lastMap=-Infinity;
  const selected = () => host.engine.instances.find(d=>d.id===field('instance').value);
  function refresh() {
    const e=host.engine;
    field('tick').textContent='Tick '+e.tick+' · '+e.instances.length+' live';
    field('pause').textContent=host.paused?'Resume':'Pause';
    if(panel!=='inspect') return;
    const ds=e.instances, pick=field('instance'), old=pick.value;
    if(pick.length!==ds.length || ds.some((d,i)=>pick.options[i].value!==d.id)) {
      pick.replaceChildren(...ds.map(d=>new Option(d.definition.name+' · '+d.id,d.id)));
      if(ds.some(d=>d.id===old)) pick.value=old;
    }
    const d=selected(), live=host.inspect();
    if(performance.now()-lastMap>450) {
      map(ds,d?.origin??[0,0,0]);
      lastMap=performance.now();
    }
    field('legend').textContent='Selected origin + · player solid · rival striped · overlap ivory. Geometry only.';
    field('info').textContent=d?[
      d.state+' · '+d.ownerId+' / '+d.teamId,
      'Integrity '+compact(d.integrity)+' · reserve '+compact(d.budget),
      'Capture '+(d.capture?.progress??0)+' · expires '+d.expirationTick,
      d.definition.conflict+' · anchor '+(d.anchor?.integrity??'none')
    ].join('\n'):'No live territory. Start in Create.';
    for(const b of shell.querySelectorAll('[data-panel="inspect"] button')) b.disabled=!d;
    const view=field('view').selectedIndex;
    let info;
    if(view<3) info=live.entities.map(entity=>{
      const f=e.facts(entity.position,entity);
      return {id:entity.id, ...[ {values:f.values,active:f.active}, {suppressed:f.suppressed}, {position:entity.position,domains:f.domainIds} ][view]};
    });
    else info=[d,[...e.history].slice(-40).reverse(),live.genesis,live.catalyst,live.metamorphosis,live.metrics,live.lastResult][view-3];
    field('live').textContent=pretty(info);
  }
  function tab(name) {
    panel=name;
    for(const section of shell.querySelectorAll('[data-panel]')) section.hidden=section.dataset.panel!==panel;
    for(const b of shell.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed',String(b.dataset.tab===panel));
    shell.querySelector('.sv-scroll').scrollTop=0;
    if(panel==='matrix') matrix();
    refresh();
  }
  function run(fn) {
    try {
      const result=fn();
      if(result?.hash) say((result.ok?'Replay matched':'Replay diverged')+' · '+result.hash+' · '+result.commands+' inputs');
      else if(result?.ok===false) say('Refused · '+result.reason);
      else if(result?.ok && result.type==='damageAnchor') say('Anchor integrity · '+result.remaining);
      else if(result?.ok && result.type==='capture') say('Capture · '+result.progress+'%');
      else if(result?.ok) say('Accepted · '+(result.id??'territory updated'));
      refresh();
    } catch(err) { say(err.message); }
  }
  function apply(key) {
    const d=selected();
    switch(key) {
      case 'close': shell.close(); return;
      case 'pause':
        host.paused=!host.paused;
        say(host.paused?'Suspended · arena effects off. Step previews territory state only.':'Territories resumed.');
        return;
      case 'fold': return host.fold();
      case 'challenge': return host.playerChallenge();
      case 'step': host.paused=true; host.step(); say('Preview step · arena effects suspended.'); return;
      case 'reset': host.reset(seed()); say('Territories reset.'); return;
      case 'replay': say('Replaying domain inputs.'); return host.replay();
      case 'arm': {
        if(host.paused) throw Error('Resume territories before binding a cast.');
        const result=host.arm(edited());
        if(result?.ok!==false) shell.close();
        return result;
      }
      case 'place': case 'rival': return host.place(edited(),key==='rival');
      case 'run': {
        const i=field('scenario').selectedIndex;
        const n=Math.floor(i/2);
        if(host.paused) throw Error('Resume territories before placing a setup.');
        host.reset(seed());
        const result=host.place(DOMAINS[n],false);
        if(!result.ok||i%2===0) return result;
        const other=host.place(DOMAINS[(n+1)%DOMAINS.length],true);
        if(!other.ok) return {ok:false,reason:'First placed, second refused · '+other.reason};
        return other;
      }
      case 'swap': {
        const a=field('first'),b=field('second');
        [a.selectedIndex,b.selectedIndex]=[b.selectedIndex,a.selectedIndex];
        matrix();return;
      }
      case 'cancel': return host.cancel(d.id);
      default: {
        const challenger=d.teamId==='player'?{actorId:'rival',teamId:'opponents'}:{actorId:'caster',teamId:'player'};
        const pos=challenger.actorId==='rival'?d.origin:host.inspect().entities.find(e=>e.id==='caster')?.position;
        const request={
          capture:{...challenger,position:pos,amount:25},
          transfer:{actorId:d.ownerId,ownerId:challenger.actorId,teamId:challenger.teamId},
          damageAnchor:{actorId:challenger.actorId,amount:25},
          damage:{actorId:challenger.actorId,amount:25},
          suppress:{actorId:challenger.actorId,ticks:120}
        }[key];
        return host.action(d.id,{type:key,...request});
      }
    }
  }
  shell.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(b && (b.dataset.tab || b.dataset.sv)) run(()=>b.dataset.tab?tab(b.dataset.tab):apply(b.dataset.sv));
  });
  shell.addEventListener('change',event=>run(()=>{
    const key=event.target.dataset.sv;
    if(key==='domain') load();
    if(key==='motion'&&['expand','contract','rotate'].includes(field(key).value)&&!field('rate').valueAsNumber) field('rate').value=0.5;
    if(panel==='matrix') matrix();
  }));
  for(const name of ['keydown','pointerdown','pointermove','wheel']) shell.addEventListener(name,event=>event.stopPropagation());
  function open() {
    if(shell.open) return;
    shell.showModal();
    run(()=>tab(panel));
    clearInterval(timer);
    timer=setInterval(()=>run(()=>{}),250);
  }
  shell.addEventListener('close',()=>clearInterval(timer));
  field('seed').value=host.seed??1;
  const editor = domainEditor(edited, def=>{
    const result = host.place(def,false);
    if(!result.ok) throw Error(result.reason);
    say('Compiled and placed · '+result.id);
    return result;
  });
  shell.querySelector('[data-panel="author"] details').after(editor);
  // Create: a brand-new domain, scored and polished to the bar, then saved.
  const c = k => shell.querySelector('[data-c="'+k+'"]');
  ELEMENT_IDS.forEach(e=>c('element').add(new Option(ELEMENT_LABEL[e],e)));
  FAMILIES.forEach(f=>c('family').add(new Option(f.replace(/-/g,' '),f)));
  let project=null, draftSeed=0;
  function current() {
    const d=edited();
    const name=c('name').value.trim();
    return {...d, id:'domain/my-draft', name:name || d.name};
  }
  function quality() {
    let card;
    try { card=scoreDomain(current()); } catch(err) { card={score:0,pass:false,notes:[err.message]}; }
    c('quality').textContent='Quality '+card.score.toFixed(1)+' / 10 · '+(card.pass?'meets the bar':'below '+QUALITY_BAR);
    c('quality').dataset.pass=String(card.pass);
    c('notes').replaceChildren(...card.notes.slice(0,4).map(n=>Object.assign(document.createElement('li'),{textContent:n})));
    return card;
  }
  function show(def, title) {
    let index=pool.findIndex(d=>d.id===def.id);
    if(index<0) { pool.push(def); field('domain').add(new Option(title,pool.length-1)); index=pool.length-1; }
    else { pool[index]=def; field('domain').options[index].textContent=title; }
    field('domain').selectedIndex=index;
    c('name').value=def.name;
    load();
  }
  c('new').onclick=()=>run(()=>{
    project='domain-'+Date.now().toString(36);
    draftSeed+=1;
    const made=newDomain({element:c('element').value,family:c('family').value,seed:draftSeed,name:c('name').value.trim()||null});
    show(refineDomain(made,{seed:draftSeed}).definition,'★ Draft · '+made.name);
    say('New domain · '+pool[field('domain').selectedIndex].name);
  });
  c('polish').onclick=()=>run(()=>{
    const result=refineDomain(current(),{seed:draftSeed||1});
    show(result.definition,'★ Draft · '+result.definition.name);
    say(result.changes.length?'Polished · '+result.changes.join(' · '):'Already at its best');
  });
  c('save').onclick=()=>run(()=>{
    const {record,card}=publishDomain(current(),{project});
    show(record.definition,'★ '+record.name);
    window.dispatchEvent(new CustomEvent('matrix:creations',{detail:{uid:record.uid}}));
    app.hud?.showToast?.('Added to spellbook · '+record.name);
    say('Added to spellbook · '+record.name+' · '+card.score.toFixed(1)+'/10');
  });
  c('name').oninput=()=>run(quality);
  shell.querySelector('[data-panel="author"]').addEventListener('input',event=>{ if(!event.target.dataset.c) run(quality); });
  function loadEntry(id) {
    const saved=pool.find(d=>d.id===id) ?? loadSaved(id)?.definition ?? null;
    if(!saved) throw Error('Unknown domain: '+id);
    show(saved, saved.id.startsWith('domain/my-') ? '★ '+saved.name : label(saved));
    tab('author');
  }
  launch.onclick=open;
  load();
  return {open,close:()=>shell.close(),load:loadEntry,newDomain:()=>c('new').click(),save:()=>c('save').click(),score:()=>quality(),
    dispose(){clearInterval(timer);shell.close();shell.remove();launch.remove();}};
}
