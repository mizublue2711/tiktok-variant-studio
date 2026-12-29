import React from 'react';

export interface JellyPillBadgeProps {
  label: string;
  subLabel?: string;
  accentColor?: string;
  progress: number;
  maxWidth?: number;
  icon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const JELLY_SPRING_DEFAULT = {
  damping: 10,
  stiffness: 185,
  mass: 0.85,
  durationSeconds: 0.9,
} as const;

const JELLY_BACKDROP = 'blur(20px) saturate(165%)';
const JELLY_SURFACE =
  'linear-gradient(135deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.08) 100%)';
const JELLY_RIM_SHADOW =
  'inset 0 2px 3px rgba(255, 255, 255, 0.80), inset 0 -4px 8px rgba(0, 0, 0, 0.22), 0 16px 36px rgba(0, 0, 0, 0.28)';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function evaluateJellySpring(
  t: number,
  config = JELLY_SPRING_DEFAULT
): number {
  const p = clamp01(t);
  if (p === 0) return 0;
  const tau = p * config.durationSeconds;
  const omega0 = Math.sqrt(config.stiffness / config.mass);
  const zeta = config.damping / (2 * Math.sqrt(config.stiffness * config.mass));

  if (zeta < 1) {
    const root = Math.sqrt(1 - zeta * zeta);
    const omegaD = omega0 * root;
    const envelope = Math.exp(-zeta * omega0 * tau);
    return (
      1 -
      envelope * (Math.cos(omegaD * tau) + (zeta / root) * Math.sin(omegaD * tau))
    );
  }
  if (Math.abs(zeta - 1) < 1e-6) {
    return 1 - Math.exp(-omega0 * tau) * (1 + omega0 * tau);
  }
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega0 * (zeta - s);
  const r2 = -omega0 * (zeta + s);
  return 1 - (r2 * Math.exp(r1 * tau) - r1 * Math.exp(r2 * tau)) / (r2 - r1);
}

export const JellyPillBadge: React.FC<JellyPillBadgeProps> = ({
  label,
  subLabel,
  accentColor = 'var(--cap-accent-primary, #00E5FF)',
  progress,
  maxWidth = 840,
  icon,
  className,
  style,
}) => {
  const p = clamp01(progress);
  const safeMaxWidth = Math.min(880, Math.max(160, maxWidth));
  const springVal = evaluateJellySpring(p);
  const opacity = clamp01(p * 4.5);

  const scale = 0.72 + 0.28 * springVal;
  const overshootDelta = Math.max(0, springVal - 1);
  const scaleX = scale + overshootDelta * 0.14;
  const scaleY = scale - overshootDelta * 0.08;
  const translateY = (1 - springVal) * -28;
  const dotPulse = 1 + Math.sin(p * Math.PI * 2) * 0.12;

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 16,
        maxWidth: safeMaxWidth,
        padding: subLabel ? '14px 30px 14px 18px' : '14px 32px 14px 20px',
        borderRadius: 999,
        background: `${JELLY_SURFACE}, linear-gradient(135deg, rgba(16, 20, 32, 0.34) 0%, rgba(16, 20, 32, 0.18) 100%)`,
        backdropFilter: JELLY_BACKDROP,
        WebkitBackdropFilter: JELLY_BACKDROP,
        border: '1.5px solid rgba(255, 255, 255, 0.45)',
        boxShadow: `${JELLY_RIM_SHADOW}, 0 0 24px color-mix(in srgb, ${accentColor} 22%, transparent)`,
        opacity,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`,
        transformOrigin: 'center center',
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        fontFamily:
          'var(--cap-font-display, "Inter", -apple-system, BlinkMacSystemFont, sans-serif)',
        ...style,
      }}
    >
      {/* Top glossy jelly highlight line */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 3,
          left: 22,
          right: 22,
          height: '38%',
          borderRadius: 999,
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.02) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Left indicator slot: custom icon or glowing accent dot */}
      <div
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          width: icon ? 36 : 20,
          height: icon ? 36 : 20,
          borderRadius: 999,
          color: 'var(--cap-text-primary, #FFFFFF)',
        }}
      >
        {icon ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 36,
              height: 36,
              borderRadius: 999,
              background: `color-mix(in srgb, ${accentColor} 30%, rgba(255,255,255,0.18))`,
              border: '1px solid rgba(255,255,255,0.5)',
              boxShadow: `inset 0 1px 2px rgba(255,255,255,0.75), 0 0 14px color-mix(in srgb, ${accentColor} 65%, transparent)`,
            }}
          >
            {icon}
          </div>
        ) : (
          <span
            aria-hidden="true"
            style={{
              display: 'block',
              width: 16,
              height: 16,
              borderRadius: 999,
              background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.92) 0%, ${accentColor} 58%, color-mix(in srgb, ${accentColor} 80%, #000000) 100%)`,
              boxShadow: `0 0 16px ${accentColor}, 0 0 28px color-mix(in srgb, ${accentColor} 60%, transparent)`,
              transform: `scale(${dotPulse.toFixed(4)})`,
            }}
          />
        )}
      </div>

      {/* Text labels */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          gap: subLabel ? 2 : 0,
        }}
      >
        <span
          style={{
            color: 'var(--cap-text-primary, #FFFFFF)',
            fontSize: subLabel ? 28 : 30,
            fontWeight: 700,
            letterSpacing: '-0.015em',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            textShadow: '0 2px 10px rgba(0,0,0,0.35)',
          }}
        >
          {label}
        </span>
        {subLabel ? (
          <span
            style={{
              color: 'var(--cap-text-muted, rgba(255, 255, 255, 0.80))',
              fontSize: 20,
              fontWeight: 500,
              letterSpacing: '0.01em',
              lineHeight: 1.15,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {subLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
};

export default JellyPillBadge;