import { makeDomainGraph, compileDomain, packDomains, unpackDomains, DOMAIN_NODES } from './domains.js';

// A lab-side editor. The compiled data crossing into the host contains no DOM,
// authoring callbacks or executable code. Raw source is always editable.
export function domainEditor(currentDefinition, place) {
  const root=document.createElement('details');
  root.innerHTML=`
    <summary>Foundry · domain graph v2</summary>
    <p>Load the current selection or paste a graph below. Loading replaces this draft.</p>
    <button type="button">Load selection</button>
    <label>Connected node<select></select></label>
    <pre></pre>
    <label>Value as JSON<input autocomplete="off" spellcheck="false"></label>
    <button type="button">Apply value to graph</button>
    <label>Graph or package JSON<textarea spellcheck="false" rows="7"
      style="display:block;width:100%;resize:vertical;padding:8px;font:14px/1.5 monospace;background:#07101f;color:#d7e6f7"></textarea></label>
    <div class="sv-grid">
      <button type="button">Compile graph</button>
      <button type="button">Place graph</button>
      <button type="button">Export package</button>
      <button type="button">Import package</button>
    </div>
    <p role="status" style="overflow-wrap:anywhere">Drafts stay on this page. Copy exported JSON to keep a package.</p>`;
  const select=root.querySelector('select'),port=root.querySelector('pre'),value=root.querySelector('input');
  const source=root.querySelector('textarea'), status=root.querySelector('[role=status]');
  const [load,apply,compile,create,save,open]=root.querySelectorAll('button');
  let graph;
  const describe=a=>a.definition.name+' · '+a.hash+' · '+a.budgets.nodes+' nodes · '+a.budgets.rules+' rules';
  function inspect(){
    const n=graph?.nodes.find(n=>n.id===select.value);
    if(!n)return;
    const spec=DOMAIN_NODES[n.type];
    const routes=graph.edges.filter(e=>e.from===n.id).map(e=>e.to+'.'+e.in);
    port.textContent=[n.type+' → '+spec.output,routes.join(', '),
      spec.channel?spec.min+' to '+spec.max+' '+spec.unit:''].filter(Boolean).join('\n');
    value.value=JSON.stringify(n.value);
  }
  function disconnect(){
    graph=null;
    select.replaceChildren();
    value.value=port.textContent='';
    apply.disabled=value.disabled=select.disabled=true;
  }
  function show(draft){
    const a=compileDomain(draft);
    const previous=select.value;
    graph=draft;
    source.value=JSON.stringify(graph,null,2);
    select.replaceChildren(...graph.nodes.filter(n=>n.type!=='domain').map(n=>new Option(n.id+' · '+n.type,n.id)));
    if(graph.nodes.some(n=>n.id===previous && n.type!=='domain'))select.value=previous;
    apply.disabled=value.disabled=select.disabled=false;
    inspect();
    status.textContent=describe(a);
    return a;
  }
  function action(button,fn){
    button.addEventListener('click',event=>{
      event.stopPropagation();
      try {fn();}
      catch(error){status.textContent=(error.stage??'Draft')+' · '+error.message;}
    });
  }
  disconnect();
  source.addEventListener('input',disconnect);
  select.addEventListener('change',inspect);
  action(load,()=>show(makeDomainGraph(currentDefinition())));
  action(apply,()=>{
    const draft=structuredClone(graph);
    draft.nodes.find(n=>n.id===select.value).value=JSON.parse(value.value);
    show(draft);
  });
  function parse(){
    if(source.value.length>65536)throw Error('Graph too large. Use Import for a package.');
    return JSON.parse(source.value);
  }
  action(compile,()=>show(parse()));
  action(create,()=>{
    const a=show(parse());
    if(Object.keys(a.binding).length)throw Error('This graph requires an authorized cast receipt. Direct placement disabled.');
    const result=place(a.definition);
    if(!result?.ok)throw Error(result?.reason??'Placement refused');
    status.textContent='Placed · '+describe(a);
  });
  action(save,()=>{
    const pkg=packDomains([parse()]);
    disconnect();
    source.value=JSON.stringify(pkg);
    source.focus();
    source.select();
    status.textContent='Copy selected package JSON. Import to return to editing.';
  });
  action(open,()=>{
    const graphs=unpackDomains(source.value);
    if(graphs.length!==1)throw Error('The lab edits one domain at a time. Import a single-domain package.');
    show(graphs[0]);
  });
  return root;
}
