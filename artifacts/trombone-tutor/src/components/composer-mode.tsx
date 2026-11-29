import { type ChangeEvent, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Music2, Play, ScanLine, Square, Trash2, X } from 'lucide-react';
import type { Translate, TranslationKey } from '@/lib/locales';
import { recognizeStaffMelody, type SheetScanResult } from '@/lib/sheet-music-scanner';
import { createMelodyWav, durationInBeats, type ComposerDuration as Duration, type ComposerEvent } from '@/lib/composer-audio';

type InstrumentMode = 'trombone'|'trumpet'|'euphonium'|'horn';
type Accidental = 'natural'|'sharp'|'flat';
type TimeSignature = 2|3|4;
type KeySignature = SheetScanResult['keySignature'];
type DragState = {
  pointerId:number;
  event:ComposerEvent;
  fromIndex:number|null;
  startX:number;
  startY:number;
  active:boolean;
};

const SLOT_COUNT = 16;
const NOTE_NAMES = ['Do','Re','Mi','Fa','Sol','La','Si','Do'];
const DEGREES = [0,2,4,5,7,9,11,12];
const NOTE_COLOR_BY_PC: Record<number,number> = {0:0,2:2,4:4,5:5,7:7,9:9,11:11};
const NOTES_KEY = 'trombone-composer-notes';
const TEMPO_KEY = 'trombone-composer-tempo';
const VOLUME_KEY = 'trombone-composer-volume';
const TIME_SIGNATURE_KEY = 'trombone-composer-time-signature';
const KEY_SIGNATURE_KEY = 'trombone-composer-key-signature';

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
  return value === 'eighth' || value === 'quarter' || value === 'half' || value === 'whole';
}

function loadSong(): (ComposerEvent|null)[] {
  try {
    const saved = localStorage.getItem(NOTES_KEY);
    const items = saved ? JSON.parse(saved) : null;
    if (!Array.isArray(items) || (items.length !== 8 && items.length !== SLOT_COUNT)) return emptySong();
    const loaded = items.map(item => {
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
    return [...loaded,...Array.from({length:SLOT_COUNT-loaded.length},()=>null)];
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

function keyFromNumber(value:number):KeySignature {
  return { accidental:value<0?'flat':value>0?'sharp':'natural', count:Math.min(7,Math.abs(value)) };
}

function keyNumber(key:KeySignature) {
  return key.count*(key.accidental==='flat'?-1:1);
}

function loadKeySignature():KeySignature {
  try {
    const value=Number(localStorage.getItem(KEY_SIGNATURE_KEY));
    if(Number.isInteger(value)&&Math.abs(value)<=7)return keyFromNumber(value);
  } catch {/* Keep the default when browser storage is unavailable. */}
  return keyFromNumber(0);
}

function keyAccidental(pitch:number,key:KeySignature):Accidental {
  const order=key.accidental==='flat'?[11,4,9,2,7,0,5]:[5,0,7,2,9,4,11];
  return key.count&&order.slice(0,key.count).includes(((pitch%12)+12)%12)?key.accidental:'natural';
}

function replaceKey<T extends ComposerEvent>(events:(T|null)[],previous:KeySignature,next:KeySignature):(T|null)[] {
  return events.map(item=>item&&!item.rest&&item.pitch!==null&&item.accidental===keyAccidental(item.pitch,previous)
    ?{...item,accidental:keyAccidental(item.pitch,next)}:item);
}

function noteName(pitch:number) {
  const names:Record<number,string> = {0:'Do',2:'Re',4:'Mi',5:'Fa',7:'Sol',9:'La',11:'Si'};
  return names[((pitch%12)+12)%12] ?? 'Do';
}

function accidentalMark(accidental:Accidental) {
  return accidental === 'sharp' ? '♯' : accidental === 'flat' ? '♭' : '♮';
}

function keySignatureName(key:SheetScanResult['keySignature']) {
  if (!key.count || key.accidental==='natural') return '—';
  const order=key.accidental==='flat'?[11,4,9,2,7,0,5]:[5,0,7,2,9,4,11];
  const names:Record<number,string>={0:'Do',2:'Re',4:'Mi',5:'Fa',7:'Sol',9:'La',11:'Si'};
  return order.slice(0,key.count).map(pitchClass=>`${names[pitchClass]}${accidentalMark(key.accidental)}`).join(', ');
}

function eventName(event:ComposerEvent,t:Translate) {
  if (event.rest || event.pitch === null) return t(event.duration==='whole'?'wholeRest':event.duration==='half'?'halfRest':'quarterRest');
  return `${noteName(event.pitch)}${event.accidental === 'natural' ? '' : accidentalMark(event.accidental)}`;
}

function staffStep(pitch:number) {
  const diatonicLetter:Record<number,number> = {0:0,2:1,4:2,5:3,7:4,9:5,11:6};
  return (Math.floor(pitch/12)-1)*7 + (diatonicLetter[((pitch%12)+12)%12] ?? 0);
}

function ComposerStaff({song,clef,timeSignature,keySignature,t}:{song:(ComposerEvent|null)[];clef:'bass'|'treble';timeSignature:TimeSignature;keySignature:KeySignature;t:Translate}) {
  const bottomMidi = clef === 'bass' ? 43 : 64;
  const bottomStep = staffStep(bottomMidi);
  const topStep = bottomStep + 8;
  const lines = [48,60,72,84,96];
  const keyOffset=keySignature.count*11;
  const keyRows=keySignature.accidental==='flat'?[72,54,78,60,84,66,90]:[48,66,42,60,78,54,72];
  const beatsBefore=(index:number)=>song.slice(0,index).reduce((beats,item)=>beats+durationInBeats(item?.duration),0);
  const accidentalBefore=(index:number,pitch:number):Accidental=>{
    let active=keyAccidental(pitch,keySignature);
    let beats=0;
    for(let previous=0;previous<index;previous++){
      if(beats%timeSignature===0)active=keyAccidental(pitch,keySignature);
      const item=song[previous];
      if(item&&!item.rest&&item.pitch===pitch)active=item.accidental;
      beats+=durationInBeats(item?.duration);
    }
    return beats%timeSignature===0?keyAccidental(pitch,keySignature):active;
  };
  return (
    <div className="composer-staves" aria-label={t(clef==='bass'?'bassStaffSong':'trebleStaffSong')}>
      {Array.from({length:Math.ceil(song.length/4)},(_,system)=>system*4).map(start => (
        <svg key={start} className="composer-staff" viewBox={`0 0 ${560+keyOffset} 132`} role="img" aria-label={t(clef==='bass'?'bassStaffMeasures':'trebleStaffMeasures',{first:start+1,last:Math.min(start+4,song.length)})}>
          {lines.map(y=><line key={y} x1="24" y1={y} x2={544+keyOffset} y2={y} stroke="#817b91" strokeWidth="1.4"/>)}
          <text x="31" y="88" className="composer-clef">{clef === 'bass' ? '𝄢' : '𝄞'}</text>
          {keyRows.slice(0,keySignature.count).map((y,index)=><text key={`key-${index}`} x={77+index*11} y={y+(clef==='bass'?12:0)+5} textAnchor="middle" className="composer-accidental-mark">{accidentalMark(keySignature.accidental)}</text>)}
          <text x={91+keyOffset} y="57" textAnchor="middle" className="composer-time-signature">{timeSignature}</text>
          <text x={91+keyOffset} y="81" textAnchor="middle" className="composer-time-signature">4</text>
          {Array.from({length:4},(_,localBoundary)=>localBoundary+1).map(localBoundary=>{
            const globalIndex=start+localBoundary;
            if(globalIndex>song.length||beatsBefore(globalIndex)%timeSignature!==0)return null;
            const x=158+keyOffset+localBoundary*96-48;
            return <line key={`bar-${localBoundary}`} x1={x} y1="42" x2={x} y2="102" className="composer-barline"/>;
          })}
          {[0,1,2,3].map(localIndex => {
            const index = start + localIndex;
            const item = song[index];
            const x = 158 + keyOffset + localIndex*96;
            if (!item) return <g key={index}><text x={x} y="119" textAnchor="middle" className="composer-staff-index">{index+1}</text><text x={x} y="79" textAnchor="middle" className="composer-staff-empty">·</text></g>;
            if (item.rest || item.pitch === null) {
              return <g key={index}>
                <text x={x} y="119" textAnchor="middle" className="composer-staff-index">{index+1}</text>
                {item.duration === 'whole'||item.duration === 'half'
                  ? <><line x1={x-13} x2={x+13} y1={item.duration==='whole'?60:72} y2={item.duration==='whole'?60:72} stroke="#817b91" strokeWidth="1.4"/><rect x={x-8} y={item.duration==='whole'?60:65} width="16" height="7" rx="1" fill="#514b91"/></>
                  : <path d={`M ${x+4} 48 L ${x-3} 65 L ${x+4} 71 L ${x-3} 87`} fill="none" stroke="#514b91" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>}
                <text x={x} y="36" textAnchor="middle" className="composer-staff-name">{t(item.duration==='whole'?'wholeRestShort':item.duration==='half'?'halfRestShort':'quarterRestShort')}</text>
              </g>;
            }
            const step = staffStep(item.pitch);
            const y = 96-(step-bottomStep)*6;
            const ledgerSteps:number[] = [];
            if (step > topStep) for(let ledger=topStep+2;ledger<=step;ledger+=2) ledgerSteps.push(ledger);
            if (step < bottomStep) for(let ledger=bottomStep-2;ledger>=step;ledger-=2) ledgerSteps.push(ledger);
            const label = `${noteName(item.pitch)}${item.accidental === 'natural' ? '' : accidentalMark(item.accidental)}`;
            return <g key={index}>
              <text x={x} y="119" textAnchor="middle" className="composer-staff-index">{index+1}</text>
              {ledgerSteps.map(ledger=><line key={ledger} x1={x-14} y1={96-(ledger-bottomStep)*6} x2={x+14} y2={96-(ledger-bottomStep)*6} stroke="#817b91" strokeWidth="1.3"/>)}
              {item.accidental !== accidentalBefore(index,item.pitch) && <text x={x-19} y={y+5} textAnchor="middle" className="composer-accidental-mark">{accidentalMark(item.accidental)}</text>}
              <text x={x} y={Math.max(18,y-15)} textAnchor="middle" className="composer-staff-name">{label}</text>
              <ellipse cx={x} cy={y} rx={item.duration==='whole'?10.5:9} ry="6.2" transform={`rotate(-18 ${x} ${y})`} fill={item.duration==='whole'||item.duration==='half'?'#fff':'#514b91'} stroke="#514b91" strokeWidth="2"/>
              {item.duration!=='whole'&&<line x1={x+8} y1={y} x2={x+8} y2={y-37} stroke="#514b91" strokeWidth="2"/>}
              {item.duration==='eighth'&&<path d={`M ${x+8} ${y-37} C ${x+23} ${y-31} ${x+21} ${y-20} ${x+11} ${y-16} C ${x+17} ${y-24} ${x+16} ${y-28} ${x+8} ${y-31}`} fill="#514b91"/>}
            </g>;
          })}
        </svg>
      ))}
    </div>
  );
}

export default function ComposerMode({
  referenceA4,
  instrument,
  setInstrument,
  t,
  notify,
}:{
  referenceA4:number;
  instrument:InstrumentMode;
  setInstrument:(mode:InstrumentMode)=>void;
  t:Translate;
  notify:(message:string)=>void;
}) {
  const [song,setSong] = useState<(ComposerEvent|null)[]>(loadSong);
  const [tempo,setTempo] = useState(loadTempo);
  const [volume,setVolume] = useState(loadVolume);
  const [timeSignature,setTimeSignature] = useState<TimeSignature>(loadTimeSignature);
  const [keySignature,setKeySignature] = useState<KeySignature>(loadKeySignature);
  const [paletteOctave,setPaletteOctave] = useState(()=>instrument==='trombone'?3:4);
  const [selectedSlot,setSelectedSlot] = useState<number|null>(null);
  const [playing,setPlaying] = useState(false);
  const [playingSlot,setPlayingSlot] = useState<number|null>(null);
  const [dragPreview,setDragPreview] = useState<{name:string;x:number;y:number}|null>(null);
  const [dropSlot,setDropSlot] = useState<number|null>(null);
  const [scanFile,setScanFile] = useState<File|null>(null);
  const [scanPreviewUrl,setScanPreviewUrl] = useState<string|null>(null);
  const [scanResult,setScanResult] = useState<SheetScanResult|null>(null);
  const [scanError,setScanError] = useState<TranslationKey|null>(null);
  const [scanNotice,setScanNotice] = useState<TranslationKey|null>(null);
  const [scanBusy,setScanBusy] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement|null>(null);
  const photoInputRef = useRef<HTMLInputElement|null>(null);
  const dragRef = useRef<DragState|null>(null);
  const dragPointerYRef = useRef<number|null>(null);
  const autoScrollFrameRef = useRef<number|undefined>(undefined);
  const timerRef = useRef<number|undefined>(undefined);
  const audioRef = useRef<HTMLAudioElement|null>(null);
  const audioUrlRef = useRef<string|null>(null);
  const playSessionRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const notes = notePalette(paletteOctave);
  const octaves = instrument === 'trombone' ? [2,3,4,5] : [3,4,5,6];
  const clef = instrument === 'trombone' ? 'bass' : 'treble';
  const selected = selectedSlot === null ? null : song[selectedSlot];

  useEffect(()=>{try{localStorage.setItem(NOTES_KEY,JSON.stringify(song));}catch{/* Keep editing this session. */}},[song]);
  useEffect(()=>{try{localStorage.setItem(TEMPO_KEY,String(tempo));}catch{/* Keep tempo this session. */}},[tempo]);
  useEffect(()=>{try{localStorage.setItem(VOLUME_KEY,String(volume));}catch{/* Keep volume this session. */}},[volume]);
  useEffect(()=>{try{localStorage.setItem(TIME_SIGNATURE_KEY,String(timeSignature));}catch{/* Keep meter this session. */}},[timeSignature]);
  useEffect(()=>{try{localStorage.setItem(KEY_SIGNATURE_KEY,String(keyNumber(keySignature)));}catch{/* Keep key this session. */}},[keySignature]);
  useEffect(()=>{
    if(!scanFile){setScanPreviewUrl(null);return;}
    const url=URL.createObjectURL(scanFile);
    setScanPreviewUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[scanFile]);
  useEffect(()=>()=>{playSessionRef.current+=1;if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);if(autoScrollFrameRef.current!==undefined)window.cancelAnimationFrame(autoScrollFrameRef.current);audioRef.current?.pause();if(audioUrlRef.current)URL.revokeObjectURL(audioUrlRef.current);},[]);

  const clearAudio=()=>{
    const audio=audioRef.current;
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
    audioRef.current=null;
    if(audioUrlRef.current){URL.revokeObjectURL(audioUrlRef.current);audioUrlRef.current=null;}
  };

  const stop = () => {
    playSessionRef.current += 1;
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = undefined;
    clearAudio();
    setPlaying(false);
    setPlayingSlot(null);
  };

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
    if (drag.active && index !== null && index >= 0 && index < SLOT_COUNT) {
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
    if (!song.some(item=>item!==null)) {
      notify(t('addNoteBeforePlaying'));
      return;
    }
    const lastFilledSlot=song.reduce((last,item,index)=>item?index:last,-1);
    const playbackSong=song.slice(0,lastFilledSlot+1);
    const session=++playSessionRef.current;
    const millisecondsPerBeat=60000/tempo;
    let index=0;
    const playNext=()=>{
      if (session!==playSessionRef.current) return;
      if (index>=playbackSong.length) {
        timerRef.current=undefined;
        return;
      }
      const currentIndex=index++;
      const item=playbackSong[currentIndex];
      const duration=durationInBeats(item?.duration);
      setPlayingSlot(currentIndex);
      timerRef.current=window.setTimeout(playNext,millisecondsPerBeat*duration);
    };
    try {
      const audioUrl=URL.createObjectURL(createMelodyWav(playbackSong,tempo,referenceA4,instrument,volume,timeSignature));
      const audio=new Audio();
      audio.preload='auto';
      audio.src=audioUrl;
      audioRef.current=audio;
      audioUrlRef.current=audioUrl;
      audio.onended=()=>{
        if(session!==playSessionRef.current)return;
        if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);
        timerRef.current=undefined;
        setPlaying(false);
        setPlayingSlot(null);
        clearAudio();
      };
      audio.onerror=()=>{
        if(session!==playSessionRef.current)return;
        if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);
        timerRef.current=undefined;
        setPlaying(false);
        setPlayingSlot(null);
        clearAudio();
        notify(t('soundStartFailed'));
      };
      const playRequest=audio.play();
      setPlaying(true);
      void playRequest.then(()=>{
        if(session===playSessionRef.current)timerRef.current=window.setTimeout(playNext,millisecondsPerBeat*timeSignature);
      }).catch(()=>{
        if(session!==playSessionRef.current)return;
        if(timerRef.current!==undefined)window.clearTimeout(timerRef.current);
        timerRef.current=undefined;
        setPlaying(false);
        setPlayingSlot(null);
        clearAudio();
        notify(t('soundStartFailed'));
      });
    } catch {
      if(session!==playSessionRef.current)return;
      setPlaying(false);
      setPlayingSlot(null);
      clearAudio();
      notify(t('soundStartFailed'));
    }
  };

  const addPaletteEvent=(pitch:number):ComposerEvent=>({pitch,accidental:keyAccidental(pitch,keySignature),duration:'quarter',rest:false});
  const addRestEvent=(duration:Duration):ComposerEvent=>({pitch:null,accidental:'natural',duration,rest:true});
  const updateSelected=(change:Partial<ComposerEvent>)=>{
    if(selectedSlot===null)return;
    setSong(current=>current.map((item,index)=>index===selectedSlot&&item?{...item,...change}:item));
  };
  const removeSelected=()=>{
    if(selectedSlot===null||!song[selectedSlot])return;
    setSong(current=>current.map((item,index)=>index===selectedSlot?null:item));
    setSelectedSlot(null);
  };
  const selectScanFile=(event:ChangeEvent<HTMLInputElement>)=>{
    const file=event.target.files?.[0]??null;
    event.target.value='';
    if(!file)return;
    setScanFile(file);
    setScanResult(null);
    setScanError(null);
    setScanNotice(null);
  };
  const scanImage=async()=>{
    if(!scanFile||scanBusy)return;
    setScanBusy(true);
    setScanResult(null);
    setScanError(null);
    setScanNotice(null);
    let temporaryUrl:string|null=null;
    try{
      temporaryUrl=URL.createObjectURL(scanFile);
      const image=await new Promise<HTMLImageElement>((resolve,reject)=>{
        const loadedImage=new Image();
        loadedImage.onload=()=>resolve(loadedImage);
        loadedImage.onerror=()=>reject(new Error('image-load-failed'));
        loadedImage.src=temporaryUrl as string;
      });
      const maxSide=1800;
      const scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const context=canvas.getContext('2d',{willReadFrequently:true});
      if(!context)throw new Error('canvas-unavailable');
      context.drawImage(image,0,0,canvas.width,canvas.height);
      // Let the scan status paint before starting pixel analysis on mobile.
      await new Promise(resolve=>window.setTimeout(resolve,0));
      const result=recognizeStaffMelody(context.getImageData(0,0,canvas.width,canvas.height),clef);
      setScanResult(result);
    }catch(error){
      setScanError(error instanceof Error&&error.message==='no-staff'?'scanNoStaff':'scanNoNotes');
    }finally{
      if(temporaryUrl)URL.revokeObjectURL(temporaryUrl);
      setScanBusy(false);
    }
  };
  const applyScannedNotes=()=>{
    if(!scanResult)return;
    stop();
    const imported:ComposerEvent[]=scanResult.events.map(item=>({
      pitch:item.pitch,
      accidental:item.accidental,
      duration:item.duration,
      rest:item.rest,
    }));
    setSong([...imported,...Array.from({length:SLOT_COUNT-imported.length},()=>null)]);
    setTimeSignature(scanResult.timeSignature);
    setKeySignature(scanResult.keySignature);
    setSelectedSlot(imported.length?0:null);
    setScanNotice('scanApplied');
    setScanResult(null);
    setScanError(null);
    setScanFile(null);
  };

  return (
    <div className="composer-page page-wrap">
      <section className="composer-card card card-pad">
        <div className="composer-heading">
          <div className="composer-icon"><Music2 size={22}/></div>
          <div><h1>{t('buildTune')}</h1><p>{t('composerHint')}</p></div>
        </div>

        <div className="composer-instrument">
          <label htmlFor="composer-instrument">{t('instrumentAndClef')}</label>
          <select id="composer-instrument" value={instrument} disabled={scanBusy} onChange={event=>{const next=event.target.value as InstrumentMode;stop();setInstrument(next);setPaletteOctave(next==='trombone'?3:4);setScanResult(null);setScanError(null);}} data-testid="select-composer-instrument">
            <option value="trombone">{t('tromboneBass')}</option>
            <option value="trumpet">{t('trumpetBbTreble')}</option>
            <option value="euphonium">{t('euphoniumBbTreble')}</option>
            <option value="horn">{t('frenchHornTreble')}</option>
          </select>
          <small>{instrument==='trombone'?t('soundsAsWritten'):instrument==='trumpet'?t('trumpetSoundsLower'):instrument==='euphonium'?t('euphoniumSoundsLower'):t('hornSoundsLower')}</small>
        </div>

        <section className="composer-scan-panel" aria-labelledby="composer-scan-title">
          <div className="composer-scan-heading">
            <div className="composer-scan-icon"><ScanLine size={20}/></div>
            <div>
              <h2 id="composer-scan-title">{t('scanSheetTitle')}</h2>
              <p>{t('scanSheetHint')}</p>
            </div>
          </div>
          <input ref={cameraInputRef} className="composer-scan-file-input" type="file" accept="image/*" capture="environment" onChange={selectScanFile} aria-label={t('takePhoto')} data-testid="input-scan-sheet-camera"/>
          <input ref={photoInputRef} className="composer-scan-file-input" type="file" accept="image/*" onChange={selectScanFile} aria-label={t('choosePhoto')} data-testid="input-scan-sheet-library"/>
          <div className="composer-scan-actions">
            <button type="button" className="composer-scan-button secondary" onClick={()=>cameraInputRef.current?.click()} disabled={scanBusy} data-testid="button-take-sheet-photo"><Camera size={17}/>{t('takePhoto')}</button>
            <button type="button" className="composer-scan-button secondary" onClick={()=>photoInputRef.current?.click()} disabled={scanBusy} data-testid="button-choose-sheet-photo"><ImagePlus size={17}/>{t('choosePhoto')}</button>
          </div>
          <p className="composer-scan-privacy">{t('scanPrivacy')}</p>
          {scanFile&&<div className="composer-scan-file-row">
            <span data-testid="text-scan-sheet-filename">{scanFile.name}</span>
            <button type="button" disabled={scanBusy} onClick={()=>{setScanFile(null);setScanResult(null);setScanError(null);setScanNotice(null);}} aria-label={t('scanRemovePhoto')} data-testid="button-remove-sheet-photo"><X size={16}/></button>
          </div>}
          {scanPreviewUrl&&<img className="composer-scan-preview" src={scanPreviewUrl} alt={t('scanPhotoPreview')} data-testid="img-sheet-scan-preview"/>}
          {scanFile&&<button type="button" className="composer-scan-button primary" onClick={scanImage} disabled={scanBusy} data-testid="button-scan-sheet-notes">
            <ScanLine size={18}/>{scanBusy?t('scanningNotes'):t('scanNotes')}
          </button>}
          <p className="composer-scan-caution">{t('scanAccuracyHint')}</p>
          {scanBusy&&<p className="composer-scan-status" role="status" data-testid="status-scanning-notes">{t('scanningNotes')}</p>}
          {scanError&&<p className="composer-scan-error" role="alert" data-testid="status-sheet-scan-error">{t(scanError)}</p>}
          {scanNotice&&<p className="composer-scan-success" role="status" data-testid="status-sheet-scan-success">{t(scanNotice)}</p>}
          {scanResult&&<div className="composer-scan-review" aria-live="polite" data-testid="panel-sheet-scan-review">
            <strong>{t('scanFoundNotes',{count:scanResult.events.length})}</strong>
            {scanResult.truncated&&<p>{t('scanTooMany',{count:scanResult.detectedCount})}</p>}
            {!scanResult.meterDetected&&<p>{t('scanMeterUncertain')}</p>}
            <div className="composer-scan-signatures">
              <label>{t('scanTimeSignature')}
                <select value={scanResult.timeSignature} onChange={event=>setScanResult({...scanResult,timeSignature:Number(event.target.value) as TimeSignature,meterDetected:true})} data-testid="select-scan-meter">
                  {[2,3,4].map(meter=><option key={meter} value={meter}>{meter}/4</option>)}
                </select>
              </label>
              <label>{t('scanKeySignature')}
                <select value={keyNumber(scanResult.keySignature)} onChange={event=>{
                  const nextKey=keyFromNumber(Number(event.target.value));
                  const events=replaceKey(scanResult.events,scanResult.keySignature,nextKey).filter((item):item is SheetScanResult['events'][number]=>item!==null);
                  setScanResult({...scanResult,events,keySignature:nextKey});
                }} data-testid="select-scan-key">
                  {Array.from({length:15},(_,index)=>index-7).map(key=><option key={key} value={key}>{key===0?t('noKeySignature'):keySignatureName(keyFromNumber(key))}</option>)}
                </select>
              </label>
            </div>
            <div className="composer-scan-notes" aria-label={t('scanRecognizedNotes')}>
              {scanResult.events.map((item,index)=><span key={`${item.pitch}-${index}`} data-testid={`chip-scanned-note-${index}`}>
                {item.rest?t(item.duration==='whole'?'wholeRestShort':item.duration==='half'?'halfRestShort':'quarterRestShort'):`${noteName(item.pitch as number)}${item.accidental==='natural'?'':accidentalMark(item.accidental)}${Math.floor((item.pitch as number)/12)-1}`}
                <small>{item.duration==='whole'?'𝅝':item.duration==='half'?'½':item.duration==='eighth'?'⅛':'¼'}</small>
              </span>)}
            </div>
            <p>{t('scanReplaceWarning')}</p>
            <div className="composer-scan-review-actions">
              <button type="button" className="composer-scan-button primary" onClick={applyScannedNotes} data-testid="button-use-scanned-notes"><Check size={17}/>{t('scanApply')}</button>
              <button type="button" className="composer-scan-button secondary" onClick={()=>{setScanResult(null);setScanError(null);}} data-testid="button-review-another-photo">{t('scanTryAgain')}</button>
            </div>
          </div>}
        </section>

        <div className="composer-section-title"><strong>{t('yourStaff')}</strong><span>{t(clef==='bass'?'bassClef':'trebleClef')}</span></div>
        <ComposerStaff song={song} clef={clef} timeSignature={timeSignature} keySignature={keySignature} t={t}/>

        <div className="composer-actions">
          <button type="button" className="button primary" onClick={play} data-testid="button-play-composer">{playing?<><Square size={16}/> {t('stop')}</>:<><Play size={17}/> {t('playTune')}</>}</button>
          <button type="button" className="button composer-remove" onClick={removeSelected} disabled={!selected} data-testid="button-remove-composer-note"><Trash2 size={16}/> {t('removeSelected')}</button>
        </div>

        <div className="composer-section-title"><strong>{t('yourSong')}</strong><span>{t('moveOrReplace')}</span></div>
        <div className="composer-song-grid" aria-label={t('yourSong')}>
          {song.map((item,index)=>(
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
              {item&&<span className="composer-slot-duration">{item.duration==='whole'?'1':item.duration==='half'?'½':item.duration==='eighth'?'⅛':'¼'}</span>}
            </button>
          ))}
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
          {(['quarter','half','whole'] as Duration[]).map(duration=>{
            const dragged=addRestEvent(duration);
            const restName=t(duration==='whole'?'wholeRest':duration==='quarter'?'quarterRest':'halfRest');
            return <button key={duration} type="button" className="composer-rest-block" aria-label={t('dragRest',{rest:restName})} onPointerDown={event=>beginDrag(event,dragged,null)} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={cancelDrag}>
              <span className="composer-rest-symbol" aria-hidden="true"><svg viewBox="0 0 24 32">{duration==='quarter'?<path d="M16 2 8 14l8 5-8 11" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>:<path d={duration==='whole'?'M3 8h18v9H3z':'M3 13h18v9H3z'} fill="currentColor"/>}</svg></span><strong>{restName}</strong>
            </button>;
          })}
        </div>

        {selected&&<div className="composer-edit-panel" aria-label={t('editSelection',{item:eventName(selected,t)})}>
          <div className="composer-edit-heading"><strong>{t('editSlot',{number:Number(selectedSlot)+1})}</strong><span>{selected.rest?t('rest'):noteName(selected.pitch as number)}</span></div>
          {!selected.rest&&<div className="composer-edit-row"><span>{t('noteNameLabel')}</span><div className="composer-choice-group">
            {NOTE_NAMES.slice(0,7).map((name,degree)=>{
              const currentOctave=Math.floor((selected.pitch as number)/12)-1;
              const currentDegree=DEGREES.slice(0,7).indexOf(((selected.pitch as number)%12+12)%12);
              return <button key={name} type="button" className={currentDegree===degree?'active':''} aria-pressed={currentDegree===degree} onClick={()=>updateSelected({pitch:pitchForDegree(degree,currentOctave)})} data-testid={`button-edit-composer-pitch-${degree}`}>{name}</button>;
            })}
          </div></div>}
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
             {((selected.rest?['quarter','half','whole']:['eighth','quarter','half','whole']) as Duration[]).map(duration=><button key={duration} type="button" className={selected.duration===duration?'active':''} aria-pressed={selected.duration===duration} onClick={()=>updateSelected({duration})}>{duration==='whole'?'𝅝 ':duration==='eighth'?'♪ ':duration==='quarter'?'♩ ':'𝅗𝅥 '}{t(duration)}</button>)}
          </div></div>
        </div>}

        <div className="composer-play-settings">
          <div className="composer-setting">
            <label htmlFor="composer-volume"><strong>{t('volume')}</strong><span>{volume}%</span></label>
            <input id="composer-volume" type="range" min="0" max="100" step="1" value={volume} onChange={event=>setVolume(Number(event.target.value))} aria-label={t('volume')} aria-valuetext={`${volume}%`} data-testid="slider-composer-volume"/>
          </div>
          <div className="composer-setting">
            <label htmlFor="composer-time-signature"><strong>{t('timeSignature')}</strong></label>
            <select id="composer-time-signature" value={timeSignature} onChange={event=>{stop();setTimeSignature(Number(event.target.value) as TimeSignature);}} aria-label={t('timeSignature')} data-testid="select-composer-time-signature">
              <option value={2}>2/4</option><option value={3}>3/4</option><option value={4}>4/4</option>
            </select>
            <small>{t('countInInfo',{beats:timeSignature})}</small>
          </div>
          <div className="composer-setting">
            <label htmlFor="composer-key-signature"><strong>{t('keySignature')}</strong></label>
            <select id="composer-key-signature" value={keyNumber(keySignature)} onChange={event=>{
              stop();
              const nextKey=keyFromNumber(Number(event.target.value));
              setSong(current=>replaceKey(current,keySignature,nextKey));
              setKeySignature(nextKey);
            }} data-testid="select-composer-key-signature">
              {Array.from({length:15},(_,index)=>index-7).map(key=><option key={key} value={key}>{key===0?t('noKeySignature'):keySignatureName(keyFromNumber(key))}</option>)}
            </select>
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
