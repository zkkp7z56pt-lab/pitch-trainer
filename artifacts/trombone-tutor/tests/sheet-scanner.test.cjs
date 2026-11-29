const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const { recognizeStaffMelody } = require(process.env.SCANNER_BUILD);

const DIGITS = {
  2: ['01110','10001','00001','00010','00100','01000','11111'],
  3: ['11110','00001','00001','01110','00001','00001','11110'],
  4: ['00010','00110','01010','10010','11111','00010','00010'],
};

function score(meter = 4, meterX = 240) {
  const width = 1000, height = 260;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const ink = (x,y,r = 0) => {
    for(let xx=Math.round(x)-r;xx<=Math.round(x)+r;xx++)for(let yy=Math.round(y)-r;yy<=Math.round(y)+r;yy++){
      if(xx<0||xx>=width||yy<0||yy>=height)continue;
      const i=(yy*width+xx)*4;
      data[i]=data[i+1]=data[i+2]=0;
    }
  };
  const line = (x1,y1,x2,y2,r=1) => {
    const n=Math.max(Math.abs(x2-x1),Math.abs(y2-y1));
    for(let i=0;i<=n;i++){const t=n?i/n:0;ink(x1+(x2-x1)*t,y1+(y2-y1)*t,r);}
  };
  for(const y of [80,100,120,140,160])line(25,y,975,y,1);
  const digit = (number,x,y) => DIGITS[number].forEach((row,ry)=>[...row].forEach((v,cx)=>{
    if(v==='1')for(let dx=0;dx<3;dx++)for(let dy=0;dy<3;dy++)ink(x+cx*3+dx,y+ry*3+dy);
  }));
  if(meter){digit(meter,meterX,85);digit(4,meterX,128);}
  const note = (x,y,duration='quarter') => {
    for(let dy=-7;dy<=7;dy++)for(let dx=-14;dx<=14;dx++){
      const v=(dx/14)**2+(dy/7)**2;
      if(duration==='quarter'?v<=1:v<=1&&v>=0.55)ink(x+dx,y+dy);
    }
    if(duration!=='whole')line(x+12,y,x+12,y-34);
  };
  const flat = (x,y) => {
    line(x,y-25,x,y+8);
    line(x,y,x+9,y-3);
    line(x+9,y-3,x+9,y+3);
    line(x+9,y+3,x,y+8);
  };
  const sharp = (x,y) => {
    line(x,y-15,x,y+15,0);line(x+8,y-15,x+8,y+15,0);
    line(x-2,y-7,x+10,y-3,0);line(x-2,y+3,x+10,y+7,0);
  };
  const natural = (x,y) => {
    line(x,y-15,x,y+7,0);line(x+8,y-7,x+8,y+15,0);
    line(x,y-3,x+8,y-7,0);line(x,y+7,x+8,y+3,0);
  };
  const rest = (x,duration) => {
    if(duration==='quarter'){
      line(x-6,90,x+7,106);line(x+7,106,x-5,118);line(x-5,118,x+8,137);
    }else{
      const top=duration==='whole'?101:114;
      for(let yy=top;yy<=top+6;yy++)for(let xx=x-9;xx<=x+10;xx++)ink(xx,yy);
    }
  };
  return { image:{width,height,data}, note, rest, flat, sharp, natural, line };
}

test('reads quarter, half and whole note durations',()=>{
  const s=score();
  s.note(350,140);s.note(500,120,'half');s.note(650,100,'whole');
  const result=recognizeStaffMelody(s.image,'bass');
  assert.deepEqual(result.events.map(e=>[e.pitch,e.duration,e.rest]),[
    [47,'quarter',false],[50,'half',false],[53,'whole',false],
  ]);
});

for(const meter of [2,3,4]){
  test(`recognizes ${meter}/4`,()=>{
    const s=score(meter);s.note(400,140);
    assert.equal(recognizeStaffMelody(s.image,'bass').timeSignature,meter);
  });
}

for(const duration of ['quarter','half','whole']){
  test(`recognizes a ${duration} rest`,()=>{
    const s=score();s.rest(450,duration);
    const result=recognizeStaffMelody(s.image,'bass');
    assert.deepEqual(result.events,[{pitch:null,accidental:'natural',duration,rest:true}]);
  });
}

test('reads sharp, flat and natural accidentals',()=>{
  const s=score();
  s.note(400,100,'half');s.sharp(370,100);
  s.note(600,140,'half');s.flat(570,140);
  s.note(800,100,'half');s.natural(770,100);
  const result=recognizeStaffMelody(s.image,'bass');
  assert.deepEqual(result.events.map(e=>e.accidental),['sharp','flat','natural']);
});

test('keeps an accidental until the barline, then resets it',()=>{
  const s=score();
  s.note(400,100);s.sharp(370,100);s.note(550,100);
  s.line(650,80,650,160,0);s.note(800,100);
  assert.deepEqual(recognizeStaffMelody(s.image,'bass').events.map(e=>e.accidental),['sharp','sharp','natural']);
});

test('recognizes two flats in the key signature',()=>{
  const s=score();
  s.flat(130,140);s.flat(170,110);s.note(400,140);s.note(550,120);
  const result=recognizeStaffMelody(s.image,'bass');
  assert.deepEqual(result.keySignature,{accidental:'flat',count:2});
  assert.deepEqual(result.events.map(e=>e.accidental),['flat','natural']);
});

test('recognizes two sharps in the key signature',()=>{
  const s=score();
  s.sharp(130,100);s.sharp(170,130);s.note(400,100);
  const result=recognizeStaffMelody(s.image,'bass');
  assert.deepEqual(result.keySignature,{accidental:'sharp',count:2});
  assert.equal(result.events[0].accidental,'sharp');
});

for(const kind of ['flat','sharp']){
  test(`recognizes all seven ${kind} key-signature symbols`,()=>{
    const s=score(3,370);
    for(let index=0;index<7;index++)s[kind](130+index*28,index%2?110:140);
    s.note(500,100);
    const result=recognizeStaffMelody(s.image,'bass');
    assert.deepEqual(result.keySignature,{accidental:kind,count:7});
    assert.equal(result.timeSignature,3);
    assert.equal(result.events[0].accidental,kind);
  });
}

test('rest order is preserved between notes',()=>{
  const s=score();
  s.note(350,140);s.rest(500,'quarter');s.note(650,120,'half');s.rest(800,'whole');
  assert.deepEqual(recognizeStaffMelody(s.image,'bass').events.map(e=>[e.rest,e.duration]),[
    [false,'quarter'],[true,'quarter'],[false,'half'],[true,'whole'],
  ]);
});

test('does not claim a detected meter when no meter or complete measure exists',()=>{
  const s=score(null);s.note(400,140);
  assert.equal(recognizeStaffMelody(s.image,'bass').meterDetected,false);
});

test('quarter notes in another octave do not inherit a local accidental',()=>{
  const s=score();s.note(400,140);s.sharp(370,140);s.note(600,70);
  assert.deepEqual(recognizeStaffMelody(s.image,'bass').events.filter(e=>!e.rest).map(e=>e.accidental),['sharp','natural']);
});

test('maps written treble pitches without instrument transposition',()=>{
  const s=score();s.note(400,140);
  assert.equal(recognizeStaffMelody(s.image,'treble').events[0].pitch,67);
});

test('blank staff does not invent notes or rests',()=>{
  assert.throws(()=>recognizeStaffMelody(score(null).image,'bass'),/no-notes/);
});

if(process.env.SCORE_RGBA){
  test('uploaded real score: two flats, 4/4, correct nine pitches and final whole note',()=>{
    const image={width:1800,height:603,data:new Uint8ClampedArray(fs.readFileSync(process.env.SCORE_RGBA))};
    const result=recognizeStaffMelody(image,'bass');
    assert.deepEqual(result.keySignature,{accidental:'flat',count:2});
    assert.equal(result.timeSignature,4);
    assert.deepEqual(result.events.map(e=>[e.pitch,e.accidental,e.duration,e.rest]),[
      [47,'flat','quarter',false],[47,'flat','quarter',false],[47,'flat','half',false],
      [50,'natural','quarter',false],[50,'natural','quarter',false],[50,'natural','half',false],
      [53,'natural','half',false],[47,'flat','half',false],[53,'natural','whole',false],
    ]);
  });
}
