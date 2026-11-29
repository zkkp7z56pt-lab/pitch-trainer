export type SheetClef = 'bass' | 'treble';
export type ScannedDuration = 'eighth' | 'quarter' | 'half' | 'whole';
export type ScannedEvent = {
  pitch: number | null;
  accidental: 'natural' | 'sharp' | 'flat';
  duration: ScannedDuration;
  rest: boolean;
};
export type SheetScanResult = {
  events: ScannedEvent[];
  detectedCount: number;
  truncated: boolean;
  timeSignature: 2 | 3 | 4;
  keySignature: { accidental: 'natural' | 'sharp' | 'flat'; count: number };
};

type StaffLines = {
  rows: number[];
  thicknesses: number[];
  spacing: number;
  score: number;
};

type NoteCandidate = {
  x: number;
  y: number;
  fill: number;
  stem: boolean;
  minCenterY: number;
  maxCenterY: number;
};
type LocatedNote = NoteCandidate & { pitch: number };
type LocatedRest = { x: number; event: ScannedEvent };
type ColumnGroup = { start: number; end: number };

const DIGIT_TEMPLATES: Record<'2' | '3' | '4', string[]> = {
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
};

const MAX_IMPORTED_NOTES = 16;
const NATURAL_SEMITONES = [0, 2, 4, 5, 7, 9, 11];

function grayscalePixels(image: ImageData) {
  const gray = new Uint8Array(image.width * image.height);
  const histogram = new Uint32Array(256);
  const pixels = image.data;
  for (let pixel = 0, offset = 0; pixel < gray.length; pixel++, offset += 4) {
    const alpha = pixels[offset + 3] / 255;
    const value = Math.round(
      (pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114) * alpha +
      255 * (1 - alpha),
    );
    gray[pixel] = value;
    histogram[value]++;
  }

  let totalWeighted = 0;
  for (let value = 0; value < 256; value++) totalWeighted += value * histogram[value];
  let backgroundWeight = 0;
  let backgroundTotal = 0;
  let bestVariance = -1;
  let threshold = 128;
  const total = gray.length;
  for (let value = 0; value < 256; value++) {
    backgroundWeight += histogram[value];
    if (backgroundWeight === 0) continue;
    const foregroundWeight = total - backgroundWeight;
    if (foregroundWeight === 0) break;
    backgroundTotal += value * histogram[value];
    const backgroundMean = backgroundTotal / backgroundWeight;
    const foregroundMean = (totalWeighted - backgroundTotal) / foregroundWeight;
    const betweenClassVariance = backgroundWeight * foregroundWeight * (backgroundMean - foregroundMean) ** 2;
    if (betweenClassVariance > bestVariance) {
      bestVariance = betweenClassVariance;
      threshold = value;
    }
  }
  return { gray, threshold: Math.min(threshold, 100) };
}

function findStaffLines(gray: Uint8Array, width: number, height: number, threshold: number): StaffLines | null {
  const left = Math.floor(width * 0.04);
  const right = Math.ceil(width * 0.96);
  const scanWidth = Math.max(1, right - left);
  const projection = new Uint32Array(height);
  let maximum = 0;
  for (let y = 0; y < height; y++) {
    let dark = 0;
    const rowOffset = y * width;
    for (let x = left; x < right; x++) {
      if (gray[rowOffset + x] <= threshold) dark++;
    }
    projection[y] = dark;
    maximum = Math.max(maximum, dark);
  }
  if (maximum < scanWidth * 0.22) return null;

  const activeThreshold = Math.max(scanWidth * 0.22, maximum * 0.46);
  const groups: { y: number; thickness: number; density: number }[] = [];
  let start = -1;
  for (let y = 0; y <= height; y++) {
    const active = y < height && projection[y] >= activeThreshold;
    if (active && start === -1) start = y;
    if (!active && start !== -1) {
      const end = y - 1;
      let weight = 0;
      let weightedY = 0;
      for (let row = start; row <= end; row++) {
        weight += projection[row];
        weightedY += projection[row] * row;
      }
      groups.push({
        y: weightedY / Math.max(1, weight),
        thickness: end - start + 1,
        density: weight / (end - start + 1) / scanWidth,
      });
      start = -1;
    }
  }

  let best: StaffLines | null = null;
  for (let startIndex = 0; startIndex <= groups.length - 5; startIndex++) {
    const candidates = groups.slice(startIndex, startIndex + 5);
    const gaps = candidates.slice(1).map((line, index) => line.y - candidates[index].y);
    const spacing = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
    if (spacing < 3 || spacing > Math.min(90, height * 0.12)) continue;
    const gapDeviation = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - spacing) ** 2, 0) / gaps.length) / spacing;
    if (gapDeviation > 0.28) continue;
    const density = candidates.reduce((sum, line) => sum + line.density, 0) / candidates.length;
    const score = density - gapDeviation * 0.34 - Math.max(0, spacing - 42) * 0.001;
    if (!best || score > best.score) {
      best = {
        rows: candidates.map(line => line.y),
        thicknesses: candidates.map(line => line.thickness),
        spacing,
        score,
      };
    }
  }
  return best;
}

function findStaffColumns(gray: Uint8Array, width: number, height: number, threshold: number): StaffLines | null {
  const top = Math.floor(height * 0.04);
  const bottom = Math.ceil(height * 0.96);
  const scanHeight = Math.max(1, bottom - top);
  const projection = new Uint32Array(width);
  let maximum = 0;
  for (let x = 0; x < width; x++) {
    let dark = 0;
    for (let y = top; y < bottom; y++) {
      if (gray[y * width + x] <= threshold) dark++;
    }
    projection[x] = dark;
    maximum = Math.max(maximum, dark);
  }
  if (maximum < scanHeight * 0.22) return null;

  const activeThreshold = Math.max(scanHeight * 0.22, maximum * 0.46);
  const groups: { x: number; thickness: number; density: number }[] = [];
  let start = -1;
  for (let x = 0; x <= width; x++) {
    const active = x < width && projection[x] >= activeThreshold;
    if (active && start === -1) start = x;
    if (!active && start !== -1) {
      const end = x - 1;
      let weight = 0;
      let weightedX = 0;
      for (let column = start; column <= end; column++) {
        weight += projection[column];
        weightedX += projection[column] * column;
      }
      groups.push({
        x: weightedX / Math.max(1, weight),
        thickness: end - start + 1,
        density: weight / (end - start + 1) / scanHeight,
      });
      start = -1;
    }
  }

  let best: StaffLines | null = null;
  for (let startIndex = 0; startIndex <= groups.length - 5; startIndex++) {
    const candidates = groups.slice(startIndex, startIndex + 5);
    const gaps = candidates.slice(1).map((line, index) => line.x - candidates[index].x);
    const spacing = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
    if (spacing < 3 || spacing > Math.min(90, width * 0.12)) continue;
    const gapDeviation = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - spacing) ** 2, 0) / gaps.length) / spacing;
    if (gapDeviation > 0.28) continue;
    const density = candidates.reduce((sum, line) => sum + line.density, 0) / candidates.length;
    const score = density - gapDeviation * 0.34 - Math.max(0, spacing - 42) * 0.001;
    if (!best || score > best.score) {
      best = {
        rows: candidates.map(line => line.x),
        thicknesses: candidates.map(line => line.thickness),
        spacing,
        score,
      };
    }
  }
  return best;
}

function rotateGrayCounterClockwise(gray: Uint8Array, width: number, height: number) {
  const rotated = new Uint8Array(gray.length);
  const rotatedWidth = height;
  const rotatedHeight = width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rotatedX = y;
      const rotatedY = width - 1 - x;
      rotated[rotatedY * rotatedWidth + rotatedX] = gray[y * width + x];
    }
  }
  return { gray: rotated, width: rotatedWidth, height: rotatedHeight };
}

function naturalMidiFromStaffStep(step: number) {
  const octave = Math.floor(step / 7);
  const degree = ((step % 7) + 7) % 7;
  return 12 * (octave + 1) + NATURAL_SEMITONES[degree];
}

function hasNoteStem(mask: Uint8Array, width: number, height: number, x: number, y: number, spacing: number) {
  const offsets = [-0.68, -0.58, -0.48, -0.38, -0.28, 0.28, 0.38, 0.48, 0.58, 0.68];
  for (const horizontalOffset of offsets) {
    const centerColumn = Math.round(x + spacing * horizontalOffset);
    for (const direction of [-1, 1]) {
      let darkRows = 0;
      for (let distance = Math.round(spacing * 0.2); distance <= spacing * 2.4; distance++) {
        const row = Math.round(y + direction * distance);
        if (row < 0 || row >= height) break;
        let rowIsDark = false;
        for (let column = centerColumn - 1; column <= centerColumn + 1; column++) {
          if (column >= 0 && column < width && mask[row * width + column]) rowIsDark = true;
        }
        if (rowIsDark) darkRows++;
      }
      if (darkRows >= spacing * 0.62) return true;
    }
  }
  return false;
}

function staffMask(gray: Uint8Array, width: number, height: number, threshold: number, staff: StaffLines) {
  const mask = new Uint8Array(gray.length);
  for (let index = 0; index < gray.length; index++) {
    if (gray[index] <= threshold) mask[index] = 1;
  }
  const spacing = staff.spacing;
  const searchRadius = Math.max(2, Math.min(7, Math.round(spacing * 0.16)));
  for (let lineIndex = 0; lineIndex < staff.rows.length; lineIndex++) {
    const lineY = staff.rows[lineIndex];
    const removeRadius = Math.max(1, Math.ceil(staff.thicknesses[lineIndex] / 2));
    for (let x = 0; x < width; x++) {
      let bestY = Math.round(lineY);
      let bestInk = Infinity;
      for (let y = Math.max(0, Math.round(lineY) - searchRadius); y <= Math.min(height - 1, Math.round(lineY) + searchRadius); y++) {
        let ink = 0;
        for (let neighborX = Math.max(0, x - 2); neighborX <= Math.min(width - 1, x + 2); neighborX++) {
          ink += gray[y * width + neighborX];
        }
        if (ink < bestInk) {
          bestInk = ink;
          bestY = y;
        }
      }
      for (let y = Math.max(0, bestY - removeRadius); y <= Math.min(height - 1, bestY + removeRadius); y++) {
        mask[y * width + x] = 0;
      }
    }
  }
  return mask;
}

function findColumnGroups(
  mask: Uint8Array,
  width: number,
  height: number,
  xStart: number,
  xEnd: number,
  yStart: number,
  yEnd: number,
  joinGap: number,
): ColumnGroup[] {
  const columns: number[] = [];
  for (let x = Math.max(0, Math.floor(xStart)); x < Math.min(width, Math.ceil(xEnd)); x++) {
    let ink = 0;
    for (let y = Math.max(0, Math.floor(yStart)); y < Math.min(height, Math.ceil(yEnd)); y++) {
      ink += mask[y * width + x];
    }
    if (ink) columns.push(x);
  }
  const groups: ColumnGroup[] = [];
  for (const x of columns) {
    const previous = groups[groups.length - 1];
    if (previous && x - previous.end <= joinGap + 1) previous.end = x;
    else groups.push({ start: x, end: x });
  }
  return groups;
}

function recognizeDigit(mask: Uint8Array, width: number, height: number, group: ColumnGroup, yStart: number, yEnd: number) {
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = Math.max(0, Math.floor(yStart)); y < Math.min(height, Math.ceil(yEnd)); y++) {
    for (let x = Math.max(0, group.start); x <= Math.min(width - 1, group.end); x++) {
      if (!mask[y * width + x]) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const normalized = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: 5 }, (_, column) => {
      const xStart = minX + (maxX - minX + 1) * column / 5;
      const xEnd = minX + (maxX - minX + 1) * (column + 1) / 5;
      const yTop = minY + (maxY - minY + 1) * row / 7;
      const yBottom = minY + (maxY - minY + 1) * (row + 1) / 7;
      let total = 0;
      let dark = 0;
      for (let y = Math.floor(yTop); y < Math.max(Math.floor(yTop) + 1, Math.ceil(yBottom)); y++) {
        for (let x = Math.floor(xStart); x < Math.max(Math.floor(xStart) + 1, Math.ceil(xEnd)); x++) {
          if (x < 0 || x >= width || y < 0 || y >= height) continue;
          total++;
          dark += mask[y * width + x];
        }
      }
      return dark / Math.max(1, total) >= 0.18 ? 1 : 0;
    }),
  );

  let bestDigit: '2' | '3' | '4' | null = null;
  let bestMismatch = Infinity;
  for (const [digit, template] of Object.entries(DIGIT_TEMPLATES) as ['2' | '3' | '4', string[]][]) {
    let mismatch = 0;
    for (let row = 0; row < 7; row++) {
      for (let column = 0; column < 5; column++) {
        if (normalized[row][column] !== Number(template[row][column])) mismatch++;
      }
    }
    if (mismatch < bestMismatch) {
      bestMismatch = mismatch;
      bestDigit = digit;
    }
  }
  return bestMismatch <= 17 ? bestDigit : null;
}

function detectTimeSignature(mask: Uint8Array, width: number, height: number, staff: StaffLines) {
  const spacing = staff.spacing;
  const xStart = width * 0.1;
  const xEnd = width * 0.32;
  const upperStart = staff.rows[0] - spacing * 0.15;
  const middle = staff.rows[2];
  const lowerEnd = staff.rows[4] + spacing * 0.15;
  const joinGap = Math.max(1, Math.round(spacing * 0.2));
  const upperGroups = findColumnGroups(mask, width, height, xStart, xEnd, upperStart, middle - spacing * 0.12, joinGap);
  const lowerGroups = findColumnGroups(mask, width, height, xStart, xEnd, middle + spacing * 0.12, lowerEnd, joinGap);
  const matches = upperGroups.flatMap(upper => lowerGroups
    .map(lower => {
      const overlap = Math.max(0, Math.min(upper.end, lower.end) - Math.max(upper.start, lower.start) + 1);
      const smallerWidth = Math.min(upper.end - upper.start + 1, lower.end - lower.start + 1);
      return { upper, lower, overlap: overlap / Math.max(1, smallerWidth) };
    })
    .filter(match => match.overlap >= 0.25))
    .sort((a, b) => b.overlap - a.overlap);
  const recognized: { meter: 2 | 3 | 4; xStart: number; xEnd: number }[] = [];
  for (const match of matches) {
    const numerator = recognizeDigit(mask, width, height, match.upper, upperStart, middle - spacing * 0.12);
    const denominator = recognizeDigit(mask, width, height, match.lower, middle + spacing * 0.12, lowerEnd);
    if (numerator && denominator === '4') recognized.push({
      meter: Number(numerator) as 2 | 3 | 4,
      xStart: Math.min(match.upper.start, match.lower.start),
      xEnd: Math.max(match.upper.end, match.lower.end),
    });
  }
  return recognized.sort((a, b) => a.xStart - b.xStart)[0] ?? null;
}

function detectKeySignature(mask: Uint8Array, width: number, height: number, staff: StaffLines, timeStartX: number | null) {
  const spacing = staff.spacing;
  const xStart = Math.floor(width * 0.12);
  const xEnd = Math.min(width, Math.ceil(timeStartX === null ? width * 0.2 : timeStartX - spacing * 0.2));
  const yStart = Math.max(0, Math.floor(staff.rows[0] - spacing * 0.5));
  const yEnd = Math.min(height, Math.ceil(staff.rows[4] + spacing * 0.5));
  const minimumInk = spacing * 0.8;
  const strokeGroups: ColumnGroup[] = [];
  for (let x = xStart; x < xEnd; x++) {
    let ink = 0;
    for (let y = yStart; y < yEnd; y++) ink += mask[y * width + x];
    if (ink < minimumInk) continue;
    const previous = strokeGroups[strokeGroups.length - 1];
    if (previous && x - previous.end <= 2) previous.end = x;
    else strokeGroups.push({ start: x, end: x });
  }

  const glyphs: ColumnGroup[][] = [];
  for (const stroke of strokeGroups) {
    const previousGlyph = glyphs[glyphs.length - 1];
    const previousStroke = previousGlyph?.[previousGlyph.length - 1];
    if (previousStroke && stroke.start - previousStroke.end <= spacing * 0.68) previousGlyph.push(stroke);
    else glyphs.push([stroke]);
  }
  const count = Math.min(7, glyphs.length);
  const accidental = !count ? 'natural' : glyphs.slice(0, count).some(glyph => glyph.length > 1) ? 'sharp' : 'flat';
  return { accidental: accidental as 'natural' | 'sharp' | 'flat', count };
}

function accidentalForKey(pitch: number, key: { accidental: 'natural' | 'sharp' | 'flat'; count: number }) {
  if (!key.count || key.accidental === 'natural') return 'natural' as const;
  const order = key.accidental === 'flat' ? [11, 4, 9, 2, 7, 0, 5] : [5, 0, 7, 2, 9, 4, 11];
  return order.slice(0, key.count).includes(((pitch % 12) + 12) % 12) ? key.accidental : 'natural';
}

function findLocalAccidental(
  mask: Uint8Array,
  width: number,
  height: number,
  staff: StaffLines,
  note: LocatedNote,
  barlines: number[],
): 'natural' | 'sharp' | 'flat' | null {
  const spacing = staff.spacing;
  const xStart = Math.max(Math.floor(width * 0.2), Math.floor(note.x - spacing * 1.8));
  const xEnd = Math.max(xStart + 1, Math.floor(note.x - spacing * 0.92));
  const groups = findColumnGroups(mask, width, height, xStart, xEnd, note.y - spacing * 0.95, note.y + spacing * 0.95, Math.max(1, Math.round(spacing * 0.08)));
  const tallGroups = groups.filter(group => {
    if (barlines.some(bar => bar >= group.start - spacing * 0.15 && bar <= group.end + spacing * 0.15)) return false;
    let ink = 0;
    for (let x = group.start; x <= group.end; x++) {
      for (let y = Math.max(0, Math.floor(note.y - spacing * 0.95)); y < Math.min(height, Math.ceil(note.y + spacing * 0.95)); y++) {
        ink += mask[y * width + x];
      }
    }
    return ink >= spacing * 0.28;
  });
  if (!tallGroups.length) return null;
  const glyphs: ColumnGroup[][] = [];
  for (const group of tallGroups) {
    const previousGlyph = glyphs[glyphs.length - 1];
    const previous = previousGlyph?.[previousGlyph.length - 1];
    if (previous && group.start - previous.end <= spacing * 0.68) previousGlyph.push(group);
    else glyphs.push([group]);
  }
  const nearest = glyphs[glyphs.length - 1];
  if (!nearest) return null;
  const left = nearest[0].start;
  const right = nearest[nearest.length - 1].end;
  let crossbarRows = 0;
  for (let y = Math.max(0, Math.floor(note.y - spacing * 0.75)); y < Math.min(height, Math.ceil(note.y + spacing * 0.75)); y++) {
    let rowInk = 0;
    for (let x = left; x <= right; x++) rowInk += mask[y * width + x];
    if (rowInk >= spacing * 0.22) crossbarRows++;
  }
  if (crossbarRows >= 2) return 'sharp';
  if (nearest.length > 1 || right - left >= spacing * 0.45) return 'natural';
  return 'flat';
}

function findBarlines(mask: Uint8Array, width: number, height: number, staff: StaffLines, startX: number) {
  const spacing = staff.spacing;
  const candidates: number[] = [];
  for (let x = Math.max(0, Math.floor(startX)); x < width; x++) {
    let spacesHit = 0;
    for (let line = 0; line < 4; line++) {
      const top = Math.max(0, Math.ceil(staff.rows[line] + spacing * 0.2));
      const bottom = Math.min(height - 1, Math.floor(staff.rows[line + 1] - spacing * 0.2));
      let dark = 0;
      for (let y = top; y <= bottom; y++) {
        for (let offset = -1; offset <= 1; offset++) {
          const column = x + offset;
          if (column >= 0 && column < width) dark += mask[y * width + column];
        }
      }
      if (dark >= spacing * 0.24) spacesHit++;
    }
    if (spacesHit === 4) candidates.push(x);
  }
  const groups: { start: number; end: number; sum: number; count: number }[] = [];
  for (const x of candidates) {
    const previous = groups[groups.length - 1];
    if (previous && x - previous.end <= 3) {
      previous.end = x;
      previous.sum += x;
      previous.count++;
    } else groups.push({ start: x, end: x, sum: x, count: 1 });
  }
  return groups
    .filter(group => group.end - group.start <= Math.max(3, spacing * 0.2))
    .map(group => group.sum / group.count);
}

function locateRests(
  gray: Uint8Array,
  mask: Uint8Array,
  width: number,
  height: number,
  threshold: number,
  staff: StaffLines,
  noteHeads: LocatedNote[],
  noteStartX: number,
): LocatedRest[] {
  const spacing = staff.spacing;
  const left = Math.floor(noteStartX);
  const barlines = findBarlines(mask, width, height, staff, left);
  const found: { x: number; y: number; duration: 'whole' | 'half' | 'quarter' }[] = [];

  for (const candidate of [
    { line: 1, offset: spacing * 0.1, duration: 'whole' as const },
    { line: 2, offset: -spacing * 0.1, duration: 'half' as const },
  ]) {
    const targetY = staff.rows[candidate.line] + candidate.offset;
    const top = Math.max(0, Math.floor(targetY - spacing * 0.24));
    const bottom = Math.min(height - 1, Math.ceil(targetY + spacing * 0.24));
    const inkByColumn = new Uint8Array(width);
    for (let x = left; x < width; x++) {
      let ink = 0;
      for (let y = top; y <= bottom; y++) if (gray[y * width + x] <= threshold) ink++;
      inkByColumn[x] = ink;
    }
    const minimumInk = Math.max(5, Math.round(Math.max(...staff.thicknesses) + spacing * 0.18));
    const minimumWidth = spacing * 0.35;
    const maximumWidth = spacing * 1.2;
    let start = -1;
    for (let x = left; x <= width; x++) {
      const active = x < width && inkByColumn[x] >= minimumInk;
      if (active && start === -1) start = x;
      if (!active && start !== -1) {
        const end = x - 1;
        const runWidth = end - start + 1;
        const centerX = (start + end) / 2;
        const overlappingNote = noteHeads.find(note => Math.abs(note.x - centerX) < spacing * 0.85);
        const looksLikeRestBlock = overlappingNote && !overlappingNote.stem && overlappingNote.fill >= 0.85;
        if (runWidth >= minimumWidth && runWidth <= maximumWidth && (!overlappingNote || looksLikeRestBlock)) {
          found.push({ x: centerX, y: targetY, duration: candidate.duration });
        }
        start = -1;
      }
    }
  }

  const componentVisited = new Uint8Array(mask.length);
  const top = Math.max(0, Math.floor(staff.rows[0] - spacing * 0.25));
  const bottom = Math.min(height - 1, Math.ceil(staff.rows[4] + spacing * 0.25));
  const queue = new Int32Array(Math.max(1, width * (bottom - top + 1)));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x < width - 1; x++) {
      const origin = y * width + x;
      if (!mask[origin] || componentVisited[origin]) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = origin;
      componentVisited[origin] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      while (head < tail) {
        const index = queue[head++];
        const pixelY = Math.floor(index / width);
        const pixelX = index - pixelY * width;
        minX = Math.min(minX, pixelX);
        maxX = Math.max(maxX, pixelX);
        minY = Math.min(minY, pixelY);
        maxY = Math.max(maxY, pixelY);
        for (let dy = -1; dy <= 1; dy++) {
          const nextY = pixelY + dy;
          if (nextY < top || nextY > bottom) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nextX = pixelX + dx;
            if (nextX < left || nextX >= width - 1) continue;
            const next = nextY * width + nextX;
            if (mask[next] && !componentVisited[next]) {
              componentVisited[next] = 1;
              queue[tail++] = next;
            }
          }
        }
      }
      const boxWidth = maxX - minX + 1;
      const boxHeight = maxY - minY + 1;
      if (
        boxWidth < spacing * 0.18 ||
        boxWidth > spacing * 0.95 ||
        boxHeight < spacing * 0.95 ||
        boxHeight > spacing * 2.6 ||
        boxHeight / boxWidth < 1.25 ||
        noteHeads.some(note => Math.abs(note.x - (minX + maxX) / 2) < spacing * 0.85)
      ) continue;
      found.push({
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2,
        duration: 'quarter',
      });
    }
  }

  const quarterRestColumns: number[] = [];
  const probeHalfWidth = Math.max(2, Math.round(spacing * 0.38));
  for (let centerX = left + probeHalfWidth; centerX < width - probeHalfWidth; centerX++) {
    if (
      noteHeads.some(note => Math.abs(note.x - centerX) < spacing * 0.95) ||
      barlines.some(bar => Math.abs(bar - centerX) < spacing * 0.65)
    ) continue;
    let spacesHit = 0;
    let totalInk = 0;
    let minInkY = height;
    let maxInkY = -1;
    for (let space = 0; space < 4; space++) {
      const fromY = Math.ceil(staff.rows[space] + spacing * 0.16);
      const toY = Math.floor(staff.rows[space + 1] - spacing * 0.16);
      let spaceInk = 0;
      for (let y = fromY; y <= toY; y++) {
        for (let x = centerX - probeHalfWidth; x <= centerX + probeHalfWidth; x++) {
          if (!mask[y * width + x]) continue;
          spaceInk++;
          minInkY = Math.min(minInkY, y);
          maxInkY = Math.max(maxInkY, y);
        }
      }
      totalInk += spaceInk;
      if (spaceInk >= spacing * 0.14) spacesHit++;
    }
    if (spacesHit >= 3 && totalInk >= spacing * 0.85 && maxInkY - minInkY >= spacing * 1.1) {
      quarterRestColumns.push(centerX);
    }
  }
  for (let index = 0; index < quarterRestColumns.length;) {
    const start = quarterRestColumns[index];
    let end = start;
    let sum = start;
    let count = 1;
    index++;
    while (index < quarterRestColumns.length && quarterRestColumns[index] - end <= spacing * 0.35) {
      end = quarterRestColumns[index];
      sum += end;
      count++;
      index++;
    }
    const centerX = sum / count;
    if (!found.some(rest => Math.abs(rest.x - centerX) < spacing * 0.65)) {
      found.push({ x: centerX, y: (staff.rows[0] + staff.rows[4]) / 2, duration: 'quarter' });
    }
  }

  const unique = found
    .sort((a, b) => a.x - b.x)
    .filter((rest, index, all) =>
      (index === 0 || Math.abs(rest.x - all[index - 1].x) > spacing * 0.65) &&
      !barlines.some(bar => Math.abs(bar - rest.x) < spacing * 0.7),
    );
  return unique.map(rest => ({
    x: rest.x,
    event: {
      pitch: null,
      accidental: 'natural',
      duration: rest.duration,
      rest: true,
    },
  }));
}

function locateNoteHeads(
  gray: Uint8Array,
  width: number,
  height: number,
  threshold: number,
  staff: StaffLines,
  clef: SheetClef,
  noteStartX: number,
): LocatedNote[] {
  const mask = staffMask(gray, width, height, threshold, staff);
  const spacing = staff.spacing;
  const top = Math.max(0, Math.floor(staff.rows[0] - spacing * 2.1));
  const bottom = Math.min(height - 1, Math.ceil(staff.rows[4] + spacing * 2.1));
  const left = Math.floor(noteStartX);
  const visited = new Uint8Array(mask.length);
  const queue = new Int32Array(Math.max(1, width * (bottom - top + 1)));
  const components: NoteCandidate[] = [];

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x < width - 1; x++) {
      const origin = y * width + x;
      if (!mask[origin] || visited[origin]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = origin;
      visited[origin] = 1;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;
      const rowCounts = new Map<number, number>();
      while (head < tail) {
        const index = queue[head++];
        const pixelY = Math.floor(index / width);
        const pixelX = index - pixelY * width;
        area++;
        minX = Math.min(minX, pixelX);
        maxX = Math.max(maxX, pixelX);
        minY = Math.min(minY, pixelY);
        maxY = Math.max(maxY, pixelY);
        rowCounts.set(pixelY, (rowCounts.get(pixelY) ?? 0) + 1);

        for (let dy = -1; dy <= 1; dy++) {
          const neighborY = pixelY + dy;
          if (neighborY < top || neighborY > bottom) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const neighborX = pixelX + dx;
            if (neighborX < left || neighborX >= width - 1) continue;
            const neighbor = neighborY * width + neighborX;
            if (mask[neighbor] && !visited[neighbor]) {
              visited[neighbor] = 1;
              queue[tail++] = neighbor;
            }
          }
        }
      }

      const boxWidth = maxX - minX + 1;
      const boxHeight = maxY - minY + 1;
      if (
        boxWidth < spacing * 0.58 ||
        boxWidth > spacing * 3.4 ||
        boxHeight < spacing * 0.24 ||
        boxHeight > spacing * 8.4 ||
        area < spacing * spacing * 0.025 ||
        area > spacing * spacing * 22
      ) continue;

      let peakY = minY;
      let peakCount = 0;
      for (const [row, count] of rowCounts) {
        if (count > peakCount) {
          peakCount = count;
          peakY = row;
        }
      }
      if (peakCount < Math.max(3, spacing * 0.38)) continue;
      const headRows = [...rowCounts.entries()]
        .filter(([, count]) => count >= Math.max(2, peakCount * 0.25))
        .sort((a, b) => a[0] - b[0]);
      const headHeight = headRows.length ? headRows[headRows.length - 1][0] - headRows[0][0] + 1 : boxHeight;
      if (boxWidth / Math.max(1, headHeight) < 1.05) continue;
      const headPixelCount = headRows.reduce((sum, [, count]) => sum + count, 0);
      let pixelsBeforeCenter = 0;
      let centerY = peakY;
      for (const [row, count] of headRows) {
        pixelsBeforeCenter += count;
        if (pixelsBeforeCenter >= headPixelCount / 2) {
          centerY = row;
          break;
        }
      }

      let peakXTotal = 0;
      let peakXCount = 0;
      for (let point = 0; point < tail; point++) {
        const index = queue[point];
        const pointY = Math.floor(index / width);
        if (pointY === peakY) {
          peakXTotal += index - pointY * width;
          peakXCount++;
        }
      }
      const centerX = peakXTotal / Math.max(1, peakXCount);

      let outerDark = 0;
      let outerSamples = 0;
      let innerOriginalDark = 0;
      let innerMaskDark = 0;
      let innerSamples = 0;
      const outerRadiusX = Math.max(2, spacing * 0.84);
      const outerRadiusY = Math.max(2, spacing * 0.52);
      const innerRadiusX = Math.max(1, spacing * 0.34);
      const innerRadiusY = Math.max(1, spacing * 0.18);
      for (let offsetY = -Math.ceil(outerRadiusY); offsetY <= Math.ceil(outerRadiusY); offsetY++) {
        for (let offsetX = -Math.ceil(outerRadiusX); offsetX <= Math.ceil(outerRadiusX); offsetX++) {
          const outerEllipse = (offsetX / outerRadiusX) ** 2 + (offsetY / outerRadiusY) ** 2;
          if (outerEllipse > 1) continue;
          const sampleX = Math.round(centerX) + offsetX;
          const sampleY = Math.round(centerY) + offsetY;
          if (sampleX < 0 || sampleX >= width || sampleY < 0 || sampleY >= height) continue;
          outerSamples++;
          if (gray[sampleY * width + sampleX] <= threshold) outerDark++;
          const innerEllipse = (offsetX / innerRadiusX) ** 2 + (offsetY / innerRadiusY) ** 2;
          if (innerEllipse <= 1) {
            innerSamples++;
            const sampleIndex = sampleY * width + sampleX;
            if (gray[sampleIndex] <= threshold) innerOriginalDark++;
            if (mask[sampleIndex]) innerMaskDark++;
          }
        }
      }
      const outerFill = outerDark / Math.max(1, outerSamples);
      const innerFill = innerMaskDark / Math.max(1, innerSamples);
      const ringFill = (outerDark - innerOriginalDark) / Math.max(1, outerSamples - innerSamples);
      if (outerFill < 0.15 || (innerFill < 0.18 && ringFill < 0.16)) continue;
      components.push({
        x: centerX,
        y: centerY,
        fill: innerFill,
        stem: hasNoteStem(mask, width, height, centerX, centerY, spacing),
        minCenterY: headRows[0]?.[0] ?? centerY,
        maxCenterY: headRows[headRows.length - 1]?.[0] ?? centerY,
      });
    }
  }

  components.sort((a, b) => a.x - b.x);
  const merged: NoteCandidate[] = [];
  for (const component of components) {
    const previous = merged[merged.length - 1];
    if (previous && component.x - previous.x < spacing * 0.75) {
      previous.y = (previous.y + component.y) / 2;
      previous.x = (previous.x + component.x) / 2;
      previous.fill = (previous.fill + component.fill) / 2;
      previous.stem ||= component.stem;
      previous.minCenterY = Math.min(previous.minCenterY, component.minCenterY);
      previous.maxCenterY = Math.max(previous.maxCenterY, component.maxCenterY);
    } else {
      merged.push({ ...component });
    }
  }

  const bottomMidi = clef === 'bass' ? 43 : 64;
  const bottomStaffStep = (Math.floor(bottomMidi / 12) - 1) * 7 + (clef === 'bass' ? 4 : 2);
  return merged
    .filter(note => note.x > left + spacing * 0.2 && note.maxCenterY - note.minCenterY <= spacing * 0.75)
    .sort((a, b) => a.x - b.x)
    .map(note => {
      const step = bottomStaffStep + Math.round((staff.rows[4] - note.y) / (spacing / 2));
      return {
        ...note,
        pitch: naturalMidiFromStaffStep(step),
      };
    });
}

function inferMeter(events: { x: number; event: ScannedEvent }[], barlines: number[]) {
  if (!barlines.length) return null;
  const measureTotals = new Array(barlines.length + 1).fill(0) as number[];
  for (const item of events) {
    const measure = barlines.filter(bar => bar < item.x).length;
    measureTotals[measure] += item.event.duration === 'whole' ? 4 : item.event.duration === 'half' ? 2 : item.event.duration === 'eighth' ? 0.5 : 1;
  }
  const completed = measureTotals.filter(total => total > 0);
  if (!completed.length) return null;
  const matches = ([2, 3, 4] as const).map(meter => ({
    meter,
    count: completed.filter(total => Math.abs(total - meter) <= 0.35).length,
  })).sort((a, b) => b.count - a.count);
  return matches[0].count / completed.length >= 0.7 ? matches[0].meter : null;
}

export function recognizeStaffMelody(image: ImageData, clef: SheetClef): SheetScanResult {
  if (image.width < 120 || image.height < 80) throw new Error('no-staff');
  const { gray: originalGray, threshold } = grayscalePixels(image);
  let gray = originalGray;
  let width = image.width;
  let height = image.height;
  let staff = findStaffLines(gray, width, height, threshold);
  const verticalStaff = findStaffColumns(originalGray, image.width, image.height, threshold);
  if (verticalStaff && (!staff || verticalStaff.score > staff.score + 0.08)) {
    const rotated = rotateGrayCounterClockwise(originalGray, image.width, image.height);
    gray = rotated.gray;
    width = rotated.width;
    height = rotated.height;
    staff = findStaffLines(gray, width, height, threshold);
  }
  if (!staff) throw new Error('no-staff');

  const mask = staffMask(gray, width, height, threshold, staff);
  const detectedMeter = detectTimeSignature(mask, width, height, staff);
  const noteStartX = detectedMeter ? detectedMeter.xEnd + staff.spacing * 0.45 : width * 0.2;
  const noteHeads = locateNoteHeads(gray, width, height, threshold, staff, clef, noteStartX);
  const rests = locateRests(gray, mask, width, height, threshold, staff, noteHeads, noteStartX);
  if (!noteHeads.length && !rests.length) throw new Error('no-notes');

  const firstContentX = Math.min(...[...noteHeads.map(note => note.x), ...rests.map(rest => rest.x)]);
  const keySignature = detectKeySignature(mask, width, height, staff, detectedMeter?.xStart ?? null);
  const barlines = findBarlines(mask, width, height, staff, noteStartX);
  const localAccidentals = new Map<number, 'natural' | 'sharp' | 'flat'>();
  let currentMeasure = -1;
  const noteEvents = [...noteHeads]
    .filter(note => !rests.some(rest => Math.abs(rest.x - note.x) < staff.spacing * 0.7))
    .sort((a, b) => a.x - b.x)
    .map(note => {
      const measure = barlines.filter(bar => bar < note.x).length;
      if (measure !== currentMeasure) {
        localAccidentals.clear();
        currentMeasure = measure;
      }
      const local = findLocalAccidental(mask, width, height, staff, note, barlines);
      const pitchClass = ((note.pitch % 12) + 12) % 12;
      const accidental = local ?? localAccidentals.get(pitchClass) ?? accidentalForKey(note.pitch, keySignature);
      if (local) localAccidentals.set(pitchClass, local);
      return {
        x: note.x,
        event: {
          pitch: note.pitch,
          accidental,
          duration: note.fill < 0.55 ? note.stem ? 'half' as const : 'whole' as const : 'quarter' as const,
          rest: false,
        },
      };
    });
  const positionedEvents = [...noteEvents, ...rests].sort((a, b) => a.x - b.x);
  const timeSignature = detectedMeter?.meter ?? inferMeter(positionedEvents, barlines) ?? 4;
  const events = positionedEvents.map(item => item.event);
  return {
    events: events.slice(0, MAX_IMPORTED_NOTES),
    detectedCount: events.length,
    truncated: events.length > MAX_IMPORTED_NOTES,
    timeSignature,
    keySignature,
  };
}
