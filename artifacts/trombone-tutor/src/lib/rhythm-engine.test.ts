import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {rhythmPatternBeats,rhythmPatternForLevel,scoreMicrophoneRhythm,scoreTapRhythm,type RhythmActivitySample} from './rhythm-engine.ts';

const pattern=rhythmPatternForLevel(1);

test('rhythm patterns stay within playable four- and eight-beat flights',()=>{
  for(let level=1;level<=20;level++){
    const current=rhythmPatternForLevel(level);
    assert.ok(current.length>0);
    assert.ok([4,8].includes(rhythmPatternBeats(current)));
    assert.ok(current.every(step=>step.kind==='note'||step.kind==='rest'));
  }
});

test('tap scoring rewards correct attacks and catches taps during rests',()=>{
  const clean=scoreTapRhythm(pattern,[0,2250],750);
  assert.equal(clean.score,100);
  assert.deepEqual(clean.steps,['hit','rest','hit']);
  const missedRest=scoreTapRhythm(pattern,[0,1800,2250],750);
  assert.ok(missedRest.score<100);
  assert.equal(missedRest.steps[1],'miss');
});

test('microphone scoring checks note starts and releases, including rests',()=>{
  const clean:RhythmActivitySample[]=[
    {timeMs:0,active:true},{timeMs:1500,active:false},
    {timeMs:2250,active:true},{timeMs:3000,active:false},
  ];
  const result=scoreMicrophoneRhythm(pattern,clean,750);
  assert.equal(result.score,100);
  assert.deepEqual(result.steps,['hit','rest','hit']);
  const heldThroughRest:RhythmActivitySample[]=[
    {timeMs:0,active:true},{timeMs:1800,active:true},{timeMs:2250,active:false},
  ];
  const imperfect=scoreMicrophoneRhythm(pattern,heldThroughRest,750);
  assert.ok(imperfect.score<100);
  assert.equal(imperfect.steps[1],'miss');
});

test('silence, invalid tempo, and invalid levels fail safely',()=>{
  assert.ok(scoreMicrophoneRhythm(pattern,[],750).score<60);
  assert.equal(scoreTapRhythm(pattern,[],0).score,0);
  assert.equal(rhythmPatternForLevel(Number.NaN).length,rhythmPatternForLevel(1).length);
});
