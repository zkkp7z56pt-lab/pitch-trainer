import {useSyncExternalStore} from 'react';
import {applyRewardEvent,emptyRewards,parseRewards,type RewardEvent,type RewardProgress} from '@/lib/reward-model';

const KEY='pitch-trainer-rewards-v1';
export type RewardSnapshot={progress:RewardProgress;persistent:boolean};
let snapshot:RewardSnapshot|undefined;
const listeners=new Set<()=>void>();
function load():RewardSnapshot{
  try{
    const raw=localStorage.getItem(KEY);
    return {progress:raw?parseRewards(JSON.parse(raw)):emptyRewards(),persistent:true};
  }catch{
    return {progress:emptyRewards(),persistent:false};
  }
}
function getSnapshot(){return snapshot??(snapshot=load())}
function publish(){listeners.forEach(listener=>listener())}
export function recordReward(event:RewardEvent){
  const current=getSnapshot();
  const progress=applyRewardEvent(current.progress,event);
  if(progress===current.progress)return;
  let persistent=true;
  try{localStorage.setItem(KEY,JSON.stringify(progress))}catch{persistent=false}
  snapshot={progress,persistent};
  publish();
}
function subscribe(listener:()=>void){
  listeners.add(listener);
  return ()=>{listeners.delete(listener)};
}
if(typeof window!=='undefined'){
  window.addEventListener('storage',event=>{
    if(event.key===KEY||event.key===null){snapshot=load();publish()}
  });
}
export function useRewards(){
  return useSyncExternalStore(subscribe,getSnapshot,getSnapshot);
}
