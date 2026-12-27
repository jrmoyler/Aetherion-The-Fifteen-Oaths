import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../shared/sim/index.js';
import { restore, tick } from '../../shared/sim/districts.js';
import { wards } from '../../shared/ward-plan.js';
import { trialFor, trialHeight, medalFor, TRIAL_COUNTDOWN } from '../../shared/ward-trials.js';
import { validate } from '../lib/validate.js';

const actor = { name:'Wayfarer', oath:'oath-09', cls:'ninja' };
function fixture(n,saved=null) {
  const sim=createSim({seed:15015,now:()=>1700000000000,campsPerRegion:0,
    firstEventMs:1e9,riftFirstMs:1e9,allowSpawnParam:true,campaign:'shared'});
  const S=sim._S;
  const spawn=wards[n-1].site;
  sim.addPlayer('a',{...actor,spawn},saved);
  const p=S.players.get('a');
  const command=(op,id='a',plate=n)=>sim.handle(id,validate({t:'district',n:plate,op}));
  // Drive the authoritative movement handler and the district system at 20 Hz.
  // Other systems are intentionally idle in route tests. The wire tests below
  // additionally use full simulation ticks and live welcome/resume messages.
  function advance(ms=50) {
    for(let left=ms;left>0;left-=50) {
      S.t+=Math.min(50,left);
      tick(S);
    }
  }
  function walk(q,speed=7) {
    const x=p.x,z=p.z,flagged=p.violations; // a forged packet earlier in a test is refused and counted; walking never is
    const steps=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)*20/speed);
    for(let i=1;i<=steps;i++) {
      const a=x+(q.x-x)*i/steps,b=z+(q.z-z)*i/steps;
      sim.handle('a',{t:'move',x:a,z:b,y:S.groundY(a,b),ry:0,anim:'run'});
      advance();
    }
    assert.equal(p.violations,flagged,'an honest walk is never flagged');
  }
  const trial=()=>p.districtClock.trial;
  function start(){
    command('start');
    assert.equal(trial()?.index,0);
    advance(TRIAL_COUNTDOWN);
  }
  function complete(speed=7) {
    const course=trialFor(n);
    start();
    for(const [i,target] of course.points.entries()){
      assert.equal(trial()?.index,i,'next checkpoint '+target.label);
      walk(target,speed);
      if(target.hold)advance(target.hold);
      assert.notEqual(trial()?.index,i,'failed at '+target.label);
    }
    assert.equal(trial(),null);
    assert.equal(p.districts.visits[n].runs,1);
    assert.equal(sim.resume('a').you.districts.visits[n].last,p.districts.visits[n].best);
    assert.equal(sim.serialize('a').districts.visits[n].last,undefined);
    return medalFor(n,p.districts.visits[n].best);
  }
  return {sim,S,p,command,advance,walk,start,trial,complete};
}

test('each district can be completed in order using ordinary movement and its own story',()=>{
  const names=new Set();
  for (const {site} of wards) {
    const n=site.n,course=trialFor(n),f=fixture(n);
    const initial=f.p.gold;
    const result=f.complete();
    assert.ok(result,site.name);
    assert.equal(f.p.gold-initial,course.reward+(result==='Gold'?course.goldBonus:0));
    assert.equal(course.points.at(-1).h,0);
    const state=f.sim.serialize('a').districts;
    assert.equal(state.trial,undefined);
    assert.deepEqual(restore(state),f.p.districts);
    names.add(course.name);
  }
  assert.equal(names.size,32);
});

test('Fulgur gates, gold threshold and one-time improvement bonus survive cold reload',()=>{
  const course=trialFor(15);
  assert.equal(course.points.filter(q=>q.label.startsWith('Gate ')).length,6);
  assert.equal(medalFor(15,course.par),'Gold');
  assert.equal(medalFor(15,course.par+1),'Silver');
  assert.equal(medalFor(15,course.limit),'Bronze');
  const f=fixture(15),gold=f.p.gold;
  assert.notEqual(f.complete(4),'Gold');
  assert.equal(f.p.gold,gold+course.reward);
  const previous=f.p.districts.visits[15].best;
  const g=fixture(15,JSON.parse(JSON.stringify(f.sim.serialize('a'))));
  for(let attempt=0;attempt<2;attempt++){
    g.walk(wards[14].site);
    g.start();
    assert.equal(g.sim.resume('a').you.districts.visits[15].last,undefined);
    for(const q of course.points)g.walk(q,attempt ? 5 : 9);
    assert.equal(g.p.districts.visits[15].runs,2+attempt);
    const {last,best}=g.sim.resume('a').you.districts.visits[15];
    assert.ok(attempt ? last>best : last===best);
    assert.equal(medalFor(15,g.p.districts.visits[15].best),'Gold');
    assert.ok(g.p.districts.visits[15].best<previous);
    assert.equal(g.p.gold,gold+course.reward+course.goldBonus);
  }
});

test('simultaneous runners in one court keep independent timers, checkpoints and payouts',()=>{
  const f=fixture(15),course=trialFor(15);
  f.sim.addPlayer('b',{...actor,name:'Partner',spawn:wards[14].site});
  const partner=f.S.players.get('b'),initial=partner.gold;
  f.start();
  f.command('start','b');
  const other=partner.districtClock.trial;
  assert.equal(other.startedAt-f.trial().startedAt,TRIAL_COUNTDOWN);
  for(const q of course.points) f.walk(q,9);
  assert.equal(f.p.districts.visits[15].runs,1);
  assert.equal(partner.districtClock.trial.index,0);
  assert.equal(partner.gold,initial);
  assert.equal(partner.districts.visits[15].runs,undefined);
});

test('only the server can start, tick, score or quit the local run',()=>{
  const f=fixture(15), {sim,p,S,command}=f;
  const initial=p.gold;
  assert.equal(validate({t:'district',n:15,op:'finish'}),null);
  command('start','a',16);
  assert.equal(f.trial(),undefined);
  sim.addPlayer('b',{...actor,name:'Partner',spawn:wards[14].site});
  const packet=validate({t:'district',n:15,op:'start',index:100,reward:9999,elapsed:1});
  assert.deepEqual(packet,{t:'district',n:15,op:'start'});
  sim.handle('a',packet);
  command('quit','b');
  for(let i=0;i<8;i++)sim.tick();
  const start=sim.resume('a').you.districts.trial;
  assert.equal(start.startedAt,S.wall0+TRIAL_COUNTDOWN);
  start.index=999;
  assert.equal(f.trial().index,0);
  assert.equal(sim.resume('b').you.districts.trial,null);
  sim.disconnected('a');
  sim.tick();
  assert.equal(sim.resume('a').you.districts.trial.startedAt,start.startedAt);
  command('start');
  assert.equal(f.trial().startedAt,start.startedAt);
  command('quit','a',16);
  assert.ok(f.trial());
  command('quit');
  assert.equal(sim.resume('a').you.districts.trial,null);
  assert.equal(p.gold,initial);
});

test('skips and forged elevation do not advance gates, and a cold reload abandons a run',()=>{
  const f=fixture(15),course=trialFor(15);
  f.start();
  const q=course.points[0];
  const at={x:f.p.x,y:f.p.y,z:f.p.z};
  f.sim.handle('a',{t:'move',x:q.x,z:q.z,y:q.h+wards[14].site.y+70});
  assert.equal(f.p.violations,1,'a body 70 m in the air without a wing is refused');
  assert.deepEqual({x:f.p.x,y:f.p.y,z:f.p.z},at,'and does not move the player');
  f.advance(1400);
  assert.equal(f.trial().index,0);
  const side=wards[14].world(5,12);
  f.sim.handle("a",{t:"move",...side,y:f.S.groundY(side.x,side.z)});
  f.advance(450);
  f.walk(course.points[1]);
  assert.equal(f.trial().index,0);
  const raw=f.sim.serialize('a');
  raw.districts.trial={n:15,index:10};
  Object.assign(raw.districts.visits[15],{runs:88,best:-1});
  const g=fixture(15,raw);
  assert.equal(g.sim.resume('a').you.districts.trial,null);
  assert.equal(g.p.districts.visits[15].best,undefined);
  assert.equal(g.p.districts.visits[15].runs,undefined);
});

test('early starts, timeout, leaving the course, combat, trade and death award nothing',()=>{
  for(const mode of ['early','timeout','range','combat','trade','dead']){
    const f=fixture(1),gold=f.p.gold;
    f.command('start');
    if(mode==='early')f.walk(trialFor(1).points[0]);
    if(mode==='timeout')f.advance(TRIAL_COUNTDOWN+trialFor(1).limit);
    if(mode==='range')f.p.x+=115;
    if(mode==='combat')f.p.combatUntil=999;
    if(mode==='trade')f.p.trade='busy';
    if(mode==='dead')f.p.alive=false;
    f.advance();
    assert.equal(f.trial(),null,mode);
    assert.equal(f.p.gold,gold);
    assert.equal(f.p.districts.visits[1].runs,undefined);
  }
});

test('both lifts require continuous presence and drop safely on leaving the deck',()=>{
  for(const n of [9,16]){
    const f=fixture(n),ward=wards[n-1],route=trialFor(n);
    f.start();
    const first=route.points.findIndex(q=>q.h>0);
    for(const q of route.points.slice(0,first+1))f.walk(q);
    const lift=route.points[first], entered=f.trial().enteredAt;
    assert.ok(entered);
    assert.equal(trialHeight(f.trial(),entered+lift.hold/2),lift.h/2);
    f.walk(ward.world(lift.u,45));
    assert.equal(f.trial().enteredAt,null);
    assert.equal(trialHeight(f.trial(),f.S.serverTime()),0);
    f.walk(lift);
    f.advance(lift.hold);
    assert.equal(trialHeight(f.trial(),f.S.serverTime()),lift.h);
    assert.ok(Math.abs(f.sim.serialize('a').pos.y-ward.site.y)<.2);
    f.walk(ward.world(lift.u,43));
    assert.equal(f.trial(),null);
    assert.equal(trialHeight(null,f.S.serverTime()),0);
  }
});
