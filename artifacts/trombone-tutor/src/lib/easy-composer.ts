import {frequencyForMidi,toSoundingMidi,type InstrumentMode} from './instrument-pitch.ts';

export type EasyComposerDuration='eighth'|'quarter'|'half'|'dottedHalf'|'quarterRest';
export type EasyComposerMeter=2|3|4;
export type EasyComposerAccidental='natural'|'sharp'|'flat';
export type EasyComposerOctaveShift=-1|0|1;
export type EasyComposerEvent={pitch:number;duration:EasyComposerDuration;accidental?:EasyComposerAccidental};
export type ComposerClef='bass'|'treble';
export type EasyComposerPlacement={event:EasyComposerEvent;index:number;startBeat:number};

const NATURAL_SEMITONES=[0,2,4,5,7,9,11];
export const EASY_COMPOSER_MAX_BARS=8;

export function easyComposerDurationBeats(duration:EasyComposerDuration) {
  return duration==='dottedHalf'?3:duration==='half'?2:duration==='eighth'?.5:1;
}

export function easyComposerStaffPitches(clef:ComposerClef) {
  const bottomMidi=clef==='bass'?43:64;
  const octave=Math.floor(bottomMidi/12)-1;
  const pitchClass=((bottomMidi%12)+12)%12;
  const noteIndex=NATURAL_SEMITONES.indexOf(pitchClass);
  const bottomStep=octave*7+noteIndex;
  return Array.from({length:9},(_,offset)=>{
    const step=bottomStep+offset;
    const stepOctave=Math.floor(step/7);
    const stepNote=((step%7)+7)%7;
    return (stepOctave+1)*12+NATURAL_SEMITONES[stepNote];
  });
}

export function easyComposerNaturalMidi(noteIndex:number,octave:number) {
  if(!Number.isInteger(noteIndex)||noteIndex<0||noteIndex>=NATURAL_SEMITONES.length)throw new RangeError(`Invalid natural note index: ${noteIndex}.`);
  if(!Number.isInteger(octave)||octave<1||octave>6)throw new RangeError(`Invalid octave: ${octave}.`);
  return (octave+1)*12+NATURAL_SEMITONES[noteIndex];
}

export function easyComposerPitchClassIndex(pitch:number) {
  const pitchClass=((pitch%12)+12)%12;
  const index=NATURAL_SEMITONES.indexOf(pitchClass);
  if(index<0)throw new Error(`Expected a natural MIDI pitch, received ${pitch}.`);
  return index;
}

export function easyComposerMidiOctave(pitch:number) {
  return Math.floor(pitch/12)-1;
}

function absoluteDiatonicStep(pitch:number) {
  return easyComposerMidiOctave(pitch)*7+easyComposerPitchClassIndex(pitch);
}

export function easyComposerStaffStep(pitch:number,clef:ComposerClef) {
  const bottomMidi=clef==='bass'?43:64;
  return absoluteDiatonicStep(pitch)-absoluteDiatonicStep(bottomMidi);
}

export function easyComposerAccidentalSemitones(accidental:EasyComposerAccidental='natural') {
  return accidental==='sharp'?1:accidental==='flat'?-1:0;
}

export function easyComposerTimeline(events:EasyComposerEvent[],meter:EasyComposerMeter) {
  let cursor=0;
  const placements:EasyComposerPlacement[]=[];
  events.forEach((event,index)=>{
    const duration=easyComposerDurationBeats(event.duration);
    const beatInBar=cursor%meter;
    if(beatInBar>0&&beatInBar+duration>meter)cursor+=meter-beatInBar;
    placements.push({event,index,startBeat:cursor});
    cursor+=duration;
  });
  return {placements,totalBeats:cursor};
}

export function easyComposerPlayheadBeat(placements:EasyComposerPlacement[],playbackBeat:number) {
  if(placements.length===0)return Math.max(0,playbackBeat);
  const beat=Math.max(0,playbackBeat);
  for(let index=0;index<placements.length;index++){
    const current=placements[index];
    const next=placements[index+1];
    const duration=easyComposerDurationBeats(current.event.duration);
    const segmentEnd=next?.startBeat??current.startBeat+duration;
    if(beat>segmentEnd&&next)continue;
    const currentCenter=current.startBeat+duration/2;
    const targetCenter=next
      ? next.startBeat+easyComposerDurationBeats(next.event.duration)/2
      : current.startBeat+duration;
    const span=segmentEnd-current.startBeat;
    const progress=span>0?Math.max(0,Math.min(1,(beat-current.startBeat)/span)):1;
    return currentCenter+(targetCenter-currentCenter)*progress;
  }
  const last=placements[placements.length-1];
  return last.startBeat+easyComposerDurationBeats(last.event.duration);
}

export function easyComposerEighthBeamPairs(placements:EasyComposerPlacement[],meter:EasyComposerMeter):[number,number][] {
  const pairs:[number,number][]=[];
  for(let position=0;position<placements.length-1;){
    const first=placements[position];
    const second=placements[position+1];
    const adjacent=Math.abs(second.startBeat-first.startBeat-.5)<.001;
    const sameMeasure=Math.floor(first.startBeat/meter)===Math.floor(second.startBeat/meter);
    if(first.event.duration==='eighth'&&second.event.duration==='eighth'&&adjacent&&sameMeasure){
      pairs.push([first.index,second.index]);
      position+=2;
    }else position++;
  }
  return pairs;
}

export function easyComposerTotalBeats(events:EasyComposerEvent[],meter?:EasyComposerMeter) {
  return meter===undefined
    ? events.reduce((total,event)=>total+easyComposerDurationBeats(event.duration),0)
    : easyComposerTimeline(events,meter).totalBeats;
}

export function canAddEasyComposerEvent(events:EasyComposerEvent[],duration:EasyComposerDuration,meter:EasyComposerMeter,maxBars=EASY_COMPOSER_MAX_BARS) {
  return easyComposerDurationBeats(duration)<=meter
    && easyComposerTimeline([...events,{pitch:0,duration}],meter).totalBeats<=meter*maxBars;
}

export function createEasyComposerWav(events:EasyComposerEvent[],tempo:number,referenceA4:number,instrument:InstrumentMode,meter:EasyComposerMeter=4) {
  const sampleRate=22050;
  const beatFrames=sampleRate*60/tempo;
  const {placements,totalBeats}=easyComposerTimeline(events,meter);
  const totalFrames=Math.max(
    Math.round(beatFrames*totalBeats),
    ...placements.map(({event,startBeat})=>Math.round(beatFrames*startBeat)+Math.round(beatFrames*easyComposerDurationBeats(event.duration))),
  );
  const buffer=new ArrayBuffer(44+totalFrames*2);
  const view=new DataView(buffer);
  const samples=new Float32Array(totalFrames);
  const writeText=(offset:number,text:string)=>{for(let index=0;index<text.length;index++)view.setUint8(offset+index,text.charCodeAt(index))};
  writeText(0,'RIFF');view.setUint32(4,36+totalFrames*2,true);writeText(8,'WAVE');writeText(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
  writeText(36,'data');view.setUint32(40,totalFrames*2,true);
  placements.forEach(({event,startBeat})=>{
    if(event.duration==='quarterRest')return;
    const frameOffset=Math.round(beatFrames*startBeat);
    const eventFrames=Math.round(beatFrames*easyComposerDurationBeats(event.duration));
    const alteredPitch=event.pitch+easyComposerAccidentalSemitones(event.accidental);
    const frequency=frequencyForMidi(toSoundingMidi(alteredPitch,instrument),referenceA4);
    const soundingFrames=Math.floor(eventFrames*.9);
    const releaseFrames=Math.max(1,Math.round(sampleRate*.11));
    const attackFrames=Math.max(1,Math.round(sampleRate*.014));
    for(let frame=0;frame<soundingFrames;frame++){
      const phase=2*Math.PI*frequency*frame/sampleRate;
      const attack=Math.min(1,frame/attackFrames);
      const release=Math.min(1,(soundingFrames-frame)/releaseFrames);
      const tone=(Math.sin(phase)+.32*Math.sin(phase*2)+.14*Math.sin(phase*3)+.06*Math.sin(phase*4))/1.52;
      samples[frameOffset+frame]+=Math.tanh(tone*Math.min(attack,release)*2);
    }
  });
  for(let frame=0;frame<totalFrames;frame++){
    view.setInt16(44+frame*2,Math.round(Math.max(-1,Math.min(1,samples[frame]))*32767),true);
  }
  return new Blob([buffer],{type:'audio/wav'});
}
