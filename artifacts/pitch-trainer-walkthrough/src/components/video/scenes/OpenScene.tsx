import { motion } from 'framer-motion';
import { AudioLines, ListMusic, Music2, Volume2 } from 'lucide-react';

const TITLE = 'Pitch Trainer';
const ease = [0.22, 1, 0.36, 1] as const;

export function OpenScene() {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center"
      exit={{ y: '-14vh', opacity: 0, transition: { duration: 0.55, ease: [0.65, 0, 0.35, 1] } }}
    >
      <motion.div
        className="flex items-center justify-center rounded-[3vmin]"
        style={{ width: '13vmin', height: '13vmin', background: '#98713c', color: '#fff9ee', boxShadow: '0 2vmin 5vmin rgba(120,86,40,.25)' }}
        initial={{ scale: 0, rotate: -25 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.45, type: 'spring', stiffness: 260, damping: 15 }}
      >
        <Music2 style={{ width: '7vmin', height: '7vmin' }} strokeWidth={1.8} />
      </motion.div>

      <h1 className="disp flex overflow-hidden" style={{ fontSize: '14vmin', fontWeight: 600, color: '#332f29', letterSpacing: '-0.04em', marginTop: '3vmin', lineHeight: 1.05 }}>
        {TITLE.split('').map((ch, i) => (
          <motion.span
            key={i}
            style={{ display: 'inline-block', whiteSpace: 'pre' }}
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            transition={{ delay: 0.9 + i * 0.05, duration: 0.6, ease }}
          >
            {ch}
          </motion.span>
        ))}
      </h1>

      <motion.div
        className="mono"
        style={{ fontSize: '2.2vmin', color: '#8b7e6c', marginTop: '1.5vmin' }}
        initial={{ opacity: 0, letterSpacing: '0.6em' }}
        animate={{ opacity: 1, letterSpacing: '0.22em' }}
        transition={{ delay: 1.9, duration: 0.9, ease }}
      >
        Brass practice · for players from age six
      </motion.div>

      <div className="flex" style={{ gap: '2vmin', marginTop: '5vmin' }}>
        {[
          { icon: AudioLines, label: 'Pitch Trainer', bg: '#3f574c', fg: '#f4efe2' },
          { icon: ListMusic, label: 'Composer', bg: '#fbf8f1', fg: '#594a34' },
          { icon: Volume2, label: 'Echo · Beta', bg: '#fff1cc', fg: '#77551e' },
        ].map((m, i) => (
          <motion.div
            key={m.label}
            className="flex items-center rounded-full"
            style={{ gap: '1.2vmin', padding: '1.4vmin 2.8vmin', background: m.bg, color: m.fg, border: '0.2vmin solid #d6c9b4', fontSize: '2.8vmin', fontWeight: 600 }}
            initial={{ y: '6vmin', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 2.6 + i * 0.3, type: 'spring', stiffness: 220, damping: 18 }}
          >
            <m.icon style={{ width: '3vmin', height: '3vmin' }} />
            {m.label}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
