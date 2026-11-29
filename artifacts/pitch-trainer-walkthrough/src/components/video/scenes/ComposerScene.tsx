import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play } from 'lucide-react';
import { useSceneTimer } from '@/lib/video';

const ease = [0.22, 1, 0.36, 1] as const;
const PALETTE = [
  { n: 'Do', c: 0, step: 0 }, { n: 'Re', c: 2, step: 1 }, { n: 'Mi', c: 4, step: 2 }, { n: 'Fa', c: 5, step: 3 },
  { n: 'Sol', c: 7, step: 4 }, { n: 'La', c: 9, step: 5 }, { n: 'Si', c: 11, step: 6 }, { n: 'Do', c: 0, step: 7 },
];
// melody: palette indices for 8 slots (2 bars)
const MELODY = [0, 2, 4, 2, 3, 4, 7, 4];
const DROP_TIMES = [700, 1150, 1600, 2050, 3500, 3850, 4200, 4550];

export function ComposerScene() {
  const [placed, setPlaced] = useState(0);
  const [bars, setBars] = useState(1);
  const [playhead, setPlayhead] = useState(-1);
  useSceneTimer([
    ...DROP_TIMES.map((t, i) => ({ time: t, callback: () => setPlaced(i + 1) })),
    { time: 3000, callback: () => setBars(2) },
    ...Array.from({ length: 8 }, (_, i) => ({ time: 5300 + i * 330, callback: () => setPlayhead(i) })),
  ]);

  return (
    <motion.div className="absolute inset-0"
      initial={{ y: '10vh', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease }}
      exit={{ x: '-20vw', opacity: 0, transition: { duration: 0.5, ease: [0.65, 0, 0.35, 1] } }}>
      <div className="absolute mono" style={{ left: '7vmin', top: '6vmin', fontSize: '2vmin', color: '#98713c' }}>Mode 02 — Composer</div>
      <div className="absolute flex items-end justify-between" style={{ left: '7vmin', right: '7vmin', top: '9.5vmin' }}>
        <div className="disp" style={{ fontSize: '8vmin', fontWeight: 600, color: '#332f29', letterSpacing: '-0.03em' }}>Build a tune!</div>
        <motion.div key={bars} className="mono rounded-full" style={{ fontSize: '2.2vmin', padding: '1.2vmin 2.4vmin', background: '#3f574c', color: '#f4efe2' }}
          initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
          {bars} / 8 bars
        </motion.div>
      </div>

      {/* Staff */}
      <div className="absolute rounded-[2.4vmin]" style={{ left: '7vmin', right: '7vmin', top: '22vmin', height: '22vmin', background: '#fbf8f1', border: '0.2vmin solid #e2d9ca' }}>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
          {[60, 80, 100, 120, 140].map((y) => <line key={y} x1="20" x2="980" y1={y} y2={y} stroke="#817b91" strokeWidth="1.6" />)}
          <text x="28" y="128" fontSize="80" fill="#514b91">𝄢</text>
          <text x="110" y="98" fontSize="34" fill="#514b91" fontWeight="700" textAnchor="middle">4</text>
          <text x="110" y="136" fontSize="34" fill="#514b91" fontWeight="700" textAnchor="middle">4</text>
          <line x1="550" x2="550" y1="60" y2="140" stroke="#514b91" strokeWidth="2" />
          <motion.line x1="975" x2="975" y1="60" y2="140" stroke="#514b91" strokeWidth="3" initial={{ opacity: 0 }} animate={{ opacity: bars > 1 ? 1 : 0 }} />
          {MELODY.slice(0, placed).map((p, i) => {
            const x = i < 4 ? 190 + i * 90 : 610 + (i - 4) * 90;
            const y = 150 - PALETTE[p].step * 10;
            const lit = playhead === i;
            return (
              <motion.g key={i} initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
                {y >= 150 && <line x1={x - 22} x2={x + 22} y1={160} y2={160} stroke="#817b91" strokeWidth="1.6" />}
                <ellipse cx={x} cy={y} rx="15" ry="10" transform={`rotate(-18 ${x} ${y})`} fill={lit ? '#31a979' : '#514b91'} />
                <line x1={x + 13} x2={x + 13} y1={y} y2={y - 58} stroke={lit ? '#31a979' : '#514b91'} strokeWidth="3" />
              </motion.g>
            );
          })}
        </svg>
      </div>

      {/* Slots: 2 bars × 4 */}
      <div className="absolute grid" style={{ left: '7vmin', right: '7vmin', top: '48vmin', gridTemplateColumns: 'repeat(8,1fr)', gap: '1.4vmin' }}>
        {Array.from({ length: 8 }, (_, i) => {
          const filled = i < placed;
          const p = PALETTE[MELODY[i]];
          const visible = i < 4 || bars > 1;
          return (
            <motion.div key={i} className={`relative rounded-[1.8vmin] flex flex-col items-center justify-center ${filled ? `nc${p.c}` : ''}`}
              style={{ height: '13vmin', border: filled ? '0.25vmin solid rgba(0,0,0,.08)' : '0.25vmin dashed #cdbfa6', background: filled ? undefined : 'transparent', marginLeft: i === 4 ? '1.6vmin' : 0 }}
              initial={false}
              animate={{ opacity: visible ? 1 : 0, scale: playhead === i ? 1.1 : 1, y: playhead === i ? '-1.5vmin' : 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 18 }}>
              <span className="mono absolute" style={{ top: '1vmin', left: '1.4vmin', fontSize: '1.5vmin', opacity: 0.6, letterSpacing: 0 }}>{i + 1}</span>
              {filled ? (
                <motion.strong className="disp" style={{ fontSize: '4.4vmin' }} initial={{ scale: 1.6, y: '-6vmin' }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 15 }}>{p.n}</motion.strong>
              ) : (
                <span style={{ fontSize: '2vmin', color: '#a59a88' }}>Drop</span>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Palette + caption */}
      <div className="absolute flex items-center justify-between" style={{ left: '7vmin', right: '7vmin', bottom: '6vmin' }}>
        <div className="flex" style={{ gap: '1.1vmin' }}>
          {PALETTE.map((p, i) => (
            <motion.div key={i} className={`nc${p.c} rounded-[1.4vmin] flex items-center justify-center disp`}
              style={{ width: '8vmin', height: '8vmin', fontSize: '3vmin', fontWeight: 600, boxShadow: '0 0.8vmin 0 rgba(0,0,0,.08)' }}
              initial={{ y: '10vmin', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.05, type: 'spring', stiffness: 260, damping: 18 }}>
              {p.n}
            </motion.div>
          ))}
        </div>
        <motion.div className="flex items-center rounded-[1.8vmin]" style={{ gap: '1.2vmin', padding: '2vmin 3vmin', color: '#fffaf0', fontSize: '2.8vmin', fontWeight: 600 }}
          animate={{ backgroundColor: playhead >= 0 ? '#3f574c' : '#98713c', scale: playhead === 0 ? [1, 0.92, 1] : 1 }}>
          <Play style={{ width: '3vmin', height: '3vmin' }} /> {playhead >= 0 ? 'Playing…' : 'Play melody'}
        </motion.div>
      </div>
      <motion.div className="absolute disp" style={{ right: '7vmin', bottom: '17vmin', fontSize: '3vmin', fontStyle: 'italic', color: '#827969' }}
        initial={{ opacity: 0 }} animate={{ opacity: playhead >= 0 ? 1 : 0 }}>
        Drag notes in. Press play. Up to eight bars.
      </motion.div>
    </motion.div>
  );
}
