import React from 'react';
import { DEFAULT_BANNER_THEME, type BannerThemeTokens } from './types';

export interface FloatingOrbitBadgesProps {
  /** Continuous deterministic phase in radians for sinusoidal floating drift */
  orbitPhase: number;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Bounding width in px (badges stay strictly inside this width) */
  width?: number;
  /** Bounding height in px */
  height?: number;
  /** Amplitude multiplier (reduced in compact_feed for tight aspect ratios) */
  spreadFactor?: number;
  theme?: BannerThemeTokens;
}

interface OrbitItemConfig {
  kind: 'coin' | 'sparkle' | 'orb';
  /** Normalized X anchor (0..1) within container width */
  nx: number;
  /** Normalized Y anchor (0..1) within container height */
  ny: number;
  size: number;
  ampX: number;
  ampY: number;
  phaseOffset: number;
  speedMul: number;
}

const ORBIT_ITEMS: readonly OrbitItemConfig[] = [
  // Left glossy 3D star-coin
  { kind: 'coin', nx: 0.045, ny: 0.24, size: 42, ampX: 4, ampY: 8, phaseOffset: 0.0, speedMul: 1.0 },
  // Right glossy 3D star-coin
  { kind: 'coin', nx: 0.955, ny: 0.68, size: 40, ampX: 4, ampY: 8, phaseOffset: 2.1, speedMul: 1.05 },
  // Sparkling 4-point stars around the outer rim
  { kind: 'sparkle', nx: 0.16, ny: 0.06, size: 28, ampX: 3, ampY: 6, phaseOffset: 0.9, speedMul: 1.3 },
  { kind: 'sparkle', nx: 0.86, ny: 0.08, size: 30, ampX: 3, ampY: 6, phaseOffset: 3.1, speedMul: 1.2 },
  { kind: 'sparkle', nx: 0.09, ny: 0.86, size: 24, ampX: 3, ampY: 5, phaseOffset: 4.4, speedMul: 1.35 },
  // Glowing floating orbs
  { kind: 'orb', nx: 0.92, ny: 0.22, size: 14, ampX: 4, ampY: 7, phaseOffset: 1.7, speedMul: 1.15 },
  { kind: 'orb', nx: 0.06, ny: 0.62, size: 12, ampX: 3, ampY: 6, phaseOffset: 5.0, speedMul: 1.25 },
  { kind: 'orb', nx: 0.81, ny: 0.90, size: 15, ampX: 4, ampY: 5, phaseOffset: 2.8, speedMul: 1.1 },
];

/**
 * Layer 5 — FloatingOrbitBadges (Stateless Visual Primitive)
 * Star-coins, 4-point sparkles, and glowing orbs drifting with phase-offset sine motion
 * around the outer banner edge while staying strictly within `width`.
 */
export const FloatingOrbitBadges: React.FC<FloatingOrbitBadgesProps> = ({
  orbitPhase,
  opacity = 1,
  width = 880,
  height = 320,
  spreadFactor = 1,
  theme = DEFAULT_BANNER_THEME,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        width,
        height,
        opacity,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      {ORBIT_ITEMS.map((item, idx) => {
        const theta = orbitPhase * item.speedMul + item.phaseOffset;
        const dx = Math.cos(theta) * item.ampX * spreadFactor;
        const dy = Math.sin(theta) * item.ampY * spreadFactor;

        // Clamp horizontal center so badge + radius never exceeds [0, width]
        const half = item.size / 2 + 4;
        const rawX = item.nx * width + dx;
        const cx = Math.min(width - half, Math.max(half, rawX));
        const cy = item.ny * height + dy;

        if (item.kind === 'coin') {
          const rot = Math.sin(theta * 0.8) * 10;
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: cx - item.size / 2,
                top: cy - item.size / 2,
                width: item.size,
                height: item.size,
                transform: `rotate(${rot.toFixed(1)}deg)`,
                filter: 'drop-shadow(0 5px 8px rgba(80, 24, 0, 0.28))',
              }}
            >
              <svg width={item.size} height={item.size} viewBox="0 0 44 44">
                <circle cx="22" cy="24" r="19" fill={theme.outerFrameShadow} />
                <circle
                  cx="22"
                  cy="21"
                  r="19"
                  fill={theme.orbitPrimary}
                  stroke={theme.orbitSecondary}
                  strokeWidth="3"
                />
                <path
                  d="M22 10 L25.1 16.6 L32.4 17.5 L27 22.6 L28.4 29.8 L22 26.2 L15.6 29.8 L17 22.6 L11.6 17.5 L18.9 16.6 Z"
                  fill={theme.orbitStarColor}
                />
              </svg>
            </div>
          );
        }

        if (item.kind === 'sparkle') {
          const twinkle = 0.72 + 0.28 * Math.sin(theta * 1.6);
          const scale = 0.86 + 0.22 * Math.sin(theta * 1.6);
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: cx - item.size / 2,
                top: cy - item.size / 2,
                width: item.size,
                height: item.size,
                opacity: twinkle,
                transform: `scale(${scale.toFixed(3)})`,
                filter: `drop-shadow(0 0 6px ${theme.orbitSecondary})`,
              }}
            >
              <svg width={item.size} height={item.size} viewBox="0 0 32 32">
                <path
                  d="M16 1 C17.5 11, 21 14.5, 31 16 C21 17.5, 17.5 21, 16 31 C14.5 21, 11 17.5, 1 16 C11 14.5, 14.5 11, 16 1 Z"
                  fill={theme.orbitStarColor}
                  stroke={theme.orbitSecondary}
                  strokeWidth="1.2"
                />
              </svg>
            </div>
          );
        }

        // Glowing orb
        const pulse = 0.6 + 0.4 * Math.sin(theta * 1.4);
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: cx - item.size / 2,
              top: cy - item.size / 2,
              width: item.size,
              height: item.size,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 35%, ${theme.orbitStarColor} 0%, ${theme.orbitSecondary} 55%, ${theme.orbitPrimary} 100%)`,
              boxShadow: `0 0 10px ${theme.orbitSecondary}`,
              opacity: pulse,
            }}
          />
        );
      })}
    </div>
  );
};
