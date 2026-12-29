import React from 'react';

export interface RedEnvelope2DProps {
  /** Rendered width in pixels (aspect ratio ~ 1 : 1.55 including hanging cord) */
  width?: number;
  /** Gentle sway rotation angle in degrees around the top hanging knot */
  swayDeg?: number;
  /** Uniform scale multiplier */
  scale?: number;
  /** Main envelope body color */
  bodyColor?: string;
  /** Gold flap / border color */
  flapColor?: string;
  /** Coin & knot accent color */
  accentColor?: string;
  /** Hanging cord color */
  cordColor?: string;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Optional wrapper style */
  style?: React.CSSProperties;
  /** Optional className */
  className?: string;
}

/**
 * RedEnvelope2D
 * Pure stateless SVG Lunar New Year lucky red envelope (bao lì xì) with gold flap,
 * coin emblem, and hanging cord/tassel. Zero timeline hooks or GSAP.
 */
export const RedEnvelope2D: React.FC<RedEnvelope2DProps> = ({
  width = 62,
  swayDeg = 0,
  scale = 1,
  bodyColor = '#E53E3E',
  flapColor = '#DD6B20',
  accentColor = '#F4DE6A',
  cordColor = '#FF7600',
  opacity = 1,
  style,
  className,
}) => {
  const height = Math.round(width * 1.55);

  return (
    <div
      className={className}
      style={{
        width,
        height,
        pointerEvents: 'none',
        opacity,
        transform: `rotate(${swayDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
        transformOrigin: '50% 4%',
        ...style,
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 80 124"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Hanging cord & top knot */}
        <line x1={40} y1={2} x2={40} y2={24} stroke={cordColor} strokeWidth={3} strokeLinecap="round" />
        <circle cx={40} cy={4} r={3.5} fill={accentColor} stroke={cordColor} strokeWidth={1.5} />

        {/* Envelope body */}
        <rect
          x={10}
          y={22}
          width={60}
          height={82}
          rx={8}
          fill={bodyColor}
          stroke={accentColor}
          strokeWidth={2.8}
        />

        {/* Subtle inner decorative frame */}
        <rect
          x={16}
          y={28}
          width={48}
          height={70}
          rx={4}
          stroke={accentColor}
          strokeWidth={1.2}
          opacity={0.55}
        />

        {/* Gold curved top flap */}
        <path
          d="M 10 29 C 10 24.5, 13.5 22, 18 22 L 62 22 C 66.5 22, 70 24.5, 70 29 L 70 36 C 58 50, 22 50, 10 36 Z"
          fill={flapColor}
          stroke={accentColor}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />

        {/* Center lucky coin emblem */}
        <circle cx={40} cy={61} r={14} fill={accentColor} stroke="#FFFFFF" strokeWidth={1.6} />
        <circle cx={40} cy={61} r={10.5} fill="none" stroke={flapColor} strokeWidth={1.5} />
        <rect
          x={35.5}
          y={56.5}
          width={9}
          height={9}
          rx={1.2}
          fill={bodyColor}
          stroke={flapColor}
          strokeWidth={1.2}
        />

        {/* Bottom tassel */}
        <line x1={40} y1={104} x2={40} y2={112} stroke={accentColor} strokeWidth={2.6} strokeLinecap="round" />
        <path d="M 35 120 L 40 110 L 45 120" stroke={cordColor} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <line x1={40} y1={110} x2={40} y2={122} stroke={accentColor} strokeWidth={2.4} strokeLinecap="round" />
      </svg>
    </div>
  );
};

export default RedEnvelope2D;
