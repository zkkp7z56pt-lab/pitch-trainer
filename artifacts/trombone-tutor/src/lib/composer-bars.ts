export type Duration = 'eighth'|'quarter'|'half';
export type ComposerEvent = {pitch:number|null;accidental:'natural'|'sharp'|'flat';duration:Duration;rest:boolean};
export const MAX_BARS=8;
export const SLOTS_PER_BAR=8;
export const beatsFor=(item:ComposerEvent)=>item.duration==='half'?2:item.duration==='eighth'?.5:1;
export const usedBeats=(bar:(ComposerEvent|null)[])=>bar.reduce((sum,item)=>sum+(item?beatsFor(item):0),0);
export type MetronomeTick={offsetBeats:number;bar:number;beat:number;accent:boolean;countIn:boolean};

export function metronomeTimeline(barCount:number,meter:number):MetronomeTick[] {
  const countIn=Array.from({length:meter},(_,beat)=>({
    offsetBeats:beat,bar:0,beat,accent:beat===0,countIn:true,
  }));
  const song=Array.from({length:barCount*meter},(_,index)=>{
    const beat=index%meter;
    return {
      offsetBeats:meter+index,
      bar:Math.floor(index/meter),
      beat,
      accent:beat===0,
      countIn:false,
    };
  });
  return [...countIn,...song];
}

export function audibleMetronomeTimeline(barCount:number,meter:number,continueDuringTune:boolean):MetronomeTick[] {
  const timeline=metronomeTimeline(barCount,meter);
  return continueDuringTune?timeline:timeline.filter(tick=>tick.countIn);
}

export function packBars(items:(ComposerEvent|null)[],meter:number):(ComposerEvent|null)[] {
  const bars:(ComposerEvent|null)[][]=[[]];
  for(const item of items){
    if(!item)continue;
    let bar=bars[bars.length-1];
    if(usedBeats(bar)+beatsFor(item)>meter||bar.length>=SLOTS_PER_BAR){
      bar=[];bars.push(bar);
    }
    bar.push(item);
  }
  return bars.flatMap(bar=>[...bar,...Array<null>(SLOTS_PER_BAR-bar.length).fill(null)]);
}

export function findNextAvailableSlot(song:(ComposerEvent|null)[],meter:number,event:ComposerEvent,preferredIndex:number|null=null):number|null {
  const start=preferredIndex===null?0:Math.min(song.length,preferredIndex+(song[preferredIndex]?1:0));
  const candidates=[
    ...Array.from({length:song.length-start},(_,offset)=>start+offset),
    ...Array.from({length:start},(_,index)=>index),
  ];
  return candidates.find(index=>{
    if(song[index])return false;
    const barStart=Math.floor(index/SLOTS_PER_BAR)*SLOTS_PER_BAR;
    const bar=song.slice(barStart,barStart+SLOTS_PER_BAR);
    return usedBeats(bar)+beatsFor(event)<=meter;
  })??null;
}

export function playbackSteps(song:(ComposerEvent|null)[],meter:number){
  const steps:{item:ComposerEvent;index:number|null}[]=[];
  for(let start=0;start<song.length;start+=SLOTS_PER_BAR){
    const bar=song.slice(start,start+SLOTS_PER_BAR);
    bar.forEach((item,index)=>{if(item)steps.push({item,index:start+index})});
    let remaining=meter-usedBeats(bar);
    while(remaining>0){
      const duration:Duration=remaining>=1?'quarter':'eighth';
      steps.push({item:{pitch:null,accidental:'natural',duration,rest:true},index:null});
      remaining-=duration==='quarter'?1:.5;
    }
  }
  return steps;
}
