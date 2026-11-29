import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const ease = [0.22, 1, 0.36, 1] as const;
const ROWS = [
  { name: 'Trombone', clef: '𝄢', detail: 'Bass clef · sounds as written' },
  { name: 'B♭ Trumpet', clef: '𝄞', detail: 'Treble clef · a whole step lower' },
  { name: 'B♭ Euphonium', clef: '𝄞', detail: 'Treble clef · octave + step lower' },
  { name: 'F Horn', clef: '𝄞', detail: 'Treble clef · a fifth lower' },
];
const HZ = [440, 441, 442, 443];

export function InstrumentsScene() {
  const [hz, setHz] = useState(0);
  const [active, setActive] = useState(0);
  useSceneTimer([
    { time: 1500, callback: () => { setHz(1); setActive(1); } },
    { time: 2200, callback: () => { setHz(2); setActive(2); } },
    { time: 2900, callback: () => { setHz(3); setActive(3); } },
    { time: 3600, callback: () => { setHz(0); setActive(0); } },
  ]);
  const angle = -57 + hz * 38;

  return (
    <motion.div className="absolute inset-0"
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.5, ease: [0.65, 0, 0.35, 1] } }}>
      <motion.div className="absolute disp" style={{ left: '7vmin', top: '7vmin', fontSize: '6.4vmin', fontWeight: 600, color: '#332f29', lineHeight: 1.02, letterSpacing: '-0.03em', width: '80vmin' }}
        initial={{ y: '4vmin', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease }}>
        Your instrument. <span style={{ color: '#98713c', fontStyle: 'italic' }}>Your clef.</span> Your tuning.
      </motion.div>

      <div className="absolute" style={{ left: '7vmin', top: '30vmin', width: '92vmin' }}>
        {ROWS.map((r, i) => (
          <motion.div key={r.name} className="flex items-center rounded-[2vmin]"
            style={{ gap: '2.6vmin', padding: '1.8vmin 2.6vmin', marginBottom: '1.6vmin', marginLeft: `${i * 4}vmin`, border: '0.2vmin solid #e2d9ca' }}
            initial={{ x: '-30vmin', opacity: 0 }}
            animate={{ x: 0, opacity: 1, backgroundColor: active === i ? '#3f574c' : '#fbf8f1', color: active === i ? '#f4efe2' : '#40392f' }}
            transition={{ x: { delay: 0.3 + i * 0.15, duration: 0.6, ease }, opacity: { delay: 0.3 + i * 0.15 }, backgroundColor: { duration: 0.3 }, color: { duration: 0.3 } }}>
            <span style={{ fontSize: '6vmin', lineHeight: 1, width: '6vmin', textAlign: 'center' }}>{r.clef}</span>
            <span className="disp" style={{ fontSize: '4vmin', fontWeight: 600, width: '34vmin' }}>{r.name}</span>
            <span style={{ fontSize: '2.3vmin', opacity: 0.8 }}>{r.detail}</span>
          </motion.div>
        ))}
      </div>

      {/* Reference dial */}
      <motion.div className="absolute flex flex-col items-center" style={{ right: '9vmin', top: '24vmin' }}
        initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.6, type: 'spring', stiffness: 180, damping: 16 }}>
        <div className="relative rounded-full" style={{ width: '42vmin', height: '42vmin', background: '#fbf8f1', border: '0.3vmin solid #d6c9b4' }}>
          {Array.from({ length: 31 }, (_, i) => {
            const a = -76 + i * (152 / 30);
            const major = i % 5 === 0;
            return <div key={i} className="absolute" style={{ left: '50%', top: '50%', width: '0.3vmin', height: major ? '3vmin' : '1.6vmin', background: major ? '#98713c' : '#cdbfa6', transform: `translate(-50%,-50%) rotate(${a}deg) translateY(-17.5vmin)` }} />;
          })}
          <motion.div className="absolute" style={{ left: '50%', top: '50%', width: '0.8vmin', height: '16vmin', marginLeft: '-0.4vmin', marginTop: '-16vmin', background: '#3f574c', borderRadius: '1vmin', transformOrigin: '50% 100%' }}
            initial={{ rotate: -57 }} animate={{ rotate: angle }} transition={{ type: 'spring', stiffness: 140, damping: 12 }} />
          <div className="absolute rounded-full" style={{ left: '50%', top: '50%', width: '3vmin', height: '3vmin', transform: 'translate(-50%,-50%)', background: '#98713c' }} />
          <div className="absolute inset-x-0 text-center" style={{ bottom: '7vmin' }}>
            <div className="disp tabular-nums" style={{ fontSize: '6.4vmin', fontWeight: 600, color: '#332f29' }}>{HZ[hz]} Hz</div>
            <div className="mono" style={{ fontSize: '1.7vmin', color: '#938671' }}>Reference A</div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
