import { useEffect, useMemo, useRef } from "react";
import { Music2, Play, Square, Trash2, Plus, RotateCcw, Timer, Music } from "lucide-react";
import {
  easyComposerStaffStep,
  easyComposerTimeline,
  type ComposerClef,
  type EasyComposerAccidental,
  type EasyComposerDuration,
  type EasyComposerEvent,
  type EasyComposerMeter,
  type EasyComposerOctaveShift,
} from "@/lib/easy-composer";
import type { Translate } from "@/lib/locales";
import "./easy-composer-surface.css";

type EasyComposerSurfaceProps = {
  events: EasyComposerEvent[];
  clef: ComposerClef;
  meter: EasyComposerMeter;
  tempo: number;
  pitchIndex: number;
  octaveShift: EasyComposerOctaveShift;
  accidental: EasyComposerAccidental;
  duration: EasyComposerDuration;
  selectedEventIndex: number | null;
  activeEventIndex: number | null;
  isEditing: boolean;
  playing: boolean;
  t: Translate;
  onPitchIndexChange: (index: number) => void;
  onOctaveShiftChange: (value: EasyComposerOctaveShift) => void;
  onAccidentalChange: (value: EasyComposerAccidental) => void;
  onDurationChange: (value: EasyComposerDuration) => void;
  onMeterChange: (value: EasyComposerMeter) => void;
  onTempoChange: (value: number) => void;
  onAddNote: () => void;
  onNewNote: () => void;
  onSelectEvent: (index: number) => void;
  onRemoveSelected: () => void;
  onRemoveLast: () => void;
  onPlay: () => void;
};

const PITCHES = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const BEATS: Record<EasyComposerDuration, number> = { eighth: 0.5, quarter: 1, half: 2 };
const STAFF_TOP = 65;
const STAFF_BOTTOM = 129;
const STAFF_STEP_PX = (STAFF_BOTTOM - STAFF_TOP) / 8;
const MEASURE_WIDTH = 470;
const MUSIC_START = 145;
const MUSIC_WIDTH = 292;

function tr(t: Translate, key: string, values?: Record<string, string | number>) {
  return t(key as Parameters<Translate>[0], values);
}

function noteName(pitch: number, accidental?: EasyComposerAccidental) {
  const pc = ((pitch % 12) + 12) % 12;
  const index = SEMITONES.indexOf(pc);
  const sign = accidental === "sharp" ? "♯" : accidental === "flat" ? "♭" : "";
  return `${PITCHES[index] ?? "Do"}${sign}${Math.floor(pitch / 12) - 1}`;
}

function yForPitch(pitch: number, clef: ComposerClef) {
  return STAFF_BOTTOM - easyComposerStaffStep(pitch, clef) * STAFF_STEP_PX;
}

type PlacedEvent = { event: EasyComposerEvent; index: number; beat: number };
type Measure = { events: PlacedEvent[] };

function makeMeasures(events: EasyComposerEvent[], meter: EasyComposerMeter): Measure[] {
  const timeline = easyComposerTimeline(events, meter);
  const count = Math.max(1, Math.ceil(timeline.totalBeats / meter));
  const result = Array.from({ length: count }, () => ({ events: [] } as Measure));
  timeline.placements.forEach(({ event, index, startBeat }) => {
    const measureIndex = Math.floor(startBeat / meter);
    result[measureIndex]?.events.push({ event, index, beat: startBeat - measureIndex * meter });
  });
  return result;
}

function ScoreMeasure({
  measure,
  number,
  meter,
  clef,
  selectedEventIndex,
  activeEventIndex,
  onSelectEvent,
  t,
}: {
  measure: Measure;
  number: number;
  meter: EasyComposerMeter;
  clef: ComposerClef;
  selectedEventIndex: number | null;
  activeEventIndex: number | null;
  onSelectEvent: (index: number) => void;
  t: Translate;
}) {
  const xAtBeat = (beat: number) => MUSIC_START + (beat / meter) * MUSIC_WIDTH;
  return (
    <svg
      className="easy-composer__measure"
      viewBox={`0 -8 ${MEASURE_WIDTH} 218`}
      role="group"
      aria-label={`${tr(t, "composerBar", { number })}, ${meter}/4`}
      data-testid={`easy-composer-measure-${number - 1}`}
    >
      <text x="18" y="22" className="easy-composer__measure-label">{tr(t, "composerBar", { number })}</text>
      {[0, 2, 4, 6, 8].map((step) => {
        const y = STAFF_BOTTOM - step * STAFF_STEP_PX;
        return <line key={step} className="easy-composer__staff-line" x1="12" y1={y} x2={MEASURE_WIDTH - 10} y2={y} />;
      })}
      <text x="30" y="112" className="easy-composer__clef" aria-hidden="true">{clef === "bass" ? "𝄢" : "𝄞"}</text>
      <text x="93" y="91" textAnchor="middle" className="easy-composer__time">{meter}</text>
      <text x="93" y="113" textAnchor="middle" className="easy-composer__time">4</text>
      <line x1={MEASURE_WIDTH - 12} y1="55" x2={MEASURE_WIDTH - 12} y2="142" className="easy-composer__barline" />
      {measure.events.map(({ event, index, beat }) => {
        const x = xAtBeat(beat + BEATS[event.duration] / 2);
        const y = yForPitch(event.pitch, clef);
        const selected = selectedEventIndex === index;
        const active = activeEventIndex === index;
        const stemUp = y > STAFF_TOP + 4 * STAFF_STEP_PX;
        const stemX = stemUp ? x + 8 : x - 8;
        const stemEndY = y + (stemUp ? -36 : 36);
        const outside = y > STAFF_BOTTOM
          ? Math.ceil((y - STAFF_BOTTOM) / STAFF_STEP_PX)
          : y < STAFF_TOP ? Math.ceil((STAFF_TOP - y) / STAFF_STEP_PX) : 0;
        const ledgerYs = Array.from({ length: Math.floor(outside / 2) }, (_, i) =>
          y > STAFF_BOTTOM ? STAFF_BOTTOM + (i + 1) * STAFF_STEP_PX * 2 : STAFF_TOP - (i + 1) * STAFF_STEP_PX * 2,
        );
        return (
          <g
            key={index}
            className={`easy-composer__note${selected ? " selected" : ""}${active ? " playing" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`${tr(t, "slot", { number: index + 1 })}, ${noteName(event.pitch, event.accidental)}, ${tr(t, event.accidental ?? "natural")}, ${tr(t, event.duration)}`}
            aria-pressed={selected}
            data-testid={`easy-composer-note-${index}`}
            onClick={() => onSelectEvent(index)}
            onKeyDown={(keyEvent) => {
              if (keyEvent.key === "Enter" || keyEvent.key === " ") {
                keyEvent.preventDefault();
                onSelectEvent(index);
              }
            }}
          >
            {ledgerYs.map((ledgerY, i) => <line key={i} className="easy-composer__ledger" x1={x - 14} y1={ledgerY} x2={x + 14} y2={ledgerY} />)}
            <text x={x} y={Math.max(19, y - 14)} textAnchor="middle" className="easy-composer__note-label">{noteName(event.pitch, event.accidental)}</text>
            {event.accidental && event.accidental !== "natural" && <text x={x - 17} y={y + 5} textAnchor="middle" className="easy-composer__accidental">{event.accidental === "sharp" ? "♯" : "♭"}</text>}
            <ellipse
              cx={x}
              cy={y}
              rx="9.5"
              ry="6.5"
              transform={`rotate(-18 ${x} ${y})`}
              className={`easy-composer__note-head${event.duration === "half" ? " easy-composer__note-head--open" : " easy-composer__note-head--filled"}`}
            />
            {event.duration !== "half" && <line className="easy-composer__note-stem" x1={stemX} y1={y} x2={stemX} y2={stemEndY} />}
            {event.duration === "eighth" && <path className="easy-composer__flag" d={stemUp
              ? `M ${stemX} ${stemEndY} C ${stemX + 16} ${stemEndY + 6}, ${stemX + 13} ${stemEndY + 16}, ${stemX + 3} ${stemEndY + 20} C ${stemX + 9} ${stemEndY + 12}, ${stemX + 7} ${stemEndY + 8}, ${stemX} ${stemEndY + 6}`
              : `M ${stemX} ${stemEndY} C ${stemX - 16} ${stemEndY - 6}, ${stemX - 13} ${stemEndY - 16}, ${stemX - 3} ${stemEndY - 20} C ${stemX - 9} ${stemEndY - 12}, ${stemX - 7} ${stemEndY - 8}, ${stemX} ${stemEndY - 6}`} />}
          </g>
        );
      })}
    </svg>
  );
}

export function EasyComposerSurface({
  events, clef, meter, tempo, pitchIndex, octaveShift, accidental, duration, selectedEventIndex,
  activeEventIndex, isEditing, playing, t, onPitchIndexChange, onOctaveShiftChange,
  onAccidentalChange, onDurationChange, onMeterChange, onTempoChange, onAddNote,
  onNewNote, onSelectEvent, onRemoveSelected, onRemoveLast, onPlay,
}: EasyComposerSurfaceProps) {
  const measures = useMemo(() => makeMeasures(events, meter), [events, meter]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const previousLengthRef = useRef(events.length);
  const full = events.length > 0 && easyComposerTimeline(events, meter).totalBeats >= meter * 8;

  useEffect(() => {
    if (events.length > previousLengthRef.current && scrollerRef.current) {
      scrollerRef.current.scrollTo({ left: scrollerRef.current.scrollWidth, behavior: "smooth" });
    }
    previousLengthRef.current = events.length;
  }, [events.length, measures.length]);

  useEffect(() => {
    if (activeEventIndex === null || !scrollerRef.current) return;
    const activeNote = scrollerRef.current.querySelector(`[data-testid="easy-composer-note-${activeEventIndex}"]`);
    activeNote?.scrollIntoView({behavior:"smooth",block:"nearest",inline:"nearest"});
  }, [activeEventIndex]);

  const pitchValue = (clef === "bass" ? 48 : 60) + SEMITONES[pitchIndex] + octaveShift * 12;
  return (
    <main className="easy-composer" data-testid="easy-composer-surface">
      <header className="easy-composer__intro">
        <div className="easy-composer__mark" aria-hidden="true"><Music2 size={23} strokeWidth={2.2} /></div>
        <div className="easy-composer__intro-copy">
          <h1 data-testid="easy-composer-title">{tr(t, "easyComposerTitle")}</h1>
          <p data-testid="easy-composer-hint">{tr(t, "easyComposerHint")}</p>
        </div>
      </header>

      <section className="easy-composer__card" aria-label={tr(t, "easyComposerTitle")}>
        <div className="easy-composer__section-heading">
          <div>
            <span className="easy-composer__score-kicker">{tr(t, "yourSong")}</span>
            <strong>{tr(t, "easyComposerScoreHint")}</strong>
          </div>
          <span className="easy-composer__clef-label" data-testid="easy-composer-clef">{tr(t, clef === "bass" ? "bassClef" : "trebleClef")}</span>
        </div>
        <div className="easy-composer__scroll-shell">
          <div className="easy-composer__staff-wrap" data-testid="easy-composer-score" ref={scrollerRef} tabIndex={0} aria-label={tr(t, "easyComposerScoreHint")}>
            <div className="easy-composer__score-track">
              {measures.map((measure, measureIndex) => (
                <ScoreMeasure key={measureIndex} measure={measure} number={measureIndex + 1} meter={meter} clef={clef} selectedEventIndex={selectedEventIndex} activeEventIndex={activeEventIndex} onSelectEvent={onSelectEvent} t={t} />
              ))}
            </div>
            {events.length === 0 && (
              <div className="easy-composer__empty" data-testid="easy-composer-empty">
                <span className="easy-composer__empty-mark"><Music size={19} /></span>
                <span>{tr(t, "easyComposerNoNotes")}</span>
              </div>
            )}
          </div>
        </div>
        {full && <p className="easy-composer__full" role="status" data-testid="easy-composer-full">{tr(t, "easyComposerFull")}</p>}

        <div className="easy-composer__mode-strip" data-testid="easy-composer-mode">
          <span className={`easy-composer__mode-dot${isEditing ? " is-editing" : ""}`} />
          <span>{isEditing ? tr(t, "easyComposerEditingNote", { number: (selectedEventIndex ?? 0) + 1 }) : tr(t, "easyComposerSelectPitch")}</span>
          {isEditing && <button type="button" className="easy-composer__new-note" data-testid="easy-composer-new-note" onClick={onNewNote}><RotateCcw size={15} />{tr(t, "easyComposerNewNote")}</button>}
        </div>

        <div className="easy-composer__controls">
          <section className="easy-composer__control-panel easy-composer__pitch-panel" aria-label={tr(t, "easyComposerSelectPitch")}>
            <div className="easy-composer__panel-heading">
              <h2 className="easy-composer__control-title"><Music2 size={17} />{tr(t, "easyComposerSelectPitch")}</h2>
              <span className="easy-composer__note-preview" data-testid="easy-composer-pitch-preview">{noteName(pitchValue, accidental)}</span>
            </div>
            <div className="easy-composer__solfege-row" role="group" aria-label={tr(t, "easyComposerSelectPitch")}>
              {PITCHES.map((pitch, index) => (
                <button key={pitch} type="button" className="easy-composer__solfege" aria-label={pitch} aria-pressed={pitchIndex === index} data-testid={`easy-composer-pitch-${index}`} onClick={() => onPitchIndexChange(index)}>{pitch}</button>
              ))}
            </div>
            <div className="easy-composer__pitch-setting">
              <span className="easy-composer__setting-label">{tr(t, "accidental")}</span>
              <div className="easy-composer__pitch-row" role="group" aria-label={tr(t, "accidental")}>
                {(["natural", "sharp", "flat"] as EasyComposerAccidental[]).map((value) => (
                  <button key={value} type="button" className="easy-composer__pitch-choice" aria-label={tr(t, value)} aria-pressed={accidental === value} data-testid={`easy-composer-accidental-${value}`} onClick={() => onAccidentalChange(value)}>{tr(t, value)}</button>
                ))}
              </div>
            </div>
            <div className="easy-composer__pitch-setting">
              <span className="easy-composer__setting-label">{tr(t, "octave")}</span>
              <div className="easy-composer__pitch-row" role="group" aria-label={tr(t, "octave")}>
                {([
                  { value: -1, key: "easyComposerLowerOctave" },
                  { value: 0, key: "easyComposerWrittenOctave" },
                  { value: 1, key: "easyComposerHigherOctave" },
                ] as { value: EasyComposerOctaveShift; key: string }[]).map(({ value, key }) => (
                  <button key={value} type="button" className="easy-composer__pitch-choice" aria-label={tr(t, key)} aria-pressed={octaveShift === value} data-testid={`easy-composer-octave-${value}`} onClick={() => onOctaveShiftChange(value)}>{tr(t, key)}</button>
                ))}
              </div>
            </div>
          </section>

          <div className="easy-composer__side-controls">
            <section className="easy-composer__control-panel" aria-label={tr(t, "easyComposerChooseRhythm")}>
              <h2 className="easy-composer__control-title"><Music size={17} />{tr(t, "easyComposerChooseRhythm")}</h2>
              <div className="easy-composer__duration-row" role="group" aria-label={tr(t, "easyComposerChooseRhythm")}>
                {(["eighth", "quarter", "half"] as EasyComposerDuration[]).map((value) => (
                  <button key={value} type="button" className="easy-composer__choice" aria-label={tr(t, value)} aria-pressed={duration === value} data-testid={`easy-composer-duration-${value}`} onClick={() => onDurationChange(value)}>
                    <span className="easy-composer__rhythm-symbol" aria-hidden="true">{value === "eighth" ? "♪" : value === "quarter" ? "♩" : "𝅗𝅥"}</span><span>{tr(t, value)}</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="easy-composer__control-panel" aria-label={tr(t, "timeSignature")}>
              <h2 className="easy-composer__control-title"><Timer size={17} />{tr(t, "timeSignature")}</h2>
              <div className="easy-composer__meter-row" role="group" aria-label={tr(t, "timeSignature")}>
                {([2, 3, 4] as EasyComposerMeter[]).map((value) => (
                  <button key={value} type="button" className="easy-composer__choice easy-composer__meter-choice" aria-label={`${value}/4`} aria-pressed={meter === value} data-testid={`easy-composer-meter-${value}`} onClick={() => onMeterChange(value)}>{value}/4</button>
                ))}
              </div>
            </section>
            <section className="easy-composer__control-panel easy-composer__play-panel" aria-label={tr(t, "songSpeed")}>
              <label className="easy-composer__tempo-head" htmlFor="easy-composer-tempo"><span>{tr(t, "songSpeed")}</span><span className="easy-composer__tempo-value" data-testid="easy-composer-tempo-value">{tr(t, "beatsPerMinute", { tempo })}</span></label>
              <input id="easy-composer-tempo" className="easy-composer__range" type="range" min="60" max="140" step="1" value={tempo} aria-label={tr(t, "songSpeed")} data-testid="easy-composer-tempo" onChange={(event) => onTempoChange(Number(event.currentTarget.value))} />
              <div className="easy-composer__action-row">
                <button type="button" className="easy-composer__action easy-composer__action--play" aria-label={tr(t, playing ? "stop" : "playTune")} data-testid="easy-composer-play" onClick={onPlay}>{playing ? <Square size={16} fill="currentColor" /> : <Play size={17} fill="currentColor" />}<span>{tr(t, playing ? "stop" : "playTune")}</span></button>
                {isEditing ? (
                  <button type="button" className="easy-composer__action easy-composer__action--remove" aria-label={tr(t, "removeSelected")} title={tr(t, "easyComposerUndo")} disabled={selectedEventIndex === null} data-testid="easy-composer-remove-selected" onClick={onRemoveSelected}><Trash2 size={16} /><span>{tr(t, "removeSelected")}</span></button>
                ) : (
                  <button type="button" className="easy-composer__action easy-composer__action--remove" aria-label={tr(t, "easyComposerRemoveLast")} disabled={events.length === 0} data-testid="easy-composer-remove-last" onClick={onRemoveLast}><Trash2 size={16} /><span>{tr(t, "easyComposerRemoveLast")}</span></button>
                )}
              </div>
            </section>
          </div>
        </div>
        {!isEditing && (
          <div className="easy-composer__add-bar">
            <span className="easy-composer__add-summary" data-testid="easy-composer-next-note">{noteName(pitchValue, accidental)} <i>·</i> {tr(t, duration)}</span>
            <button type="button" className="easy-composer__add-button" data-testid="easy-composer-add-note" onClick={onAddNote}><Plus size={19} strokeWidth={2.7} />{tr(t, "easyComposerAddNote")}</button>
          </div>
        )}
      </section>
    </main>
  );
}

export default EasyComposerSurface;
