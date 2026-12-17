import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Music2, Play, Square, Trash2, Undo2, RotateCcw, Timer, Music, X } from "lucide-react";
import {
  easyComposerStaffStep,
  easyComposerEighthBeamPairs,
  easyComposerPlayheadBeat,
  easyComposerTimeline,
  type ComposerClef,
  type EasyComposerAccidental,
  type EasyComposerDuration,
  type EasyComposerEvent,
  type EasyComposerMeter,
  type EasyComposerOctaveShift,
} from "@/lib/easy-composer";
import type { InstrumentMode } from "@/lib/instrument-pitch";
import type { Translate } from "@/lib/locales";
import "./easy-composer-surface.css";

type EasyComposerSurfaceProps = {
  events: EasyComposerEvent[];
  clef: ComposerClef;
  meter: EasyComposerMeter;
  tempo: number;
  instrument: InstrumentMode;
  pitchIndex: number;
  octaveShift: EasyComposerOctaveShift;
  accidental: EasyComposerAccidental;
  duration: EasyComposerDuration;
  isRest: boolean;
  selectedEventIndex: number | null;
  noteResults: Record<number, "correct" | "wrong">;
  playbackBeat: number;
  performanceMode: boolean;
  countingIn: boolean;
  countInBeat: number | null;
  feedback: "waiting" | "correct" | "wrong";
  micIssue: "denied" | "unsupported" | "error" | null;
  isEditing: boolean;
  playing: boolean;
  t: Translate;
  onPitchIndexChange: (index: number) => void;
  onOctaveShiftChange: (value: EasyComposerOctaveShift) => void;
  onAccidentalChange: (value: EasyComposerAccidental) => void;
  onDurationChange: (value: EasyComposerDuration) => void;
  onMeterChange: (value: EasyComposerMeter) => void;
  onTempoChange: (value: number) => void;
  onInstrumentChange: (value: InstrumentMode) => void;
  onAddNote: () => void;
  onNewNote: () => void;
  onSelectEvent: (index: number) => void;
  onRemoveSelected: () => void;
  onRemoveLast: () => void;
  onPlay: () => void;
  onPerformancePlay: () => void;
  onExitPerformance: () => void;
};

const PITCHES = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const BEATS: Record<EasyComposerDuration, number> = { eighth: 0.5, quarter: 1, half: 2, dottedHalf: 3, quarterRest: 1 };
const STAFF_TOP = 65;
const STAFF_BOTTOM = 129;
const STAFF_STEP_PX = (STAFF_BOTTOM - STAFF_TOP) / 8;
const STAFF_MIDDLE = STAFF_TOP + 4 * STAFF_STEP_PX;
const BEAT_WIDTH = 58;
const FIRST_BEAT_X = 126;

function tr(t: Translate, key: string, values?: Record<string, string | number>) {
  return t(key as Parameters<Translate>[0], values);
}

function RhythmSymbol({ duration }: { duration: EasyComposerDuration }) {
  if (duration === "quarterRest") {
    return (
      <svg viewBox="0 0 42 32" className="easy-composer__rhythm-symbol" aria-hidden="true" focusable="false">
        <path d="M28 3 L19 10 L26 15 L18 21 L25 25 C29 28 25 31 21 30" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  const open = duration === "half" || duration === "dottedHalf";
  return (
    <svg viewBox="0 0 42 32" className="easy-composer__rhythm-symbol" aria-hidden="true" focusable="false">
      <ellipse
        cx="14"
        cy="21"
        rx="7"
        ry="5"
        transform="rotate(-18 14 21)"
        fill={open ? "var(--ec-paper)" : "currentColor"}
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <line x1="20.5" y1="20" x2="20.5" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {duration === "eighth" && (
        <path d="M20.5 3 C30 5 31 13 22 17 C27 12 25 8 20.5 7" fill="currentColor" />
      )}
      {duration === "dottedHalf" && <circle cx="30" cy="19" r="2" fill="currentColor" />}
    </svg>
  );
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

export function EasyComposerSurface({
  events, clef, meter, tempo, instrument, pitchIndex, octaveShift, accidental, duration, isRest, selectedEventIndex,
  noteResults, playbackBeat, performanceMode, countingIn, countInBeat, feedback, micIssue, isEditing, playing, t, onPitchIndexChange, onOctaveShiftChange,
  onAccidentalChange, onDurationChange, onMeterChange, onTempoChange, onAddNote,
  onInstrumentChange, onNewNote, onSelectEvent, onRemoveSelected, onRemoveLast, onPlay, onPerformancePlay, onExitPerformance,
}: EasyComposerSurfaceProps) {
  const timeline = useMemo(() => easyComposerTimeline(events, meter), [events, meter]);
  const measureCount = Math.max(1, Math.ceil(timeline.totalBeats / meter));
  const placements = timeline.placements;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const performancePlayRef = useRef<HTMLButtonElement>(null);
  const performanceExitRef = useRef<HTMLButtonElement>(null);
  const scorePlayRef = useRef<HTMLButtonElement>(null);
  const [scoreViewportWidth, setScoreViewportWidth] = useState(0);
  const previousLengthRef = useRef(events.length);
  const full = events.length > 0 && timeline.totalBeats >= meter * 8;

  useEffect(() => {
    const viewport = scrollerRef.current;
    if (!viewport) return;
    const updateWidth = () => setScoreViewportWidth(Math.max(0, viewport.clientWidth - 30));
    const observer = new ResizeObserver(updateWidth);
    observer.observe(viewport);
    updateWidth();
    return () => observer.disconnect();
  }, []);

  const beatWidth = scoreViewportWidth > 0
    ? Math.max(BEAT_WIDTH, Math.min(160, (scoreViewportWidth - FIRST_BEAT_X - 16) / meter))
    : BEAT_WIDTH;
  const scoreWidth = FIRST_BEAT_X + measureCount * meter * beatWidth + 8;
  const playheadX = FIRST_BEAT_X + easyComposerPlayheadBeat(placements, playbackBeat) * beatWidth;
  // Match Tone Trainer's clef baselines, scaled from its 68px glyph to this 55px glyph.
  const toneTrainerClefSize = 68;
  const composerClefSize = 55;
  const clefTouchLineY = clef === "bass"
    ? STAFF_TOP + 2 * STAFF_STEP_PX
    : STAFF_BOTTOM - 2 * STAFF_STEP_PX;
  const clefY = clef === "bass"
    ? clefTouchLineY + 6 * composerClefSize / toneTrainerClefSize
    : clefTouchLineY - 12 * composerClefSize / toneTrainerClefSize;
  const eighthBeams = useMemo(() => {
    const directions = new Map<number, boolean>();
    const groups = easyComposerEighthBeamPairs(placements, meter).map(([firstIndex, secondIndex]) => {
      const first = placements[firstIndex];
      const second = placements[secondIndex];
      const firstY = yForPitch(first.event.pitch, clef);
      const secondY = yForPitch(second.event.pitch, clef);
      const stemUp = (firstY + secondY) / 2 > STAFF_MIDDLE;
      directions.set(firstIndex, stemUp);
      directions.set(secondIndex, stemUp);
      const firstX = FIRST_BEAT_X + (first.startBeat + 0.25) * beatWidth;
      const secondX = FIRST_BEAT_X + (second.startBeat + 0.25) * beatWidth;
      return {
        firstIndex,
        secondIndex,
        x1: firstX + (stemUp ? 8 : -8),
        y1: firstY + (stemUp ? -36 : 36),
        x2: secondX + (stemUp ? 8 : -8),
        y2: secondY + (stemUp ? -36 : 36),
      };
    });
    return { groups, directions };
  }, [placements, meter, clef, beatWidth]);

  useEffect(() => {
    if (events.length > previousLengthRef.current && scrollerRef.current) {
      scrollerRef.current.scrollTo({ left: scrollerRef.current.scrollWidth, behavior: "smooth" });
    }
    previousLengthRef.current = events.length;
  }, [events.length, measureCount]);

  useLayoutEffect(() => {
    const viewport = scrollerRef.current;
    if (!playing || !viewport) return;
    const viewportWidth = scoreViewportWidth + 30;
    const maxScroll = Math.max(0, scoreWidth - scoreViewportWidth);
    const targetScroll = playheadX - viewportWidth * 0.4;
    viewport.scrollLeft = Math.max(0, Math.min(maxScroll, targetScroll));
  }, [playing, playheadX, scoreViewportWidth, scoreWidth]);

  const pitchValue = (clef === "bass" ? 48 : 60) + SEMITONES[pitchIndex] + octaveShift * 12;
  const instrumentHint = instrument === "trombone" || instrument === "voice"
    ? tr(t, "soundsAsWritten")
    : tr(t, instrument === "voiceMale" ? "voiceSoundsOctaveLower" : instrument === "trumpet" ? "trumpetSoundsLower" : instrument === "euphonium" ? "euphoniumSoundsLower" : "hornSoundsLower");
  const feedbackLabel = micIssue === "denied"
    ? tr(t, "echoPermissionDenied")
    : micIssue === "unsupported"
      ? tr(t, "echoUnsupported")
      : micIssue === "error"
        ? tr(t, "echoMicError")
        : tr(t, feedback === "correct" ? "echoInTune" : feedback === "wrong" ? "echoWrongNote" : "echoWaitingSound");
  const exitPerformance = () => {
    onExitPerformance();
    window.requestAnimationFrame(() => scorePlayRef.current?.focus());
  };
  return (
    <main
      className={`easy-composer${performanceMode ? " easy-composer--performance" : ""}`}
      data-testid="easy-composer-surface"
      role={performanceMode ? "dialog" : undefined}
      aria-modal={performanceMode || undefined}
      aria-label={performanceMode ? tr(t, "easyComposerTitle") : undefined}
      onKeyDown={(event) => {
        if (!performanceMode) return;
        if (event.key === "Escape") exitPerformance();
        if (event.key === "Tab") {
          event.preventDefault();
          if (event.shiftKey) {
            if (document.activeElement === performancePlayRef.current) performanceExitRef.current?.focus();
            else performancePlayRef.current?.focus();
          } else if (document.activeElement === performanceExitRef.current) performancePlayRef.current?.focus();
          else performanceExitRef.current?.focus();
        }
      }}
    >
      {!performanceMode && <header className="easy-composer__intro">
        <div className="easy-composer__mark" aria-hidden="true"><Music2 size={23} strokeWidth={2.2} /></div>
        <div className="easy-composer__intro-copy">
          <h1 data-testid="easy-composer-title">{tr(t, "easyComposerTitle")}</h1>
          <p data-testid="easy-composer-hint">{tr(t, "easyComposerHint")}</p>
        </div>
      </header>}

      <section className={`easy-composer__card${performanceMode ? " easy-composer__card--performance" : ""}`} aria-label={tr(t, "easyComposerTitle")}>
        {performanceMode ? (
          <div className={`easy-composer__performance-header${countingIn ? " easy-composer__performance-header--count-in" : ""}`}>
            <button
              ref={performancePlayRef}
              type="button"
              className="easy-composer__performance-play"
              aria-label={tr(t, playing || countingIn ? "stop" : "playTune")}
              aria-pressed={playing || countingIn}
              title={tr(t, playing || countingIn ? "stop" : "playTune")}
              data-testid="easy-composer-performance-play"
              onClick={onPerformancePlay}
              autoFocus
            >
              {playing || countingIn ? <Square size={15} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            </button>
            <span
              className={`easy-composer__feedback-dot easy-composer__feedback-dot--${micIssue ? "waiting" : feedback}`}
              role="status"
              aria-label={feedbackLabel}
              title={feedbackLabel}
              data-testid="easy-composer-performance-feedback"
            />
            {micIssue && <span className="easy-composer__mic-issue">{feedbackLabel}</span>}
            {countingIn && countInBeat !== null && <div className="easy-composer__count-in" role="group" aria-label={tr(t, "countInInfo", { beats: meter * 2 })} data-testid="easy-composer-count-in">
              <span className="easy-composer__count-in-bar">{Math.floor(countInBeat / meter) + 1}/2</span>
              <div className="easy-composer__count-in-beats">
                {Array.from({ length: meter }, (_, index) => (
                  <span key={index} className={index === countInBeat % meter ? "is-active" : ""} aria-current={index === countInBeat % meter ? "step" : undefined}>{index + 1}</span>
                ))}
              </div>
            </div>}
            <button ref={performanceExitRef} type="button" className="easy-composer__performance-exit" aria-label={tr(t, "stop")} title={tr(t, "stop")} onClick={exitPerformance}>
              <X size={20} />
            </button>
          </div>
        ) : <div className="easy-composer__section-heading">
          <div>
            <span className="easy-composer__score-kicker">{tr(t, "yourSong")}</span>
            <strong>{tr(t, "easyComposerScoreHint")}</strong>
          </div>
          <div className="easy-composer__score-tools">
            <label className="easy-composer__instrument" htmlFor="easy-composer-instrument">
              <span>{tr(t, "instrument")}</span>
              <select id="easy-composer-instrument" value={instrument} onChange={(event) => onInstrumentChange(event.currentTarget.value as InstrumentMode)} data-testid="select-easy-composer-instrument">
                <option value="trombone">{tr(t, "tromboneBass")}</option>
                <option value="trumpet">{tr(t, "trumpetBbTreble")}</option>
                <option value="euphonium">{tr(t, "euphoniumBbTreble")}</option>
                <option value="horn">{tr(t, "frenchHornTreble")}</option>
                <option value="voice">{tr(t, "voiceInC")}</option>
                <option value="voiceMale">{tr(t, "maleVoiceInC")}</option>
              </select>
              <small>{instrumentHint}</small>
            </label>
            <button
              type="button"
              className="easy-composer__score-undo"
              aria-label={tr(t, "easyComposerRemoveLast")}
              title={tr(t, "easyComposerRemoveLast")}
              disabled={events.length === 0}
              data-testid="easy-composer-remove-last"
              onClick={onRemoveLast}
            >
              <Undo2 size={17} aria-hidden="true" />
            </button>
            <button
              ref={scorePlayRef}
              type="button"
              className="easy-composer__score-play"
              aria-label={tr(t, playing ? "stop" : "playTune")}
              aria-pressed={playing}
              title={tr(t, playing ? "stop" : "playTune")}
              data-testid="easy-composer-play"
              onClick={onPlay}
            >
              {playing ? <Square size={13} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            </button>
          </div>
        </div>}
        <div className="easy-composer__scroll-shell">
          <div
            className="easy-composer__staff-wrap"
            data-testid="easy-composer-score-tap-area"
            ref={scrollerRef}
            tabIndex={performanceMode ? -1 : 0}
            role="group"
            aria-label={tr(t, performanceMode ? "easyComposerTitle" : isRest ? "easyComposerTapStaffForRest" : "easyComposerTapStaff")}
            onKeyDown={(keyEvent) => {
              if (performanceMode || keyEvent.target !== keyEvent.currentTarget) return;
              if (keyEvent.key === "Enter" || keyEvent.key === " ") {
                keyEvent.preventDefault();
                onAddNote();
              }
            }}
          >
            <svg
              className="easy-composer__score-track"
              viewBox={`0 -8 ${scoreWidth} 218`}
              width={scoreWidth}
              height="210"
              role="group"
              aria-label={tr(t, performanceMode ? "easyComposerTitle" : "easyComposerScoreHint")}
              data-testid="easy-composer-score"
              onClick={performanceMode ? undefined : onAddNote}
            >
              <rect x="0" y="-8" width={scoreWidth} height="218" fill="transparent" pointerEvents="all" aria-hidden="true" />
              {[0, 2, 4, 6, 8].map((step) => {
                const y = STAFF_BOTTOM - step * STAFF_STEP_PX;
                return <line key={step} className="easy-composer__staff-line" x1="12" y1={y} x2={scoreWidth - 7} y2={y} />;
              })}
              <text
                x="28"
                y={clefY}
                dominantBaseline="central"
                className="easy-composer__clef"
                aria-hidden="true"
                data-staff-anchor={clef === "bass" ? "F3" : "G4"}
              >{clef === "bass" ? "𝄢" : "𝄞"}</text>
              <text x="91" y="91" textAnchor="middle" className="easy-composer__time">{meter}</text>
              <text x="91" y="113" textAnchor="middle" className="easy-composer__time">4</text>
              {Array.from({ length: measureCount }, (_, measureIndex) => {
                const barX = FIRST_BEAT_X + (measureIndex + 1) * meter * beatWidth;
                return (
                  <g key={measureIndex}>
                    <text x={FIRST_BEAT_X + measureIndex * meter * beatWidth + 8} y="22" className="easy-composer__measure-label">{tr(t, "composerBar", { number: measureIndex + 1 })}</text>
                    <line
                      x1={barX}
                      y1="55"
                      x2={barX}
                      y2="142"
                      className="easy-composer__barline"
                      data-testid={`easy-composer-barline-${measureIndex}`}
                    />
                  </g>
                );
              })}
              {placements.map(({ event, index, startBeat }) => {
                const restEvent = event.duration === "quarterRest";
                const x = FIRST_BEAT_X + (startBeat + BEATS[event.duration] / 2) * beatWidth;
                const y = restEvent ? STAFF_MIDDLE : yForPitch(event.pitch, clef);
                const selected = !playing && selectedEventIndex === index;
                const stemUp = eighthBeams.directions.get(index) ?? y > STAFF_MIDDLE;
                const stemX = stemUp ? x + 8 : x - 8;
                const stemEndY = y + (stemUp ? -36 : 36);
                const outside = y > STAFF_BOTTOM
                  ? Math.ceil((y - STAFF_BOTTOM) / STAFF_STEP_PX)
                  : y < STAFF_TOP ? Math.ceil((STAFF_TOP - y) / STAFF_STEP_PX) : 0;
                const ledgerYs = Array.from({ length: Math.floor(outside / 2) }, (_, i) =>
                  y > STAFF_BOTTOM ? STAFF_BOTTOM + (i + 1) * STAFF_STEP_PX * 2 : STAFF_TOP - (i + 1) * STAFF_STEP_PX * 2,
                );
                const result = noteResults[index];
                const eventLabel = restEvent
                  ? tr(t, "quarterRest")
                  : `${noteName(event.pitch, event.accidental)}, ${tr(t, event.accidental ?? "natural")}, ${tr(t, event.duration)}`;
                return (
                  <g
                    key={index}
                    className={`easy-composer__note${selected ? " selected" : ""}`}
                    role={performanceMode ? undefined : "button"}
                    tabIndex={performanceMode ? -1 : 0}
                    aria-label={`${tr(t, "slot", { number: index + 1 })}, ${eventLabel}${result ? `, ${tr(t, result === "correct" ? "echoInTune" : "echoWrongNote")}` : ""}`}
                    aria-pressed={performanceMode ? undefined : selected}
                    data-testid={`easy-composer-note-${index}`}
                    onClick={performanceMode ? undefined : (clickEvent) => {
                        clickEvent.stopPropagation();
                        onSelectEvent(index);
                      }}
                    onKeyDown={performanceMode ? undefined : (keyEvent) => {
                        keyEvent.stopPropagation();
                        if (keyEvent.key === "Enter" || keyEvent.key === " ") {
                          keyEvent.preventDefault();
                          onSelectEvent(index);
                        }
                      }}
                  >
                    {!restEvent && ledgerYs.map((ledgerY, i) => <line key={i} className="easy-composer__ledger" x1={x - 14} y1={ledgerY} x2={x + 14} y2={ledgerY} />)}
                    {!restEvent && !performanceMode && !playing && <text x={x} y={Math.max(19, y - 14)} textAnchor="middle" className="easy-composer__note-label">{noteName(event.pitch, event.accidental)}</text>}
                    {result && <text
                      x={x}
                      y="43"
                      textAnchor="middle"
                      aria-hidden="true"
                      className={`easy-composer__note-result easy-composer__note-result--${result}`}
                      data-result={result}
                      data-testid={`easy-composer-note-result-${index}`}
                    >{result === "correct" ? "✓" : "×"}</text>}
                    {restEvent ? (
                      <path className="easy-composer__rest-symbol" d={`M ${x + 6} ${y - 29} L ${x - 3} ${y - 18} L ${x + 4} ${y - 11} L ${x - 4} ${y} L ${x + 4} ${y + 8} C ${x + 10} ${y + 12} ${x + 7} ${y + 20} ${x + 1} ${y + 24}`} />
                    ) : <>
                      {event.accidental && event.accidental !== "natural" && <text x={x - 17} y={y + 5} textAnchor="middle" className="easy-composer__accidental">{event.accidental === "sharp" ? "♯" : "♭"}</text>}
                      <ellipse
                        cx={x}
                        cy={y}
                        rx="9.5"
                        ry="6.5"
                        transform={`rotate(-18 ${x} ${y})`}
                        className={`easy-composer__note-head${event.duration === "half" || event.duration === "dottedHalf" ? " easy-composer__note-head--open" : " easy-composer__note-head--filled"}`}
                      />
                      {event.duration === "dottedHalf" && <circle cx={x + 16} cy={y - 2} r="2.2" className="easy-composer__note-dot" />}
                      <line className="easy-composer__note-stem" x1={stemX} y1={y} x2={stemX} y2={stemEndY} />
                      {event.duration === "eighth" && !eighthBeams.directions.has(index) && <path className="easy-composer__flag" d={stemUp
                        ? `M ${stemX} ${stemEndY} C ${stemX + 14} ${stemEndY + 5}, ${stemX + 17} ${stemEndY + 15}, ${stemX + 4} ${stemEndY + 23} C ${stemX + 10} ${stemEndY + 13}, ${stemX + 5} ${stemEndY + 8}, ${stemX} ${stemEndY + 7} Z`
                        : `M ${stemX} ${stemEndY} C ${stemX + 14} ${stemEndY - 5}, ${stemX + 17} ${stemEndY - 15}, ${stemX + 4} ${stemEndY - 23} C ${stemX + 10} ${stemEndY - 13}, ${stemX + 5} ${stemEndY - 8}, ${stemX} ${stemEndY - 7} Z`} />}
                    </>}
                  </g>
                );
              })}
              {eighthBeams.groups.map(({ firstIndex, secondIndex, x1, y1, x2, y2 }) => (
                <line
                  key={`${firstIndex}-${secondIndex}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  className="easy-composer__beam"
                  data-testid={`easy-composer-beam-${firstIndex}-${secondIndex}`}
                />
              ))}
              {performanceMode && playing && <g className="easy-composer__playhead" aria-hidden="true" pointerEvents="none" data-testid="easy-composer-playhead">
                <line x1={playheadX} y1="48" x2={playheadX} y2="188" className="easy-composer__playhead-line" />
                <path d={`M ${playheadX - 6} 48 L ${playheadX + 6} 48 L ${playheadX} 57 Z`} className="easy-composer__playhead-tip" />
              </g>}
            </svg>
            {events.length === 0 && (
              <div className="easy-composer__empty" data-testid="easy-composer-empty">
                <span className="easy-composer__empty-mark"><Music size={19} /></span>
                <span>{tr(t, "easyComposerNoNotes")}</span>
              </div>
            )}
          </div>
        </div>
        {full && !performanceMode && <p className="easy-composer__full" role="status" data-testid="easy-composer-full">{tr(t, "easyComposerFull")}</p>}

        {!performanceMode && <div className="easy-composer__mode-strip" data-testid="easy-composer-mode">
          <span className={`easy-composer__mode-dot${isEditing ? " is-editing" : ""}`} />
          <span>{isEditing
            ? tr(t, isRest ? "easyComposerEditingRest" : "easyComposerEditingNote", { number: (selectedEventIndex ?? 0) + 1 })
            : tr(t, isRest ? "easyComposerTapStaffForRest" : "easyComposerSelectPitch")}</span>
          {isEditing && <button type="button" className="easy-composer__new-note" data-testid="easy-composer-new-note" onClick={onNewNote}><RotateCcw size={15} />{tr(t, "easyComposerNewNote")}</button>}
        </div>}

        {!performanceMode && <div className="easy-composer__controls">
          <section className="easy-composer__control-panel easy-composer__pitch-panel" aria-label={tr(t, "easyComposerSelectPitch")}>
            <div className="easy-composer__panel-heading">
              <h2 className="easy-composer__control-title"><Music2 size={17} />{tr(t, "easyComposerSelectPitch")}</h2>
              <span className="easy-composer__note-preview" data-testid="easy-composer-pitch-preview">{isRest ? tr(t, "quarterRest") : noteName(pitchValue, accidental)}</span>
            </div>
            <div className="easy-composer__solfege-row" role="group" aria-label={tr(t, "easyComposerSelectPitch")}>
              {PITCHES.map((pitch, index) => (
                  <button key={pitch} type="button" className="easy-composer__solfege" aria-label={pitch} aria-pressed={pitchIndex === index} disabled={isRest} data-testid={`easy-composer-pitch-${index}`} onClick={() => onPitchIndexChange(index)}>{pitch}</button>
              ))}
            </div>
            <div className="easy-composer__pitch-setting">
              <span className="easy-composer__setting-label">{tr(t, "accidental")}</span>
              <div className="easy-composer__pitch-row easy-composer__accidentals" role="group" aria-label={tr(t, "accidental")}>
                {(["natural", "sharp", "flat"] as EasyComposerAccidental[]).map((value) => (
                  <button key={value} type="button" className="easy-composer__pitch-choice" aria-label={tr(t, value)} title={tr(t, value)} aria-pressed={accidental === value} disabled={isRest} data-testid={`easy-composer-accidental-${value}`} onClick={() => onAccidentalChange(value)}><span aria-hidden="true">{value === "natural" ? "♮" : value === "sharp" ? "♯" : "♭"}</span></button>
                ))}
              </div>
            </div>
          </section>

          <div className="easy-composer__side-controls">
            <section className="easy-composer__control-panel" aria-label={tr(t, "easyComposerChooseRhythm")}>
              <h2 className="easy-composer__control-title"><Music size={17} />{tr(t, "easyComposerChooseRhythm")}</h2>
              <div className="easy-composer__duration-row" role="group" aria-label={tr(t, "easyComposerChooseRhythm")}>
                {(["eighth", "quarter", "half", "dottedHalf", "quarterRest"] as EasyComposerDuration[]).map((value) => (
                  <button key={value} type="button" className="easy-composer__choice" aria-label={tr(t, value)} aria-pressed={duration === value} data-testid={`easy-composer-duration-${value}`} onClick={() => onDurationChange(value)}>
                    <RhythmSymbol duration={value} />
                    <span>{tr(t, value)}</span>
                  </button>
                ))}
              </div>
              <div className="easy-composer__pitch-setting easy-composer__rhythm-octave-setting">
                <span className="easy-composer__setting-label">{tr(t, "octave")}</span>
                <div className="easy-composer__pitch-row" role="group" aria-label={tr(t, "octave")}>
                  {([
                    { value: -1, key: "easyComposerLowerOctave" },
                    { value: 0, key: "easyComposerWrittenOctave" },
                    { value: 1, key: "easyComposerHigherOctave" },
                  ] as { value: EasyComposerOctaveShift; key: string }[]).map(({ value, key }) => (
                    <button key={value} type="button" className="easy-composer__pitch-choice" aria-label={tr(t, key)} aria-pressed={octaveShift === value} disabled={isRest} data-testid={`easy-composer-octave-${value}`} onClick={() => onOctaveShiftChange(value)}>{tr(t, key)}</button>
                  ))}
                </div>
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
              <input id="easy-composer-tempo" className="easy-composer__range" type="range" min="50" max="140" step="1" value={tempo} aria-label={tr(t, "songSpeed")} data-testid="easy-composer-tempo" onChange={(event) => onTempoChange(Number(event.currentTarget.value))} />
              {isEditing && <div className="easy-composer__action-row">
                  <button type="button" className="easy-composer__action easy-composer__action--remove" aria-label={tr(t, "removeSelected")} title={tr(t, "easyComposerUndo")} disabled={selectedEventIndex === null} data-testid="easy-composer-remove-selected" onClick={onRemoveSelected}><Trash2 size={16} /><span>{tr(t, "removeSelected")}</span></button>
              </div>}
            </section>
          </div>
        </div>}
      </section>
    </main>
  );
}

export default EasyComposerSurface;
