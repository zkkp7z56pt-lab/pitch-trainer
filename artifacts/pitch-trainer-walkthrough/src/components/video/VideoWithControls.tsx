import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, Repeat, Volume2, VolumeX } from 'lucide-react';
import VideoTemplate, { SCENE_DURATIONS } from './VideoTemplate';
import { useSceneControls } from './useSceneControls';
import { SCENE_DETAILS } from './sceneMeta';

const PROGRESS_TICK_MS = 60;

function announceSceneSelection(index: number, sceneKeys: string[]) {
  const key = sceneKeys[index];
  const details = SCENE_DETAILS[key];
  if (!details?.filePath) return;
  window.parent.postMessage({
    type: 'REPLIT_VIDEO_SCENE_SELECTED',
    payload: { sceneIndex: index, sceneCount: sceneKeys.length, sceneTitle: details.title || key, filePath: details.filePath, lineNumber: 1 },
  }, '*');
}

function formatPlaybackTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

function PlaybackStatus({ sceneKeys, activeIndex, activeDuration, activeStartTime, totalDuration, tick, paused, onJumpTo, compact }: {
  sceneKeys: string[]; activeIndex: number; activeDuration: number; activeStartTime: number; totalDuration: number; tick: number; paused: boolean; onJumpTo: (i: number) => void; compact: boolean;
}) {
  const [elapsed, setElapsed] = useState(0);
  const elapsedBaseRef = useRef(0);
  useEffect(() => { setElapsed(0); elapsedBaseRef.current = 0; }, [tick]);
  useEffect(() => {
    if (paused) return;
    const start = performance.now();
    const id = window.setInterval(() => setElapsed(elapsedBaseRef.current + (performance.now() - start)), PROGRESS_TICK_MS);
    return () => { window.clearInterval(id); elapsedBaseRef.current += performance.now() - start; };
  }, [tick, paused]);
  const progress = activeDuration > 0 ? Math.min(1, elapsed / activeDuration) : 0;
  const totalElapsed = Math.min(totalDuration, activeStartTime + Math.min(elapsed, activeDuration));
  return (
    <>
      <div className={`flex-1 min-w-0 flex items-center ${compact ? 'gap-0.5' : 'gap-1.5'}`}>
        {sceneKeys.map((key, i) => (
          <button key={key} onClick={() => onJumpTo(i)}
            className={`flex-1 min-w-0 bg-white/20 rounded-full overflow-hidden cursor-pointer hover:bg-white/25 transition-all relative ${compact ? 'h-1.5' : 'h-3 hover:h-4 min-h-[12px]'}`}
            aria-label={`Jump to scene ${i + 1}`} aria-current={i === activeIndex ? 'true' : undefined}>
            <div className="absolute inset-y-0 left-0 bg-white/90 rounded-full transition-[width] duration-100"
              style={{ width: `${i === activeIndex ? progress * 100 : 0}%` }} />
          </button>
        ))}
      </div>
      {!compact && <div className="text-xl text-white/60 font-mono tabular-nums shrink-0">{activeIndex + 1}/{sceneKeys.length}</div>}
      <div className={`text-right text-white/80 ${compact ? 'text-[10px]' : 'min-w-[11ch] text-xl'} font-mono tabular-nums shrink-0`} role="timer"
        aria-label={`Playback time ${formatPlaybackTime(totalElapsed)} of ${formatPlaybackTime(totalDuration)}`}>
        {formatPlaybackTime(totalElapsed)}{compact ? '' : ` / ${formatPlaybackTime(totalDuration)}`}
      </div>
    </>
  );
}

export default function VideoWithControls() {
  const isIframed = typeof window !== 'undefined' && window.self !== window.top;
  const {
    sceneKeys, activeIndex, locked, paused, mountKey, tick, durations, activeDuration,
    activeStartTime, totalDuration, onSceneChange, jumpTo, toggleLock, togglePause,
  } = useSceneControls(SCENE_DURATIONS);
  const [muted, setMuted] = useState(false);
  const handleJumpTo = useCallback((i: number) => { jumpTo(i); announceSceneSelection(i, sceneKeys); }, [jumpTo, sceneKeys]);

  useEffect(() => {
    if (!paused) return;
    const frozen = document.getAnimations().filter((a) => a.playState === 'running');
    frozen.forEach((a) => a.pause());
    return () => frozen.forEach((a) => a.play());
  }, [paused]);

  const sensorRef = useRef<HTMLDivElement | null>(null);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  const [collapsed, setCollapsed] = useState(compact);
  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [hovering, setHovering] = useState(false);
  const [tapPinned, setTapPinned] = useState(false);
  const handlePointerEnter = useCallback((e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse') setHovering(true); }, []);
  const handlePointerLeave = useCallback((e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse') setHovering(false); }, []);
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse') return; if (collapsed) setTapPinned(true); }, [collapsed]);
  const handleToggleCollapsed = useCallback(() => {
    setCollapsed((c) => { if (!c) { setHovering(false); setTapPinned(false); } return !c; });
  }, []);
  useEffect(() => {
    if (!(collapsed && tapPinned)) return;
    const onDoc = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const s = sensorRef.current;
      if (s && !s.contains(e.target as Node)) setTapPinned(false);
    };
    document.addEventListener('pointerdown', onDoc);
    return () => document.removeEventListener('pointerdown', onDoc);
  }, [collapsed, tapPinned]);

  if (!isIframed) return <VideoTemplate />;
  const visible = !collapsed || hovering || tapPinned;
  const btn = compact ? 'w-7 h-7 flex items-center justify-center transition-colors rounded-md shrink-0' : 'w-14 h-14 flex items-center justify-center transition-colors rounded-lg shrink-0';
  const ic = compact ? 'w-4 h-4' : 'w-8 h-8';
  const idle = 'text-white/60 hover:text-white hover:bg-white/10';

  return (
    <div className="relative w-full h-screen">
      <VideoTemplate key={mountKey} durations={durations} loop paused={paused} muted={muted} onSceneChange={onSceneChange} />
      <div ref={sensorRef} className="absolute bottom-0 left-0 right-0 z-50 flex flex-col justify-end" style={{ height: compact ? '40%' : '25%' }}
        onPointerEnter={handlePointerEnter} onPointerLeave={handlePointerLeave} onPointerDown={handlePointerDown}>
        <div className="flex-1 w-full" aria-hidden="true" />
        <div className={`flex items-center bg-black/50 backdrop-blur-sm ${compact ? 'gap-1 px-1.5 py-1' : 'gap-3 px-5 py-4'} transition-all duration-200 ease-out ${visible ? 'translate-y-0 opacity-100 pointer-events-auto' : 'translate-y-full opacity-0 pointer-events-none'}`} aria-hidden={!visible}>
          <button onClick={togglePause} className={`${btn} ${idle}`} title={paused ? 'Play' : 'Pause'} aria-label={paused ? 'Play' : 'Pause'}>
            {paused ? <Play className={ic} /> : <Pause className={ic} />}
          </button>
          <button onClick={toggleLock} className={`${btn} ${locked ? 'text-white bg-white/15 hover:bg-white/25' : idle}`}
            title={locked ? 'Loop current scene: on' : 'Loop current scene: off'} aria-label={locked ? 'Loop current scene: on' : 'Loop current scene: off'} aria-pressed={locked}>
            <Repeat className={ic} />
          </button>
          <button onClick={() => setMuted((m) => !m)} className={`${btn} ${idle}`} title={muted ? 'Unmute' : 'Mute'} aria-label={muted ? 'Unmute' : 'Mute'}>
            {muted ? <VolumeX className={ic} /> : <Volume2 className={ic} />}
          </button>
          <div className="w-px self-stretch bg-white/15" aria-hidden="true" />
          <PlaybackStatus sceneKeys={sceneKeys} activeIndex={activeIndex} activeDuration={activeDuration} activeStartTime={activeStartTime}
            totalDuration={totalDuration} tick={tick} paused={paused} onJumpTo={handleJumpTo} compact={compact} />
          <button onClick={handleToggleCollapsed} className={`${btn} ${idle}`} title={collapsed ? 'Show controls' : 'Hide controls'}
            aria-label={collapsed ? 'Show controls' : 'Hide controls'} aria-expanded={!collapsed}>
            {collapsed ? <ChevronUp className={compact ? 'w-4 h-4' : 'w-10 h-10'} /> : <ChevronDown className={compact ? 'w-4 h-4' : 'w-10 h-10'} />}
          </button>
        </div>
      </div>
    </div>
  );
}
