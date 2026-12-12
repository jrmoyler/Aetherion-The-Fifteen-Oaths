import {deepFreeze} from '../metamorphosis/schema.js';

// Local design policies. These thresholds flag review, never change combat.
export const PROFILES = deepFreeze({
  action:{burst:2,sustain:1,support:2,area:70},
  tactical:{burst:1.5,sustain:.8,support:2,area:35},
  arena:{burst:1,sustain:.6,support:1,area:50},
  survival:{burst:2,sustain:.5,support:.75,area:120},
  boss:{burst:4,sustain:2,support:3,area:180},
  cooperative:{burst:2,sustain:1,support:4,area:100}
});
export function evaluate(d, policy=PROFILES[d.profile]) {
  for (const key of ['burst','sustain','support','area'])
    if (!(Number.isFinite(policy?.[key]) && policy[key]>0)) throw Error('Invalid balance threshold '+key);
  const burst=d.damage*d.targets, total=burst*d.repeat, support=d.healing*d.targets*d.repeat;
  const cycle=Math.max(d.cooldown,d.duration+d.recovery+d.telegraph+d.charge+d.delay);
  const estimates={
    burst,total,support,sustain:30*total/cycle,area:Math.PI*d.radius**2,
    expectedDamage:total*d.accuracy*d.reliability,
    exposureTicks:d.telegraph+d.charge+d.recovery,controlTicks:d.status?d.statusTicks*d.repeat:0,
    energy:d.energy+(d.activation==='channel'?d.channelCost*Math.floor((d.duration-1)/d.interval):0),mobility:d.mobility,range:d.range,
    risk:d.selfRisk,interruptible:d.interruptible,environmental:!!(d.requireElement||d.minMoisture||d.threshold),
    reaction:d.reaction,mutation:d.modifier,cooperative:d.target==='ally'||d.healing>0
  };
  const warnings=[];
  if(estimates.energy+d.reserve>d.maxEnergy) warnings.push('Channel will deplete before expiry. Lower upkeep or increase interval.');
  for(const [key,advice] of Object.entries({
    burst:'Lower direct damage or target count',sustain:'Reduce repeats or lengthen recovery',
    support:'Reduce healing per target',area:'Shrink radius or shorten persistence'
  })) if(estimates[key]>policy[key]) warnings.push(key+' exceeds '+policy[key]+'. '+advice+'.');
  if(!d.interruptible&&!estimates.exposureTicks) warnings.push('No interruption window. Add a telegraph or recovery.');
  if(d.modifier&&!estimates.environmental&&d.energy<10) warnings.push('Low-cost mutation. Consider an environmental requirement.');
  return {estimates,warnings,profile:d.profile,policy:{...policy},measured:null};
}
