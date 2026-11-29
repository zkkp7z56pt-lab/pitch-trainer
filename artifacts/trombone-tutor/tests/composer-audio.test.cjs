const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createMelodyWav, durationInBeats } = require(process.env.COMPOSER_AUDIO_BUILD);

const note=(duration,accidental='natural')=>({pitch:60,accidental,duration,rest:false});
const audio=async(song,instrument='trombone',meter=4)=>{
  const blob=createMelodyWav(song,60,440,instrument,100,meter);
  const view=new DataView(await blob.arrayBuffer());
  const samples=new Int16Array(view.buffer,44);
  return {view,samples};
};

test('whole notes last four beats; whole, half, and quarter rests are timed silence',async()=>{
  const song=[note('whole'),...['whole','half','quarter'].map(duration=>({pitch:null,accidental:'natural',duration,rest:true}))];
  const {view,samples}=await audio(song);
  assert.equal(view.getUint32(24,true),22050);
  assert.equal(samples.length,22050*(4+4+4+2+1));
  assert.ok(samples.subarray(22050*4,22050*7).some(value=>value!==0));
  assert.ok(samples.subarray(22050*8).every(value=>value===0));
});

for(const meter of [2,3,4]){
  test(`${meter}/4 count-in has ${meter} clicks before the melody`,async()=>{
    const {samples}=await audio([note('quarter')],'trombone',meter);
    assert.equal(samples.length,22050*(meter+1));
    for(let beat=0;beat<meter;beat++){
      assert.ok(samples.subarray(22050*beat,22050*beat+1000).some(value=>value!==0));
      assert.ok(samples.subarray(22050*beat+2000,22050*(beat+1)).every(value=>value===0));
    }
  });
}

test('accidentals change the generated waveform',async()=>{
  const [natural,sharp,flat]=await Promise.all(['natural','sharp','flat'].map(accidental=>audio([note('quarter',accidental)])));
  assert.notDeepEqual(natural.samples,sharp.samples);
  assert.notDeepEqual(natural.samples,flat.samples);
});

test('each instrument retains its sounding transposition',async()=>{
  const actual={};
  for(const [instrument,transpose] of Object.entries({trombone:0,trumpet:2,euphonium:14,horn:7})){
    const {samples}=await audio([note('whole')],instrument);
    const from=22050*4+3000,to=from+11025;
    let risingCrossings=0;
    for(let i=from+1;i<to;i++)if(samples[i-1]<=0&&samples[i]>0)risingCrossings++;
    const measuredFrequency=risingCrossings*2;
    const expected=440*2**((60-transpose-69)/12);
    assert.ok(Math.abs(measuredFrequency-expected)<4,`${instrument}: expected ${expected}, measured ${measuredFrequency}`);
    actual[instrument]=measuredFrequency;
  }
  assert.ok(actual.euphonium<actual.trumpet);
  assert.equal(durationInBeats('whole'),4);
});
