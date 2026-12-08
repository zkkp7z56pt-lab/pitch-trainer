import { ArrowDown, ArrowUp, Check, Music2, Play, RotateCcw, Save, Square, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Translate } from '@/lib/locales';

type SimpleDuration = 'eighth'|'quarter'|'half';
type SimpleAccidental = 'natural'|'sharp'|'flat';

type SimpleComposerBeat = {
  label: string | null;
  color: number;
  playing: boolean;
  selected: boolean;
  pitch: number|null;
  duration: SimpleDuration|null;
  accidental: SimpleAccidental;
  octave: number|null;
  canLower: boolean;
  canHigher: boolean;
};

type SimpleComposerChoice = {
  pitch: number;
  label: string;
  color: number;
};

type SimpleComposerViewProps = {
  t: Translate;
  beats: SimpleComposerBeat[];
  choices: SimpleComposerChoice[];
  playing: boolean;
  canSave: boolean;
  onSelectBeat: (index: number) => void;
  onChooseNote: (pitch: number) => void;
  onChangePitch: (pitch: number) => void;
  onChangeDuration: (duration: SimpleDuration) => void;
  onChangeOctave: (direction: -1|1) => void;
  onChangeAccidental: (accidental: SimpleAccidental) => void;
  onUndo: () => void;
  onPlay: () => void;
  onSave: () => void;
  onOpenFullComposer: () => void;
};

const NOTE_COLORS = ['#d56b53', '#d6a532', '#68a078', '#4f91a1', '#8b78b6', '#d57e9b', '#6a9a78', '#c98046'];

function noteColor(color: number) {
  return NOTE_COLORS[((Math.trunc(color) % NOTE_COLORS.length) + NOTE_COLORS.length) % NOTE_COLORS.length];
}

export default function SimpleComposerView({
  t,
  beats,
  choices,
  playing,
  canSave,
  onSelectBeat,
  onChooseNote,
  onChangePitch,
  onChangeDuration,
  onChangeOctave,
  onChangeAccidental,
  onUndo,
  onPlay,
  onSave,
  onOpenFullComposer,
}: SimpleComposerViewProps) {
  const filledCount = beats.filter(beat => beat.label !== null).length;
  const hasNotes = filledCount > 0;
  const isFull = filledCount >= beats.length;
  const selectedIndex = beats.findIndex(beat => beat.selected && beat.label !== null);
  const selectedBeat = selectedIndex < 0 ? null : beats[selectedIndex];
  const durationOptions:SimpleDuration[] = ['eighth','quarter','half'];
  const accidentalOptions:SimpleAccidental[] = ['natural','sharp','flat'];
  const durationText=(duration:SimpleDuration)=>t(duration==='eighth'?'simpleShort':duration==='quarter'?'simpleRegular':'simpleLong');
  const durationSymbol:Record<SimpleDuration,string>={eighth:'♪',quarter:'♩',half:'𝅗𝅥'};
  const accidentalSymbol:Record<SimpleAccidental,string>={natural:'♮',sharp:'♯',flat:'♭'};

  return (
    <div className="simple-composer page-wrap" data-testid="simple-composer-view">
      <section className="simple-composer-card">
        <header className="simple-composer-heading">
          <div className="simple-composer-title-mark" aria-hidden="true"><Music2 size={25} /></div>
          <div className="simple-composer-title-copy">
            <p className="simple-composer-eyebrow">{t('simpleComposer')}</p>
            <h1>{t('simpleComposerTitle')}</h1>
            <p className="simple-composer-hint">{t('simpleComposerHint')}</p>
          </div>
          <div className="simple-composer-spark" aria-hidden="true"><Sparkles size={27} /></div>
        </header>

        <section className="simple-composer-tune" aria-labelledby="simple-composer-tune-title">
          <div className="simple-composer-section-head">
            <h2 id="simple-composer-tune-title">{t('simpleYourTune')}</h2>
            <div
              className="simple-composer-count"
              role="status"
              aria-label={`${t('simpleYourTune')}: ${filledCount} / ${beats.length}`}
              data-testid="status-simple-composer-count"
            >
              <span className="simple-composer-count-dots" aria-hidden="true">
                {beats.map((beat, index) => (
                  <span key={index} className={beat.label !== null ? 'filled' : ''} />
                ))}
              </span>
              <span>{filledCount} / {beats.length}</span>
            </div>
          </div>

          <ol className="simple-composer-beats" aria-label={t('simpleYourTune')}>
            {beats.map((beat, index) => (
              <li key={index}>
                <button
                  type="button"
                  className={`simple-composer-beat${beat.playing ? ' is-playing' : ''}${beat.label !== null ? ' has-note' : ''}${beat.selected ? ' is-selected' : ''}`}
                  style={beat.label !== null ? { '--beat-note-color': noteColor(beat.color) } as CSSProperties : undefined}
                  aria-current={beat.playing ? 'step' : undefined}
                  aria-pressed={beat.selected}
                  aria-label={beat.label!==null?t('simpleEditNote',{note:beat.label}):t('simpleEmptyBeat')}
                  disabled={beat.label===null||playing}
                  onClick={()=>onSelectBeat(index)}
                  data-testid={`button-simple-composer-beat-${index + 1}`}
                >
                  <span className="simple-composer-beat-number">{index + 1}</span>
                  {beat.label !== null
                    ? <>
                      <span className="simple-composer-beat-note">{beat.label}</span>
                      <span className="simple-composer-beat-meta">{beat.duration&&`${durationSymbol[beat.duration]} ${durationText(beat.duration)}`} · {t('simpleOctaveNumber',{number:beat.octave??''})}</span>
                    </>
                    : <span className="simple-composer-beat-empty">{t('simpleEmptyBeat')}</span>}
                </button>
              </li>
            ))}
          </ol>
        </section>

        {selectedBeat&&<section className="simple-composer-options" aria-labelledby="simple-composer-options-title" data-testid="panel-simple-composer-options">
          <div className="simple-composer-options-head">
            <h2 id="simple-composer-options-title">{t('simpleEditNote',{note:selectedBeat.label??''})}</h2>
            <button type="button" onClick={()=>onSelectBeat(selectedIndex)} aria-label={t('simpleDone')} data-testid="button-simple-composer-done"><Check size={18}/>{t('simpleDone')}</button>
          </div>
          <div className="simple-composer-option-group">
            <strong>{t('simpleChangePitch')}</strong>
            <div className="simple-composer-option-buttons simple-composer-pitch-options">
              {choices.map(choice=><button key={`edit-${choice.pitch}`} type="button" className={selectedBeat.pitch!==null&&selectedBeat.pitch%12===choice.pitch%12?'active':''} aria-pressed={selectedBeat.pitch!==null&&selectedBeat.pitch%12===choice.pitch%12} disabled={playing} onClick={()=>onChangePitch(choice.pitch)} data-testid={`button-simple-composer-edit-pitch-${choice.pitch}`}>{choice.label}</button>)}
            </div>
          </div>
          <div className="simple-composer-option-group">
            <strong>{t('simpleRhythm')}</strong>
            <div className="simple-composer-option-buttons">
              {durationOptions.map(duration=><button key={duration} type="button" className={selectedBeat.duration===duration?'active':''} aria-pressed={selectedBeat.duration===duration} disabled={playing} onClick={()=>onChangeDuration(duration)} data-testid={`button-simple-composer-rhythm-${duration}`}>
                <span aria-hidden="true">{durationSymbol[duration]}</span>{durationText(duration)}
              </button>)}
            </div>
          </div>
          <div className="simple-composer-option-group">
            <strong>{t('simpleOctave')} · {t('simpleOctaveNumber',{number:selectedBeat.octave??''})}</strong>
            <div className="simple-composer-option-buttons">
              <button type="button" disabled={playing||!selectedBeat.canLower} onClick={()=>onChangeOctave(-1)} data-testid="button-simple-composer-octave-lower"><ArrowDown size={17}/>{t('simpleLower')}</button>
              <button type="button" disabled={playing||!selectedBeat.canHigher} onClick={()=>onChangeOctave(1)} data-testid="button-simple-composer-octave-higher"><ArrowUp size={17}/>{t('simpleHigher')}</button>
            </div>
          </div>
          <div className="simple-composer-option-group">
            <strong>{t('simplePitchSign')}</strong>
            <div className="simple-composer-option-buttons">
              {accidentalOptions.map(accidental=><button key={accidental} type="button" className={selectedBeat.accidental===accidental?'active':''} aria-pressed={selectedBeat.accidental===accidental} disabled={playing} onClick={()=>onChangeAccidental(accidental)} data-testid={`button-simple-composer-sign-${accidental}`}>
                <span aria-hidden="true">{accidentalSymbol[accidental]}</span>{t(accidental==='natural'?'simpleNatural':accidental==='sharp'?'simpleSharp':'simpleFlat')}
              </button>)}
            </div>
          </div>
        </section>}

        <section className="simple-composer-pick" aria-labelledby="simple-composer-pick-title">
          <div className="simple-composer-section-head">
            <div>
              <p className="simple-composer-step-label">1</p>
              <h2 id="simple-composer-pick-title">{t('simplePickNote')}</h2>
            </div>
          </div>
          <div className="simple-composer-choice-row">
            {choices.map(choice => (
              <button
                key={`${choice.pitch}-${choice.label}`}
                type="button"
                className="simple-composer-choice"
                style={{ '--choice-color': noteColor(choice.color) } as CSSProperties}
                onClick={() => onChooseNote(choice.pitch)}
                disabled={isFull || playing}
                aria-label={`${t('simplePickNote')}: ${choice.label}`}
                data-testid={`button-simple-composer-note-${choice.pitch}`}
              >
                <span className="simple-composer-choice-disc" aria-hidden="true">{choice.label}</span>
                <span className="simple-composer-choice-label">{choice.label}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="simple-composer-actions" aria-label={t('simpleComposer')}>
          <button
            type="button"
            className="simple-composer-action simple-composer-undo"
            onClick={onUndo}
            disabled={!hasNotes || playing}
            data-testid="button-simple-composer-undo"
          >
            <RotateCcw size={21} aria-hidden="true" />
            <span>{t('simpleUndo')}</span>
          </button>
          <button
            type="button"
            className="simple-composer-action simple-composer-play"
            onClick={onPlay}
            disabled={!playing && !hasNotes}
            data-testid="button-simple-composer-play"
          >
            {playing ? <Square size={20} fill="currentColor" aria-hidden="true" /> : <Play size={22} fill="currentColor" aria-hidden="true" />}
            <span>{playing ? t('simpleStop') : t('simplePlay')}</span>
          </button>
          <button
            type="button"
            className="simple-composer-action simple-composer-save"
            onClick={onSave}
            disabled={!canSave||playing}
            data-testid="button-simple-composer-save"
          >
            <Save size={21} aria-hidden="true" />
            <span>{t('simpleSave')}</span>
          </button>
        </div>

        <button
          type="button"
          className="simple-composer-full-link"
          onClick={onOpenFullComposer}
          data-testid="button-simple-composer-full"
        >
          <span>{t('fullComposer')}</span>
          <span aria-hidden="true">→</span>
        </button>
      </section>
    </div>
  );
}
