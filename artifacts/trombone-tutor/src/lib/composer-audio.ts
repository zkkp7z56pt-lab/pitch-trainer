export type ComposerDuration = 'eighth' | 'quarter' | 'half' | 'whole';
export type ComposerEvent = {
  pitch: number | null;
  accidental: 'natural' | 'sharp' | 'flat';
  duration: ComposerDuration;
  rest: boolean;
};

export function durationInBeats(duration: ComposerDuration | undefined) {
  return duration === 'whole' ? 4 : duration === 'half' ? 2 : duration === 'eighth' ? 0.5 : 1;
}

/** A single WAV keeps timing and instrument transposition consistent on mobile Safari. */
export function createMelodyWav(
  song: (ComposerEvent | null)[],
  tempo: number,
  referenceA4: number,
  instrument: 'trombone' | 'trumpet' | 'euphonium' | 'horn',
  volume: number,
  timeSignature: 2 | 3 | 4,
) {
  const sampleRate = 22050;
  const transposition = instrument === 'trumpet' ? 2 : instrument === 'euphonium' ? 14 : instrument === 'horn' ? 7 : 0;
  const volumeScale = volume / 100;
  const beatFrames = Math.round(sampleRate * 60 / tempo);
  const countInFrames = beatFrames * timeSignature;
  const frameCounts = song.map(item => Math.round(beatFrames * durationInBeats(item?.duration)));
  const totalFrames = countInFrames + frameCounts.reduce((sum, count) => sum + count, 0);
  const buffer = new ArrayBuffer(44 + totalFrames * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + totalFrames * 2, true);
  writeText(8, 'WAVE'); writeText(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  writeText(36, 'data'); view.setUint32(40, totalFrames * 2, true);
  for (let beat = 0; beat < timeSignature; beat++) {
    const clickOffset = beat * beatFrames;
    const clickFrames = Math.min(Math.round(sampleRate * 0.055), beatFrames);
    const frequency = beat === 0 ? 1320 : 920;
    for (let frame = 0; frame < clickFrames; frame++) {
      const envelope = Math.exp(-frame / (sampleRate * 0.013)) * Math.min(1, (clickFrames - frame) / (sampleRate * 0.004));
      const sample = Math.sin(2 * Math.PI * frequency * frame / sampleRate) * envelope * 0.88 * volumeScale;
      view.setInt16(44 + (clickOffset + frame) * 2, Math.round(sample * 32767), true);
    }
  }
  let frameOffset = countInFrames;
  song.forEach((item, index) => {
    const eventFrames = frameCounts[index];
    if (item && !item.rest && item.pitch !== null) {
      const accidentalSemitones = item.accidental === 'sharp' ? 1 : item.accidental === 'flat' ? -1 : 0;
      const midi = item.pitch + accidentalSemitones - transposition;
      const frequency = referenceA4 * Math.pow(2, (midi - 69) / 12);
      const soundingFrames = Math.floor(eventFrames * 0.9);
      const releaseFrames = Math.max(1, Math.round(sampleRate * 0.11));
      const attackFrames = Math.max(1, Math.round(sampleRate * 0.014));
      for (let frame = 0; frame < soundingFrames; frame++) {
        const phase = 2 * Math.PI * frequency * frame / sampleRate;
        const attack = Math.min(1, frame / attackFrames);
        const release = Math.min(1, (soundingFrames - frame) / releaseFrames);
        const tone = (Math.sin(phase) + 0.32 * Math.sin(phase * 2) + 0.14 * Math.sin(phase * 3) + 0.06 * Math.sin(phase * 4)) / 1.52;
        const sample = Math.tanh(tone * Math.min(attack, release) * 2 * volumeScale);
        view.setInt16(44 + (frameOffset + frame) * 2, Math.round(sample * 32767), true);
      }
    }
    frameOffset += eventFrames;
  });
  return new Blob([buffer], { type: 'audio/wav' });
}
