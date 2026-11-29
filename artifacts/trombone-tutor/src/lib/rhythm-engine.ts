export type RhythmPatternItem = { kind: 'note' | 'rest'; beats: 1 | 2 };
export type RhythmStepResult = 'hit' | 'miss' | 'rest';
export type RhythmActivitySample = { timeMs: number; active: boolean };

const PATTERNS: RhythmPatternItem[][] = [
  [{ kind: 'note', beats: 2 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 }],
  [{ kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 2 }],
  [{ kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 }],
  [{ kind: 'note', beats: 2 }, { kind: 'rest', beats: 2 }],
  [
    { kind: 'note', beats: 2 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 },
    { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 },
    { kind: 'note', beats: 1 },
  ],
  [
    { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 2 },
    { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 }, { kind: 'rest', beats: 2 },
  ],
  [
    { kind: 'note', beats: 2 }, { kind: 'rest', beats: 2 },
    { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 2 },
  ],
  [
    { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 },
    { kind: 'rest', beats: 1 }, { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 },
    { kind: 'note', beats: 1 }, { kind: 'rest', beats: 1 },
  ],
];

export function rhythmPatternForLevel(level: number): RhythmPatternItem[] {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const pattern = PATTERNS[Math.min(safeLevel, PATTERNS.length) - 1];
  return pattern.map((item) => ({ ...item }));
}

export function rhythmPatternBeats(pattern: readonly RhythmPatternItem[]) {
  return pattern.reduce((sum, item) => sum + item.beats, 0);
}

type ExpectedBoundary = { timeMs: number; active: boolean; itemIndex: number };

function expectedBoundaries(pattern: readonly RhythmPatternItem[], beatMs: number): ExpectedBoundary[] {
  let beat = 0;
  const result: ExpectedBoundary[] = [];
  for (const [itemIndex, item] of pattern.entries()) {
    if (item.kind === 'note') {
      result.push({ timeMs: beat * beatMs, active: true, itemIndex });
      result.push({ timeMs: (beat + item.beats) * beatMs, active: false, itemIndex });
    }
    beat += item.beats;
  }
  return result;
}

function timingTolerance(beatMs: number) {
  return Math.min(270, beatMs * 0.32);
}

export function scoreTapRhythm(
  pattern: readonly RhythmPatternItem[],
  tapTimesMs: readonly number[],
  beatMs: number,
): { score: number; steps: RhythmStepResult[] } {
  if (!pattern.length || !Number.isFinite(beatMs) || beatMs <= 0) return { score: 0, steps: [] };
  const taps = tapTimesMs.filter((time) => Number.isFinite(time) && time >= 0).sort((a, b) => a - b);
  const used = new Set<number>();
  const steps: RhythmStepResult[] = [];
  let beat = 0;
  let matched = 0;
  let noteCount = 0;
  let restCount = 0;
  const tolerance = timingTolerance(beatMs);

  for (const item of pattern) {
    const startMs = beat * beatMs;
    const endMs = (beat + item.beats) * beatMs;
    if (item.kind === 'note') {
      noteCount++;
      let closest = -1;
      let closestDistance = Number.POSITIVE_INFINITY;
      taps.forEach((time, index) => {
        if (used.has(index)) return;
        const distance = Math.abs(time - startMs);
        if (distance <= tolerance && distance < closestDistance) {
          closest = index;
          closestDistance = distance;
        }
      });
      if (closest >= 0) {
        used.add(closest);
        matched++;
        steps.push('hit');
      } else {
        steps.push('miss');
      }
    } else {
      restCount++;
      const tappedDuringRest = taps.some((time) => time >= startMs + tolerance * 0.35 && time < endMs - tolerance * 0.35);
      if (tappedDuringRest) steps.push('miss');
      else {
        matched++;
        steps.push('rest');
      }
    }
    beat += item.beats;
  }

  const extraTaps = taps.length - used.size;
  const possible = noteCount + restCount + Math.max(0, extraTaps);
  const score = possible ? Math.round((matched / possible) * 100) : 0;
  return { score, steps };
}

export function scoreMicrophoneRhythm(
  pattern: readonly RhythmPatternItem[],
  samples: readonly RhythmActivitySample[],
  beatMs: number,
): { score: number; steps: RhythmStepResult[] } {
  if (!pattern.length || !Number.isFinite(beatMs) || beatMs <= 0) return { score: 0, steps: [] };
  const sorted = samples
    .filter((sample) => Number.isFinite(sample.timeMs) && sample.timeMs >= 0)
    .sort((a, b) => a.timeMs - b.timeMs);
  const transitions: RhythmActivitySample[] = [];
  let previousActive = false;
  for (const sample of sorted) {
    if (sample.active !== previousActive) {
      transitions.push(sample);
      previousActive = sample.active;
    }
  }

  const expected = expectedBoundaries(pattern, beatMs);
  const used = new Set<number>();
  const itemMatched = new Map<number, { starts: number; ends: number }>();
  let matchedBoundaries = 0;
  for (const boundary of expected) {
    let closest = -1;
    let closestDistance = Number.POSITIVE_INFINITY;
    transitions.forEach((transition, index) => {
      if (used.has(index) || transition.active !== boundary.active) return;
      const distance = Math.abs(transition.timeMs - boundary.timeMs);
      if (distance <= timingTolerance(beatMs) && distance < closestDistance) {
        closest = index;
        closestDistance = distance;
      }
    });
    if (closest >= 0) {
      used.add(closest);
      matchedBoundaries++;
      const item = itemMatched.get(boundary.itemIndex) ?? { starts: 0, ends: 0 };
      if (boundary.active) item.starts++;
      else item.ends++;
      itemMatched.set(boundary.itemIndex, item);
    }
  }

  let beat = 0;
  let matchedRests = 0;
  const steps = pattern.map((item, itemIndex) => {
    const startMs = beat * beatMs;
    const endMs = (beat + item.beats) * beatMs;
    beat += item.beats;
    if (item.kind === 'note') {
      const matches = itemMatched.get(itemIndex);
      return matches?.starts && matches.ends ? 'hit' : 'miss';
    }
    const soundedDuringRest = sorted.some((sample) => sample.active && sample.timeMs >= startMs && sample.timeMs < endMs);
    if (soundedDuringRest) return 'miss';
    matchedRests++;
    return 'rest';
  });

  const unmatchedTransitions = transitions.length - used.size;
  const possible = expected.length + pattern.filter((item) => item.kind === 'rest').length + Math.max(0, unmatchedTransitions);
  const score = possible ? Math.round(((matchedBoundaries + matchedRests) / possible) * 100) : 0;
  return { score, steps };
}
