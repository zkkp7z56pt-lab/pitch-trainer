import {useCallback, useEffect, useReducer, useRef, type ReactNode} from 'react';
import {Link} from 'wouter';
import {ArrowRight, Check, Coffee, Mic, Music, Pause, Play, RotateCcw, Repeat, SkipForward, Square, Target, Lightbulb, Circle} from 'lucide-react';
import type {LanguageCode} from '@/lib/locales';
import {GUIDED_STEPS, guidedReducer, newGuidedSession, type GuidedStep} from '@/lib/guided-practice';
import {guidedCopy} from '@/lib/guided-practice-copy';
import './guided-practice.css';

const ICON={warmup:Mic,echo:Repeat,compose:Music};

export function GuidedPracticeEntry({language}:{language:LanguageCode}){
  const c=guidedCopy(language);
  return (
    <aside className="gp-entry" lang={language}>
      <div className="gp-entry-notes" aria-hidden>{GUIDED_STEPS.map(s=>{const I=ICON[s];return <span key={s} className={`gp-dot s-${s}`}><I/></span>;})}</div>
      <div className="gp-entry-copy"><strong>{c.entryTitle}</strong><p>{c.entryText}</p></div>
      <Link href="/practice" className="gp-btn primary" data-testid="link-start-guided">{c.entryCta}<ArrowRight aria-hidden/></Link>
    </aside>
  );
}

export default function GuidedPractice({language,renderTool}:{language:LanguageCode;renderTool:(step:GuidedStep,onGoalReached:()=>void)=>ReactNode}){
  const c=guidedCopy(language);
  const [state,dispatch]=useReducer(guidedReducer,undefined,newGuidedSession);
  const step=GUIDED_STEPS[state.index];
  const headRef=useRef<HTMLHeadingElement>(null);
  const firstRender=useRef(true);
  const onGoal=useCallback(()=>dispatch({type:'goal',step}),[step]);

  useEffect(()=>{
    if(firstRender.current){firstRender.current=false;return;}
    headRef.current?.focus();
  },[state.phase,state.index]);

  const terminal=state.phase==='finished'||state.phase==='exited';
  const done=GUIDED_STEPS.filter(s=>state.outcomes[s]==='completed').length;
  const allSkipped=GUIDED_STEPS.every(s=>state.outcomes[s]==='skipped');
  const Icon=ICON[step];

  return (
    <div className={`page-wrap gp-page s-${step}`} lang={language} data-testid="page-guided-practice">
      <header className="gp-hero">
        <span className="gp-eyebrow">{c.eyebrow}</span>
        <h1>{c.title}</h1>
        <p>{c.intro}</p>
        <p className="gp-time"><Coffee aria-hidden/>{c.time}</p>
      </header>

      <ol className="gp-rail" aria-label={c.progressLabel}>
        {GUIDED_STEPS.map((s,i)=>{
          const o=state.outcomes[s];
          const current=!terminal&&i===state.index;
          const I=o==='completed'?Check:o==='skipped'?SkipForward:ICON[s];
          return (
            <li key={s} className={`gp-rail-step s-${s} o-${o} ${current?'current':''}`} aria-current={current?'step':undefined}>
              <span className="gp-rail-dot" aria-hidden><I/></span>
              <span className="gp-rail-text"><small>{c.stepOf(i+1,3)}</small><strong>{c.stepNames[s]}</strong><em>{c.outcome[o]}</em></span>
            </li>
          );
        })}
      </ol>

      {!terminal&&(
        <section className={`gp-card ${state.phase==='active'?'gp-active-card':''}`} aria-labelledby="gp-step-h" key={`${state.index}-${state.phase}`}>
          <div className="gp-step-head">
            <span className="gp-step-icon" aria-hidden><Icon/></span>
            <div>
              <small>{c.stepOf(state.index+1,3)}</small>
              <h2 id="gp-step-h" ref={headRef} tabIndex={-1}>{state.phase==='break'?c.breakTitle:c.stepNames[step]}</h2>
            </div>
          </div>
          <p className="gp-goal"><Target aria-hidden/><span>{c.goals[step]}</span></p>

          {state.phase==='break'&&<p className="gp-break-text">{c.breakText}</p>}

          <div className="gp-controls">
            {state.phase==='ready'&&<button className="gp-btn primary" onClick={()=>dispatch({type:'start'})} data-testid="button-guided-start"><Play aria-hidden/>{c.start}</button>}
            {state.phase==='break'&&<button className="gp-btn primary" onClick={()=>dispatch({type:'resume'})} data-testid="button-guided-resume"><Play aria-hidden/>{c.resume}</button>}
            {state.phase==='active'&&<>
              <button className="gp-btn primary" disabled={!state.ready} aria-disabled={!state.ready} onClick={()=>dispatch({type:'next'})} data-testid="button-guided-next"><ArrowRight aria-hidden/>{c.next}</button>
              <button className="gp-btn" onClick={()=>dispatch({type:'skip'})} data-testid="button-guided-skip"><SkipForward aria-hidden/>{c.skip}</button>
              <button className="gp-btn" onClick={()=>dispatch({type:'break'})} data-testid="button-guided-break"><Pause aria-hidden/>{c.breakBtn}</button>
            </>}
            {state.phase!=='ready'&&<button className="gp-btn quiet" onClick={()=>dispatch({type:'exit'})} data-testid="button-guided-exit"><Square aria-hidden/>{c.exit}</button>}
          </div>

          {state.phase==='active'&&(
            <>
              <p className={`gp-status ${state.ready?'ready':''}`} role="status" aria-live="polite" data-testid="status-guided-ready" data-ready={state.ready?'true':'false'}>
                {state.ready?<Check aria-hidden/>:<Circle aria-hidden/>}{state.ready?c.ready:c.waiting}
              </p>
              <div className="gp-tool" role="region" aria-label={c.toolLabel(c.stepNames[step])} data-testid="guided-tool">
                {renderTool(step,onGoal)}
              </div>
              {step==='warmup'&&<p className="gp-hint"><Lightbulb aria-hidden/>{c.skipHint}</p>}
            </>
          )}

        </section>
      )}

      {terminal&&(
        <section className="gp-card gp-summary" aria-labelledby="gp-step-h" data-testid="guided-summary">
          <h2 id="gp-step-h" ref={headRef} tabIndex={-1}>{state.phase==='finished'?c.finishedTitle:c.exitedTitle}</h2>
          <p className="gp-verdict">{done>0?c.someDone(done):allSkipped?c.allSkipped:c.summaryIntro}</p>
          <ul className="gp-outcomes">
            {GUIDED_STEPS.map(s=>{const o=state.outcomes[s];const I=o==='completed'?Check:o==='skipped'?SkipForward:Circle;return (
              <li key={s} className={`o-${o}`} data-testid={`outcome-${s}`} data-outcome={o}>
                <span aria-hidden><I/></span><strong>{c.stepNames[s]}</strong><em>{c.outcome[o]}</em>
              </li>);})}
          </ul>
          {state.outcomes.compose==='completed'&&<p className="gp-note"><Music aria-hidden/>{c.melodyStays}</p>}
          <div className="gp-controls">
            <button className="gp-btn primary" onClick={()=>dispatch({type:'restart'})} data-testid="button-guided-restart"><RotateCcw aria-hidden/>{c.restart}</button>
            <Link href="/missions" className="gp-btn" data-testid="link-guided-missions"><Target aria-hidden/>{c.missions}</Link>
            <Link href="/tips" className="gp-btn" data-testid="link-guided-tips"><Lightbulb aria-hidden/>{c.tips}</Link>
          </div>
        </section>
      )}
    </div>
  );
}
