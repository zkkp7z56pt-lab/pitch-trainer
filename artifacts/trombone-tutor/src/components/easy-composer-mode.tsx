import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translate } from '@/lib/locales';
import { frequencyForMidi,toSoundingMidi,type InstrumentMode } from '@/lib/instrument-pitch';
import { autoCorrelate } from '@/lib/pitch-detection';
import { AudioAttempt } from '@/lib/audio-attempt';
import { MAX_BARS } from '@/lib/composer-bars';
import { canAddEasyComposerEvent,createEasyComposerWav,easyComposerDurationBeats,easyComposerMidiOctave,easyComposerNaturalMidi,easyComposerPitchClassIndex,easyComposerTimeline,easyComposerTotalBeats,type EasyComposerAccidental,type EasyComposerDuration,type EasyComposerEvent,type EasyComposerMeter,type EasyComposerOctaveShift } from '@/lib/easy-composer';
import { EasyComposerSurface } from '@/components/easy-composer-surface';

type PlaybackPlacement={event:EasyComposerEvent;index:number;startBeat:number};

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
  const [activeEventIndex,setActiveEventIndex]=useState<number|null>(null);
  const [playbackBeat,setPlaybackBeat]=useState(0);
  const [playing,setPlaying]=useState(false);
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
  const playbackBeatRef=useRef(0);
  const referenceA4Ref=useRef(referenceA4);
  referenceA4Ref.current=referenceA4;
  const selectedEvent=selectedEventIndex===null?null:events[selectedEventIndex]??null;
  const pitchIndex=selectedEvent?easyComposerPitchClassIndex(selectedEvent.pitch):draftPitchIndex;
  const octaveShift=selectedEvent
    ? Math.max(-1,Math.min(1,easyComposerMidiOctave(selectedEvent.pitch)-baseOctave)) as EasyComposerOctaveShift
    : draftOctaveShift;
  const accidental=selectedEvent?.accidental??draftAccidental;
  const duration=selectedEvent?.duration??selectedDuration;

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

  const stopPlayback=useCallback(()=>{
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current=undefined;
    clearAudio();
    setPlaying(false);
    setActiveEventIndex(null);
    setPlaybackBeat(0);
    playbackBeatRef.current=0;
    setPerformanceMode(false);
    stopMicrophone();
  },[clearAudio,stopMicrophone]);

  useEffect(()=>()=> {
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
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
    if(easyComposerTotalBeats(next,meter)>meter*MAX_BARS){
      notify(t('easyComposerFull'));
      return;
    }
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
    if(!canAddEasyComposerEvent(events,noteToAdd.duration,meter,MAX_BARS)){
      notify(t('easyComposerFull'));
      return;
    }
    setEvents([...events,noteToAdd]);
    if(selectedEvent){
      setDraftPitchIndex(easyComposerPitchClassIndex(selectedEvent.pitch));
      setDraftOctaveShift(Math.max(-1,Math.min(1,easyComposerMidiOctave(selectedEvent.pitch)-baseOctave)) as EasyComposerOctaveShift);
      setDraftAccidental(selectedEvent.accidental??'natural');
      setSelectedDuration(selectedEvent.duration);
      setSelectedEventIndex(null);
    }
  };

  const selectMeter=(next:EasyComposerMeter)=>{
    if(playing)stopPlayback();
    if(easyComposerTotalBeats(events,next)>next*MAX_BARS){
      notify(t('easyComposerFull'));
      return;
    }
    setMeter(next);
  };

  const changeTempo=(next:number)=>{
    if(playing)stopPlayback();
    setTempo(next);
  };

  const changeInstrument=(next:InstrumentMode)=>{
    if(next===instrument)return;
    if(playing)stopPlayback();
    setInstrument(next);
  };

  const startMicrophone=async(placements:PlaybackPlacement[],selectedInstrument:InstrumentMode)=>{
    const request=microphoneAttemptRef.current.begin();
    const AudioContextConstructor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!navigator.mediaDevices?.getUserMedia||!AudioContextConstructor){setMicIssue('unsupported');return;}
    let context:AudioContext|undefined;
    let stream:MediaStream|undefined;
    try{
      context=new AudioContextConstructor({latencyHint:'interactive'});
      microphoneContextRef.current=context;
      await context.resume();
      if(!microphoneAttemptRef.current.isCurrent(request)){void context.close().catch(()=>{});return;}
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false}});
      if(!microphoneAttemptRef.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());void context.close().catch(()=>{});return;}
      microphoneStreamRef.current=stream;
      if(context.state!=='running')await context.resume();
      if(!microphoneAttemptRef.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());void context.close().catch(()=>{});return;}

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
      setMicIssue(null);
      const detect=(now:number)=>{
        if(!microphoneAttemptRef.current.isCurrent(request))return;
        if(now-lastRead>=70){
          lastRead=now;
          analyser.getFloatTimeDomainData(buffer);
          const frequency=autoCorrelate(buffer,context!.sampleRate);
          const beat=playbackBeatRef.current;
          const active=placements.find(({event,startBeat})=>beat>=startBeat&&beat<startBeat+easyComposerDurationBeats(event.duration));
          let nextFeedback:'waiting'|'correct'|'wrong'='waiting';
          if(frequency>35&&frequency<1200&&active){
            const accidentalShift=active.event.accidental==='sharp'?1:active.event.accidental==='flat'?-1:0;
            const expectedFrequency=frequencyForMidi(toSoundingMidi(active.event.pitch+accidentalShift,selectedInstrument),referenceA4Ref.current);
            const cents=1200*Math.log2(frequency/expectedFrequency);
            smoothedCents=smoothedCents===null?cents:smoothedCents+(cents-smoothedCents)*.3;
            nextFeedback=Math.abs(smoothedCents)<=40?'correct':'wrong';
          }else smoothedCents=null;
          setFeedback(current=>current===nextFeedback?current:nextFeedback);
        }
        microphoneFrameRef.current=window.requestAnimationFrame(detect);
      };
      microphoneFrameRef.current=window.requestAnimationFrame(detect);
    }catch(error){
      stream?.getTracks().forEach(track=>track.stop());
      void context?.close().catch(()=>{});
      if(!microphoneAttemptRef.current.isCurrent(request))return;
      microphoneStreamRef.current=null;
      microphoneContextRef.current=null;
      const name=(error as DOMException)?.name;
      setMicIssue(name==='NotAllowedError'||name==='PermissionDeniedError'?'denied':'error');
    }
  };

  const removeSelected=()=>{
    if(selectedEventIndex===null)return;
    if(playing)stopPlayback();
    const next=events.filter((_,index)=>index!==selectedEventIndex);
    setEvents(next);
    setSelectedEventIndex(null);
  };

  const removeLast=()=>{
    if(events.length===0)return;
    if(playing)stopPlayback();
    setEvents(current=>current.slice(0,-1));
    setSelectedEventIndex(null);
  };

  const startNewNote=()=>{
    if(selectedEvent){
      setDraftPitchIndex(easyComposerPitchClassIndex(selectedEvent.pitch));
      setDraftOctaveShift(Math.max(-1,Math.min(1,easyComposerMidiOctave(selectedEvent.pitch)-baseOctave)) as EasyComposerOctaveShift);
      setDraftAccidental(selectedEvent.accidental??'natural');
      setSelectedDuration(selectedEvent.duration);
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

  const togglePlayback=()=>{
    if(playing){stopPlayback();return;}
    if(events.length===0){notify(t('addNoteBeforePlaying'));return;}
    stopPlayback();
    setPlaybackBeat(0);
    const session=++playSessionRef.current;
    const url=URL.createObjectURL(createEasyComposerWav(events,tempo,referenceA4,instrument,meter));
    const placements=easyComposerTimeline(events,meter).placements;
    playbackBeatRef.current=0;
    setPerformanceMode(true);
    setFeedback('waiting');
    setMicIssue(null);
    void startMicrophone(placements,instrument);
    const audio=new Audio(url);
    audio.preload='auto';
    audioRef.current=audio;
    audioUrlRef.current=url;
    let finished=false;
    const finish=()=>{
      if(session!==playSessionRef.current||finished)return;
      finished=true;
      if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current=undefined;
      clearAudio();
      setPlaying(false);
      setActiveEventIndex(null);
      setPlaybackBeat(0);
      playbackBeatRef.current=0;
      stopMicrophone();
    };
    audio.onended=finish;
    audio.onerror=()=>{
      if(session!==playSessionRef.current)return;
      finish();
      notify(t('soundStartFailed'));
    };
    setPlaying(true);
    void audio.play().then(()=>{
      if(session!==playSessionRef.current)return;
      const updateActiveEvent=()=>{
        if(session!==playSessionRef.current||audio.paused||audio.ended)return;
        const beat=audio.currentTime*tempo/60;
        playbackBeatRef.current=beat;
        const active=placements.find(({event,startBeat})=>beat>=startBeat&&beat<startBeat+easyComposerDurationBeats(event.duration));
        setActiveEventIndex(active?.index??null);
        setPlaybackBeat(beat);
        animationFrameRef.current=window.requestAnimationFrame(updateActiveEvent);
      };
      updateActiveEvent();
    }).catch(()=>{
      if(session!==playSessionRef.current)return;
      finish();
      notify(t('soundStartFailed'));
    });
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
    selectedEventIndex={selectedEventIndex}
    activeEventIndex={activeEventIndex}
    playbackBeat={playbackBeat}
    performanceMode={performanceMode}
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
    onPlay={togglePlayback}
    onExitPerformance={stopPlayback}
    onRemoveSelected={removeSelected}
    onRemoveLast={removeLast}
  />;
}
