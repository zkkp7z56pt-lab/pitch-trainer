import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {applyRewardEvent,emptyRewards,levelFor,MEDALS,MISSIONS,missionGoal,parseRewards,PitchRewardTracker,totalXp,type RewardEvent,type RewardProgress} from './reward-model.ts';

const goal=(state:RewardProgress,id:string)=>missionGoal(MISSIONS.find(m=>m.id===id)!,state);
const melody=(notes=4,bars=1):RewardEvent=>({kind:'melody',notes,bars});
const pitch=(holdId:string,steadySeconds=3,masteredNote?:string):RewardEvent=>({kind:'pitch',soundSeconds:0,steadySeconds,holdId,...(masteredNote?{masteredNote}:{})});

test('melody level one advances once; the same short melody cannot farm level two',()=>{
  let state=applyRewardEvent(emptyRewards(),melody());
  assert.equal(state.tiers['first-melody'],1);
  assert.equal(totalXp(state),30);
  assert.deepEqual(goal(state,'first-melody'),{level:2,target:2,xp:40,minNotes:5,minBars:0,holdSeconds:3});
  for(let i=0;i<10;i++)state=applyRewardEvent(state,melody());
  assert.equal(totalXp(state),30);
  state=applyRewardEvent(state,melody(5));
  assert.equal(state.missions['first-melody'].value,1);
  assert.equal(totalXp(state),30);
  state=applyRewardEvent(state,melody(5));
  assert.equal(state.tiers['first-melody'],2);
  assert.equal(totalXp(state),70);
  assert.equal(state.missions['first-melody'].value,0);
  assert.equal(levelFor(state),1);
});
test('first level achievements and XP migrate without granting a second reward',()=>{
  const legacy={
    version:1,soundSeconds:20,longestSteadySeconds:3,masteredNotes:['48','50'],melodyNotes:4,melodyBars:2,echoes:1,
    completed:['first-sound','steady-tone','first-melody','two-bars','first-echo'],
  };
  const state=parseRewards(legacy);
  assert.equal(state.version,3);
  assert.equal(totalXp(state),180);
  assert.equal(state.tiers['first-melody'],1);
  assert.equal(state.missions['first-melody'].value,0);
  assert.equal(state.missions['one-minute'].value,20);
  assert.equal(state.missions['three-echoes'].value,1);
  assert.deepEqual(state.missions['three-notes'].notes,['48','50']);
  assert.equal(MEDALS.filter(m=>state.completed.length>=m.required).length,3);
  assert.equal(totalXp(parseRewards(JSON.parse(JSON.stringify(state)))),180);
});
test('partly completed higher levels survive reloads exactly',()=>{
  let state=applyRewardEvent(emptyRewards(),melody());
  state=applyRewardEvent(state,melody(5));
  const saved=JSON.stringify(state);
  const loaded=parseRewards(JSON.parse(saved));
  assert.deepEqual(loaded,state);
  assert.equal(totalXp(loaded),30);
  assert.equal(totalXp(applyRewardEvent(loaded,melody(5))),70);
});
test('one activity can complete at most one level of a mission',()=>{
  const state=applyRewardEvent(emptyRewards(),melody(64,8));
  assert.equal(state.tiers['first-melody'],1);
  assert.equal(state.tiers['two-bars'],1);
  assert.equal(state.missions['first-melody'].value,0);
});
test('time missions reset at each completion and increase their requirement',()=>{
  let state=emptyRewards();
  const event:RewardEvent={kind:'pitch',soundSeconds:1,steadySeconds:0};
  for(let i=0;i<5;i++)state=applyRewardEvent(state,event);
  assert.equal(state.tiers['first-sound'],1);
  assert.equal(goal(state,'first-sound').target,10);
  assert.equal(state.missions['first-sound'].value,0);
  for(let i=0;i<9;i++)state=applyRewardEvent(state,event);
  assert.equal(state.tiers['first-sound'],1);
  state=applyRewardEvent(state,event);
  assert.equal(state.tiers['first-sound'],2);
  assert.equal(totalXp(state),50);
});
test('a long continuous tone counts as one steady hold, never repeated rewards',()=>{
  let state=emptyRewards();
  for(let i=3;i<30;i++)state=applyRewardEvent(state,pitch('one-breath',i));
  assert.equal(state.tiers['steady-tone'],1);
  assert.equal(state.missions['steady-tone'].value,0);
  state=applyRewardEvent(state,pitch('next-breath'));
  assert.equal(state.missions['steady-tone'].value,1);
  state=applyRewardEvent(state,pitch('third-breath'));
  assert.equal(state.tiers['steady-tone'],2);
  assert.equal(totalXp(state),90);
});
test('note levels require three different notes on every fresh level',()=>{
  let state=emptyRewards();
  ['48','50','52'].forEach((n,i)=>{state=applyRewardEvent(state,pitch(`l1-${i}`,1,n))});
  assert.equal(state.tiers['three-notes'],1);
  assert.equal(goal(state,'three-notes').target,4);
  for(let i=0;i<6;i++)state=applyRewardEvent(state,pitch(`l2-${i}`,1,'48'));
  assert.equal(state.tiers['three-notes'],1);
  state=applyRewardEvent(state,pitch('l2-other',1,'50'));
  state=applyRewardEvent(state,pitch('l2-third',1,'52'));
  assert.equal(state.tiers['three-notes'],2);
  assert.deepEqual(state.missions['three-notes'].notes,[]);
});
test('Echo levels require longer phrases before extra repetitions',()=>{
  let state=applyRewardEvent(emptyRewards(),{kind:'echo',notes:2});
  assert.equal(state.tiers['first-echo'],1);
  assert.equal(goal(state,'first-echo').minNotes,3);
  state=applyRewardEvent(state,{kind:'echo',notes:2});
  assert.equal(state.tiers['first-echo'],1);
  state=applyRewardEvent(state,{kind:'echo',notes:3});
  assert.equal(state.tiers['first-echo'],2);
  assert.equal(state.tiers['three-echoes'],1);
  assert.equal(goal(state,'three-echoes').target,4);
});
test('rhythm rewards require a playable scored round and increase the repeat goal',()=>{
  const event:RewardEvent={kind:'rhythm',beats:4,score:59};
  const empty=emptyRewards();
  assert.equal(applyRewardEvent(empty,event),empty);
  let state=applyRewardEvent(empty,{kind:'rhythm',beats:4,score:60});
  assert.equal(state.tiers['rhythm-rocket'],1);
  assert.equal(totalXp(state),40);
  assert.deepEqual(goal(state,'rhythm-rocket'),{level:2,target:2,xp:50,minNotes:4,minBars:0,holdSeconds:3});
  state=applyRewardEvent(state,{kind:'rhythm',beats:4,score:80});
  assert.equal(state.tiers['rhythm-rocket'],1);
  state=applyRewardEvent(state,{kind:'rhythm',beats:8,score:80});
  assert.equal(state.tiers['rhythm-rocket'],2);
  state=applyRewardEvent(state,{kind:'rhythm',beats:8,score:80});
  assert.equal(state.tiers['rhythm-rocket'],2);
});
test('version two practice progress migrates without losing XP or mission tiers',()=>{
  const old=parseRewards({version:2,tiers:{'first-sound':3,'first-echo':1},missions:{'first-sound':{value:2,notes:[]}},completed:['first-sound','first-echo'],soundSeconds:32});
  assert.equal(old.version,3);
  assert.equal(old.tiers['first-sound'],3);
  assert.equal(old.tiers['first-echo'],1);
  assert.equal(old.tiers['rhythm-rocket'],0);
  assert.equal(totalXp(old),130);
});
test('higher goals stay playable within eight bars and five-note Echo rounds',()=>{
  const state=emptyRewards();
  for(const m of MISSIONS)state.tiers[m.id]=50;
  assert.equal(goal(state,'two-bars').minBars,8);
  assert.equal(goal(state,'two-bars').target,45);
  assert.equal(goal(state,'first-echo').minNotes,5);
  assert.equal(goal(state,'first-echo').target,48);
  assert.equal(goal(state,'first-melody').minNotes,16);
  assert.equal(goal(state,'steady-tone').holdSeconds,3);
  assert.equal(goal(state,'steady-tone').target,51);
});
test('bar levels reach eight bars, then require more complete playbacks rather than an impossible ninth bar',()=>{
  let state=emptyRewards();
  for(let tier=0;tier<7;tier++){
    const next=goal(state,'two-bars');
    assert.equal(next.minBars,2+tier);
    assert.equal(next.target,1);
    state=applyRewardEvent(state,melody(next.minBars,next.minBars));
    assert.equal(state.tiers['two-bars'],tier+1);
  }
  assert.equal(goal(state,'two-bars').minBars,8);
  assert.equal(goal(state,'two-bars').target,2);
  state=applyRewardEvent(state,melody(8,8));
  assert.equal(state.tiers['two-bars'],7);
  state=applyRewardEvent(state,melody(8,8));
  assert.equal(state.tiers['two-bars'],8);
});
test('all previous medals survive the upgrade and every mission remains available at level two',()=>{
  const previousMissions=MISSIONS.filter(m=>m.id!=='rhythm-rocket').map(m=>m.id);
  const state=parseRewards({version:1,completed:previousMissions});
  assert.equal(totalXp(state),350);
  assert.equal(state.completed.length,8);
  assert.equal(MEDALS.filter(m=>state.completed.length>=m.required).length,4);
  for(const m of MISSIONS.filter(m=>m.id!=='rhythm-rocket'))assert.equal(missionGoal(m,state).level,2);
  assert.equal(missionGoal(MISSIONS.find(m=>m.id==='rhythm-rocket')!,state).level,1);
  assert.equal(totalXp(applyRewardEvent(state,melody(4))),350);
});
test('each mission becomes strictly harder on every level, including after size limits are reached',()=>{
  const state=emptyRewards();
  for(const m of MISSIONS){
    let previous=0;
    for(let tier=0;tier<100;tier++){
      state.tiers[m.id]=tier;
      const g=missionGoal(m,state);
      const work=g.target*Math.max(1,g.minNotes)*Math.max(1,g.minBars);
      assert.ok(work>previous,`${m.id} at level ${g.level}`);
      previous=work;
    }
  }
});
test('repeating a single mission does not unlock medals for different mission types',()=>{
  const state=emptyRewards();
  state.tiers['first-sound']=8;state.completed=['first-sound'];
  assert.equal(MEDALS.filter(m=>state.completed.length>=m.required).length,1);
  assert.equal(totalXp(state),440);
  assert.equal(levelFor(state),5);
});
test('invalid stored data is sanitized without duplicating achievements',()=>{
  const state=parseRewards({version:2,tiers:{'first-sound':-3},soundSeconds:NaN,completed:['first-sound','first-sound','fake']});
  assert.equal(state.soundSeconds,0);
  assert.equal(state.tiers['first-sound'],1);
  assert.equal(totalXp(state),20);
  assert.deepEqual(parseRewards({version:999}),emptyRewards());
});
test('silence and paused browser time never earn playing-time rewards',()=>{
  const tracker=new PitchRewardTracker();
  const events:RewardEvent[]=[];
  for(let t=0;t<10000;t+=100)tracker.sample(t,null,false,event=>events.push(event));
  assert.equal(events.length,0);
  let state=emptyRewards();
  const emit=(event:RewardEvent)=>{state=applyRewardEvent(state,event)};
  for(let t=11000;t<=12500;t+=100)tracker.sample(t,'48',true,emit);
  tracker.sample(100000,'48',true,emit);
  assert.equal(state.tiers['steady-tone'],0);
  assert.ok(state.soundSeconds<3);
});
test('tracker requires a fresh hold after a gap to progress to the next steady level',()=>{
  const tracker=new PitchRewardTracker();
  let state=emptyRewards();
  const emit=(event:RewardEvent)=>{state=applyRewardEvent(state,event)};
  for(let t=0;t<=12000;t+=100)tracker.sample(t,'48',true,emit);
  assert.equal(state.tiers['steady-tone'],1);
  assert.equal(state.missions['steady-tone'].value,0);
  tracker.sample(12100,null,false,emit);
  for(let t=12200;t<=16400;t+=100)tracker.sample(t,'48',true,emit);
  assert.equal(state.missions['steady-tone'].value,1);
  assert.equal(state.tiers['steady-tone'],1);
});
