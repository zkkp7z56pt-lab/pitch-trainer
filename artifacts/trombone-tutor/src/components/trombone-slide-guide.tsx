import type {Translate} from '@/lib/locales';
import {tromboneSlidePositionsForMidi} from '@/lib/trombone-slide-positions';
import './trombone-slide-guide.css';

type Props={pitch:number;t:Translate};

export default function TromboneSlideGuide({pitch,t}:Props){
  const positions=tromboneSlidePositionsForMidi(pitch);
  if(!positions.length)return null;
  const recommended=positions[0];
  const alternates=positions.slice(1);

  return <section className="trombone-slide-guide" aria-labelledby="slide-guide-title" data-testid="card-slide-guide">
    <div className="slide-guide-heading">
      <div>
        <span id="slide-guide-title">{t('slideGuideHeading')}</span>
        <strong data-testid="text-slide-guide-primary">{t('slideGuideTry',{position:recommended})}</strong>
      </div>
      <small>{t('slideGuideRange')}</small>
    </div>
    <div className="slide-guide-scale" role="img" aria-label={t('slideGuideDiagram',{positions:positions.join(', ')})} data-testid="diagram-slide-positions">
      <span className="slide-guide-rail" aria-hidden="true"/>
      {Array.from({length:7},(_,index)=>{
        const position=index+1,possible=positions.includes(position);
        return <span
          key={position}
          className={`slide-guide-position ${possible?'possible':''} ${position===recommended?'recommended':''}`}
          data-testid={`slide-position-${position}`}
          aria-hidden="true"
        >
          <span className="slide-guide-dot"/>
          <span className="slide-guide-number">{position}</span>
        </span>;
      })}
    </div>
    <div className="slide-guide-endpoints" aria-hidden="true"><span>{t('slideGuideIn')}</span><span>{t('slideGuideOut')}</span></div>
    {alternates.length>0&&<p className="slide-guide-alternates" data-testid="text-slide-guide-alternates">{t('slideGuideAlternates',{positions:alternates.join(', ')})}</p>}
    <p className="slide-guide-hint" data-testid="text-slide-guide-hint">{t('slideGuideHint')}</p>
  </section>;
}
