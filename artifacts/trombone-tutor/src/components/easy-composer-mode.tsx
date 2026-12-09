import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translate } from '@/lib/locales';
import type { InstrumentMode } from '@/lib/instrument-pitch';
import { MAX_BARS } from '@/lib/composer-bars';
import { canAddEasyComposerEvent,createEasyComposerWav,easyComposerDurationBeats,easyComposerMidiOctave,easyComposerNaturalMidi,easyComposerPitchClassIndex,easyComposerTimeline,easyComposerTotalBeats,type EasyComposerAccidental,type EasyComposerDuration,type EasyComposerEvent,type EasyComposerMeter,type EasyComposerOctaveShift } from '@/lib/easy-composer';
import { EasyComposerSurface } from '@/components/easy-composer-surface';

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
  const audioRef=useRef<HTMLAudioElement|null>(null);
  const audioUrlRef=useRef<string|null>(null);
  const playSessionRef=useRef(0);
  const animationFrameRef=useRef<number|undefined>(undefined);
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

  const stopPlayback=useCallback(()=>{
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current=undefined;
    clearAudio();
    setPlaying(false);
    setActiveEventIndex(null);
    setPlaybackBeat(0);
  },[clearAudio]);

  useEffect(()=>()=> {
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
    const audio=audioRef.current;
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
    if(audioUrlRef.current)URL.revokeObjectURL(audioUrlRef.current);
  },[]);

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
    onRemoveSelected={removeSelected}
    onRemoveLast={removeLast}
  />;
}
