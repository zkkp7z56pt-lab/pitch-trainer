import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {frequencyForMidi,toSoundingMidi,toWrittenMidi,type InstrumentMode} from './instrument-pitch.ts';

test('written and sounding pitch conversion stays consistent for every instrument',()=>{
  const offsets:Record<InstrumentMode,number>={trombone:0,trumpet:2,euphonium:14,horn:7,voice:0,voiceMale:12};
  for(const [instrument,offset] of Object.entries(offsets) as [InstrumentMode,number][]){
    const sounding=toSoundingMidi(60,instrument);
    assert.equal(sounding,60-offset);
    assert.equal(toWrittenMidi(sounding,instrument),60);
  }
});

test('male voice keeps treble-written pitch while sounding one octave lower',()=>{
  assert.equal(toSoundingMidi(60,'voiceMale'),48);
  assert.equal(toWrittenMidi(48,'voiceMale'),60);
});

test('frequency conversion respects the selected reference A',()=>{
  assert.equal(frequencyForMidi(69,442),442);
  assert.ok(Math.abs(frequencyForMidi(81,440)-880)<1e-8);
});
