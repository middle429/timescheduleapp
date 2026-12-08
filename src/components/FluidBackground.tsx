import React from 'react';
import { motion } from 'framer-motion';
import { ColorPalette } from '../types';

interface FluidBackgroundProps {
  palette: ColorPalette;
  pulseBoost?: boolean;
}

export const FluidBackground: React.FC<FluidBackgroundProps> = ({
  palette,
  pulseBoost = false,
}) => {
  return (
    <div className="fluid-bg-root" aria-hidden="true">
      {/* Deep ambient radial wash that shifts with active theme */}
      <motion.div
        className="fluid-ambient-wash"
        animate={{
          background: `radial-gradient(circle at 22% 20%, ${palette.primary}24 0%, transparent 58%), radial-gradient(circle at 80% 72%, ${palette.secondary}26 0%, transparent 62%)`,
        }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />

      {/* SVG Gooey Filter + Organic Bioluminescent Metaballs */}
      <svg
        className="fluid-gooey-svg"
        viewBox="0 0 420 860"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <filter id="gooey-metaball-filter" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="28" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="
                1 0 0 0 0
                0 1 0 0 0
                0 0 1 0 0
                0 0 0 23 -9"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
        </defs>

        <g filter="url(#gooey-metaball-filter)" opacity={pulseBoost ? 0.56 : 0.44}>
          <motion.circle
            r={105}
            animate={{
              fill: palette.primary,
              cx: [95, 165, 115, 95],
              cy: [165, 235, 310, 165],
              scale: pulseBoost ? [1, 1.14, 0.96, 1] : [1, 1.07, 0.95, 1],
            }}
            transition={{
              fill: { duration: 0.75, ease: 'easeInOut' },
              cx: { duration: 15, repeat: Infinity, ease: 'easeInOut' },
              cy: { duration: 17, repeat: Infinity, ease: 'easeInOut' },
              scale: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
            }}
          />

          <motion.circle
            r={92}
            animate={{
              fill: palette.secondary,
              cx: [220, 145, 255, 220],
              cy: [255, 195, 340, 255],
              scale: [0.95, 1.12, 1.02, 0.95],
            }}
            transition={{
              fill: { duration: 0.75, ease: 'easeInOut' },
              cx: { duration: 13, repeat: Infinity, ease: 'easeInOut' },
              cy: { duration: 16, repeat: Infinity, ease: 'easeInOut' },
              scale: { duration: 11, repeat: Infinity, ease: 'easeInOut' },
            }}
          />

          <motion.circle
            r={112}
            animate={{
              fill: palette.secondary,
              cx: [305, 235, 325, 305],
              cy: [610, 520, 675, 610],
              scale: [1.04, 0.92, 1.1, 1.04],
            }}
            transition={{
              fill: { duration: 0.85, ease: 'easeInOut' },
              cx: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
              cy: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
              scale: { duration: 12, repeat: Infinity, ease: 'easeInOut' },
            }}
          />

          <motion.circle
            r={78}
            animate={{
              fill: palette.primary,
              cx: [240, 310, 195, 240],
              cy: [555, 635, 490, 555],
            }}
            transition={{
              fill: { duration: 0.85, ease: 'easeInOut' },
              cx: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
              cy: { duration: 19, repeat: Infinity, ease: 'easeInOut' },
            }}
          />
        </g>
      </svg>

      {/* Soft atmospheric diffusion layer over the gooey blobs */}
      <div className="fluid-diffusion-veil" />

      {/* Micro noise grain overlay */}
      <div className="fluid-noise-overlay" />
    </div>
  );
};
