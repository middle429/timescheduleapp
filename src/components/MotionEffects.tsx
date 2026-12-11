import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

interface CheckNodeButtonProps {
  completed: boolean;
  isActiveNow?: boolean;
  ariaLabel: string;
  onToggle: (e: React.MouseEvent) => void;
}

export const CheckNodeButton: React.FC<CheckNodeButtonProps> = ({
  completed,
  isActiveNow = false,
  ariaLabel,
  onToggle,
}) => {
  const [burstId, setBurstId] = useState<number | null>(null);
  const prevCompleted = useRef(completed);

  useEffect(() => {
    if (!prevCompleted.current && completed) {
      setBurstId(Date.now());
    }
    prevCompleted.current = completed;
  }, [completed]);

  return (
    <div className="check-node-wrapper">
      {/* Ongoing Radar Pulse Ring */}
      {isActiveNow && !completed && (
        <motion.span
          className="check-radar-ring"
          animate={{ scale: [1, 1.85], opacity: [0.55, 0] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeOut' }}
        />
      )}

      {/* Completion Shockwave & Radial Micro-Sparks */}
      <AnimatePresence>
        {burstId !== null && (
          <React.Fragment key={burstId}>
            <motion.span
              className="check-burst-ring"
              initial={{ scale: 0.7, opacity: 0.9 }}
              animate={{ scale: 2.25, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              onAnimationComplete={() => setBurstId(null)}
            />
            {SPARK_ANGLES.map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const tx = Math.cos(rad) * 26;
              const ty = Math.sin(rad) * 26;
              return (
                <motion.span
                  key={deg}
                  className="check-spark-dot"
                  initial={{ x: 0, y: 0, scale: 1, opacity: 0.95 }}
                  animate={{ x: tx, y: ty, scale: 0.2, opacity: 0 }}
                  transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                />
              );
            })}
          </React.Fragment>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileTap={{ scale: 0.84 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        className={`check-node-btn ${completed ? 'is-checked' : ''} ${isActiveNow && !completed ? 'is-active-now' : ''}`}
        onClick={onToggle}
        aria-label={ariaLabel}
      >
        <AnimatePresence mode="wait" initial={false}>
          {completed ? (
            <motion.svg
              key="checked-svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            >
              <motion.path
                d="M5 12.5L10 17.5L19.5 7.5"
                stroke="#07080c"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray={1}
                initial={{ strokeDashoffset: 1 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
              />
            </motion.svg>
          ) : (
            <motion.span
              key="unchecked-dot"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              className={`check-inner-dot ${isActiveNow ? 'active' : ''}`}
            />
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
};

interface GlassSheenSweepProps {
  triggerKey: number;
}

export const GlassSheenSweep: React.FC<GlassSheenSweepProps> = ({
  triggerKey,
}) => {
  if (triggerKey === 0) return null;
  return (
    <motion.div
      key={triggerKey}
      className="glass-sheen-sweep"
      initial={{ x: '-130%', opacity: 0.9 }}
      animate={{ x: '220%', opacity: 0 }}
      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
    />
  );
};
