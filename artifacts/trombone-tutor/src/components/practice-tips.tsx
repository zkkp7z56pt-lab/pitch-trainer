import {Link} from 'wouter';
import {ArrowRight, ArrowDown, Mic, Music, Repeat, Target, Heart, Users, ShieldAlert} from 'lucide-react';
import type {LanguageCode, Translate} from '@/lib/locales';
import {practiceTipsCopy, type Tip, type TipLink} from '@/lib/practice-tips-copy';
import {GuidedPracticeEntry} from '@/components/guided-practice';
import './practice-tips.css';

const HREF:Record<TipLink,string>={pitch:'/',composer:'/composer',echo:'/echo',missions:'/missions'};
const ICON={pitch:Mic,composer:Music,echo:Repeat,missions:Target};
const MODES:TipLink[]=['pitch','composer','echo','missions'];

export default function PracticeTips({language,t}:{language:LanguageCode;t:Translate}){
  const c=practiceTipsCopy(language);
  const modes:Record<TipLink,string>={pitch:t('pitchTrainer'),composer:t('composer'),echo:t('echoMode'),missions:t('miniMissions')};
  const list=(tips:Tip[],group:'student'|'parent')=>(
    <ol className="pt-list">
      {tips.map((tip,i)=>(
        <li key={i} className="pt-tip" style={{animationDelay:`${i*40}ms`}} data-testid={`tip-${group}-${i}`}>
          <span className="pt-num" aria-hidden>{i+1}</span>
          <div>
            <h3>{tip.title}</h3>
            <p>{tip.text}</p>
            {tip.link&&<Link href={HREF[tip.link]} className="pt-inline" aria-label={c.openLabel(modes[tip.link])} data-testid={`link-tip-${group}-${i}`}>{modes[tip.link]}<ArrowRight aria-hidden/></Link>}
          </div>
        </li>
      ))}
    </ol>
  );
  return (
    <div className="page-wrap pt-page" lang={language} data-testid="page-practice-tips">
      <header className="pt-hero">
        <div className="pt-staff" aria-hidden><span/><span/><span/><span/><span/></div>
        <span className="pt-eyebrow">{c.eyebrow}</span>
        <h1>{c.title}</h1>
        <p>{c.intro}</p>
        <nav className="pt-jump" aria-label={c.jump}>
          <a href="#pt-student" data-testid="link-jump-student"><Heart aria-hidden/>{c.studentJump}<ArrowDown aria-hidden/></a>
          <a href="#pt-parent" data-testid="link-jump-parent"><Users aria-hidden/>{c.parentJump}<ArrowDown aria-hidden/></a>
        </nav>
      </header>

      <GuidedPracticeEntry language={language}/>

      <aside className="pt-safety" role="note" data-testid="text-safety">
        <ShieldAlert aria-hidden/>
        <div><strong>{c.safetyTitle}</strong><p>{c.safetyText}</p></div>
      </aside>

      <div className="pt-columns">
        <section id="pt-student" className="pt-section student" aria-labelledby="pt-student-h" data-testid="section-student-tips">
          <div className="pt-section-head"><span className="pt-badge" aria-hidden><Heart/></span><div><h2 id="pt-student-h">{c.studentHeading}</h2><p>{c.studentNote}</p></div></div>
          {list(c.student,'student')}
        </section>
        <section id="pt-parent" className="pt-section parent" aria-labelledby="pt-parent-h" data-testid="section-parent-tips">
          <div className="pt-section-head"><span className="pt-badge" aria-hidden><Users/></span><div><h2 id="pt-parent-h">{c.parentHeading}</h2><p>{c.parentNote}</p></div></div>
          {list(c.parent,'parent')}
        </section>
      </div>

      <section className="pt-modes" aria-labelledby="pt-modes-h">
        <h2 id="pt-modes-h">{c.modesHeading}</h2>
        <div className="pt-mode-grid">
          {MODES.map(m=>{const Icon=ICON[m];return (
            <Link key={m} href={HREF[m]} className={`pt-mode m-${m}`} aria-label={c.openLabel(modes[m])} data-testid={`link-tips-mode-${m}`}>
              <span className="pt-mode-icon" aria-hidden><Icon/></span><span>{modes[m]}</span><ArrowRight aria-hidden/>
            </Link>);})}
        </div>
        <p className="pt-closing">{c.closing}</p>
      </section>
    </div>
  );
}
