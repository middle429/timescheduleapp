import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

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
      {isActiveNow && !completed && <span className="check-radar-ring" />}

      {burstId !== null && (
        <React.Fragment key={burstId}>
          <span
            className="check-burst-ring"
            onAnimationEnd={() => setBurstId(null)}
          />
          {SPARK_ANGLES.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const tx = Math.cos(rad) * 26;
            const ty = Math.sin(rad) * 26;
            return (
              <motion.span
                key={deg}
                className="check-spark-dot"
                initial={{ x: 0, y: 0, scale: 0.9, opacity: 0.92 }}
                animate={{ x: tx, y: ty, scale: 0.2, opacity: 0 }}
                transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
              />
            );
          })}
        </React.Fragment>
      )}

      <motion.button
        type="button"
        whileTap={{ scale: 0.84 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
        className={`check-node-btn ${completed ? 'is-checked' : ''} ${isActiveNow && !completed ? 'is-active-now' : ''}`}
        onClick={onToggle}
        aria-label={ariaLabel}
      >
        {completed ? (
          <motion.svg
            key="checked-svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
          >
            <motion.path
              d="M5 12.5L10 17.5L19.5 7.5"
              stroke="var(--accent-ink)"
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
          <span className={`check-inner-dot ${isActiveNow ? 'active' : ''}`} />
        )}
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
  return <div key={triggerKey} className="glass-sheen-sweep" />;
};
