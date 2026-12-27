import { DODGE_DURATION } from './character/locomotion.js';

// Fit authored poses to the gameplay cadence while preserving the characteristic
// contacts. The takeoff extension finishes before the physical jump apex, and
// the dodge completes as the controller restores ordinary locomotion.
// The seven newer clips use the asset agent's measured authored contacts (peak hand speed, which anim-analysis.js
// measures, lands on the wind-up for attack_4 and the recoil for stagger, so it is kept only as the fallback for
// a clip given authoredContact 'auto' with a `guess`).
export const COMBAT_TIMING = Object.freeze({
  attack_1: {duration:.56, contact:.16, authoredContact:.35},
  attack_2: {duration:.60, contact:.18, authoredContact:.35},
  attack_3: {duration:.72, contact:.24, authoredContact:.38},
  attack_4: {duration:.86, contact:.46, authoredContact:.58},
  heavy_slam: {duration:1.10, contact:.52, authoredContact:.50},
  dash_strike: {duration:.62, contact:.22, authoredContact:.40},
  cast_projectile: {duration:.60, contact:.22, authoredContact:.40},
  cast_buff: {duration:1.0, contact:.50, authoredContact:.52},
  cast_release: {duration:.55, contact:.18, authoredContact:.40},
  // Raise, then drive the palms down. The authored drop lasts a tenth of a second and read as a jump cut, so it is
  // spread over a fifth, [authored fraction, gameplay second], with the spell still going off mid-drive at .30.
  cast_aoe: {duration:.82, contact:.30, authoredContact:.39, keys:[[.31,.16],[.39,.30],[.46,.40]]},
  hit: {duration:.28, contact:.055, authoredContact:.25},
  hit_heavy: {duration:.70, contact:.08, authoredContact:.12},
  stagger: {duration:1.2, contact:.12, authoredContact:.10},
  land: {duration:.24, contact:.05, authoredContact:.20},
  jump_start: {duration:.22, contact:.075, authoredContact:11/14},
  dodge: {duration:DODGE_DURATION, contact:.19, authoredContact:.40},
});
const cache = new WeakMap(), measuredCache = new WeakMap();
/** Gameplay contact time (s) of a prepared clip, or null when it is not a timed combat clip. */
export const contactTime = name => COMBAT_TIMING[String(name).toLowerCase()]?.contact ?? null;

/** Longest wind-up (s) your own basic strike may show between the press and the contact. */
export const PRESS_TO_CONTACT = .3;
/** How far into its wind-up a strike starts when you press it: the slow finishers open already coiled. */
export const strikeLead = name => Math.max(0, (contactTime(name) ?? 0) - PRESS_TO_CONTACT);

/**
 * Retime combat clips. `measure(clip, guess)` (optional) returns the authored contact fraction for 'auto' entries;
 * results are cached separately for measured and unmeasured calls.
 */
export function prepareCombatClips(clips, measure = null) {
  const store = measure ? measuredCache : cache;
  if (store.has(clips)) return store.get(clips);
  const prepared=clips.map(source=>{
    const timing=COMBAT_TIMING[source.name.toLowerCase()];
    if(!timing || !(source.duration>0)) return source;
    let fraction=source.userData?.contact ?? timing.authoredContact; // a performed clip knows its own contact
    if(fraction==='auto') fraction=measure ? measure(source, timing.guess) : timing.guess;
    fraction=Math.min(.9,Math.max(.05,fraction));
    const clip=source.clone();
    const keys=[[0,0],...(timing.keys && !source.userData?.performed ? timing.keys : [[fraction,timing.contact]]),[1,timing.duration]];
    for(const track of clip.tracks) for(let i=0;i<track.times.length;i++) {
      const t=track.times[i]/source.duration;
      let k=1; while(k<keys.length-1 && t>keys[k][0]) k++;
      const [t0,s0]=keys[k-1], [t1,s1]=keys[k];
      track.times[i]=s0+(t-t0)/(t1-t0)*(s1-s0);
    }
    clip.duration=timing.duration;clip.userData={...source.userData};return clip;
  });
  store.set(clips,prepared);return prepared;
}
