import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {audibleMetronomeTimeline,findNextAvailableSlot,metronomeTimeline,packBars,playbackSteps,usedBeats,type ComposerEvent} from './composer-bars.ts';

const note=(duration:ComposerEvent['duration']='quarter'):ComposerEvent=>({pitch:48,accidental:'natural',duration,rest:false});

test('preserves all eight legacy notes when grouping into bars',()=>{
  for(const meter of [2,3,4]){
    const bars=packBars(Array.from({length:8},()=>note()),meter);
    assert.equal(bars.filter(Boolean).length,8);
    assert.equal(bars.length,Math.ceil(8/meter)*8);
    for(let i=0;i<bars.length;i+=8)assert.ok(usedBeats(bars.slice(i,i+8))<=meter);
  }
});
test('eight bars support 64 eighth notes in 4/4',()=>{
  const song=packBars(Array.from({length:64},()=>note('eighth')),4);
  assert.equal(song.length,64);
  const steps=playbackSteps(song,4);
  assert.equal(steps.length,64);
  assert.equal(steps.at(-1)?.index,63);
  assert.equal(usedBeats(steps.map(step=>step.item)),32);
});
test('pads each partial or empty bar with silent beats',()=>{
  const song=[note('eighth'),...Array<null>(15).fill(null)];
  const steps=playbackSteps(song,3);
  assert.equal(usedBeats(steps.map(step=>step.item)),6);
  assert.equal(steps.filter(step=>step.index!==null).length,1);
  assert.ok(steps.filter(step=>step.index===null).every(step=>step.item.rest));
});
test('click insertion starts at the selected empty space or after the selected note',()=>{
  const song=Array<ComposerEvent|null>(16).fill(null);
  song[2]=note();
  assert.equal(findNextAvailableSlot(song,4,note(),5),5);
  assert.equal(findNextAvailableSlot(song,4,note(),2),3);
});
test('click insertion skips full bars and honors the selected note duration',()=>{
  const song=Array<ComposerEvent|null>(16).fill(null);
  for(let index=0;index<4;index++)song[index]=note();
  assert.equal(findNextAvailableSlot(song,4,note(),0),8);
  const twoBeatSong=Array<ComposerEvent|null>(8).fill(null);
  twoBeatSong[0]=note('half');
  assert.equal(findNextAvailableSlot(twoBeatSong,2,note(),0),null);
});
test('metronome timeline counts in, then accents each bar',()=>{
  const ticks=metronomeTimeline(2,3);
  assert.deepEqual(ticks.map(({offsetBeats,bar,beat,accent,countIn})=>({offsetBeats,bar,beat,accent,countIn})),[
    {offsetBeats:0,bar:0,beat:0,accent:true,countIn:true},
    {offsetBeats:1,bar:0,beat:1,accent:false,countIn:true},
    {offsetBeats:2,bar:0,beat:2,accent:false,countIn:true},
    {offsetBeats:3,bar:0,beat:0,accent:true,countIn:false},
    {offsetBeats:4,bar:0,beat:1,accent:false,countIn:false},
    {offsetBeats:5,bar:0,beat:2,accent:false,countIn:false},
    {offsetBeats:6,bar:1,beat:0,accent:true,countIn:false},
    {offsetBeats:7,bar:1,beat:1,accent:false,countIn:false},
    {offsetBeats:8,bar:1,beat:2,accent:false,countIn:false},
  ]);
});
test('count-in clicks remain when the metronome is off during the tune',()=>{
  const countInOnly=audibleMetronomeTimeline(2,3,false);
  assert.equal(countInOnly.length,3);
  assert.ok(countInOnly.every(tick=>tick.countIn));
  const continuous=audibleMetronomeTimeline(2,3,true);
  assert.equal(continuous.length,9);
  assert.deepEqual(continuous.slice(0,3),countInOnly);
});
test('reflow detects melodies too long for eight bars without dropping notes',()=>{
  const items=Array.from({length:32},()=>note());
  const packed=packBars(items,2);
  assert.ok(packed.length>64);
  assert.equal(packed.filter(Boolean).length,32);
});
