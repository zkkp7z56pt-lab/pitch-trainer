import {Link} from 'wouter';
import {Check, Lock, Music, Mic, Repeat, Star, Award, Medal, Trophy, HardDrive, AlertTriangle, ArrowRight} from 'lucide-react';
import type {LanguageCode, Translate} from '@/lib/locales';
import {useRewards} from '@/hooks/use-rewards';
import {MISSIONS, MEDALS, totalXp, levelFor, missionGoal, type PracticeMode} from '@/lib/reward-model';
import {missionsCopy} from '@/lib/missions-copy';
import {missionLevelCopy,goalUnit} from '@/lib/mission-level-copy';
import {studentRankForLevel} from '@/lib/student-ranks';
import './mini-missions.css';

const MODE_HREF:Record<PracticeMode,string>={pitch:'/',composer:'/composer',echo:'/echo'};
const MODE_ICON={pitch:Mic,composer:Music,echo:Repeat};
const NOTE_COLORS=['note-color-0','note-color-2','note-color-4','note-color-5','note-color-7','note-color-9','note-color-11','note-color-0'];
const MEDAL_ICON=[Star,Award,Medal,Trophy];

export default function MiniMissions({language,t}:{language:LanguageCode;t:Translate}){
  const c=missionsCopy(language);
  const lc=missionLevelCopy(language);
  const {progress,persistent}=useRewards();
  const xp=totalXp(progress);
  const level=levelFor(progress);
  const rank=studentRankForLevel(level,language);
  const inLevel=xp%100;
  const done=progress.completed.length;
  const completedLevels=MISSIONS.reduce((sum,m)=>sum+progress.tiers[m.id],0);

  return (
    <div className="page-wrap mm-page" lang={language} data-testid="page-missions">
      <header className="mm-hero">
        <div className="mm-hero-copy">
          <span className="mm-eyebrow">{c.eyebrow}</span>
          <h1>{c.title}</h1>
          <p>{c.intro}</p>
        </div>
        <section className="mm-level" aria-label={`${rank}, ${c.level} ${level}, ${xp} ${c.xp}`}>
          <div className="mm-level-badge" data-testid="text-level">
            <Award aria-hidden/><small>{t('levelLabel',{level})}</small>
          </div>
          <div className="mm-level-info">
            <h2 className="mm-rank-name" data-testid="text-student-rank">{rank}</h2>
            <div className="mm-xp" data-testid="text-xp"><strong>{xp}</strong> {c.xp}</div>
            <div className="mm-bar" role="progressbar" aria-label={c.levelProgress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={inLevel}>
              <span style={{transform:`scaleX(${inLevel/100})`}}/>
            </div>
            <small>{t('xpToRank',{xp:100-inLevel,rank:studentRankForLevel(level+1,language)})}</small>
            <small data-testid="text-levels-completed">{lc.total(completedLevels)}</small>
            <small className="mm-done-count" data-testid="text-missions-done">{c.missionsDone(done,MISSIONS.length)}</small>
          </div>
        </section>
      </header>

      <div className={`mm-save ${persistent?'':'off'}`} role={persistent?undefined:'alert'} data-testid="status-save">
        {persistent?<HardDrive aria-hidden/>:<AlertTriangle aria-hidden/>}
        <div><strong>{c.saveTitle}</strong><p>{persistent?c.saveOn:c.saveOff}</p></div>
      </div>

      <div className="mm-section-head">
        <h2>{c.missionsHeading}</h2><p>{c.missionsNote}</p>
      </div>
      <ol className="mm-grid">
        {MISSIONS.map((m,i)=>{
          const text=c.missions[m.id];
          const goal=missionGoal(m,progress);
          const title=lc.titles[m.id];
          const value=Math.min(m.value(progress),goal.target);
          const hint=m.id==='three-notes'?lc.hints.notes:m.mode==='pitch'?lc.hints.pitch:m.mode==='composer'?lc.hints.composer:lc.hints.echo;
          const Icon=MODE_ICON[m.mode];
          return (
            <li key={m.id} className={`mm-card ${NOTE_COLORS[i]}`} style={{animationDelay:`${i*45}ms`}} data-testid={`card-mission-${m.id}`}>
              <div className="mm-card-top">
                <span className="mm-icon" aria-hidden><Icon/></span>
                <span className="mm-xp-chip">+{goal.xp} {c.xp}</span>
                <span className="mm-status" data-testid={`status-mission-${m.id}`}>
                  {lc.level(goal.level)}
                </span>
              </div>
              <h3>{title}</h3>
              {progress.tiers[m.id]>0&&<small className="mm-tiers-completed" data-testid={`completed-levels-${m.id}`}><Check size={14} aria-hidden/> {lc.completed(progress.tiers[m.id])}</small>}
              <div className="mm-howto">
                <span>{c.howTo}</span>
                <ol>{[text.steps[0],lc.goals[m.id](goal),hint].map((s,k)=><li key={k}>{s}</li>)}</ol>
              </div>
              <div className="mm-progress">
                <div className="mm-bar small" role="progressbar" aria-label={c.progressLabel(title,value,goal.target)} aria-valuemin={0} aria-valuemax={goal.target} aria-valuenow={value}>
                  <span style={{transform:`scaleX(${value/goal.target})`}}/>
                </div>
                <small data-testid={`text-progress-${m.id}`}>{value} / {goal.target} {goalUnit(lc,m.id)}</small>
                {m.id==='three-notes'&&<small>{lc.variety(Math.min(3,progress.missions[m.id].notes.length))}</small>}
              </div>
              <Link href={MODE_HREF[m.mode]} className="mm-go" aria-label={c.openLabel(title)} data-testid={`link-mission-${m.id}`}>
                {c.open[m.mode]}<ArrowRight aria-hidden/>
              </Link>
            </li>
          );
        })}
      </ol>

      <div className="mm-section-head">
        <h2>{c.medalsHeading}</h2><p>{c.medalsNote}</p>
      </div>
      <ul className="mm-medals">
        {MEDALS.map((md,i)=>{
          const open=done>=md.required;
          const Icon=open?MEDAL_ICON[i]:Lock;
          const name=c.medals[md.id];
          const req=c.requirement(md.required);
          return (
            <li key={md.id} className={`mm-medal tier-${i} ${open?'open':''}`} aria-label={c.medalLabel(name,open?c.unlocked:c.locked,req)} data-testid={`medal-${md.id}`}>
              <div className="mm-disc" aria-hidden><Icon/></div>
              <strong>{name}</strong>
              <small>{req}</small>
              <span className="mm-medal-state">{open?c.unlocked:`${Math.min(done,md.required)} / ${md.required}`}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
