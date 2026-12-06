import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { afrobeatMusic } from '../utils/music';

interface IntroSplash3DProps {
  onComplete: () => void;
}

const EXTRUSION_LAYERS = [
  { z: -28, color: '#3B1906' },
  { z: -22, color: '#6E2D0A' },
  { z: -16, color: '#9E4210' },
  { z: -10, color: '#C8561A' },
  { z: -5, color: '#E26D27' },
];

export const IntroSplash3D: React.FC<IntroSplash3DProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    if (exiting) return;
    afrobeatMusic.autoStart();
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 450);
  };

  useEffect(() => {
    // Keep focus-ready keyboard enter/space shortcut
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exiting]);

  return (
    <AnimatePresence>
      <motion.div
        role="button"
        tabIndex={0}
        aria-label="ONIRO 3D Intro - Tap anywhere to enter"
        onClick={dismiss}
        initial={{ opacity: 1 }}
        animate={{ opacity: exiting ? 0 : 1, scale: exiting ? 1.04 : 1 }}
        transition={{ duration: 0.45, ease: 'easeInOut' }}
        className="fixed inset-0 z-50 bg-[#0A0A09] adire-grid-bg flex flex-col items-center justify-center px-6 overflow-hidden cursor-pointer select-none"
      >
        {/* Warm radial spotlight behind 3D stage */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[520px] h-[520px] rounded-full opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(226,109,39,0.55) 0%, rgba(10,10,9,0) 70%)',
          }}
        />

        {/* 3D Perspective Stage */}
        <div
          className="relative flex flex-col items-center justify-center"
          style={{ perspective: '1200px' }}
        >
          {/* Floating 3D Back Cards */}
          <motion.div
            aria-hidden="true"
            initial={{ rotateY: -65, rotateX: 25, opacity: 0, scale: 0.7 }}
            animate={{
              rotateY: [-65, -14, -18],
              rotateX: [25, 10, 8],
              opacity: [0, 0.9, 0.85],
              scale: [0.7, 1, 1],
            }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformStyle: 'preserve-3d' }}
            className="absolute -left-10 sm:-left-20 -top-12 w-36 sm:w-48 h-24 sm:h-32 rounded-2xl bg-[#141312] border border-[#E26D27]/60 shadow-2xl"
          />
          <motion.div
            aria-hidden="true"
            initial={{ rotateY: 65, rotateX: -20, opacity: 0, scale: 0.7 }}
            animate={{
              rotateY: [65, 14, 18],
              rotateX: [-20, -8, -6],
              opacity: [0, 0.95, 0.9],
              scale: [0.7, 1, 1],
            }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformStyle: 'preserve-3d' }}
            className="absolute -right-8 sm:-right-16 -bottom-10 w-36 sm:w-48 h-24 sm:h-32 rounded-2xl bg-[#E26D27]/20 border border-[#F4EBDD]/30 shadow-2xl"
          />

          {/* 3D Extruded Bold ONIRO Wordmark */}
          <motion.div
            initial={{
              rotateX: 48,
              rotateY: -36,
              rotateZ: -4,
              scale: 0.65,
              opacity: 0,
            }}
            animate={{
              rotateX: [48, -8, 10, 0],
              rotateY: [-36, 18, -6, 0],
              rotateZ: [-4, 2, 0, 0],
              scale: [0.65, 1.06, 1, 1],
              opacity: [0, 1, 1, 1],
            }}
            transition={{ duration: 1.45, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative py-4"
          >
            {/* Extrusion depth slices */}
            {EXTRUSION_LAYERS.map((layer) => (
              <span
                key={layer.z}
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 flex items-center justify-center text-7xl sm:text-8xl md:text-9xl font-black font-display tracking-tight"
                style={{
                  color: layer.color,
                  transform: `translateZ(${layer.z}px) translateY(${Math.abs(layer.z) * 0.25}px)`,
                }}
              >
                ONIRO
              </span>
            ))}

            {/* Primary Bold Cream Front Face */}
            <h1
              className="relative text-7xl sm:text-8xl md:text-9xl font-black font-display tracking-tight text-[#F4EBDD] drop-shadow-[0_18px_40px_rgba(226,109,39,0.35)]"
              style={{ transform: 'translateZ(12px)' }}
            >
              ONIRO
            </h1>
          </motion.div>

          {/* Animated Burnt-Orange Divider Bar */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ delay: 0.55, duration: 0.6, ease: 'easeOut' }}
            className="mt-2 h-1.5 w-28 sm:w-40 rounded-full bg-[#E26D27] origin-center"
          />

          {/* Bold Tagline */}
          <motion.p
            initial={{ opacity: 0, y: 18, rotateX: 25 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ delay: 0.75, duration: 0.65, ease: 'easeOut' }}
            className="mt-5 text-center text-xl sm:text-3xl font-extrabold font-display text-[#E26D27] tracking-tight"
          >
            Everybody sabi. But who dey lie?
          </motion.p>
        </div>

        {/* Bottom Interactive Tap Cue */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: [0.55, 1, 0.55], y: 0 }}
          transition={{
            opacity: { delay: 1.0, duration: 2.0, repeat: Infinity, ease: 'easeInOut' },
            y: { delay: 1.0, duration: 0.5 },
          }}
          className="absolute bottom-10 px-6 py-3 rounded-xl bg-[#141312]/90 border border-[#E26D27]/60 text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[#F4EBDD]"
        >
          Tap anywhere to enter
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
