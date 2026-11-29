import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {applyRewardEvent,emptyRewards,levelFor,MEDALS,parseRewards,PitchRewardTracker,totalXp,type RewardEvent} from './reward-model.ts';

test('mission XP is awarded once, even after repeated successful practice',()=>{
  let state=emptyRewards();
  for(let i=0;i<20;i++)state=applyRewardEvent(state,{kind:'melody',notes:4,bars:1});
  assert.equal(totalXp(state),30);
  assert.deepEqual(state.completed,['first-melody']);
  const loaded=parseRewards(JSON.parse(JSON.stringify(state)));
  assert.equal(totalXp(applyRewardEvent(loaded,{kind:'melody',notes:4,bars:1})),30);
});
test('all eight missions unlock all medals and level four',()=>{
  let state=emptyRewards();
  for(let i=0;i<60;i++)state=applyRewardEvent(state,{kind:'pitch',soundSeconds:1,steadySeconds:3,masteredNote:String(48+i%3)});
  state=applyRewardEvent(state,{kind:'melody',notes:4,bars:2});
  for(let i=0;i<3;i++)state=applyRewardEvent(state,{kind:'echo',notes:2});
  assert.equal(state.completed.length,8);
  assert.equal(totalXp(state),350);
  assert.equal(levelFor(state),4);
  assert.equal(MEDALS.filter(m=>state.completed.length>=m.required).length,4);
});
test('short melodies, empty bars, and invalid Echo rounds do not unlock missions',()=>{
  let state=applyRewardEvent(emptyRewards(),{kind:'melody',notes:3,bars:1});
  state=applyRewardEvent(state,{kind:'echo',notes:0});
  assert.deepEqual(state.completed,[]);
  assert.equal(state.echoes,0);
});
test('invalid browser data cannot duplicate XP or introduce invalid counters',()=>{
  const state=parseRewards({...emptyRewards(),soundSeconds:NaN,echoes:-3,completed:['first-sound','first-sound','fake'],masteredNotes:['48','48',12]});
  assert.equal(state.soundSeconds,0);
  assert.equal(state.echoes,0);
  assert.equal(totalXp(state),20);
  assert.deepEqual(state.masteredNotes,['48']);
  assert.deepEqual(parseRewards({version:999}),emptyRewards());
});
test('silence never earns XP; listening without playing is not practice',()=>{
  const tracker=new PitchRewardTracker();
  const events:RewardEvent[]=[];
  for(let t=0;t<10000;t+=100)tracker.sample(t,null,false,event=>events.push(event));
  assert.equal(events.length,0);
});
test('detected but out-of-tune playing earns effort progress, not a steady-tone award',()=>{
  const tracker=new PitchRewardTracker();
  let state=emptyRewards();
  for(let t=0;t<=7000;t+=100)tracker.sample(t,'48',false,event=>{state=applyRewardEvent(state,event)});
  assert.ok(state.completed.includes('first-sound'));
  assert.ok(!state.completed.includes('steady-tone'));
  assert.deepEqual(state.masteredNotes,[]);
});
test('steady notes count only with continuous matching pitch; pauses break the hold',()=>{
  const tracker=new PitchRewardTracker();
  let state=emptyRewards();
  const emit=(event:RewardEvent)=>{state=applyRewardEvent(state,event)};
  for(let t=0;t<=1500;t+=100)tracker.sample(t,'48',true,emit);
  tracker.sample(1600,null,false,emit);
  for(let t=1700;t<=3200;t+=100)tracker.sample(t,'48',true,emit);
  assert.ok(!state.completed.includes('steady-tone'));
  for(let t=3300;t<=6000;t+=100)tracker.sample(t,'48',true,emit);
  assert.ok(state.completed.includes('steady-tone'));
  assert.deepEqual(state.masteredNotes,['48']);
});
test('changing notes and suspending the browser do not fake a continuous hold',()=>{
  const tracker=new PitchRewardTracker();
  let state=emptyRewards();
  const emit=(event:RewardEvent)=>{state=applyRewardEvent(state,event)};
  for(let t=0;t<=1500;t+=100)tracker.sample(t,'48',true,emit);
  for(let t=1600;t<=3000;t+=100)tracker.sample(t,'50',true,emit);
  tracker.sample(100000,'50',true,emit);
  assert.ok(!state.completed.includes('steady-tone'));
  assert.ok(state.soundSeconds<4);
});
