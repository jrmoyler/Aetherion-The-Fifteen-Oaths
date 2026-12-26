import { ELEMENT_IDS, ELEMENT_LABEL } from '../combat/ucsm/ontology.js';
import { SIGNATURE_REACTIONS } from './signatures.js';
import { evaluateReaction, PARAMETERS, TARGET_KINDS, REACTION_GRAPH, registerReaction, isCreationId } from './graph.js';
import { REACTION_FAMILIES } from './families.js';
import { newReaction, partnersFor, refine, score, publish, load as loadCreation, QUALITY_BAR } from './quality.js';
import { ReactionEngine } from './engine.js';
import { createLabStage } from './labStage.js';
import './reactionLab.css';
import { queueScenario } from './arenaScenario.js';
import { labDock } from '../ui/labDock.js';

const elementOptions = ELEMENT_IDS.map(e => '<option value="'+e+'">'+ELEMENT_LABEL[e]+'</option>').join('');
const signatureById = new Map(SIGNATURE_REACTIONS.map(d => [d.id,d]));
const DRAFT = 'catalyst:my-draft';
// Shipped signatures, the draft being made, and saved spellbook creations.
const lookupDef = id => signatureById.get(id) ?? (isCreationId(id) ? REACTION_GRAPH.lookup(id) ?? loadCreation(id)?.definition ?? null : null);
const pretty = value => JSON.stringify(value, null, 2);
const el = (tag, text) => Object.assign(document.createElement(tag), {textContent: text});
const clamp = (v,min,max) => Math.max(min, Math.min(max,v));
const title = id => id.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());

export function installReactionLab(app = {}) {
  const shell = document.createElement('dialog');
  shell.className = 'catalyst-lab';
  shell.setAttribute('aria-labelledby','catalyst-heading');
  shell.innerHTML = `
<header><div><small>Ability Matrix / Project Catalyst</small><h1 id="catalyst-heading">Reaction Laboratory</h1></div><button data-close aria-label="Close laboratory">Close</button></header>
<div class="lab-layout"><section class="lab-work"><div class="lab-stage"></div>
<div class="lab-transport"><button data-inject>Inject</button><button data-play>Run</button><button data-step>Step</button><button data-replay>Replay</button><button data-reset>Reset</button></div>
<p class="lab-status" role="status"></p><output class="lab-metrics"></output>
<nav aria-label="Inspection panels"><button data-view="event" aria-pressed="true">Timeline</button><button data-view="graph">Graph</button><button data-view="matrix">Pair matrix</button><button data-view="arena">Live arena</button></nav>
<div class="lab-inspect" tabindex="0"></div></section>
<section class="lab-settings" aria-label="Experiment controls"><fieldset class="lab-create"><legend>Create a new reaction</legend>
<div class="lab-row"><label>Element<select data-c-element>${elementOptions}</select></label><label>Partner<select data-c-partner></select></label></div>
<div class="lab-row"><label>Family<select data-c-family></select></label><label>Name<input data-c-name maxlength="40" placeholder="Generated"></label></div>
<div class="lab-row lab-create-actions"><button data-c-new>New reaction</button><button data-c-polish>Polish to the bar</button><button data-c-save class="lab-save">Add to spellbook</button></div>
<output data-c-quality class="lab-quality">Make a reaction to score it</output><ul data-c-notes class="lab-notes"></ul>
<small>Every reaction is scored out of 10. Only ${QUALITY_BAR} or better can be saved; new reactions are polished to the bar before you see them.</small></fieldset>
<label>Signature reaction<select data-scenario><option value="">Custom experiment</option></select></label>
<button data-practice>Run on nearest arena target</button><small>Practice seeds the selected ingredients and conditions in live combat.</small>
<div class="lab-row"><label>Input mode<select data-mode><option value="sequential">Sequential</option><option value="simultaneous">Simultaneous</option></select></label><label>Seed<input data-seed type="number" min="0" max="4294967295" step="1" value="1"></label></div>
<fieldset><legend>Element inputs</legend><div class="lab-inputs"></div></fieldset>
<div class="lab-row"><label>Target<select data-target></select></label><label>Propagation<select data-network><option value="isolated">Isolated cell</option><option value="linked">Three linked cells</option></select></label></div>
<details><summary>Environmental parameters</summary><div class="lab-fields"></div></details>
</section></div>`;
  const find = selector => shell.querySelector(selector);
  const stageHost = find('.lab-stage'), status = find('.lab-status'), metrics = find('.lab-metrics'), inspector = find('.lab-inspect');
  const launcher = el('button','Reaction Lab');
  launcher.className = 'catalyst-launch';
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup','dialog');
  labDock().append(launcher);
  document.body.append(shell);
  for (const d of SIGNATURE_REACTIONS) find('[data-scenario]').add(new Option(ELEMENT_LABEL[d.element]+' / '+d.name, d.id));
  for (const kind of TARGET_KINDS) find('[data-target]').add(new Option(title(kind),kind));
  const slots = ['Resident','Incoming','Third input'].map((name,index) => {
    const row = el('div','');
    row.className='lab-row';
    row.innerHTML='<label>'+name+'<select>'+(index===2?'<option value="">None</option>':'')+elementOptions+'</select></label><label>Intensity<input type="number" min="0" max="1" step="0.05" value="1"></label>';
    find('.lab-inputs').append(row);
    return {select:row.querySelector('select'), power:row.querySelector('input')};
  });
  slots[1].select.value='water';
  const parameters = new Map(PARAMETERS.map(key => {
    const label = el('label',title(key)), input = document.createElement('input');
    input.type='number';input.min='0';input.max='1';input.step='0.05';input.placeholder='Unset';
    label.append(input);find('.lab-fields').append(label);
    return [key,input];
  }));
  let engine, stage, frame = 0, last = 0, playing = false, view='event', serial=0, tickMs=0;
  let disposed=false, records=[], lastArenaRead=0;
  function remember(record) {
    if(records.length >= engine.budgets.maxTrace) records.shift();
    records.push(record);
    status.textContent='T'+record.tick+' · '+record.resolution.name+' · '+record.resolution.classification;
    stage?.accept(record);
  }
  const seed = () => clamp(Math.floor(Number(find('[data-seed]').value)||0),0,0xffffffff);
  const elements = () => slots.filter(s=>s.select.value).map(s=>({element:s.select.value,intensity:clamp(Number(s.power.value)||0,0,1),quantity:1}));
  const context = () => ({
    mode:find('[data-mode]').value, targetKind:find('[data-target]').value,
    parameters:Object.fromEntries([...parameters].filter(([,i])=>i.value!=='').map(([key,i])=>[key,clamp(Number(i.value),0,1)]))
  });
  function reset() {
    playing=false; last=0; serial=0; tickMs=0; records=[];
    engine = new ReactionEngine({seed:seed()}); stage?.reset(); stage?.draw(0);
    if (shell.open) refresh();
  }
  function inject() {
    const id='lab-'+(++serial), input=elements();
    const linked = find('[data-network]').value === 'linked';
    const edge=evaluateReaction(input,context());
    const routed=edge.products?.[0]?.element;
    const share=(edge.consequence?.spread??0)/2;
    // Route into compatible substrates using graph evaluation, with no per-signature shortcuts.
    const partners=linked && routed ? ELEMENT_IDS.filter(partner=>{
      const next=evaluateReaction([{element:routed,intensity:share},partner],context());
      return next.consequence?.activated;
    }) : [];
    const west=partners[0]??input[0].element, east=partners[1]??partners[0]??input[1].element;
    const admission=engine.submit({eventId:id,castId:'cast-'+id,sourceId:'lab-operator',regionId:'origin',targetId:'origin',elements:input,context:context(),
      ...(linked ? {network:{origin:['west','east'],west:['origin'],east:['origin']}, regions:{west:{elements:[west],targetId:'west'},east:{elements:[east],targetId:'east'}}} : {})
    });
    status.textContent=admission?.accepted===false?'Input rejected: '+admission.reason:'Input queued · '+id;
    refresh();
  }
  function loadScenario(id) {
    const d=lookupDef(id);
    if (d && isCreationId(id) && ![...find('[data-scenario]').options].some(o=>o.value===id)) find('[data-scenario]').add(new Option('★ '+d.name, id));
    if (!d) throw new Error('Unknown reaction scenario: '+id);
    find('[data-scenario]').value=id;
    find('[data-mode]').value=d.ordered?'sequential':'simultaneous';
    find('[data-target]').value='environment';
    find('[data-network]').value='isolated';
    slots.forEach((s,i)=>{s.select.value=d.inputs[i]?.element??d.inputs[i]??'';s.power.value='1';});
    for(const [key,input] of parameters) input.value=d.conditions?.[key]??'';
    reset(); inject();
    status.textContent='Loaded '+d.name+' · step to activate';
  }
  function step(count=1) {
    if (!Number.isInteger(count)||count<0||count>10000) throw new RangeError('Step count must be between 0 and 10000.');
    const start=performance.now();
    for(let i=0;i<count;i++) for(const rec of engine.step()) remember(rec);
    tickMs=(performance.now()-start)/Math.max(1,count);
    stage?.draw(engine.tick); refresh();
    return engine.tick;
  }
  function frameLoop(time) {
    if (!shell.open) return;
    const tickBefore=engine.tick;
    if(playing && last && time-last>60000){playing=false;status.textContent='Paused after foreground suspension';refresh(false);}
    if (playing && last) {
      const start=performance.now();
      for(const rec of engine.advance((time-last)/1000)) remember(rec);
      if(engine.tick!==tickBefore) tickMs=(performance.now()-start)/(engine.tick-tickBefore);
    }
    last=time;
    if (engine.tick!==tickBefore) {
      stage?.draw(engine.tick);
      if(engine.tick%3===0 || engine.tick-tickBefore>2) refresh(false);
    }
    if(view==='arena' && time-lastArenaRead>350){inspect();lastArenaRead=time;}
    frame=requestAnimationFrame(frameLoop);
  }
  function inspect() {
    inspector.replaceChildren();
    if(view==='arena') {
      const live=app.catalyst?.engine;
      inspector.append(el('h2','Live arena reactions'));
      if(!live){ inspector.append(el('p','Open the laboratory inside the sandbox to inspect the arena.')); return; }
      const m=live.metrics();
      inspector.append(el('p',m.resolved+' resolved · '+m.queued+' queued · '+m.activeProducts+' products · depth '+m.peakDepth));
      const list=el('ol','');
      for(const r of live.trace().slice(-12).reverse()) {
        const li=el('li','');
        li.append(el('strong','T'+r.tick+' · '+(r.reactionId??r.classification??r.reason)),
          el('small',[r.eventId,r.regionId,r.sourceId,r.castId].filter(Boolean).join(' · ')));
        list.append(li);
      }
      inspector.append(list);return;
    }
    if(view==='matrix') {
      const resident=slots[0].select.value;
      inspector.append(el('h2',ELEMENT_LABEL[resident]+' / incoming element'));
      inspector.append(el('p','Select an incoming element to inspect its resolved edge.'));
      const list = el('div',''); list.className='lab-pairs';
      for(const e of ELEMENT_IDS) {
        const result=evaluateReaction([{element:resident,intensity:Number(slots[0].power.value)}, {element:e,intensity:Number(slots[1].power.value)}], context());
        const button=el('button','');button.append(el('strong',ELEMENT_LABEL[e]),el('span',result.classification));
        button.onclick=()=>{slots[1].select.value=e;slots[2].select.value='';find('[data-scenario]').value='';selectView('graph');};
        list.append(button);
      }
      inspector.append(list);return;
    }
    if(view==='graph') {
      const r=evaluateReaction(elements(),context());
      inspector.append(el('h2',r.name??r.reactionId??r.classification),el('p',r.reason??r.classification));
      const path=el('div',''); path.className='lab-path';
      const nodes=[
        ['Reagents',elements().map(i=>ELEMENT_LABEL[i.element]+' · '+i.intensity.toFixed(2))],
        ['Contact',[r.definition?.family??r.classification]],
        ['Products',r.products?.length ? r.products.map(p=>p.id) : [r.legacy?.emits??'None']],
      ];
      for(const [name,values] of nodes) {
        const group=el('div',''); group.append(el('small',name));
        for(const value of values)group.append(el('span',value));
        path.append(group);
      }
      inspector.append(path);
      const pre=el('pre',pretty({inputs:elements(),context:context(),classification:r.classification,products:r.products,definition:r.definition,legacy:r.legacy}));
      const details=el('details','');
      details.append(el('summary','Inspect graph definition'),pre);
      inspector.append(details);return;
    }
    const trace=records, products=engine.products();
    inspector.append(el('h2','Active products · '+products.length));
    inspector.append(el('p',products.length?products.map(p=>p.id+' @ '+p.regionId+' until tick '+p.expiresTick).join(' · '):'No active products.'));
    inspector.append(el('h2','Reaction timeline'));
    if(trace.some(rec=>rec.parentId)) {
      const relations=el('details','');
      relations.open=true;
      relations.append(el('summary','Propagation paths'));
      const tree=el('ul',''); tree.className='lab-tree';
      const byId=new Map();
      for(const rec of trace) {
        const row=el('li',rec.regionId+' · T'+rec.tick+' · '+rec.resolution.name);
        const parent=byId.get(rec.parentId);
        if(parent) {
          let children=parent.querySelector(':scope > ul');
          if(!children){children=el('ul','');parent.append(children);}
          children.append(row);
        }else tree.append(row);
        byId.set(rec.eventId,row);
      }
      relations.append(tree);inspector.append(relations);
    }
    if(!trace.length) inspector.append(el('p','Inject elements and step one tick to resolve the first interaction.'));
    const list=el('ol','');
    for (const rec of trace.slice(-16).reverse()) {
      const li=el('li','');
      li.style.setProperty('--depth',Math.min(4,rec.depth??0));
      const r=rec.resolution;
      li.append(el('strong','T'+rec.tick+' · '+(r?.name??r?.reactionId??r?.classification??rec.reason??rec.type??'Event')),
        el('small',[rec.eventId,rec.parentId?'from '+rec.parentId:null,'depth '+(rec.depth??0),rec.sourceId,rec.castId,rec.regionId].filter(Boolean).join(' · ')));
      const consequences=r?.consequence??r?.consequences;
      if(r?.definition && consequences?.activated) {
        const {combat,environment}=r.definition;
        li.append(el('small',combat.kind+' · '+combat.status+' / '+environment.parameter+' '+(environment.delta>0?'+':'')+environment.delta));
      }
      if(consequences) {
        const detail=el('details','');
        detail.append(el('summary','Material and energy balance'),el('pre',pretty(consequences)));
        li.append(detail);
      }
      list.append(li);
    }
    inspector.append(list);
  }
  function refresh(updateInspector=true) {
    if(!shell.open)return;
    find('[data-play]').textContent=playing?'Pause':'Run';
    const m=engine.metrics();
    metrics.textContent='Tick '+engine.tick+'   /   '+m.resolved+' events   /   '+m.queued+' queued   /   depth '+m.peakDepth+'   /   '+tickMs.toFixed(2)+' ms per tick   /   '+(stage?.info().calls??0)+' draws';
    metrics.title=pretty(m);
    if(updateInspector || view==='event') inspect();
  }
  function selectView(value) {
    view=value;
    for(const button of shell.querySelectorAll('[data-view]')) button.setAttribute('aria-pressed',String(button.dataset.view===view));
    inspect();
  }
  function open() {
    if(disposed || shell.open)return;
    shell.showModal();
    try { stage=createLabStage(stageHost); for(const rec of records)stage.accept(rec);stage.draw(engine.tick); }
    catch(error){stageHost.textContent='3D stage unavailable · '+error.message;}
    refresh();last=0;frame=requestAnimationFrame(frameLoop);
  }
  function close() { if(shell.open){ shell.close(); stop(); } }
  function stop() {
    cancelAnimationFrame(frame);playing=false;last=0;
    stage?.dispose();stage=null;
  }
  function replay() {
    const log=engine.exportReplay(), expected=engine.stateHash();
    engine=ReactionEngine.replay(log);playing=false;
    stage?.reset(); for(const rec of records) stage?.accept(rec); stage?.draw(engine.tick);
    status.textContent=(engine.stateHash()===expected?'Replay matched · ':'Replay diverged · ')+engine.stateHash();
    refresh();
  }
  const practice = find('[data-practice]');
  practice.hidden = !app.catalyst;
  practice.onclick = () => {
    const id = find('[data-scenario]').value;
    const result = queueScenario(app, id);
    if (!result.accepted) { status.textContent = result.reason; return; }
    close();
    app.hud?.showToast('Queued · ' + lookupDef(id).name);
  };
  // Create: a brand-new reaction, scored and polished to the bar, then saved.
  const create = {
    element: find('[data-c-element]'), partner: find('[data-c-partner]'), family: find('[data-c-family]'),
    name: find('[data-c-name]'), quality: find('[data-c-quality]'), notes: find('[data-c-notes]'),
  };
  for (const f of REACTION_FAMILIES) create.family.add(new Option(title(f), f));
  let draft = null, project = null, draftSeed = 0;
  const fillPartners = () => {
    const keep = create.partner.value;
    create.partner.replaceChildren(...partnersFor(create.element.value).map(e => new Option(ELEMENT_LABEL[e], e)));
    if ([...create.partner.options].some(o => o.value === keep)) create.partner.value = keep;
  };
  fillPartners();
  function showQuality(card) {
    create.quality.textContent = 'Quality ' + card.score.toFixed(1) + ' / 10 · ' + (card.pass ? 'meets the bar' : 'below ' + QUALITY_BAR);
    create.quality.dataset.pass = String(card.pass);
    create.notes.replaceChildren(...card.notes.slice(0, 4).map(n => el('li', n)));
    find('[data-c-save]').disabled = !draft;
  }
  function useDraft(def) {
    draft = { ...def, id: DRAFT };
    registerReaction(draft);
    const option = [...find('[data-scenario]').options].find(o => o.value === DRAFT) ?? find('[data-scenario]').appendChild(new Option('', DRAFT));
    option.textContent = '★ Draft / ' + draft.name;
    create.name.value = draft.name;
    loadScenario(DRAFT);
    showQuality(score(draft));
  }
  find('[data-c-new]').onclick = () => {
    project = 'reaction-' + Date.now().toString(36);
    const fresh = newReaction({ element: create.element.value, partner: create.partner.value, family: create.family.value,
      seed: ++draftSeed + Number(find('[data-seed]').value || 0), name: create.name.value.trim() || null });
    useDraft(refine(fresh, { seed: draftSeed }).definition);
  };
  find('[data-c-polish]').onclick = () => {
    if (!draft) return find('[data-c-new]').click();
    const result = refine(draft, { seed: draftSeed || 1 });
    useDraft(result.definition);
    status.textContent = result.changes.length ? 'Polished · ' + result.changes.join(' · ') : 'Already at its best';
  };
  find('[data-c-save]').onclick = () => {
    if (!draft) return;
    try {
      const { record, card } = publish(draft, { project });
      registerReaction(record.definition);
      loadScenario(record.uid);
      showQuality(card);
      window.dispatchEvent(new CustomEvent('matrix:creations', { detail: { uid: record.uid } }));
      status.textContent = 'Added to spellbook · ' + record.name + ' · ' + card.score.toFixed(1) + '/10';
      app.hud?.showToast?.('Added to spellbook · ' + record.name);
    } catch (error) {
      status.textContent = error.message;
    }
  };
  create.element.onchange = () => { fillPartners(); if (draft) find('[data-c-new]').click(); };
  create.partner.onchange = create.family.onchange = () => { if (draft) find('[data-c-new]').click(); };
  create.name.oninput = () => {
    if (!draft) return;
    draft = { ...draft, name: create.name.value.trim() };
    showQuality(score(draft));
  };
  create.name.onchange = () => { if (draft) useDraft(draft); };
  find('[data-c-save]').disabled = true;
  launcher.onclick=open;
  shell.addEventListener('close',()=>{if(!shell.open)stop();});
  shell.addEventListener('keydown',event=>event.stopPropagation());
  shell.addEventListener('pointerdown',event=>event.stopPropagation());
  find('[data-close]').onclick=close;
  find('[data-step]').onclick=()=>{playing=false;step();};
  find('[data-play]').onclick=()=>{playing=!playing;last=0;refresh();};
  find('[data-reset]').onclick=()=>{reset();status.textContent='Simulation reset';};
  find('[data-replay]').onclick=replay;
  find('[data-inject]').onclick=inject;
  find('[data-scenario]').onchange=event=>{if(event.target.value)loadScenario(event.target.value);};
  find('[data-seed]').onchange=()=>{reset();status.textContent='Seed applied · simulation reset';};
  for(const button of shell.querySelectorAll('[data-view]'))button.onclick=()=>selectView(button.dataset.view);
  shell.querySelector('.lab-settings').addEventListener('change',event=>{
    if(event.target.closest('.lab-create'))return;
    if(!event.target.matches('[data-scenario], [data-seed]'))find('[data-scenario]').value='';
    refresh();
  });
  const resize=new ResizeObserver(()=>{if(stage&&shell.open)stage.draw(engine.tick);}); resize.observe(stageHost);
  const pauseHidden = () => { last=0; if(document.hidden && playing){playing=false;refresh(false);} };
  document.addEventListener('visibilitychange', pauseHidden);
  reset();
  const auto=new URLSearchParams(location.search).get('reactionLab');
  if(auto){open();if(lookupDef(auto))loadScenario(auto);}
  return {open,close,step,loadScenario,inject,replay,reset,newReaction:()=>find('[data-c-new]').click(),draft:()=>draft,save:()=>find('[data-c-save]').click(),state:()=>({tick:engine.tick,trace:structuredClone(records),diagnostics:engine.trace(),products:engine.products(),metrics:engine.metrics(),hash:engine.stateHash()}),
    dispose(){disposed=true;close();stop();resize.disconnect();document.removeEventListener('visibilitychange',pauseHidden);launcher.remove();shell.remove();}
  };
}
