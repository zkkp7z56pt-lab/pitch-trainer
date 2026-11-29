import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {TROMBONE_SLIDE_MAX_MIDI,TROMBONE_SLIDE_MIN_MIDI,tromboneSlidePositionsForMidi} from './trombone-slide-positions.ts';

test('every target in the trombone trainer range has a slide position',()=>{
  for(let midi=TROMBONE_SLIDE_MIN_MIDI;midi<=TROMBONE_SLIDE_MAX_MIDI;midi++){
    const positions=tromboneSlidePositionsForMidi(midi);
    assert.ok(positions.length>0,`MIDI ${midi}`);
    assert.ok(positions.every(position=>position>=1&&position<=7));
  }
});

test('lower notes use the expected extended positions',()=>{
  assert.deepEqual(tromboneSlidePositionsForMidi(40),[7]);
  assert.deepEqual(tromboneSlidePositionsForMidi(41),[6]);
  assert.deepEqual(tromboneSlidePositionsForMidi(46),[1]);
});

test('common upper-register alternates remain visible',()=>{
  assert.deepEqual(tromboneSlidePositionsForMidi(65),[1,4,6]);
  assert.deepEqual(tromboneSlidePositionsForMidi(60),[3,6]);
});

test('unsupported pitches are not assigned a misleading position',()=>{
  assert.deepEqual(tromboneSlidePositionsForMidi(39),[]);
  assert.deepEqual(tromboneSlidePositionsForMidi(73),[]);
  assert.deepEqual(tromboneSlidePositionsForMidi(Number.NaN),[]);
  assert.deepEqual(tromboneSlidePositionsForMidi(60.5),[]);
});
