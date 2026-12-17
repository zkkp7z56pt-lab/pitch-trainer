import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translate } from '@/lib/locales';
import { frequencyForMidi,toSoundingMidi,type InstrumentMode } from '@/lib/instrument-pitch';
import { autoCorrelate } from '@/lib/pitch-detection';
import { AudioAttempt } from '@/lib/audio-attempt';
import { recordReward } from '@/hooks/use-rewards';
import { EASY_COMPOSER_MAX_BARS,canAddEasyComposerEvent,createEasyComposerWav,easyComposerDurationBeats,easyComposerMidiOctave,easyComposerNaturalMidi,easyComposerPitchClassIndex,easyComposerTimeline,easyComposerTotalBeats,type EasyComposerAccidental,type EasyComposerDuration,type EasyComposerEvent,type EasyComposerMeter,type EasyComposerOctaveShift } from '@/lib/easy-composer';
import { EasyComposerSurface } from '@/components/easy-composer-surface';

type PlaybackPlacement={event:EasyComposerEvent;index:number;startBeat:number};
type NoteResult='correct'|'wrong';

function scheduleCountClick(context:AudioContext,when:number,accent:boolean){
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type='sine';
  oscillator.frequency.setValueAtTime(accent?1320:900,when);
  gain.gain.setValueAtTime(.0001,when);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.24 : 0.17,when+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,when+.09);
  oscillator.connect(gain);gain.connect(context.destination);
  oscillator.start(when);oscillator.stop(when+.1);
  oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
}

export default function EasyComposerMode({referenceA4,instrument,setInstrument,t,notify}:{referenceA4:number;instrument:InstrumentMode;setInstrument:(instrument:InstrumentMode)=>void;t:Translate;notify:(message:string)=>void}) {
  const clef=instrument==='trombone'?'bass':'treble';
  const baseOctave=clef==='bass'?3:4;
  const [events,setEvents]=useState<EasyComposerEvent[]>([]);
  const [meter,setMeter]=useState<EasyComposerMeter>(4);
  const [tempo,setTempo]=useState(84);
  const [selectedDuration,setSelectedDuration]=useState<EasyComposerDuration>('quarter');
  const [draftPitchIndex,setDraftPitchIndex]=useState(0);
  const [draftAccidental,setDraftAccidental]=useState<EasyComposerAccidental>('natural');
  const [draftOctaveShift,setDraftOctaveShift]=useState<EasyComposerOctaveShift>(0);
  const [selectedEventIndex,setSelectedEventIndex]=useState<number|null>(null);
  const [noteResults,setNoteResults]=useState<Record<number,NoteResult>>({});
  const [playbackBeat,setPlaybackBeat]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [countingIn,setCountingIn]=useState(false);
  const [countInBeat,setCountInBeat]=useState<number|null>(null);
  const [performanceMode,setPerformanceMode]=useState(false);
  const [feedback,setFeedback]=useState<'waiting'|'correct'|'wrong'>('waiting');
  const [micIssue,setMicIssue]=useState<'denied'|'unsupported'|'error'|null>(null);
  const audioRef=useRef<HTMLAudioElement|null>(null);
  const audioUrlRef=useRef<string|null>(null);
  const playSessionRef=useRef(0);
  const animationFrameRef=useRef<number|undefined>(undefined);
  const microphoneAttemptRef=useRef(new AudioAttempt());
  const microphoneStreamRef=useRef<MediaStream|null>(null);
  const microphoneContextRef=useRef<AudioContext|null>(null);
  const microphoneFrameRef=useRef<number|undefined>(undefined);
  const countInFrameRef=useRef<number|undefined>(undefined);
  const playbackBeatRef=useRef(0);
  const practiceListeningRef=useRef(false);
  const noteResultsRef=useRef<Record<number,NoteResult>>({});
  const referenceA4Ref=useRef(referenceA4);
  referenceA4Ref.current=referenceA4;
  const selectedEvent=selectedEventIndex===null?null:events[selectedEventIndex]??null;
  const pitchIndex=selectedEvent?easyComposerPitchClassIndex(selectedEvent.pitch):draftPitchIndex;
  const octaveShift=selectedEvent
    ? Math.max(-1,Math.min(1,easyComposerMidiOctave(selectedEvent.pitch)-baseOctave)) as EasyComposerOctaveShift
    : draftOctaveShift;
  const accidental=selectedEvent?.accidental??draftAccidental;
  const duration=selectedEvent?.duration??selectedDuration;
  const isRest=duration==='quarterRest';
  const clearNoteResults=()=>{
    noteResultsRef.current={};
    setNoteResults({});
  };

  const clearAudio=useCallback(()=>{
    const audio=audioRef.current;
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
    audioRef.current=null;
    if(audioUrlRef.current){URL.revokeObjectURL(audioUrlRef.current);audioUrlRef.current=null;}
  },[]);

  const stopMicrophone=useCallback(()=>{
    microphoneAttemptRef.current.cancel();
    if(microphoneFrameRef.current!==undefined)window.cancelAnimationFrame(microphoneFrameRef.current);
    microphoneFrameRef.current=undefined;
    microphoneStreamRef.current?.getTracks().forEach(track=>track.stop());
    microphoneStreamRef.current=null;
    const context=microphoneContextRef.current;
    microphoneContextRef.current=null;
    if(context)void context.close().catch(()=>{});
    setFeedback('waiting');
    setMicIssue(null);
  },[]);

  const clearCountInFrame=useCallback(()=>{
    if(countInFrameRef.current!==undefined)window.cancelAnimationFrame(countInFrameRef.current);
    countInFrameRef.current=undefined;
  },[]);

  const stopPerformancePlayback=useCallback(()=>{
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current=undefined;
    clearCountInFrame();
    clearAudio();
    setPlaying(false);
    setCountingIn(false);
    setCountInBeat(null);
    setPlaybackBeat(0);
    playbackBeatRef.current=0;
    practiceListeningRef.current=false;
    stopMicrophone();
  },[clearAudio,clearCountInFrame,stopMicrophone]);

  const stopPlayback=useCallback(()=>{
    stopPerformancePlayback();
    setPerformanceMode(false);
  },[stopPerformancePlayback]);

  useEffect(()=>()=> {
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
    if(countInFrameRef.current!==undefined)window.cancelAnimationFrame(countInFrameRef.current);
    const audio=audioRef.current;
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
    if(audioUrlRef.current)URL.revokeObjectURL(audioUrlRef.current);
    microphoneAttemptRef.current.cancel();
    if(microphoneFrameRef.current!==undefined)window.cancelAnimationFrame(microphoneFrameRef.current);
    microphoneStreamRef.current?.getTracks().forEach(track=>track.stop());
    void microphoneContextRef.current?.close().catch(()=>{});
  },[]);

  useEffect(()=>{
    if(!performanceMode)return;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=previousOverflow};
  },[performanceMode]);

  const updateSelected=(updates:Partial<EasyComposerEvent>)=>{
    if(selectedEventIndex===null)return;
    if(playing)stopPlayback();
    const next=events.map((event,index)=>index===selectedEventIndex?{...event,...updates}:event);
    if(next.some(event=>easyComposerDurationBeats(event.duration)>meter)){
      notify(t('easyComposerRhythmDoesNotFitMeter'));
      return;
    }
    if(easyComposerTotalBeats(next,meter)>meter*EASY_COMPOSER_MAX_BARS){
      notify(t('easyComposerFull'));
      return;
    }
    clearNoteResults();
    setEvents(next);
  };

  const changePitchIndex=(next:number)=>{
    if(selectedEvent){
      updateSelected({pitch:easyComposerNaturalMidi(next,easyComposerMidiOctave(selectedEvent.pitch))});
      return;
    }
    setDraftPitchIndex(next);
  };

  const changeOctaveShift=(next:EasyComposerOctaveShift)=>{
    if(selectedEvent){
      updateSelected({pitch:easyComposerNaturalMidi(pitchIndex,baseOctave+next)});
      return;
    }
    setDraftOctaveShift(next);
  };

  const changeAccidental=(next:EasyComposerAccidental)=>{
    if(selectedEvent){updateSelected({accidental:next});return;}
    setDraftAccidental(next);
  };

  const changeDuration=(next:EasyComposerDuration)=>{
    if(selectedEvent){updateSelected({duration:next});return;}
    if(playing)stopPlayback();
    setSelectedDuration(next);
  };

  const addNote=()=>{
    if(playing)stopPlayback();
    const noteToAdd=selectedEvent
      ? {pitch:selectedEvent.pitch,duration:selectedEvent.duration,accidental:selectedEvent.accidental??'natural'}
      : {pitch:easyComposerNaturalMidi(draftPitchIndex,baseOctave+draftOctaveShift),duration:selectedDuration,accidental:draftAccidental};
    if(easyComposerDurationBeats(noteToAdd.duration)>meter){
      notify(t('easyComposerRhythmDoesNotFitMeter'));
      return;
    }
    if(!canAddEasyComposerEvent(events,noteToAdd.duration,meter,EASY_COMPOSER_MAX_BARS)){
      notify(t('easyComposerFull'));
      return;
    }
    clearNoteResults();
    setEvents([...events,noteToAdd]);
    if(selectedEvent){
      setDraftPitchIndex(easyComposerPitchClassIndex(selectedEvent.pitch));
      setDraftOctaveShift(Math.max(-1,Math.min(1,easyComposerMidiOctave(selectedEvent.pitch)-baseOctave)) as EasyComposerOctaveShift);
      setDraftAccidental(selectedEvent.accidental??'natural');
      setSelectedDuration(selectedEvent.duration==='quarterRest'?'quarter':selectedEvent.duration);
      setSelectedEventIndex(null);
    }
  };

  const selectMeter=(next:EasyComposerMeter)=>{
    if(playing)stopPlayback();
    if(events.some(event=>easyComposerDurationBeats(event.duration)>next)){
      notify(t('easyComposerRhythmDoesNotFitMeter'));
      return;
    }
    if(easyComposerTotalBeats(events,next)>next*EASY_COMPOSER_MAX_BARS){
      notify(t('easyComposerFull'));
      return;
    }
    if(next===2&&selectedDuration==='dottedHalf'&&selectedEventIndex===null)setSelectedDuration('quarter');
    clearNoteResults();
    setMeter(next);
  };

  const changeTempo=(next:number)=>{
    if(playing)stopPlayback();
    setTempo(next);
  };

  const changeInstrument=(next:InstrumentMode)=>{
    if(next===instrument)return;
    if(playing)stopPlayback();
    clearNoteResults();
    setInstrument(next);
  };

  const startMicrophone=async(placements:PlaybackPlacement[],selectedInstrument:InstrumentMode,context:AudioContext|null)=>{
    const request=microphoneAttemptRef.current.begin();
    if(!navigator.mediaDevices?.getUserMedia||!context){setMicIssue('unsupported');return;}
    let stream:MediaStream|undefined;
    try{
      if(context.state!=='running')await context.resume();
      if(!microphoneAttemptRef.current.isCurrent(request))return;
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false}});
      if(!microphoneAttemptRef.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());return;}
      microphoneStreamRef.current=stream;
      if(context.state!=='running')await context.resume();
      if(!microphoneAttemptRef.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());return;}

      const source=context.createMediaStreamSource(stream);
      const analyser=context.createAnalyser();
      const silentOutput=context.createGain();
      analyser.fftSize=4096;
      silentOutput.gain.value=0;
      source.connect(analyser);
      analyser.connect(silentOutput);
      silentOutput.connect(context.destination);
      const buffer=new Float32Array(analyser.fftSize);
      let lastRead=0;
      let smoothedCents:number|null=null;
      let lastActiveIndex:number|null=null;
      setMicIssue(null);
      const detect=(now:number)=>{
        if(!microphoneAttemptRef.current.isCurrent(request))return;
        if(now-lastRead>=70){
          lastRead=now;
          analyser.getFloatTimeDomainData(buffer);
          const frequency=autoCorrelate(buffer,context!.sampleRate);
          const beat=playbackBeatRef.current;
          const active=placements.find(({event,startBeat})=>beat>=startBeat&&beat<startBeat+easyComposerDurationBeats(event.duration));
          if((active?.index??null)!==lastActiveIndex){
            lastActiveIndex=active?.index??null;
            smoothedCents=null;
          }
          let nextFeedback:'waiting'|'correct'|'wrong'='waiting';
          if(practiceListeningRef.current&&active?.event.duration==='quarterRest'&&beat-active.startBeat>=.12*tempo/60){
            nextFeedback=frequency<=35||frequency>=1200?'correct':'wrong';
            if(noteResultsRef.current[active.index]!==nextFeedback){
              const results={...noteResultsRef.current,[active.index]:nextFeedback};
              noteResultsRef.current=results;
              setNoteResults(results);
            }
          }else if(practiceListeningRef.current&&frequency>35&&frequency<1200&&active){
            const accidentalShift=active.event.accidental==='sharp'?1:active.event.accidental==='flat'?-1:0;
            const expectedFrequency=frequencyForMidi(toSoundingMidi(active.event.pitch+accidentalShift,selectedInstrument),referenceA4Ref.current);
            const cents=1200*Math.log2(frequency/expectedFrequency);
            smoothedCents=smoothedCents===null?cents:smoothedCents+(cents-smoothedCents)*.3;
            nextFeedback=Math.abs(smoothedCents)<=40?'correct':'wrong';
            if(noteResultsRef.current[active.index]!==nextFeedback){
              const results={...noteResultsRef.current,[active.index]:nextFeedback};
              noteResultsRef.current=results;
              setNoteResults(results);
            }
          }else smoothedCents=null;
          setFeedback(current=>current===nextFeedback?current:nextFeedback);
        }
        microphoneFrameRef.current=window.requestAnimationFrame(detect);
      };
      microphoneFrameRef.current=window.requestAnimationFrame(detect);
    }catch(error){
      stream?.getTracks().forEach(track=>track.stop());
      if(!microphoneAttemptRef.current.isCurrent(request))return;
      microphoneStreamRef.current=null;
      const name=(error as DOMException)?.name;
      setMicIssue(name==='NotAllowedError'||name==='PermissionDeniedError'?'denied':'error');
    }
  };

  const removeSelected=()=>{
    if(selectedEventIndex===null)return;
    if(playing)stopPlayback();
    const next=events.filter((_,index)=>index!==selectedEventIndex);
    clearNoteResults();
    setEvents(next);
    setSelectedEventIndex(null);
  };

  const removeLast=()=>{
    if(events.length===0)return;
    if(playing)stopPlayback();
    clearNoteResults();
    setEvents(current=>current.slice(0,-1));
    setSelectedEventIndex(null);
  };

  const startNewNote=()=>{
    if(selectedEvent){
      setDraftPitchIndex(easyComposerPitchClassIndex(selectedEvent.pitch));
      setDraftOctaveShift(Math.max(-1,Math.min(1,easyComposerMidiOctave(selectedEvent.pitch)-baseOctave)) as EasyComposerOctaveShift);
      setDraftAccidental(selectedEvent.accidental??'natural');
      setSelectedDuration(selectedEvent.duration==='quarterRest'?'quarter':selectedEvent.duration);
    }
    setSelectedEventIndex(null);
  };

  const selectEvent=(index:number)=>{
    const event=events[index];
    if(!event)return;
    if(playing)stopPlayback();
    setDraftPitchIndex(easyComposerPitchClassIndex(event.pitch));
    setDraftOctaveShift(Math.max(-1,Math.min(1,easyComposerMidiOctave(event.pitch)-baseOctave)) as EasyComposerOctaveShift);
    setDraftAccidental(event.accidental??'natural');
    setSelectedDuration(event.duration);
    setSelectedEventIndex(index);
  };

  const openPerformance=()=>{
    if(events.length===0){notify(t('addNoteBeforePlaying'));return;}
    stopPerformancePlayback();
    setPerformanceMode(true);
    setFeedback('waiting');
    setMicIssue(null);
  };

  const startPerformancePlayback=()=>{
    if(events.length===0){notify(t('addNoteBeforePlaying'));return;}
    stopPerformancePlayback();
    clearNoteResults();
    const session=++playSessionRef.current;
    const placements=easyComposerTimeline(events,meter).placements;
    const AudioContextConstructor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    let context:AudioContext|null=null;
    if(AudioContextConstructor){
      try{
        context=new AudioContextConstructor({latencyHint:'interactive'});
        microphoneContextRef.current=context;
      }catch{
        setMicIssue('unsupported');
      }
    }else setMicIssue('unsupported');
    setFeedback('waiting');
    setCountingIn(true);
    setCountInBeat(null);
    const url=URL.createObjectURL(createEasyComposerWav(events,tempo,referenceA4,instrument,meter));
    const audio=new Audio(url);
    audio.preload='auto';
    audio.muted=true;
    audio.loop=true;
    audioRef.current=audio;
    audioUrlRef.current=url;
    playbackBeatRef.current=0;
    void startMicrophone(placements,instrument,context);
    let audioReady=false;
    let countInComplete=false;
    let melodyStarted=false;
    let finished=false;
    const totalCountInBeats=meter*2;
    const beatDurationMs=60000/tempo;
    const countInLeadMs=80;
    const beginMelody=()=>{
      if(!audioReady||!countInComplete||melodyStarted||session!==playSessionRef.current)return;
      melodyStarted=true;
      audio.loop=false;
      audio.currentTime=0;
      audio.muted=false;
      practiceListeningRef.current=true;
      setCountingIn(false);
      setCountInBeat(null);
      setPlaying(true);
      const playbackStartedAt=performance.now();
      const updateActiveEvent=(now:number)=>{
        if(session!==playSessionRef.current||audio.paused||audio.ended)return;
        const beat=Math.max(0,(now-playbackStartedAt)*tempo/60000);
        playbackBeatRef.current=beat;
        setPlaybackBeat(beat);
        animationFrameRef.current=window.requestAnimationFrame(updateActiveEvent);
      };
      updateActiveEvent(playbackStartedAt);
    };
    const finish=(completed=false)=>{
      if(session!==playSessionRef.current||finished)return;
      finished=true;
      if(completed){
        recordReward({kind:'melody',notes:events.length,bars:Math.ceil(easyComposerTotalBeats(events,meter)/meter)});
      }
      if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current=undefined;
      clearCountInFrame();
      clearAudio();
      setPlaying(false);
      setCountingIn(false);
      setCountInBeat(null);
      setPlaybackBeat(0);
      playbackBeatRef.current=0;
      practiceListeningRef.current=false;
      stopMicrophone();
    };
    audio.onended=()=>finish(true);
    audio.onerror=()=>{
      if(session!==playSessionRef.current)return;
      finish();
      notify(t('soundStartFailed'));
    };
    void audio.play().then(()=>{
      if(session!==playSessionRef.current)return;
      audioReady=true;
      beginMelody();
    }).catch(()=>{
      if(session!==playSessionRef.current)return;
      finish();
      notify(t('soundStartFailed'));
    });
    const beginCountIn=()=>{
      if(session!==playSessionRef.current)return;
      const audioClockContext=context?.state==='running'?context:null;
      const firstClickAt=audioClockContext
        ? audioClockContext.currentTime+countInLeadMs/1000
        : performance.now()/1000+countInLeadMs/1000;
      if(audioClockContext){
        for(let index=0;index<totalCountInBeats;index++){
          scheduleCountClick(audioClockContext,firstClickAt+index*beatDurationMs/1000,index%meter===0);
        }
      }
      let lastDisplayedBeat=-1;
      const updateCountIn=(now:number)=>{
        if(session!==playSessionRef.current)return;
        const currentTime=audioClockContext?audioClockContext.currentTime:now/1000;
        const elapsed=currentTime-firstClickAt;
        if(elapsed<0){
          countInFrameRef.current=window.requestAnimationFrame(updateCountIn);
          return;
        }
        const beat=Math.floor(elapsed/(beatDurationMs/1000));
        if(beat>=totalCountInBeats){
          countInFrameRef.current=undefined;
          countInComplete=true;
          setCountInBeat(null);
          beginMelody();
          return;
        }
        if(beat!==lastDisplayedBeat){
          lastDisplayedBeat=beat;
          setCountInBeat(beat);
        }
        countInFrameRef.current=window.requestAnimationFrame(updateCountIn);
      };
      countInFrameRef.current=window.requestAnimationFrame(updateCountIn);
    };
    if(context){
      void context.resume().then(beginCountIn).catch(()=>{
        if(session===playSessionRef.current){
          setMicIssue('error');
          beginCountIn();
        }
      });
    }else beginCountIn();
  };

  const togglePerformancePlayback=()=>{
    if(playing||countingIn){stopPerformancePlayback();return;}
    startPerformancePlayback();
  };

  return <EasyComposerSurface
    events={events}
    clef={clef}
    meter={meter}
    tempo={tempo}
    instrument={instrument}
    pitchIndex={pitchIndex}
    octaveShift={octaveShift}
    accidental={accidental}
    duration={duration}
    isRest={isRest}
    selectedEventIndex={selectedEventIndex}
    noteResults={noteResults}
    playbackBeat={playbackBeat}
    performanceMode={performanceMode}
    countingIn={countingIn}
    countInBeat={countInBeat}
    feedback={feedback}
    micIssue={micIssue}
    isEditing={selectedEventIndex!==null}
    playing={playing}
    t={t}
    onPitchIndexChange={changePitchIndex}
    onSelectEvent={selectEvent}
    onDurationChange={changeDuration}
    onAccidentalChange={changeAccidental}
    onOctaveShiftChange={changeOctaveShift}
    onMeterChange={selectMeter}
    onTempoChange={changeTempo}
    onInstrumentChange={changeInstrument}
    onAddNote={addNote}
    onNewNote={startNewNote}
    onPlay={openPerformance}
    onPerformancePlay={togglePerformancePlayback}
    onExitPerformance={stopPlayback}
    onRemoveSelected={removeSelected}
    onRemoveLast={removeLast}
  />;
}
