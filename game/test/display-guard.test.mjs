import test from 'node:test';
import assert from 'node:assert/strict';
import { watchDisplay, releaseInstanceBindings } from '../src/core/displayGuard.js';
import { prepareTrial, summarize } from '../src/core/fieldTrial.js';
import { createHost } from '../src/net/simHost.js';

function fixture() {
  const canvas=new EventTarget(), window=new EventTarget(), document=new EventTarget();
  document.hidden=false;
  const steps=[];
  const display=watchDisplay({canvas, document, window,
    onSuspend:()=>steps.push('stop'), onResume:()=>steps.push('ready'),
    onLoss:()=>steps.push('lost'), onRestore:()=>steps.push('restore')});
  function emit(target, name) {
    const event=new Event(name,{cancelable:true});
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return {canvas,window,document,display,steps,emit};
}

test('iOS page restore, context restore and visibility may arrive in any order',()=>{
  for(const order of [['visible','restore','show'],['restore','show','visible'],['show','visible','restore']]){
    const {canvas,window,document,display,steps,emit}=fixture();
    document.hidden=true;
    emit(document,'visibilitychange');
    emit(window,'pagehide');
    display.lose();
    assert.equal(emit(canvas,'webglcontextlost'),true);
    assert.deepEqual(steps,['stop','lost']);
    for (const name of order) {
      assert.ok(display.blocked);
      assert.equal(display.presented(),false);
      if (name==='visible') {document.hidden=false;emit(document,'visibilitychange');}
      if (name==='restore') emit(canvas,'webglcontextrestored');
      if (name==='show') emit(window,'pageshow');
    }
    assert.ok(display.waiting);
    assert.equal(display.blocked,false);
    assert.equal(display.presented(),true);
    assert.equal(display.presented(),false);
    assert.deepEqual(steps,['stop','lost','restore','ready']);
    assert.deepEqual(display.stats(),{losses:1,restores:1,interruptions:1});
    display.dispose();display.dispose();
    assert.equal(emit(canvas,'webglcontextlost'),false);
    assert.equal(display.blocked,false);
  }
});

test('another loss before the first resumed frame keeps the game suspended',()=>{
  const {canvas,display,emit}=fixture();
  for (let i=0;i<3;i++){
    emit(canvas,'webglcontextlost');
    assert.equal(display.presented(),false);
    emit(canvas,'webglcontextrestored');
  }
  assert.equal(display.presented(),true);
  assert.equal(display.stats().restores,3);
});

test('checkpoint while paused saves the active hero without advancing combat',()=>{
  const messages=[];
  const host=createHost({frameDriven:true,bots:0,emit:batch=>messages.push(...batch)});
  try {
    host.receive({t:'hello',name:'Estuary',oath:'oath-13',cls:'ninja'});
    const token=messages.find(m=>m.t==='welcome').token;
    host.receive({t:'__pause',paused:true});
    const ticks=host.sim._S.tickN;
    messages.length=0;
    host.receive({t:'__checkpoint'});
    assert.equal(host.sim._S.tickN,ticks);
    assert.equal(messages.length,1);
    assert.equal(messages[0].t,'__save');
    assert.equal(messages[0].token,token);
    assert.equal(messages[0].data.oath,'oath-13');
  } finally {host.stop();}
});

test('device run disables world links and uses the selected region only',()=>{
  const ctx={params:new URLSearchParams('fieldtest=sun&server=foo&world=ABC&spawn=1,2&name=Hero&offline=0')};
  assert.ok(prepareTrial(ctx));
  assert.equal(ctx.fieldTrial,true);
  assert.equal(ctx.params.get('name'),'Scout');
  assert.equal(ctx.params.get('oath'),'oath-09');
  assert.equal(ctx.params.get('spawn'),'100,359');
  assert.equal(ctx.params.get('offline'),'1');
  assert.ok(!ctx.params.has('world') && !ctx.params.has('server'));
  assert.equal(prepareTrial({params:new URLSearchParams('fieldtest=other')}),null);
});

test('the 1440p result rejects upscaling, short, interrupted or static samples and slow pacing',()=>{
  const frame={ms:1000/60,w:2560,h:1440}, frames=Array(1810).fill(frame);
  const report=(samples=frames,losses=0,travel=45,casts=3)=>summarize(samples,travel,casts,{losses}).atTarget;
  assert.equal(report(),true);
  assert.equal(report([...frames,{...frame,w:1920}]),false);
  assert.equal(report(frames.slice(0,250)),false);
  assert.equal(report(frames,1),false);
  assert.equal(report(frames,0,0),false);
  assert.equal(report(frames,0,30,0),false);
  assert.equal(report(Array(2100).fill({...frame,ms:25})),false);
});

test('field trial separates cold shader startup and counts subsequent gameplay stalls', t=>{
  let now=0, update, order;
  t.mock.method(performance,'now',()=>now);
  const presses=[];
  const panel={style:{},dataset:{},remove(){}};
  const previous=globalThis.document;
  globalThis.document={createElement:()=>panel,body:{append(){}}};
  t.after(()=>{if(previous) globalThis.document=previous;else delete globalThis.document;});
  const ctx={
    params:new URLSearchParams('fieldtest=maple'),quality:{name:'low'},
    scene:{ getObjectByName:()=>({visible:true,parent:{}}) },
    actors:{orbit:{},player:{position:{z:64}}},clock:{time:0},
    bus:{on:()=>()=>{}},
    input:{gameplayEnabled:true,setVirtualMove(){},setVirtualSprint(){},press:key=>presses.push(key)},
    engine:{getRenderWidth:()=>844,getRenderHeight:()=>390,displayStats:()=>({losses:0,restores:0,interruptions:0})},
    addUpdate(fn,n){update=fn;order=n;return ()=>{};},
  };
  const trial=prepareTrial(ctx);
  trial.start();
  const step=ms=>{now+=ms;ctx.clock.time+=.05;update(.05);};
  step(54000);
  for(let i=0;i<4;i++) step(100);
  assert.deepEqual(presses,[]);
  step(100);
  assert.ok(order<30,'input reaches combat before the end of the frame');
  assert.deepEqual(presses,['slot0']);
  step(20000);
  assert.equal(ctx.trialReport,undefined);
  step(10000);
  assert.equal(ctx.trialReport.warmupMs,54500);
  assert.equal(ctx.trialReport.seconds,30);
  assert.equal(ctx.trialReport.p95,20000);
  assert.equal(ctx.trialReport.complete,false);
  assert.equal(ctx.trialReport.casts,0,'presses alone cannot qualify as confirmed casts');
  trial.dispose();
});

test('lost instance bindings retire before a hidden tree pool grows on the next context', async () => {
  const { Scene, InstancedMesh, BoxGeometry, MeshBasicMaterial, Matrix4, Color, DataTexture } = await import('three');
  const scene = new Scene(), tree = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2);
  tree.visible = false;
  scene.add(tree);
  tree.setMatrixAt(0, new Matrix4().makeTranslation(3, 0, 4));
  tree.setColorAt(0, new Color('#562f20'));
  const morph = tree.morphTexture = new DataTexture(new Float32Array([1]),1,1);
  const old = [], fresh = [];
  function bind(record) {
    tree.addEventListener('dispose', function retire() {
      tree.removeEventListener('dispose', retire);
      record.push(tree.instanceMatrix.getX(0));
    });
  }
  bind(old);
  releaseInstanceBindings(scene);
  assert.equal(old.length,1);
  assert.equal(tree.morphTexture,morph);
  assert.equal(tree.instanceMatrix.array[12],3);
  assert.equal(tree.instanceMatrix.array[14],4);
  assert.ok(tree.instanceColor.getX(0)>0);
  assert.equal(tree.parent,scene);
  bind(fresh);
  tree.dispose();
  assert.equal(fresh.length,1);
  assert.equal(old.length,1);
});
