import React from 'react';
import { DEFAULT_BANNER_THEME, type BannerThemeTokens } from './types';

export interface RadialStageAuraProps {
  /** Rotation angle in degrees for the radial light rays */
  auraRotationDeg: number;
  /** Breathing scale factor for the concentric rings and rays */
  auraScale: number;
  /** Overall opacity (0..1) */
  opacity?: number;
  /** Container width in px (kept inside banner maxWidth) */
  width?: number;
  /** Container height in px */
  height?: number;
  /** Optional unique SVG ID prefix when rendering multiple banners */
  idPrefix?: string;
  theme?: BannerThemeTokens;
}

const RAY_COUNT = 16;

/**
 * Layer 1 — RadialStageAura (Stateless Visual Primitive)
 * Concentric stepped stage rings + 16 radial light rays in pure SVG behind the banner
 * to create theatrical depth without overflowing the banner bounding box.
 */
export const RadialStageAura: React.FC<RadialStageAuraProps> = ({
  auraRotationDeg,
  auraScale,
  opacity = 1,
  width = 860,
  height = 420,
  idPrefix = 'banner-aura',
  theme = DEFAULT_BANNER_THEME,
}) => {
  const cx = width / 2;
  const cy = height / 2;
  const maxRadius = Math.min(width * 0.48, height * 0.92);
  const rays = Array.from({ length: RAY_COUNT }, (_, i) => i);

  const glowGradId = `${idPrefix}-glow`;
  const rayFadeMaskId = `${idPrefix}-ray-mask`;
  const rayMaskGradId = `${idPrefix}-ray-mask-grad`;
  const ringGradId = `${idPrefix}-ring-grad`;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width,
        height,
        transform: `translate(-50%, -50%) scale(${auraScale.toFixed(4)})`,
        transformOrigin: 'center center',
        opacity,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={theme.stageAuraSecondary} stopOpacity={0.72} />
            <stop offset="46%" stopColor={theme.stageAuraPrimary} stopOpacity={0.34} />
            <stop offset="82%" stopColor={theme.stageAuraPrimary} stopOpacity={0.08} />
            <stop offset="100%" stopColor={theme.stageAuraPrimary} stopOpacity={0} />
          </radialGradient>

          <radialGradient id={rayMaskGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.95} />
            <stop offset="62%" stopColor="#FFFFFF" stopOpacity={0.65} />
            <stop offset="90%" stopColor="#FFFFFF" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
          </radialGradient>

          <mask id={rayFadeMaskId}>
            <ellipse
              cx={cx}
              cy={cy}
              rx={width * 0.49}
              ry={height * 0.49}
              fill={`url(#${rayMaskGradId})`}
            />
          </mask>

          <linearGradient id={ringGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={theme.stageAuraSecondary} stopOpacity={0.85} />
            <stop offset="100%" stopColor={theme.stageAuraPrimary} stopOpacity={0.45} />
          </linearGradient>
        </defs>

        {/* Soft warm core stage glow */}
        <ellipse
          cx={cx}
          cy={cy}
          rx={width * 0.48}
          ry={height * 0.47}
          fill={`url(#${glowGradId})`}
        />

        {/* Rotating radial rays masked smoothly before edges */}
        <g mask={`url(#${rayFadeMaskId})`}>
          <g transform={`translate(${cx}, ${cy}) rotate(${auraRotationDeg.toFixed(2)})`}>
            {rays.map((i) => {
              const startDeg = i * (360 / RAY_COUNT);
              const endDeg = startDeg + 11.5;
              const a1 = (startDeg * Math.PI) / 180;
              const a2 = (endDeg * Math.PI) / 180;
              const r = Math.max(width, height) * 0.62;
              const x1 = (Math.cos(a1) * r).toFixed(1);
              const y1 = (Math.sin(a1) * r).toFixed(1);
              const x2 = (Math.cos(a2) * r).toFixed(1);
              const y2 = (Math.sin(a2) * r).toFixed(1);
              return (
                <polygon
                  key={i}
                  points={`0,0 ${x1},${y1} ${x2},${y2}`}
                  fill={i % 2 === 0 ? theme.stageAuraSecondary : theme.stageAuraPrimary}
                  opacity={i % 2 === 0 ? 0.34 : 0.22}
                />
              );
            })}
          </g>
        </g>

        {/* Stepped concentric stage rings (inspired by theatrical deal stage) */}
        <circle
          cx={cx}
          cy={cy}
          r={maxRadius * 0.86}
          fill="none"
          stroke={theme.stageAuraPrimary}
          strokeWidth={18}
          opacity={0.14}
        />
        <circle
          cx={cx}
          cy={cy}
          r={maxRadius * 0.68}
          fill="none"
          stroke={`url(#${ringGradId})`}
          strokeWidth={12}
          opacity={0.28}
        />
        <circle
          cx={cx}
          cy={cy}
          r={maxRadius * 0.52}
          fill={theme.stageAuraSecondary}
          fillOpacity={0.14}
          stroke={theme.stageAuraSecondary}
          strokeWidth={3}
          strokeOpacity={0.55}
        />
        <circle
          cx={cx}
          cy={cy}
          r={maxRadius * 0.77}
          fill="none"
          stroke={theme.stageAuraSecondary}
          strokeWidth={2}
          strokeDasharray="10 14"
          opacity={0.38}
          transform={`rotate(${(-auraRotationDeg * 0.5).toFixed(2)} ${cx} ${cy})`}
        />
      </svg>
    </div>
  );
};
