import React from 'react';

export interface ApricotBlossom2DProps {
  /** Outer diameter in pixels */
  size?: number;
  /** Bloom progress from 0 (tight bud) to 1 (full 5-petal blossom) */
  bloomProgress?: number;
  /** Rotation angle in degrees */
  rotationDeg?: number;
  /** Petal fill color */
  petalColor?: string;
  /** Petal outer outline / shading color */
  petalEdgeColor?: string;
  /** Center disc color */
  centerColor?: string;
  /** Stamen dot color */
  stamenColor?: string;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Optional wrapper style */
  style?: React.CSSProperties;
  /** Optional className */
  className?: string;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const PETAL_ANGLES = [0, 72, 144, 216, 288] as const;
const STAMEN_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/**
 * ApricotBlossom2D
 * Pure stateless SVG 5-petal apricot blossom (hoa mai) with dotted stamens.
 * Zero timeline hooks or GSAP — drive blooming strictly via `bloomProgress` (0..1).
 */
export const ApricotBlossom2D: React.FC<ApricotBlossom2DProps> = ({
  size = 64,
  bloomProgress = 1,
  rotationDeg = 0,
  petalColor = '#F4DE6A',
  petalEdgeColor = '#DD6B20',
  centerColor = '#FF7600',
  stamenColor = '#E53E3E',
  opacity = 1,
  style,
  className,
}) => {
  const b = Math.max(0, bloomProgress);
  const bClamped = clamp01(b);
  const petalScale = 0.22 + b * 0.78;
  const stamenOpacity = clamp01((bClamped - 0.35) / 0.5);
  const budOpacity = 1 - clamp01(bClamped * 1.4);

  // Subtle opening twist as petals unfold
  const totalRot = rotationDeg + (1 - bClamped) * -28;

  if (b <= 0.005) {
    return null;
  }

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        pointerEvents: 'none',
        opacity: opacity * Math.min(1, b * 2.2),
        transform: `rotate(${totalRot.toFixed(2)}deg)`,
        transformOrigin: 'center center',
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
        {/* 5 rounded petals */}
        <g
          transform={`translate(50 50) scale(${petalScale.toFixed(3)}) translate(-50 -50)`}
        >
          {PETAL_ANGLES.map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <path
                d="M 50 48 C 36 38, 34 15, 50 11 C 66 15, 64 38, 50 48 Z"
                fill={petalColor}
                stroke={petalEdgeColor}
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
              {/* Soft inner petal highlight */}
              <path
                d="M 50 41 C 43 34, 42 20, 50 16 C 58 20, 57 34, 50 41 Z"
                fill="#FFF8D6"
                opacity={0.55}
              />
            </g>
          ))}
        </g>

        {/* Tight bud cap while blooming begins */}
        {budOpacity > 0.02 ? (
          <circle
            cx={50}
            cy={50}
            r={12}
            fill={petalColor}
            stroke={petalEdgeColor}
            strokeWidth={2}
            opacity={budOpacity}
          />
        ) : null}

        {/* Dotted stamens */}
        <g opacity={stamenOpacity}>
          {STAMEN_ANGLES.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const rLen = idx % 2 === 0 ? 18 : 14.5;
            const x2 = 50 + Math.cos(rad) * rLen;
            const y2 = 50 + Math.sin(rad) * rLen;
            return (
              <g key={deg}>
                <line
                  x1={50}
                  y1={50}
                  x2={x2.toFixed(2)}
                  y2={y2.toFixed(2)}
                  stroke={petalEdgeColor}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                />
                <circle
                  cx={x2.toFixed(2)}
                  cy={y2.toFixed(2)}
                  r={idx % 2 === 0 ? 2.7 : 2.2}
                  fill={idx % 2 === 0 ? stamenColor : centerColor}
                />
              </g>
            );
          })}
          <circle cx={50} cy={50} r={8.5} fill={centerColor} stroke="#FFFFFF" strokeWidth={1.8} />
          <circle cx={47.5} cy={47.5} r={2.4} fill="#FFFFFF" opacity={0.65} />
        </g>
      </svg>
    </div>
  );
};

export default ApricotBlossom2D;
