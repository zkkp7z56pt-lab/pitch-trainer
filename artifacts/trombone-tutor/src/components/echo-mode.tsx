import {recordReward} from '@/hooks/use-rewards';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Headphones, Mic, MicOff, Play, RotateCcw, Volume2 } from 'lucide-react';
import { autoCorrelate } from '@/lib/pitch-detection';
import type { Translate } from '@/lib/locales';
import {AudioAttempt} from '@/lib/guided-practice';

type InstrumentMode='trombone'|'trumpet'|'euphonium'|'horn';
type NoteOption={enabled:boolean;octave:number};
type EchoPitch={pitchClass:number;octave:number};
type EchoNote={pitchClass:number;writtenMidi:number;soundingMidi:number;solfege:string};
type Phase='idle'|'playing'|'answering'|'complete'|'denied'|'unsupported'|'error';
const NOTES=['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
const NOTE_COLOR_BY_PC=[0,0,2,4,4,5,5,7,9,9,11,11];
const KEY='trombone-echo-pitches';
const DEFAULT=[0,2,4,5,7];
const OFFSET:Record<InstrumentMode,number>={trombone:0,trumpet:2,euphonium:14,horn:7};

function defaultOptions(instrument:InstrumentMode):NoteOption[] {
  const octave=instrument==='trombone'?3:4;
  return NOTES.map((_,pitchClass)=>({enabled:DEFAULT.includes(pitchClass),octave}));
}
function loadOptions(instrument:InstrumentMode):NoteOption[] {
  try {
    const value=JSON.parse(localStorage.getItem(KEY)||'null');
    if(Array.isArray(value)){
      const defaultOctave=instrument==='trombone'?3:4;
      if(value.every(item=>typeof item==='number')){
        const selected=new Set(value.filter((n):n is number=>Number.isInteger(n)&&n>=0&&n<12));
        return NOTES.map((_,pitchClass)=>({enabled:selected.has(pitchClass),octave:defaultOctave}));
      }
      return NOTES.map((_,pitchClass)=>{
        const saved=value[pitchClass] as Partial<NoteOption>|undefined;
        const savedOctave=saved?.octave;
        return {
          enabled:typeof saved?.enabled==='boolean'?saved.enabled:DEFAULT.includes(pitchClass),
          octave:typeof savedOctave==='number'&&Number.isInteger(savedOctave)&&savedOctave>=2&&savedOctave<=6?savedOctave:defaultOctave
        };
      });
    }
  } catch { /* Use the child-friendly starting set when storage is unavailable. */ }
  return defaultOptions(instrument);
}
function makePhrase(pitches:EchoPitch[],length:number,instrument:InstrumentMode):EchoNote[] {
  const phrase:EchoNote[]=[];
  for(let i=0;i<length;i++){
    const available=pitches.filter(note=>note.pitchClass!==phrase[i-1]?.pitchClass);
    const chosen=available[Math.floor(Math.random()*available.length)];
    const writtenMidi=12*(chosen.octave+1)+chosen.pitchClass;
    phrase.push({pitchClass:chosen.pitchClass,writtenMidi,soundingMidi:writtenMidi-OFFSET[instrument],solfege:NOTES[chosen.pitchClass]});
  }
  return phrase;
}
function frequencyFor(midi:number,a4:number){return a4*Math.pow(2,(midi-69)/12)}
function playCountClick(ctx:AudioContext){
  const oscillator=ctx.createOscillator(),gain=ctx.createGain();
  oscillator.type='sine';oscillator.frequency.value=1250;
  gain.gain.setValueAtTime(.0001,ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(.24,ctx.currentTime+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.075);
  oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start();oscillator.stop(ctx.currentTime+.08);
  oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
}

function EchoStaffNote({pitchClass,octave,clef}:{pitchClass:number;octave:number;clef:'bass'|'treble'}) {
  const letterByPitchClass=[0,0,1,2,2,3,3,4,5,5,6,6];
  const bottomStep=clef==='bass'?18:30;
  const step=octave*7+letterByPitchClass[pitchClass];
  const topStep=bottomStep+8;
  const yFor=(staffStep:number)=>57.6-(staffStep-bottomStep)*2.2;
  const lines=Array.from({length:5},(_,index)=>bottomStep+index*2);
  const ledgerSteps:number[]=[];
  if(step>topStep)for(let value=topStep+2;value<=step;value+=2)ledgerSteps.push(value);
  if(step<bottomStep)for(let value=bottomStep-2;value>=step;value-=2)ledgerSteps.push(value);
  const accidental=pitchClass===1||pitchClass===6?'♯':[3,8,10].includes(pitchClass)?'♭':'';
  return <svg className="echo-note-staff" viewBox="0 0 88 86" aria-hidden="true">
    {lines.map(line=><line key={line} x1="25" x2="82" y1={yFor(line)} y2={yFor(line)}/>)}
    {ledgerSteps.map(line=><line key={`ledger-${line}`} x1="47" x2="64" y1={yFor(line)} y2={yFor(line)}/>)}
    {accidental&&<text x="38" y={yFor(step)+3.5}>{accidental}</text>}
    <ellipse cx="56" cy={yFor(step)} rx="4.6" ry="3.2" transform={`rotate(-18 56 ${yFor(step)})`}/>
    <line x1="61" x2="61" y1={yFor(step)} y2={yFor(step)-21}/>
  </svg>;
}

export default function EchoMode({instrument,setInstrument,referenceA4,t,onGoalReached}:{instrument:InstrumentMode;setInstrument:(instrument:InstrumentMode)=>void;referenceA4:number;t:Translate;onGoalReached?:()=>void}) {
  const goalRef=useRef(onGoalReached);goalRef.current=onGoalReached;
  const audioAttempt=useRef(new AudioAttempt());
  const [noteOptions,setNoteOptions]=useState<NoteOption[]>(()=>loadOptions(instrument));
  const [phrase,setPhrase]=useState<EchoNote[]>([]);
  const [length,setLength]=useState(2);
  const [progress,setProgress]=useState(0);
  const [phase,setPhase]=useState<Phase>('idle');
  const [playingIndex,setPlayingIndex]=useState(-1);
  const [status,setStatus]=useState('');
  const [detected,setDetected]=useState(false);
  const [pitchCents,setPitchCents]=useState<number|null>(null);
  const [pitchCorrect,setPitchCorrect]=useState(false);
  const [tempo,setTempo]=useState(80);
  const contextRef=useRef<AudioContext|null>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const rafRef=useRef(0);
  const timersRef=useRef<number[]>([]);
  const phraseRef=useRef<EchoNote[]>([]);
  const progressRef=useRef(0);
  const rewardedRoundRef=useRef(false);
  const stableRef=useRef(0);
  const wrongRef=useRef(0);
  const releaseRef=useRef(0);
  const smoothedCentsRef=useRef<number|null>(null);
  const busyRef=useRef(false);
  const phaseRef=useRef(phase);phaseRef.current=phase;
  const a4Ref=useRef(referenceA4);a4Ref.current=referenceA4;

  const selectedNotes=noteOptions.flatMap((option,pitchClass)=>option.enabled?[{pitchClass,octave:option.octave}]:[]);
  const clef=instrument==='trombone'?'bass':'treble';
  const availableOctaves=instrument==='trombone'?[2,3,4,5]:[3,4,5];
  useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(noteOptions))}catch{/* Selection remains available for this session. */}},[noteOptions]);
  useEffect(()=>{
    const fallbackOctave=instrument==='trombone'?3:4;
    setNoteOptions(current=>{
      let changed=false;
      const next=current.map(option=>{
        if(availableOctaves.includes(option.octave))return option;
        changed=true;
        return {...option,octave:fallbackOctave};
      });
      return changed?next:current;
    });
  },[instrument]);

  const clearTimers=useCallback(()=>{timersRef.current.forEach(window.clearTimeout);timersRef.current=[]},[]);
  const closeAudio=useCallback(()=>{
    audioAttempt.current.cancel();phaseRef.current='idle';
    cancelAnimationFrame(rafRef.current);clearTimers();
    streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null;
    const ctx=contextRef.current;contextRef.current=null;if(ctx)void ctx.close().catch(()=>{});
    setDetected(false);setPitchCents(null);setPitchCorrect(false);smoothedCentsRef.current=null;setPlayingIndex(-1);busyRef.current=false;
  },[clearTimers]);
  useEffect(()=>()=>closeAudio(),[closeAudio]);

  const playPhrase=useCallback(async(notes:EchoNote[],ctx:AudioContext)=>{
    if(ctx!==contextRef.current||ctx.state==='closed')return;
    phaseRef.current='playing';
    clearTimers();rewardedRoundRef.current=false;busyRef.current=true;stableRef.current=0;wrongRef.current=0;releaseRef.current=0;smoothedCentsRef.current=null;setPitchCents(null);setPitchCorrect(false);setPhase('playing');setStatus(t('echoCountIn'));setProgress(0);progressRef.current=0;setPlayingIndex(-1);
    try {
      if(ctx.state!=='running')await ctx.resume();
      if(ctx!==contextRef.current)return;
      if(ctx.state!=='running')throw new Error('Audio context did not resume');
      const beatMs=Math.round(60000/tempo),clickGap=beatMs,melodyStart=clickGap*4,gap=beatMs,duration=Math.min(beatMs*.82,680)/1000;
      for(let index=0;index<4;index++){
        const timer=window.setTimeout(()=>{if(phaseRef.current==='playing')playCountClick(ctx)},index*clickGap);
        timersRef.current.push(timer);
      }
      notes.forEach((note,index)=>{
        const timer=window.setTimeout(()=>{
          if(phaseRef.current!=='playing')return;
          setPlayingIndex(index);
           const oscillator=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
           oscillator.type='sawtooth';oscillator.frequency.value=frequencyFor(note.soundingMidi,a4Ref.current);
           filter.type='lowpass';filter.frequency.value=850;filter.Q.value=.7;
           gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.72,ctx.currentTime+.035);
           gain.gain.setTargetAtTime(.0001,ctx.currentTime+duration*.65,.07);
           oscillator.connect(filter);filter.connect(gain);gain.connect(ctx.destination);oscillator.start();oscillator.stop(ctx.currentTime+duration);
           oscillator.onended=()=>{oscillator.disconnect();filter.disconnect();gain.disconnect()};
         },melodyStart+index*gap);
        timersRef.current.push(timer);
      });
      timersRef.current.push(window.setTimeout(()=>{
        if(phaseRef.current==='playing'){setPlayingIndex(-1);setPhase('answering');setStatus(t('echoYourTurn'));busyRef.current=false}
       },melodyStart+notes.length*gap+260));
    }catch{if(ctx===contextRef.current){setPhase('error');setStatus(t('echoSoundError'));busyRef.current=false}}
  },[clearTimers,t,tempo]);

  const beginListening=async()=>{
    if(contextRef.current)return null;
    const request=audioAttempt.current.begin();
    const Ctx=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!navigator.mediaDevices?.getUserMedia||!Ctx){setPhase('unsupported');setStatus(t('echoUnsupported'));return null}
    let ctx:AudioContext|undefined,stream:MediaStream|undefined;
    try{
      ctx=new Ctx({latencyHint:'interactive'});contextRef.current=ctx;
      await ctx.resume();
      if(!audioAttempt.current.isCurrent(request)){void ctx.close().catch(()=>{});return null}
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(!audioAttempt.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());void ctx.close().catch(()=>{});return null}
      streamRef.current=stream;if(ctx.state!=='running')await ctx.resume();
      if(!audioAttempt.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());void ctx.close().catch(()=>{});return null}
       const source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser(),silentOutput=ctx.createGain();analyser.fftSize=4096;silentOutput.gain.value=0;source.connect(analyser);analyser.connect(silentOutput);silentOutput.connect(ctx.destination);
      const buffer=new Float32Array(analyser.fftSize);let last=0;
      const detect=(now:number)=>{
        if(!audioAttempt.current.isCurrent(request))return;
        if(now-last>75){
          last=now;analyser.getFloatTimeDomainData(buffer);
          const frequency=autoCorrelate(buffer,ctx!.sampleRate);
          if(frequency>0){
            setDetected(true);
            if(phaseRef.current==='answering'&&!busyRef.current){
              const note=phraseRef.current[progressRef.current];
              const midi=69+12*Math.log2(frequency/frequencyFor(69,a4Ref.current));
              releaseRef.current=0;
              const cents=(midi-note.soundingMidi)*100;
              const smoothed=smoothedCentsRef.current===null?cents:smoothedCentsRef.current+(cents-smoothedCentsRef.current)*.15;
              smoothedCentsRef.current=smoothed;
              setPitchCents(smoothed);
              if(Math.abs(cents)<35){
                stableRef.current++;
                 wrongRef.current=0;releaseRef.current=0;
                if(stableRef.current>=4){
                  busyRef.current=true;stableRef.current=0;smoothedCentsRef.current=0;setPitchCents(0);setPitchCorrect(true);
                  const next=progressRef.current+1;progressRef.current=next;setProgress(next);
                  setStatus(t('echoNoteHeard'));
                  const timeout=window.setTimeout(()=>{
                    busyRef.current=false;
                    setPitchCorrect(false);setPitchCents(null);smoothedCentsRef.current=null;
                    if(next>=phraseRef.current.length){
                       phaseRef.current='complete';
                      if(!rewardedRoundRef.current){rewardedRoundRef.current=true;recordReward({kind:'echo',notes:phraseRef.current.length});goalRef.current?.()}
                      setPhase('complete');setStatus(t('echoSuccess'));
                    }
                    else setStatus(t('echoKeepGoing'));
                  },650);timersRef.current.push(timeout);
                }
              }else{
                setPitchCorrect(false);stableRef.current=0;releaseRef.current=0;
                if(Math.abs(cents)>50){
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
            if(phaseRef.current==='answering'){releaseRef.current++;if(releaseRef.current>3){setPitchCents(null);setPitchCorrect(false);smoothedCentsRef.current=null;stableRef.current=0;releaseRef.current=0;wrongRef.current=0}}
          }
        }
        rafRef.current=requestAnimationFrame(detect);
      };
      rafRef.current=requestAnimationFrame(detect);return ctx;
    }catch(error){
      stream?.getTracks().forEach(track=>track.stop());ctx?.close().catch(()=>{});
      if(!audioAttempt.current.isCurrent(request))return null;
      streamRef.current=null;contextRef.current=null;
      const denied=(error as DOMException)?.name==='NotAllowedError'||(error as DOMException)?.name==='PermissionDeniedError';
      setPhase(denied?'denied':'error');setStatus(denied?t('echoPermissionDenied'):t('echoMicError'));return null;
    }
  };

  const start=async()=>{
    if(selectedNotes.length<2){setPhase('idle');setStatus(t('echoNeedTwo'));return}
    const notes=makePhrase(selectedNotes,2,instrument);phraseRef.current=notes;setPhrase(notes);setLength(2);setProgress(0);progressRef.current=0;
    const ctx=await beginListening();if(ctx)void playPhrase(notes,ctx);
  };
  const replay=()=>{if(contextRef.current&&phrase.length)void playPhrase(phrase,contextRef.current)};
   const retry=()=>{setProgress(0);progressRef.current=0;stableRef.current=0;wrongRef.current=0;releaseRef.current=0;smoothedCentsRef.current=null;setPitchCents(null);setPitchCorrect(false);if(contextRef.current){setPhase('answering');setStatus(t('echoTryAgain'));busyRef.current=false}};
  const nextRound=()=>{
    const nextLength=Math.min(5,length+1),notes=makePhrase(selectedNotes,nextLength,instrument);
    setLength(nextLength);phraseRef.current=notes;setPhrase(notes);progressRef.current=0;setProgress(0);stableRef.current=0;
    if(contextRef.current)void playPhrase(notes,contextRef.current);
  };
   const stop=()=>{closeAudio();setPhrase([]);phraseRef.current=[];setLength(2);setProgress(0);progressRef.current=0;setPhase('idle');setStatus(t('echoStopped'))};
   const changeInstrument=(next:InstrumentMode)=>{if(['playing','answering','complete'].includes(phase))stop();setInstrument(next)};
   const togglePitch=(pitchClass:number)=>setNoteOptions(current=>{
     const count=current.filter(option=>option.enabled).length;
     if(current[pitchClass].enabled&&count<=2)return current;
     return current.map((option,index)=>index===pitchClass?{...option,enabled:!option.enabled}:option);
   });
   const changeOctave=(pitchClass:number,octave:number)=>setNoteOptions(current=>current.map((option,index)=>index===pitchClass?{...option,octave}:option));
  const listening=['playing','answering','complete'].includes(phase);
   const pitchState=pitchCents===null?'waiting':Math.abs(pitchCents)<35?'right':pitchCents<0?'low':'high';
   const boundedCents=pitchCents===null?0:Math.max(-50,Math.min(50,pitchCents));
   const pitchMessage=pitchState==='waiting'?t('echoNeedleWait'):pitchState==='right'?t('echoInTune'):pitchState==='low'?t('echoTooLow'):t('echoTooHigh');

  return <div className="page-wrap echo-page">
     <div className="page-head"><div><div className="eyebrow">{t('echoEyebrow')}</div><div className="echo-title-row"><h1>{t('echoTitle')}</h1><span className="echo-beta-badge">{t('echoBeta')}</span></div><p>{t('echoDescription')}</p></div></div>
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
        {phase==='answering'&&<div className="echo-pitch-guide">
          <div className="echo-pitch-guide-labels"><span>{t('echoTooLow')}</span><strong>{t('echoInTune')}</strong><span>{t('echoTooHigh')}</span></div>
          <div className={`echo-pitch-track ${pitchCorrect?'correct':''}`} role="meter" aria-label={t('echoPitchGuide')} aria-valuemin={-50} aria-valuemax={50} aria-valuenow={pitchCents===null?undefined:Math.round(boundedCents)} aria-valuetext={pitchMessage}>
            <span className="echo-pitch-target-zone"/>
            <span className="echo-pitch-center-mark"/>
            {pitchCents!==null&&<span className={`echo-pitch-needle ${pitchState}`} style={{left:`${50+boundedCents}%`}}/>}
          </div>
          <p className={`echo-pitch-message ${pitchState}`} role="status" data-testid="status-echo-pitch">{pitchMessage}</p>
        </div>}
        <div className="echo-actions">
          {phase==='idle'||phase==='denied'||phase==='unsupported'||phase==='error'
           ?<button className="button primary" onClick={()=>void start()} disabled={selectedNotes.length<2} data-testid="button-echo-start"><Mic size={17}/>{phase==='idle'?t('echoStart'):t('echoTryMic')}</button>
            :<button className="button danger" onClick={stop} data-testid="button-echo-stop"><MicOff size={17}/>{t('echoStop')}</button>}
          {phrase.length>0&&contextRef.current&&<button className="button" onClick={replay} disabled={phase==='playing'} data-testid="button-echo-replay"><Volume2 size={17}/>{t('echoReplay')}</button>}
          {phrase.length>0&&contextRef.current&&<button className="button" onClick={retry} disabled={phase==='playing'} data-testid="button-echo-retry"><RotateCcw size={16}/>{t('echoRetry')}</button>}
          {phase==='complete'&&<button className="button primary" onClick={nextRound} disabled={length>=5} data-testid="button-echo-next"><Play size={17}/>{length>=5?t('echoMaxReached'):t('echoNextRound')}</button>}
        </div>
        <div className="echo-rule"><span>{t('echoNoButtons')}</span></div>
      </section>
      <aside className="card echo-settings">
         <div className="echo-settings-heading"><div><div className="eyebrow">{t('echoPitchSet')}</div><h2>{t('echoChooseNotes')}</h2></div><span className="echo-count" data-testid="value-echo-selected">{selectedNotes.length}</span></div>
        <p>{t('echoChooseHint')}</p>
        <div className="instrument-mode echo-instrument-select">
          <label htmlFor="echo-instrument">{t('instrument')}</label>
          <select id="echo-instrument" value={instrument} onChange={event=>changeInstrument(event.target.value as InstrumentMode)} data-testid="select-echo-instrument">
            <option value="trombone">{t('tromboneBass')}</option>
            <option value="trumpet">{t('trumpetBbTreble')}</option>
            <option value="euphonium">{t('euphoniumBbTreble')}</option>
            <option value="horn">{t('frenchHornTreble')}</option>
          </select>
          <small>{instrument==='trombone'?t('soundsAsWritten'):instrument==='trumpet'?t('trumpetSoundsLower'):instrument==='euphonium'?t('euphoniumSoundsLower'):t('hornSoundsLower')}</small>
        </div>
        <div className="echo-tempo-control">
          <label htmlFor="echo-tempo"><span>{t('echoTempo')}</span><strong>{t('beatsPerMinute',{tempo})}</strong></label>
          <input id="echo-tempo" type="range" min={60} max={140} step={10} value={tempo} disabled={phase==='playing'||phase==='answering'} onChange={event=>setTempo(Number(event.target.value))} aria-label={t('echoTempo')} data-testid="range-echo-tempo"/>
          <div className="echo-tempo-range"><span>60</span><span>140</span></div>
        </div>
        <div className="echo-note-grid" role="group" aria-label={t('echoPitchSet')}>
          {NOTES.map((name,pitchClass)=>{
            const option=noteOptions[pitchClass];
            const locked=option.enabled&&selectedNotes.length<=2;
            const selectionDisabled=phase==='playing'||phase==='answering';
            return <div className={`echo-note-card note-color-${NOTE_COLOR_BY_PC[pitchClass]} ${option.enabled?'selected':''}`} key={name}>
              <button type="button" className="echo-note-toggle" aria-label={t('echoToggleNote',{note:name})} aria-pressed={option.enabled} disabled={selectionDisabled||locked} onClick={()=>togglePitch(pitchClass)} data-testid={`button-echo-pitch-${pitchClass}`}>
                <EchoStaffNote pitchClass={pitchClass} octave={option.octave} clef={clef}/>
                <strong>{name}</strong>
              </button>
              <label className="echo-note-octave"><span>{t('octave')}</span><select aria-label={t('echoOctaveForNote',{note:name})} value={option.octave} disabled={selectionDisabled} onChange={event=>changeOctave(pitchClass,Number(event.target.value))} data-testid={`select-echo-octave-${pitchClass}`}>{availableOctaves.map(octave=><option key={octave} value={octave}>{octave}</option>)}</select></label>
            </div>;
          })}
        </div>
        {selectedNotes.length<2&&<div className="echo-warning" role="alert" data-testid="status-echo-selection">{t('echoNeedTwo')}</div>}
        <div className="echo-instrument-note"><span>{t('referenceTuning')}</span><strong>{referenceA4} Hz</strong></div>
      </aside>
    </div>
  </div>;
}
