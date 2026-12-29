import React from 'react';
import { DEFAULT_BANNER_THEME, type BannerThemeTokens } from './types';

export interface PillFrameContainerProps {
  /** Horizontal expansion factor (0..1+) */
  frameScaleX: number;
  /** Container opacity (0..1) */
  frameOpacity: number;
  /** Light sweep horizontal position in percent (-40..140) */
  lightSweepX: number;
  /** Normalized chasing phase (0..1) for left >> and right << chevrons */
  chevronPhase: number;
  /** Width of the outer frame in px */
  width?: number;
  /** Minimum height of the outer frame in px */
  minHeight?: number;
  theme?: BannerThemeTokens;
  children?: React.ReactNode;
}

const CHEVRON_INDICES = [0, 1] as const;

/**
 * Computes deterministic chasing pulse intensity (0.35..1.0) for chevron step `idx`
 * moving inward toward the center pill.
 */
function chevronPulse(phase: number, idx: number): number {
  const normalized = ((phase % 1) + 1) % 1;
  // Two-step inward wave: outer chevron peaks first, inner chevron peaks 0.35 cycle later
  const offset = idx * 0.35;
  const dist = Math.abs(((normalized - offset + 1.5) % 1) - 0.5); // 0 at peak, 0.5 at trough
  const wave = Math.max(0, Math.cos(dist * Math.PI * 2));
  return 0.42 + 0.58 * wave;
}

const ChevronCluster: React.FC<{
  side: 'left' | 'right';
  phase: number;
  color: string;
  highlight: string;
}> = ({ side, phase, color, highlight }) => {
  const isLeft = side === 'left';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        width: 66,
        flexShrink: 0,
      }}
    >
      {CHEVRON_INDICES.map((i) => {
        // Outer chevron is index 0 on left, index 1 on right
        const waveIdx = isLeft ? i : CHEVRON_INDICES.length - 1 - i;
        const intensity = chevronPulse(phase, waveIdx);
        const scale = 0.94 + intensity * 0.1;

        return (
          <svg
            key={i}
            width="30"
            height="58"
            viewBox="0 0 30 58"
            style={{
              opacity: intensity,
              transform: `scale(${scale.toFixed(3)})`,
              filter: `drop-shadow(0 2px 4px rgba(120, 30, 0, 0.35))`,
              overflow: 'visible',
            }}
          >
            {isLeft ? (
              <>
                <path
                  d="M4 6 L24 29 L4 52 L12 52 L29 29 L12 6 Z"
                  fill={highlight}
                  transform="translate(2, 2)"
                  opacity={0.7}
                />
                <path
                  d="M3 5 L23 29 L3 53 L11 53 L28 29 L11 5 Z"
                  fill={color}
                  stroke={highlight}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                <path
                  d="M26 6 L6 29 L26 52 L18 52 L1 29 L18 6 Z"
                  fill={highlight}
                  transform="translate(-2, 2)"
                  opacity={0.7}
                />
                <path
                  d="M27 5 L7 29 L27 53 L19 53 L2 29 L19 5 Z"
                  fill={color}
                  stroke={highlight}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              </>
            )}
          </svg>
        );
      })}
    </div>
  );
};

/**
 * Layer 2 — PillFrameContainer (Stateless Visual Primitive)
 * Multi-layer retail banner frame:
 * - Outer glossy rounded rectangle with 3D bottom lip & corner electric lightning bolts
 * - Inward chasing >> << chevrons flanking left & right
 * - High-contrast recessed inner pill core with bright rim
 * - Diagonal light sweep across the frame surface
 */
export const PillFrameContainer: React.FC<PillFrameContainerProps> = ({
  frameScaleX,
  frameOpacity,
  lightSweepX,
  chevronPhase,
  width = 776,
  minHeight = 208,
  theme = DEFAULT_BANNER_THEME,
  children,
}) => {
  const sweepVisible = lightSweepX > -38 && lightSweepX < 138;
  const isShort = minHeight < 170;

  return (
    <div
      style={{
        position: 'relative',
        width,
        minHeight,
        opacity: frameOpacity,
        transform: `scaleX(${Math.max(0.001, frameScaleX).toFixed(4)})`,
        transformOrigin: 'center center',
        boxSizing: 'border-box',
      }}
    >
      {/* Outer glossy rounded frame with 2.5D extrusion lip */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          minHeight,
          borderRadius: 26,
          background: `linear-gradient(180deg, ${theme.outerFrameStart} 0%, ${theme.outerFrameEnd} 100%)`,
          border: `3.5px solid ${theme.outerFrameBorder}`,
          boxShadow: [
            `0 10px 0 ${theme.outerFrameShadow}`,
            '0 22px 42px rgba(72, 22, 0, 0.28)',
            'inset 0 4px 0 rgba(255, 255, 255, 0.78)',
            'inset 0 -4px 10px rgba(180, 70, 0, 0.35)',
          ].join(', '),
          padding: isShort ? '10px 12px 12px' : '16px 14px 18px',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          overflow: 'hidden',
        }}
      >
        {/* Top-left electric lightning bolt accent */}
        <svg
          width="116"
          height="52"
          viewBox="0 0 116 52"
          style={{
            position: 'absolute',
            top: 2,
            left: 2,
            pointerEvents: 'none',
            zIndex: 4,
            filter: `drop-shadow(0 0 6px ${theme.lightningColor})`,
          }}
        >
          <path
            d="M0 30 L28 19 L40 26 L68 12 L84 18 L108 4"
            fill="none"
            stroke={theme.lightningColor}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.95}
          />
          <path
            d="M12 42 L34 31 L46 35 L64 25"
            fill="none"
            stroke={theme.lightningColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.65}
          />
        </svg>

        {/* Bottom-right electric lightning bolt accent */}
        <svg
          width="116"
          height="52"
          viewBox="0 0 116 52"
          style={{
            position: 'absolute',
            bottom: 2,
            right: 2,
            pointerEvents: 'none',
            zIndex: 4,
            filter: `drop-shadow(0 0 6px ${theme.lightningColor})`,
          }}
        >
          <path
            d="M116 20 L86 32 L74 25 L48 39 L30 34 L8 48"
            fill="none"
            stroke={theme.lightningColor}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.95}
          />
          <path
            d="M104 10 L82 21 L70 17 L52 27"
            fill="none"
            stroke={theme.lightningColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.65}
          />
        </svg>

        {/* Left inward chevrons >> */}
        <div style={{ position: 'relative', zIndex: 3 }}>
          <ChevronCluster
            side="left"
            phase={chevronPhase}
            color={theme.chevronColor}
            highlight={theme.chevronHighlight}
          />
        </div>

        {/* Recessed high-contrast inner pill core */}
        <div
          style={{
            position: 'relative',
            flex: 1,
            minHeight: Math.max(96, minHeight - (isShort ? 26 : 36)),
            borderRadius: 999,
            background: `radial-gradient(ellipse 85% 75% at 50% 35%, ${theme.pillCoreStart} 0%, ${theme.pillCoreEnd} 100%)`,
            border: `3.5px solid ${theme.pillCoreBorder}`,
            boxShadow: [
              'inset 0 8px 18px rgba(45, 5, 0, 0.52)',
              'inset 0 -6px 14px rgba(255, 190, 90, 0.24)',
              '0 2px 10px rgba(255, 245, 190, 0.45)',
            ].join(', '),
            padding: isShort ? '10px 26px 16px' : '16px 34px 30px',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2,
          }}
        >
          {/* Subtle inner glossy arc highlight along top of pill */}
          <div
            style={{
              position: 'absolute',
              top: 6,
              left: '14%',
              right: '14%',
              height: 22,
              borderRadius: 999,
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 100%)',
              pointerEvents: 'none',
            }}
          />

          {children}
        </div>

        {/* Right inward chevrons << */}
        <div style={{ position: 'relative', zIndex: 3 }}>
          <ChevronCluster
            side="right"
            phase={chevronPhase}
            color={theme.chevronColor}
            highlight={theme.chevronHighlight}
          />
        </div>

        {/* Diagonal glossy light sweep across frame surface */}
        {sweepVisible ? (
          <div
            style={{
              position: 'absolute',
              top: -40,
              bottom: -40,
              left: `${lightSweepX.toFixed(2)}%`,
              width: 130,
              background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${theme.lightSweepColor} 50%, rgba(255,255,255,0) 100%)`,
              transform: 'skewX(-24deg)',
              opacity: 0.52,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
              zIndex: 5,
            }}
          />
        ) : null}
      </div>
    </div>
  );
};
