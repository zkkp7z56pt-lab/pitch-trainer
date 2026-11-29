import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioLines, ListMusic, Volume2 } from 'lucide-react';
import { useSceneTimer } from '@/lib/video';

const ease = [0.22, 1, 0.36, 1] as const;
const NAMES = [
  { t: 'Tountrainer', l: 'Lëtzebuergesch' },
  { t: 'Tontrainer', l: 'Deutsch' },
  { t: 'Entraîneur de justesse', l: 'Français' },
  { t: 'Pitch Trainer', l: 'English' },
];

export function CloseScene() {
  const [idx, setIdx] = useState(0);
  useSceneTimer([
    { time: 550, callback: () => setIdx(1) },
    { time: 1100, callback: () => setIdx(2) },
    { time: 1650, callback: () => setIdx(3) },
  ]);
  const name = NAMES[idx];

  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center"
      exit={{ opacity: 0, transition: { duration: 0.4 } }}>
      <div className="flex" style={{ gap: '2.4vmin', marginBottom: '4vmin' }}>
        {[AudioLines, ListMusic, Volume2].map((Icon, i) => (
          <motion.div key={i} className="flex items-center justify-center rounded-[2.4vmin]"
            style={{ width: '9vmin', height: '9vmin', background: ['#3f574c', '#98713c', '#ddc594'][i], color: i === 2 ? '#3d382c' : '#fbf6ea' }}
            initial={{ y: '-20vmin', opacity: 0, rotate: -20 + i * 20 }} animate={{ y: 0, opacity: 1, rotate: 0 }}
            transition={{ delay: 0.1 + i * 0.12, type: 'spring', stiffness: 260, damping: 15 }}>
            <Icon style={{ width: '4.6vmin', height: '4.6vmin' }} />
          </motion.div>
        ))}
      </div>
      <div className="relative flex items-center justify-center" style={{ height: '16vmin', width: '100%' }}>
        <AnimatePresence mode="popLayout">
          <motion.div key={name.t} className="disp absolute" style={{ fontSize: idx === 2 ? '9vmin' : '13vmin', fontWeight: 600, color: '#332f29', letterSpacing: '-0.04em', whiteSpace: 'nowrap' }}
            initial={{ rotateX: -90, opacity: 0, y: '4vmin' }} animate={{ rotateX: 0, opacity: 1, y: 0 }} exit={{ rotateX: 90, opacity: 0, y: '-4vmin' }}
            transition={{ duration: 0.35, ease }}>
            {name.t}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex mono" style={{ gap: '2.4vmin', fontSize: '1.9vmin', marginTop: '1.5vmin' }}>
        {['English', 'Français', 'Deutsch', 'Lëtzebuergesch'].map((l) => (
          <motion.span key={l} animate={{ color: l === name.l ? '#98713c' : '#b8ac97' }}>{l}</motion.span>
        ))}
      </div>
      <motion.div className="disp" style={{ fontSize: '4.4vmin', fontStyle: 'italic', color: '#3f574c', marginTop: '5vmin' }}
        initial={{ opacity: 0, y: '2vmin' }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.0, duration: 0.6, ease }}>
        Listen. Play. Play it back.
      </motion.div>
      <motion.div className="absolute mono" style={{ bottom: '6vmin', fontSize: '1.9vmin', color: '#827969', letterSpacing: '0.2em' }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.6, duration: 0.6 }}>
        © Daniel Moretti
      </motion.div>
    </motion.div>
  );
}
