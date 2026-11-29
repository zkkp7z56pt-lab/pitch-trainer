import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, Volume2 } from 'lucide-react';
import { useSceneTimer } from '@/lib/video';

const ease = [0.22, 1, 0.36, 1] as const;
// needle position as % of meter width (50 = in tune)
const NEEDLE = [8, 8, 78, 62, 51, 50];
const NEEDLE_COLOR = ['#e97170', '#e97170', '#e9ad39', '#e9ad39', '#31a979', '#31a979'];

export function PitchScene() {
  const [phase, setPhase] = useState(0);
  const [level, setLevel] = useState(40);
  useSceneTimer([
    { time: 1400, callback: () => setPhase(1) },
    { time: 2300, callback: () => setPhase(2) },
    { time: 3100, callback: () => setPhase(3) },
    { time: 3800, callback: () => setPhase(4) },
    { time: 4300, callback: () => setPhase(5) },
    ...Array.from({ length: 12 }, (_, i) => ({ time: 4700 + i * 110, callback: () => setLevel([62, 48, 71, 55, 66, 44, 69, 58, 73, 51, 64, 57][i]) })),
  ]);
  const inTune = phase >= 4;
  const caption = phase < 4 ? '1 · Pick a note. Hear it first.' : '2 · Play it. The needle shows how close you are.';

  return (
    <motion.div
      className="absolute inset-0"
      initial={{ x: '30vw', opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '-40vw', opacity: 0, transition: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } }}
      transition={{ duration: 0.8, ease }}
    >
      <div className="absolute mono" style={{ left: '7vmin', top: '6vmin', fontSize: '2vmin', color: '#98713c' }}>Mode 01 — Pitch Trainer</div>

      {/* Giant note */}
      <div className="absolute" style={{ left: '7vmin', top: '13vmin' }}>
        <div className="mono" style={{ fontSize: '1.9vmin', color: '#938671' }}>Target</div>
        <motion.div
          className="disp"
          style={{ fontSize: '30vmin', fontWeight: 600, color: '#3e564b', letterSpacing: '-0.06em', lineHeight: 0.9 }}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: inTune ? [1, 1.06, 1] : 1, opacity: 1 }}
          transition={{ duration: 0.6, ease }}
        >
          Sol<span style={{ fontSize: '12vmin', letterSpacing: 0 }}>2</span>
        </motion.div>
      </div>

      {/* Card on right */}
      <motion.div
        className="absolute rounded-[3vmin]"
        style={{ right: '7vmin', top: '10vmin', width: '68vmin', padding: '3.5vmin', background: '#fbf8f1', border: '0.2vmin solid #e2d9ca', boxShadow: '0 3vmin 7vmin rgba(78,62,37,.10)' }}
        initial={{ y: '8vmin', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.8, ease }}
      >
        <svg viewBox="0 0 400 120" style={{ width: '100%' }}>
          {[30, 45, 60, 75, 90].map((y) => <line key={y} x1="10" x2="390" y1={y} y2={y} stroke="#817b91" strokeWidth="1.4" />)}
          <text x="18" y="80" fontSize="62" fill="#514b91">𝄢</text>
          <motion.g initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.8, type: 'spring', stiffness: 300, damping: 14 }}>
            <ellipse cx="220" cy="67.5" rx="11" ry="7.6" transform="rotate(-18 220 67.5)" fill={inTune ? '#31a979' : '#514b91'} />
            <line x1="230" x2="230" y1="67.5" y2="22" stroke={inTune ? '#31a979' : '#514b91'} strokeWidth="2.4" />
          </motion.g>
        </svg>
        <div className="grid grid-cols-2" style={{ gap: '1.6vmin', marginTop: '1.5vmin' }}>
          {[['Target', 'Sol2'], ['Heard', phase === 0 ? '—' : phase < 4 ? (phase === 1 ? 'Fa♯2' : 'Sol♯2') : 'Sol2']].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between rounded-[1.4vmin]" style={{ padding: '1.4vmin 2vmin', background: '#f7f2e8', border: '0.2vmin solid #e5ddcf' }}>
              <span className="mono" style={{ fontSize: '1.6vmin', color: '#867b69' }}>{k}</span>
              <AnimatePresence mode="popLayout">
                <motion.strong key={v} className="disp" style={{ fontSize: '3.6vmin', color: k === 'Heard' && inTune ? '#31a979' : '#3e564b' }}
                  initial={{ y: '2vmin', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-2vmin', opacity: 0 }} transition={{ duration: 0.3 }}>
                  {v}
                </motion.strong>
              </AnimatePresence>
            </div>
          ))}
        </div>
        <div className="flex" style={{ gap: '1.6vmin', marginTop: '2.4vmin' }}>
          <motion.div className="flex items-center rounded-[1.6vmin]" style={{ gap: '1vmin', padding: '1.6vmin 2.4vmin', fontSize: '2.4vmin', fontWeight: 600, border: '0.2vmin solid #d6c9b4', color: '#594a34' }}
            animate={{ background: phase === 0 ? '#f0e2c4' : '#f8f4eb', scale: phase === 0 ? [1, 0.95, 1] : 1 }} transition={{ delay: 0.9, duration: 0.4 }}>
            <Volume2 style={{ width: '2.8vmin', height: '2.8vmin' }} /> Listen to the note
          </motion.div>
          <motion.div className="flex items-center rounded-[1.6vmin]" style={{ gap: '1vmin', padding: '1.6vmin 2.4vmin', fontSize: '2.4vmin', fontWeight: 600, color: '#fffaf0' }}
            animate={{ background: phase >= 1 ? '#3f574c' : '#98713c' }}>
            <Mic style={{ width: '2.8vmin', height: '2.8vmin' }} /> {phase >= 1 ? 'Listening…' : 'Start listening'}
          </motion.div>
        </div>
      </motion.div>

      {/* Meter */}
      <div className="absolute" style={{ left: '7vmin', right: '7vmin', bottom: '17vmin' }}>
        <div className="relative rounded-full" style={{ height: '2.6vmin', background: '#e7dfd1' }}>
          <motion.div className="absolute rounded-full" style={{ left: '43.75%', width: '12.5%', top: 0, bottom: 0, background: '#cfe6d6' }}
            animate={{ opacity: inTune ? 1 : 0.6, scaleY: inTune ? 1.5 : 1 }} />
          <div className="absolute" style={{ left: '50%', top: '-1.2vmin', bottom: '-1.2vmin', width: '0.4vmin', background: '#89744d' }} />
          <motion.div className="absolute rounded-full" style={{ top: '-1.4vmin', width: '1.6vmin', height: '5.4vmin', marginLeft: '-0.8vmin' }}
            initial={{ left: '8%' }}
            animate={{ left: `${NEEDLE[phase]}%`, backgroundColor: NEEDLE_COLOR[phase] }}
            transition={{ type: 'spring', stiffness: 90, damping: phase >= 4 ? 14 : 8 }} />
        </div>
        <div className="flex justify-between mono" style={{ fontSize: '1.8vmin', color: '#958b7a', marginTop: '2.4vmin' }}>
          <span>Too low</span>
          <motion.span animate={{ color: inTune ? '#31a979' : '#958b7a', scale: inTune ? 1.3 : 1 }}>In tune</motion.span>
          <span>Too high</span>
        </div>
      </div>

      {/* Caption + accuracy */}
      <div className="absolute flex items-end justify-between" style={{ left: '7vmin', right: '7vmin', bottom: '5vmin' }}>
        <AnimatePresence mode="popLayout">
          <motion.div key={caption} className="disp" style={{ fontSize: '4.6vmin', color: '#332f29', fontWeight: 500 }}
            initial={{ y: '3vmin', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-3vmin', opacity: 0 }} transition={{ duration: 0.45, ease }}>
            {caption}
          </motion.div>
        </AnimatePresence>
        <motion.div className="text-right" style={{ width: '40vmin' }} initial={{ opacity: 0 }} animate={{ opacity: phase >= 5 ? 1 : 0 }}>
          <div className="mono" style={{ fontSize: '1.6vmin', color: '#938671' }}>Microphone level</div>
          <div className="rounded-full overflow-hidden" style={{ height: '1.6vmin', background: '#e7dfd1', marginTop: '1vmin' }}>
            <motion.div className="h-full rounded-full" style={{ background: '#31a979', transformOrigin: 'left' }} animate={{ scaleX: level / 100 }} transition={{ duration: 0.1 }} />
          </div>
          <div style={{ fontSize: '2vmin', color: '#3e564b', marginTop: '1vmin', fontWeight: 600 }}>Sound detected — hold one steady note.</div>
        </motion.div>
      </div>
    </motion.div>
  );
}
