import { BookOpen } from 'lucide-react';
import type { Translate } from '@/lib/locales';

export default function TutorialPage({t}:{t:Translate}) {
  const filmUrl=import.meta.env.DEV
    ? '/pitch-trainer-walkthrough/'
    : `${import.meta.env.BASE_URL}tutorial-film/index.html`;
  return <div className="page-wrap tutorial-page">
    <section className="card card-pad tutorial-card">
      <div className="tutorial-heading"><BookOpen size={26}/><h1>{t('howItWorks')}</h1></div>
      <p>{t('tutorialIntro')}</p>
      <div className="tutorial-frame">
        <iframe src={filmUrl} title={t('tutorialVideoTitle')} allow="autoplay; fullscreen" allowFullScreen/>
      </div>
      <a className="button" href={filmUrl} target="_blank" rel="noopener noreferrer">{t('openTutorial')}</a>
      <p className="footer-note">{t('tutorialVideoLanguage')}</p>
      <div className="tutorial-steps">
        <section><h2>1. {t('pitchTrainer')}</h2><p>{t('tutorialPitch')}</p></section>
        <section><h2>2. {t('composer')}</h2><p>{t('tutorialComposer')}</p></section>
        <section><h2>3. {t('echoMode')}</h2><p>{t('tutorialEcho')}</p></section>
      </div>
    </section>
  </div>;
}
