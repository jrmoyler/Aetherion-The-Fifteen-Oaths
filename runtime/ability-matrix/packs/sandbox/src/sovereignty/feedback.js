import { CHANNELS } from './rules.js';

// Local rules, not a prediction that a hit, traversal or mutation succeeded.
const labels={
  abilityEligibility:'Cast', healingEligibility:'Healing', mutationEligibility:'Mutation',
  reactionInhibition:'Reactions', spatialTraversal:'Fold', movementSpeed:'Speed',
  damageMitigation:'Guard', resourceConsumption:'Cost', mutationStability:'Stability',
  localTime:'Tempo', projectileVelocity:'Shot speed', projectileSteering:'Turn',
  gravityVector:'Gravity', acceleration:'Accel', targetAcquisition:'Aim',
  visibility:'Sight', resourceRegeneration:'Regen', statusDuration:'Duration',
  elementalAmplification:'Power', elementalExposure:'Exposure', elementalResistance:'Damage taken',
  elementalSuppression:'Power', reactionThreshold:'Threshold', environmentalDeposition:'Deposit'
};
export function localCues(values){
  const cues=[],permissions=[];
  for(const [key,label] of Object.entries(labels)){
    const v=values[key];
    if(v==null) continue;
    if(Array.isArray(v)){
      if(v.some(Boolean)) cues.push(label+' '+v.map(n=>+n.toFixed(1)).join('/'));
    }else if(typeof v==='boolean'){
      if(key==='reactionInhibition'?v:!v) cues.push(label+' blocked');
      else permissions.push(label+' on');
    }else if(v!==CHANNELS[key].neutral){
      const amount=key==='projectileSteering'?+v.toFixed(2)+' rad/s':
        key==='damageMitigation'||key==='environmentalDeposition'?Math.round(v*100)+'%':
        '×'+Number(v.toFixed(2));
      cues.push(label+' '+amount);
    }
  }
  return cues.concat(permissions);
}

export function ruleReadout(){
  const node=document.createElement('div');
  node.dataset.territoryRules='';
  node.style.cssText='position:fixed;bottom:14px;left:50%;transform:translateX(-50%);pointer-events:none;z-index:5;background:#050a18ed;color:#f5f5f5;border-bottom:2px solid #00d9b5;padding:5px 9px;border-radius:4px;font:600 12px/1.4 system-ui;text-align:center;max-width:calc(100% - 140px);width:max-content';
  node.hidden=true;
  document.body.append(node);
  let last,width;
  return {
    update(facts){
      if(last===facts && width===window.innerWidth) return;
      width=window.innerWidth;
      last=facts;
      const cues=localCues(facts?.values??{});
      node.hidden=!cues.length;
      const small=window.innerWidth<540;
      node.textContent=cues.slice(0,small?2:3).join('  ·  ');
      node.style.borderColor=cues.some(c=>c.endsWith('blocked'))?'#ff925b':'#00d9b5';
    },
    dispose(){node.remove();}
  };
}
