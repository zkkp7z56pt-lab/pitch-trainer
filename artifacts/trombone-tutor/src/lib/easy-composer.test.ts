import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {canAddEasyComposerEvent,createEasyComposerWav,easyComposerAccidentalSemitones,easyComposerDurationBeats,easyComposerEighthBeamPairs,easyComposerMidiOctave,easyComposerNaturalMidi,easyComposerPitchClassIndex,easyComposerPlayheadBeat,easyComposerStaffPitches,easyComposerStaffStep,easyComposerTimeline,type EasyComposerEvent,type EasyComposerPlacement} from './easy-composer.ts';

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

test('rhythm choices map to eighth, quarter, half, dotted-half, and quarter-rest beats',()=>{
  assert.equal(easyComposerDurationBeats('eighth'),0.5);
  assert.equal(easyComposerDurationBeats('quarter'),1);
  assert.equal(easyComposerDurationBeats('half'),2);
  assert.equal(easyComposerDurationBeats('dottedHalf'),3);
  assert.equal(easyComposerDurationBeats('quarterRest'),1);
  assert.equal(canAddEasyComposerEvent([],'dottedHalf',2),false);
  assert.equal(canAddEasyComposerEvent([],'dottedHalf',3),true);
  assert.equal(canAddEasyComposerEvent([],'dottedHalf',4),true);
  assert.equal(canAddEasyComposerEvent([],'quarterRest',2),true);
});

test('consecutive eighth notes beam in pairs but never across a barline',()=>{
  const events:EasyComposerEvent[]=Array.from({length:4},(_,index)=>({pitch:60+index,duration:'eighth'}));
  assert.deepEqual(easyComposerEighthBeamPairs(easyComposerTimeline(events,4).placements,4),[[0,1],[2,3]]);
  const acrossBar:EasyComposerPlacement[]=[
    {event:{pitch:60,duration:'eighth'},index:5,startBeat:1.5},
    {event:{pitch:62,duration:'eighth'},index:6,startBeat:2},
  ];
  assert.deepEqual(easyComposerEighthBeamPairs(acrossBar,2),[]);
});

test('pitch buttons map note names and octaves to natural MIDI pitches',()=>{
  assert.equal(easyComposerNaturalMidi(0,4),60);
  assert.equal(easyComposerNaturalMidi(4,3),55);
  assert.equal(easyComposerPitchClassIndex(55),4);
  assert.equal(easyComposerMidiOctave(55),3);
});

test('accidental and octave adjustments preserve staff spelling and pitch register',()=>{
  assert.equal(easyComposerAccidentalSemitones('natural'),0);
  assert.equal(easyComposerAccidentalSemitones('sharp'),1);
  assert.equal(easyComposerAccidentalSemitones('flat'),-1);
  assert.equal(easyComposerStaffStep(43,'bass'),0);
  assert.equal(easyComposerStaffStep(55,'bass'),7);
  assert.equal(easyComposerStaffStep(31,'bass'),-7);
  assert.equal(easyComposerStaffStep(64,'treble'),0);
  assert.equal(easyComposerStaffStep(76,'treble'),7);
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

test('playback line reaches each note head on its onset and moves smoothly between them',()=>{
  const placements=easyComposerTimeline([
    {pitch:60,duration:'quarter'},
    {pitch:62,duration:'half'},
    {pitch:64,duration:'quarter'},
  ],3).placements;
  assert.equal(easyComposerPlayheadBeat(placements,0),0.5);
  assert.equal(easyComposerPlayheadBeat(placements,1),2);
  assert.equal(easyComposerPlayheadBeat(placements,3),3.5);
  assert.equal(easyComposerPlayheadBeat(placements,4),4);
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

test('dotted-half playback lasts three beats and fits inside a three-beat bar',()=>{
  const events:EasyComposerEvent[]=[{pitch:64,duration:'dottedHalf'}];
  assert.deepEqual(easyComposerTimeline(events,3).placements.map(({startBeat})=>startBeat),[0]);
  assert.equal(easyComposerTimeline(events,3).totalBeats,3);
  const wav=createEasyComposerWav(events,120,440,'voice',3);
  assert.equal(wav.size,44+(33_075*2));
});

test('quarter rests take one silent beat in playback',async()=>{
  const rest=createEasyComposerWav([{pitch:60,duration:'quarterRest'}],120,440,'voice',4);
  const note=createEasyComposerWav([{pitch:60,duration:'quarter'}],120,440,'voice',4);
  assert.equal(rest.size,note.size);
  const [restBytes,noteBytes]=await Promise.all([rest,note].map(async(blob)=>new Uint8Array(await blob.arrayBuffer())));
  assert.ok(restBytes.slice(44).every(byte=>byte===0));
  assert.ok(noteBytes.slice(44).some(byte=>byte!==0));
});

test('sharp and flat choices change the playback pitch',async()=>{
  const natural=createEasyComposerWav([{pitch:60,duration:'quarter',accidental:'natural'}],120,440,'voice');
  const sharp=createEasyComposerWav([{pitch:60,duration:'quarter',accidental:'sharp'}],120,440,'voice');
  const flat=createEasyComposerWav([{pitch:60,duration:'quarter',accidental:'flat'}],120,440,'voice');
  const [naturalBytes,sharpBytes,flatBytes]=await Promise.all([natural,sharp,flat].map(async(blob)=>new Uint8Array(await blob.arrayBuffer())));
  assert.notDeepEqual(naturalBytes.slice(44),sharpBytes.slice(44));
  assert.notDeepEqual(naturalBytes.slice(44),flatBytes.slice(44));
});

test('octave changes alter playback and move the note by one staff octave',async()=>{
  assert.equal(easyComposerStaffStep(43,'bass'),0);
  assert.equal(easyComposerStaffStep(55,'bass'),7);
  const lower=createEasyComposerWav([{pitch:43,duration:'quarter'}],120,440,'voice');
  const higher=createEasyComposerWav([{pitch:55,duration:'quarter'}],120,440,'voice');
  const [lowerBytes,higherBytes]=await Promise.all([lower,higher].map(async(blob)=>new Uint8Array(await blob.arrayBuffer())));
  assert.notDeepEqual(lowerBytes.slice(44),higherBytes.slice(44));
});
