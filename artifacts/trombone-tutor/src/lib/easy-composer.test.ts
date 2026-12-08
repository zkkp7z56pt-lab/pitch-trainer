import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {canAddEasyComposerEvent,createEasyComposerWav,easyComposerDurationBeats,easyComposerStaffPitches,easyComposerTimeline,type EasyComposerEvent} from './easy-composer.ts';

test('staff pitch options follow natural note steps from the correct clef line',()=>{
  const bass=easyComposerStaffPitches('bass');
  const treble=easyComposerStaffPitches('treble');
  assert.equal(bass[0],43);
  assert.equal(treble[0],64);
  assert.equal(bass.length,9);
  assert.equal(treble.length,9);
  assert.ok(bass.every((pitch,index)=>index===0||pitch>bass[index-1]));
  assert.ok(treble.every((pitch,index)=>index===0||pitch>treble[index-1]));
  assert.ok([...bass,...treble].every(pitch=>[0,2,4,5,7,9,11].includes(pitch%12)));
});

test('rhythm choices map to eighth, quarter, and half-note beats',()=>{
  assert.equal(easyComposerDurationBeats('eighth'),0.5);
  assert.equal(easyComposerDurationBeats('quarter'),1);
  assert.equal(easyComposerDurationBeats('half'),2);
});

test('melody length respects the selected meter and eight-bar limit',()=>{
  const events:EasyComposerEvent[]=Array.from({length:31},()=>({pitch:60,duration:'eighth'}));
  assert.equal(canAddEasyComposerEvent(events,'eighth',2),true);
  assert.equal(canAddEasyComposerEvent([...events,{pitch:60,duration:'eighth'}],'eighth',2),false);
});

test('melody timing leaves the displayed measure gap before a note that does not fit',()=>{
  const events:EasyComposerEvent[]=[
    {pitch:60,duration:'quarter'},
    {pitch:62,duration:'quarter'},
    {pitch:64,duration:'half'},
  ];
  const timeline=easyComposerTimeline(events,3);
  assert.deepEqual(timeline.placements.map(({startBeat})=>startBeat),[0,1,3]);
  assert.equal(timeline.totalBeats,5);
  const wav=createEasyComposerWav(events,120,440,'voice',3);
  assert.equal(wav.size,44+(55_125*2));
});

test('easy playback audio follows note lengths without a click-count-in',()=>{
  const blob=createEasyComposerWav([
    {pitch:60,duration:'eighth'},
    {pitch:62,duration:'quarter'},
    {pitch:64,duration:'half'},
  ],120,440,'voice');
  assert.equal(blob.type,'audio/wav');
  assert.equal(blob.size,44+(38_588*2));
});
