import { MAX_BARS, SLOTS_PER_BAR, usedBeats, type ComposerEvent } from './composer-bars.ts';
import type { InstrumentMode } from './instrument-pitch.ts';

export type SavedMelody = {
  id:string;
  name:string;
  song:(ComposerEvent|null)[];
  tempo:number;
  timeSignature:2|3|4;
  instrument:InstrumentMode;
  savedAt:number;
};

const STORAGE_KEY='trombone-composer-saved-melodies';

function isRecord(value:unknown):value is Record<string,unknown> {
  return typeof value==='object'&&value!==null;
}

function isEvent(value:unknown):value is ComposerEvent|null {
  if(value===null)return true;
  if(!isRecord(value))return false;
  const validPitch=value.pitch===null||(typeof value.pitch==='number'&&Number.isInteger(value.pitch)&&value.pitch>=0&&value.pitch<=127);
  const validAccidental=value.accidental==='natural'||value.accidental==='sharp'||value.accidental==='flat';
  const validDuration=value.duration==='eighth'||value.duration==='quarter'||value.duration==='half';
  return validPitch&&validAccidental&&validDuration&&typeof value.rest==='boolean'&&(value.rest?value.pitch===null:typeof value.pitch==='number');
}

function isSavedMelody(value:unknown):value is SavedMelody {
  if(!isRecord(value)||!Array.isArray(value.song))return false;
  const song=value.song;
  const meter=value.timeSignature;
  const validMeter=meter===2||meter===3||meter===4;
  const validInstrument=value.instrument==='trombone'||value.instrument==='trumpet'||value.instrument==='euphonium'||value.instrument==='horn'||value.instrument==='voice';
  const validSong=song.length>0&&song.length<=MAX_BARS*SLOTS_PER_BAR&&song.length%SLOTS_PER_BAR===0&&song.every(isEvent);
  if(!validSong||!validMeter)return false;
  const fitsMeter=Array.from({length:song.length/SLOTS_PER_BAR},(_,bar)=>{
    const events=song.slice(bar*SLOTS_PER_BAR,(bar+1)*SLOTS_PER_BAR) as (ComposerEvent|null)[];
    return usedBeats(events)<=meter;
  }).every(Boolean);
  return typeof value.id==='string'&&value.id.length>0&&
    typeof value.name==='string'&&value.name.trim().length>0&&value.name.length<=48&&
    Number.isInteger(value.tempo)&&Number(value.tempo)>=60&&Number(value.tempo)<=140&&
    validInstrument&&Number.isFinite(value.savedAt)&&fitsMeter;
}

export function parseSavedMelodies(raw:string|null):SavedMelody[] {
  if(!raw)return [];
  try {
    const parsed:unknown=JSON.parse(raw);
    return Array.isArray(parsed)?parsed.filter(isSavedMelody):[];
  } catch {
    return [];
  }
}

export function loadSavedMelodies():SavedMelody[] {
  try {
    return parseSavedMelodies(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

export function persistSavedMelodies(melodies:SavedMelody[]):boolean {
  try {
    localStorage.setItem(STORAGE_KEY,JSON.stringify(melodies));
    return true;
  } catch {
    return false;
  }
}
