export const TROMBONE_SLIDE_MIN_MIDI=40;
export const TROMBONE_SLIDE_MAX_MIDI=72;

// Equal-tempered MIDI notes for the common B-flat tenor-trombone harmonic series.
// Each outward slide position lowers a partial by roughly one semitone.
const OPEN_HARMONICS=[46,53,58,62,65,68,70,72,74,75,77] as const;

export function tromboneSlidePositionsForMidi(midi:number):number[]{
  if(!Number.isInteger(midi)||midi<TROMBONE_SLIDE_MIN_MIDI||midi>TROMBONE_SLIDE_MAX_MIDI)return [];
  const positions=new Set<number>();
  for(const openNote of OPEN_HARMONICS){
    const semitones=openNote-midi;
    if(semitones>=0&&semitones<=6)positions.add(semitones+1);
  }
  return [...positions].sort((a,b)=>a-b);
}
