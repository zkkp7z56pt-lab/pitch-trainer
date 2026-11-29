import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {STUDENT_RANK_NAMES,studentRankForLevel} from './student-ranks.ts';
import {emptyRewards,levelFor,totalXp} from './reward-model.ts';

test('all supported languages name the same 24 starter ranks',()=>{
  for(const language of ['en','fr','de','lb'] as const){
    assert.equal(STUDENT_RANK_NAMES[language].length,24);
    for(let level=1;level<=24;level++){
      assert.equal(studentRankForLevel(level,language),STUDENT_RANK_NAMES[language][level-1]);
    }
  }
});
test('every attainable level has a distinct rank name, including beyond the named starter ranks',()=>{
  for(const language of ['en','fr','de','lb'] as const){
    const names=Array.from({length:500},(_,i)=>studentRankForLevel(i+1,language));
    assert.equal(new Set(names).size,names.length);
    assert.ok(names.every(name=>name.trim().length>0&&!name.includes('undefined')));
  }
  assert.equal(studentRankForLevel(25,'en'),'Music Legend · Encore 1');
  assert.equal(studentRankForLevel(26,'de'),'Musiklegende · Zugabe 2');
});
test('rank selection does not change student rewards or the existing 100 XP thresholds',()=>{
  const state=emptyRewards();
  state.tiers['first-melody']=2;state.completed=['first-melody'];
  const before=JSON.stringify(state);
  assert.equal(totalXp(state),70);
  assert.equal(studentRankForLevel(levelFor(state),'en'),'Little Listener');
  state.tiers['two-bars']=1;state.completed.push('two-bars');
  assert.equal(totalXp(state),120);
  const earned=JSON.stringify(state);
  assert.equal(studentRankForLevel(levelFor(state),'en'),'Sound Explorer');
  assert.equal(JSON.stringify(state),earned);
  assert.notEqual(before,earned);
});
test('defensive level inputs get a useful name instead of an empty badge',()=>{
  for(const invalid of [0,-5,NaN,Infinity])assert.equal(studentRankForLevel(invalid,'en'),'Little Listener');
  assert.equal(studentRankForLevel(2.9,'en'),'Sound Explorer');
});
