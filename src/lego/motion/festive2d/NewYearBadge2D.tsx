import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

export interface NewYearBadge2DProps {
  /** Short festive label */
  label?: string;
  /** Primary body color */
  bgColor?: string;
  /** Text color */
  textColor?: string;
  /** Accent trim / tassel color */
  accentColor?: string;
  /** Component width in pixels */
  width?: number;
  /** Frame delay for pop-in */
  delayFrames?: number;
  /** Style variant: rounded lantern or festive hanging tag */
  variant?: 'lantern' | 'tag';
  /** Optional wrapper style */
  style?: React.CSSProperties;
}

/**
 * NewYearBadge2D
 * Pure SVG 2D rounded New Year lantern or festive tag with gentle sway.
 */
export const NewYearBadge2D: React.FC<NewYearBadge2DProps> = ({
  label = '2026',
  bgColor = '#E53E3E',
  textColor = '#FFFFFF',
  accentColor = '#F4DE6A',
  width = 110,
  delayFrames = 0,
  variant = 'lantern',
  style,
}) => {
  const frame = useCurrentFrame();
  const t = Math.max(0, frame - delayFrames);

  const scale = interpolate(t, [0, 8, 14], [0.5, 1.08, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(t, [0, 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sway = Math.sin(t * 0.085) * 4.5;

  const height = variant === 'lantern' ? Math.round(width * 1.32) : Math.round(width * 0.62);

  return (
    <div
      style={{
        width,
        height,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transformOrigin: 'top center',
        transform: `rotate(${sway.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
        opacity,
        pointerEvents: 'none',
        ...style,
      }}
    >
      {variant === 'lantern' ? (
        <svg
          width={width}
          height={height}
          viewBox="0 0 110 145"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Hanging cord */}
          <line x1="55" y1="0" x2="55" y2="20" stroke={accentColor} strokeWidth="3.5" strokeLinecap="round" />
          {/* Top cap */}
          <rect x="34" y="18" width="42" height="10" rx="5" fill={accentColor} />
          {/* Lantern body */}
          <rect x="14" y="26" width="82" height="72" rx="34" fill={bgColor} stroke={accentColor} strokeWidth="3.5" />
          {/* Inner ribs */}
          <ellipse cx="55" cy="62" rx="22" ry="34" stroke={accentColor} strokeOpacity="0.45" strokeWidth="2" />
          {/* Bottom cap */}
          <rect x="34" y="96" width="42" height="10" rx="5" fill={accentColor} />
          {/* Tassels */}
          <line x1="45" y1="106" x2="42" y2="136" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
          <line x1="55" y1="106" x2="55" y2="142" stroke={bgColor} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="65" y1="106" x2="68" y2="136" stroke={accentColor} strokeWidth="3" strokeLinecap="round" />
          {/* Label */}
          <text
            x="55"
            y="69"
            textAnchor="middle"
            fill={textColor}
            fontFamily="Inter, Helvetica Neue, Arial, sans-serif"
            fontSize="21"
            fontWeight="800"
            letterSpacing="0.5"
          >
            {label}
          </text>
        </svg>
      ) : (
        <svg
          width={width}
          height={height}
          viewBox="0 0 180 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="4" y="12" width="172" height="88" rx="44" fill={bgColor} stroke={accentColor} strokeWidth="5" />
          <circle cx="30" cy="56" r="7" fill={accentColor} />
          <circle cx="150" cy="56" r="7" fill={accentColor} />
          <text
            x="90"
            y="65"
            textAnchor="middle"
            fill={textColor}
            fontFamily="Inter, Helvetica Neue, Arial, sans-serif"
            fontSize="26"
            fontWeight="800"
          >
            {label}
          </text>
        </svg>
      )}
    </div>
  );
};

export default NewYearBadge2D;
