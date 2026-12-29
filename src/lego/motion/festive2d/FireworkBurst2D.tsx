import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

export interface FireworkBurst2DProps {
  /** Outer diameter in pixels */
  size?: number;
  /** Primary ray color */
  color?: string;
  /** Accent dot color */
  secondaryColor?: string;
  /** Number of radiating rays */
  rayCount?: number;
  /** Loop cycle length in frames */
  periodFrames?: number;
  /** Frame delay offset */
  delayFrames?: number;
  /** Repeat burst periodically (default: true). Set false for one-shot impact bursts. */
  loop?: boolean;
  /** Optional wrapper style */
  style?: React.CSSProperties;
  /** Optional className */
  className?: string;
}

/**
 * FireworkBurst2D
 * Pure SVG radial firework burst with straight rays and outer dots.
 */
export const FireworkBurst2D: React.FC<FireworkBurst2DProps> = ({
  size = 160,
  color = '#FF7600',
  secondaryColor = '#F4DE6A',
  rayCount = 12,
  periodFrames = 60,
  delayFrames = 0,
  loop = true,
  style,
  className,
}) => {
  const frame = useCurrentFrame();
  const localFrame = frame - delayFrames;
  if (localFrame < 0) {
    return null;
  }
  if (!loop && localFrame >= periodFrames) {
    return null;
  }

  const p = loop ? (localFrame % periodFrames) / periodFrames : localFrame / periodFrames;

  const rStart = interpolate(p, [0, 0.45, 1], [6, 18, 30], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rEnd = interpolate(p, [0, 0.55, 1], [10, 38, 44], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const dotRadius = interpolate(p, [0, 0.3, 0.7, 1], [1.2, 3.4, 2.8, 0.5], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(p, [0, 0.12, 0.62, 1], [0, 1, 0.9, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const dotOrbit = interpolate(p, [0, 0.85, 1], [14, 46, 48], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const rays = Array.from({ length: rayCount }, (_, i) => i);

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        pointerEvents: 'none',
        opacity,
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {rays.map((i) => {
          const angle = (i * Math.PI * 2) / rayCount;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const x1 = 50 + cos * rStart;
          const y1 = 50 + sin * rStart;
          const x2 = 50 + cos * rEnd;
          const y2 = 50 + sin * rEnd;

          const altAngle = angle + Math.PI / rayCount;
          const dx = 50 + Math.cos(altAngle) * dotOrbit;
          const dy = 50 + Math.sin(altAngle) * dotOrbit;

          return (
            <g key={i}>
              <line
                x1={x1.toFixed(2)}
                y1={y1.toFixed(2)}
                x2={x2.toFixed(2)}
                y2={y2.toFixed(2)}
                stroke={i % 2 === 0 ? color : secondaryColor}
                strokeWidth={i % 2 === 0 ? 3.2 : 2.2}
                strokeLinecap="round"
              />
              <circle
                cx={dx.toFixed(2)}
                cy={dy.toFixed(2)}
                r={dotRadius.toFixed(2)}
                fill={i % 2 === 0 ? secondaryColor : color}
              />
            </g>
          );
        })}
        <circle cx="50" cy="50" r={interpolate(p, [0, 0.25, 1], [5, 2.5, 0])} fill="#FFFFFF" />
      </svg>
    </div>
  );
};

export default FireworkBurst2D;
