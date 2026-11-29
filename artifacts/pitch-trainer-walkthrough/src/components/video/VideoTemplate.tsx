import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  VideoCanvas,
  VideoPausedContext,
  type VideoAspectRatio,
  useVideoPlayer,
} from '@/lib/video';
import { OpenScene } from './scenes/OpenScene';
import { PitchScene } from './scenes/PitchScene';
import { InstrumentsScene } from './scenes/InstrumentsScene';
import { ComposerScene } from './scenes/ComposerScene';
import { EchoScene } from './scenes/EchoScene';
import { CloseScene } from './scenes/CloseScene';

export const SCENE_DURATIONS = {
  open: 4850,
  pitch: 7800,
  instruments: 4800,
  composer: 8400,
  echo: 6000,
  close: 5150,
};

const SCENE_COMPONENTS: Record<string, React.ComponentType> = {
  open: OpenScene,
  pitch: PitchScene,
  instruments: InstrumentsScene,
  composer: ComposerScene,
  echo: EchoScene,
  close: CloseScene,
};

const VIDEO_ASPECT_RATIO: VideoAspectRatio = '16:9';

const SCENE_START_SEC: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  let c = 0;
  for (const [k, ms] of Object.entries(SCENE_DURATIONS)) { out[k] = c / 1000; c += ms; }
  return out;
})();

// Persistent staff layer: one branch per scene index.
const STAFF_STATE = [
  { y: 0, opacity: 0.55, color: '#d9cdb8', scaleX: 1 },   // open
  { y: -18, opacity: 0.35, color: '#ddd2bf', scaleX: 1 }, // pitch
  { y: 14, opacity: 0.3, color: '#ddd2bf', scaleX: 1 },   // instruments
  { y: -26, opacity: 0.25, color: '#ddd2bf', scaleX: 1 }, // composer
  { y: 0, opacity: 0.22, color: '#6f8a7b', scaleX: 1 },   // echo
  { y: 6, opacity: 0.5, color: '#d9cdb8', scaleX: 1 },    // close
];
const BG = ['#f4f0e7', '#f4f0e7', '#efe8da', '#f4f0e7', '#3f574c', '#f4f0e7'];

const AUDIO_SEEK_EPSILON_SEC = 0.18;

export default function VideoTemplate({
  durations = SCENE_DURATIONS,
  loop = true,
  paused = false,
  muted = false,
  onSceneChange,
}: {
  durations?: Record<string, number>;
  loop?: boolean;
  paused?: boolean;
  muted?: boolean;
  onSceneChange?: (sceneKey: string) => void;
} = {}) {
  const { currentSceneKey } = useVideoPlayer({ durations, loop, paused });
  useEffect(() => { onSceneChange?.(currentSceneKey); }, [currentSceneKey, onSceneChange]);
  const baseSceneKey = currentSceneKey.replace(/_r[12]$/, '') as keyof typeof SCENE_DURATIONS;
  const sceneIndex = Math.max(0, Object.keys(SCENE_DURATIONS).indexOf(baseSceneKey));
  const SceneComponent = SCENE_COMPONENTS[baseSceneKey];
  const staff = STAFF_STATE[sceneIndex];

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSceneKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.5;
    if (paused) { audio.pause(); return; }
    if (lastSceneKeyRef.current !== currentSceneKey) {
      lastSceneKeyRef.current = currentSceneKey;
      const target = SCENE_START_SEC[baseSceneKey] ?? 0;
      if (Math.abs(audio.currentTime - target) > AUDIO_SEEK_EPSILON_SEC) audio.currentTime = target;
    }
    audio.play().catch(() => {});
  }, [currentSceneKey, baseSceneKey, muted, paused]);

  return (
    <VideoPausedContext.Provider value={paused}>
      <VideoCanvas aspectRatio={VIDEO_ASPECT_RATIO} className="grain">
        <motion.div
          className="absolute inset-0"
          animate={{ backgroundColor: BG[sceneIndex] }}
          transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
        />
        <motion.div
          className="absolute left-0 right-0 top-1/2"
          animate={{ y: `${staff.y}vh`, opacity: staff.opacity }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.div
              key={i}
              className="absolute left-0 right-0"
              style={{ top: `${(i - 2) * 3.4}vmin`, height: '0.25vmin', transformOrigin: 'left' }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: staff.scaleX, backgroundColor: staff.color }}
              transition={{ scaleX: { duration: 0.9, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }, backgroundColor: { duration: 0.7 } }}
            />
          ))}
        </motion.div>
        <AnimatePresence mode="popLayout">
          {SceneComponent && <SceneComponent key={currentSceneKey} />}
        </AnimatePresence>
        <audio
          ref={audioRef}
          src={`${import.meta.env.BASE_URL}audio/bg_music.mp3`}
          preload="auto"
          autoPlay
          muted={muted}
        />
      </VideoCanvas>
    </VideoPausedContext.Provider>
  );
}
