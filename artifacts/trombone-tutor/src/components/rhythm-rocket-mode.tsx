import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {recordReward} from '@/hooks/use-rewards';
import {AudioAttempt} from '@/lib/audio-attempt';
import {rhythmPatternBeats,rhythmPatternForLevel,scoreMicrophoneRhythm,scoreTapRhythm,type RhythmActivitySample} from '@/lib/rhythm-engine';
import type {Translate} from '@/lib/locales';
import {RhythmRocketView,type RhythmRocketInputMode,type RhythmRocketPhase,type RhythmRocketStepState} from './rhythm-rocket-view';

type Props={t:Translate};
type AudioContextConstructor=typeof AudioContext;
type ExtendedWindow=Window&{webkitAudioContext?:AudioContextConstructor};

function median(values:number[]){
  if(!values.length)return 0;
  const sorted=[...values].sort((a,b)=>a-b);
  return sorted[Math.floor(sorted.length/2)];
}

function playBeatClick(context:AudioContext,accented:boolean){
  if(context.state!=='running')return;
  const oscillator=context.createOscillator(),gain=context.createGain();
  const now=context.currentTime;
  oscillator.type='sine';
  oscillator.frequency.value=accented?1180:820;
  gain.gain.setValueAtTime(.0001,now);
  gain.gain.exponentialRampToValueAtTime(.12,now+.005);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.075);
  oscillator.connect(gain);gain.connect(context.destination);
  oscillator.start(now);oscillator.stop(now+.08);
  oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
}

export default function RhythmRocketMode({t}:Props){
  const [phase,setPhase]=useState<RhythmRocketPhase>('ready');
  const phaseRef=useRef<RhythmRocketPhase>('ready');
  const [inputMode,setInputMode]=useState<RhythmRocketInputMode>('microphone');
  const inputModeRef=useRef<RhythmRocketInputMode>('microphone');
  const [tempo,setTempo]=useState(80);
  const [level,setLevel]=useState(1);
  const pattern=useMemo(()=>rhythmPatternForLevel(level),[level]);
  const patternRef=useRef(pattern);
  patternRef.current=pattern;
  const tempoRef=useRef(tempo);
  tempoRef.current=tempo;
  const [currentBeat,setCurrentBeat]=useState(-1);
  const [stepStates,setStepStates]=useState<RhythmRocketStepState[]>(()=>pattern.map(()=> 'waiting'));
  const [score,setScore]=useState(0);
  const [status,setStatus]=useState('');
  const audioAttempt=useRef(new AudioAttempt());
  const contextRef=useRef<AudioContext|null>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const analyserRef=useRef<AnalyserNode|null>(null);
  const rafRef=useRef(0);
  const tapsRef=useRef<number[]>([]);
  const samplesRef=useRef<RhythmActivitySample[]>([]);
  const baselineRef=useRef<number[]>([]);
  const thresholdRef=useRef(.018);
  const roundStartedAtRef=useRef(0);

  const releaseAudio=useCallback(()=>{
    audioAttempt.current.cancel();
    if(rafRef.current)cancelAnimationFrame(rafRef.current);
    rafRef.current=0;
    streamRef.current?.getTracks().forEach(track=>track.stop());
    streamRef.current=null;
    analyserRef.current=null;
    const context=contextRef.current;
    contextRef.current=null;
    if(context&&context.state!=='closed')void context.close().catch(()=>{});
  },[]);

  useEffect(()=>()=>releaseAudio(),[releaseAudio]);

  const startFlight=useCallback(async(runPattern=pattern)=>{
    releaseAudio();
    const attempt=audioAttempt.current.begin();
    const runTempo=tempoRef.current;
    const beatMs=60000/runTempo;
    const totalBeats=rhythmPatternBeats(runPattern);
    const totalMs=totalBeats*beatMs;
    tapsRef.current=[];
    samplesRef.current=[];
    baselineRef.current=[];
    thresholdRef.current=.018;
    setScore(0);
    setCurrentBeat(0);
    setStepStates(runPattern.map(()=> 'waiting'));
    phaseRef.current='countIn';
    setPhase('countIn');
    setStatus(t('rhythmCountIn'));

    let analyser:AnalyserNode|null=null;
    let context:AudioContext|null=null;
    let stream:MediaStream|null=null;
    const AudioContextConstructor=window.AudioContext||(window as ExtendedWindow).webkitAudioContext;
    if(inputModeRef.current==='microphone'){
      if(!navigator.mediaDevices?.getUserMedia||!AudioContextConstructor){
        phaseRef.current='unsupported';
        setPhase('unsupported');
        setStatus(t('rhythmUnsupported'));
        return;
      }
      try{
        context=new AudioContextConstructor({latencyHint:'interactive'});
        contextRef.current=context;
        await context.resume();
        if(!audioAttempt.current.isCurrent(attempt)){void context.close().catch(()=>{});return}
        stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
        if(!audioAttempt.current.isCurrent(attempt)){
          stream.getTracks().forEach(track=>track.stop());
          void context.close().catch(()=>{});
          return;
        }
        streamRef.current=stream;
        analyser=context.createAnalyser();
        analyser.fftSize=2048;
        analyser.smoothingTimeConstant=0;
        context.createMediaStreamSource(stream).connect(analyser);
        analyserRef.current=analyser;
      }catch(error){
        stream?.getTracks().forEach(track=>track.stop());
        if(context&&context.state!=='closed')void context.close().catch(()=>{});
        if(!audioAttempt.current.isCurrent(attempt))return;
        contextRef.current=null;
        streamRef.current=null;
        analyserRef.current=null;
        const name=(error as DOMException)?.name;
        const denied=name==='NotAllowedError'||name==='PermissionDeniedError';
        phaseRef.current=denied?'denied':'error';
        setPhase(phaseRef.current);
        setStatus(denied?t('rhythmPermissionDenied'):t('rhythmMicError'));
        return;
      }
    }else if(AudioContextConstructor){
      try{
        context=new AudioContextConstructor({latencyHint:'interactive'});
        contextRef.current=context;
        await context.resume();
        if(!audioAttempt.current.isCurrent(attempt)){void context.close().catch(()=>{});return}
      }catch{
        if(context&&context.state!=='closed')void context.close().catch(()=>{});
        contextRef.current=null;
        context=null;
      }
    }
    if(!audioAttempt.current.isCurrent(attempt))return;

    const countInStarted=performance.now();
    const playStarted=countInStarted+beatMs*4;
    roundStartedAtRef.current=playStarted;
    const buffer=analyser?new Float32Array(analyser.fftSize):null;
    let lastSampleAt=0;
    let lastClickBeat=-1;
    const tick=(now:number)=>{
      if(!audioAttempt.current.isCurrent(attempt))return;
      if(now<playStarted){
        const countBeat=Math.min(3,Math.floor((now-countInStarted)/beatMs));
        setCurrentBeat(countBeat);
        if(context&&countBeat!==lastClickBeat){
          playBeatClick(context,countBeat===0);
          lastClickBeat=countBeat;
        }
        if(analyser&&buffer&&now-lastSampleAt>=35){
          lastSampleAt=now;
          analyser.getFloatTimeDomainData(buffer);
          let sum=0;
          for(const sample of buffer)sum+=sample*sample;
          baselineRef.current.push(Math.sqrt(sum/buffer.length));
        }
      }else{
        if(phaseRef.current==='countIn'){
          phaseRef.current='playing';
          setPhase('playing');
          setStatus(t('rhythmPlayPrompt'));
          const base=median(baselineRef.current);
          thresholdRef.current=Math.min(.08,Math.max(.012,base*2.6));
        }
        const elapsed=now-playStarted;
        const activeBeat=Math.min(totalBeats-1,Math.floor(elapsed/beatMs));
        setCurrentBeat(activeBeat);
        if(inputModeRef.current==='tap'&&context&&activeBeat!==lastClickBeat){
          playBeatClick(context,activeBeat===0);
          lastClickBeat=activeBeat;
        }
        if(analyser&&buffer&&now-lastSampleAt>=35){
          lastSampleAt=now;
          analyser.getFloatTimeDomainData(buffer);
          let sum=0;
          for(const sample of buffer)sum+=sample*sample;
          const rms=Math.sqrt(sum/buffer.length);
          samplesRef.current.push({timeMs:elapsed,active:rms>thresholdRef.current});
        }
        if(elapsed>=totalMs+60){
          const result=inputModeRef.current==='tap'
            ?scoreTapRhythm(runPattern,tapsRef.current,beatMs)
            :scoreMicrophoneRhythm(runPattern,samplesRef.current,beatMs);
          const safeSteps=result.steps as RhythmRocketStepState[];
          phaseRef.current='complete';
          setPhase('complete');
          setScore(result.score);
          setStepStates(safeSteps);
          setStatus(t('rhythmScoreHint'));
          releaseAudio();
          recordReward({kind:'rhythm',beats:totalBeats,score:result.score});
          return;
        }
      }
      rafRef.current=requestAnimationFrame(tick);
    };
    rafRef.current=requestAnimationFrame(tick);
  },[pattern,releaseAudio,t]);

  const stopFlight=useCallback(()=>{
    releaseAudio();
    phaseRef.current='ready';
    setPhase('ready');
    setCurrentBeat(-1);
    setScore(0);
    setStepStates(patternRef.current.map(()=> 'waiting'));
    setStatus(t('rhythmReadyHint'));
  },[releaseAudio,t]);

  const changeInputMode=useCallback((next:RhythmRocketInputMode)=>{
    if(['countIn','playing'].includes(phaseRef.current))return;
    releaseAudio();
    inputModeRef.current=next;
    setInputMode(next);
    phaseRef.current='ready';
    setPhase('ready');
    setCurrentBeat(-1);
    setScore(0);
    setStepStates(patternRef.current.map(()=> 'waiting'));
    setStatus(t('rhythmReadyHint'));
  },[releaseAudio,t]);

  const replay=useCallback(()=>{void startFlight(patternRef.current)},[startFlight]);
  const nextFlight=useCallback(()=>{
    const nextLevel=level+1;
    const nextPattern=rhythmPatternForLevel(nextLevel);
    setLevel(nextLevel);
    void startFlight(nextPattern);
  },[level,startFlight]);
  const tapBeat=useCallback(()=>{
    if(phaseRef.current!=='playing')return;
    const beatMs=60000/tempoRef.current;
    const totalMs=rhythmPatternBeats(patternRef.current)*beatMs;
    const tapTime=performance.now()-roundStartedAtRef.current;
    if(Number.isFinite(tapTime)&&tapTime>=0&&tapTime<totalMs+beatMs)tapsRef.current.push(tapTime);
  },[]);

  return <RhythmRocketView
    t={t}
    phase={phase}
    inputMode={inputMode}
    setInputMode={changeInputMode}
    tempo={tempo}
    setTempo={setTempo}
    level={level}
    pattern={pattern}
    currentBeat={currentBeat}
    stepStates={stepStates}
    score={score}
    status={status}
    onStart={()=>void startFlight(pattern)}
    onStop={stopFlight}
    onReplay={replay}
    onNextRound={nextFlight}
    onTapBeat={tapBeat}
  />;
}
