import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {AudioAttempt,GUIDED_STEPS,guidedReducer,newGuidedSession} from './guided-practice.ts';

test('requires real goals for next and records the three steps in order',()=>{
  let s=newGuidedSession();
  assert.equal(guidedReducer(s,{type:'next'}),s);
  s=guidedReducer(s,{type:'start'});
  for(const step of GUIDED_STEPS){
    assert.equal(GUIDED_STEPS[s.index],step);
    assert.equal(guidedReducer(s,{type:'next'}),s);
    s=guidedReducer(s,{type:'goal',step});
    s=guidedReducer(s,{type:'next'});
  }
  assert.equal(s.phase,'finished');
  assert.deepEqual(Object.values(s.outcomes),['completed','completed','completed']);
});
test('skipping all steps is allowed without pretending they were completed',()=>{
  let s=guidedReducer(newGuidedSession(),{type:'start'});
  for(let i=0;i<3;i++)s=guidedReducer(s,{type:'skip'});
  assert.equal(s.phase,'finished');
  assert.deepEqual(Object.values(s.outcomes),['skipped','skipped','skipped']);
  assert.equal('xp' in s,false);
});
test('break keeps the same step and readiness; late audio callbacks are ignored',()=>{
  let s=guidedReducer(newGuidedSession(),{type:'start'});
  s=guidedReducer(s,{type:'goal',step:'warmup'});
  s=guidedReducer(s,{type:'break'});
  assert.equal(guidedReducer(s,{type:'goal',step:'echo'}),s);
  assert.equal(guidedReducer(s,{type:'next'}),s);
  s=guidedReducer(s,{type:'resume'});
  assert.equal(s.index,0);
  assert.equal(s.ready,true);
  s=guidedReducer(s,{type:'next'});
  assert.equal(s.index,1);
  assert.equal(s.ready,false);
  assert.equal(guidedReducer(s,{type:'goal',step:'warmup'}),s);
});
test('exit distinguishes completed, skipped, and untried steps; restart is fresh',()=>{
  let s=guidedReducer(newGuidedSession(),{type:'start'});
  s=guidedReducer(s,{type:'goal',step:'warmup'});
  s=guidedReducer(s,{type:'next'});
  s=guidedReducer(s,{type:'exit'});
  assert.equal(s.phase,'exited');
  assert.deepEqual(s.outcomes,{warmup:'completed',echo:'pending',compose:'pending'});
  assert.equal(guidedReducer(s,{type:'goal',step:'echo'}),s);
  assert.deepEqual(guidedReducer(s,{type:'restart'}),newGuidedSession());
});
test('stopping a tool invalidates delayed microphone permissions and previous requests',()=>{
  const gate=new AudioAttempt();
  const first=gate.begin();
  assert.equal(gate.isCurrent(first),true);
  gate.cancel();
  assert.equal(gate.isCurrent(first),false);
  const second=gate.begin();
  assert.equal(gate.isCurrent(second),true);
  const third=gate.begin();
  assert.equal(gate.isCurrent(second),false);
  assert.equal(gate.isCurrent(third),true);
});
