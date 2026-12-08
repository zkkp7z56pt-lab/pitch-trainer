import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translate } from '@/lib/locales';
import type { InstrumentMode } from '@/lib/instrument-pitch';
import { MAX_BARS } from '@/lib/composer-bars';
import { canAddEasyComposerEvent,createEasyComposerWav,easyComposerDurationBeats,easyComposerStaffPitches,easyComposerTimeline,easyComposerTotalBeats,type EasyComposerAccidental,type EasyComposerDuration,type EasyComposerEvent,type EasyComposerMeter,type EasyComposerOctaveShift } from '@/lib/easy-composer';
import { EasyComposerSurface } from '@/components/easy-composer-surface';

export default function EasyComposerMode({referenceA4,instrument,t,notify}:{referenceA4:number;instrument:InstrumentMode;t:Translate;notify:(message:string)=>void}) {
  const [events,setEvents]=useState<EasyComposerEvent[]>([]);
  const [meter,setMeter]=useState<EasyComposerMeter>(4);
  const [tempo,setTempo]=useState(84);
  const [selectedDuration,setSelectedDuration]=useState<EasyComposerDuration>('quarter');
  const [nextAccidental,setNextAccidental]=useState<EasyComposerAccidental>('natural');
  const [octaveShift,setOctaveShift]=useState<EasyComposerOctaveShift>(0);
  const [selectedEventIndex,setSelectedEventIndex]=useState<number|null>(null);
  const [activeEventIndex,setActiveEventIndex]=useState<number|null>(null);
  const [playing,setPlaying]=useState(false);
  const audioRef=useRef<HTMLAudioElement|null>(null);
  const audioUrlRef=useRef<string|null>(null);
  const playSessionRef=useRef(0);
  const animationFrameRef=useRef<number|undefined>(undefined);
  const clef=instrument==='trombone'?'bass':'treble';
  const pitchOptions=easyComposerStaffPitches(clef);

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
  },[clearAudio]);

  useEffect(()=>()=> {
    playSessionRef.current+=1;
    if(animationFrameRef.current!==undefined)window.cancelAnimationFrame(animationFrameRef.current);
    const audio=audioRef.current;
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();}
    if(audioUrlRef.current)URL.revokeObjectURL(audioUrlRef.current);
  },[]);

  const addPitch=(pitch:number)=>{
    if(playing)stopPlayback();
    if(!canAddEasyComposerEvent(events,selectedDuration,meter,MAX_BARS)){
      notify(t('easyComposerFull'));
      return;
    }
    const next=[...events,{pitch:pitch+octaveShift*12,duration:selectedDuration,accidental:nextAccidental}];
    setEvents(next);
    setSelectedEventIndex(next.length-1);
  };

  const selectMeter=(next:EasyComposerMeter)=>{
    if(playing)stopPlayback();
    if(easyComposerTotalBeats(events,next)>next*MAX_BARS){
      notify(t('easyComposerFull'));
      return;
    }
    setMeter(next);
  };

  const selectDuration=(next:EasyComposerDuration)=>{
    if(playing)stopPlayback();
    setSelectedDuration(next);
  };

  const changeTempo=(next:number)=>{
    if(playing)stopPlayback();
    setTempo(next);
  };

  const removeSelected=()=>{
    if(selectedEventIndex===null)return;
    if(playing)stopPlayback();
    const next=events.filter((_,index)=>index!==selectedEventIndex);
    setEvents(next);
    setSelectedEventIndex(next.length?Math.min(selectedEventIndex,next.length-1):null);
  };

  const togglePlayback=()=>{
    if(playing){stopPlayback();return;}
    if(events.length===0){notify(t('addNoteBeforePlaying'));return;}
    stopPlayback();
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
    pitchOptions={pitchOptions}
    clef={clef}
    meter={meter}
    tempo={tempo}
    selectedDuration={selectedDuration}
    nextAccidental={nextAccidental}
    octaveShift={octaveShift}
    selectedEventIndex={selectedEventIndex}
    activeEventIndex={activeEventIndex}
    playing={playing}
    t={t}
    onAddPitch={addPitch}
    onSelectEvent={setSelectedEventIndex}
    onSelectDuration={selectDuration}
    onAccidentalChange={setNextAccidental}
    onOctaveShiftChange={setOctaveShift}
    onMeterChange={selectMeter}
    onTempoChange={changeTempo}
    onPlay={togglePlayback}
    onRemoveSelected={removeSelected}
  />;
}
