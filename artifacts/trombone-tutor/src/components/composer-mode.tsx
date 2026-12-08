import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Music2, Play, Plus, Save, Square, Trash2 } from 'lucide-react';
import type { Translate } from '@/lib/locales';
import {recordReward} from '@/hooks/use-rewards';
import {MAX_BARS,SLOTS_PER_BAR,audibleMetronomeTimeline,metronomeTimeline,packBars,playbackSteps,usedBeats} from '@/lib/composer-bars';
import {loadSavedMelodies,persistSavedMelodies,type SavedMelody} from '@/lib/composer-saved-melodies';
import {frequencyForMidi,toSoundingMidi,type InstrumentMode} from '@/lib/instrument-pitch';
import SimpleComposerView from '@/components/simple-composer-view';

type Accidental = 'natural'|'sharp'|'flat';
type Duration = 'eighth'|'quarter'|'half';
type TimeSignature = 2|3|4;
type ComposerEvent = { pitch:number|null; accidental:Accidental; duration:Duration; rest:boolean };
type DragState = {
  pointerId:number;
  event:ComposerEvent;
  fromIndex:number|null;
  startX:number;
  startY:number;
  active:boolean;
};

const SLOT_COUNT = SLOTS_PER_BAR;
const NOTE_NAMES = ['Do','Re','Mi','Fa','Sol','La','Si','Do'];
const DEGREES = [0,2,4,5,7,9,11,12];
const NOTE_COLOR_BY_PC: Record<number,number> = {0:0,2:2,4:4,5:5,7:7,9:9,11:11};
const NOTES_KEY = 'trombone-composer-notes';
const BARS_KEY = 'trombone-composer-bars';
const SIMPLE_BARS_KEY = 'trombone-simple-composer-bars';
const TEMPO_KEY = 'trombone-composer-tempo';
const VOLUME_KEY = 'trombone-composer-volume';
const TIME_SIGNATURE_KEY = 'trombone-composer-time-signature';
const METRONOME_KEY = 'trombone-composer-metronome';

function pitchForDegree(degree:number, octave:number) {
  const writtenDo = 12*(octave+1);
  return writtenDo + DEGREES[degree];
}

function notePalette(octave:number) {
  return NOTE_NAMES.map((name,index) => ({name,pitch:pitchForDegree(index,octave),color:NOTE_COLOR_BY_PC[DEGREES[index]%12]}));
}

function emptySong(): (ComposerEvent|null)[] {
  return Array.from({length:SLOT_COUNT},()=>null);
}

function isAccidental(value:unknown): value is Accidental {
  return value === 'natural' || value === 'sharp' || value === 'flat';
}

function isDuration(value:unknown): value is Duration {
  return value === 'eighth' || value === 'quarter' || value === 'half';
}

function durationInBeats(duration:Duration|undefined) {
  return duration==='half' ? 2 : duration==='eighth' ? 0.5 : 1;
}

function loadMetronomeEnabled() {
  try {return localStorage.getItem(METRONOME_KEY)!=='false'} catch {return true}
}

function loadSong(simple=false): (ComposerEvent|null)[] {
  try {
    const savedBars=localStorage.getItem(simple?SIMPLE_BARS_KEY:BARS_KEY);
    const saved = savedBars??(simple?null:localStorage.getItem(NOTES_KEY));
    const items = saved ? JSON.parse(saved) : null;
    if (!Array.isArray(items) || !items.length || items.length>MAX_BARS*SLOTS_PER_BAR || items.length%SLOTS_PER_BAR!==0 || (simple&&items.length>SLOTS_PER_BAR)) return emptySong();
    const parsed: (ComposerEvent|null)[]=items.map(item => {
      if (item === null) return null;
      if (typeof item === 'number') {
        return {pitch:item,accidental:'natural',duration:'quarter',rest:false};
      }
      if (
        item && typeof item === 'object' &&
        (typeof item.pitch === 'number' || item.pitch === null) &&
        isAccidental(item.accidental) &&
        isDuration(item.duration) &&
        typeof item.rest === 'boolean'
      ) return {
        pitch:item.pitch,
        accidental:item.accidental,
        duration:item.rest && item.duration==='eighth'?'quarter':item.duration,
        rest:item.rest
      };
      return null;
    });
    if(simple)return [...parsed,...Array<null>(SLOTS_PER_BAR-parsed.length).fill(null)];
    const meter=loadTimeSignature();
    return savedBars?parsed:packBars(parsed,meter);
  } catch {
    // Keep a clean, editable song if saved browser data is invalid.
  }
  return emptySong();
}

function loadTempo() {
  try {
    const tempo = Number(localStorage.getItem(TEMPO_KEY));
    return Number.isFinite(tempo) && tempo >= 60 && tempo <= 140 ? tempo : 84;
  } catch {
    return 84;
  }
}

function loadVolume() {
  try {
    const saved=localStorage.getItem(VOLUME_KEY);
    const volume=saved===null?100:Number(saved);
    return Number.isFinite(volume)?Math.max(0,Math.min(100,volume)):100;
  } catch {
    return 100;
  }
}

function loadTimeSignature():TimeSignature {
  try {
    const saved=Number(localStorage.getItem(TIME_SIGNATURE_KEY));
    return saved===2||saved===3||saved===4?saved:4;
  } catch {
    return 4;
  }
}

function noteName(pitch:number) {
  const names:Record<number,string> = {0:'Do',2:'Re',4:'Mi',5:'Fa',7:'Sol',9:'La',11:'Si'};
  return names[((pitch%12)+12)%12] ?? 'Do';
}

function accidentalMark(accidental:Accidental) {
  return accidental === 'sharp' ? '♯' : accidental === 'flat' ? '♭' : '♮';
}

function eventName(event:ComposerEvent,t:Translate) {
  if (event.rest || event.pitch === null) return event.duration==='half'?t('halfRest'):t('quarterRest');
  return `${noteName(event.pitch)}${event.accidental === 'natural' ? '' : accidentalMark(event.accidental)}`;
}

function staffStep(pitch:number) {
  const diatonicLetter:Record<number,number> = {0:0,2:1,4:2,5:3,7:4,9:5,11:6};
  return (Math.floor(pitch/12)-1)*7 + (diatonicLetter[((pitch%12)+12)%12] ?? 0);
}

function createMelodyWav(song:(ComposerEvent|null)[],tempo:number,referenceA4:number,instrument:InstrumentMode,volume:number,timeSignature:TimeSignature,metronomeEnabled:boolean) {
  const sampleRate=22050;
  const volumeScale=volume/100;
  const beatFrames=Math.round(sampleRate*60/tempo);
  const countInFrames=beatFrames*timeSignature;
  const durations=song.map(item=>durationInBeats(item?.duration));
  const frameCounts=durations.map(beats=>Math.round(beatFrames*beats));
  const totalFrames=countInFrames+frameCounts.reduce((sum,count)=>sum+count,0);
  const buffer=new ArrayBuffer(44+totalFrames*2);
  const view=new DataView(buffer);
  const samples=new Float32Array(totalFrames);
  const writeText=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))};
  writeText(0,'RIFF');view.setUint32(4,36+totalFrames*2,true);writeText(8,'WAVE');writeText(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
  writeText(36,'data');view.setUint32(40,totalFrames*2,true);
  const songBeats=durations.reduce((sum,beats)=>sum+beats,0);
  const barCount=Math.max(1,Math.ceil(songBeats/timeSignature));
  for(const tick of audibleMetronomeTimeline(barCount,timeSignature,metronomeEnabled)){
    const clickOffset=tick.offsetBeats*beatFrames;
    const clickFrames=Math.min(Math.round(sampleRate*.055),beatFrames);
    const frequency=tick.accent?1320:920;
    const level=tick.accent ? 0.72 : 0.5;
    for(let frame=0;frame<clickFrames;frame++){
      const envelope=Math.exp(-frame/(sampleRate*.013))*Math.min(1,(clickFrames-frame)/(sampleRate*.004));
      samples[clickOffset+frame]+=Math.sin(2*Math.PI*frequency*frame/sampleRate)*envelope*level*volumeScale;
    }
  }
  let frameOffset=countInFrames;
  song.forEach((item,index)=>{
    const eventFrames=frameCounts[index];
    if(item&&!item.rest&&item.pitch!==null){
      const accidentalSemitones=item.accidental==='sharp'?1:item.accidental==='flat'?-1:0;
       const midi=toSoundingMidi(item.pitch+accidentalSemitones,instrument);
       const frequency=frequencyForMidi(midi,referenceA4);
      const soundingFrames=Math.floor(eventFrames*.9);
      const releaseFrames=Math.max(1,Math.round(sampleRate*.11));
      const attackFrames=Math.max(1,Math.round(sampleRate*.014));
      for(let frame=0;frame<soundingFrames;frame++){
        const time=frame/sampleRate,phase=2*Math.PI*frequency*time;
        const attack=Math.min(1,frame/attackFrames);
        const release=Math.min(1,(soundingFrames-frame)/releaseFrames);
        const tone=(Math.sin(phase)+.32*Math.sin(phase*2)+.14*Math.sin(phase*3)+.06*Math.sin(phase*4))/1.52;
        const sample=Math.tanh(tone*Math.min(attack,release)*2*volumeScale);
        samples[frameOffset+frame]+=sample;
      }
    }
    frameOffset+=eventFrames;
  });
  for(let frame=0;frame<totalFrames;frame++){
    view.setInt16(44+frame*2,Math.round(Math.max(-1,Math.min(1,samples[frame]))*32767),true);
  }
  return new Blob([buffer],{type:'audio/wav'});
}

function ComposerStaff({song,clef,timeSignature,t,selectedSlot,onSelectSlot,activeBar,activeBeat,metronomeEnabled,playing,onToggleMetronome}:{song:(ComposerEvent|null)[];clef:'bass'|'treble';timeSignature:TimeSignature;t:Translate;selectedSlot:number|null;onSelectSlot:(index:number)=>void;activeBar:number|null;activeBeat:number|null;metronomeEnabled:boolean;playing:boolean;onToggleMetronome:()=>void}) {
  const bottomMidi = clef === 'bass' ? 43 : 64;
  const bottomStep = staffStep(bottomMidi);
  const topStep = bottomStep + 8;
  const lines = [48,60,72,84,96];
  // The bass glyph's dots straddle the F line; the treble glyph's spiral centers on the G line.
  const clefLineY = clef === 'bass' ? lines[1]+6 : lines[2];
  const barStarts=Array.from({length:song.length/SLOTS_PER_BAR},(_,bar)=>bar*SLOTS_PER_BAR);
  return (
    <div className="composer-staves" aria-label={t(clef==='bass'?'bassStaffSong':'trebleStaffSong')}>
      <div className="composer-metronome-control" data-testid="composer-metronome-control">
        <strong>{t('metronome')}</strong>
        <button type="button" className={`composer-metronome-toggle ${metronomeEnabled?'enabled':''}`} aria-label={`${t('metronome')}: ${t(metronomeEnabled?'on':'off')}`} aria-pressed={metronomeEnabled} disabled={playing} onClick={onToggleMetronome} data-testid="button-toggle-composer-metronome">{t(metronomeEnabled?'on':'off')}</button>
      </div>
      {barStarts.map(start => (
        <svg key={start} className="composer-staff" viewBox="0 0 560 156" role="group" aria-label={t('composerBar',{number:start/SLOTS_PER_BAR+1})}>
          {lines.map(y=><line key={y} x1="24" y1={y} x2="544" y2={y} stroke="#817b91" strokeWidth="1.4"/>)}
          <text x="31" y={clefLineY} dominantBaseline="central" className="composer-clef">{clef === 'bass' ? '𝄢' : '𝄞'}</text>
          <text x="91" y="57" textAnchor="middle" className="composer-time-signature">{timeSignature}</text>
          <text x="91" y="81" textAnchor="middle" className="composer-time-signature">4</text>
          <text x="28" y="22" className="composer-staff-index">{t('composerBar',{number:start/SLOTS_PER_BAR+1})}</text>
          <line x1="540" y1="42" x2="540" y2="102" className="composer-barline"/>
          {Array.from({length:SLOTS_PER_BAR},(_,index)=>index).map(localIndex => {
            const index = start + localIndex;
            const item = song[index];
            const beat=song.slice(start,index).reduce((sum,note)=>sum+(note?durationInBeats(note.duration):0),0);
            const x = 138 + beat/timeSignature*370;
            if (!item) return null;
            if (item.rest || item.pitch === null) {
              return <g key={index} className={`composer-preview-note ${selectedSlot===index?'selected':''}`} role="button" tabIndex={0} aria-label={`${t('slot',{number:index+1})}, ${eventName(item,t)}`} aria-pressed={selectedSlot===index} data-testid={`composer-preview-note-${index}`} onClick={()=>onSelectSlot(index)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelectSlot(index);}}}>
                <text x={x} y="119" textAnchor="middle" className="composer-staff-index">{index+1}</text>
                {item.duration === 'half'
                  ? <rect x={x-8} y="68" width="16" height="7" rx="1" fill="#514b91"/>
                  : <path d={`M ${x+4} 48 L ${x-3} 65 L ${x+4} 71 L ${x-3} 87`} fill="none" stroke="#514b91" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>}
                <text x={x} y="36" textAnchor="middle" className="composer-staff-name">{item.duration==='half'?t('halfRestShort'):t('quarterRestShort')}</text>
              </g>;
            }
            const step = staffStep(item.pitch);
            const y = 96-(step-bottomStep)*6;
            const ledgerSteps:number[] = [];
            if (step > topStep) for(let ledger=topStep+2;ledger<=step;ledger+=2) ledgerSteps.push(ledger);
            if (step < bottomStep) for(let ledger=bottomStep-2;ledger>=step;ledger-=2) ledgerSteps.push(ledger);
            const label = `${noteName(item.pitch)}${item.accidental === 'natural' ? '' : accidentalMark(item.accidental)}`;
            return <g key={index} className={`composer-preview-note ${selectedSlot===index?'selected':''}`} role="button" tabIndex={0} aria-label={`${t('slot',{number:index+1})}, ${eventName(item,t)}`} aria-pressed={selectedSlot===index} data-testid={`composer-preview-note-${index}`} onClick={()=>onSelectSlot(index)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();onSelectSlot(index);}}}>
              <text x={x} y="119" textAnchor="middle" className="composer-staff-index">{index+1}</text>
              {ledgerSteps.map(ledger=><line key={ledger} x1={x-14} y1={96-(ledger-bottomStep)*6} x2={x+14} y2={96-(ledger-bottomStep)*6} stroke="#817b91" strokeWidth="1.3"/>)}
              {item.accidental !== 'natural' && <text x={x-19} y={y+5} textAnchor="middle" className="composer-accidental-mark">{accidentalMark(item.accidental)}</text>}
              <text x={x} y={Math.max(18,y-15)} textAnchor="middle" className="composer-staff-name">{label}</text>
              <ellipse cx={x} cy={y} rx="9" ry="6.2" transform={`rotate(-18 ${x} ${y})`} fill={item.duration === 'half' ? '#fff' : '#514b91'} stroke="#514b91" strokeWidth="2"/>
              {item.duration === 'half' && (step-bottomStep)%2===0 && <line x1={x-9} y1={y} x2={x+9} y2={y} stroke="#817b91" strokeWidth="1.4"/>}
              <line x1={x+8} y1={y} x2={x+8} y2={y-37} stroke="#514b91" strokeWidth="2"/>
              {item.duration==='eighth'&&<path d={`M ${x+8} ${y-37} C ${x+23} ${y-31} ${x+21} ${y-20} ${x+11} ${y-16} C ${x+17} ${y-24} ${x+16} ${y-28} ${x+8} ${y-31}`} fill="#514b91"/>}
            </g>;
          })}
          {metronomeEnabled&&<g className="composer-beat-row" aria-hidden="true">
            {Array.from({length:timeSignature},(_,beatIndex)=>{
              const beatX=138+beatIndex/timeSignature*370;
              const active=activeBar===start/SLOTS_PER_BAR&&activeBeat===beatIndex;
              return <g key={beatIndex} className={`composer-beat-marker ${active?'active':''}`} data-testid={`composer-beat-${start/SLOTS_PER_BAR}-${beatIndex}`} data-active={active}>
                <rect className="beat-cylinder" x={beatX-4} y="126" width="8" height="15" rx="4"/>
                <line className="beat-cylinder-shine" x1={beatX-1.5} y1="129" x2={beatX-1.5} y2="138"/>
                <text x={beatX} y="151" textAnchor="middle">{beatIndex+1}</text>
              </g>;
            })}
          </g>}
        </svg>
      ))}
    </div>
  );
}

export default function ComposerMode({
  mode='advanced',
  referenceA4,
  instrument,
  setInstrument,
  t,
  notify,
  onOpenFullComposer,
}:{
  mode?:'advanced'|'simple';
  referenceA4:number;
  instrument:InstrumentMode;
  setInstrument:(mode:InstrumentMode)=>void;
  t:Translate;
  notify:(message:string)=>void;
  onOpenFullComposer?:()=>void;
}) {
  const simpleMode=mode==='simple';
  const [song,setSong] = useState<(ComposerEvent|null)[]>(()=>loadSong(simpleMode));
  const [tempo,setTempo] = useState(loadTempo);
  const [volume,setVolume] = useState(loadVolume);
  const [timeSignature,setTimeSignature] = useState<TimeSignature>(loadTimeSignature);
  const activeTimeSignature:TimeSignature=simpleMode?4:timeSignature;
  const activeTempo=simpleMode?84:tempo;
  const activeVolume=simpleMode?100:volume;
  const [metronomeEnabled,setMetronomeEnabled] = useState(loadMetronomeEnabled);
  const [paletteOctave,setPaletteOctave] = useState(()=>instrument==='trombone'?3:4);
  const [selectedSlot,setSelectedSlot] = useState<number|null>(null);
  const [playing,setPlaying] = useState(false);
  const [playingSlot,setPlayingSlot] = useState<number|null>(null);
  const [activeBeatBar,setActiveBeatBar] = useState<number|null>(null);
  const [activeBeat,setActiveBeat] = useState<number|null>(null);
  const [showSaveMelodyForm,setShowSaveMelodyForm] = useState(false);
  const [newMelodyName,setNewMelodyName] = useState('');
  const [dragPreview,setDragPreview] = useState<{name:string;x:number;y:number}|null>(null);
  const [dropSlot,setDropSlot] = useState<number|null>(null);
  const dragRef = useRef<DragState|null>(null);
  const dragPointerYRef = useRef<number|null>(null);
  const autoScrollFrameRef = useRef<number|undefined>(undefined);
  const beatFrameRef = useRef<number|undefined>(undefined);
  const timerRef = useRef<number|undefined>(undefined);
  const audioRef = useRef<HTMLAudioElement|null>(null);
  const audioUrlRef = useRef<string|null>(null);
  const playSessionRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const notes = notePalette(paletteOctave);
  const octaves = instrument === 'trombone' ? [2,3,4,5] : [3,4,5,6];
  const clef = instrument === 'trombone' ? 'bass' : 'treble';
  const selected = selectedSlot === null ? null : song[selectedSlot];

  useEffect(()=>{try{localStorage.setItem(simpleMode?SIMPLE_BARS_KEY:BARS_KEY,JSON.stringify(song));}catch{/* Keep editing this session. */}},[simpleMode,song]);
  useEffect(()=>{try{localStorage.setItem(TEMPO_KEY,String(tempo));}catch{/* Keep tempo this session. */}},[tempo]);
  useEffect(()=>{try{localStorage.setItem(VOLUME_KEY,String(volume));}catch{/* Keep volume this session. */}},[volume]);
  useEffect(()=>{try{localStorage.setItem(TIME_SIGNATURE_KEY,String(timeSignature));}catch{/* Keep meter this session. */}},[timeSignature]);
  useEffect(()=>{try{localStorage.setItem(METRONOME_KEY,String(metronomeEnabled));}catch{/* Keep the setting this session. */}},[metronomeEnabled]);
  useEffect(()=>()=>{playSessionRef.current+=1;if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);if(autoScrollFrameRef.current!==undefined)window.cancelAnimationFrame(autoScrollFrameRef.current);if(beatFrameRef.current!==undefined)window.cancelAnimationFrame(beatFrameRef.current);audioRef.current?.pause();if(audioUrlRef.current)URL.revokeObjectURL(audioUrlRef.current);},[]);

  const clearAudio=useCallback(()=>{
    const audio=audioRef.current;
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
    audioRef.current=null;
    if(audioUrlRef.current){URL.revokeObjectURL(audioUrlRef.current);audioUrlRef.current=null;}
  },[]);

  const stop = useCallback(() => {
    playSessionRef.current += 1;
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = undefined;
    if(beatFrameRef.current!==undefined)window.cancelAnimationFrame(beatFrameRef.current);
    beatFrameRef.current=undefined;
    clearAudio();
    setPlaying(false);
    setPlayingSlot(null);
    setActiveBeatBar(null);
    setActiveBeat(null);
  },[clearAudio]);

  const beginDrag = (event:ReactPointerEvent<HTMLButtonElement>, draggedEvent:ComposerEvent, fromIndex:number|null) => {
    if (event.button !== 0) return;
    event.preventDefault();
    dragRef.current = {pointerId:event.pointerId,event:draggedEvent,fromIndex,startX:event.clientX,startY:event.clientY,active:false};
    try {event.currentTarget.setPointerCapture(event.pointerId);} catch {/* Pointer events still finish on the source button. */}
  };

  const moveDrag = (event:ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>7) drag.active = true;
    if (!drag.active) return;
    event.preventDefault();
    dragPointerYRef.current=event.clientY;
    if(autoScrollFrameRef.current===undefined){
      const scrollNearEdge=()=>{
        const y=dragPointerYRef.current;
        if(y===null||y>=68&&y<=window.innerHeight-68){autoScrollFrameRef.current=undefined;return;}
        window.scrollBy(0,y<68?-12:12);
        autoScrollFrameRef.current=window.requestAnimationFrame(scrollNearEdge);
      };
      if(event.clientY<68||event.clientY>window.innerHeight-68)autoScrollFrameRef.current=window.requestAnimationFrame(scrollNearEdge);
    }
      setDragPreview({name:eventName(drag.event,t),x:event.clientX,y:event.clientY});
    const hit = document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-composer-slot]');
    setDropSlot(hit ? Number(hit.dataset.composerSlot) : null);
  };

  const finishDrag = (event:ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const hit = document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-composer-slot]');
    const index = hit ? Number(hit.dataset.composerSlot) : null;
    dragRef.current = null;
    dragPointerYRef.current=null;
    if(autoScrollFrameRef.current!==undefined){window.cancelAnimationFrame(autoScrollFrameRef.current);autoScrollFrameRef.current=undefined;}
    if (drag.active && index !== null && index >= 0 && index < song.length) {
      const candidate=[...song];
      if(drag.fromIndex===null)candidate[index]=drag.event;
      else [candidate[index],candidate[drag.fromIndex]]=[candidate[drag.fromIndex],candidate[index]];
      const fits=Array.from({length:candidate.length/SLOTS_PER_BAR},(_,bar)=>usedBeats(candidate.slice(bar*SLOTS_PER_BAR,(bar+1)*SLOTS_PER_BAR))<=activeTimeSignature).every(Boolean);
      if(!fits){notify(t('composerBarFull'));setDragPreview(null);setDropSlot(null);return;}
      stop();
      if (drag.fromIndex === null) {
        setSong(current=>current.map((item,slot)=>slot===index?drag.event:item));
      } else if (drag.fromIndex !== index) {
        setSong(current=>{
          const next=[...current];
          [next[index],next[drag.fromIndex as number]]=[next[drag.fromIndex as number],next[index]];
          return next;
        });
      }
      setSelectedSlot(index);
      suppressClickUntilRef.current=performance.now()+350;
    } else if (!drag.active && drag.fromIndex !== null) {
      setSelectedSlot(drag.fromIndex);
    }
    setDragPreview(null);
    setDropSlot(null);
  };

  const cancelDrag = () => {dragRef.current=null;dragPointerYRef.current=null;if(autoScrollFrameRef.current!==undefined){window.cancelAnimationFrame(autoScrollFrameRef.current);autoScrollFrameRef.current=undefined;}setDragPreview(null);setDropSlot(null);};

  const play = () => {
    if (playing) {stop();return;}
    if (!song.some(item=>item && !item.rest && item.pitch !== null)) {
      notify(t('addNoteBeforePlaying'));
      return;
    }
    const session=++playSessionRef.current;
    const simpleEvents=song.slice(0,4).flatMap((item,index)=>item?[{item,index}]:[]);
    const simpleBarCount=Math.max(1,Math.ceil(usedBeats(simpleEvents.map(({item})=>item))/activeTimeSignature));
    const steps=simpleMode
      ? simpleEvents.map(({item,index})=>({item,index}))
      : playbackSteps(song,activeTimeSignature);
    const beatTimeline=metronomeTimeline(simpleMode?simpleBarCount:song.length/SLOTS_PER_BAR,activeTimeSignature);
    const millisecondsPerBeat=60000/activeTempo;
    let index=0;
    const playNext=()=>{
      if (session!==playSessionRef.current) return;
      if (index>=steps.length) {
        timerRef.current=undefined;
        return;
      }
      const step=steps[index++];
      const currentIndex=step.index;
      const item=step.item;
      const duration=durationInBeats(item?.duration);
      setPlayingSlot(currentIndex);
      timerRef.current=window.setTimeout(playNext,millisecondsPerBeat*duration);
    };
    try {
      const audioUrl=URL.createObjectURL(createMelodyWav(steps.map(step=>step.item),activeTempo,referenceA4,instrument,activeVolume,activeTimeSignature,metronomeEnabled));
      const audio=new Audio();
      audio.preload='auto';
      audio.src=audioUrl;
      audioRef.current=audio;
      audioUrlRef.current=audioUrl;
      audio.onended=()=>{
        if(session!==playSessionRef.current)return;
        const soundingNotes=song.filter(item=>item&&!item.rest&&item.pitch!==null).length;
        const soundingBars=simpleMode
          ? Math.max(1,Math.ceil(usedBeats(song.slice(0,4))/activeTimeSignature))
          : new Set(song.flatMap((item,index)=>item&&!item.rest&&item.pitch!==null?[Math.floor(index/SLOTS_PER_BAR)]:[])).size;
        recordReward({kind:'melody',notes:soundingNotes,bars:soundingBars});
        if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);
        timerRef.current=undefined;
        if(beatFrameRef.current!==undefined)window.cancelAnimationFrame(beatFrameRef.current);
        beatFrameRef.current=undefined;
        setPlaying(false);
        setPlayingSlot(null);
        setActiveBeatBar(null);
        setActiveBeat(null);
        clearAudio();
      };
      audio.onerror=()=>{
        if(session!==playSessionRef.current)return;
        if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);
        timerRef.current=undefined;
        if(beatFrameRef.current!==undefined)window.cancelAnimationFrame(beatFrameRef.current);
        beatFrameRef.current=undefined;
        setPlaying(false);
        setPlayingSlot(null);
        setActiveBeatBar(null);
        setActiveBeat(null);
        clearAudio();
        notify(t('soundStartFailed'));
      };
      const playRequest=audio.play();
      setPlaying(true);
      void playRequest.then(()=>{
        if(session!==playSessionRef.current)return;
        timerRef.current=window.setTimeout(playNext,millisecondsPerBeat*activeTimeSignature);
        let lastBeatIndex=-1;
        const updateBeat=()=>{
          if(session!==playSessionRef.current||audio.paused||audio.ended)return;
          const beatIndex=Math.min(beatTimeline.length-1,Math.floor(audio.currentTime/(60/activeTempo)));
          if(beatIndex>=0&&beatIndex!==lastBeatIndex){
            const tick=beatTimeline[beatIndex];
            setActiveBeatBar(tick.bar);
            setActiveBeat(tick.beat);
            lastBeatIndex=beatIndex;
          }
          beatFrameRef.current=window.requestAnimationFrame(updateBeat);
        };
        updateBeat();
      }).catch(()=>{
        if(session!==playSessionRef.current)return;
        if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);
        timerRef.current=undefined;
        if(beatFrameRef.current!==undefined)window.cancelAnimationFrame(beatFrameRef.current);
        beatFrameRef.current=undefined;
        setPlaying(false);
        setPlayingSlot(null);
        setActiveBeatBar(null);
        setActiveBeat(null);
        clearAudio();
        notify(t('soundStartFailed'));
      });
    } catch {
      if(session!==playSessionRef.current)return;
      if(beatFrameRef.current!==undefined)window.cancelAnimationFrame(beatFrameRef.current);
      beatFrameRef.current=undefined;
      setPlaying(false);
      setPlayingSlot(null);
      setActiveBeatBar(null);
      setActiveBeat(null);
      clearAudio();
      notify(t('soundStartFailed'));
    }
  };

  const addPaletteEvent=(pitch:number):ComposerEvent=>({pitch,accidental:'natural',duration:'quarter',rest:false});
  const addRestEvent=(duration:Duration):ComposerEvent=>({pitch:null,accidental:'natural',duration,rest:true});
  const updateSelected=(change:Partial<ComposerEvent>)=>{
    if(selectedSlot===null)return;
    const start=Math.floor(selectedSlot/SLOTS_PER_BAR)*SLOTS_PER_BAR;
    const candidate=song.slice(start,start+SLOTS_PER_BAR).map((item,index)=>start+index===selectedSlot&&item?{...item,...change}:item);
    if(usedBeats(candidate)>activeTimeSignature){notify(t('composerBarFull'));return;}
    stop();
    setSong(current=>current.map((item,index)=>index===selectedSlot&&item?{...item,...change}:item));
  };
  const removeSelected=()=>{
    if(selectedSlot===null||!song[selectedSlot])return;
    stop();setSong(current=>current.map((item,index)=>index===selectedSlot?null:item));
    setSelectedSlot(null);
  };
  const changeMeter=(meter:TimeSignature)=>{
    // Reflow notes rather than dropping them when a shorter meter is selected.
    const packed=packBars(song,meter);
    if(packed.length>MAX_BARS*SLOTS_PER_BAR){notify(t('composerTooLong'));return;}
    stop();setSong(packed);setSelectedSlot(null);setTimeSignature(meter);
  };
  const saveCurrentMelody=(nameOverride?:string)=>{
    const name=(nameOverride??newMelodyName).trim();
    if(!name||!song.some(item=>item&&!item.rest))return;
    const saved:SavedMelody={
      id:crypto.randomUUID(),
      name,
      song:simpleMode?packBars(song.slice(0,4).filter((item):item is ComposerEvent=>item!==null),4):[...song],
      tempo:activeTempo,
      timeSignature:activeTimeSignature,
      instrument,
      savedAt:Date.now(),
    };
    const next=[saved,...loadSavedMelodies()];
    if(!persistSavedMelodies(next)){notify(t('savedMelodyStorageFailed'));return;}
    setShowSaveMelodyForm(false);
    setNewMelodyName('');
    notify(t('melodySaved'));
  };
  const loadSavedMelodyById=useCallback((id:string)=>{
    const saved=loadSavedMelodies().find(item=>item.id===id);
    if(!saved)return;
    const savedEvents=saved.song.filter((item):item is ComposerEvent=>item!==null);
    if(simpleMode&&(
      savedEvents.length>4||
      saved.timeSignature!==4||
      savedEvents.some(item=>item.rest||item.pitch===null)
    )){
      notify(t('simpleLoadInFullComposer'));
      return;
    }
    if((!simpleMode||song.some(item=>item!==null))&&!window.confirm(t('confirmLoadMelody')))return;
    stop();
    setSong(simpleMode
      ? [...savedEvents,...Array<null>(SLOTS_PER_BAR-savedEvents.length).fill(null)]
      : [...saved.song]);
    setTempo(saved.tempo);
    if(!simpleMode)setTimeSignature(saved.timeSignature);
    setInstrument(saved.instrument);
    setPaletteOctave(saved.instrument==='trombone'?3:4);
    setSelectedSlot(null);
  },[notify,setInstrument,simpleMode,song,stop,t]);
  useEffect(()=>{
    const handleLoad=(event:Event)=>{
      const id=(event as CustomEvent<{id?:string}>).detail?.id;
      if(id)loadSavedMelodyById(id);
    };
    window.addEventListener('composer-load-saved-melody',handleLoad);
    return ()=>window.removeEventListener('composer-load-saved-melody',handleLoad);
  },[loadSavedMelodyById]);

  const addSimpleNote=(pitch:number)=>{
    const index=song.slice(0,4).findIndex(item=>item===null);
    if(index<0){notify(t('simpleSongFull'));return;}
    stop();
    setSong(current=>current.map((item,slot)=>slot===index?addPaletteEvent(pitch):item));
    setSelectedSlot(null);
  };
  const updateSimpleSelected=(change:Partial<ComposerEvent>)=>{
    if(selectedSlot===null||!song[selectedSlot])return;
    stop();
    setSong(current=>current.map((item,index)=>index===selectedSlot&&item?{...item,...change}:item));
  };
  const selectSimpleNote=(index:number)=>{
    if(song[index])setSelectedSlot(current=>current===index?null:index);
  };
  const changeSimpleDuration=(duration:Duration)=>{
    if(selectedSlot===null||!song[selectedSlot])return;
    updateSimpleSelected({duration});
  };
  const changeSimpleOctave=(direction:-1|1)=>{
    if(selectedSlot===null)return;
    const item=song[selectedSlot];
    if(!item||item.rest||item.pitch===null)return;
    const minOctave=instrument==='trombone'?2:3;
    const maxOctave=instrument==='trombone'?5:6;
    const currentOctave=Math.floor(item.pitch/12)-1;
    const nextOctave=currentOctave+direction;
    if(nextOctave<minOctave||nextOctave>maxOctave)return;
    updateSimpleSelected({pitch:item.pitch+direction*12});
  };
  const changeSimpleAccidental=(accidental:Accidental)=>{
    updateSimpleSelected({accidental});
  };
  const changeSimplePitch=(pitch:number)=>{
    if(selectedSlot===null)return;
    const current=song[selectedSlot];
    if(!current||current.rest||current.pitch===null)return;
    const currentOctave=Math.floor(current.pitch/12)-1;
    const choiceOctave=Math.floor(pitch/12)-1;
    updateSimpleSelected({pitch:pitch+(currentOctave-choiceOctave)*12});
  };
  const undoSimpleNote=()=>{
    const index=song.slice(0,4).map((item,slot)=>item?slot:-1).filter(slot=>slot>=0).at(-1);
    if(index===undefined)return;
    stop();
    setSong(current=>current.map((item,slot)=>slot===index?null:item));
  };
  const saveSimpleMelody=()=>saveCurrentMelody(t('simpleMelodyName',{number:loadSavedMelodies().length+1}));

  if(simpleMode){
    return <SimpleComposerView
      t={t}
      beats={song.slice(0,4).map((item,index)=>{
        const pitch=item&&!item.rest&&item.pitch!==null?item.pitch:null;
        const octave=pitch===null?null:Math.floor(pitch/12)-1;
        const minOctave=instrument==='trombone'?2:3;
        const maxOctave=instrument==='trombone'?5:6;
        return {
          label:pitch===null?null:`${noteName(pitch)}${item?.accidental==='sharp'?'♯':item?.accidental==='flat'?'♭':''}`,
          color:pitch===null?0:NOTE_COLOR_BY_PC[((pitch%12)+12)%12]??0,
          playing:playingSlot===index,
          selected:selectedSlot===index,
          pitch,
          duration:item?.duration??null,
          accidental:item?.accidental??'natural',
          octave,
          canLower:octave!==null&&octave>minOctave,
          canHigher:octave!==null&&octave<maxOctave,
        };
      })}
      choices={notes.slice(0,4).map(({pitch,name,color})=>({pitch,label:name,color}))}
      playing={playing}
      canSave={song.some(item=>item&&!item.rest&&item.pitch!==null)}
      onSelectBeat={selectSimpleNote}
      onChooseNote={addSimpleNote}
      onChangePitch={changeSimplePitch}
      onChangeDuration={changeSimpleDuration}
      onChangeOctave={changeSimpleOctave}
      onChangeAccidental={changeSimpleAccidental}
      onUndo={undoSimpleNote}
      onPlay={play}
      onSave={saveSimpleMelody}
      onOpenFullComposer={onOpenFullComposer??(()=>undefined)}
    />;
  }

  return (
    <div className="composer-page page-wrap">
      <section className="composer-card card card-pad">
        <div className="composer-heading">
          <div className="composer-icon"><Music2 size={22}/></div>
          <div><h1>{t('buildTune')}</h1><p>{t('composerHint')}</p></div>
        </div>

        <div className="composer-instrument">
          <label htmlFor="composer-instrument">{t('instrumentAndClef')}</label>
          <select id="composer-instrument" value={instrument} onChange={event=>{const next=event.target.value as InstrumentMode;stop();setInstrument(next);setPaletteOctave(next==='trombone'?3:4);}} data-testid="select-composer-instrument">
            <option value="trombone">{t('tromboneBass')}</option>
            <option value="trumpet">{t('trumpetBbTreble')}</option>
            <option value="euphonium">{t('euphoniumBbTreble')}</option>
            <option value="horn">{t('frenchHornTreble')}</option>
            <option value="voice">{t('voiceInC')}</option>
          </select>
          <small>{instrument==='trombone'||instrument==='voice'?t('soundsAsWritten'):instrument==='trumpet'?t('trumpetSoundsLower'):instrument==='euphonium'?t('euphoniumSoundsLower'):t('hornSoundsLower')}</small>
        </div>

        <div className="composer-section-title"><strong>{t('yourStaff')}</strong><span>{t(clef==='bass'?'bassClef':'trebleClef')}</span></div>
        <div className="composer-bars-controls">
          <strong>{t('composerBarCount',{count:song.length/SLOTS_PER_BAR})}</strong>
          <button type="button" className="button" aria-label={t('composerAddBar')} title={t('composerAddBar')} disabled={song.length>=MAX_BARS*SLOTS_PER_BAR} onClick={()=>{stop();setSong(current=>[...current,...emptySong()])}} data-testid="button-add-bar"><Plus size={16}/><span>{t('composerAddBar')}</span></button>
          <button type="button" className="button" aria-label={t('composerRemoveBar')} title={t('composerRemoveBar')} disabled={song.length<=SLOTS_PER_BAR||song.slice(-SLOTS_PER_BAR).some(Boolean)} onClick={()=>{stop();setSong(current=>current.slice(0,-SLOTS_PER_BAR));setSelectedSlot(null)}} data-testid="button-remove-bar"><Minus size={16}/><span>{t('composerRemoveBar')}</span></button>
        </div>
        <ComposerStaff song={song} clef={clef} timeSignature={timeSignature} t={t} selectedSlot={selectedSlot} onSelectSlot={setSelectedSlot} activeBar={activeBeatBar} activeBeat={activeBeat} metronomeEnabled={metronomeEnabled} playing={playing} onToggleMetronome={()=>setMetronomeEnabled(enabled=>!enabled)}/>
        {selected&&<div className="composer-edit-panel" aria-label={t('editSelection',{item:eventName(selected,t)})}>
          <div className="composer-edit-heading"><strong>{t('editSlot',{number:Number(selectedSlot)+1})}</strong><span>{selected.rest?t('rest'):noteName(selected.pitch as number)}</span></div>
          {!selected.rest&&<div className="composer-edit-row"><span>{t('accidental')}</span><div className="composer-choice-group">
            {(['natural','sharp','flat'] as Accidental[]).map(accidental=><button key={accidental} type="button" className={selected.accidental===accidental?'active':''} aria-pressed={selected.accidental===accidental} onClick={()=>updateSelected({accidental})}>{accidentalMark(accidental)} <span>{t(accidental)}</span></button>)}
          </div></div>}
          {!selected.rest&&<div className="composer-edit-row"><span>{t('octave')}</span><div className="composer-choice-group">
            {octaves.map(octave=>{
              const currentOctave=Math.floor((selected.pitch as number)/12)-1;
              return <button key={octave} type="button" className={currentOctave===octave?'active':''} aria-pressed={currentOctave===octave} onClick={()=>updateSelected({pitch:(selected.pitch as number)+(octave-currentOctave)*12})}>C{octave}</button>;
            })}
          </div></div>}
          <div className="composer-edit-row"><span>{t(selected.rest?'restLength':'noteLength')}</span><div className="composer-choice-group">
            {((selected.rest?['quarter','half']:['eighth','quarter','half']) as Duration[]).map(duration=><button key={duration} type="button" className={selected.duration===duration?'active':''} aria-pressed={selected.duration===duration} data-testid={`button-composer-duration-${duration}`} onClick={()=>updateSelected({duration})}>{duration==='eighth'?'♪ ':duration==='quarter'?'♩ ':'𝅗𝅥 '}{t(duration)}</button>)}
          </div></div>
        </div>}

        <div className="composer-actions">
          <button type="button" className="button primary" aria-label={t(playing?'stop':'playTune')} onClick={play} data-testid="button-play-composer">{playing?<><Square size={16}/><span>{t('stop')}</span></>:<><Play size={17}/><span>{t('playTune')}</span></>}</button>
          <button type="button" className="button composer-save" aria-label={t('saveMelody')} title={t('saveMelody')} onClick={()=>{setNewMelodyName('');setShowSaveMelodyForm(true);}} disabled={!song.some(item=>item&&!item.rest)} data-testid="button-save-composer-melody"><Save size={16}/><span>{t('saveMelody')}</span></button>
          <button type="button" className="button composer-remove" aria-label={t('removeSelected')} title={t('removeSelected')} onClick={removeSelected} disabled={!selected} data-testid="button-remove-composer-note"><Trash2 size={16}/><span>{t('removeSelected')}</span></button>
        </div>
        {showSaveMelodyForm&&<form className="composer-save-form" onSubmit={event=>{event.preventDefault();saveCurrentMelody();}} data-testid="form-save-composer-melody">
          <label htmlFor="composer-melody-name">{t('melodyName')}</label>
          <input id="composer-melody-name" value={newMelodyName} onChange={event=>setNewMelodyName(event.target.value)} maxLength={48} autoFocus required/>
          <button type="submit" className="button primary"><Save size={15}/>{t('saveMelody')}</button>
          <button type="button" className="button" onClick={()=>setShowSaveMelodyForm(false)}>{t('cancel')}</button>
        </form>}
        <div className="composer-section-title"><strong>{t('yourSong')}</strong><span>{t('moveOrReplace')}</span></div>
        <div className="composer-bars" aria-label={t('yourSong')}>
        {Array.from({length:song.length/SLOTS_PER_BAR},(_,bar)=><section className="composer-bar" key={bar} aria-label={t('composerBar',{number:bar+1})}>
          <div className="composer-section-title"><strong>{t('composerBar',{number:bar+1})}</strong><span>{usedBeats(song.slice(bar*SLOTS_PER_BAR,(bar+1)*SLOTS_PER_BAR))} / {timeSignature}</span></div>
          <div className="composer-song-grid">
          {song.slice(bar*SLOTS_PER_BAR,(bar+1)*SLOTS_PER_BAR).map((item,localIndex)=>{
            const index=bar*SLOTS_PER_BAR+localIndex;
            return (
            <button
              key={index}
              type="button"
              className={`composer-slot ${item?`note-color-${item.pitch===null?0:NOTE_COLOR_BY_PC[((item.pitch%12)+12)%12]??0}`:'empty'} ${selectedSlot===index?'selected':''} ${playingSlot===index?'playing':''} ${dropSlot===index?'drop-target':''}`}
              data-composer-slot={index}
              aria-label={item?`${t('slot',{number:index+1})}, ${eventName(item,t)}`:t('emptySlot',{number:index+1})}
              onPointerDown={item?event=>beginDrag(event,item,index):undefined}
              onPointerMove={moveDrag}
              onPointerUp={finishDrag}
              onPointerCancel={cancelDrag}
              onClick={()=>{if(performance.now()>=suppressClickUntilRef.current)setSelectedSlot(index);}}
            >
              <small>{index+1}</small>
              <strong>{item?(item.rest?t('rest'):`${noteName(item.pitch as number)}${item.accidental==='natural'?'':accidentalMark(item.accidental)}`):t('drop')}</strong>
              {item&&<span className="composer-slot-duration">{item.duration==='half'?'½':item.duration==='eighth'?'⅛':'¼'}</span>}
            </button>
          )})}
          </div>
        </section>)}
        </div>

        <div className="composer-palette-heading"><strong>{t('pickNoteBlock')}</strong><span>{t('dragNoteToSpace')}</span></div>
        <div className="composer-octave-picker" role="group" aria-label={t('chooseOctaveForNewNotes')}>
          <strong>{t('noteOctave')}</strong>
          <div>{octaves.map(octave=><button key={octave} type="button" className={paletteOctave===octave?'active':''} aria-pressed={paletteOctave===octave} onClick={()=>setPaletteOctave(octave)} data-testid={`button-composer-octave-${octave}`}>C{octave}</button>)}</div>
        </div>
        <div className="composer-note-palette" aria-label={t('noteBlocks')}>
          {notes.map(note=>{
            const dragged=addPaletteEvent(note.pitch);
            return <button key={note.pitch} type="button" className={`composer-note-block note-color-${note.color}`} aria-label={t('dragNote',{note:note.name})} onPointerDown={event=>beginDrag(event,dragged,null)} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={cancelDrag}>{note.name}</button>;
          })}
        </div>

        <div className="composer-palette-heading"><strong>{t('addRest')}</strong><span>{t('dragRestToSpace')}</span></div>
        <div className="composer-rest-palette">
          {(['quarter','half'] as Duration[]).map(duration=>{
            const dragged=addRestEvent(duration);
            const restName=t(duration==='quarter'?'quarterRest':'halfRest');
            return <button key={duration} type="button" className="composer-rest-block" aria-label={t('dragRest',{rest:restName})} onPointerDown={event=>beginDrag(event,dragged,null)} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={cancelDrag}>
              <span className="composer-rest-symbol" aria-hidden="true"><svg viewBox="0 0 24 32">{duration==='quarter'?<path d="M16 2 8 14l8 5-8 11" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>:<path d="M3 10h18v9H3z" fill="currentColor"/>}</svg></span><strong>{restName}</strong>
            </button>;
          })}
        </div>

        <div className="composer-play-settings">
          <div className="composer-setting">
            <label htmlFor="composer-volume"><strong>{t('volume')}</strong><span>{volume}%</span></label>
            <input id="composer-volume" type="range" min="0" max="100" step="1" value={volume} onChange={event=>setVolume(Number(event.target.value))} aria-label={t('volume')} aria-valuetext={`${volume}%`} data-testid="slider-composer-volume"/>
          </div>
          <div className="composer-setting">
            <label htmlFor="composer-time-signature"><strong>{t('timeSignature')}</strong></label>
            <select id="composer-time-signature" value={timeSignature} onChange={event=>changeMeter(Number(event.target.value) as TimeSignature)} aria-label={t('timeSignature')} data-testid="select-composer-time-signature">
              <option value={2}>2/4</option><option value={3}>3/4</option><option value={4}>4/4</option>
            </select>
            <small>{t('countInInfo',{beats:timeSignature})}</small>
          </div>
        </div>

        <div className="composer-tempo">
          <label htmlFor="composer-tempo"><strong>{t('songSpeed')}</strong><span>{t('beatsPerMinute',{tempo})}</span></label>
          <input id="composer-tempo" type="range" min="60" max="140" step="1" value={tempo} onChange={event=>setTempo(Number(event.target.value))} aria-label={t('songSpeed')} data-testid="slider-composer-tempo"/>
        </div>
      </section>
      {dragPreview&&<div className="composer-drag-preview" style={{left:dragPreview.x,top:dragPreview.y}}>{dragPreview.name}</div>}
    </div>
  );
}
