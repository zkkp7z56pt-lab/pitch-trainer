import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {parseSavedMelodies,type SavedMelody} from './composer-saved-melodies.ts';

const melody:SavedMelody={
  id:'melody-1',
  name:'First tune',
  song:[{pitch:60,accidental:'natural',duration:'quarter',rest:false},...Array<null>(7).fill(null)],
  tempo:84,
  timeSignature:4,
  instrument:'trombone',
  savedAt:123,
};

test('saved melodies load with notes and playback settings intact',()=>{
  assert.deepEqual(parseSavedMelodies(JSON.stringify([melody])),[melody]);
});

test('saved voice melodies remain valid and load at concert pitch',()=>{
  const voiceMelody={...melody,instrument:'voice' as const};
  assert.deepEqual(parseSavedMelodies(JSON.stringify([voiceMelody])),[voiceMelody]);
});

test('invalid saved melody data is ignored without breaking the library',()=>{
  const invalid={...melody,song:[
    {pitch:60,accidental:'natural',duration:'half',rest:false},
    {pitch:62,accidental:'natural',duration:'half',rest:false},
    {pitch:64,accidental:'natural',duration:'half',rest:false},
    ...Array<null>(5).fill(null),
  ]};
  assert.deepEqual(parseSavedMelodies(JSON.stringify([invalid,melody])),[melody]);
  assert.deepEqual(parseSavedMelodies('{bad json'),[]);
});
