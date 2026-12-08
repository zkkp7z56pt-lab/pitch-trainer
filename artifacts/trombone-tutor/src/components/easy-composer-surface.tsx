import { useMemo, type KeyboardEvent, type MouseEvent } from "react";
import { Music2, Music, Play, Square, Trash2, Hand, Timer } from "lucide-react";
import { easyComposerStaffStep, easyComposerTimeline, type EasyComposerEvent, type EasyComposerAccidental, type EasyComposerDuration, type EasyComposerMeter, type ComposerClef, type EasyComposerOctaveShift } from "@/lib/easy-composer";
import type { Translate } from "@/lib/locales";
import "./easy-composer-surface.css";

type EasyComposerSurfaceProps = {
  events: EasyComposerEvent[];
  pitchOptions: number[];
  clef: ComposerClef;
  meter: EasyComposerMeter;
  tempo: number;
  selectedDuration: EasyComposerDuration;
  nextAccidental: EasyComposerAccidental;
  octaveShift: EasyComposerOctaveShift;
  selectedEventIndex: number | null;
  activeEventIndex: number | null;
  playing: boolean;
  t: Translate;
  onAddPitch: (pitch: number) => void;
  onSelectEvent: (index: number) => void;
  onSelectDuration: (duration: EasyComposerDuration) => void;
  onAccidentalChange: (accidental: EasyComposerAccidental) => void;
  onOctaveShiftChange: (shift: EasyComposerOctaveShift) => void;
  onMeterChange: (meter: EasyComposerMeter) => void;
  onTempoChange: (tempo: number) => void;
  onPlay: () => void;
  onRemoveSelected: () => void;
};

const BEATS: Record<EasyComposerDuration, number> = { eighth: 0.5, quarter: 1, half: 2 };
const STAFF_TOP = 68;
const STAFF_BOTTOM = 132;
const STAFF_STEP_PX = (STAFF_BOTTOM - STAFF_TOP) / 8;

function translated(t: Translate, key: string, values?: Record<string, string | number>) {
  return t(key as Parameters<Translate>[0], values);
}

function pitchLabel(pitch: number, accidental: EasyComposerAccidental = "natural") {
  const names = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
  const naturalSemitones = [0, 2, 4, 5, 7, 9, 11];
  const pitchClass = ((pitch % 12) + 12) % 12;
  const index = naturalSemitones.indexOf(pitchClass);
  const accidentalSymbol = accidental === "sharp" ? "♯" : accidental === "flat" ? "♭" : "";
  return `${names[index] ?? "Do"}${accidentalSymbol}${Math.floor(pitch / 12) - 1}`;
}

function staffY(pitch: number, clef: ComposerClef) {
  return STAFF_BOTTOM - easyComposerStaffStep(pitch, clef) * STAFF_STEP_PX;
}

type PlacedEvent = { event: EasyComposerEvent; index: number; beat: number };
type Measure = { events: PlacedEvent[]; used: number };

function arrangeMeasures(events: EasyComposerEvent[], meter: EasyComposerMeter): Measure[] {
  const timeline = easyComposerTimeline(events, meter);
  const measures = Array.from({ length: Math.max(1, Math.ceil(timeline.totalBeats / meter)) }, () => ({ events: [], used: 0 } as Measure));
  timeline.placements.forEach(({ event, index, startBeat }) => {
    const measureIndex = Math.floor(startBeat / meter);
    const beat = startBeat - measureIndex * meter;
    const measure = measures[measureIndex];
    measure.events.push({ event, index, beat });
    measure.used = Math.max(measure.used, beat + BEATS[event.duration]);
  });
  return measures;
}

function MeasureStaff({
  measure,
  measureIndex,
  pitchOptions,
  clef,
  meter,
  selectedEventIndex,
  activeEventIndex,
  onAddPitch,
  onSelectEvent,
  t,
}: {
  measure: Measure;
  measureIndex: number;
  pitchOptions: number[];
  clef: ComposerClef;
  meter: EasyComposerMeter;
  selectedEventIndex: number | null;
  activeEventIndex: number | null;
  onAddPitch: (pitch: number) => void;
  onSelectEvent: (index: number) => void;
  t: Translate;
}) {
  const xAtBeat = (beat: number) => 174 + (beat / meter) * 530;
  const pitchFromY = (y: number) => {
    const nearestStep = Math.max(0, Math.min(pitchOptions.length - 1, Math.round((STAFF_BOTTOM - y) / STAFF_STEP_PX)));
    return pitchOptions[nearestStep];
  };

  const addFromPointer = (event: MouseEvent<SVGRectElement>) => {
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg || pitchOptions.length === 0) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const local = point.matrixTransform(matrix.inverse());
    onAddPitch(pitchFromY(local.y));
  };

  const addFromKeyboard = (event: KeyboardEvent<SVGRectElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onAddPitch(pitchOptions[Math.floor((pitchOptions.length - 1) / 2)]);
  };

  return (
    <svg
      className="easy-composer__measure"
      viewBox="0 0 760 220"
      role="group"
      aria-label={`${translated(t, "composerBar", { number: measureIndex + 1 })}, ${meter}/4`}
      data-testid={`easy-composer-measure-${measureIndex}`}
    >
      <text x="16" y="18" className="easy-composer__measure-label">{translated(t, "composerBar", { number: measureIndex + 1 })}</text>
      {[0, 2, 4, 6, 8].map((step) => {
        const y = STAFF_BOTTOM - step * STAFF_STEP_PX;
        return <line key={step} className="easy-composer__staff-line" x1="18" y1={y} x2="726" y2={y} />;
      })}
      <text x="24" y="111" className="easy-composer__clef" aria-hidden="true">{clef === "bass" ? "𝄢" : "𝄞"}</text>
      <text x="111" y="93" textAnchor="middle" className="easy-composer__time">{meter}</text>
      <text x="111" y="114" textAnchor="middle" className="easy-composer__time">4</text>
      <line x1="724" y1="58" x2="724" y2="142" className="easy-composer__barline" />
      <rect
        x="165"
        y="47"
        width="548"
        height="95"
        className="easy-composer__tap-area"
        role="button"
        tabIndex={pitchOptions.length ? 0 : -1}
        aria-label={translated(t, "easyComposerTapStaff")}
        data-testid={`easy-composer-tap-staff-${measureIndex}`}
        onClick={addFromPointer}
        onKeyDown={addFromKeyboard}
      />
      {measure.events.map(({ event, index, beat }) => {
        const x = xAtBeat(beat + BEATS[event.duration] / 2);
        const y = staffY(event.pitch, clef);
        const selected = selectedEventIndex === index;
        const active = activeEventIndex === index;
        const below = y > STAFF_BOTTOM;
        const above = y < STAFF_TOP;
        const stemUp = y > STAFF_TOP + 4 * STAFF_STEP_PX;
        const stemX = stemUp ? x + 8 : x - 8;
        const stemEndY = y + (stemUp ? -37 : 37);
        const stepsOutside = below
          ? Math.ceil((y - STAFF_BOTTOM) / STAFF_STEP_PX)
          : above ? Math.ceil((STAFF_TOP - y) / STAFF_STEP_PX) : 0;
        const accidentalSymbol = event.accidental === "sharp" ? "♯" : event.accidental === "flat" ? "♭" : "";
        const ledgerYs = Array.from({ length: Math.floor(stepsOutside / 2) }, (_, ledgerIndex) =>
          below ? STAFF_BOTTOM + (ledgerIndex + 1) * STAFF_STEP_PX * 2 : STAFF_TOP - (ledgerIndex + 1) * STAFF_STEP_PX * 2,
        );
        const filled = event.duration !== "half";
        return (
          <g
            key={index}
            className={`easy-composer__note${selected ? " selected" : ""}${active ? " playing" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`${translated(t, "slot", { number: index + 1 })}, ${pitchLabel(event.pitch, event.accidental)}, ${translated(t, event.accidental ?? "natural")}, ${translated(t, event.duration)}`}
            aria-pressed={selected}
            data-testid={`easy-composer-note-${index}`}
            onClick={(clickEvent) => { clickEvent.stopPropagation(); onSelectEvent(index); }}
            onKeyDown={(keyEvent) => {
              if (keyEvent.key === "Enter" || keyEvent.key === " ") {
                keyEvent.preventDefault();
                keyEvent.stopPropagation();
                onSelectEvent(index);
              }
            }}
          >
            <rect
              className="easy-composer__note-hit-area"
              x={x - 24}
              y={y - 22}
              width="48"
              height="44"
              aria-hidden="true"
            />
            {ledgerYs.map((ledgerY, ledgerIndex) => <line key={ledgerIndex} className="easy-composer__ledger" x1={x - 14} y1={ledgerY} x2={x + 14} y2={ledgerY} />)}
            <text x={x} y={Math.max(22, y - 14)} textAnchor="middle" className="easy-composer__note-label">{pitchLabel(event.pitch, event.accidental)}</text>
            {accidentalSymbol && <text x={x - 17} y={y + 5} textAnchor="middle" className="easy-composer__accidental">{accidentalSymbol}</text>}
            <ellipse
              cx={x}
              cy={y}
              rx="9.5"
              ry="6.5"
              transform={`rotate(-18 ${x} ${y})`}
              className={`easy-composer__note-head ${filled ? "easy-composer__note-head--filled" : "easy-composer__note-head--open"}`}
            />
            <line className="easy-composer__note-stem" x1={stemX} y1={y} x2={stemX} y2={stemEndY} />
            {event.duration === "eighth" && (stemUp
              ? <path className="easy-composer__flag" d={`M ${stemX} ${stemEndY} C ${stemX + 16} ${stemEndY + 6}, ${stemX + 13} ${stemEndY + 16}, ${stemX + 3} ${stemEndY + 20} C ${stemX + 9} ${stemEndY + 12}, ${stemX + 7} ${stemEndY + 8}, ${stemX} ${stemEndY + 6}`} />
              : <path className="easy-composer__flag" d={`M ${stemX} ${stemEndY} C ${stemX - 16} ${stemEndY - 6}, ${stemX - 13} ${stemEndY - 16}, ${stemX - 3} ${stemEndY - 20} C ${stemX - 9} ${stemEndY - 12}, ${stemX - 7} ${stemEndY - 8}, ${stemX} ${stemEndY - 6}`} />)}
          </g>
        );
      })}
    </svg>
  );
}

export function EasyComposerSurface({
  events,
  pitchOptions,
  clef,
  meter,
  tempo,
  selectedDuration,
  nextAccidental,
  octaveShift,
  selectedEventIndex,
  activeEventIndex,
  playing,
  t,
  onAddPitch,
  onSelectEvent,
  onSelectDuration,
  onAccidentalChange,
  onOctaveShiftChange,
  onMeterChange,
  onTempoChange,
  onPlay,
  onRemoveSelected,
}: EasyComposerSurfaceProps) {
  const measures = useMemo(() => arrangeMeasures(events, meter), [events, meter]);
  const full = events.length > 0 && easyComposerTimeline(events, meter).totalBeats >= meter * 8;
  const durations: EasyComposerDuration[] = ["eighth", "quarter", "half"];

  return (
    <main className="easy-composer" data-testid="easy-composer-surface">
      <header className="easy-composer__intro">
        <div className="easy-composer__mark" aria-hidden="true"><Music2 size={24} strokeWidth={2.2} /></div>
        <div>
          <h1 data-testid="easy-composer-title">{translated(t, "easyComposerTitle")}</h1>
          <p data-testid="easy-composer-hint">{translated(t, "easyComposerHint")}</p>
        </div>
      </header>

      <section className="easy-composer__card" aria-label={translated(t, "easyComposerTitle")}>
        <div className="easy-composer__section-heading">
          <strong>{translated(t, "easyComposerTapStaff")}</strong>
          <span className="easy-composer__clef-label" data-testid="easy-composer-clef">{translated(t, clef === "bass" ? "bassClef" : "trebleClef")}</span>
        </div>
        <div className="easy-composer__staff-wrap" data-testid="easy-composer-score">
          {measures.map((measure, measureIndex) => (
            <MeasureStaff
              key={measureIndex}
              measure={measure}
              measureIndex={measureIndex}
              pitchOptions={pitchOptions}
              clef={clef}
              meter={meter}
              selectedEventIndex={selectedEventIndex}
              activeEventIndex={activeEventIndex}
              onAddPitch={onAddPitch}
              onSelectEvent={onSelectEvent}
              t={t}
            />
          ))}
          {events.length === 0 && (
            <div className="easy-composer__empty" data-testid="easy-composer-empty">
              <Hand size={18} aria-hidden="true" />
              <span>{translated(t, "easyComposerNoNotes")}</span>
            </div>
          )}
        </div>
        <section className="easy-composer__pitch-picker" aria-label={translated(t, "easyComposerChoosePitch")}>
          <div className="easy-composer__picker-heading">
            <strong>{translated(t, "easyComposerChoosePitch")}</strong>
            <span>{translated(t, "easyComposerTapStaff")}</span>
          </div>
          <div className="easy-composer__pitch-buttons" role="group" aria-label={translated(t, "easyComposerChoosePitch")}>
            {pitchOptions.map((pitch) => {
              const adjustedPitch = pitch + octaveShift * 12;
              const label = pitchLabel(adjustedPitch, nextAccidental);
              return (
                <button
                  key={pitch}
                  type="button"
                  className="easy-composer__pitch-button"
                  aria-label={translated(t, "addNoteAction", { note: label })}
                  data-testid={`easy-composer-pitch-${pitch}`}
                  onClick={() => onAddPitch(pitch)}
                >{label}</button>
              );
            })}
          </div>
        </section>
        {events.length > 0 && (
          <section className="easy-composer__note-picker" aria-label={translated(t, "easyComposerSelectNote")}>
            <strong>{translated(t, "easyComposerSelectNote")}</strong>
            <div className="easy-composer__note-picker-list">
              {events.map((event, index) => (
                <button
                  key={`${event.pitch}-${index}`}
                  type="button"
                  className="easy-composer__note-picker-button"
                  aria-label={`${translated(t, "slot", { number: index + 1 })}, ${pitchLabel(event.pitch, event.accidental)}, ${translated(t, event.duration)}`}
                  aria-pressed={selectedEventIndex === index}
                  data-testid={`easy-composer-select-note-${index}`}
                  onClick={() => onSelectEvent(index)}
                >
                  <span>{index + 1}. {pitchLabel(event.pitch, event.accidental)}</span>
                  <small>{translated(t, event.duration)}</small>
                </button>
              ))}
            </div>
          </section>
        )}
        {full && <p className="easy-composer__full" role="status" data-testid="easy-composer-full">{translated(t, "easyComposerFull")}</p>}

        <div className="easy-composer__controls">
          <section className="easy-composer__control-panel" aria-labelledby="easy-composer-rhythm-title">
            <h2 className="easy-composer__control-title" id="easy-composer-rhythm-title"><Music size={17} />{translated(t, "easyComposerChooseRhythm")}</h2>
            <div className="easy-composer__duration-row" role="group" aria-label={translated(t, "easyComposerChooseRhythm")}>
              {durations.map((duration) => (
                <button
                  key={duration}
                  type="button"
                  className="easy-composer__choice"
                  aria-label={translated(t, duration)}
                  aria-pressed={selectedDuration === duration}
                  data-testid={`easy-composer-duration-${duration}`}
                  onClick={() => onSelectDuration(duration)}
                >
                  <span className="easy-composer__rhythm-symbol" aria-hidden="true">{duration === "eighth" ? "♪" : duration === "quarter" ? "♩" : "𝅗𝅥"}</span>
                  <span>{translated(t, duration)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="easy-composer__control-panel" aria-label={translated(t, "easyComposerPitchSettings")}>
            <h2 className="easy-composer__control-title"><Music2 size={17} />{translated(t, "easyComposerPitchSettings")}</h2>
            <p className="easy-composer__next-note">{translated(t, "easyComposerNextNote")}</p>
            <div className="easy-composer__pitch-setting">
              <span className="easy-composer__setting-label">{translated(t, "accidental")}</span>
              <div className="easy-composer__pitch-row" role="group" aria-label={translated(t, "accidental")}>
                {(["natural", "sharp", "flat"] as EasyComposerAccidental[]).map((accidental) => (
                  <button
                    key={accidental}
                    type="button"
                    className="easy-composer__pitch-choice"
                    aria-label={translated(t, accidental)}
                    aria-pressed={nextAccidental === accidental}
                    data-testid={`easy-composer-accidental-${accidental}`}
                    onClick={() => onAccidentalChange(accidental)}
                  >{translated(t, accidental)}</button>
                ))}
              </div>
            </div>
            <div className="easy-composer__pitch-setting">
              <span className="easy-composer__setting-label">{translated(t, "octave")}</span>
              <div className="easy-composer__pitch-row" role="group" aria-label={translated(t, "octave")}>
                {([
                  { value: -1, label: "easyComposerLowerOctave" },
                  { value: 0, label: "easyComposerWrittenOctave" },
                  { value: 1, label: "easyComposerHigherOctave" },
                ] as { value: EasyComposerOctaveShift; label: string }[]).map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    className="easy-composer__pitch-choice"
                    aria-label={translated(t, label)}
                    aria-pressed={octaveShift === value}
                    data-testid={`easy-composer-octave-${value}`}
                    onClick={() => onOctaveShiftChange(value)}
                  >{translated(t, label)}</button>
                ))}
              </div>
            </div>
          </section>

          <section className="easy-composer__control-panel" aria-label={translated(t, "timeSignature")}>
            <h2 className="easy-composer__control-title"><Timer size={17} />{translated(t, "timeSignature")}</h2>
            <div className="easy-composer__meter-row" role="group" aria-label={translated(t, "timeSignature")}>
              {([2, 3, 4] as EasyComposerMeter[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="easy-composer__choice easy-composer__meter-choice"
                  aria-label={`${value}/4`}
                  aria-pressed={meter === value}
                  data-testid={`easy-composer-meter-${value}`}
                  onClick={() => onMeterChange(value)}
                >{value}/4</button>
              ))}
            </div>
          </section>

          <section className="easy-composer__control-panel" aria-label={translated(t, "songSpeed")}>
            <label className="easy-composer__tempo-head" htmlFor="easy-composer-tempo">
              <span>{translated(t, "songSpeed")}</span>
              <span className="easy-composer__tempo-value" data-testid="easy-composer-tempo-value">{translated(t, "beatsPerMinute", { tempo })}</span>
            </label>
            <input
              id="easy-composer-tempo"
              className="easy-composer__range"
              type="range"
              min="60"
              max="140"
              step="1"
              value={tempo}
              aria-label={translated(t, "songSpeed")}
              data-testid="easy-composer-tempo"
              onChange={(event) => onTempoChange(Number(event.currentTarget.value))}
            />
            <div className="easy-composer__action-row">
              <button
                type="button"
                className="easy-composer__action easy-composer__action--play"
                aria-label={translated(t, playing ? "stop" : "playTune")}
                data-testid="easy-composer-play"
                onClick={onPlay}
              >
                {playing ? <Square size={17} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                <span>{translated(t, playing ? "stop" : "playTune")}</span>
              </button>
              <button
                type="button"
                className="easy-composer__action easy-composer__action--remove"
                aria-label={translated(t, "removeSelected")}
                title={translated(t, "easyComposerUndo")}
                disabled={selectedEventIndex === null}
                data-testid="easy-composer-remove-selected"
                onClick={onRemoveSelected}
              >
                <Trash2 size={17} />
                <span>{translated(t, "removeSelected")}</span>
              </button>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

export default EasyComposerSurface;
