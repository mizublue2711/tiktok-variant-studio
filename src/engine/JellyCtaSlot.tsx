import React from 'react';
import { Img } from 'remotion';
import {
  JELLY_BACKDROP_FILTER,
  JELLY_BORDER,
  JELLY_RADII,
  JELLY_SAFE_ZONE,
  JELLY_SHADOWS,
  JELLY_SURFACE_GRADIENT,
  clamp01,
  evaluateJellySpring,
} from '../components/props-3d/jellyTokens';
import { TouchRippleButton } from '../lego/motion/TouchRippleButton';
import { resolveMediaSrc } from './MediaPlate';

export interface JellyCtaSlotProps {
  ctaText: string;
  logoPath?: string;
  brandName?: string;
  accentColor?: string;
  progress: number;
  maxWidth?: number;
  scale?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Footer CTA slot combining TouchRippleButton with 3D Jelly glass tokens.
 */
export const JellyCtaSlot: React.FC<JellyCtaSlotProps> = ({
  ctaText,
  logoPath,
  brandName,
  accentColor = '#00E5FF',
  progress,
  maxWidth = JELLY_SAFE_ZONE.maxWidth,
  scale = 1,
  className,
  style,
}) => {
  const p = clamp01(progress);
  const entrance = evaluateJellySpring(Math.min(1, p * 2.2));
  const translateY = (1 - entrance) * 28;
  const opacity = clamp01(p * 4.5);

  const logoIcon = logoPath ? (
    <Img
      src={resolveMediaSrc(logoPath)}
      alt={brandName ?? 'Brand logo'}
      style={{
        width: 38,
        height: 38,
        borderRadius: 999,
        objectFit: 'cover',
        border: '1.5px solid rgba(255,255,255,0.65)',
        boxShadow: '0 2px 10px rgba(0,0,0,0.35)',
        flexShrink: 0,
      }}
    />
  ) : undefined;

  return (
    <div
      className={className}
      style={{
        width: '100%',
        maxWidth,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale})`,
        transformOrigin: 'center center',
        ...style,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 10,
          borderRadius: JELLY_RADII.pill,
          background: `${JELLY_SURFACE_GRADIENT}, rgba(14, 18, 30, 0.42)`,
          backdropFilter: JELLY_BACKDROP_FILTER,
          WebkitBackdropFilter: JELLY_BACKDROP_FILTER,
          border: JELLY_BORDER,
          boxShadow: `${JELLY_SHADOWS.combined}, 0 0 28px color-mix(in srgb, ${accentColor} 36%, transparent)`,
        }}
      >
        <TouchRippleButton
          progress={p}
          label={ctaText}
          icon={logoIcon}
          variant="glass"
          accentColor={accentColor}
          surfaceColor="rgba(16, 20, 34, 0.65)"
          textColor="#FFFFFF"
          borderRadius={JELLY_RADII.button}
          style={{
            fontSize: 28,
          }}
        />
      </div>
    </div>
  );
};

export default JellyCtaSlot;
