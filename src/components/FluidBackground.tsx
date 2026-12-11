import React from 'react';
import { motion } from 'framer-motion';

export interface AmbientRipple {
  id: number;
  x: number;
  y: number;
}

interface FluidBackgroundProps {
  ripples?: AmbientRipple[];
  isActiveNow?: boolean;
}

export const FluidBackground: React.FC<FluidBackgroundProps> = ({
  ripples = [],
  isActiveNow = false,
}) => {
  return (
    <div className="fluid-bg-root" aria-hidden="true">
      <div className="minimal-grid-layer" />

      <motion.div
        className="minimal-light-beam"
        animate={{
          opacity: isActiveNow ? [0.32, 0.52, 0.32] : [0.2, 0.34, 0.2],
          scale: [1, 1.06, 1],
          rotate: [-2, 2, -2],
        }}
        transition={{
          duration: 11,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      <div className="ambient-ripples-layer">
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            className="ambient-ripple-ring"
            style={{
              left: `${r.x}%`,
              top: `${r.y}%`,
            }}
            initial={{ width: 24, height: 24, opacity: 0.42 }}
            animate={{ width: 540, height: 540, opacity: 0 }}
            transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
      </div>

      <div className="minimal-vignette" />
      <div className="fluid-noise-overlay" />
    </div>
  );
};
