// Opt-in, offline, throwaway run using normal controller and combat input.
// Never infer a hardware pass from a shortened, paused or upscaled run.
import { ESTATES } from '../../../shared/estates.js';

export function summarize(samples, travel, casts, display) {
  const ordered = samples.map(s => s.ms).sort((a,b) => a-b);
  const seconds = ordered.reduce((sum, ms) => sum + ms, 0) / 1000;
  const fps = seconds ? ordered.length / seconds : 0;
  const p95 = ordered[Math.ceil(ordered.length * .95) - 1] ?? 0;
  const native = samples.length > 0 && samples.every(({w,h}) => Math.max(w,h) >= 2560 && Math.min(w,h) >= 1440);
  const complete = seconds >= 30 && travel >= 20 && casts >= 2 && !display.losses && !display.interruptions;
  return { frames: samples.length, seconds, fps, p95, native, travel, casts, ...display, complete,
    atTarget: complete && native && fps >= 59.5 && p95 <= 18 };
}

export function prepareTrial(ctx) {
  const {params, input, engine, bus} = ctx;
  const site = ESTATES.find(s => s.id === params.get('fieldtest'));
  if (!site) return null;
  ctx.fieldTrial = true;
  params.delete('server');
  params.delete('world');
  for (const [key,value] of Object.entries({
    offline:1, name:'Scout', oath:site.oath, cls:'ninja', cinematic:0, nointro:1,
    spawn:[site.x,site.z+19], time:site.id==='maple'?16:13,
    weather:site.id==='maple'?'rain,0.8':'clear', bots:0, seed:15015,
  })) params.set(key, String(value));

  let panel, off, unlisten, offPause, done=false;
  function release() {
    if (off) queueMicrotask(off);
    unlisten?.(); offPause?.();
    input.setVirtualMove(0,0);
    input.setVirtualSprint(false);
  }
  function start() {
    const {player, orbit} = ctx.actors;
    orbit.intro = null;
    orbit.yaw = Math.PI;
    orbit.pitch = -.05;
    const samples=[];
    let group, last, warmup=5, startedAt=performance.now(), warmupMs, elapsed=0, direction=1, travel=0, casts=0, next=0, lastLabel=-1;
    let z=player.position.z;
    const panelStyle = 'position:fixed;z-index:2147483600;left:50%;transform:translateX(-50%);color:#fff6da;background:#101822f0;border:1px solid #bc9951;border-radius:8px;padding:10px 16px;font:600 14px/1.5 system-ui;white-space:pre-line;text-align:center;';
    panel = document.createElement('button');
    panel.style.cssText=panelStyle+'top:20%;max-width:92vw;cursor:pointer';
    panel.textContent='Starting field test · Stop';
    document.body.append(panel);
    function finish() {
      if (done) return;
      done = true;
      release();
      const result=summarize(samples,travel,casts,engine.displayStats());
      const ranges=[...new Set(samples.map(s=>s.w+' × '+s.h))];
      ctx.trialReport={site:site.id, quality:ctx.quality.name, warmupMs, resolutions:ranges, ...result};
      panel.style.cssText=panelStyle+'top:50%;transform:translate(-50%,-50%);width:min(380px,90vw);max-height:88vh;overflow:auto;cursor:pointer';
      panel.textContent=[
        site.label+' · '+ctx.quality.name,
        result.fps.toFixed(1)+' FPS · p95 '+result.p95.toFixed(1)+' ms',
        ranges.slice(-3).join(' / ') || 'No samples',
        'Warm-up '+((warmupMs??0)/1000).toFixed(1)+' s · Run '+result.seconds.toFixed(1)+' s',
        travel.toFixed(1)+' m · '+casts+' casts',
        result.interruptions+' interruptions · '+result.losses+' GPU losses · '+result.restores+' restored',
        !result.complete?'Incomplete run':result.atTarget?'1440p / 60 target reached':'1440p / 60 target not reached',
        'Test character is temporary · Return to title',
      ].join('\n');
      panel.dataset.complete = 'true';
      panel.onclick=()=>location.replace(location.pathname);
    }
    panel.onclick=finish;
    unlisten=bus.on('net:ev',e=>{
      if (e.type==='cast' && e.src===ctx.net.selfId && !e.castTime) casts++;
    });
    offPause=bus.on('game:paused', () => { last=undefined; });
    off=ctx.addUpdate(dt=>{
      if (done) return;
      if (!group?.parent) group=ctx.scene.getObjectByName(site.label);
      if (!dt || !input.gameplayEnabled || !group?.visible) {
        last=undefined;
        return;
      }
      const now=performance.now();
      // The first scene draw links shaders and can take longer than a whole
      // run on a software renderer. Report startup separately, then include
      // every interval during movement and casting, including long stalls.
      if (warmup>0) {
        warmup--;
        z=player.position.z;
        return;
      }
      warmupMs ??= now-startedAt;
      if (last!==undefined && now>last) {
        const ms=now-last;
        samples.push({ms,w:engine.getRenderWidth(),h:engine.getRenderHeight()});
        elapsed+=ms;
      }
      last=now;
      travel+=Math.abs(z-player.position.z);
      z=player.position.z;
      if (elapsed>=30000) return finish();
      if (z<=site.z-16) direction=-1;
      if (z>=site.z+18) direction=1;
      input.setVirtualMove(0,direction);
      input.setVirtualSprint(true);
      if (ctx.clock.time>=next) {
        input.press(casts%2 ? 'slot1':'slot0');
        next=ctx.clock.time+2.2;
      }
      const label=Math.ceil((30000-elapsed)/1000);
      if (label!==lastLabel) panel.textContent='Field test · '+label+' s · Stop';
      lastLabel=label;
    }, 1); // Combat consumes presses at order 30, before endFrame clears them.
  }
  return {start,dispose() { release(); panel?.remove(); }};
}
