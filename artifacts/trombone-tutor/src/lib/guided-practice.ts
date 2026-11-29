export const GUIDED_STEPS=['warmup','echo','compose'] as const;
export type GuidedStep=typeof GUIDED_STEPS[number];
export type StepOutcome='pending'|'completed'|'skipped';
export type GuidedState={
  phase:'ready'|'active'|'break'|'finished'|'exited';
  index:number;
  ready:boolean;
  outcomes:Record<GuidedStep,StepOutcome>;
};
export type GuidedAction=
  |{type:'start'|'next'|'skip'|'break'|'resume'|'exit'|'restart'}
  |{type:'goal';step:GuidedStep};
export function newGuidedSession():GuidedState{
  return {phase:'ready',index:0,ready:false,outcomes:{warmup:'pending',echo:'pending',compose:'pending'}};
}
export function guidedReducer(state:GuidedState,action:GuidedAction):GuidedState{
  if(action.type==='restart')return newGuidedSession();
  if(action.type==='exit')return {...state,phase:'exited'};
  if(action.type==='start')return state.phase==='ready'?{...state,phase:'active'}:state;
  if(action.type==='break')return state.phase==='active'?{...state,phase:'break'}:state;
  if(action.type==='resume')return state.phase==='break'?{...state,phase:'active'}:state;
  if(state.phase!=='active')return state;
  if(action.type==='goal'){
    return action.step===GUIDED_STEPS[state.index]&&!state.ready?{...state,ready:true}:state;
  }
  if(action.type!=='next'&&action.type!=='skip')return state;
  if(action.type==='next'&&!state.ready)return state;
  const outcomes={...state.outcomes,[GUIDED_STEPS[state.index]]:action.type==='next'?'completed' as const:'skipped' as const};
  return {...state,outcomes,ready:false,index:Math.min(2,state.index+1),phase:state.index===2?'finished':'active'};
}

/** Invalidate an in-flight permission/resume request when its tool is stopped. */
export class AudioAttempt{
  private generation=0;
  begin(){return ++this.generation}
  cancel(){this.generation++}
  isCurrent(attempt:number){return attempt===this.generation}
}
