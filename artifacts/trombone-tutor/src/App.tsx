import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Link, Redirect, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { Activity, ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, Disc3, FolderOpen, Home, Library, ListMusic, Mic, MicOff, Minus, Music2, Play, Plus, RotateCcw, Settings as SettingsIcon, Share2, Square, Target, Trash2, Volume2, X } from 'lucide-react';
import ComposerMode from '@/components/composer-mode';
import EchoMode from '@/components/echo-mode';
import MiniMissions from '@/components/mini-missions';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {recordReward,useRewards} from '@/hooks/use-rewards';
import {levelFor,PitchRewardTracker,totalXp} from '@/lib/reward-model';
import {studentRankForLevel} from '@/lib/student-ranks';
import {AudioAttempt} from '@/lib/audio-attempt';
import { autoCorrelate } from '@/lib/pitch-detection';
import {frequencyForMidi,toWrittenMidi,type InstrumentMode} from '@/lib/instrument-pitch';
import {loadSavedMelodies,persistSavedMelodies} from '@/lib/composer-saved-melodies';
import { getTranslator, isLanguageCode, LANGUAGE_OPTIONS, type LanguageCode, type Translate } from '@/lib/locales';

type NoteDuration = 'whole'|'half'|'quarter'|'eighth';
type MusicalNote = { pitch:number; accidental:'natural'|'sharp'|'flat'; duration:NoteDuration; rest:boolean };
type Exercise = { id:string; title:string; description:string; difficulty:'beginner'|'intermediate'; tempo:number; targetRange:{min:number;max:number}; melody:MusicalNote[]; updatedAt:string };
type UserSettings = { notationSystem:'international'|'solfege'|'german'; referenceA4:number; mode:'student'|'teacher'; calibrationCents:number };
type PracticeSession = { id:string; date:string; durationSeconds:number; pitchAccuracy:number; readingAccuracy:number; completedExerciseIds:string[] };
const queryClient = new QueryClient();
const STORE = { settings:'trombone-settings', exercises:'trombone-exercises', history:'trombone-history', instrument:'trombone-instrument' };
const LANGUAGE_STORE = 'trombone-language';
const defaults:UserSettings = { notationSystem:'international', referenceA4:442, mode:'student', calibrationCents:0 };
const allowedReferenceA4=[440,441,442,443];
const samples:Exercise[] = [
 {id:'long-tones',title:'Long tones in Bb',description:'Steady breath and centered tone. Hold each note for four slow beats.',difficulty:'beginner',tempo:68,targetRange:{min:46,max:53},melody:[{pitch:46,accidental:'natural',duration:'whole',rest:false},{pitch:48,accidental:'natural',duration:'whole',rest:false},{pitch:50,accidental:'natural',duration:'whole',rest:false},{pitch:53,accidental:'natural',duration:'whole',rest:false}],updatedAt:new Date().toISOString()},
 {id:'stepwise-warmup',title:'Easy stepwise warm-up',description:'A gentle walk up and back down the staff. Keep the air moving.',difficulty:'beginner',tempo:82,targetRange:{min:48,max:57},melody:[48,50,52,53,55,53,52,50].map(p=>({pitch:p,accidental:'natural' as const,duration:'quarter' as const,rest:false})),updatedAt:new Date().toISOString()},
 {id:'articulation-study',title:'Measured articulation',description:'Crisp starts, relaxed releases. Let each note speak clearly.',difficulty:'intermediate',tempo:96,targetRange:{min:48,max:60},melody:[48,52,55,60,55,52].map(p=>({pitch:p,accidental:'natural' as const,duration:'quarter' as const,rest:false})),updatedAt:new Date().toISOString()},
 {id:'interval-colors',title:'Interval colors',description:'Listen for the shape of each fourth and bring the phrase home.',difficulty:'intermediate',tempo:76,targetRange:{min:43,max:58},melody:[43,48,53,58,53,48,43].map(p=>({pitch:p,accidental:'natural' as const,duration:'half' as const,rest:false})),updatedAt:new Date().toISOString()}
];
function readJson<T>(key:string,fallback:T):T { try { const value=localStorage.getItem(key); return value?JSON.parse(value) as T:fallback; } catch { return fallback; } }
function writeJson(key:string,value:unknown) { try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* local-only persistence may be unavailable */ } }
function getExercises():Exercise[] { const saved=readJson<Exercise[]|null>(STORE.exercises,null); if(saved)return saved; writeJson(STORE.exercises,samples); return samples; }
const noteNames=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const solfege=['Do','Do♯','Re','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'];
const german=['C','Cis','D','Es','E','F','Fis','G','As','A','B','H'];
function diatonicStep(midi:number) {
 const pc=((midi%12)+12)%12, octave=Math.floor(midi/12)-1;
 const lowerPc=pc===3?4:pc===8?9:pc===10?11:([0,2,4,5,7,9,11].filter(n=>n<=pc).at(-1)??11);
 const letter=[0,2,4,5,7,9,11].indexOf(lowerPc);
 return octave*7+letter;
}
function randomStaffPitch() {
 const pitches=Array.from({length:4},(_,index)=>[0,2,4,5,7,9,11].map(pc=>(index+3)*12+pc)).flat().filter(p=>p>=40&&p<=81);
 pitches.push(82);
 return pitches[Math.floor(Math.random()*pitches.length)];
}
function pitchName(midi:number,system:UserSettings['notationSystem']='international',accidental?:MusicalNote['accidental']) {
 const pc=((Math.round(midi)%12)+12)%12, octave=Math.floor(midi/12)-1;
 let name=(system==='solfege'?solfege:system==='german'?german:noteNames)[pc];
 if(accidental==='flat' && system==='international') name=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'][pc];
 if(accidental==='sharp' && system==='international') name=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][pc];
 return `${name}${octave}`;
}
function writtenName(midi:number,system:UserSettings['notationSystem'],accidental:MusicalNote['accidental']) {
 const base=pitchName(midi,system), octave=base.match(/\d+$/)?.[0]??'', letter=base.replace(/\d+$/,'');
 if(accidental==='natural')return base;
 if(system==='solfege') {
  const naturalSyllables=['Do','Do','Re','Re','Mi','Fa','Fa','Sol','Sol','La','La','Si'];
  const syllable=naturalSyllables[((midi%12)+12)%12];
  return `${syllable}${accidental==='sharp'?'♯':'♭'}${octave}`;
 }
 if(system==='german') {
  if(accidental==='flat'&&letter==='H')return `B${octave}`;
  if(accidental==='sharp')return `${letter}is${octave}`;
  if(accidental==='flat'&&letter==='E')return `Es${octave}`;
  if(accidental==='flat'&&letter==='A')return `As${octave}`;
 }
 return `${letter}${accidental==='sharp'?'♯':'♭'}${octave}`;
}
function naturalPitches() {
 return Array.from({length:5},(_,i)=>[0,2,4,5,7,9,11].map(pc=>(i+2)*12+pc)).flat().filter(p=>p>=40&&p<=82);
}
function formatDuration(s:number) { return `${Math.floor(s/60)}m ${s%60}s`; }
function uid() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`; }

function App() {
 const [settings,setSettings]=useState<UserSettings>(()=>{const saved=readJson<UserSettings>(STORE.settings,defaults);return {...saved,referenceA4:allowedReferenceA4.includes(saved.referenceA4)?saved.referenceA4:defaults.referenceA4}});
 const [instrument,setInstrument]=useState<InstrumentMode>(()=>readJson(STORE.instrument,'trombone'));
 const [language,setLanguage]=useState<LanguageCode>(()=>{try{const stored=localStorage.getItem(LANGUAGE_STORE);return stored&&isLanguageCode(stored)?stored:'en'}catch{return 'en'}});
 const t=useMemo(()=>getTranslator(language),[language]);
 const [history,setHistory]=useState<PracticeSession[]>(()=>readJson(STORE.history,[]));
 const [toast,setToast]=useState('');
 useEffect(()=>writeJson(STORE.settings,settings),[settings]);
 useEffect(()=>writeJson(STORE.instrument,instrument),[instrument]);
 useEffect(()=>{try{localStorage.setItem(LANGUAGE_STORE,language)}catch{/* Keep language selection for this session. */}document.documentElement.lang=language;document.title=t('appTitle')},[language,t]);
 useEffect(()=>writeJson(STORE.history,history),[history]);
 const notify=useCallback((text:string)=>{setToast(text);window.setTimeout(()=>setToast(''),2600)},[]);
 const record=useCallback((session:Partial<PracticeSession>)=>{
  setHistory(prev=>[{id:uid(),date:new Date().toISOString(),durationSeconds:session.durationSeconds??0,pitchAccuracy:session.pitchAccuracy??0,readingAccuracy:session.readingAccuracy??0,completedExerciseIds:session.completedExerciseIds??[]},...prev].slice(0,100));
 },[]);
 return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/,'')}>
      <ErrorBoundary resetKey="trombone"><Shell settings={settings} setReferenceA4={referenceA4=>setSettings(current=>({...current,referenceA4}))} instrument={instrument} setInstrument={setInstrument} language={language} setLanguage={setLanguage} t={t} notify={notify} record={record}/></ErrorBoundary>
  {toast&&<div className="toastline" role="status" data-testid="status-toast">{toast}</div>}
  <Toaster/>
 </WouterRouter></TooltipProvider></QueryClientProvider>;
}
 function Shell({settings,setReferenceA4,instrument,setInstrument,language,setLanguage,t,notify,record}:{settings:UserSettings;setReferenceA4:(referenceA4:number)=>void;instrument:InstrumentMode;setInstrument:(mode:InstrumentMode)=>void;language:LanguageCode;setLanguage:(language:LanguageCode)=>void;t:Translate;notify:(s:string)=>void;record:(s:Partial<PracticeSession>)=>void}) {
  const [location,setLocation]=useLocation();
 const {progress}=useRewards();
 const xp=totalXp(progress);
 const studentLevel=levelFor(progress);
 const studentRank=studentRankForLevel(studentLevel,language);
 const previousXp=useRef(xp);
 useEffect(()=>{
   if(xp>previousXp.current){
     const gained=xp-previousXp.current;
     const gainedLevel=studentLevel>Math.floor(previousXp.current/100)+1;
     notify(gainedLevel?t('rankUnlocked',{rank:studentRank,xp:gained}):t('missionReward',{xp:gained}));
   }
   previousXp.current=xp;
 },[xp,studentLevel,studentRank,notify,t]);
  const pitchTrainer=<PitchPage settings={settings} setReferenceA4={setReferenceA4} instrument={instrument} setInstrument={setInstrument} t={t} record={record} notify={notify}/>;
   const composer=<ComposerMode key="advanced" mode="advanced" referenceA4={settings.referenceA4} instrument={instrument} setInstrument={setInstrument} t={t} notify={notify}/>;
   const simpleComposer=<ComposerMode key="simple" mode="simple" referenceA4={settings.referenceA4} instrument={instrument} setInstrument={setInstrument} t={t} notify={notify} onOpenFullComposer={()=>setLocation('/composer')}/>;
   const echo=<EchoMode referenceA4={settings.referenceA4} instrument={instrument} setInstrument={setInstrument} t={t}/>;
  const modeOptions=[
   {id:'pitch',path:'/pitch',label:t('pitchTrainer'),icon:AudioLines,active:location==='/'||location==='/pitch',testId:'link-mode-pitch'},
   {id:'composer',path:'/composer',label:t('composer'),icon:ListMusic,active:location==='/composer',testId:'link-mode-composer'},
   {id:'simple-composer',path:'/composer/simple',label:t('simpleComposer'),icon:Music2,active:location==='/composer/simple',testId:'link-mode-simple-composer'},
   {id:'echo',path:'/echo',label:t('echoMode'),icon:Volume2,active:location==='/echo',testId:'link-mode-echo'},
   {id:'missions',path:'/missions',label:t('miniMissions'),icon:Target,active:location==='/missions',testId:'link-mode-missions'},
  ];
  const currentMode=modeOptions.find(mode=>mode.active)??modeOptions[0];
  const CurrentModeIcon=currentMode.icon;
 return <div className="app-shell pitch-only-shell">
  <main className="main-area">
   <header className="topbar pitch-only-topbar">
     <Brand t={t}/>
      <nav className="topbar-menus" aria-label={t('modes')}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="topbar-dropdown-trigger mode-switcher-trigger" aria-label={`${t('modes')}: ${currentMode.label}`} data-testid="button-select-mode"><CurrentModeIcon size={16}/><span>{currentMode.label}</span><ChevronDown size={14}/></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={7} className="mode-switcher-content">
            <DropdownMenuLabel>{t('modes')}</DropdownMenuLabel>
            <DropdownMenuSeparator/>
            {modeOptions.map(mode=>{
              const Icon=mode.icon;
              return <DropdownMenuItem key={mode.id} className="mode-switcher-item" data-current={mode.active} aria-current={mode.active?'page':undefined} data-testid={mode.testId} onSelect={()=>setLocation(mode.path)}>
                <Icon size={16}/><span>{mode.label}</span>
                {mode.id==='missions'&&<span className="missions-beta-badge" data-testid="badge-missions-beta">{t('echoBeta')}</span>}
                {mode.active&&<Check size={15} className="mode-switcher-check"/>}
              </DropdownMenuItem>;
            })}
          </DropdownMenuContent>
        </DropdownMenu>
        {(location==='/composer'||location==='/composer/simple')&&<ComposerSavedMelodiesMenu t={t} notify={notify}/>}
     </nav>
     <label className="language-control"><span>{t('language')}</span><select aria-label={t('language')} value={language} onChange={event=>{if(isLanguageCode(event.target.value))setLanguage(event.target.value)}} data-testid="select-language">{LANGUAGE_OPTIONS.map(option=><option key={option.code} value={option.code}>{option.label}</option>)}</select></label>
   </header>
   <Switch>
     <Route path="/composer/simple">{simpleComposer}</Route>
     <Route path="/composer">{composer}</Route>
      <Route path="/echo">{echo}</Route>
      <Route path="/missions"><MiniMissions language={language} t={t}/></Route>
     <Route path="/rhythm"><Redirect to="/"/></Route>
    <Route path="/">{pitchTrainer}</Route>
    <Route path="/pitch">{pitchTrainer}</Route>
    <Route>{pitchTrainer}</Route>
   </Switch>
   <footer className="app-copyright">© 2026 Daniel Moretti. {t('allRightsReserved')}</footer>
  </main>
 </div>;
}
 function ComposerSavedMelodiesMenu({t,notify}:{t:Translate;notify:(message:string)=>void}) {
  const [melodies,setMelodies]=useState(loadSavedMelodies);
  const deleteMelody=(event:Event,id:string,name:string)=>{
    if(!window.confirm(t('confirmDeleteMelody',{name}))){event.preventDefault();return;}
    const next=loadSavedMelodies().filter(melody=>melody.id!==id);
    if(!persistSavedMelodies(next)){notify(t('savedMelodyStorageFailed'));event.preventDefault();return;}
    setMelodies(next);
    notify(t('melodyDeleted'));
  };
  return <DropdownMenu onOpenChange={open=>{if(open)setMelodies(loadSavedMelodies());}}>
    <DropdownMenuTrigger asChild>
      <button type="button" className="topbar-dropdown-trigger saved-melodies-taskbar" aria-label={t('savedMelodies')} data-testid="button-open-saved-melodies"><Library size={15}/>{t('savedMelodies')}<ChevronDown size={13}/></button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" sideOffset={7} className="saved-melodies-menu-content">
      <DropdownMenuLabel>{t('savedMelodies')}</DropdownMenuLabel>
      <DropdownMenuSeparator/>
      {melodies.length===0?<DropdownMenuItem disabled>{t('noSavedMelodies')}</DropdownMenuItem>:melodies.map(melody=>
        <DropdownMenuSub key={melody.id}>
          <DropdownMenuSubTrigger className="saved-melody-menu-trigger"><ListMusic size={15}/><span>{melody.name}</span></DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem onSelect={()=>window.dispatchEvent(new CustomEvent('composer-load-saved-melody',{detail:{id:melody.id}}))}><FolderOpen size={15}/>{t('loadMelody')}</DropdownMenuItem>
            <DropdownMenuItem className="saved-melody-delete-item" onSelect={event=>deleteMelody(event,melody.id,melody.name)}><Trash2 size={15}/>{t('deleteMelody')}</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
      <DropdownMenuSeparator/>
      <div className="saved-melodies-menu-hint">{t('savedMelodiesLocalHint')}</div>
    </DropdownMenuContent>
  </DropdownMenu>;
 }
 function Brand({t}:{t:Translate}){return <div className="brand"><span className="brand-mark"><Music2 size={21}/></span><div className="brand-name-line"><div className="brand-name">{t('pitchTrainer')}</div><span className="brand-version">{t('appVersion')}</span></div></div>}
function PageHead({eyebrow,title,description,action}:{eyebrow:string;title:string;description:string;action?:ReactNode}){return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>}
function Dashboard({history,notify}:{history:PracticeSession[];notify:(s:string)=>void}) {
 const last7=useMemo(()=>Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=d.toDateString();return {day:d.toLocaleDateString(undefined,{weekday:'narrow'}),seconds:history.filter(s=>new Date(s.date).toDateString()===key).reduce((a,s)=>a+s.durationSeconds,0)}}),[history]);
 const weekTime=last7.reduce((a,d)=>a+d.seconds,0); const scored=history.flatMap(s=>[s.pitchAccuracy,s.readingAccuracy].filter(v=>v>0));const average=scored.length?Math.round(scored.reduce((a,v)=>a+v,0)/scored.length):0;const exercisesDone=history.reduce((a,s)=>a+s.completedExerciseIds.length,0);
 return <div className="page-wrap"><PageHead eyebrow="Your practice room" title="Make a little music." description="A steady breath. A centered note. One good practice at a time."/>
  <div className="grid-main"><section className="hero-card card"><div className="hero-copy"><div className="eyebrow">A good place to begin</div><h2>Find your sound,<br/>one note at a time.</h2><p>Warm up your ear, settle your air, and let the music unfold at your own pace.</p><Link href="/pitch" className="button" data-testid="button-start-practice"><Mic size={17}/> Begin a practice</Link></div><div className="hero-icon"><AudioLines/></div></section>
   <section className="card card-pad"><div className="eyebrow">Your week, in practice</div><div className="stats-grid" style={{marginTop:15}}><div className="stat"><span className="label">Time played</span><strong>{weekTime?`${Math.floor(weekTime/60)}m`:'0m'}</strong><small>this week</small></div><div className="stat"><span className="label">Sessions</span><strong>{history.length}</strong><small>all time</small></div><div className="stat"><span className="label">Studies done</span><strong>{exercisesDone}</strong><small>completed</small></div></div><div className="chart" aria-label="Practice minutes across the last seven days" data-testid="chart-practice-week">{last7.map((day,i)=><div className="chart-bar-wrap" key={i}><div className={`chart-bar ${i===6?'current':''}`} style={{height:`${Math.max(5,day.seconds?Math.min(100,day.seconds/4):4)}%`}}/><span className="chart-label">{day.day}</span></div>)}</div><div className="metric-sub">A few minutes count. Keep showing up.</div></section></div>
  <div className="section-row"><h2 className="section-title">Choose your focus</h2><span className="eyebrow">Your tools</span></div>
   <div className="tool-grid">{[{href:'/pitch',icon:Activity,title:'Pitch trainer',text:'Hear the note. Find its center.'},{href:'/reading',icon:BookOpen,title:'Note reading',text:'Get to know the bass clef.'}].map(item=>{const Icon=item.icon;return <Link href={item.href} className="tool-card card" key={item.href} data-testid={`card-tool-${item.title.toLowerCase().replaceAll(' ','-')}`}><div className="tool-icon"><Icon/></div><h3>{item.title}</h3><p>{item.text}</p></Link>})}</div>
  <div className="grid-main" style={{marginTop:26}}><section><div className="section-row" style={{marginTop:0}}><h2 className="section-title">Recent sessions</h2><button className="text-link" onClick={()=>notify('Every session is saved on this device.')} data-testid="button-session-info">About your progress <ArrowRight size={14}/></button></div>{history.length?<div className="session-list">{history.slice(0,3).map(s=><div className="session-row" key={s.id} data-testid={`session-row-${s.id}`}><span>{new Date(s.date).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</span><strong>{formatDuration(s.durationSeconds)}</strong><span>Pitch {s.pitchAccuracy}% · Reading {s.readingAccuracy}%</span></div>)}</div>:<div className="card empty-state"><div className="tool-icon"><Disc3/></div><h3>Your first session starts here.</h3><p>Practice history stays private, right on this device.</p><Link href="/pitch" className="button primary" data-testid="button-first-session">Start with pitch</Link></div>}</section><section className="card card-pad"><div className="eyebrow">A note on progress</div><div className="metric-row" style={{marginTop:16}}><div className="metric-icon"><Target/></div><div><strong style={{font:'500 20px var(--app-font-serif)'}}>{average?`${average}% in tune`:'Your pace, your progress'}</strong><div className="metric-sub">Recent pitch & reading accuracy</div></div></div><p style={{fontSize:12,lineHeight:1.6,color:'#807667',margin:'19px 0 0'}}>A practice session needn't be long to matter. Even a few focused minutes help your ear, breath, and hands work together.</p><Link href="/exercises" className="text-link" style={{marginTop:14,textDecoration:'none'}} data-testid="link-exercise-library">Explore exercises <ArrowRight size={14}/></Link></section></div>
 </div>
}
function NotFound(){return <div className="page-wrap"><PageHead eyebrow="A wrong turn" title="Page not found" description="That practice room isn't here."/><Link href="/" className="button primary">Back to the practice room</Link></div>}

function Staff({pitch,answer,clickable,onClick,accidental,system='international',noteLabel,clef='bass'}:{pitch:number;answer?:string;clickable?:boolean;onClick?:(p:number)=>void;accidental?:MusicalNote['accidental'];system?:UserSettings['notationSystem'];noteLabel?:string;clef?:'bass'|'treble'}) {
 const lines=[104,116,128,140,152];
 // The bass glyph's dots straddle the F line; the treble glyph's spiral centers on the G line.
 const clefLineY=clef==='bass'?lines[1]+6:lines[2], bottomStep=clef==='bass'?18:30, topStep=bottomStep+8, pitchStep=diatonicStep(pitch), y=152-(pitchStep-bottomStep)*6;
 const noteLabelY=Math.max(10,y-69);
 const noteY=(p:number)=>152-(diatonicStep(p)-bottomStep)*6;
 const pc=((pitch%12)+12)%12;
 const shownAccidental=accidental??([3,8,10].includes(pc)?'flat':[1,6].includes(pc)?'sharp':'natural');
 const staffNotes=clickable?Array.from({length:17},(_,i)=>43+i):[];
 const ledgerSteps=[
  ...Array.from({length:Math.max(0,Math.floor((pitchStep-topStep)/2))},(_,i)=>topStep+2+i*2),
  ...Array.from({length:Math.max(0,Math.floor((bottomStep-pitchStep)/2))},(_,i)=>bottomStep-2-i*2)
 ];
 return <svg viewBox="0 0 560 205" className="note-staff" role="img" aria-label={`${clef==='bass'?'Bass':'Treble'} clef staff${pitch?`, note ${pitchName(pitch,system)}`:''}`} data-testid={`svg-${clef}-clef-staff`}>
   {lines.map(ly=><line key={ly} x1="40" y1={ly} x2="520" y2={ly} stroke="#857d6d" strokeWidth="1.2"/>)}<text x="55" y={clefLineY} dominantBaseline="central" fontSize="68" fill="#75664e" fontFamily="serif">{clef==='bass'?'𝄢':'𝄞'}</text>
   {ledgerSteps.map(step=>{const py=152-(step-bottomStep)*6;return <line key={`ledger${step}`} x1="268" y1={py} x2="304" y2={py} stroke="#877e6f" strokeWidth="1.2"/>})}
  {clickable?staffNotes.map(p=>{const py=noteY(p);const x=310;return <g key={p} onClick={()=>onClick?.(p)} style={{cursor:'pointer'}} data-testid={`staff-choice-${p}`}><circle cx={x} cy={py} r="4.7" fill={p===pitch?'#9a743c':'transparent'} stroke={p===pitch?'#9a743c':'transparent'}/><rect x="39" y={py-7} width="482" height="14" fill="transparent"/></g>}):null}
  {shownAccidental!=='natural'&&<text x="263" y={y+6} fontSize="22" fill="#594a34" fontFamily="serif">{shownAccidental==='sharp'?'♯':'♭'}</text>}
    {noteLabel&&<g><rect x="247" y={noteLabelY} width="78" height="34" rx="16" fill="#fff4d8" stroke="#f0d38e"/><text x="286" y={noteLabelY+23} textAnchor="middle" fontSize="24" fontWeight="800" fill="#5548b8" fontFamily="sans-serif">{noteLabel}</text></g>}
  <ellipse cx="286" cy={y} rx="9" ry="6.4" transform={`rotate(-18 286 ${y})`} fill={answer?'#58715d':'#9a743c'} stroke="#43392a" strokeWidth=".7"/>
  {!answer&&<line x1="294" y1={y} x2="294" y2={y<104?y+48:y-48} stroke="#554a3a" strokeWidth="1.4"/>}
  {answer&&<text x="314" y={y+5} fontSize="15" fill="#58715d" fontFamily="sans-serif">{answer}</text>}
 </svg>;
}
function ReadingPage({settings,record,notify}:{settings:UserSettings;record:(s:Partial<PracticeSession>)=>void;notify:(s:string)=>void}) {
 const [target,setTarget]=useState(randomStaffPitch);const [chosen,setChosen]=useState<number|null>(null);const [score,setScore]=useState({correct:0,total:0});const started=useRef(Date.now());
 const options=Array.from(new Set([target-5,target-3,target-2,target,target+2,target+4,target+5].filter(p=>p>=40&&p<=82&&([0,2,4,5,7,9,11].includes(p%12)||p===82)))).sort((a,b)=>a-b);
 const answer=(p:number)=>{if(chosen!==null)return;setChosen(p);const good=p===target;setScore(s=>({correct:s.correct+(good?1:0),total:s.total+1}));window.setTimeout(()=>{setTarget(randomStaffPitch());setChosen(null)},900);};
 const finish=()=>{if(score.total)record({durationSeconds:Math.max(1,Math.floor((Date.now()-started.current)/1000)),readingAccuracy:Math.round(score.correct/score.total*100)});notify('Reading practice saved to this device.');setScore({correct:0,total:0});started.current=Date.now()};
 return <div className="page-wrap"><PageHead eyebrow="Read the room" title="Meet the bass clef." description="Take your time. Read the note on the staff, then choose its name." action={<button className="button" onClick={finish} data-testid="button-finish-reading"><Check size={16}/> Save practice</button>}/>
  <div className="pitch-panel"><div className="card card-pad" style={{textAlign:'center',marginBottom:16}}><div className="eyebrow">Question {score.total+1}</div><Staff pitch={target}/><div className="notice" style={{maxWidth:530,margin:'0 auto'}}>Which note is shown? {chosen!==null&&(chosen===target?<strong> Nicely read.</strong>:<strong> The answer was {pitchName(target,settings.notationSystem)}.</strong>)}</div><div style={{display:'flex',justifyContent:'center',gap:24,marginTop:18,color:'#766c5d',fontSize:12}}><span data-testid="value-reading-score">Correct <strong>{score.correct}</strong></span><span>Accuracy <strong>{score.total?Math.round(score.correct/score.total*100):'—'}%</strong></span></div></div>
   <div className="answer-grid">{options.map(p=><button key={p} onClick={()=>answer(p)} className={`answer-button ${chosen===p?(p===target?'correct':'wrong'):''}`} data-testid={`button-answer-${p}`}>{pitchName(p,settings.notationSystem)}</button>)}</div>
   <p className="footer-note">Bass clef spans E2 to Bb5 · {settings.notationSystem==='international'?'International':settings.notationSystem==='solfege'?'Solfege':'German'} note names</p>
  </div>
 </div>;
}
function PitchPage({settings,setReferenceA4,instrument,setInstrument,t,record,notify}:{settings:UserSettings;setReferenceA4:(referenceA4:number)=>void;instrument:InstrumentMode;setInstrument:(mode:InstrumentMode)=>void;t:Translate;record:(s:Partial<PracticeSession>)=>void;notify:(s:string)=>void}) {
 const rewardTrackerRef=useRef(new PitchRewardTracker());
 const microphoneAttempt=useRef(new AudioAttempt());
 const referenceAttempt=useRef(new AudioAttempt());
 const pendingReference=useRef<AudioContext|null>(null);
 const [micState,setMicState]=useState<'idle'|'live'|'denied'|'unsupported'|'error'>('idle');
   const [detected,setDetected]=useState(0);const [target,setTarget]=useState(instrument==='trumpet'?58:instrument==='voice'?60:46);const [samplesSeen,setSamplesSeen]=useState(0);const [accurate,setAccurate]=useState(0);const [inputLevel,setInputLevel]=useState(0);const [needleCents,setNeedleCents]=useState(0);const [referencePlaying,setReferencePlaying]=useState(false);
   const streamRef=useRef<MediaStream|null>(null);const contextRef=useRef<AudioContext|null>(null);const heldToneRef=useRef<{context:AudioContext;oscillator:OscillatorNode;gain:GainNode}|null>(null);const rafRef=useRef(0);const started=useRef(0);const sampleCount=useRef(0);const goodCount=useRef(0);const smoothedCentsRef=useRef(0);const referenceA4Ref=useRef(settings.referenceA4);referenceA4Ref.current=settings.referenceA4;
  const targetRef=useRef(target);targetRef.current=target;
  const detectedMidi=detected?Math.round(69+12*Math.log2(detected/frequencyForMidi(69,settings.referenceA4))):null;
    const writtenTarget=toWrittenMidi(target,instrument),writtenDetectedMidi=detectedMidi===null?null:toWrittenMidi(detectedMidi,instrument),clef=instrument==='trombone'?'bass':'treble';
  const stopHeldReference=useCallback(()=>{
   referenceAttempt.current.cancel();
   pendingReference.current?.close().catch(()=>{});pendingReference.current=null;
   const voice=heldToneRef.current;if(!voice)return;
   heldToneRef.current=null;setReferencePlaying(false);
   const now=voice.context.currentTime;
   voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setTargetAtTime(.0001,now,.035);
   voice.oscillator.onended=()=>voice.context.close().catch(()=>{});
   try{voice.oscillator.stop(now+.16)}catch{voice.context.close().catch(()=>{})}
  },[]);
  const toggleHeldReference=async()=>{
   if(heldToneRef.current){stopHeldReference();return}
   if(pendingReference.current)return;
   const request=referenceAttempt.current.begin();
   const AudioContextConstructor=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!AudioContextConstructor){notify(t('audioUnavailable'));return}
   let audioContext:AudioContext|undefined;
   try {
    audioContext=new AudioContextConstructor({latencyHint:'interactive'});pendingReference.current=audioContext;await audioContext.resume();
    if(!referenceAttempt.current.isCurrent(request)){void audioContext.close().catch(()=>{});return}
    pendingReference.current=null;
    const oscillator=audioContext.createOscillator(),gain=audioContext.createGain(),filter=audioContext.createBiquadFilter();
    oscillator.type='sawtooth';oscillator.frequency.value=frequencyForMidi(target,settings.referenceA4);filter.type='lowpass';filter.frequency.value=850;
    gain.gain.setValueAtTime(.0001,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.14,audioContext.currentTime+.05);
    oscillator.connect(filter);filter.connect(gain);gain.connect(audioContext.destination);oscillator.start();
    heldToneRef.current={context:audioContext,oscillator,gain};setReferencePlaying(true);
   }catch{
      audioContext?.close().catch(()=>{});
      if(referenceAttempt.current.isCurrent(request)){pendingReference.current=null;notify(t('referenceStartFailed'))}
   }
  };
   const changeInstrument=(next:InstrumentMode)=>{setInstrument(next);setTarget(next==='trumpet'?58:next==='voice'?60:46);stopHeldReference();smoothedCentsRef.current=0;setNeedleCents(0)};
   const stopMic=useCallback(()=>{microphoneAttempt.current.cancel();cancelAnimationFrame(rafRef.current);streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;contextRef.current?.close().catch(()=>{});contextRef.current=null;smoothedCentsRef.current=0;setNeedleCents(0);setDetected(0);setInputLevel(0);setMicState('idle')},[]);
  useEffect(()=>()=>{microphoneAttempt.current.cancel();cancelAnimationFrame(rafRef.current);streamRef.current?.getTracks().forEach(t=>t.stop());contextRef.current?.close().catch(()=>{})},[]);
   useEffect(()=>()=>{referenceAttempt.current.cancel();pendingReference.current?.close().catch(()=>{});pendingReference.current=null;const voice=heldToneRef.current;if(voice){heldToneRef.current=null;try{voice.oscillator.stop()}catch{}voice.context.close().catch(()=>{})}},[]);
 const begin=async()=>{
   if(contextRef.current)return;
   const request=microphoneAttempt.current.begin();
  const AudioContextConstructor=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!navigator.mediaDevices?.getUserMedia||!AudioContextConstructor){setMicState('unsupported');return}
  let stream:MediaStream|undefined;
  let audioContext:AudioContext|undefined;
  try {
   audioContext=new AudioContextConstructor({latencyHint:'interactive'});contextRef.current=audioContext;
   await audioContext.resume();
     if(!microphoneAttempt.current.isCurrent(request)){void audioContext.close().catch(()=>{});return}
     stream=await navigator.mediaDevices.getUserMedia({audio:true});
     if(!microphoneAttempt.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());void audioContext.close().catch(()=>{});return}
     streamRef.current=stream;
    if(audioContext.state!=='running')await audioContext.resume();
     if(!microphoneAttempt.current.isCurrent(request)){stream.getTracks().forEach(track=>track.stop());void audioContext.close().catch(()=>{});return}
    sampleCount.current=0;goodCount.current=0;smoothedCentsRef.current=0;setNeedleCents(0);setSamplesSeen(0);setAccurate(0);setDetected(0);setInputLevel(0);rewardTrackerRef.current=new PitchRewardTracker();
   const source=audioContext.createMediaStreamSource(stream);
   const analyser=audioContext.createAnalyser();analyser.fftSize=4096;
   const silentOutput=audioContext.createGain();silentOutput.gain.value=0;
   source.connect(analyser);analyser.connect(silentOutput);silentOutput.connect(audioContext.destination);
    const buffer=new Float32Array(analyser.fftSize),sampleRate=audioContext.sampleRate;setMicState('live');started.current=Date.now();
   let lastRead=0;
   const loop=(now:number)=>{
     if(!microphoneAttempt.current.isCurrent(request))return;
    if(now-lastRead>90){
     lastRead=now;analyser.getFloatTimeDomainData(buffer);
     let energy=0;for(let i=0;i<buffer.length;i++)energy+=buffer[i]*buffer[i];
     const rms=Math.sqrt(energy/buffer.length);setInputLevel(Math.min(100,Math.round(rms*1250)));
      const f=autoCorrelate(buffer,sampleRate);
       if(f>35&&f<1200){
        setDetected(f);sampleCount.current++;
          const error=1200*Math.log2(f/frequencyForMidi(targetRef.current,referenceA4Ref.current));
          rewardTrackerRef.current.sample(now,heldToneRef.current?null:String(targetRef.current),Math.abs(error)<=25,event=>{
            recordReward(event);
          });
        const smoothed=smoothedCentsRef.current+(error-smoothedCentsRef.current)*.22;
        smoothedCentsRef.current=smoothed;setNeedleCents(smoothed);
        if(Math.abs(error)<=25)goodCount.current++;
        setSamplesSeen(sampleCount.current);setAccurate(goodCount.current);
       }else{
        rewardTrackerRef.current.sample(now,null,false,recordReward);
        setDetected(0);
        const smoothed=smoothedCentsRef.current*.82;
        smoothedCentsRef.current=smoothed;setNeedleCents(smoothed);
       }
    }
    rafRef.current=requestAnimationFrame(loop);
   };
   loop(0);
  }catch(e){
    stream?.getTracks().forEach(track=>track.stop());
    audioContext?.close().catch(()=>{});
    if(microphoneAttempt.current.isCurrent(request)){
      streamRef.current=null;contextRef.current=null;
      setMicState((e as DOMException)?.name==='NotAllowedError'?'denied':'error')
    }
  }
 };
  const finish=()=>{if(micState==='live'){const accuracy=sampleCount.current?Math.round(goodCount.current/sampleCount.current*100):0;record({durationSeconds:Math.max(1,Math.floor((Date.now()-started.current)/1000)),pitchAccuracy:accuracy});stopMic();notify(t('practiceSaved',{accuracy}))}};
    const nudge=(delta:number)=>{stopHeldReference();smoothedCentsRef.current=0;setNeedleCents(0);const min=instrument==='euphonium'?34:instrument==='trumpet'?46:instrument==='voice'?48:40,max=instrument==='euphonium'?69:instrument==='trumpet'?81:instrument==='voice'?79:72;setTarget(t=>Math.min(max,Math.max(min,t+delta)))};
  return <div className="page-wrap">{micState==='live'&&<div className="pitch-page-actions"><button className="button" onClick={finish} data-testid="button-save-pitch"><Check size={16}/> {t('finishPractice')}</button></div>}
        <div className="pitch-panel"><section className="card pitch-stage"><div className="pitch-content"><div className="pitch-controls"><div className="instrument-mode"><label htmlFor="select-instrument">{t('instrument')}</label><select id="select-instrument" value={instrument} onChange={event=>changeInstrument(event.target.value as InstrumentMode)} data-testid="select-instrument"><option value="trombone">{t('tromboneBass')}</option><option value="trumpet">{t('trumpetBbTreble')}</option><option value="euphonium">{t('euphoniumBbTreble')}</option><option value="horn">{t('frenchHornTreble')}</option><option value="voice">{t('voiceInC')}</option></select>{instrument==='trumpet'&&<small>{t('trumpetSoundsLower')}</small>}{instrument==='euphonium'&&<small>{t('euphoniumSoundsLower')}</small>}{instrument==='horn'&&<small>{t('hornSoundsLower')}</small>}</div><div className="instrument-mode"><label htmlFor="select-reference-a">{t('referenceTuning')}</label><select id="select-reference-a" value={settings.referenceA4} onChange={event=>{stopHeldReference();setReferenceA4(Number(event.target.value))}} data-testid="select-reference-a">{allowedReferenceA4.map(value=><option key={value} value={value}>{value} Hz</option>)}</select></div></div><div className="big-note" data-testid="value-target-note">{pitchName(writtenTarget,'solfege')}</div>
        <div className="pitch-notation"><Staff pitch={writtenTarget} clef={clef} system="solfege" noteLabel={pitchName(writtenTarget,'solfege').replace(/\d+$/,'')}/><div className="pitch-note-readouts"><div><span>{t('target')}</span><strong data-testid="value-target-note-name">{pitchName(writtenTarget,'solfege')}</strong></div><div><span>{t('heard')}</span><strong data-testid="value-detected-note">{writtenDetectedMidi===null?'—':pitchName(writtenDetectedMidi,'solfege')}</strong></div></div></div>
        <div className={`meter ${detected===0?'waiting':''}`} aria-label={t('pitchMeterLabel')}><div className="meter-correct-zone" aria-hidden="true"/><div className="meter-center"/><div className="meter-needle" style={{left:`calc(${Math.min(98,Math.max(2,50+needleCents/2))}% - 6px)`,background:detected===0?'#aab2c7':Math.abs(needleCents)<=25?'#31a979':Math.abs(needleCents)<=38?'#e9ad39':'#e97170'}}/></div><div className="meter-labels" style={{justifyContent:'center'}}><span>{t('inTune')}</span></div>
     <div className="pitch-actions"><button className="icon-button" onClick={()=>nudge(-1)} aria-label={t('lowerTarget')} data-testid="button-lower-target"><Minus size={18}/></button><button className={`button ${referencePlaying?'reference-active':''}`} onClick={toggleHeldReference} aria-pressed={referencePlaying} data-testid="button-play-reference">{referencePlaying?<Square size={17}/>:<Volume2 size={17}/>} {referencePlaying?t('stopListening'):t('listenToNote')}</button><button className="icon-button" onClick={()=>nudge(1)} aria-label={t('raiseTarget')} data-testid="button-raise-target"><Plus size={18}/></button></div>
     {micState==='live'?<button className="button dark" style={{marginTop:14}} onClick={finish} data-testid="button-stop-mic"><MicOff size={17}/> {t('finishListening')}</button>:<button className="button primary" style={{marginTop:14}} onClick={begin} data-testid="button-enable-mic"><Mic size={17}/> {micState==='denied'?t('tryMicrophoneAgain'):t('startListening')}</button>}
    {micState==='live'&&<div className="mic-feedback" data-testid="status-mic"><div className="mic-level" role="meter" aria-label={t('microphoneLevel')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={inputLevel}><span style={{width:`${inputLevel}%`}}/></div><span>{samplesSeen?t('listeningSamples',{count:samplesSeen,accuracy:Math.round(accurate/samplesSeen*100)}):inputLevel>3?t('soundDetectedHold'):t('microphoneOnPlay')}</span></div>}
  </div></section>
   {micState==='denied'&&<div className="notice" style={{marginTop:14}} data-testid="status-mic-denied"><strong>{t('microphonePermissionOff')}</strong> {t('microphonePermissionHelp')} {t('referenceTunerAvailable')}</div>}
   {micState==='unsupported'&&<div className="notice" style={{marginTop:14}}>{t('livePitchUnsupported')}</div>}
   {micState==='error'&&<div className="notice" style={{marginTop:14}}>{t('microphoneError')}</div>}
   <p className="footer-note">{t('headphonesTip')}</p></div>
 </div>;
}
export { autoCorrelate };
let sharedAudioContext:AudioContext|null=null;
function getAudioContext() {
 const Ctx=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 if(!Ctx)return null;
 if(!sharedAudioContext||sharedAudioContext.state==='closed')sharedAudioContext=new Ctx();
 return sharedAudioContext;
}
function playTone(frequency:number,seconds:number=.6,volume=.16) {
 try {
  const ctx=getAudioContext();if(!ctx)return;
  if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
  const osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
  osc.type='sawtooth';osc.frequency.value=frequency;filter.type='lowpass';filter.frequency.value=1050;
  gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(volume,ctx.currentTime+.035);gain.gain.setTargetAtTime(.0001,ctx.currentTime+Math.max(.04,seconds*.72),Math.max(.025,seconds*.12));
  osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+seconds+.12);
  osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();};
 }catch{/* Audio output unavailable. */}
}
function ExercisesPage({settings,notify,record}:{settings:UserSettings;notify:(s:string)=>void;record:(s:Partial<PracticeSession>)=>void}) {
 const [exercises,setExercises]=useState<Exercise[]>(getExercises);
 const [editing,setEditing]=useState<Exercise|null>(null);const [open,setOpen]=useState(false);const [completed,setCompleted]=useState<string[]>([]);
 useEffect(()=>writeJson(STORE.exercises,exercises),[exercises]);
 const create=()=>{setEditing({id:uid(),title:'',description:'',difficulty:'beginner',tempo:80,targetRange:{min:46,max:58},melody:[{pitch:48,accidental:'natural',duration:'quarter',rest:false},{pitch:50,accidental:'natural',duration:'quarter',rest:false},{pitch:53,accidental:'natural',duration:'half',rest:false}],updatedAt:new Date().toISOString()});setOpen(true)};
 const save=(item:Exercise)=>{setExercises(a=>a.some(e=>e.id===item.id)?a.map(e=>e.id===item.id?{...item,updatedAt:new Date().toISOString()}:e):[item,...a]);setOpen(false);notify('Exercise saved on this device.')};
 const remove=(id:string)=>{if(window.confirm('Delete this exercise from your library?')){setExercises(a=>a.filter(e=>e.id!==id));notify('Exercise removed.')}};
 const share=async(e:Exercise)=>{const data=JSON.stringify(e,null,2);try{if(navigator.share)await navigator.share({title:e.title,text:`${e.description}\n\nTrombone Tutor exercise:\n${data}`});else await navigator.clipboard.writeText(data);notify('Exercise ready to share.')}catch{try{await navigator.clipboard.writeText(data);notify('Exercise copied as JSON.')}catch{notify('Sharing is not available in this browser.')}}};
 const play=(e:Exercise)=>{let time=0;e.melody.forEach(n=>{const d=(n.duration==='whole'?4:n.duration==='half'?2:n.duration==='eighth'?.5:1)*60/e.tempo;window.setTimeout(()=>{if(!n.rest)playTone(frequencyForMidi(n.pitch,settings.referenceA4)*Math.pow(2,(n.accidental==='sharp'?1:n.accidental==='flat'?-1:0)/12),d*.8)},time*1000);time+=d});notify(`Playing ${e.title}`)};
 const markDone=(id:string)=>{setCompleted(c=>[...c,id]);record({durationSeconds:0,completedExerciseIds:[id]});notify('Exercise marked complete. Nice work.')};
 const beginner=exercises.filter(e=>e.difficulty==='beginner'), intermediate=exercises.filter(e=>e.difficulty==='intermediate');
 return <div className="page-wrap"><PageHead eyebrow="Keep a small repertoire" title="Your exercise shelf." description="A few guided studies, with room for the exercises you make yourself." action={<button className="button primary" onClick={create} data-testid="button-create-exercise"><Plus size={17}/> New exercise</button>}/>
  {exercises.length===0?<div className="card empty-state"><div className="tool-icon"><Library/></div><h3>An empty shelf, full of possibility.</h3><p>Create a short study that meets you where you are.</p><button className="button primary" onClick={create} data-testid="button-create-first-exercise">Create an exercise</button></div>:<>
   <div className="section-row" style={{marginTop:0}}><h2 className="section-title">Beginner studies</h2><span className="badge">{beginner.length} exercises</span></div>
   {beginner.length?<div className="exercise-list">{beginner.map(e=><ExerciseCard key={e.id} exercise={e} completed={completed.includes(e.id)} onPlay={()=>play(e)} onEdit={()=>{setEditing(e);setOpen(true)}} onDelete={()=>remove(e.id)} onShare={()=>share(e)} onComplete={()=>markDone(e.id)} dataTest={e.id}/>)}</div>:<div className="notice">No beginner studies yet. Create one for this shelf.</div>}
   <div className="section-row"><h2 className="section-title">Intermediate studies</h2><span className="badge">{intermediate.length} exercises</span></div>
   {intermediate.length?<div className="exercise-list">{intermediate.map(e=><ExerciseCard key={e.id} exercise={e} completed={completed.includes(e.id)} onPlay={()=>play(e)} onEdit={()=>{setEditing(e);setOpen(true)}} onDelete={()=>remove(e.id)} onShare={()=>share(e)} onComplete={()=>markDone(e.id)} dataTest={e.id}/>)}</div>:<div className="notice">No intermediate studies yet.</div>}
  </>}
  <p className="footer-note">Exercises and your library are saved only on this device.</p>
  {open&&editing&&<ExerciseModal exercise={editing} onClose={()=>setOpen(false)} onSave={save}/>}
 </div>;
}
function ExerciseCard({exercise,completed,onPlay,onEdit,onDelete,onShare,onComplete,dataTest}:{exercise:Exercise;completed:boolean;onPlay:()=>void;onEdit:()=>void;onDelete:()=>void;onShare:()=>void;onComplete:()=>void;dataTest:string}) {
 return <article className="exercise-card card" data-testid={`card-exercise-${dataTest}`}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}><span className="badge">{exercise.difficulty}</span><span style={{font:'10px var(--app-font-mono)',color:'#887d6b'}}>{exercise.tempo} BPM</span></div><div><h3>{exercise.title}</h3><p style={{marginTop:6}}>{exercise.description}</p></div><div style={{fontSize:11,color:'#847a69'}}>Range {pitchName(exercise.targetRange.min)} – {pitchName(exercise.targetRange.max)} · {exercise.melody.length} events</div><div className="mini-actions"><button className="button primary" onClick={onPlay} data-testid={`button-play-${dataTest}`}><Play size={14}/> Play</button><button className={`button ${completed?'dark':''}`} onClick={onComplete} data-testid={`button-complete-${dataTest}`}><Check size={14}/>{completed?'Done':'Complete'}</button><button className="icon-button" onClick={onShare} aria-label={`Share ${exercise.title}`} data-testid={`button-share-${dataTest}`}><Share2 size={15}/></button><button className="icon-button" onClick={onEdit} aria-label={`Edit ${exercise.title}`} data-testid={`button-edit-${dataTest}`}><SettingsIcon size={15}/></button><button className="icon-button" onClick={onDelete} aria-label={`Delete ${exercise.title}`} data-testid={`button-delete-${dataTest}`}><Trash2 size={15}/></button></div></article>;
}
function ExerciseModal({exercise,onClose,onSave}:{exercise:Exercise;onClose:()=>void;onSave:(e:Exercise)=>void}) {
 const [form,setForm]=useState(exercise);const set=(key:keyof Exercise,value:any)=>setForm(f=>({...f,[key]:value}));
 return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><form className="modal" onSubmit={e=>{e.preventDefault();if(form.title.trim())onSave({...form,title:form.title.trim()})}} data-testid="form-exercise"><div className="modal-head"><div><div className="eyebrow">Build your study</div><h2>{exercise.title?'Edit exercise':'New exercise'}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close exercise form" data-testid="button-close-exercise"><X size={17}/></button></div>
  <div className="form-grid"><div className="field wide"><label htmlFor="ex-title">Title</label><input id="ex-title" value={form.title} required onChange={e=>set('title',e.target.value)} placeholder="A name for this study" data-testid="input-exercise-title"/></div><div className="field wide"><label htmlFor="ex-description">Description</label><textarea id="ex-description" value={form.description} onChange={e=>set('description',e.target.value)} placeholder="What should the player focus on?" data-testid="input-exercise-description"/></div><div className="field"><label>Difficulty</label><select value={form.difficulty} onChange={e=>set('difficulty',e.target.value)} data-testid="select-exercise-difficulty"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option></select></div><div className="field"><label>Tempo · BPM</label><input type="number" min="40" max="200" value={form.tempo} onChange={e=>set('tempo',Number(e.target.value))} data-testid="input-exercise-tempo"/></div><div className="field"><label>Range low · MIDI</label><input type="number" min="40" max="80" value={form.targetRange.min} onChange={e=>set('targetRange',{...form.targetRange,min:Number(e.target.value)})} data-testid="input-exercise-range-min"/></div><div className="field"><label>Range high · MIDI</label><input type="number" min="40" max="82" value={form.targetRange.max} onChange={e=>set('targetRange',{...form.targetRange,max:Number(e.target.value)})} data-testid="input-exercise-range-max"/></div></div>
   <div className="notice" style={{marginTop:15}}>Starter melody includes {form.melody.length} notes.</div><div className="toolbar" style={{justifyContent:'flex-end',marginTop:20}}><button type="button" className="button" onClick={onClose} data-testid="button-cancel-exercise">Cancel</button><button className="button primary" type="submit" data-testid="button-save-exercise"><Check size={15}/> Save exercise</button></div>
 </form></div>;
}
function SettingsPage({settings,setSettings,notify}:{settings:UserSettings;setSettings:(s:UserSettings)=>void;notify:(s:string)=>void}) {
 const change=<K extends keyof UserSettings>(key:K,value:UserSettings[K])=>setSettings({...settings,[key]:value});
 const clearHistory=()=>{if(window.confirm('Clear all practice history saved on this device?')){localStorage.removeItem(STORE.history);window.location.reload()}};
 return <div className="page-wrap"><PageHead eyebrow="Make the room yours" title="Practice preferences." description="Tune your reference, choose how notes are named, and set the feel of your workspace."/>
  <div className="grid-main"><section className="card card-pad"><div className="eyebrow">How you read</div><div className="settings-row"><div><strong>Notation system</strong><small>Names used in training and scores</small></div><select value={settings.notationSystem} onChange={e=>change('notationSystem',e.target.value as UserSettings['notationSystem'])} data-testid="select-notation-system"><option value="international">International · C D E</option><option value="solfege">Solfege · Do Re Mi</option><option value="german">German · H / B</option></select></div><div className="settings-row"><div><strong>Reference A</strong><small>Pitch standard for synthesized tones</small></div><div style={{display:'flex',alignItems:'center',gap:8}}><input type="number" min="430" max="450" step="1" value={settings.referenceA4} onChange={e=>change('referenceA4',Math.min(450,Math.max(430,Number(e.target.value))))} style={{width:80,padding:10,border:'1px solid #dcd1bf',borderRadius:10,background:'#fffaf1'}} data-testid="input-reference-a"/><span style={{fontSize:11,color:'#8a806f'}}>Hz</span></div></div><div className="settings-row"><div><strong>Student / teacher mode</strong><small>Adjust the way practice prompts are framed</small></div><select value={settings.mode} onChange={e=>change('mode',e.target.value as UserSettings['mode'])} data-testid="select-mode"><option value="student">Student</option><option value="teacher">Teacher</option></select></div></section>
   <section className="card card-pad"><div className="eyebrow">Your instrument</div><div style={{display:'flex',gap:14,alignItems:'center',margin:'16px 0 20px'}}><div className="tool-icon" style={{width:52,height:52,margin:0}}><Music2/></div><div><strong style={{font:'500 20px var(--app-font-serif)'}}>Trombone in Bb</strong><div className="metric-sub">Concert pitch practice room</div></div></div><div className="field"><label>Fine tuning calibration</label><input type="range" min="-30" max="30" value={settings.calibrationCents} onChange={e=>change('calibrationCents',Number(e.target.value))} style={{accentColor:'#98713c'}} data-testid="input-settings-calibration"/></div><div style={{display:'flex',justifyContent:'space-between',fontSize:10,color:'#938976',marginTop:5}}><span>−30¢</span><strong>{settings.calibrationCents>0?'+':''}{settings.calibrationCents}¢</strong><span>+30¢</span></div><button className="button" style={{marginTop:18}} onClick={()=>playTone(frequencyForMidi(69,settings.referenceA4),1)} data-testid="button-test-reference"><Volume2 size={16}/> Test A reference</button></section></div>
  <div className="section-row"><h2 className="section-title">Your data stays yours</h2></div><section className="card card-pad"><div className="settings-row"><div><strong>Device-only practice data</strong><small>Preferences, exercises, and sessions are stored in this browser. No account, no sync.</small></div><span className="mode-chip">On this device</span></div><div className="settings-row"><div><strong>Reset your practice history</strong><small>Remove session summaries saved on this device.</small></div><button className="button danger" onClick={clearHistory} data-testid="button-clear-history"><Trash2 size={15}/> Clear history</button></div><div className="settings-row"><div><strong>Install for offline practice</strong><small>Add Trombone Tutor to your home screen to keep it close between sessions.</small></div><button className="button" onClick={()=>notify('Use your browser menu to Add to Home Screen. The practice room works offline after it has loaded once.')} data-testid="button-install-help"><CircleHelp size={15}/> How to install</button></div></section>
 </div>;
}
export default App;
