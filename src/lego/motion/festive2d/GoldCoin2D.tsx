import React from 'react';

export interface GoldCoin2DProps {
  /** Outer diameter in pixels */
  size?: number;
  /** Optional spin phase in radians (used to compute scaleX if `scaleX` is omitted) */
  spinPhase?: number;
  /** Direct horizontal scale override (0.2..1) for faux 3D spin */
  scaleX?: number;
  /** Primary coin face color */
  color?: string;
  /** Embossed outer rim / shadow color */
  rimColor?: string;
  /** Diagonal sheen highlight color */
  highlightColor?: string;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Optional wrapper style */
  style?: React.CSSProperties;
  /** Optional className */
  className?: string;
}

/**
 * GoldCoin2D
 * Pure stateless SVG embossed gold coin with diagonal sheen and center square hole.
 * Zero timeline hooks or GSAP — drive rotation strictly via `spinPhase` or `scaleX`.
 */
export const GoldCoin2D: React.FC<GoldCoin2DProps> = ({
  size = 42,
  spinPhase = 0,
  scaleX,
  color = '#F4DE6A',
  rimColor = '#DD6B20',
  highlightColor = '#FFFFFF',
  opacity = 1,
  style,
  className,
}) => {
  // Clamp minimum thickness so the coin stays visibly gleaming when edge-on
  const rawScaleX = scaleX !== undefined ? scaleX : Math.cos(spinPhase);
  const absScaleX = Math.max(0.22, Math.min(1, Math.abs(rawScaleX)));
  const rimShift = rawScaleX >= 0 ? 3.5 : -3.5;

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        pointerEvents: 'none',
        opacity,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          transform: `scaleX(${absScaleX.toFixed(3)})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Slight 3D coin thickness rim */}
        <circle cx={50 + rimShift} cy={51} r={42} fill={rimColor} />

        {/* Main coin face */}
        <circle cx={50} cy={50} r={42} fill={color} stroke="#FF7600" strokeWidth={4} />

        {/* Inner embossed ring */}
        <circle cx={50} cy={50} r={32} stroke={rimColor} strokeWidth={2.5} opacity={0.65} />

        {/* Diagonal specular sheen */}
        <path
          d="M 27 28 L 40 20 L 76 68 L 63 77 Z"
          fill={highlightColor}
          opacity={0.42}
        />
        <path
          d="M 19 42 L 26 36 L 62 82 L 54 86 Z"
          fill={highlightColor}
          opacity={0.22}
        />

        {/* Classic square coin center */}
        <rect
          x={38}
          y={38}
          width={24}
          height={24}
          rx={3}
          fill="#FFF5EE"
          stroke={rimColor}
          strokeWidth={3.2}
        />
        <rect
          x={42}
          y={42}
          width={16}
          height={16}
          rx={1.5}
          fill="#FFD2BB"
          opacity={0.6}
        />
      </svg>
    </div>
  );
};

export default GoldCoin2D;
