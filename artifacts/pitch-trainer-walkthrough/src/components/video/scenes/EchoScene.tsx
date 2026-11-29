import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Headphones } from 'lucide-react';
import { useSceneTimer } from '@/lib/video';

const ease = [0.22, 1, 0.36, 1] as const;
const NOTES = ['Do', 'Mi', 'Sol'];

export function EchoScene() {
  const [clicks, setClicks] = useState(0);
  const [playing, setPlaying] = useState(-1);
  const [turn, setTurn] = useState(false);
  const [done, setDone] = useState(0);
  const [needle, setNeedle] = useState(30);
  useSceneTimer([
    ...[300, 600, 900, 1200].map((t, i) => ({ time: t, callback: () => setClicks(i + 1) })),
    ...[1500, 1850, 2200].map((t, i) => ({ time: t, callback: () => setPlaying(i) })),
    { time: 2600, callback: () => { setPlaying(-1); setTurn(true); } },
    { time: 2900, callback: () => setNeedle(50) },
    { time: 3200, callback: () => { setDone(1); setNeedle(22); } },
    { time: 3550, callback: () => setNeedle(50) },
    { time: 3850, callback: () => { setDone(2); setNeedle(74); } },
    { time: 4200, callback: () => setNeedle(50) },
    { time: 4500, callback: () => setDone(3) },
  ]);
  const status = done === 3 ? 'You did it!' : turn ? 'Your turn.' : 'Listen…';

  return (
    <motion.div className="absolute inset-0" style={{ color: '#f4efe2' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}
      exit={{ opacity: 0, transition: { duration: 0.45 } }}>
      {/* Orbit */}
      <div className="absolute" style={{ left: '28%', top: '50%' }}>
        {[0, 1, 2, 3].map((i) => (
          <motion.div key={i} className="absolute rounded-full" style={{ width: '60vmin', height: '60vmin', left: '-30vmin', top: '-30vmin', border: '0.25vmin solid #9cae95' }}
            initial={{ scale: 0.3 + i * 0.2, opacity: 0 }}
            animate={{ scale: [0.3 + i * 0.2, 0.5 + i * 0.2, 0.3 + i * 0.2], opacity: 0.5 - i * 0.1 }}
            transition={{ scale: { duration: 1.2, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }, opacity: { duration: 0.6 } }} />
        ))}
        <motion.div className="absolute flex items-center justify-center rounded-[4vmin]" style={{ width: '16vmin', height: '16vmin', left: '-8vmin', top: '-8vmin', background: '#e0e9de', color: '#3f574c' }}
          initial={{ scale: 0 }} animate={{ scale: clicks % 2 ? 1.08 : 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
          <Headphones style={{ width: '8vmin', height: '8vmin' }} strokeWidth={1.6} />
        </motion.div>
        <div className="absolute flex" style={{ top: '13vmin', left: '-7vmin', gap: '1.6vmin' }}>
          {[0, 1, 2, 3].map((i) => (
            <motion.span key={i} className="rounded-full" style={{ width: '2.2vmin', height: '2.2vmin', background: '#ddc594' }}
              animate={{ opacity: i < clicks && !turn ? 1 : 0.2, scale: i === clicks - 1 && !turn ? 1.4 : 1 }} />
          ))}
        </div>
      </div>

      {/* Right column */}
      <div className="absolute" style={{ left: '52%', top: '12vmin', right: '7vmin' }}>
        <div className="flex items-center" style={{ gap: '2vmin' }}>
          <span className="mono" style={{ fontSize: '2vmin', color: '#c9d3c1' }}>Mode 03 — Echo</span>
          <span className="mono rounded-full" style={{ fontSize: '1.6vmin', padding: '0.8vmin 1.6vmin', background: '#fff1cc', color: '#77551e', fontWeight: 700 }}>Beta</span>
        </div>
        <motion.div className="disp" style={{ fontSize: '7vmin', fontWeight: 600, lineHeight: 1.02, letterSpacing: '-0.03em', marginTop: '2vmin' }}
          initial={{ y: '4vmin', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2, duration: 0.7, ease }}>
          Echo a little melody.
        </motion.div>
        <div style={{ height: '8vmin', marginTop: '3vmin' }}>
          <AnimatePresence mode="popLayout">
            <motion.div key={status} className="disp" style={{ fontSize: '5vmin', fontStyle: 'italic', color: done === 3 ? '#ddc594' : '#d1d9cd' }}
              initial={{ y: '3vmin', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-3vmin', opacity: 0 }} transition={{ duration: 0.4, ease }}>
              {status}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex" style={{ gap: '2.4vmin', marginTop: '2vmin' }}>
          {NOTES.map((n, i) => (
            <motion.div key={i} className="flex items-center justify-center rounded-full disp"
              style={{ width: '11vmin', height: '11vmin', fontSize: '3.4vmin', fontWeight: 600, border: '0.3vmin solid #9cae95' }}
              animate={{
                backgroundColor: i < done ? '#dce8dc' : playing === i ? '#e6d3a9' : 'rgba(255,255,255,0.04)',
                color: i < done ? '#42624d' : playing === i ? '#654f2f' : '#d1d9cd',
                y: playing === i ? '-2vmin' : 0,
                scale: i === done - 1 ? [1, 1.18, 1] : 1,
              }}
              transition={{ duration: 0.35 }}>
              {i < done ? <Check style={{ width: '5vmin', height: '5vmin' }} strokeWidth={3} /> : playing === i ? n : i + 1}
            </motion.div>
          ))}
        </div>

        <motion.div style={{ marginTop: '5vmin' }} animate={{ opacity: turn ? 1 : 0.25 }}>
          <div className="flex justify-between" style={{ fontSize: '2vmin', fontWeight: 700, color: '#c9d3c1' }}>
            <span>Too low</span><span style={{ color: '#ddc594' }}>Just right</span><span>Too high</span>
          </div>
          <div className="relative rounded-full" style={{ height: '2.2vmin', background: 'rgba(255,255,255,.12)', marginTop: '1.4vmin' }}>
            <div className="absolute rounded-full" style={{ left: '40%', width: '20%', top: 0, bottom: 0, background: 'rgba(221,197,148,.35)' }} />
            <motion.div className="absolute rounded-full" style={{ top: '-1.2vmin', width: '1.4vmin', height: '4.6vmin', marginLeft: '-0.7vmin', background: '#ddc594' }}
              animate={{ left: `${needle}%` }} transition={{ type: 'spring', stiffness: 160, damping: 13 }} />
          </div>
          <div style={{ fontSize: '2.2vmin', color: '#c9d3c1', marginTop: '2.4vmin' }}>No tapping needed — just play each note on your instrument.</div>
        </motion.div>
      </div>
    </motion.div>
  );
}
