export type InstrumentMode='trombone'|'trumpet'|'euphonium'|'horn'|'voice'|'voiceMale';

const WRITTEN_TO_SOUNDING_SEMITONES:Record<InstrumentMode,number>={
  trombone:0,
  trumpet:2,
  euphonium:14,
  horn:7,
  voice:0,
  voiceMale:12,
};

export function toSoundingMidi(writtenMidi:number,instrument:InstrumentMode){
  return writtenMidi-WRITTEN_TO_SOUNDING_SEMITONES[instrument];
}

export function toWrittenMidi(soundingMidi:number,instrument:InstrumentMode){
  return soundingMidi+WRITTEN_TO_SOUNDING_SEMITONES[instrument];
}

export function frequencyForMidi(midi:number,a4:number){
  return a4*Math.pow(2,(midi-69)/12);
}
