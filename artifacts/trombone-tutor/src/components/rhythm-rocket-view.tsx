import { ArrowRight, Check, CircleDashed, Mic, Minus, Music2, Pause, Play, Rocket, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import type { Translate } from '@/lib/locales';
import './rhythm-rocket-view.css';

export type RhythmRocketPhase = 'ready' | 'countIn' | 'playing' | 'complete' | 'denied' | 'unsupported' | 'error';
export type RhythmRocketInputMode = 'microphone' | 'tap';
export type RhythmRocketPatternItem = { kind: 'note' | 'rest'; beats: 1 | 2 };
export type RhythmRocketStepState = 'waiting' | 'active' | 'hit' | 'miss' | 'rest';

export interface RhythmRocketViewProps {
  t: Translate;
  phase: RhythmRocketPhase;
  inputMode: RhythmRocketInputMode;
  setInputMode: (mode: RhythmRocketInputMode) => void;
  tempo: number;
  setTempo: (tempo: number) => void;
  level: number;
  pattern: readonly RhythmRocketPatternItem[];
  currentBeat: number;
  stepStates: readonly RhythmRocketStepState[];
  score: number;
  status: string;
  onStart: () => void;
  onStop: () => void;
  onReplay: () => void;
  onNextRound: () => void;
  onTapBeat: () => void;
}

type RhythmTranslationKey =
  | 'rhythmEyebrow' | 'rhythmTitle' | 'rhythmDescription' | 'rhythmReadyTitle' | 'rhythmReadyHint'
  | 'rhythmInputMode' | 'rhythmMicrophone' | 'rhythmTapMode' | 'rhythmTempo' | 'rhythmStart'
  | 'rhythmStop' | 'rhythmReplay' | 'rhythmNextFlight' | 'rhythmCountIn' | 'rhythmPlayPrompt'
  | 'rhythmCompleteTitle' | 'rhythmScore' | 'rhythmScoreHint' | 'rhythmPermissionDenied'
  | 'rhythmUnsupported' | 'rhythmMicError' | 'rhythmNote' | 'rhythmRest' | 'rhythmBeatSingular' | 'rhythmBeat' | 'rhythmLevel';

function copy(t: Translate, key: RhythmTranslationKey, values?: Record<string, string | number>) {
  return t(key as Parameters<Translate>[0], values);
}

export function RhythmRocketView({
  t, phase, inputMode, setInputMode, tempo, setTempo, level, pattern, currentBeat, stepStates,
  score, status, onStart, onStop, onReplay, onNextRound, onTapBeat,
}: RhythmRocketViewProps) {
  const inRound = phase === 'countIn' || phase === 'playing';
  const interactive = phase === 'ready' || phase === 'complete' || phase === 'denied' || phase === 'unsupported' || phase === 'error';
  const totalBeats = pattern.reduce((sum, item) => sum + item.beats, 0);
  const beatUnit = (count: number) => copy(t, count === 1 ? 'rhythmBeatSingular' : 'rhythmBeat');
  let beatCursor = 0;

  const heading = phase === 'complete'
    ? copy(t, 'rhythmCompleteTitle')
    : inRound
      ? copy(t, phase === 'countIn' ? 'rhythmCountIn' : 'rhythmPlayPrompt')
      : copy(t, 'rhythmReadyTitle');

  const phaseMessage = phase === 'denied'
    ? copy(t, 'rhythmPermissionDenied')
    : phase === 'unsupported'
      ? copy(t, 'rhythmUnsupported')
      : phase === 'error'
        ? copy(t, 'rhythmMicError')
        : status || (inRound ? copy(t, phase === 'countIn' ? 'rhythmCountIn' : 'rhythmPlayPrompt') : copy(t, 'rhythmReadyHint'));

  return (
    <div className="page-wrap rr-page" data-testid="page-rhythm-rocket">
      <header className="rr-hero">
        <div className="rr-hero-copy">
          <span className="rr-eyebrow"><Sparkles size={14} aria-hidden="true" />{copy(t, 'rhythmEyebrow')}</span>
          <h1>{copy(t, 'rhythmTitle')}</h1>
          <p>{copy(t, 'rhythmDescription')}</p>
        </div>
        <div className="rr-flight-badge" aria-label={copy(t, 'rhythmLevel', { level })} data-testid="value-rhythm-level">
          <div className="rr-orbit" aria-hidden="true"><span /><span /><span /></div>
          <Rocket size={27} aria-hidden="true" />
          <small>{copy(t, 'rhythmLevel', { level })}</small>
        </div>
      </header>

      <div className="rr-layout">
        <section className={`card rr-stage ${inRound ? 'is-live' : ''} ${phase === 'complete' ? 'is-complete' : ''}`} aria-label={copy(t, 'rhythmTitle')}>
          <div className="rr-stage-top">
            <div className="rr-round-mark"><span className="rr-mark-icon"><Music2 size={18} /></span><span>{copy(t, 'rhythmLevel', { level })}</span></div>
          <div className="rr-score-pill" data-testid="value-rhythm-score"><Sparkles size={15} aria-hidden="true" /><span>{copy(t, 'rhythmScore')}</span><strong>{score}%</strong></div>
          </div>

          <div className="rr-stage-intro">
            <div className={`rr-stage-orbit ${inRound ? 'orbit-moving' : ''}`} aria-hidden="true">
              <span className="rr-orbit-line orbit-one" /><span className="rr-orbit-line orbit-two" />
              <span className="rr-orbit-line orbit-three" /><div className="rr-orbit-core"><Rocket size={28} /></div>
            </div>
            <h2 data-testid="text-rhythm-heading">{heading}</h2>
            <p className={`rr-status ${phase === 'denied' || phase === 'unsupported' || phase === 'error' ? 'is-alert' : ''}`} role="status" aria-live="polite" data-testid="status-rhythm">
              {phaseMessage}
            </p>
          </div>

          {pattern.length > 0 ? (
            <div className="rr-pattern-wrap">
              <div className="rr-pattern-heading">
                <span>{copy(t, 'rhythmBeat')}</span>
                <span className="rr-pattern-total" data-testid="value-rhythm-total-beats">{totalBeats} {beatUnit(totalBeats)}</span>
              </div>
              <div className="rr-timeline" role="list" aria-label={copy(t, 'rhythmTitle')} data-testid="rhythm-pattern">
                {pattern.map((item, index) => {
                  const startBeat = beatCursor;
                  beatCursor += item.beats;
                  const endBeat = beatCursor;
                  const stepState = stepStates[index] ?? 'waiting';
                  const isCurrent = currentBeat >= startBeat && currentBeat < endBeat;
                  const state = isCurrent && inRound ? 'active' : stepState;
                  const completeUntil = phase === 'complete' ? 'complete' : '';
                  const label = item.kind === 'note' ? copy(t, 'rhythmNote') : copy(t, 'rhythmRest');
                  return (
                    <div
                      className={`rr-step ${item.kind === 'rest' ? 'step-rest' : 'step-note'} state-${state} ${completeUntil}`}
                      style={{ flex: item.beats }}
                      role="listitem"
                      key={`${index}-${item.kind}-${item.beats}`}
                      aria-label={`${label}, ${item.beats} ${beatUnit(item.beats)}`}
                      data-testid={`rhythm-step-${index}`}
                      data-state={stepState}
                    >
                      <span className="rr-step-count">{String(index + 1).padStart(2, '0')}</span>
                      <span className="rr-step-symbol" aria-hidden="true">{item.kind === 'note' ? <Music2 size={21} /> : <Minus size={21} />}</span>
                      <strong>{label}</strong>
                      <span className="rr-step-duration">{item.beats} {beatUnit(item.beats)}</span>
                      {state === 'hit' && <Check className="rr-step-check" size={15} aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>
              <div className="rr-beat-track" aria-label={copy(t, 'rhythmBeat')}>
                {Array.from({ length: totalBeats }, (_, beat) => (
                  <span className={beat === currentBeat && inRound ? 'beat-current' : beat < currentBeat || phase === 'complete' ? 'beat-past' : ''} key={beat} data-testid={`rhythm-beat-${beat}`}>
                    <i aria-hidden="true" />{beat + 1}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="rr-pattern-empty" aria-hidden="true"><CircleDashed size={25} /></div>
          )}

          {inputMode === 'tap' && inRound && (
            <button className="rr-tap-target" type="button" onClick={onTapBeat} aria-label={copy(t, 'rhythmTapMode')} data-testid="button-rhythm-tap">
              <span className="rr-tap-ring" aria-hidden="true" />
              <span className="rr-tap-icon"><Music2 size={26} /></span>
              <strong>{copy(t, 'rhythmTapMode')}</strong>
              <small>{copy(t, 'rhythmBeat')}</small>
            </button>
          )}

          {phase === 'complete' && <p className="rr-score-hint" data-testid="text-rhythm-score-hint">{copy(t, 'rhythmScoreHint')}</p>}

          <div className="rr-actions">
            {interactive && <button className="button primary rr-action-primary" type="button" onClick={onStart} data-testid="button-rhythm-start"><Play size={17} />{copy(t, 'rhythmStart')}</button>}
            {inRound && <button className="button danger" type="button" onClick={onStop} data-testid="button-rhythm-stop"><Pause size={17} />{copy(t, 'rhythmStop')}</button>}
            {(inRound || phase === 'complete') && <button className="button rr-secondary-action" type="button" onClick={onReplay} data-testid="button-rhythm-replay"><RotateCcw size={16} />{copy(t, 'rhythmReplay')}</button>}
            {phase === 'complete' && <button className="button primary rr-action-primary" type="button" onClick={onNextRound} data-testid="button-rhythm-next"><ArrowRight size={17} />{copy(t, 'rhythmNextFlight')}</button>}
          </div>
        </section>

        <aside className="card rr-controls">
          <div className="rr-controls-heading"><span className="rr-control-spark"><Sparkles size={17} /></span><div><span className="rr-controls-kicker">{copy(t, 'rhythmLevel', { level })}</span><h2>{copy(t, 'rhythmInputMode')}</h2></div></div>
          <div className="rr-mode-switch" role="group" aria-label={copy(t, 'rhythmInputMode')}>
                <button type="button" className={`rr-mode-option ${inputMode === 'microphone' ? 'selected' : ''}`} aria-pressed={inputMode === 'microphone'} disabled={!interactive} onClick={() => setInputMode('microphone')} data-testid="button-rhythm-mode-microphone">
              <Mic size={17} aria-hidden="true" /><span>{copy(t, 'rhythmMicrophone')}</span>
            </button>
                <button type="button" className={`rr-mode-option ${inputMode === 'tap' ? 'selected' : ''}`} aria-pressed={inputMode === 'tap'} disabled={!interactive} onClick={() => setInputMode('tap')} data-testid="button-rhythm-mode-tap">
              <Music2 size={17} aria-hidden="true" /><span>{copy(t, 'rhythmTapMode')}</span>
            </button>
          </div>
          <div className="rr-tempo-control">
            <label htmlFor="rhythm-tempo"><span>{copy(t, 'rhythmTempo')}</span><strong data-testid="value-rhythm-tempo">{tempo}</strong></label>
            <input id="rhythm-tempo" type="range" min={60} max={140} step={5} value={tempo} disabled={!interactive} onChange={event => setTempo(Number(event.target.value))} aria-label={copy(t, 'rhythmTempo')} data-testid="range-rhythm-tempo" />
            <div className="rr-tempo-marks"><span>60</span><span>140</span></div>
          </div>
          <div className="rr-control-note"><Volume2 size={17} aria-hidden="true" /><span>{phaseMessage}</span></div>
          <div className="rr-control-footer"><span className="rr-live-dot" />{copy(t, 'rhythmBeat')}</div>
        </aside>
      </div>
    </div>
  );
}
