import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Headphones, Mic, MicOff, Play, RotateCcw, Volume2 } from 'lucide-react';
import { autoCorrelate } from '@/lib/pitch-detection';
import type { Translate } from '@/lib/locales';

type InstrumentMode='trombone'|'trumpet'|'euphonium'|'horn';
type EchoNote={writtenMidi:number;soundingMidi:number;solfege:string};
type Phase='idle'|'playing'|'answering'|'complete'|'denied'|'unsupported'|'error';
const NOTES=['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
const KEY='trombone-echo-pitches';
const DEFAULT=[0,2,4,5,7];
const OFFSET:Record<InstrumentMode,number>={trombone:0,trumpet:2,euphonium:14,horn:7};

function loadPitches() {
  try {
    const value=JSON.parse(localStorage.getItem(KEY)||'null');
    if(Array.isArray(value)){
      const valid=value.filter((n):n is number=>Number.isInteger(n)&&n>=0&&n<12);
      return [...new Set(valid)];
    }
  } catch { /* Use the child-friendly starting set when storage is unavailable. */ }
  return DEFAULT;
}
function makePhrase(pcs:number[],length:number,instrument:InstrumentMode):EchoNote[] {
  const base=instrument==='trombone'?48:60;
  const phrase:EchoNote[]=[];
  for(let i=0;i<length;i++){
    const available=pcs.filter(pc=>pc!==phrase[i-1]?.writtenMidi%12);
    const pc=available[Math.floor(Math.random()*available.length)];
    const writtenMidi=base+pc;
    phrase.push({writtenMidi,soundingMidi:writtenMidi-OFFSET[instrument],solfege:NOTES[pc]});
  }
  return phrase;
}
function frequencyFor(midi:number,a4:number){return a4*Math.pow(2,(midi-69)/12)}

export default function EchoMode({instrument,referenceA4,t}:{instrument:InstrumentMode;referenceA4:number;t:Translate}) {
  const [allowed,setAllowed]=useState<number[]>(loadPitches);
  const [phrase,setPhrase]=useState<EchoNote[]>([]);
  const [length,setLength]=useState(2);
  const [progress,setProgress]=useState(0);
  const [phase,setPhase]=useState<Phase>('idle');
  const [playingIndex,setPlayingIndex]=useState(-1);
  const [status,setStatus]=useState('');
  const [detected,setDetected]=useState(false);
  const contextRef=useRef<AudioContext|null>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const rafRef=useRef(0);
  const timersRef=useRef<number[]>([]);
  const phraseRef=useRef<EchoNote[]>([]);
  const progressRef=useRef(0);
  const stableRef=useRef(0);
  const wrongRef=useRef(0);
  const releaseRef=useRef(0);
  const busyRef=useRef(false);
  const phaseRef=useRef(phase);phaseRef.current=phase;
  const a4Ref=useRef(referenceA4);a4Ref.current=referenceA4;
  const instrumentRef=useRef(instrument);instrumentRef.current=instrument;

  useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(allowed))}catch{/* Selection remains available for this session. */}},[allowed]);

  const clearTimers=useCallback(()=>{timersRef.current.forEach(window.clearTimeout);timersRef.current=[]},[]);
  const closeAudio=useCallback(()=>{
    cancelAnimationFrame(rafRef.current);clearTimers();
    streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null;
    const ctx=contextRef.current;contextRef.current=null;if(ctx)void ctx.close().catch(()=>{});
    setDetected(false);setPlayingIndex(-1);busyRef.current=false;
  },[clearTimers]);
  useEffect(()=>()=>closeAudio(),[closeAudio]);

  const playPhrase=useCallback(async(notes:EchoNote[],ctx:AudioContext)=>{
    clearTimers();busyRef.current=true;stableRef.current=0;wrongRef.current=0;releaseRef.current=0;setPhase('playing');setStatus(t('echoListenPrompt'));setProgress(0);progressRef.current=0;setPlayingIndex(-1);
    try {
      if(ctx.state!=='running')await ctx.resume();
      const gap=820, duration=.52;
      notes.forEach((note,index)=>{
        const timer=window.setTimeout(()=>{
          if(phaseRef.current!=='playing')return;
          setPlayingIndex(index);
          const oscillator=ctx.createOscillator(),gain=ctx.createGain();
          oscillator.type='triangle';oscillator.frequency.value=frequencyFor(note.soundingMidi,a4Ref.current);
          gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.18,ctx.currentTime+.035);
          gain.gain.setTargetAtTime(.0001,ctx.currentTime+duration*.65,.07);
          oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start();oscillator.stop(ctx.currentTime+duration);
          oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
        },index*gap);
        timersRef.current.push(timer);
      });
      timersRef.current.push(window.setTimeout(()=>{
        if(phaseRef.current==='playing'){setPlayingIndex(-1);setPhase('answering');setStatus(t('echoYourTurn'));busyRef.current=false}
      },notes.length*gap+260));
    }catch{setPhase('error');setStatus(t('echoSoundError'));busyRef.current=false}
  },[clearTimers,t]);

  const beginListening=async()=>{
    const Ctx=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!navigator.mediaDevices?.getUserMedia||!Ctx){setPhase('unsupported');setStatus(t('echoUnsupported'));return null}
    let ctx:AudioContext|undefined,stream:MediaStream|undefined;
    try{
      ctx=new Ctx({latencyHint:'interactive'});contextRef.current=ctx;
      await ctx.resume();
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      streamRef.current=stream;if(ctx.state!=='running')await ctx.resume();
       const source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser(),silentOutput=ctx.createGain();analyser.fftSize=4096;silentOutput.gain.value=0;source.connect(analyser);analyser.connect(silentOutput);silentOutput.connect(ctx.destination);
      const buffer=new Float32Array(analyser.fftSize);let last=0;
      const detect=(now:number)=>{
        if(now-last>75){
          last=now;analyser.getFloatTimeDomainData(buffer);
          const frequency=autoCorrelate(buffer,ctx!.sampleRate);
          if(frequency>0){
            setDetected(true);
            if(phaseRef.current==='answering'&&!busyRef.current){
              const note=phraseRef.current[progressRef.current];
              const midi=69+12*Math.log2(frequency/frequencyFor(69,a4Ref.current));
              const semitones=Math.abs(midi-note.soundingMidi);
              if(semitones<.35){
                stableRef.current++;
                 wrongRef.current=0;releaseRef.current=0;
                if(stableRef.current>=4){
                  busyRef.current=true;stableRef.current=0;
                  const next=progressRef.current+1;progressRef.current=next;setProgress(next);
                  setStatus(t('echoNoteHeard'));
                  const timeout=window.setTimeout(()=>{
                    busyRef.current=false;
                    if(next>=phraseRef.current.length){setPhase('complete');setStatus(t('echoSuccess'))}
                    else setStatus(t('echoKeepGoing'));
                  },350);timersRef.current.push(timeout);
                }
              }else{
                stableRef.current=0;releaseRef.current=0;
                if(semitones>.5){
                  wrongRef.current++;
                  if(wrongRef.current>=8){
                    wrongRef.current=0;busyRef.current=true;setStatus(t('echoWrongNote'));
                    const timeout=window.setTimeout(()=>{busyRef.current=false;setStatus(t('echoYourTurn'))},650);timersRef.current.push(timeout);
                  }
                }else wrongRef.current=0;
              }
            }
          }else{
            setDetected(false);
            if(phaseRef.current==='answering'){releaseRef.current++;if(releaseRef.current>2){stableRef.current=0;releaseRef.current=0;wrongRef.current=0}}
          }
        }
        rafRef.current=requestAnimationFrame(detect);
      };
      rafRef.current=requestAnimationFrame(detect);return ctx;
    }catch(error){
      stream?.getTracks().forEach(track=>track.stop());streamRef.current=null;ctx?.close().catch(()=>{});contextRef.current=null;
      const denied=(error as DOMException)?.name==='NotAllowedError'||(error as DOMException)?.name==='PermissionDeniedError';
      setPhase(denied?'denied':'error');setStatus(denied?t('echoPermissionDenied'):t('echoMicError'));return null;
    }
  };

  const start=async()=>{
    if(allowed.length<2){setPhase('idle');setStatus(t('echoNeedTwo'));return}
    const notes=makePhrase(allowed,2,instrument);phraseRef.current=notes;setPhrase(notes);setLength(2);setProgress(0);progressRef.current=0;
    const ctx=await beginListening();if(ctx)void playPhrase(notes,ctx);
  };
  const replay=()=>{if(contextRef.current&&phrase.length)void playPhrase(phrase,contextRef.current)};
   const retry=()=>{setProgress(0);progressRef.current=0;stableRef.current=0;wrongRef.current=0;releaseRef.current=0;if(contextRef.current){setPhase('answering');setStatus(t('echoTryAgain'));busyRef.current=false}};
  const nextRound=()=>{
    const nextLength=Math.min(5,length+1),notes=makePhrase(allowed,nextLength,instrument);
    setLength(nextLength);phraseRef.current=notes;setPhrase(notes);progressRef.current=0;setProgress(0);stableRef.current=0;
    if(contextRef.current)void playPhrase(notes,contextRef.current);
  };
   const stop=()=>{closeAudio();setPhrase([]);phraseRef.current=[];setLength(2);setProgress(0);progressRef.current=0;setPhase('idle');setStatus(t('echoStopped'))};
   const togglePitch=(pc:number)=>setAllowed(current=>current.includes(pc)?current.length<=2?current:current.filter(item=>item!==pc):[...current,pc].sort((a,b)=>a-b));
  const listening=['playing','answering','complete'].includes(phase);

  return <div className="page-wrap echo-page">
    <div className="page-head"><div><div className="eyebrow">{t('echoEyebrow')}</div><h1>{t('echoTitle')}</h1><p>{t('echoDescription')}</p></div></div>
    <div className="echo-layout">
      <section className="card echo-main">
        <div className="echo-orbit" aria-hidden="true"><span/><span/><span/><div><Headphones size={30}/></div></div>
        <div className="echo-roundline"><span>{t('echoRound')}</span><strong data-testid="value-echo-round">{phrase.length?length:2} / 5</strong></div>
        <h2>{phase==='complete'?t('echoSuccessTitle'):t('echoReadyTitle')}</h2>
        <p className="echo-status" role="status" data-testid="status-echo">{status||t('echoReadyHint')}</p>
        {phrase.length>0&&<div className="echo-progress" aria-label={t('echoProgress',{done:progress,total:phrase.length})} data-testid="echo-progress">
          {phrase.map((_,index)=><span key={index} className={`${index<progress?'done':''} ${index===playingIndex?'playing':''}`} data-testid={`echo-step-${index+1}`}>{index<progress?<Check size={15}/>:index+1}</span>)}
        </div>}
        {listening&&<div className={`echo-input-indicator ${detected?'sound':''}`} data-testid="status-echo-microphone"><span/><span>{detected?t('echoSoundDetected'):t('echoWaitingSound')}</span></div>}
        <div className="echo-actions">
          {phase==='idle'||phase==='denied'||phase==='unsupported'||phase==='error'
            ?<button className="button primary" onClick={()=>void start()} disabled={allowed.length<2} data-testid="button-echo-start"><Mic size={17}/>{phase==='idle'?t('echoStart'):t('echoTryMic')}</button>
            :<button className="button danger" onClick={stop} data-testid="button-echo-stop"><MicOff size={17}/>{t('echoStop')}</button>}
          {phrase.length>0&&contextRef.current&&<button className="button" onClick={replay} disabled={phase==='playing'} data-testid="button-echo-replay"><Volume2 size={17}/>{t('echoReplay')}</button>}
          {phrase.length>0&&contextRef.current&&<button className="button" onClick={retry} disabled={phase==='playing'} data-testid="button-echo-retry"><RotateCcw size={16}/>{t('echoRetry')}</button>}
          {phase==='complete'&&<button className="button primary" onClick={nextRound} disabled={length>=5} data-testid="button-echo-next"><Play size={17}/>{length>=5?t('echoMaxReached'):t('echoNextRound')}</button>}
        </div>
        <div className="echo-rule"><span>{t('echoNoButtons')}</span></div>
      </section>
      <aside className="card echo-settings">
        <div className="echo-settings-heading"><div><div className="eyebrow">{t('echoPitchSet')}</div><h2>{t('echoChooseNotes')}</h2></div><span className="echo-count" data-testid="value-echo-selected">{allowed.length}</span></div>
        <p>{t('echoChooseHint')}</p>
        <div className="echo-note-grid" role="group" aria-label={t('echoPitchSet')}>
           {NOTES.map((name,pc)=><button type="button" className={`echo-note ${allowed.includes(pc)?'selected':''}`} key={name} aria-pressed={allowed.includes(pc)} disabled={phase==='playing'||phase==='answering'||(allowed.includes(pc)&&allowed.length<=2)} onClick={()=>togglePitch(pc)} data-testid={`button-echo-pitch-${pc}`}>
            <span className="echo-note-dot"/><strong>{name}</strong>
          </button>)}
        </div>
        {allowed.length<2&&<div className="echo-warning" role="alert" data-testid="status-echo-selection">{t('echoNeedTwo')}</div>}
        <div className="echo-instrument-note"><span>{t('echoInstrument')}</span><strong>{instrument==='trombone'?t('tromboneBass'):instrument==='trumpet'?t('trumpetBbTreble'):instrument==='euphonium'?t('euphoniumBbTreble'):t('frenchHornTreble')}</strong><small>{instrument==='trombone'?t('soundsAsWritten'):instrument==='trumpet'?t('trumpetSoundsLower'):instrument==='euphonium'?t('euphoniumSoundsLower'):t('hornSoundsLower')}</small></div>
        <div className="echo-instrument-note"><span>{t('referenceTuning')}</span><strong>{referenceA4} Hz</strong></div>
      </aside>
    </div>
  </div>;
}
