import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

export interface SparkleStar2DProps {
  /** Star diameter in pixels */
  size?: number;
  /** Fill color */
  color?: string;
  /** Degrees per frame rotation speed */
  rotationSpeed?: number;
  /** Pulse cycle length in frames */
  periodFrames?: number;
  /** Start offset in frames */
  delayFrames?: number;
  /** Minimum scale during pulse */
  minScale?: number;
  /** Maximum scale during pulse */
  maxScale?: number;
  /** Optional wrapper style */
  style?: React.CSSProperties;
  /** Optional className */
  className?: string;
}

/**
 * SparkleStar2D
 * Pure SVG 4-point New Year sparkle star with deterministic rotation and pulse.
 */
export const SparkleStar2D: React.FC<SparkleStar2DProps> = ({
  size = 48,
  color = '#FF7600',
  rotationSpeed = 1.2,
  periodFrames = 48,
  delayFrames = 0,
  minScale = 0.65,
  maxScale = 1.15,
  style,
  className,
}) => {
  const frame = useCurrentFrame();
  const t = frame - delayFrames;
  const phase = (Math.max(0, t) % periodFrames) / periodFrames;
  const wave = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  const scale = interpolate(wave, [0, 1], [minScale, maxScale]);
  const opacity = interpolate(wave, [0, 1], [0.45, 1]);
  const rotate = t * rotationSpeed;

  const enterOpacity = interpolate(frame, [delayFrames, delayFrames + 10], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity: opacity * enterOpacity,
        transform: `rotate(${rotate.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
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
        <path
          d="M50 4 C54 34, 66 46, 96 50 C66 54, 54 66, 50 96 C46 66, 34 54, 4 50 C34 46, 46 34, 50 4 Z"
          fill={color}
        />
        <circle cx="50" cy="50" r="6" fill="#FFFFFF" fillOpacity={0.75} />
      </svg>
    </div>
  );
};

export default SparkleStar2D;
