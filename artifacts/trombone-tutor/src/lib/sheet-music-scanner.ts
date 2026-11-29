export type SheetClef = 'bass' | 'treble';
export type ScannedNote = {
  pitch: number;
  accidental: 'natural';
  duration: 'quarter' | 'half';
};
export type SheetScanResult = {
  notes: ScannedNote[];
  detectedCount: number;
  truncated: boolean;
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
};
type LocatedNote = NoteCandidate & { pitch: number };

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

function locateNoteHeads(
  gray: Uint8Array,
  width: number,
  height: number,
  threshold: number,
  staff: StaffLines,
  clef: SheetClef,
): LocatedNote[] {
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

  const top = Math.max(0, Math.floor(staff.rows[0] - spacing * 2.1));
  const bottom = Math.min(height - 1, Math.ceil(staff.rows[4] + spacing * 2.1));
  const left = Math.floor(width * 0.2);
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
      components.push({ x: centerX, y: centerY, fill: innerFill });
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
    } else {
      merged.push({ ...component });
    }
  }

  const bottomMidi = clef === 'bass' ? 43 : 64;
  const bottomStaffStep = (Math.floor(bottomMidi / 12) - 1) * 7 + (clef === 'bass' ? 4 : 2);
  return merged
    .filter(note => note.x > left + spacing * 0.2)
    .sort((a, b) => a.x - b.x)
    .map(note => {
      const step = bottomStaffStep + Math.round((staff.rows[4] - note.y) / (spacing / 2));
      return {
        ...note,
        pitch: naturalMidiFromStaffStep(step),
      };
    });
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

  const noteHeads = locateNoteHeads(gray, width, height, threshold, staff, clef);
  if (!noteHeads.length) throw new Error('no-notes');

  const notes = noteHeads.map(note => ({
    pitch: note.pitch,
    accidental: 'natural' as const,
    duration: note.fill < 0.55 ? 'half' as const : 'quarter' as const,
  }));
  return {
    notes: notes.slice(0, MAX_IMPORTED_NOTES),
    detectedCount: notes.length,
    truncated: notes.length > MAX_IMPORTED_NOTES,
  };
}
