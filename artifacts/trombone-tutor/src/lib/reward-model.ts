export type MissionId='first-sound'|'steady-tone'|'three-notes'|'first-melody'|'two-bars'|'first-echo'|'three-echoes'|'one-minute';
export type PracticeMode='pitch'|'composer'|'echo';
export type RewardEvent=
  |{kind:'pitch';soundSeconds:number;steadySeconds:number;masteredNote?:string}
  |{kind:'melody';notes:number;bars:number}
  |{kind:'echo';notes:number};
export type RewardProgress={
  version:1;
  soundSeconds:number;
  longestSteadySeconds:number;
  masteredNotes:string[];
  melodyNotes:number;
  melodyBars:number;
  echoes:number;
  completed:MissionId[];
};
export type Mission={id:MissionId;mode:PracticeMode;xp:number;target:number;value:(state:RewardProgress)=>number};
const wholeSeconds=(seconds:number)=>Math.floor(seconds+1e-6);
export const MISSIONS:Mission[]=[
  {id:'first-sound',mode:'pitch',xp:20,target:5,value:s=>wholeSeconds(s.soundSeconds)},
  {id:'steady-tone',mode:'pitch',xp:40,target:3,value:s=>wholeSeconds(s.longestSteadySeconds)},
  {id:'three-notes',mode:'pitch',xp:50,target:3,value:s=>s.masteredNotes.length},
  {id:'first-melody',mode:'composer',xp:30,target:4,value:s=>s.melodyNotes},
  {id:'two-bars',mode:'composer',xp:50,target:2,value:s=>s.melodyBars},
  {id:'first-echo',mode:'echo',xp:40,target:1,value:s=>s.echoes},
  {id:'three-echoes',mode:'echo',xp:60,target:3,value:s=>s.echoes},
  {id:'one-minute',mode:'pitch',xp:60,target:60,value:s=>wholeSeconds(s.soundSeconds)},
];
export const MEDALS=[
  {id:'first-step',required:1},
  {id:'rising-star',required:3},
  {id:'music-hero',required:5},
  {id:'all-rounder',required:8},
] as const;
export function emptyRewards():RewardProgress{
  return {version:1,soundSeconds:0,longestSteadySeconds:0,masteredNotes:[],melodyNotes:0,melodyBars:0,echoes:0,completed:[]};
}
export function totalXp(state:RewardProgress){
  return MISSIONS.reduce((sum,m)=>sum+(state.completed.includes(m.id)?m.xp:0),0);
}
export function levelFor(state:RewardProgress){return Math.floor(totalXp(state)/100)+1}
const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function parseRewards(value:unknown):RewardProgress{
  if(!value||typeof value!=='object')return emptyRewards();
  const s=value as Partial<RewardProgress>;
  if(s.version!==1)return emptyRewards();
  const result=emptyRewards();
  for(const key of ['soundSeconds','longestSteadySeconds','melodyNotes','melodyBars','echoes'] as const){
    if(finite(s[key]))result[key]=s[key] as number;
  }
  result.masteredNotes=Array.isArray(s.masteredNotes)?[...new Set(s.masteredNotes.filter((n):n is string=>typeof n==='string'&&n.length<60))].slice(0,256):[];
  result.completed=Array.isArray(s.completed)?MISSIONS.filter(m=>s.completed?.includes(m.id)).map(m=>m.id):[];
  return result;
}
export function applyRewardEvent(current:RewardProgress,event:RewardEvent):RewardProgress{
  const next={...current};
  if(event.kind==='pitch'){
    if(!finite(event.soundSeconds)||!finite(event.steadySeconds))return current;
    next.soundSeconds+=Math.min(event.soundSeconds,2);
    next.longestSteadySeconds=Math.max(next.longestSteadySeconds,event.steadySeconds);
    if(event.masteredNote&&!next.masteredNotes.includes(event.masteredNote)){
      next.masteredNotes=[...next.masteredNotes,event.masteredNote].slice(0,256);
    }
  }else if(event.kind==='melody'){
    if(!finite(event.notes)||!finite(event.bars))return current;
    next.melodyNotes=Math.max(current.melodyNotes,event.notes);
    next.melodyBars=Math.max(current.melodyBars,event.bars);
  }else{
    if(!finite(event.notes)||event.notes<2)return current;
    next.echoes++;
  }
  next.completed=MISSIONS.filter(m=>current.completed.includes(m.id)||m.value(next)>=m.target).map(m=>m.id);
  return next;
}

/** Samples microphone activity, not button clicks or reference-note playback. */
export class PitchRewardTracker{
  private lastTime:number|null=null;
  private pendingSeconds=0;
  private steadySeconds=0;
  private noteKey:string|null=null;
  private announcedNote:string|undefined;
  sample(now:number,note:string|null,correct:boolean,emit:(event:RewardEvent)=>void){
    if(this.lastTime!==null&&now-this.lastTime>400){
      this.steadySeconds=0;this.noteKey=null;this.announcedNote=undefined;
    }
    const elapsed=this.lastTime===null?0:Math.max(0,Math.min(.2,(now-this.lastTime)/1000));
    this.lastTime=now;
    if(note===null){
      this.steadySeconds=0;this.noteKey=null;this.announcedNote=undefined;
      return;
    }
    this.pendingSeconds+=elapsed;
    if(correct){
      if(this.noteKey!==note){this.steadySeconds=0;this.announcedNote=undefined}
      this.steadySeconds+=elapsed;this.noteKey=note;
    }else{
      this.steadySeconds=0;this.noteKey=null;this.announcedNote=undefined;
    }
    const mastered=this.steadySeconds>=1&&this.announcedNote!==note;
    if(this.pendingSeconds>=1||mastered){
      emit({kind:'pitch',soundSeconds:this.pendingSeconds,steadySeconds:this.steadySeconds,...(mastered?{masteredNote:note}:{})});
      this.pendingSeconds=0;
      if(mastered)this.announcedNote=note;
    }
  }
}
