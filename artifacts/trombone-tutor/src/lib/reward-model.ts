export type MissionId='first-sound'|'steady-tone'|'three-notes'|'first-melody'|'two-bars'|'first-echo'|'three-echoes'|'one-minute'|'rhythm-rocket';
export type PracticeMode='pitch'|'composer'|'echo'|'rhythm';
export type RewardEvent=
  |{kind:'pitch';soundSeconds:number;steadySeconds:number;masteredNote?:string;holdId?:string}
  |{kind:'melody';notes:number;bars:number}
  |{kind:'echo';notes:number}
  |{kind:'rhythm';beats:number;score:number};
export type RewardProgress={
  version:3;
  soundSeconds:number;
  longestSteadySeconds:number;
  masteredNotes:string[];
  melodyNotes:number;
  melodyBars:number;
  echoes:number;
  rhythmRounds:number;
  completed:MissionId[];
  tiers:Record<MissionId,number>;
  missions:Record<MissionId,{value:number;notes:string[]}>;
  lastSteadyHold:string|null;
  lastNoteHold:string|null;
};
export type Mission={id:MissionId;mode:PracticeMode;xp:number;target:number;value:(state:RewardProgress)=>number};
const wholeSeconds=(seconds:number)=>Math.floor(seconds+1e-6);
export const MISSIONS:Mission[]=[
  {id:'first-sound',mode:'pitch',xp:20,target:5,value:s=>wholeSeconds(s.missions['first-sound'].value)},
  {id:'steady-tone',mode:'pitch',xp:40,target:1,value:s=>s.missions['steady-tone'].value},
  {id:'three-notes',mode:'pitch',xp:50,target:3,value:s=>s.missions['three-notes'].value},
  {id:'first-melody',mode:'composer',xp:30,target:1,value:s=>s.missions['first-melody'].value},
  {id:'two-bars',mode:'composer',xp:50,target:1,value:s=>s.missions['two-bars'].value},
  {id:'first-echo',mode:'echo',xp:40,target:1,value:s=>s.missions['first-echo'].value},
  {id:'three-echoes',mode:'echo',xp:60,target:3,value:s=>s.missions['three-echoes'].value},
  {id:'one-minute',mode:'pitch',xp:60,target:60,value:s=>wholeSeconds(s.missions['one-minute'].value)},
  {id:'rhythm-rocket',mode:'rhythm',xp:40,target:1,value:s=>s.missions['rhythm-rocket'].value},
];
export type MissionGoal={level:number;target:number;xp:number;minNotes:number;minBars:number;holdSeconds:number};
export function missionGoal(m:Mission,state:RewardProgress):MissionGoal{
  const tier=state.tiers[m.id];
  const goal={level:tier+1,target:m.target,xp:m.xp+10*tier,minNotes:0,minBars:0,holdSeconds:3};
  switch(m.id){
    case 'first-sound':goal.target=5+5*tier;break;
    case 'steady-tone':goal.target=1+tier;break;
    case 'three-notes':goal.target=3+tier;break;
    case 'first-melody':goal.target=1+tier;goal.minNotes=Math.min(4+tier,16);break;
    case 'two-bars':goal.target=Math.max(1,tier-5);goal.minBars=Math.min(2+tier,8);break;
    case 'first-echo':goal.target=Math.max(1,tier-2);goal.minNotes=Math.min(2+tier,5);break;
    case 'three-echoes':goal.target=3+tier;goal.minNotes=2;break;
    case 'one-minute':goal.target=60+30*tier;break;
    case 'rhythm-rocket':goal.target=1+tier;goal.minNotes=Math.min(4+Math.floor(tier/2),8);break;
  }
  return goal;
}
export const MEDALS=[
  {id:'first-step',required:1},
  {id:'rising-star',required:3},
  {id:'music-hero',required:5},
  {id:'all-rounder',required:8},
] as const;
export function emptyRewards():RewardProgress{
  return {
    version:3,soundSeconds:0,longestSteadySeconds:0,masteredNotes:[],melodyNotes:0,melodyBars:0,echoes:0,rhythmRounds:0,completed:[],
    tiers:Object.fromEntries(MISSIONS.map(m=>[m.id,0])) as RewardProgress['tiers'],
    missions:Object.fromEntries(MISSIONS.map(m=>[m.id,{value:0,notes:[] as string[]}])) as RewardProgress['missions'],
    lastSteadyHold:null,lastNoteHold:null,
  };
}
export function totalXp(state:RewardProgress){
  // Per-tier awards: base, base+10, base+20... Derived, so reloads never re-award XP.
  return MISSIONS.reduce((sum,m)=>{const n=state.tiers[m.id];return sum+n*m.xp+5*n*(n-1)},0);
}
export function levelFor(state:RewardProgress){return Math.floor(totalXp(state)/100)+1}
const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function parseRewards(value:unknown):RewardProgress{
  if(!value||typeof value!=='object')return emptyRewards();
  const s=value as Partial<Omit<RewardProgress,'version'>> & {version?:number};
  if(s.version!==1&&s.version!==2&&s.version!==3)return emptyRewards();
  const result=emptyRewards();
  for(const key of ['soundSeconds','longestSteadySeconds','melodyNotes','melodyBars','echoes','rhythmRounds'] as const){
    if(finite(s[key]))result[key]=s[key] as number;
  }
  result.masteredNotes=Array.isArray(s.masteredNotes)?[...new Set(s.masteredNotes.filter((n):n is string=>typeof n==='string'&&n.length<60))].slice(0,256):[];
  const completed=Array.isArray(s.completed)?MISSIONS.filter(m=>s.completed?.includes(m.id)).map(m=>m.id):[];
  for(const m of MISSIONS){
    const tier=s.version>=2?s.tiers?.[m.id]:undefined;
    result.tiers[m.id]=Math.max(completed.includes(m.id)?1:0,finite(tier)?Math.floor(Math.min(tier as number,100000)):0);
    if(s.version>=2){
      const saved=s.missions?.[m.id];
      if(finite(saved?.value))result.missions[m.id].value=saved!.value;
      if(Array.isArray(saved?.notes))result.missions[m.id].notes=[...new Set(saved.notes.filter((n):n is string=>typeof n==='string'&&n.length<60))].slice(0,256);
    }
  }
  if(s.version===1){
    // Completed challenges advance to level two without losing their old rewards.
    // Preserve partial cumulative playing and Echo progress for unfinished challenges.
    if(!completed.includes('first-sound'))result.missions['first-sound'].value=result.soundSeconds;
    if(!completed.includes('one-minute'))result.missions['one-minute'].value=result.soundSeconds;
    if(!completed.includes('three-notes'))result.missions['three-notes']={value:result.masteredNotes.length,notes:[...result.masteredNotes]};
    if(!completed.includes('three-echoes'))result.missions['three-echoes'].value=result.echoes;
  }
  result.lastSteadyHold=typeof s.lastSteadyHold==='string'?s.lastSteadyHold:null;
  result.lastNoteHold=typeof s.lastNoteHold==='string'?s.lastNoteHold:null;
  result.completed=MISSIONS.filter(m=>result.tiers[m.id]>0).map(m=>m.id);
  return result;
}
export function applyRewardEvent(current:RewardProgress,event:RewardEvent):RewardProgress{
  const next={...current,tiers:{...current.tiers},missions:Object.fromEntries(MISSIONS.map(m=>[m.id,{...current.missions[m.id],notes:[...current.missions[m.id].notes]}])) as RewardProgress['missions']};
  const newSteady=event.kind==='pitch'&&event.steadySeconds>=3&&!!event.holdId&&current.lastSteadyHold!==event.holdId;
  const newNote=event.kind==='pitch'&&!!event.masteredNote&&(!event.holdId||current.lastNoteHold!==event.holdId);
  if(event.kind==='pitch'){
    if(!finite(event.soundSeconds)||!finite(event.steadySeconds))return current;
    next.soundSeconds+=Math.min(event.soundSeconds,2);
    next.longestSteadySeconds=Math.max(next.longestSteadySeconds,event.steadySeconds);
    if(newSteady)next.lastSteadyHold=event.holdId??null;
    if(newNote)next.lastNoteHold=event.holdId??null;
    if(event.masteredNote&&!next.masteredNotes.includes(event.masteredNote)){
      next.masteredNotes=[...next.masteredNotes,event.masteredNote].slice(0,256);
    }
  }else if(event.kind==='melody'){
    if(!finite(event.notes)||!finite(event.bars))return current;
    next.melodyNotes=Math.max(current.melodyNotes,event.notes);
    next.melodyBars=Math.max(current.melodyBars,event.bars);
  }else if(event.kind==='echo'){
    if(!finite(event.notes)||event.notes<2)return current;
    next.echoes++;
  }else{
    if(!finite(event.beats)||event.beats<4||!finite(event.score)||event.score<60||event.score>100)return current;
    next.rhythmRounds++;
  }
  for(const m of MISSIONS){
    const goal=missionGoal(m,current);
    const p=next.missions[m.id];
    if(event.kind==='pitch'){
      if(m.id==='first-sound'||m.id==='one-minute')p.value+=Math.min(event.soundSeconds,2);
      if(m.id==='steady-tone'&&newSteady)p.value++;
      if(m.id==='three-notes'&&newNote){
        p.value++;
        if(!p.notes.includes(event.masteredNote!))p.notes.push(event.masteredNote!);
      }
    }
    if(event.kind==='melody'){
      if(m.id==='first-melody'&&event.notes>=goal.minNotes)p.value++;
      if(m.id==='two-bars'&&event.bars>=goal.minBars&&event.notes>=goal.minBars)p.value++;
    }
    if(event.kind==='echo'&&(m.id==='first-echo'||m.id==='three-echoes')&&event.notes>=goal.minNotes)p.value++;
    if(event.kind==='rhythm'&&m.id==='rhythm-rocket'&&event.beats>=goal.minNotes&&event.score>=60)p.value++;
    if(m.value(next)>=goal.target&&(m.id!=='three-notes'||p.notes.length>=3)){
      // At most one level per activity; each new level starts with fresh progress.
      next.tiers[m.id]++;
      next.missions[m.id]={value:0,notes:[]};
    }
  }
  next.completed=MISSIONS.filter(m=>next.tiers[m.id]>0).map(m=>m.id);
  return next;
}

/** Samples microphone activity, not button clicks or reference-note playback. */
export class PitchRewardTracker{
  private instanceId=`${Date.now()}-${++trackerInstance}`;
  private segment=0;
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
      if(this.noteKey!==note){this.segment++;this.steadySeconds=0;this.announcedNote=undefined}
      this.steadySeconds+=elapsed;this.noteKey=note;
    }else{
      this.steadySeconds=0;this.noteKey=null;this.announcedNote=undefined;
    }
    const mastered=this.steadySeconds>=1&&this.announcedNote!==note;
    if(this.pendingSeconds>=1||mastered){
      emit({kind:'pitch',soundSeconds:this.pendingSeconds,steadySeconds:this.steadySeconds,holdId:`${this.instanceId}:${this.segment}`,...(mastered?{masteredNote:note}:{})});
      this.pendingSeconds=0;
      if(mastered)this.announcedNote=note;
    }
  }
}
let trackerInstance=0;
