import React from 'react';
import { DEFAULT_BANNER_THEME, type BannerThemeTokens } from './types';

export interface BreakoutPercentTagProps {
  /** Breakout progress (0 = tucked behind frame, 1 = fully popped out; supports spring overshoot) */
  breakoutProgress: number;
  /** Multiplier for breakout offset (use < 1 for compact_feed safe ratios) */
  spreadFactor?: number;
  /** Optional custom symbol/label on the tags (default "%") */
  label?: string;
  theme?: BannerThemeTokens;
}

/**
 * Layer 4a — BreakoutPercentTag (Stateless Visual Primitive)
 * Pair of tilted (±12deg) 3D glossy "%" tags bursting past the top-left and bottom-right
 * edges of PillFrameContainer without obscuring the central headline/number.
 */
export const BreakoutPercentTag: React.FC<BreakoutPercentTagProps> = ({
  breakoutProgress,
  spreadFactor = 1,
  label = '%',
  theme = DEFAULT_BANNER_THEME,
}) => {
  const clampedOpacity = Math.max(0, Math.min(1, breakoutProgress * 2.2));
  const scale = Math.max(0.001, 0.45 + 0.55 * breakoutProgress);

  // Left tag pops up-left from top-left inner rim; right tag pops down-right from bottom-right rim
  const leftX = -32 * spreadFactor * breakoutProgress;
  const leftY = -36 * spreadFactor * breakoutProgress;
  const rightX = 32 * spreadFactor * breakoutProgress;
  const rightY = 26 * spreadFactor * breakoutProgress;

  const baseCardStyle: React.CSSProperties = {
    position: 'absolute',
    width: 82,
    height: 92,
    borderRadius: 18,
    background: `linear-gradient(155deg, ${theme.percentTagStart} 0%, ${theme.percentTagEnd} 100%)`,
    border: `3px solid ${theme.percentTagBorder}`,
    boxShadow: [
      `0 7px 0 ${theme.percentTagShadow}`,
      '0 14px 24px rgba(80, 24, 0, 0.28)',
      'inset 0 3px 0 rgba(255, 255, 255, 0.85)',
    ].join(', '),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: theme.fontFamily,
    userSelect: 'none',
    pointerEvents: 'none',
  };

  const symbolStyle: React.CSSProperties = {
    fontSize: label.length > 1 ? 34 : 50,
    fontWeight: 900,
    lineHeight: 1,
    color: theme.percentTagText,
    textShadow: '0 2px 0 rgba(255, 255, 255, 0.72)',
    letterSpacing: -1,
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
      }}
    >
      {/* Top-Left Breakout Tag (-12deg) */}
      <div
        style={{
          ...baseCardStyle,
          top: -8,
          left: 72,
          opacity: clampedOpacity,
          transform: `translate(${leftX.toFixed(1)}px, ${leftY.toFixed(1)}px) rotate(-12deg) scale(${scale.toFixed(4)})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Subtle inner decorative pinhole dot */}
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: '50%',
            width: 8,
            height: 8,
            borderRadius: 999,
            backgroundColor: theme.percentTagBorder,
            transform: 'translateX(-50%)',
            opacity: 0.9,
          }}
        />
        <span style={symbolStyle}>{label}</span>
      </div>

      {/* Bottom-Right Breakout Tag (+12deg) */}
      <div
        style={{
          ...baseCardStyle,
          bottom: -2,
          right: 72,
          width: 78,
          height: 86,
          opacity: clampedOpacity,
          transform: `translate(${rightX.toFixed(1)}px, ${rightY.toFixed(1)}px) rotate(12deg) scale(${scale.toFixed(4)})`,
          transformOrigin: 'center center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: '50%',
            width: 8,
            height: 8,
            borderRadius: 999,
            backgroundColor: theme.percentTagBorder,
            transform: 'translateX(-50%)',
            opacity: 0.9,
          }}
        />
        <span style={{ ...symbolStyle, fontSize: label.length > 1 ? 32 : 46 }}>{label}</span>
      </div>
    </div>
  );
};
