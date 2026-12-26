import { ruleReadout } from './feedback.js';
import { observeEdges, flightWake } from './signals.js';
import { attemptFold } from './fold.js';
import { TerritoryHost } from './host.js';
import { DomainPresentation } from './presentation.js';
import { installDomainLab } from './lab.js';
import { elementOf } from '../config/elements.js';

export function installArena(app) {
  const host=new TerritoryHost(app.combat.manager,app.worldState.engine);
  if (matchMedia('(max-width:900px) and (max-height:480px)').matches) app.editor.gui.close();
  const view=new DomainPresentation(app.scene,{ground:app.ground});
  const wake=flightWake(app.scene);
  const readout=ruleReadout();
  host.fold=()=>attemptFold(app,host);
  host.playerChallenge=()=>{
    if(app.paused || !app.combat.enabled || !app.character.root.visible || app._summonOut() ||
       app.locomotion.dashing || app.abilities.active.length)
      return host.lastResult={ok:false,reason:'challenge unavailable'};
    return host.challenge();
  };
  const territoryKey=e=>{
    if(!['KeyJ','KeyL'].includes(e.code)||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
      document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if(e.code==='KeyL'){
      const r=host.playerChallenge();
      app.hud.showToast(!r.ok?r.reason:r.type==='damageAnchor'?'Anchor integrity · '+r.remaining:
        r.progress===100?'Territory secured':'Capture · '+r.progress+'%');
      return;
    }
    const result=host.fold();
    app.hud.showToast(result.ok?'Crossed Twin Horizons':result.reason);
  };
  window.addEventListener('keydown',territoryKey);
  const lab=installDomainLab(app,host);
  app.domainLab=lab;
  // Spellbook deploy: place a signature or saved domain at the caster now.
  host.deploy=def=>{
    if(!app.combat.enabled) return {ok:false,reason:'Enable combat in the practice arena first'};
    const result=host.place(structuredClone(def),false);
    if(result?.ok) app.hud?.showToast('Deployed · '+def.name);
    return result?.ok ? {ok:true} : {ok:false,reason:result?.reason ?? 'Domain refused'};
  };
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  host.allowed=uid=>!app.combat.enabled || host.values('caster',elementOf(uid)).abilityEligibility!==false;
  let observed;
  host.render=()=>{
    host.attachMutation(app.metamorphosis.engine);
    const {engine,manager}=host;
    const actor=manager.entities.get('caster');
    const observer=actor?.alive && !actor.pendingKill ? {id:actor.id,teamId:actor.teamId,position:actor.position,element:elementOf(app.slot?.uid)} : null;
    const visible=app.combat.enabled && (!host.paused || document.querySelector('dialog.sv-lab[open]'));
    const instances=visible?engine.instances:[];
    // DomainEngine replaces this immutable view on every invalidation,
    // including same-tick actions. Extra render frames reuse the observation.
    if(observed?.instances!==instances || observed?.team!==observer?.teamId || observed?.element!==observer?.element){
      observed={instances,team:observer?.teamId,element:observer?.element,edges:observeEdges(engine,observer??{},instances)};
    }
    const local=observer && instances.length && !host.paused ? engine.facts(actor.position,observer) : null;
    readout.update(local);
    wake.update(app.metamorphosis.engine,reduced.matches || host.paused || !instances.length);
    view.update(instances,engine.tick,engine.history,reduced.matches||host.paused,local,observer,observed.edges);
  };
  const stop=host.dispose.bind(host);
  host.dispose=()=>{window.removeEventListener('keydown',territoryKey);lab?.dispose();observed=null;wake.dispose();readout.dispose();view.dispose();stop();};
  return host;
}
