import React from 'react';

export interface AmbientRipple {
  id: number;
  x: number;
  y: number;
}

interface FluidBackgroundProps {
  ripples?: AmbientRipple[];
  isActiveNow?: boolean;
  onRippleDone?: (id: number) => void;
}

export const FluidBackground: React.FC<FluidBackgroundProps> = ({
  ripples = [],
  isActiveNow = false,
  onRippleDone,
}) => {
  return (
    <div className="fluid-bg-root" aria-hidden="true">
      <div className="minimal-grid-layer" />

      <div
        className={`minimal-light-beam ${isActiveNow ? 'is-active-now' : ''}`}
      />

      <div className="ambient-ripples-layer">
        {ripples.map((r) => (
          <span
            key={r.id}
            className="ambient-ripple-ring"
            style={{
              left: `${r.x}%`,
              top: `${r.y}%`,
            }}
            onAnimationEnd={() => onRippleDone?.(r.id)}
          />
        ))}
      </div>

      <div className="minimal-vignette" />
      <div className="fluid-noise-overlay" />
    </div>
  );
};
